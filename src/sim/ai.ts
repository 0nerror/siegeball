/**
 * Team AI. Each side plans roles once per step (cheap) and each athlete re-decides on a
 * difficulty-dependent timer. Difficulty only changes reaction time and accuracy.
 */
import { BALL, DT, PITCH, SHOT } from './constants';
import { clamp, dist2d, hypot, segDist } from './math';
import type { Match } from './match';
import { attackDir, gateZ, other } from './rules';
import { emptyIntent, type Athlete, type Difficulty, type Intent, type Side } from './types';

interface Skill {
  /** Seconds between decisions. */
  think: number;
  /** Keeper reaction delay to a shot. */
  react: number;
  aim: number;
  /** Chance per decision of committing to a tackle in range. */
  tackle: number;
  tackleRest: number;
  dodge: number;
  /** How well shots are timed: chance to release in the sweet window. */
  timing: number;
  /** 0..1 tactical judgement in a siege: reading lanes, guarding wards, playing the clock. */
  wits: number;
}

export const SKILL: Record<Difficulty, Skill> = {
  rookie: { think: 0.42, react: 0.36, aim: 1.55, tackle: 0.3, tackleRest: 2.1, dodge: 0.08, timing: 0.15, wits: 0.3 },
  pro: { think: 0.26, react: 0.24, aim: 1.15, tackle: 0.5, tackleRest: 1.35, dodge: 0.25, timing: 0.4, wits: 0.68 },
  legend: { think: 0.15, react: 0.15, aim: 0.9, tackle: 0.75, tackleRest: 0.85, dodge: 0.5, timing: 0.7, wits: 0.97 },
};

export type Job = 'keeper' | 'chase' | 'press' | 'mark' | 'cover' | 'carry' | 'receive' | 'support' | 'guard' | 'escort';

export interface Mind {
  job: Job;
  next: number;
  /** Desired destination. */
  x: number; z: number;
  sprint: boolean;
  mark: number;
  tackleAt: number;
  chargeTo: number;
  target: number;
  act: Intent | null;
  heldFor: number;
  /** Wobble so support runs do not look stamped out. */
  phase: number;
}

export class AiSide {
  readonly minds: Mind[] = [];
  readonly skill: Skill;
  private chaser = -1;
  private presser = -1;
  protected shotAt = -99;
  protected readonly dir: 1 | -1;

  constructor(protected m: Match, readonly side: Side) {
    // Human team mates are never dumber than "pro".
    const human = m.cfg.humans[side];
    const d = human && m.cfg.difficulty === 'rookie' ? 'pro' : m.cfg.difficulty;
    this.skill = SKILL[d];
    this.dir = attackDir(side);
    for (let i = 0; i < 5; i++) {
      this.minds.push({
        job: 'support', next: 0, x: 0, z: 0, sprint: false, mark: -1, tackleAt: -9, chargeTo: 0.8, target: -1,
        act: null, heldFor: 0, phase: i * 1.7,
      });
    }
  }

  /**
   * This side has a person on it. The athlete they steer is never given a job, because nobody can make them do it:
   * the other four cover everything themselves, mark tighter and hit more, so whatever the player does is a bonus.
   */
  protected get helping() { return !!this.m.humans[this.side] && !this.m.cfg.practice; }

  jobOf(a: Athlete): Job { return this.minds[a.slot]!.job; }

  /** Human-controlled athletes always shoot and pass at their own skill. */
  aimError(a: Athlete): number {
    return this.m.controlled[this.side] === a.id ? 1 : this.skill.aim;
  }

  onShot() { this.shotAt = this.m.now; }
  onGain(a: Athlete) {
    const mind = this.minds[a.slot]!;
    mind.heldFor = 0;
    mind.act = null;
    mind.next = this.m.now + this.skill.think * 0.7;
  }

  // ---- role assignment ----------------------------------------------------

  /** Seconds for an athlete to reach where the stone will be. */
  private timeToBall(a: Athlete): number {
    const b = this.m.ball;
    const v = this.m.maxSpeed(a) * 1.25;
    let t = 0;
    for (let i = 0; i < 3; i++) {
      const x = clamp(b.pos.x + b.vel.x * t * 0.8, -14, 14), z = clamp(b.pos.z + b.vel.z * t * 0.8, -20, 20);
      t = Math.min(2.5, hypot(x - a.pos.x, z - a.pos.z) / v);
    }
    return t;
  }

  plan() {
    const m = this.m, b = m.ball;
    const mates = m.side(this.side);
    const poss = m.inPossession;
    const steered = m.controlled[this.side], helping = this.helping;
    const able = (a: Athlete) => a.state !== 'down' && a.role !== 'keeper';

    // Exactly one chaser when the stone is loose.
    if (poss === null) {
      let best = -1, bt = Infinity;
      for (const a of mates) {
        if (!able(a) || (helping && a.id === steered)) continue;
        // Hysteresis: the current chaser keeps the job unless clearly beaten.
        const t = this.timeToBall(a) - (a.id === this.chaser ? 0.25 : 0);
        if (t < bt) { bt = t; best = a.id; }
      }
      this.chaser = best;
      // If the human is closest but not going for it, someone else steps up.
      if (best === steered && best >= 0) {
        const h = m.athletes[best]!;
        const toward = (b.pos.x - h.pos.x) * h.vx + (b.pos.z - h.pos.z) * h.vz;
        if (b.idle > 0.7 && toward <= 0) {
          let second = -1; bt = Infinity;
          for (const a of mates) if (able(a) && a.id !== steered) { const t = this.timeToBall(a); if (t < bt) { bt = t; second = a.id; } }
          this.chaser = second;
        }
      }
      this.presser = -1;
    } else this.chaser = -1;

    // Exactly one presser on the carrier.
    if (poss === other(this.side)) {
      const h = m.holder ?? m.athletes[b.receiver >= 0 ? b.receiver : b.thrower]!;
      let best = -1, bd = Infinity;
      for (const a of mates) {
        if (!able(a) || a.id === steered) continue;
        // Prefer goal-side defenders.
        const goalSide = (a.pos.z - h.pos.z) * -this.dir > -1 ? 0 : 2.5;
        const d = dist2d(a.pos, h.pos) + goalSide - (a.id === this.presser ? 1.6 : 0);
        if (d < bd) { bd = d; best = a.id; }
      }
      this.presser = best;
    }

    const threats = poss === other(this.side)
      ? m.side(other(this.side)).filter((o) => o.id !== b.holder && o.role !== 'keeper' && o.state !== 'down')
        .sort((p, q) => (p.pos.z - q.pos.z) * this.dir)
      : [];
    const taken = new Set<number>();
    const marks = helping && threats.length ? this.manToMan(threats, mates.filter((a) => able(a) && a.id !== steered && a.id !== this.presser)) : null;
    const escort = helping && poss === this.side ? this.pickEscort() : -1;
    for (const a of mates) {
      const mind = this.minds[a.slot]!;
      if (a.role === 'keeper') mind.job = m.hasBall(a) ? 'carry' : 'keeper';
      else if (m.hasBall(a)) mind.job = 'carry';
      else if (b.mode === 'pass' && b.receiver === a.id) mind.job = 'receive';
      else if (a.id === this.chaser) mind.job = 'chase';
      else if (a.id === this.presser) mind.job = 'press';
      else if (a.id === escort) mind.job = 'escort';
      else if (marks) {
        const t = marks.get(a.id);
        if (t !== undefined) { mind.mark = t; mind.job = 'mark'; } else mind.job = 'cover';
      } else if (poss === other(this.side)) {
        if (a.role === 'anchor') mind.job = 'cover';
        else {
          let pick = threats.find((t) => t.id === mind.mark && !taken.has(t.id));
          pick ??= threats.filter((t) => !taken.has(t.id)).sort((p, q) => dist2d(p.pos, a.pos) - dist2d(q.pos, a.pos))[0];
          if (pick) { taken.add(pick.id); mind.mark = pick.id; mind.job = 'mark'; } else mind.job = 'cover';
        }
      } else mind.job = 'support';
      if (mind.job !== 'mark') mind.mark = -1;
    }
  }

  /**
   * Pair free defenders with rivals so that the running adds up to as little as possible. Pairs stick, or everyone
   * would spend the match swapping. When there are not enough bodies the least dangerous rival, or the one the
   * player is already on, is left over.
   */
  private manToMan(threats: Athlete[], free: Athlete[]): Map<number, number> {
    const me = this.m.athletes[this.m.controlled[this.side]], own = -gateZ(this.side);
    const spare = threats.map((t) => 12 - Math.abs(t.pos.z - own) * 0.25 - (me && dist2d(t.pos, me.pos) < 2.6 ? 6 : 0));
    let best: number[] = [], low = Infinity;
    const pick: number[] = [];
    const pair = (k: number, cost: number) => {
      if (k === free.length) {
        const total = threats.reduce((c, _, i) => c + (pick.includes(i) ? 0 : spare[i]!), cost);
        if (total < low) { low = total; best = [...pick]; }
        return;
      }
      const a = free[k]!, was = this.minds[a.slot]!.mark;
      threats.forEach((t, i) => {
        if (pick.includes(i)) return;
        pick.push(i); pair(k + 1, cost + dist2d(a.pos, t.pos) - (was === t.id ? 4 : 0)); pick.pop();
      });
      if (free.length > threats.length) { pick.push(-1); pair(k + 1, cost); pick.pop(); }
    };
    pair(0, 0);
    return new Map(best.flatMap((i, k) => (i < 0 ? [] : [[free[k]!.id, threats[i]!.id] as [number, number]])));
  }

  /** The rival closest to flattening our carrier. */
  private danger(): Athlete | null {
    const h = this.m.holder;
    if (!h || h.side !== this.side) return null;
    const { o, d } = this.nearestFoe(h.pos);
    return o && d < 8 ? o : null;
  }

  /** One team mate runs interference for the carrier. The deepest player stays home. */
  private pickEscort(): number {
    const m = this.m, o = this.danger();
    if (!o) return -1;
    let best = -1, bd = 9;
    for (const a of m.side(this.side)) {
      if (a.role === 'keeper' || a.role === 'anchor' || a.state === 'down' || a.id === m.controlled[this.side] || m.hasBall(a)) continue;
      const d = dist2d(a.pos, o.pos) - (this.minds[a.slot]!.job === 'escort' ? 2 : 0);
      if (d < bd) { bd = d; best = a.id; }
    }
    return best;
  }

  // ---- intents ------------------------------------------------------------

  intent(a: Athlete): Intent {
    const it = this.decide(a);
    if (this.m.hazards.id && a.state === 'move' && (it.mx || it.mz)) this.avoidHazards(a, it);
    return it;
  }

  /** Slide around solid or active hazards instead of running into them. */
  private avoidHazards(a: Athlete, it: Intent) {
    const v = this.m.hazards.view;
    if (v.id === 'wind' || v.id === 'mist') return;
    const size = v.id === 'barriers' ? 2 : v.id === 'bumpers' ? 1 : 1.8;
    for (const p of v.points) {
      if (v.id !== 'bumpers' && p.level < 0.1 && p.warn <= 0) continue;
      const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = hypot(dx, dz) || 1;
      const clear = size + a.radius + 0.35;
      if (d > clear + 2.2) continue;
      const l = hypot(it.mx, it.mz), ux = it.mx / l, uz = it.mz / l;
      const ahead = ux * dx + uz * dz, off = ux * dz - uz * dx;
      if (ahead <= 0 || Math.abs(off) > clear) continue;
      // Turn along the tangent on whichever side we are already passing.
      const s = off >= 0 ? 1 : -1, w = clamp((clear + 2.2 - d) / 2, 0.3, 1);
      const nx = ux * (1 - w) + (dz / d) * s * w - (dx / d) * (d < clear ? 0.5 : 0);
      const nz = uz * (1 - w) - (dx / d) * s * w - (dz / d) * (d < clear ? 0.5 : 0);
      const nl = hypot(nx, nz) || 1;
      it.mx = (nx / nl) * l; it.mz = (nz / nl) * l;
    }
  }

  protected decide(a: Athlete): Intent {
    const m = this.m, mind = this.minds[a.slot]!;
    const it = emptyIntent();
    if (a.state === 'down' || a.state === 'stagger') return it;
    if (mind.job !== 'carry') mind.heldFor = 0; else mind.heldFor += DT;

    if (a.state === 'charge') {
      it.shoot = a.charge < mind.chargeTo;
      const gz = gateZ(this.side);
      const k = m.athletes[other(this.side) * 5]!;
      it.aim = k.pos.x > 0 ? -0.8 : 0.8;
      it.mz = Math.sign(gz - a.pos.z) * 0.4;
      return it;
    }
    if (a.state === 'rush') { this.steerRush(a, it); return it; }

    const due = m.now >= mind.next;
    if (due) mind.next = m.now + this.skill.think * m.rng.range(0.8, 1.25);
    // One-shot actions are only ever issued on a decision tick.
    if (due && this.useSpecial(a, mind)) { it.special = true; return it; }

    return this.act(a, mind, it, due);
  }

  /** Carry out the current job. */
  protected act(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m;
    switch (mind.job) {
      case 'guard':
      case 'carry': return a.role === 'keeper' ? this.keeperHolding(a, mind, it, due) : this.carry(a, mind, it, due);
      case 'keeper': return this.keep(a, it);
      case 'receive': {
        const b = m.ball;
        this.go(a, it, b.landX, b.landZ, true, 0.25);
        return it;
      }
      case 'chase': {
        const b = m.ball;
        const t = this.timeToBall(a);
        this.go(a, it, clamp(b.pos.x + b.vel.x * t * 0.8, -14, 14), clamp(b.pos.z + b.vel.z * t * 0.8, -20, 20), true, 0.1);
        // Contest a dropping stone with a leap, or flatten a rival getting there first.
        if (due && b.pos.y > 2.6 && b.pos.y < 4.6 && b.vel.y < 0 && dist2d(a.pos, b.pos) < 1.5) it.leap = m.rng.chance(0.4);
        if (due && this.brawl(a, mind, 0.12)) it.tackle = true;
        return it;
      }
      case 'press': return this.press(a, mind, it, due);
      case 'mark': {
        const o = m.athletes[mind.mark]!;
        const own = -gateZ(this.side);
        const gx = -o.pos.x, gz = own - o.pos.z, gl = hypot(gx, gz) || 1;
        const bx = m.ball.pos.x - o.pos.x, bz = m.ball.pos.z - o.pos.z, bl = hypot(bx, bz) || 1;
        // With a body fewer to go round, marks are held closer, read a step ahead and leaned on harder.
        const close = this.helping ? 0.65 : 1, lead = this.helping ? 0.3 : 0;
        this.go(a, it, o.pos.x + o.vx * lead + (gx / gl) * 1.5 * close + (bx / bl) * 1.1 * close, o.pos.z + o.vz * lead + (gz / gl) * 1.5 * close + (bz / bl) * 1.1 * close, false, 0.4);
        it.sprint = dist2d(a.pos, o.pos) > (this.helping ? 3.5 : 5) && a.stamina > (this.helping ? 0.2 : 0.35);
        this.contestPass(a, it, due);
        if (due && this.brawl(a, mind, this.helping ? 0.1 : 0.035)) it.tackle = true;
        return it;
      }
      case 'cover': {
        const b = m.ball, own = -gateZ(this.side);
        const k = 0.5;
        this.go(a, it, b.pos.x * (1 - k), b.pos.z + (own - b.pos.z) * k, false, 0.5);
        it.sprint = Math.abs(a.pos.z - own) > Math.abs(b.pos.z - own) && a.stamina > 0.2;
        this.contestPass(a, it, due);
        if (due && this.brawl(a, mind, 0.06)) it.tackle = true;
        return it;
      }
      case 'support': return this.support(a, mind, it, due);
      case 'escort': {
        const o = this.danger();
        if (!o) return this.support(a, mind, it, due);
        this.go(a, it, o.pos.x + o.vx * 0.25, o.pos.z + o.vz * 0.25, true, 0.3);
        if (due && this.brawl(a, mind, this.skill.tackle * 0.2)) it.tackle = true;
        return it;
      }
    }
  }

  /** Walk or run to a point; stops cleanly inside `slack`. */
  protected go(a: Athlete, it: Intent, x: number, z: number, sprint: boolean, slack: number) {
    const dx = x - a.pos.x, dz = z - a.pos.z, d = hypot(dx, dz);
    if (d < slack) return;
    const k = Math.min(1, d / 1.2);
    it.mx = (dx / d) * k; it.mz = (dz / d) * k;
    it.sprint = sprint && d > 1.5 && a.stamina > 0.08;
  }

  protected nearestFoe(a: { x: number; z: number }): { o: Athlete | null; d: number } {
    let o: Athlete | null = null, d = Infinity;
    for (const e of this.m.side(other(this.side))) {
      if (e.state === 'down' || e.state === 'stagger') continue;
      const k = hypot(e.pos.x - a.x, e.pos.z - a.z);
      if (k < d) { d = k; o = e; }
    }
    return { o, d };
  }

  protected brawl(a: Athlete, mind: Mind, chance: number): boolean {
    const m = this.m;
    if (m.now - mind.tackleAt < this.skill.tackleRest * 2.5) return false;
    const { o, d } = this.nearestFoe(a.pos);
    if (!o || d > 2.2 || o.safeUntil > m.now || !m.rng.chance(chance)) return false;
    a.facing = Math.atan2(o.pos.x - a.pos.x, o.pos.z - a.pos.z);
    mind.tackleAt = m.now;
    return true;
  }

  private contestPass(a: Athlete, it: Intent, due: boolean) {
    const b = this.m.ball;
    if (b.mode !== 'pass') return;
    // Step into a passing lane if we can get there first.
    const s = segDist(a.pos.x, a.pos.z, b.pos.x, b.pos.z, b.landX, b.landZ);
    if (s.d < 3.2 && s.t > 0.1) {
      const x = b.pos.x + (b.landX - b.pos.x) * s.t, z = b.pos.z + (b.landZ - b.pos.z) * s.t;
      this.go(a, it, x, z, true, 0.1);
    }
    if (due && dist2d(a.pos, b.pos) < 2.2 && b.pos.y > 2.5 && b.pos.y < 4.8) it.leap = this.m.rng.chance(0.35);
  }

  private press(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m;
    const h = m.holder;
    if (!h) { this.contestPass(a, it, due); if (!it.mx && !it.mz) this.go(a, it, m.ball.landX, m.ball.landZ, true, 0.6); return it; }
    const own = -gateZ(this.side);
    const d = dist2d(a.pos, h.pos);
    // Close down along the line between carrier and gate, easing off while resting from a tackle.
    const resting = m.now - mind.tackleAt < this.skill.tackleRest;
    const gap = resting ? 2.6 : d > 5 ? 1.6 : 0.2;
    const gx = -h.pos.x, gz = own - h.pos.z, gl = hypot(gx, gz) || 1;
    const lead = clamp(d / 11, 0, 0.6);
    this.go(a, it, h.pos.x + h.vx * lead + (gx / gl) * gap, h.pos.z + h.vz * lead + (gz / gl) * gap, d > 3 && a.stamina > 0.2, 0.2);
    if (due && !resting && d < 2.5 && h.safeUntil < m.now && h.state !== 'dodge' && m.rng.chance(this.skill.tackle)) {
      it.mx = h.pos.x - a.pos.x; it.mz = h.pos.z - a.pos.z;
      it.tackle = true;
      mind.tackleAt = m.now;
    }
    return it;
  }

  // ---- attacking ----------------------------------------------------------

  /** 0..1 estimate of how good a shot from here would be. */
  shotQuality(x: number, z: number): number {
    const gz = gateZ(this.side);
    const d = hypot(x, z - gz);
    const angle = Math.abs(z - gz) / (d || 1);
    let q = clamp(1.12 - d / 17, 0, 1) * clamp(angle * 1.5 - 0.15, 0, 1);
    // Just outside the arc is worth an extra point, so it is worth a look.
    if (d > PITCH.arcRadius && d < 13) q *= 1.3;
    return q;
  }

  private passValue(a: Athlete, o: Athlete): number {
    const m = this.m;
    const d = dist2d(a.pos, o.pos);
    if (d < 3 || d > 22) return -1;
    let lane = 9;
    for (const e of m.side(other(this.side))) {
      if (e.state === 'down') continue;
      const s = segDist(e.pos.x, e.pos.z, a.pos.x, a.pos.z, o.pos.x, o.pos.z);
      if (s.t > 0.05) lane = Math.min(lane, s.d);
    }
    const open = this.nearestFoe(o.pos).d;
    const progress = (o.pos.z - a.pos.z) * this.dir;
    return clamp(lane / 2.4, 0, 1) * 0.5 + clamp(open / 5, 0, 1) * 0.35 + clamp(progress / 14, -0.5, 1) * 0.42
      + this.shotQuality(o.pos.x, o.pos.z) * 0.35 - (o.role === 'keeper' ? 0.6 : 0);
  }

  protected bestPass(a: Athlete): { to: Athlete | null; v: number; lane: number } {
    let to: Athlete | null = null, v = -9;
    for (const o of this.m.side(this.side)) {
      if (o === a || o.state === 'down' || o.state === 'stagger') continue;
      const s = this.passValue(a, o) + this.m.rng.bell() * 0.07 * this.skill.aim;
      if (s > v) { v = s; to = o; }
    }
    let lane = 9;
    if (to) for (const e of this.m.side(other(this.side))) {
      if (e.state === 'down') continue;
      lane = Math.min(lane, segDist(e.pos.x, e.pos.z, a.pos.x, a.pos.z, to.pos.x, to.pos.z).d);
    }
    return { to, v, lane };
  }

  /** Dodge across a tackler's line. */
  protected sidestep(a: Athlete, o: Athlete, it: Intent): Intent {
    const sx = a.pos.x - o.pos.x, sz = a.pos.z - o.pos.z, side = Math.sign(sx * this.dir) || 1;
    it.mx = -sz * side * 0.5 * this.dir; it.mz = this.dir;
    it.tackle = true;
    return it;
  }

  protected startShot(mind: Mind, it: Intent): Intent {
    const m = this.m;
    mind.chargeTo = m.rng.chance(this.skill.timing) ? (SHOT.sweetMin + SHOT.sweetMax) / 2 : m.rng.range(0.3, 1);
    it.shoot = true;
    return it;
  }

  private carry(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m;
    const gz = gateZ(this.side);
    const near = this.nearestFoe(a.pos);
    const u = a.pos.z * this.dir;

    if (due) {
      const q = this.shotQuality(a.pos.x, a.pos.z);
      const d = hypot(a.pos.x, a.pos.z - gz);
      const urgency = m.period < 3 && m.clock < 4 && !m.cfg.practice ? 0.6 : 0;
      const crowd = near.d < 1.8 ? -0.12 : 0;
      if (d < 4.6 || m.rng.chance((q - 0.42) * 1.25 + urgency + crowd)) {
        if (d < 17 || urgency) return this.startShot(mind, it);
      }
      const p = this.bestPass(a);
      const pressed = near.d < 2.8;
      const want = (pressed ? 0.62 : 0.88) - Math.min(0.2, mind.heldFor * 0.06);
      if (p.to && p.v > want && mind.heldFor > 0.35) {
        it.pass = p.lane < 1.3 ? 'lob' : 'flat';
        it.passTo = p.to.id;
        return it;
      }
      if (near.o && (near.o.state === 'windup' || near.o.state === 'lunge') && near.d < 3 && m.rng.chance(this.skill.dodge)) {
        return this.sidestep(a, near.o, it);
      }
    }

    // Potential-field dribble: toward the gate, away from bodies and walls.
    let vx = clamp(-a.pos.x * 0.06 * (u > 8 ? 2 : 0.6), -0.7, 0.7), vz = this.dir * (u > 16.5 ? -0.4 : 1);
    for (const e of m.side(other(this.side))) {
      if (e.state === 'down') continue;
      const dx = a.pos.x - e.pos.x, dz = a.pos.z - e.pos.z, d = hypot(dx, dz) || 1;
      if (d > 5.5 || (e.role === 'keeper' && d > 3)) continue;
      const w = ((5.5 - d) / 5.5) ** 2 * 2.3;
      vx += (dx / d) * w * 1.25; vz += (dz / d) * w * 0.8;
    }
    if (Math.abs(a.pos.x) > 11.5) vx -= Math.sign(a.pos.x) * 0.8;
    const l = hypot(vx, vz) || 1;
    it.mx = vx / l; it.mz = vz / l;
    it.sprint = a.stamina > 0.3 && (near.d < 4.5 || u > 0) && near.d > 1.2;
    return it;
  }

  private static readonly SHAPE: Record<string, { du: number; x: number; min: number; max: number }> = {
    anchor: { du: -8, x: 0, min: -14, max: 4 },
    wing: { du: 5, x: 9, min: -8, max: 15 },
    runner: { du: 3, x: -9, min: -8, max: 15 },
    striker: { du: 9, x: 2, min: -4, max: 15.5 },
  };

  private support(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m, b = m.ball;
    const attacking = m.inPossession === this.side;
    if (due) {
      const s = AiSide.SHAPE[a.role]!;
      const bu = b.pos.z * this.dir;
      const baseU = clamp(bu + (attacking ? s.du : s.du * 0.4 - 2), s.min, s.max);
      const baseX = (s.x + Math.sin(m.now * 0.5 + mind.phase) * 2) * this.dir - (a.role === 'anchor' ? b.pos.x * 0.3 : 0);
      // Try a handful of spots around the formation point and take the most open.
      let best = -Infinity;
      for (let i = 0; i < 6; i++) {
        const x = clamp(baseX + (i ? m.rng.range(-4, 4) : 0), -13, 13);
        const u = clamp(baseU + (i ? m.rng.range(-3.5, 3.5) : 0), -16, 16);
        const z = u * this.dir;
        const open = Math.min(6, this.nearestFoe({ x, z }).d);
        const crowd = Math.min(...m.side(this.side).filter((o) => o !== a).map((o) => hypot(o.pos.x - x, o.pos.z - z)));
        let lane = 4;
        for (const e of m.side(other(this.side))) lane = Math.min(lane, segDist(e.pos.x, e.pos.z, b.pos.x, b.pos.z, x, z).d);
        const v = open * 0.5 + Math.min(crowd, 6) * 0.35 + (attacking ? lane * 0.4 + this.shotQuality(x, z) * 2.2 : 0)
          - hypot(x - mind.x, z - mind.z) * 0.08 - Math.abs(u - baseU) * 0.1;
        if (v > best) { best = v; mind.x = x; mind.z = z; }
      }
      mind.sprint = attacking && a.stamina > 0.5 && hypot(mind.x - a.pos.x, mind.z - a.pos.z) > 5;
    }
    this.go(a, it, mind.x, mind.z, mind.sprint, 0.6);
    it.sprint = mind.sprint && it.sprint;
    if (due && !attacking && this.brawl(a, mind, 0.04)) it.tackle = true;
    return it;
  }

  // ---- keeper -------------------------------------------------------------

  private keep(a: Athlete, it: Intent): Intent {
    const m = this.m, b = m.ball;
    const gz = -gateZ(this.side);
    const out = -Math.sign(gz);
    if (b.mode === 'shot' && m.athletes[b.thrower]!.side !== this.side) {
      const delay = this.skill.react + (9 - a.def.ratings.handling) * 0.012 + m.keeperFatigue * 0.3;
      if (m.now - this.shotAt >= delay) {
        // Predict where it crosses the keeper's own line and get there.
        const t = (a.pos.z - b.pos.z) / (b.vel.z || 1e-3);
        if (t > 0 && t < 3) {
          const x = clamp(b.pos.x + b.vel.x * t, -3.6, 3.6);
          const y = b.pos.y + b.vel.y * t - 0.5 * BALL.gravity * (b.rocket ? 0.25 : 1) * t * t;
          this.go(a, it, x, a.pos.z, true, 0.12);
          it.mx = Math.sign(it.mx) * Math.min(1, Math.abs(it.mx) * 2.2);
          it.sprint = true;
          if (t < 0.28 && y > 2.7) it.leap = true;
        }
      }
      return it;
    }
    // Come out for a loose stone when clearly first.
    const loose = b.mode === 'free' && Math.abs(b.pos.z - gz) < 6.5 && Math.abs(b.pos.x) < 7.5;
    if (loose) {
      const foe = this.nearestFoe(b.pos).d;
      if (dist2d(a.pos, b.pos) < foe + 1) { this.go(a, it, b.pos.x, b.pos.z, true, 0.1); return it; }
    }
    // Otherwise stand on the line between the stone and the middle of the gate.
    const bx = b.pos.x, bz = b.pos.z - gz, bl = hypot(bx, bz) || 1;
    const step = clamp(bl * 0.16, 1, 2.8);
    const x = clamp((bx / bl) * step * 1.35, -2.9, 2.9);
    const z = gz + out * Math.max(0.9, (Math.abs(bz) / bl) * step);
    this.go(a, it, x, z, bl < 14 && hypot(x - a.pos.x, z - a.pos.z) > 1.5, 0.15);
    if (hypot(it.mx, it.mz) < 0.2) a.facing = Math.atan2(b.pos.x - a.pos.x, b.pos.z - a.pos.z);
    return it;
  }

  private keeperHolding(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const near = this.nearestFoe(a.pos);
    const gz = -gateZ(this.side);
    it.mz = Math.abs(a.pos.z - gz) < 4 ? -Math.sign(gz) * 0.5 : 0;
    if (!due || (mind.heldFor < 0.7 && near.d > 2.5)) return it;
    const p = this.bestPass(a);
    if (p.to && (p.v > 0.5 || mind.heldFor > 1.6 || near.d < 2.5)) {
      it.pass = p.lane < 1.8 || dist2d(a.pos, p.to.pos) > 14 ? 'lob' : 'flat';
      it.passTo = p.to.id;
    }
    return it;
  }

  // ---- specials -----------------------------------------------------------

  protected useSpecial(a: Athlete, mind: Mind): boolean {
    const m = this.m;
    // A human's team mates never spend the human's momentum.
    if (m.humans[this.side] || !m.canSpecial(a) || a.role === 'keeper' || a.state !== 'move') return false;
    const foes = m.side(other(this.side)).filter((o) => o.state !== 'down');
    const within = (d: number) => foes.filter((o) => dist2d(o.pos, a.pos) < d).length;
    const eager = m.rng.chance(0.5);
    switch (a.team.special.id) {
      case 'earthshaker': return eager && (within(5) >= 2 || (!!m.holder && m.holder.side !== a.side && dist2d(m.holder.pos, a.pos) < 4.5));
      case 'fortress': return eager && ((m.hasBall(a) && within(3.5) >= 1) || (mind.job === 'press' && within(3) >= 1));
      case 'windstep': return eager && m.hasBall(a) && a.pos.z * this.dir < 10;
      case 'rocket': {
        const d = hypot(a.pos.x, a.pos.z - gateZ(this.side));
        return eager && m.hasBall(a) && d > 6 && d < 19 && Math.abs(a.pos.x) < 10;
      }
      case 'stampede': {
        const h = m.holder;
        if (h && h.side !== a.side) {
          const d = dist2d(h.pos, a.pos);
          if (d > 3 && d < 9) { a.facing = Math.atan2(h.pos.x - a.pos.x, h.pos.z - a.pos.z); return eager; }
          return false;
        }
        return m.hasBall(a) && eager && within(5) >= 1 && a.pos.z * this.dir < 4;
      }
      case 'seconddeath': return m.side(this.side).some((o) => o.state === 'down') || (eager && m.side(this.side).filter((o) => o.stamina < 0.3 || o.grit < 40).length >= 2);
    }
  }

  protected steerRush(a: Athlete, it: Intent) {
    const m = this.m, h = m.holder;
    let tx = 0, tz = gateZ(this.side);
    if (h && h.side !== a.side) { tx = h.pos.x + h.vx * 0.2; tz = h.pos.z + h.vz * 0.2; }
    it.mx = tx - a.pos.x; it.mz = tz - a.pos.z;
  }
}
