/**
 * The match: a deterministic, renderer-free simulation stepped at a fixed 60 Hz.
 * Athletes, humans and AI all act through the same Intent interface.
 */
import type { HazardId } from '../data/arenas';
import type { TeamDef } from '../data/teams';
import { AiSide } from './ai';
import { BALL, CATCH, DT, MOMENTUM, MOVE, PASS, PHASE, PITCH, SHOT, SIEGE, TACKLE } from './constants';
import { Fortress, type Seal } from './fortress';
import { Hazards } from './hazards';
import { HumanControl } from './human';
import { angleDelta, clamp, dist2d, hypot, Rng, segDist } from './math';
import { attackDir, endOfPeriod, gateZ, other, pointsFor, sweepGate } from './rules';
import { SiegeSide } from './siegeai';
import {
  emptyStats, type Athlete, type Ball, type Difficulty, type Intent, type PadState, type Phase, type Rules, type SimEvent, type Side, type V3,
} from './types';

export interface MatchConfig {
  teams: [TeamDef, TeamDef];
  /** Which sides are human controlled. */
  humans: [boolean, boolean];
  difficulty: Difficulty;
  halfSeconds: number;
  rules: Rules;
  /** Siege: end the match early once a side has this many breaches. 0 plays the full clock. */
  firstTo?: number;
  hazard: HazardId | null;
  seed: number;
  /** Practice: endless clock, reduced opposition, the stone always comes back to side 0. */
  practice?: boolean;
  autoSwitch?: boolean;
}

/** Kickoff spots in attack space: u runs from own gate (-21) to the opponent's (+21). */
const KICKOFF: [number, number][] = [[-19.2, 0], [-11, 0], [-5.5, 8.5], [-5.5, -8.5], [-3.6, 0]];

export class Match {
  readonly athletes: Athlete[] = [];
  readonly ball: Ball;
  readonly rng: Rng;
  readonly hazards: Hazards;
  readonly score: [number, number] = [0, 0];
  readonly momentum: [number, number] = [0, 0];
  readonly possession: [number, number] = [0, 0];
  /** Athlete id each side's human is steering, or -1. */
  readonly controlled: [number, number] = [-1, -1];
  readonly humans: (HumanControl | null)[];
  readonly brains: [AiSide, AiSide];
  readonly siege: boolean;
  /** Indexed by the side that defends it. */
  readonly forts: [Fortress, Fortress] = [new Fortress(0), new Fortress(1)];
  /** Seconds left before a stone held inside the enemy zone bursts free, or 0 when not inside. */
  fuse = 0;

  phase: Phase = 'warmup';
  phaseT = 0;
  phaseDur = PHASE.warmup as number;
  /** Total simulated seconds including stoppages. */
  now = 0;
  clock: number;
  /** 1, 2, then 3 for sudden death. */
  period = 1;
  overtimeT = 0;
  winner: Side | null = null;
  lastConceded: Side | null = null;
  events: SimEvent[] = [];
  /** Scripted steps: athlete ids excluded from play (practice). */
  readonly out = new Set<number>();

  private intents: Intent[] = [];
  private passLog: [number[], number[]] = [[], []];
  private stealAt: [number, number] = [-99, -99];
  private announced = new Set<number>();
  private tiredAnnounced = false;

  constructor(readonly cfg: MatchConfig) {
    this.siege = cfg.rules === 'siege';
    this.rng = new Rng(cfg.seed);
    this.clock = cfg.halfSeconds;
    this.hazards = new Hazards(cfg.hazard);
    for (const side of [0, 1] as Side[]) {
      cfg.teams[side].roster.slice(0, 5).forEach((def, slot) => this.athletes.push(makeAthlete(side, slot, def, cfg.teams[side])));
    }
    if (cfg.practice) for (const slot of [2, 3, 4]) this.out.add(5 + slot);
    this.ball = {
      pos: { x: 0, y: 5, z: 0 }, prev: { x: 0, y: 5, z: 0 }, vel: { x: 0, y: 0, z: 0 },
      mode: 'free', holder: -1, thrower: -1, passer: -1, receiver: -1, releaseX: 0, releaseZ: 0,
      rocket: false, lob: false, tried: 0, landX: 0, landZ: 0, idle: 0, hot: false, banks: 0, heldFor: 0, spin: 0,
    };
    this.humans = cfg.humans.map((h, i) => (h ? new HumanControl(this, i as Side) : null));
    this.brains = this.siege ? [new SiegeSide(this, 0), new SiegeSide(this, 1)] : [new AiSide(this, 0), new AiSide(this, 1)];
    this.setupKickoff();
  }

  // ---- queries ------------------------------------------------------------

  emit(e: SimEvent) { this.events.push(e); }
  drain(): SimEvent[] { const e = this.events; this.events = []; return e; }
  side(s: Side): Athlete[] { return this.athletes.filter((a) => a.side === s && !this.out.has(a.id)); }
  get active(): Athlete[] { return this.athletes.filter((a) => !this.out.has(a.id)); }
  get holder(): Athlete | null { return this.ball.holder >= 0 ? this.athletes[this.ball.holder]! : null; }
  hasBall(a: Athlete) { return this.ball.holder === a.id; }
  /** Side currently in charge of the stone, counting passes in flight. */
  get inPossession(): Side | null {
    if (this.ball.holder >= 0) return this.athletes[this.ball.holder]!.side;
    if (this.ball.mode === 'pass' && this.ball.thrower >= 0) return this.athletes[this.ball.thrower]!.side;
    return null;
  }
  /** Seconds this carrier may keep the stone. */
  get holdLimit() { return this.siege ? SIEGE.holdLimit : BALL.holdLimit; }
  /** 0..1 how close the stone is to bursting out of the carrier's hands. */
  get strain() {
    if (this.ball.holder < 0 || this.cfg.practice) return this.fuse > 0 ? 1 - this.fuse / SIEGE.fuse : 0;
    return Math.max(clamp(this.ball.heldFor / this.holdLimit, 0, 1), this.fuse > 0 ? clamp(1 - this.fuse / SIEGE.fuse, 0, 1) : 0);
  }
  /** Is this spot inside the zone in front of the gate that `attacker` is trying to breach? */
  inZone(x: number, z: number, attacker: Side) { return hypot(x, z - gateZ(attacker)) < SIEGE.zone; }
  canAct(a: Athlete) { return a.state === 'move' || a.state === 'charge'; }
  /** Overtime keepers slowly run out of puff so sudden death always ends. 0..1. */
  get keeperFatigue() { return clamp((this.overtimeT - 45) / 60, 0, 1); }
  maxSpeed(a: Athlete) {
    let v = MOVE.baseSpeed + a.def.ratings.speed * MOVE.speedPerRating;
    if (this.hasBall(a)) v *= MOVE.carry;
    if (a.windstepUntil > this.now) v *= 1.75;
    return v;
  }

  // ---- phases -------------------------------------------------------------

  private setPhase(p: Phase, dur: number) { this.phase = p; this.phaseT = 0; this.phaseDur = dur; }

  setupKickoff() {
    for (const a of this.athletes) {
      const [u, x] = KICKOFF[a.slot]!;
      const d = attackDir(a.side);
      // The side that conceded lines up closer to the stone.
      const eager = this.lastConceded === a.side && a.slot === 4 ? 1.4 : 0;
      a.pos = { x: x * d, y: 0, z: (u + eager) * d };
      a.prev = { ...a.pos };
      a.vx = a.vz = a.vy = 0;
      a.facing = Math.atan2(0, d);
      a.charge = 0;
      a.safeUntil = 0; a.noCatchUntil = 0;
      a.fortressUntil = 0; a.windstepUntil = 0;
      a.special = null;
      a.grit = Math.max(a.grit, a.maxGrit * 0.7);
      a.stamina = Math.max(a.stamina, 0.75);
      a.exhausted = false;
      setState(a, 'move');
    }
    const b = this.ball;
    b.pos = { x: 0, y: 6.5, z: 0 }; b.prev = { ...b.pos }; b.vel = { x: 0, y: 0, z: 0 };
    b.mode = 'free'; b.holder = b.thrower = b.passer = b.receiver = -1;
    b.rocket = b.lob = b.hot = false; b.tried = 0; b.idle = 0; b.banks = 0;
    this.fuse = 0;
    for (const s of [0, 1] as Side[]) if (this.humans[s]) this.controlled[s] = s * 5 + 4;
    this.setPhase('warmup', this.now === 0 ? PHASE.warmup + 0.8 : PHASE.warmup);
  }

  /** Let the player hurry through goal celebrations and halftime. */
  skip() {
    if (this.phase === 'goal' && this.phaseT > 0.9) this.phaseT = this.phaseDur;
    else if (this.phase === 'halftime' && this.phaseT > 0.6) this.phaseT = this.phaseDur;
  }

  step(pads: [PadState | null, PadState | null]) {
    this.now += DT;
    this.phaseT += DT;
    for (const a of this.athletes) { a.prev.x = a.pos.x; a.prev.y = a.pos.y; a.prev.z = a.pos.z; }
    const b = this.ball;
    b.prev.x = b.pos.x; b.prev.y = b.pos.y; b.prev.z = b.pos.z;

    switch (this.phase) {
      case 'warmup':
        b.pos.y = 4.6 + Math.sin(this.now * 4) * 0.18;
        b.spin += DT * 6;
        if (this.phaseT >= this.phaseDur) {
          this.setPhase('play', Infinity);
          b.vel.x = this.rng.range(-0.6, 0.6);
          b.vel.y = 2;
          this.emit({ type: 'kickoff' });
        }
        break;
      case 'play':
        this.play(pads);
        break;
      case 'goal':
        this.moveAthletes(null);
        this.moveBallInNet();
        if (this.phaseT >= this.phaseDur) {
          const target = this.cfg.firstTo ?? 0;
          if (this.siege) for (const f of this.forts) f.reset();
          if (!this.cfg.practice && (this.period === 3 || (target > 0 && Math.max(...this.score) >= target))) this.finish();
          else if (this.clock <= 0 && !this.cfg.practice) this.endPeriod();
          else this.setupKickoff();
        }
        break;
      case 'halftime':
        this.moveAthletes(null);
        this.coastBall();
        if (this.phaseT >= this.phaseDur) this.setupKickoff();
        break;
      case 'finished':
        this.moveAthletes(null);
        this.coastBall();
        break;
    }
  }

  private play(pads: [PadState | null, PadState | null]) {
    this.tickClock();
    if (this.phase !== 'play') return;
    if (this.siege) this.tickForts();
    const pos = this.inPossession;
    if (pos !== null) this.possession[pos] += DT;

    this.intents = [];
    this.brains[0].plan();
    this.brains[1].plan();
    for (const a of this.athletes) {
      if (this.out.has(a.id)) { this.intents.push(null as never); continue; }
      const h = this.humans[a.side];
      this.intents.push(h && this.controlled[a.side] === a.id
        ? h.intent(a, pads[a.side])
        : this.brains[a.side].intent(a));
    }
    for (const s of [0, 1] as Side[]) this.humans[s]?.afterStep(pads[s]);

    this.moveAthletes(this.intents);
    this.hazards.step({
      now: this.now, athletes: this.active, ball: this.ball, rng: this.rng,
      emit: (e) => this.emit(e),
      shove: (a, dx, dz, f) => this.shove(a, dx, dz, f),
    }, DT);
    this.moveBall();
  }

  private tickClock() {
    if (this.cfg.practice) return;
    if (this.period === 3) {
      this.overtimeT += DT;
      if (this.keeperFatigue > 0 && !this.tiredAnnounced) { this.tiredAnnounced = true; this.emit({ type: 'tired' }); }
      return;
    }
    this.clock = Math.max(0, this.clock - DT);
    for (const mark of [30, 10]) {
      const key = this.period * 100 + mark;
      if (this.clock <= mark && this.cfg.halfSeconds > mark * 1.5 && !this.announced.has(key)) {
        this.announced.add(key);
        this.emit({ type: 'clock', left: mark });
      }
    }
    // A shot already in the air is allowed to land.
    if (this.clock > 0 || this.ball.mode === 'shot') return;
    this.endPeriod();
  }

  private tickForts() {
    const b = this.ball;
    if (this.period === 3 && this.overtimeT > SIEGE.jamAfter && !this.forts[0].jammed) {
      for (const f of this.forts) f.jam();
      this.emit({ type: 'gatesjam' });
    }
    for (const f of this.forts) {
      const incoming = b.holder < 0 && b.mode !== 'free' && b.vel.z * f.end > 4 && b.pos.z * f.end > 0;
      const r = f.tick(DT, incoming);
      if (r === 'warn') this.emit({ type: 'gatewarn', side: f.side });
      else if (r === 'closed') {
        this.emit({ type: 'gateclose', side: f.side, repaired: f.repair(this.rng)?.index ?? -1 });
      }
    }
  }

  private endPeriod() {
    this.emit({ type: 'halfend' });
    const next = endOfPeriod(this.period, this.score);
    if (next === 'finished') return this.finish();
    this.dropBall();
    this.period = next === 'halftime' ? 2 : 3;
    this.clock = next === 'halftime' ? this.cfg.halfSeconds : 0;
    this.lastConceded = null;
    if (this.siege) for (const f of this.forts) f.reset();
    this.emit({ type: 'whistle', kind: next === 'halftime' ? 'half' : 'overtime' });
    for (const a of this.athletes) { a.grit = a.maxGrit; a.stamina = 1; if (a.state !== 'down') setState(a, 'move'); }
    this.setPhase('halftime', next === 'halftime' ? PHASE.halftime : PHASE.whistle * 2);
  }

  private finish() {
    this.winner = this.score[0] >= this.score[1] ? 0 : 1;
    this.dropBall();
    this.setPhase('finished', Infinity);
    for (const a of this.athletes) if (a.state !== 'down') setState(a, a.side === this.winner ? 'cheer' : 'sulk');
    this.emit({ type: 'whistle', kind: 'end' });
    this.emit({ type: 'final', winner: this.winner });
  }

  /** Force a result; used when the player quits a fixture that has to count. */
  concede(loser: Side) {
    if (this.phase === 'finished') return;
    this.score[other(loser)] = Math.max(this.score[other(loser)], this.score[loser] + (this.siege ? 1 : 2));
    this.finish();
  }

  // ---- momentum -----------------------------------------------------------

  addMomentum(side: Side, amount: number) {
    if (this.siege) amount *= SIEGE.charge[this.cfg.teams[side].special.id];
    const before = this.momentum[side];
    this.momentum[side] = clamp(before + amount, 0, MOMENTUM.max);
    if (before < MOMENTUM.max && this.momentum[side] >= MOMENTUM.max) this.emit({ type: 'momentum', side });
  }

  private creditPass(side: Side) {
    // Repeated passes inside a short window are worth less and less.
    const log = this.passLog[side];
    while (log.length && log[0]! < this.now - MOMENTUM.passWindow) log.shift();
    this.addMomentum(side, MOMENTUM.pass / (1 + log.length));
    log.push(this.now);
  }

  // ---- athletes -----------------------------------------------------------

  private moveAthletes(intents: Intent[] | null) {
    for (const a of this.active) this.stepAthlete(a, intents?.[a.id] ?? null);
    this.separate();
    for (const a of this.active) this.bound(a);
  }

  private stepAthlete(a: Athlete, it: Intent | null) {
    a.t += DT;
    const now = this.now;
    const slowed = a.state === 'charge' ? 0.55 : 1;

    // Vertical motion only comes from leaps and big hits.
    if (a.pos.y > 0 || a.vy > 0) {
      a.vy -= 22 * DT;
      a.pos.y += a.vy * DT;
      if (a.pos.y <= 0) { a.pos.y = 0; a.vy = 0; }
    }

    a.sprinting = false;
    const mag = it ? Math.min(1, hypot(it.mx, it.mz)) : 0;

    switch (a.state) {
      case 'move':
      case 'charge': {
        if (it) this.act(a, it);
        if (a.state !== 'move' && a.state !== 'charge') break;
        let top = this.maxSpeed(a) * slowed;
        if (it?.sprint && mag > 0.3 && !a.exhausted && a.state === 'move') {
          a.sprinting = true;
          top *= MOVE.sprint;
          a.stamina -= MOVE.staminaDrain * DT;
          if (a.stamina <= 0) { a.stamina = 0; a.exhausted = true; }
        }
        const nx = mag > 0.08 ? it!.mx / Math.max(1, hypot(it!.mx, it!.mz)) : 0;
        const nz = mag > 0.08 ? it!.mz / Math.max(1, hypot(it!.mx, it!.mz)) : 0;
        steer(a, nx * top, nz * top, MOVE.accel * a.team.feel.agility);
        if (mag > 0.08) turnTo(a, Math.atan2(nx, nz), 14 * a.team.feel.agility);
        break;
      }
      case 'windup':
        steer(a, a.dirX * 3, a.dirZ * 3, 30);
        if (a.t >= TACKLE.windup) {
          setState(a, 'lunge', TACKLE.lunge);
          a.hitMask = 0;
          a.vx = a.dirX * TACKLE.speed; a.vz = a.dirZ * TACKLE.speed;
        }
        break;
      case 'lunge': {
        const hit = this.checkBodies(a, TACKLE.reach);
        if (hit) {
          this.tackleHit(a, hit);
        } else if (a.t >= a.dur) {
          this.emit({ type: 'whiff', who: a.id });
          setState(a, 'recover', TACKLE.recovery * a.team.feel.recovery);
        }
        break;
      }
      case 'rush': {
        // Stampede: steer only slightly, flatten everyone in the way.
        if (this.siege && it?.shoot && a.t > 0.2 && this.hasBall(a)) {
          // Horn toss: the one throw that can be made at full gallop.
          a.charge = 0.82; a.safeUntil = now + 0.3; a.special = null;
          this.shoot(a, it);
          break;
        }
        if (it && mag > 0.2) {
          const want = Math.atan2(it.mx, it.mz);
          const d = clamp(angleDelta(a.facing, want), -1.5 * DT, 1.5 * DT);
          a.facing += d;
        }
        a.dirX = Math.sin(a.facing); a.dirZ = Math.cos(a.facing);
        a.vx = a.dirX * 14.5; a.vz = a.dirZ * 14.5;
        const hit = this.checkBodies(a, 0.75);
        if (hit && this.applyHit(a, hit, this.siege ? 95 : 70, a.dirX, a.dirZ, 13, true)) a.stats.tackles++;
        const wall = Math.abs(a.pos.x) > PITCH.halfWidth - a.radius - 0.05 || Math.abs(a.pos.z) > PITCH.halfLength - a.radius - 0.15;
        if (a.t >= a.dur || wall) {
          a.safeUntil = 0;
          a.special = null;
          if (a.hitMask === 0) {
            this.emit({ type: 'special', who: a.id, id: 'stampede', stage: 'fail' });
            this.dropFrom(a, -a.dirX * 3, -a.dirZ * 3);
            setState(a, 'stagger', (wall ? 1.5 : 1.1) * (this.siege ? 0.65 : 1));
            a.vx = -a.dirX * (wall ? 7 : 1); a.vz = -a.dirZ * (wall ? 7 : 1);
          } else setState(a, 'recover', 0.3);
        }
        break;
      }
      case 'recover':
      case 'throw':
        steer(a, 0, 0, 26);
        if (a.t >= a.dur) setState(a, 'move');
        break;
      case 'leap':
        if (a.t > 0.12 && a.pos.y <= 0) setState(a, 'recover', 0.14);
        break;
      case 'dodge':
        a.vx = a.dirX * 11; a.vz = a.dirZ * 11;
        if (a.t >= a.dur) { setState(a, 'move'); a.vx *= 0.6; a.vz *= 0.6; }
        break;
      case 'cast':
        steer(a, 0, 0, 30);
        if (a.t >= a.dur) this.fireSpecial(a, it);
        break;
      case 'stagger':
        steer(a, 0, 0, 11);
        if (a.t >= a.dur) { setState(a, 'move'); a.safeUntil = Math.max(a.safeUntil, now + 0.35); }
        break;
      case 'down':
        steer(a, 0, 0, 13);
        if (a.t >= a.dur) {
          setState(a, 'move');
          // Come round after a score or the final whistle and you join in.
          if (this.phase === 'finished') setState(a, a.side === this.winner ? 'cheer' : 'sulk');
          else if (this.phase === 'goal' && this.lastConceded !== null) setState(a, a.side === this.lastConceded ? 'sulk' : 'cheer');
          a.grit = a.maxGrit; a.safeUntil = now + 1.6;
          this.emit({ type: 'revive', who: a.id });
        }
        break;
      case 'cheer':
      case 'sulk':
        steer(a, 0, 0, 12);
        break;
    }

    if (!a.sprinting) {
      a.stamina = Math.min(1, a.stamina + MOVE.staminaRegen * a.team.feel.endurance * DT * (mag < 0.1 ? 1.5 : 1));
      if (a.exhausted && a.stamina > MOVE.exhaustedUntil) a.exhausted = false;
    }
    if (a.state !== 'down') a.grit = Math.min(a.maxGrit, a.grit + TACKLE.gritRegen * a.team.feel.endurance * DT);
    a.pos.x += a.vx * DT;
    a.pos.z += a.vz * DT;
  }

  /** Turn an intent into actions. Only called when the athlete is free to act. */
  private act(a: Athlete, it: Intent) {
    const has = this.hasBall(a);
    if (has) {
      if (it.special && this.trySpecial(a)) return;
      if (a.state === 'charge') {
        if (this.siege) a.target = this.pickTarget(a, it);
        a.charge = Math.min(1, a.charge + DT / SHOT.chargeTime);
        if (it.tackle && this.tryDodge(a, it)) return;
        if (!it.shoot) this.shoot(a, it);
        return;
      }
      if (it.shoot) { setState(a, 'charge'); a.charge = 0; if (this.siege) a.target = this.pickTarget(a, it); return; }
      if (it.pass !== 'none') { this.pass(a, it); return; }
      if (it.tackle) this.tryDodge(a, it);
      return;
    }
    if (a.state === 'charge') { setState(a, 'move'); a.charge = 0; }
    if (it.special && this.trySpecial(a)) return;
    if (it.tackle) { this.startTackle(a, it); return; }
    if (it.leap && a.pos.y <= 0) {
      setState(a, 'leap');
      a.vy = 7.6;
      this.emit({ type: 'leap', who: a.id });
    }
  }

  private tryDodge(a: Athlete, it: Intent) {
    if (a.stamina < 0.25) return false;
    a.stamina -= 0.25;
    const m = hypot(it.mx, it.mz);
    a.dirX = m > 0.2 ? it.mx / m : Math.sin(a.facing);
    a.dirZ = m > 0.2 ? it.mz / m : Math.cos(a.facing);
    a.facing = Math.atan2(a.dirX, a.dirZ);
    a.charge = 0;
    setState(a, 'dodge', 0.27);
    this.emit({ type: 'dodge', who: a.id });
    return true;
  }

  private startTackle(a: Athlete, it: Intent) {
    const m = hypot(it.mx, it.mz);
    let dx = m > 0.2 ? it.mx / m : Math.sin(a.facing), dz = m > 0.2 ? it.mz / m : Math.cos(a.facing);
    // Gentle aim assist toward the nearest opponent roughly in front.
    let best: Athlete | null = null, bestScore = 0;
    for (const o of this.side(other(a.side))) {
      if (o.state === 'down') continue;
      // Lead the target by the wind-up so a well timed tackle connects.
      const ox = o.pos.x + o.vx * 0.16 - a.pos.x, oz = o.pos.z + o.vz * 0.16 - a.pos.z, d = hypot(ox, oz);
      if (d > 4.2 || d < 0.01) continue;
      const align = (ox * dx + oz * dz) / d;
      if (align < 0.45) continue;
      const s = align + (this.hasBall(o) ? 1 : 0) - d * 0.12;
      if (!best || s > bestScore) { best = o; bestScore = s; }
    }
    if (best) {
      const ox = best.pos.x + best.vx * 0.16 - a.pos.x, oz = best.pos.z + best.vz * 0.16 - a.pos.z, d = hypot(ox, oz) || 1;
      dx = ox / d; dz = oz / d;
    }
    a.dirX = dx; a.dirZ = dz;
    a.facing = Math.atan2(dx, dz);
    setState(a, 'windup');
    this.emit({ type: 'windup', who: a.id });
  }

  /** First opponent touching this athlete who has not been hit by this action yet. */
  private checkBodies(a: Athlete, reach: number): Athlete | null {
    for (const o of this.side(other(a.side))) {
      if (a.hitMask & (1 << o.id) || o.state === 'down' || o.pos.y > 1.2) continue;
      if (dist2d(a.pos, o.pos) < a.radius + o.radius + reach * 0.6) {
        a.hitMask |= 1 << o.id;
        return o;
      }
    }
    return null;
  }

  private tackleHit(a: Athlete, o: Athlete) {
    const dmg = TACKLE.baseDamage + a.def.ratings.power * TACKLE.damagePerPower + (this.hasBall(o) ? 0 : 4);
    if (this.applyHit(a, o, dmg, a.dirX, a.dirZ, 6 + a.def.ratings.power * 0.45, false)) {
      a.stats.tackles++;
      a.vx *= 0.25; a.vz *= 0.25;
      setState(a, 'recover', 0.2);
    }
  }

  /** Returns true when the hit landed. */
  private applyHit(a: Athlete, o: Athlete, damage: number, dx: number, dz: number, force: number, rush: boolean): boolean {
    if (o.fortressUntil > this.now) {
      this.emit({ type: 'bounceoff', who: a.id, target: o.id });
      if (!rush) { setState(a, 'stagger', TACKLE.stagger * 1.3); a.vx = -dx * 9; a.vz = -dz * 9; a.vy = 3; }
      return false;
    }
    if (o.safeUntil > this.now) return false;
    if (o.state === 'dodge' || o.windstepUntil > this.now) {
      this.emit({ type: 'dodge', who: o.id });
      return false;
    }
    const holding = this.hasBall(o);
    o.grit -= damage;
    const ko = o.grit <= 0;
    // Sturdy carriers can shrug off a feeble tackle: they stumble but keep the stone.
    const gap = o.def.ratings.toughness - a.def.ratings.power;
    const had = holding && (ko || rush || damage > 58 || !this.rng.chance(clamp(0.16 + gap * 0.075, 0, 0.6)));
    const force2 = force * (1.25 - o.def.ratings.toughness * 0.045);
    if (had) {
      let vz = dz * 5 + this.rng.range(-3, 3);
      // A keeper clobbered on the line spills the stone outwards, not into their own gate. Specials get no such mercy.
      const out = attackDir(o.side);
      if (!rush && o.pos.z * out < -(PITCH.halfLength - 7) && vz * out < 0) vz *= -0.7;
      this.dropFrom(o, dx * 5 + this.rng.range(-3, 3), vz, 6.5);
      // Whoever knocked it loose gets the credit if it trickles in.
      this.ball.thrower = a.id; this.ball.passer = -1;
      a.noCatchUntil = this.now + 0.22;
    }
    this.emit({ type: 'hit', who: a.id, target: o.id, damage, dislodged: had, big: ko || rush || damage > 48 });
    this.stagger(o, dx, dz, force2, ko, 0.7 + a.def.ratings.power * 0.06);
    if (holding && !had) { o.dur *= 0.45; o.vx *= 0.5; o.vz *= 0.5; }
    if (ko) { a.stats.knockouts++; this.emit({ type: 'knockout', who: a.id, target: o.id }); }
    if (had) {
      a.stats.steals++;
      // Knocking the stone loose earns a little, but not often enough to farm.
      if (this.now - this.stealAt[a.side] > MOMENTUM.stealCooldown) {
        this.stealAt[a.side] = this.now;
        this.addMomentum(a.side, MOMENTUM.steal);
      }
    }
    return true;
  }

  private stagger(o: Athlete, dx: number, dz: number, force: number, ko: boolean, weight = 1) {
    o.vx = dx * force; o.vz = dz * force; o.vy = ko ? 7.5 : 3.2;
    o.facing = Math.atan2(-dx, -dz);
    o.charge = 0;
    o.special = null;
    if (ko) {
      const quick = this.secondDeathUntil[o.side] > this.now;
      o.grit = 0;
      setState(o, 'down', quick ? 0.9 : TACKLE.knockout);
    } else {
      setState(o, 'stagger', TACKLE.stagger * (1.3 - o.def.ratings.toughness * 0.05) * o.team.feel.recovery * weight);
      o.safeUntil = this.now + TACKLE.mercy;
    }
  }

  /** Hazard contact: staggers but never knocks out. */
  shove(a: Athlete, dx: number, dz: number, force: number): boolean {
    if (a.state === 'down' || a.safeUntil > this.now || a.fortressUntil > this.now || a.state === 'cast' || a.state === 'rush') return false;
    if (this.hasBall(a)) this.dropFrom(a, dx * 4, dz * 4, 7);
    const l = hypot(dx, dz) || 1;
    this.stagger(a, dx / l, dz / l, force, false);
    a.vy = 6;
    return true;
  }

  private separate() {
    const as = this.active;
    for (let i = 0; i < as.length; i++) {
      const a = as[i]!;
      if (a.state === 'down') continue;
      for (let j = i + 1; j < as.length; j++) {
        const o = as[j]!;
        if (o.state === 'down') continue;
        const dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z;
        const m = (a.radius + o.radius) * 0.92;
        const d2 = dx * dx + dz * dz;
        if (d2 >= m * m) continue;
        const d = Math.sqrt(d2);
        const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
        // Tougher athletes give less ground.
        const wa = o.def.ratings.toughness + 4, wo = a.def.ratings.toughness + 4;
        const push = m - d;
        a.pos.x -= nx * push * (wa / (wa + wo)); a.pos.z -= nz * push * (wa / (wa + wo));
        o.pos.x += nx * push * (wo / (wa + wo)); o.pos.z += nz * push * (wo / (wa + wo));
      }
    }
  }

  private bound(a: Athlete) {
    const mx = PITCH.halfWidth - a.radius, mz = PITCH.halfLength - a.radius - 0.1;
    if (Math.abs(a.pos.x) > mx) { a.pos.x = Math.sign(a.pos.x) * mx; a.vx = 0; }
    if (Math.abs(a.pos.z) > mz) { a.pos.z = Math.sign(a.pos.z) * mz; a.vz = 0; }
    if (this.siege && this.hasBall(a)) this.wardRing(a);
  }

  /** The enemy wards shove a carried stone back out. Runners without it pass freely. */
  private wardRing(a: Athlete) {
    if (this.fuse > 0) { if (!this.inZone(a.pos.x, a.pos.z, a.side)) this.fuse = 0; return; }
    const gz = gateZ(a.side), dx = a.pos.x, dz = a.pos.z - gz, d = hypot(dx, dz);
    if (d >= SIEGE.zone) return;
    if (a.state === 'rush') { this.fuse = SIEGE.rushFuse; return; }
    const nx = d > 0.01 ? dx / d : 0, nz = d > 0.01 ? dz / d : -Math.sign(gz);
    a.pos.x = nx * SIEGE.zone; a.pos.z = gz + nz * SIEGE.zone;
    const into = a.vx * nx + a.vz * nz;
    if (into < 0) { a.vx -= nx * into; a.vz -= nz * into; }
    if (into < -2.5 && this.now - this.repelAt > 0.9) { this.repelAt = this.now; this.emit({ type: 'repel', who: a.id }); }
  }
  private repelAt = -9;

  // ---- specials -----------------------------------------------------------

  readonly secondDeathUntil: [number, number] = [0, 0];

  canSpecial(a: Athlete): boolean {
    if (this.momentum[a.side] < MOMENTUM.max) return false;
    if (this.side(a.side).some((m) => m.special !== null)) return false;
    return a.team.special.id !== 'rocket' || this.hasBall(a);
  }

  private trySpecial(a: Athlete): boolean {
    if (!this.canSpecial(a)) return false;
    const id = a.team.special.id;
    this.momentum[a.side] = 0;
    a.special = id;
    a.charge = 0;
    const wind = { earthshaker: 0.6, fortress: 0.25, windstep: 0.12, rocket: 0.5, stampede: 0.55, seconddeath: 0.35 }[id];
    setState(a, 'cast', wind);
    // You can still be tackled out of a wind-up, except when bracing.
    this.emit({ type: 'special', who: a.id, id, stage: 'start' });
    return true;
  }

  private fireSpecial(a: Athlete, it: Intent | null) {
    const id = a.special!;
    this.emit({ type: 'special', who: a.id, id, stage: 'fire' });
    const now = this.now;
    switch (id) {
      case 'earthshaker':
        for (const o of this.side(other(a.side))) {
          const dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z, d = hypot(dx, dz) || 1;
          if (d > 6.5 || o.pos.y > 0.7 || o.state === 'down') continue;
          this.applyHit(a, o, 62 - d * 4, dx / d, dz / d, 11 - d * 0.8, false);
        }
        // An open gate rattles in its frame and sticks.
        if (this.siege) {
          const f = this.forts[other(a.side)];
          if (f.open) { f.extend(SIEGE.quakeBonus); this.emit({ type: 'jam', side: f.side, who: a.id }); }
        }
        // applyHit may bounce the caster off a fortress; otherwise finish cleanly.
        if (a.state === 'cast') setState(a, 'recover', 0.3);
        a.special = null;
        break;
      case 'fortress':
        for (const m of this.side(a.side)) {
          if (m === a || dist2d(m.pos, a.pos) < 5) { m.fortressUntil = now + 6; m.grit = m.maxGrit; }
        }
        if (this.siege) for (const s of this.forts[a.side].targets) s.shieldUntil = now + SIEGE.shield;
        setState(a, 'move');
        break;
      case 'windstep':
        a.windstepUntil = now + 3.2;
        a.stamina = 1; a.exhausted = false;
        setState(a, 'move');
        break;
      case 'rocket':
        a.charge = 1;
        if (this.hasBall(a)) this.shoot(a, it, true);
        a.special = null;
        break;
      case 'stampede':
        setState(a, 'rush', this.siege ? 1.5 : 1.25);
        a.hitMask = 0;
        a.safeUntil = now + 1.3;
        break;
      case 'seconddeath':
        this.secondDeathUntil[a.side] = now + 9;
        for (const m of this.side(a.side)) {
          if (m.state === 'down') m.t = Math.max(m.t, m.dur - 0.15);
          m.grit = m.maxGrit; m.stamina = 1; m.exhausted = false;
        }
        // Old bones, old mortar: one broken ward knits itself back together.
        if (this.siege && !this.forts[a.side].open) {
          const s = this.forts[a.side].repair(this.rng);
          if (s) this.emit({ type: 'mend', side: a.side, index: s.index });
        }
        setState(a, 'move');
        a.special = null;
        break;
    }
    if ((id === 'fortress' && a.fortressUntil > now) || id === 'windstep') a.special = null;
  }

  // ---- the stone ----------------------------------------------------------

  private give(a: Athlete) {
    const b = this.ball;
    const prevMode = b.mode, from = b.thrower;
    b.mode = 'held'; b.holder = a.id; b.receiver = -1; b.tried = 0; b.idle = 0; b.heldFor = 0; b.rocket = b.hot = false; b.banks = 0;
    this.fuse = this.siege && this.inZone(a.pos.x, a.pos.z, a.side) ? SIEGE.fuse : 0;
    const thrower = from >= 0 ? this.athletes[from]! : null;
    if (thrower && prevMode === 'pass' && thrower.side === a.side && thrower !== a) {
      b.passer = from;
      thrower.stats.passes++;
      if (hypot(b.releaseX - a.pos.x, b.releaseZ - a.pos.z) > 3.5) this.creditPass(a.side);
      this.emit({ type: 'complete', who: a.id, from });
    } else if (thrower && prevMode === 'pass' && thrower.side !== a.side) {
      b.passer = -1;
      a.stats.interceptions++;
      this.addMomentum(a.side, MOMENTUM.interception);
      this.emit({ type: 'intercept', who: a.id, from });
    } else {
      if (!thrower || thrower.side !== a.side) b.passer = -1;
      this.emit({ type: 'pickup', who: a.id });
    }
    b.thrower = a.id;
    a.charge = 0;
    if (a.role === 'keeper' && gateZ(other(a.side)) * a.pos.z > 0 && Math.abs(a.pos.z) > PITCH.halfLength - PITCH.arcRadius) a.safeUntil = Math.max(a.safeUntil, this.now + CATCH.keeperGrace);
    if (a.state === 'leap' || a.state === 'recover') { /* finish the motion, stone in hand */ }
    this.humans[a.side]?.onGain(a);
    this.humans[other(a.side)]?.onLost();
    this.brains[a.side].onGain(a);
    this.carry(a);
  }

  private carry(a: Athlete) {
    const b = this.ball;
    const up = a.state === 'charge' || (a.state === 'cast' && a.special === 'rocket');
    const f = up ? -0.15 : a.radius * 0.95;
    b.pos.x = a.pos.x + Math.sin(a.facing) * f;
    b.pos.z = a.pos.z + Math.cos(a.facing) * f;
    b.pos.y = a.pos.y + (up ? 2.25 : 1.15);
    b.vel.x = a.vx; b.vel.y = 0; b.vel.z = a.vz;
    b.spin += DT * (2 + hypot(a.vx, a.vz) * 0.5);
  }

  private release(a: Athlete, mode: 'pass' | 'shot') {
    const b = this.ball;
    b.holder = -1; b.mode = mode; b.thrower = a.id; b.tried = 1 << a.id; b.idle = 0; b.hot = mode === 'shot'; b.banks = 0;
    this.fuse = 0;
    b.releaseX = a.pos.x; b.releaseZ = a.pos.z;
    b.pos.y = a.pos.y + 1.9;
    b.pos.x = clamp(b.pos.x, -PITCH.halfWidth + BALL.radius, PITCH.halfWidth - BALL.radius);
    b.pos.z = clamp(b.pos.z, -PITCH.halfLength + 0.6, PITCH.halfLength - 0.6);
    a.noCatchUntil = this.now + 0.4;
    a.charge = 0;
    setState(a, 'throw', 0.26);
  }

  /** Ballistic launch that arrives at (x, y, z) travelling at the given ground speed. */
  private launch(x: number, y: number, z: number, speed: number) {
    const b = this.ball;
    const dx = x - b.pos.x, dz = z - b.pos.z, d = hypot(dx, dz) || 0.001;
    const t = d / speed;
    b.vel.x = (dx / d) * speed; b.vel.z = (dz / d) * speed;
    b.vel.y = (y - b.pos.y + 0.5 * gravity(b) * t * t) / t;
    b.landX = x; b.landZ = z;
    return t;
  }

  private dropFrom(a: Athlete, vx: number, vz: number, vy = 4) {
    const b = this.ball;
    if (b.holder !== a.id) return;
    b.holder = -1; b.mode = 'free'; b.receiver = -1; b.tried = 0; b.idle = 0; b.hot = false;
    this.fuse = 0;
    b.releaseX = a.pos.x; b.releaseZ = a.pos.z;
    b.pos.x = clamp(b.pos.x, -PITCH.halfWidth + BALL.radius, PITCH.halfWidth - BALL.radius);
    b.pos.z = clamp(b.pos.z, -PITCH.halfLength + 0.6, PITCH.halfLength - 0.6);
    b.vel.x = vx; b.vel.z = vz; b.vel.y = vy;
    a.noCatchUntil = this.now + 0.85;
  }
  private dropBall() { const h = this.holder; if (h) this.dropFrom(h, 0, 0, 2); }

  private pass(a: Athlete, it: Intent) {
    const b = this.ball;
    const lob = it.pass === 'lob';
    const to = it.passTo >= 0 ? this.athletes[it.passTo]! : this.pickReceiver(a, it.mx, it.mz);
    const speed = lob ? PASS.lobSpeed * 0.86 : PASS.flatSpeed;
    this.release(a, 'pass');
    b.lob = lob; b.rocket = false;
    if (!to) {
      const m = hypot(it.mx, it.mz);
      const dx = m > 0.2 ? it.mx / m : Math.sin(a.facing), dz = m > 0.2 ? it.mz / m : Math.cos(a.facing);
      b.receiver = -1;
      this.launch(clamp(b.pos.x + dx * 11, -13, 13), 1.2, clamp(b.pos.z + dz * 11, -19, 19), speed);
    } else {
      b.receiver = to.id;
      // Lead the runner: iterate flight time a few times.
      let x = to.pos.x, z = to.pos.z;
      for (let i = 0; i < 3; i++) {
        const t = hypot(x - b.pos.x, z - b.pos.z) / speed;
        x = clamp(to.pos.x + to.vx * t * 0.85, -13.6, 13.6);
        z = clamp(to.pos.z + to.vz * t * 0.85, -19.6, 19.6);
      }
      const d = hypot(x - b.pos.x, z - b.pos.z);
      const err = (11 - a.def.ratings.accuracy) * 0.011 * d * this.brains[a.side].aimError(a);
      x = clamp(x + this.rng.bell() * err, -14, 14); z = clamp(z + this.rng.bell() * err, -20, 20);
      this.launch(x, 1.45, z, speed);
      a.facing = Math.atan2(x - a.pos.x, z - a.pos.z);
    }
    this.emit({ type: 'pass', who: a.id, to: b.receiver, lob });
    this.humans[a.side]?.onPass(b.receiver);
  }

  /** Best teammate for a pass in the given direction. */
  pickReceiver(a: Athlete, mx: number, mz: number): Athlete | null {
    const m = hypot(mx, mz);
    const dx = m > 0.2 ? mx / m : Math.sin(a.facing), dz = m > 0.2 ? mz / m : Math.cos(a.facing);
    let best: Athlete | null = null, score = -Infinity;
    for (const o of this.side(a.side)) {
      if (o === a || o.state === 'down') continue;
      const ox = o.pos.x - a.pos.x, oz = o.pos.z - a.pos.z, d = hypot(ox, oz) || 1;
      const align = (ox * dx + oz * dz) / d;
      let near = 9;
      for (const e of this.side(other(a.side))) near = Math.min(near, dist2d(e.pos, o.pos));
      const s = align * (m > 0.2 ? 2.6 : 1) - Math.abs(d - 9) * 0.035 + Math.min(near, 4) * 0.12
        - (o.role === 'keeper' ? 0.9 : 0) + (oz * attackDir(a.side)) * 0.012;
      if (s > score) { score = s; best = o; }
    }
    return best;
  }

  /** Where target number i sits: 0..2 are seals, 3..5 are spots inside the gate mouth. */
  targetPoint(side: Side, i: number): V3 {
    const f = this.forts[other(side)];
    if (i < 3) return f.seals[i]!.pos;
    return { x: (i - 4) * 2.2, y: 2.02, z: gateZ(side) };
  }

  /** Choose what a throw is lined up on: the live target nearest the stick, or the least guarded one. */
  pickTarget(a: Athlete, it: Intent | null): number {
    const f = this.forts[other(a.side)];
    const options = f.open ? [3, 4, 5] : f.targets.map((s) => s.index);
    let dx = it?.aimDir ? it.aimDir.x : it?.mx ?? 0, dz = it?.aimDir ? it.aimDir.z : it?.mz ?? 0;
    const m = hypot(dx, dz), aimed = m > 0.3;
    if (aimed) { dx /= m; dz /= m; }
    let best = options[0] ?? 1, score = -Infinity;
    for (const i of options) {
      const p = this.targetPoint(a.side, i), tx = p.x - a.pos.x, tz = p.z - a.pos.z, d = hypot(tx, tz) || 1;
      let guard = 9;
      for (const e of this.side(other(a.side))) {
        if (e.state === 'down') continue;
        const s = segDist(e.pos.x, e.pos.z, a.pos.x, a.pos.z, p.x, p.z);
        if (s.t > 0.12) guard = Math.min(guard, s.d);
      }
      // Sideways pushes on the stick matter more than pushing forwards, which everybody does anyway.
      const lean = aimed ? (it?.aimDir ? ((tx * dx + tz * dz) / d) * 6 : (tx / d) * dx * 5 + (Math.abs(dx) < 0.35 ? -Math.abs(tx / d) * 1.5 : 0)) : 0;
      const s = lean + Math.min(guard, 3) * (aimed ? 0.25 : 0.9) - d * 0.05 + (i === a.target ? 0.25 : 0);
      if (s > score) { score = s; best = i; }
    }
    return best;
  }

  private siegeShot(a: Athlete, it: Intent | null, rocket: boolean) {
    const b = this.ball, R = a.def.ratings, c = a.charge;
    const sweet = rocket || (c >= SHOT.sweetMin && c <= SHOT.sweetMax);
    const p = this.targetPoint(a.side, it?.target ?? this.pickTarget(a, it));
    const dist = hypot(a.pos.x - p.x, a.pos.z - p.z);
    const speed = rocket ? 34 : SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * c + R.power * 0.25;
    let near = 9;
    for (const e of this.side(other(a.side))) if (e.state !== 'down') near = Math.min(near, dist2d(e.pos, a.pos));
    const spread = (0.6 + (10 - R.accuracy) * 0.12) * (0.35 + dist / 12)
      * (sweet ? 0.35 : 0.85 + c * 0.7) * (near < 2 ? 1.3 : 1) * SIEGE.spread[a.team.id] * this.brains[a.side].aimError(a);
    const tx = clamp(p.x + this.rng.bell() * spread * 1.7, -14, 14), ty = Math.max(0.5, p.y + this.rng.bell() * spread * 0.7);
    this.release(a, 'shot');
    b.lob = false; b.rocket = rocket; b.receiver = -1;
    b.vel.x = b.vel.y = b.vel.z = 0;
    this.launch(tx, ty, p.z, speed);
    a.facing = Math.atan2(tx - a.pos.x, p.z - a.pos.z);
    a.stats.shots++;
    this.shotSweet = sweet;
    this.emit({ type: 'shot', who: a.id, long: dist > 14, rocket, sweet });
    this.brains[0].onShot(); this.brains[1].onShot();
  }

  /** The stone against the wards: breaks, shields and the rebound that follows. */
  private checkSeals(): boolean {
    const b = this.ball;
    if (b.holder >= 0) return false;
    for (const f of this.forts) {
      if (b.pos.z * f.end < PITCH.halfLength - 6) continue;
      const s = f.touch(b.prev, b.pos);
      if (!s) continue;
      const speed = hypot(b.vel.x, b.vel.y, b.vel.z);
      // Leaving, or being thrown out by its own defenders: no contact.
      if ((s.pos.x - b.prev.x) * b.vel.x + (s.pos.z - b.prev.z) * b.vel.z <= 0) continue;
      if (b.mode === 'pass' && b.thrower >= 0 && this.athletes[b.thrower]!.side === f.side) continue;
      const live = b.hot && speed > SIEGE.breakSpeed;
      const who = b.thrower, from = who >= 0 ? this.athletes[who]! : null;
      this.bounceOff(s, f, speed);
      if (!live) { this.emit({ type: 'bounce', pos: { ...b.pos }, speed, wall: true }); if (b.mode === 'pass') this.loosen(); return true; }
      const rocket = b.rocket, bank = b.banks > 0;
      this.loosen();
      if (s.shieldUntil > this.now && !rocket) {
        s.shieldUntil = 0;
        this.emit({ type: 'shielded', side: f.side, index: s.index, who, pos: { ...s.pos } });
        return true;
      }
      const own = !!from && from.side === f.side;
      const opened = f.break(s);
      if (from && !own) {
        from.stats.seals++;
        this.addMomentum(from.side, MOMENTUM.seal);
        // An elf mid-Windstep whistles and the stone comes straight back.
        if (from.windstepUntil > this.now && from.state !== 'down') this.recall(from);
      }
      this.addMomentum(f.side, MOMENTUM.sealLost);
      this.emit({ type: 'seal', side: f.side, index: s.index, who, pos: { ...s.pos }, standing: f.standing, own, bank, rocket });
      if (rocket) {
        // Goblin engineering: anyone guarding that ward gets the shrapnel.
        for (const o of this.side(f.side)) {
          const dx = o.pos.x - s.pos.x, dz = o.pos.z - s.pos.z, d = hypot(dx, dz) || 1;
          if (d < 5.5 && o.state !== 'down' && o.fortressUntil < this.now) this.stagger(o, dx / d, dz / d, 9, false);
        }
      }
      if (opened) {
        this.emit({ type: 'gateopen', side: f.side, who });
        // The blast also spits the stone back out over the siege line, where the attackers are waiting.
        if (b.mode === 'free') {
          this.launch(clamp(b.pos.x * 0.5 + this.rng.range(-4, 4), -11, 11), 1, f.end * (PITCH.halfLength - this.rng.range(8.5, 12.5)), 11);
          b.vel.y += 2;
          b.mode = 'free';
        }
        // The gate goes up with a bang that bowls over whoever was minding it.
        for (const o of this.side(f.side)) {
          const dx = o.pos.x, dz = o.pos.z - f.end * PITCH.halfLength, d = hypot(dx, dz) || 1;
          if (d < SIEGE.blast && o.state !== 'down' && o.fortressUntil < this.now) { this.stagger(o, dx / d, dz / d, 10 - d * 0.6, false); o.vy = 5; }
        }
      }
      return true;
    }
    return false;
  }

  private bounceOff(s: Seal, f: Fortress, speed: number) {
    const b = this.ball;
    const nx = clamp(b.pos.x - s.pos.x, -0.8, 0.8) + this.rng.range(-0.55, 0.55), nz = -f.end, l = hypot(nx, nz);
    const out = clamp(speed * 0.42, 5, 11);
    b.pos.x = s.pos.x + (nx / l) * (SIEGE.sealRadius + BALL.radius); b.pos.z = s.pos.z + (nz / l) * (SIEGE.sealRadius + BALL.radius);
    b.vel.x = (nx / l) * out; b.vel.z = (nz / l) * out; b.vel.y = this.rng.range(4.5, 7.5);
  }

  private recall(a: Athlete) {
    const b = this.ball;
    b.hot = false;
    this.launch(clamp(a.pos.x + a.vx * 0.4, -13, 13), 1.5, clamp(a.pos.z + a.vz * 0.4, -19, 19), 15);
    b.mode = 'pass'; b.thrower = a.id; b.receiver = a.id; b.tried = 0;
    a.noCatchUntil = 0;
  }

  /** The throw is over; the stone is anybody's. */
  private loosen() { const b = this.ball; b.mode = 'free'; b.hot = false; b.tried = 0; b.receiver = -1; b.rocket = false; b.idle = 0; }

  private shoot(a: Athlete, it: Intent | null, rocket = false) {
    if (this.siege) { this.siegeShot(a, it, rocket); return; }
    const b = this.ball;
    const R = a.def.ratings;
    const c = a.charge;
    const sweet = rocket || (c >= SHOT.sweetMin && c <= SHOT.sweetMax);
    const gz = gateZ(a.side);
    const dist = hypot(a.pos.x, a.pos.z - gz);
    const speed = rocket ? 34 : SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * c + R.power * 0.25;
    let ax: number;
    if (it?.aim !== null && it?.aim !== undefined) ax = clamp(it.aim, -1, 1) * 2.75;
    else if (it && Math.abs(it.mx) > 0.35) ax = Math.sign(it.mx) * 2.45;
    else {
      // No aim input: favour the side the keeper is not covering.
      const k = this.athletes[other(a.side) * 5]!;
      ax = k.pos.x > 0 ? -1.7 : 1.7;
    }
    let near = 9;
    for (const e of this.side(other(a.side))) if (e.state !== 'down') near = Math.min(near, dist2d(e.pos, a.pos));
    const pressured = near < 2 ? 1.3 : 1;
    const spread = (0.62 + (10 - R.accuracy) * 0.13) * (0.4 + dist / 11)
      * (sweet ? 0.4 : 0.85 + c * 0.75) * pressured * this.brains[a.side].aimError(a);
    const tx = ax + this.rng.bell() * spread * 1.5;
    const ty = 2.02 + this.rng.bell() * spread * 0.75;
    this.release(a, 'shot');
    b.lob = false; b.rocket = rocket; b.receiver = -1;
    b.vel.x = b.vel.y = b.vel.z = 0;
    this.launch(tx, Math.max(0.3, ty), gz, speed);
    a.facing = Math.atan2(tx - a.pos.x, gz - a.pos.z);
    a.stats.shots++;
    this.shotSweet = sweet;
    this.emit({ type: 'shot', who: a.id, long: pointsFor(a.pos.x, a.pos.z, a.side) === 3, rocket, sweet });
    this.brains[other(a.side)].onShot();
  }
  private shotSweet = false;

  private moveBall() {
    const b = this.ball;
    if (b.holder >= 0) { this.carry(this.athletes[b.holder]!); this.wriggle(); return; }
    b.vel.y -= gravity(b) * DT;
    if (b.mode === 'free') {
      const drag = Math.max(0, 1 - BALL.airDrag * DT);
      b.vel.x *= drag; b.vel.z *= drag;
    }
    b.pos.x += b.vel.x * DT; b.pos.y += b.vel.y * DT; b.pos.z += b.vel.z * DT;
    const ground = hypot(b.vel.x, b.vel.z);
    b.spin += DT * ground * 1.4;

    if (this.siege && this.checkSeals()) { this.tryCatches(); return; }
    if (this.checkGate()) return;
    this.walls();

    if (b.pos.y < BALL.radius) {
      b.pos.y = BALL.radius;
      const hit = -b.vel.y;
      if (hit > 2.2) {
        b.vel.y = hit * BALL.bounce;
        b.vel.x *= 0.86; b.vel.z *= 0.86;
        this.emit({ type: 'bounce', pos: { ...b.pos }, speed: hit, wall: false });
      } else b.vel.y = 0;
      b.hot = false;
      if (b.mode === 'shot') this.endShot(false);
      else if (b.mode === 'pass') { b.mode = 'free'; b.receiver = -1; b.tried = 0; }
      const f = Math.max(0, 1 - BALL.groundFriction * DT);
      b.vel.x *= f; b.vel.z *= f;
    }

    this.tryCatches();
    if (b.mode === 'free') {
      b.idle += DT;
      if (b.idle > BALL.stallTime) {
        b.idle = 0;
        const dx = -b.pos.x, dz = -b.pos.z, d = hypot(dx, dz) || 1;
        b.vel.x = (dx / d) * 7; b.vel.z = (dz / d) * 7; b.vel.y = 10;
        this.emit({ type: 'stall' });
      }
    }
  }

  /** The stone gets bored of being cuddled. */
  private wriggle() {
    const b = this.ball, h = this.holder!;
    if (h.state === 'cast' || (this.cfg.practice && !this.siege)) return;
    const was = b.heldFor;
    if (!this.cfg.practice && (this.secondDeathUntil[h.side] <= this.now || !this.siege)) b.heldFor += DT; // dead hands do not let go
    const warn = this.siege ? SIEGE.holdWarning : BALL.holdWarning;
    if (was < warn && b.heldFor >= warn) this.emit({ type: 'restless', who: h.id });
    const inside = this.fuse > 0;
    if (inside) this.fuse = Math.max(0, this.fuse - DT);
    const burst = inside && this.fuse <= 0;
    if (b.heldFor < this.holdLimit && !burst) return;
    const d = hypot(h.pos.x, h.pos.z) || 1;
    this.dropFrom(h, (-h.pos.x / d) * 7, (-h.pos.z / d) * 7, 9);
    b.passer = -1;
    h.noCatchUntil = this.now + (this.siege ? 0.9 : 2);
    if (this.siege) { setState(h, 'stagger', 0.45); h.vx *= 0.3; h.vz *= 0.3; h.charge = 0; this.emit({ type: 'overload', who: h.id, zone: burst }); }
    else this.emit({ type: 'stall' });
  }

  private endShot(wide: boolean) {
    const b = this.ball;
    this.emit({ type: 'miss', who: b.thrower, wide });
    b.mode = 'free'; b.tried = 0; b.rocket = false;
  }

  /** Swept check against both gates. Returns true when a goal was scored. */
  private checkGate(): boolean {
    const b = this.ball;
    const end = Math.sign(b.vel.z) as 1 | -1 | 0;
    if (!end) return false;
    const plane = end * (PITCH.halfLength - BALL.radius);
    const c = sweepGate(b.prev, b.pos, plane);
    if (!c) {
      // Inside the tunnel already: score on the true goal plane.
      const g = sweepGate(b.prev, b.pos, end * PITCH.halfLength);
      if (g) { this.goal(end); return true; }
      return false;
    }
    if (c.inside && this.siege && !this.forts[end === 1 ? 0 : 1].open) {
      b.pos.z = plane - end * 0.001;
      const v = Math.abs(b.vel.z);
      b.vel.z *= -SIEGE.wallBounce; b.vel.y = Math.abs(b.vel.y) * 0.5 + this.rng.range(2, 5); b.vel.x += this.rng.range(-3, 3);
      this.emit({ type: 'reject', pos: { x: c.x, y: c.y, z: plane }, speed: v });
      this.loosen();
      return false;
    }
    if (c.inside) {
      if (Math.abs(b.pos.z) >= PITCH.halfLength) { this.goal(end); return true; }
      return false;
    }
    // Outside the opening: rebound off wall or frame.
    b.pos.z = plane - end * 0.001;
    const speed = Math.abs(b.vel.z);
    b.vel.z *= -(this.siege ? SIEGE.wallBounce : BALL.wallBounce);
    if (c.frame) {
      b.vel.x += this.rng.range(-4, 4); b.vel.y = Math.abs(b.vel.y) * 0.5 + this.rng.range(2, 6);
      b.vel.z *= 0.75;
      this.emit({ type: 'post', pos: { x: c.x, y: c.y, z: plane }, speed });
      if (b.mode === 'shot') { this.emit({ type: 'miss', who: b.thrower, wide: false }); }
    } else {
      this.emit({ type: 'bounce', pos: { x: c.x, y: c.y, z: plane }, speed, wall: true });
      if (b.mode === 'shot') this.emit({ type: 'miss', who: b.thrower, wide: true });
    }
    b.mode = 'free'; b.tried = 0; b.receiver = -1; b.rocket = b.hot = false;
    return false;
  }

  private walls() {
    const b = this.ball;
    const mx = PITCH.halfWidth - BALL.radius;
    if (Math.abs(b.pos.x) > mx) {
      b.pos.x = Math.sign(b.pos.x) * mx;
      const s = Math.abs(b.vel.x);
      b.vel.x *= -(this.siege ? SIEGE.wallBounce : BALL.wallBounce);
      b.banks++;
      if (s > 2) this.emit({ type: 'bounce', pos: { ...b.pos }, speed: s, wall: true });
      // Banked passes and shots stay live, but anyone may now have another go.
      b.tried = 0;
      if (b.mode === 'pass') { b.mode = 'free'; b.receiver = -1; }
    }
    const mz = PITCH.halfLength - BALL.radius;
    if (Math.abs(b.pos.z) > mz) {
      const c = Math.abs(b.pos.x) <= PITCH.gateHalfWidth && b.pos.y >= PITCH.gateMinY && b.pos.y <= PITCH.gateMaxY;
      if (!c) { b.pos.z = Math.sign(b.pos.z) * mz; if (b.vel.z * b.pos.z > 0) b.vel.z *= -BALL.wallBounce; }
    }
  }

  private tryCatches() {
    const b = this.ball;
    const speed = hypot(b.vel.x, b.vel.z);
    const shooter = b.mode === 'shot' ? this.athletes[b.thrower]! : null;
    const sender = b.mode === 'pass' ? this.athletes[b.thrower]! : null;
    let best: Athlete | null = null, bestD = Infinity;
    for (const a of this.active) {
      if (a.noCatchUntil > this.now || b.tried & (1 << a.id)) continue;
      if (a.state !== 'move' && a.state !== 'leap' && a.state !== 'recover' && a.state !== 'throw') continue;
      if (shooter && a.side === shooter.side) continue;
      const keeper = !!shooter && a.role === 'keeper' && Math.abs(a.pos.z) > PITCH.halfLength - 6;
      const hand = a.def.ratings.handling;
      let reach = CATCH.radius + hand * 0.02;
      if (keeper) reach = (1.5 + hand * 0.045) * (1 - this.keeperFatigue * 0.55);
      else if (b.receiver === a.id) reach = PASS.assistRadius;
      const d = hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      const top = a.pos.y + CATCH.height + (keeper ? 0.55 : 0);
      if (d > reach || b.pos.y > top) continue;
      if (d < bestD) { best = a; bestD = d; if (keeper) { bestD = -1; } }
    }
    if (!best) return;
    const a = best;
    const hand = a.def.ratings.handling;
    b.tried |= 1 << a.id;
    if (shooter) {
      const d = hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      if (a.role === 'keeper' && Math.abs(a.pos.z) > PITCH.halfLength - 6) {
        const reach = 1.5 + hand * 0.045;
        const p = 0.74 + hand * 0.032 - (speed - 18) * 0.018 - (d / reach) * 0.26
          - (this.shotSweet ? 0.09 : 0) - (this.siege && this.forts[a.side].open ? SIEGE.exposed + (b.rocket ? 0.15 : 0) : 0) - (b.rocket ? -0.16 : 0) - this.keeperFatigue * 0.45;
        if (this.rng.chance(p)) {
          a.stats.saves++;
          this.addMomentum(a.side, MOMENTUM.save);
          const held = !b.rocket && this.rng.chance(0.75 - (speed - 18) * 0.04);
          const from = b.thrower;
          if (held) { b.mode = 'free'; b.thrower = -1; a.safeUntil = this.now + 1.3; this.give(a); }
          else {
            this.deflect(a, 0.35);
            if (b.rocket) { this.stagger(a, 0, -attackDir(a.side), 8, false); b.rocket = false; }
          }
          this.emit({ type: 'save', who: a.id, from, held });
        }
        return;
      }
      // Outfield block: only realistic close to the shooter or with a leap.
      const p = 0.16 + hand * 0.015 + (a.state === 'leap' ? 0.4 : 0) - (b.rocket ? 0.4 : 0);
      if (this.rng.chance(p)) {
        const from = b.thrower;
        this.deflect(a, 0.3);
        this.emit({ type: 'block', who: a.id, from });
      }
      return;
    }
    if (sender) {
      let p: number;
      if (a.id === b.receiver) p = 0.955 + hand * 0.004;
      else if (a.side === sender.side) p = 0.85;
      else p = 0.24 + hand * 0.03 + (a.state === 'leap' ? 0.3 : 0) - (b.lob ? 0.05 : 0);
      if (this.rng.chance(p)) this.give(a);
      else if (a.side !== sender.side ? this.rng.chance(0.3) : true) this.deflect(a, 0.4);
      return;
    }
    // Loose stone: only really quick ones can be fumbled.
    if (speed > 15 && !this.rng.chance(0.45 + hand * 0.05)) { this.deflect(a, 0.5); return; }
    this.give(a);
  }

  private deflect(a: Athlete, keep: number) {
    const b = this.ball;
    b.vel.x = b.vel.x * -keep + this.rng.range(-5, 5);
    b.vel.z = b.vel.z * -keep + this.rng.range(-2, 2);
    b.vel.y = this.rng.range(4, 8);
    b.mode = 'free'; b.receiver = -1; b.tried = 0; b.lob = false;
    a.noCatchUntil = this.now + 0.45;
  }

  private goal(end: 1 | -1) {
    const b = this.ball;
    const side: Side = end === attackDir(0) ? 0 : 1;
    const t = b.thrower >= 0 ? this.athletes[b.thrower]! : null;
    const own = !!t && t.side !== side;
    const points = this.siege ? 1 : pointsFor(b.releaseX, b.releaseZ, side, own || !t);
    this.score[side] += points;
    if (t && !own) {
      t.stats.goals++; t.stats.points += points;
      if (b.passer >= 0 && b.passer !== t.id && this.athletes[b.passer]!.side === side) this.athletes[b.passer]!.stats.assists++;
    }
    const assist = !own && t && b.passer >= 0 && b.passer !== t.id && this.athletes[b.passer]!.side === side ? b.passer : -1;
    this.addMomentum(side, this.siege ? MOMENTUM.breach : points === 3 ? MOMENTUM.goal3 : MOMENTUM.goal);
    this.addMomentum(other(side), MOMENTUM.conceded);
    this.lastConceded = other(side);
    this.emit({
      type: 'goal', side, who: t?.id ?? -1, assist, points, own, rocket: b.rocket,
      buzzer: this.period < 3 && this.clock <= 0 && !this.cfg.practice,
    });
    b.mode = 'goal';
    b.receiver = -1;
    for (const a of this.active) {
      if (a.state !== 'down') { setState(a, a.side === side ? 'cheer' : 'sulk'); a.vx *= 0.3; a.vz *= 0.3; }
    }
    this.setPhase('goal', this.cfg.practice ? 1.6 : this.siege ? PHASE.breach : PHASE.goal);
  }

  /** After the whistle the stone just rolls to a stop. */
  private coastBall() {
    const b = this.ball;
    if (b.mode === 'goal') { this.moveBallInNet(); return; }
    b.mode = 'free';
    b.vel.y -= BALL.gravity * DT;
    b.pos.x += b.vel.x * DT; b.pos.y += b.vel.y * DT; b.pos.z += b.vel.z * DT;
    b.vel.x *= 0.985; b.vel.z *= 0.985;
    if (b.pos.y < BALL.radius) { b.pos.y = BALL.radius; b.vel.y = Math.abs(b.vel.y) > 2 ? Math.abs(b.vel.y) * 0.5 : 0; }
    this.walls();
  }

  private moveBallInNet() {
    const b = this.ball;
    if (b.mode !== 'goal') return;
    b.vel.y -= BALL.gravity * DT;
    b.pos.x += b.vel.x * DT; b.pos.y += b.vel.y * DT; b.pos.z += b.vel.z * DT;
    b.spin += DT * 6;
    const deep = PITCH.halfLength + 1.5;
    if (Math.abs(b.pos.z) > deep) { b.pos.z = Math.sign(b.pos.z) * deep; b.vel.z *= -0.1; b.vel.x *= 0.4; }
    if (Math.abs(b.pos.x) > PITCH.gateHalfWidth - 0.3) { b.pos.x = Math.sign(b.pos.x) * (PITCH.gateHalfWidth - 0.3); b.vel.x *= -0.4; }
    const floor = PITCH.gateMinY + BALL.radius;
    if (b.pos.y < floor) { b.pos.y = floor; b.vel.y = Math.abs(b.vel.y) * 0.4; b.vel.x *= 0.9; b.vel.z *= 0.9; }
  }

  /** Practice helper: hand the stone to an athlete. */
  gift(id: number) {
    const b = this.ball;
    if (b.holder >= 0) this.dropBall();
    b.mode = 'free'; b.thrower = -1; b.vel = { x: 0, y: 0, z: 0 };
    this.athletes[id]!.noCatchUntil = 0;
    this.give(this.athletes[id]!);
  }

  /** Man of the match, by a simple weighted tally. */
  mvp(): Athlete {
    const v = (a: Athlete) => a.stats.points * (this.siege ? 5 : 2) + a.stats.seals * 2 + a.stats.assists * 2 + a.stats.saves * 1.6 + a.stats.interceptions * 1.2
      + a.stats.steals * 0.8 + a.stats.knockouts * 0.8 + a.stats.passes * 0.12 + (a.side === this.winner ? 1.5 : 0);
    return [...this.active].sort((p, q) => v(q) - v(p))[0]!;
  }
}

/** Rockets fly nearly flat. */
const gravity = (b: Ball) => BALL.gravity * (b.rocket ? 0.25 : 1);

export function setState(a: Athlete, s: Athlete['state'], dur = 0) { a.state = s; a.t = 0; a.dur = dur; }

function steer(a: Athlete, tx: number, tz: number, accel: number) {
  const dx = tx - a.vx, dz = tz - a.vz, d = hypot(dx, dz), m = accel * DT;
  if (d <= m) { a.vx = tx; a.vz = tz; } else { a.vx += (dx / d) * m; a.vz += (dz / d) * m; }
}
function turnTo(a: Athlete, ang: number, rate: number) {
  a.facing += clamp(angleDelta(a.facing, ang), -rate * DT, rate * DT);
}

function makeAthlete(side: Side, slot: number, def: Athlete['def'], team: TeamDef): Athlete {
  const maxGrit = TACKLE.baseGrit + def.ratings.toughness * TACKLE.gritPerToughness;
  return {
    id: side * 5 + slot, side, slot, def, role: (['keeper', 'anchor', 'wing', 'runner', 'striker'] as const)[slot]!, team,
    pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, vx: 0, vz: 0, vy: 0, facing: 0,
    state: 'move', t: 0, dur: 0, dirX: 0, dirZ: 1, grit: maxGrit, maxGrit, stamina: 1, exhausted: false,
    radius: team.feel.radius, sprinting: false, charge: 0, target: -1, noCatchUntil: 0, safeUntil: 0, fortressUntil: 0, windstepUntil: 0,
    hitMask: 0, special: null, stats: emptyStats(),
  };
}
