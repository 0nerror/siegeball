/**
 * Siege tactics on top of the general team AI: which ward to attack, who guards what, when to throw,
 * when to use the last pass, and how the clock and the score change all of that.
 */
import { AiSide, type Mind } from './ai';
import { PITCH, SHOT, SIEGE } from './constants';
import { clamp, dist2d, hypot, segDist } from './math';
import { gateZ, other } from './rules';
import { emptyIntent, type Athlete, type Intent } from './types';

export class SiegeSide extends AiSide {
  /** Attackers without the stone who are chasing a rebound or loose stone alongside the main chaser. */
  private second = -1;
  /** Slot -> own target number being guarded. */
  private guarding = new Map<number, number>();

  private get enemyFort() { return this.m.forts[other(this.side)]; }
  private get ownFort() { return this.m.forts[this.side]; }
  private get gz() { return gateZ(this.side); }
  private get lead() { return this.m.score[this.side] - this.m.score[other(this.side)]; }
  private get late() { return !this.m.cfg.practice && this.m.period === 2 && this.m.clock < 45; }
  private get desperate() { return this.late && this.lead < 0; }
  private get protecting() { return this.late && this.lead > 0; }

  /** Difficulty is about judgement; execution error is kept close to even. */
  override aimError(a: Athlete) { const e = super.aimError(a); return e > 1 ? 1 + (e - 1) * 0.45 : e; }

  // ---- judging throws -----------------------------------------------------

  private targets(): number[] {
    const f = this.enemyFort;
    return f.open ? [3, 4, 5] : f.targets.map((s) => s.index);
  }

  /** 0..1 value of throwing at one target from a spot, counting bodies in the lane. */
  private value(x: number, z: number, i: number, self = -1): number {
    const m = this.m, p = m.targetPoint(this.side, i), d = hypot(p.x - x, p.z - z);
    let lane = 3;
    for (const e of m.side(other(this.side))) {
      if (e.state === 'down' || e.id === self) continue;
      const s = segDist(e.pos.x, e.pos.z, x, z, p.x, p.z);
      if (s.t < 0.06) continue;
      // Bodies near the target have time to react; the keeper covers more ground.
      lane = Math.min(lane, s.d - (s.t > 0.55 ? (e.role === 'keeper' ? 0.55 : 0.25) : 0));
    }
    let q = clamp(1.18 - d / 23, 0, 1) * (0.28 + 0.72 * clamp((lane - 0.35) / 1.9, 0, 1));
    if (i < 3 && this.enemyFort.seals[i]!.shieldUntil > m.now) q *= 1 - 0.7 * this.skill.wits;
    return q;
  }

  private bestTarget(x: number, z: number): { i: number; q: number } {
    let i = -1, q = -1;
    for (const t of this.targets()) {
      const v = this.value(x, z, t) + this.m.rng.bell() * 0.22 * (1 - this.skill.wits);
      if (v > q) { q = v; i = t; }
    }
    return { i, q };
  }

  /** Used by the shared pass evaluation: how dangerous a receiver would be there. */
  override shotQuality(x: number, z: number): number {
    let q = 0;
    for (const t of this.targets()) q = Math.max(q, this.value(x, z, t));
    // Catching inside the zone allows one quick volley, which is worth a lot.
    return q * (this.m.inZone(x, z, this.side) ? 1.35 : 1.1) * (this.enemyFort.open ? 1.3 : 1);
  }

  // ---- jobs ---------------------------------------------------------------

  override plan() {
    super.plan();
    const m = this.m, b = m.ball, own = this.ownFort;
    const poss = m.inPossession, mates = m.side(this.side);
    this.second = -1;
    this.guarding.clear();

    const attacked = poss !== this.side;
    if (attacked) {
      const near = b.pos.z * own.end; // + means the stone is in our half
      const list = own.open ? [4, 3, 5] : own.targets.map((s) => s.index);
      const threat = (i: number) => {
        const p = m.targetPoint(other(this.side), i);
        return hypot(p.x - b.pos.x, (p.z - b.pos.z) * 0.6) - (i < 3 && own.standing === 2 ? 1 : 0);
      };
      list.sort((p, q) => threat(p) - threat(q));
      const keeper = mates.find((a) => a.role === 'keeper');
      if (keeper && this.minds[keeper.slot]!.job !== 'carry' && list.length) this.guarding.set(keeper.slot, list[0]!);
      // How many bodies stay home depends on how much trouble the fortress is in and on wits.
      let want = own.open ? 2 : near > 2 ? 1 : 0;
      if (own.standing === 2 && near > 6 && this.skill.wits > 0.5) want++;
      if (this.protecting) want++;
      // With a person on the side there is one body fewer to share out, and loose rivals hurt more than a bare ward.
      if (this.helping) want = own.open ? 1 : Math.max(0, want - 1);
      const free = mates.filter((a) => a.role !== 'keeper' && a.state !== 'down' && !(this.helping && a.id === m.controlled[this.side]) && ['mark', 'cover', 'support'].includes(this.minds[a.slot]!.job));
      for (let k = 1; k <= want && k < list.length && free.length; k++) {
        const p = m.targetPoint(other(this.side), list[k]!);
        free.sort((u, v) => dist2d(u.pos, p) - dist2d(v.pos, p) - (u.role === 'anchor' ? 4 : 0) + (v.role === 'anchor' ? 4 : 0));
        const a = free.shift()!;
        if (a.id === m.controlled[this.side]) { k--; continue; }
        this.minds[a.slot]!.job = 'guard';
        this.guarding.set(a.slot, list[k]!);
      }
    }
    // Rebounds are where sieges are won: a second runner always goes along, further when a gate is up.
    if (poss === null) {
      let bd = this.enemyFort.open || own.open ? 11 : 7.5;
      for (const a of mates) {
        const job = this.minds[a.slot]!.job;
        if (a.role === 'keeper' || a.role === 'anchor' || a.state === 'down' || job === 'chase' || job === 'guard' || a.id === m.controlled[this.side]) continue;
        const d = dist2d(a.pos, b.pos);
        if (d < bd) { bd = d; this.second = a.id; }
      }
    }
  }

  protected override decide(a: Athlete): Intent {
    const m = this.m, mind = this.minds[a.slot]!;
    if (a.state === 'charge') {
      const it = emptyIntent();
      it.shoot = a.charge < mind.chargeTo && !(m.fuse > 0 && m.fuse < 0.12);
      // Sharp players change their mind when somebody steps into the lane.
      if (!this.targets().includes(mind.target) || (this.skill.wits > 0.6 && m.now >= mind.next)) {
        mind.next = m.now + this.skill.think;
        const t = this.bestTarget(a.pos.x, a.pos.z);
        if (t.i >= 0 && (mind.target < 0 || t.q > this.value(a.pos.x, a.pos.z, mind.target) + 0.15 || !this.targets().includes(mind.target))) mind.target = t.i;
      }
      it.target = mind.target >= 0 ? mind.target : undefined;
      return it;
    }
    return super.decide(a);
  }

  protected override act(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    switch (mind.job) {
      case 'carry': return this.siegeCarry(a, mind, it, due);
      case 'guard': case 'keeper': return this.guard(a, mind, it, due);
      case 'support': return this.second === a.id ? this.hustle(a, mind, it, due) : this.siegeSupport(a, mind, it, due);
      default: return super.act(a, mind, it, due);
    }
  }

  // ---- with the stone -----------------------------------------------------

  private siegeCarry(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m, f = this.enemyFort, near = this.nearestFoe(a.pos);
    const d = hypot(a.pos.x, a.pos.z - this.gz), inside = m.fuse > 0;
    const time = inside ? Math.min(m.fuse, m.holdLimit - m.ball.heldFor) : m.cfg.practice ? 4 : m.holdLimit - m.ball.heldFor;
    // Playing it safe with a lead means using the whole hold before moving it on.
    const used = clamp(1 - time / m.holdLimit, 0, 1);

    if (due || time < 0.75) {
      const t = this.bestTarget(a.pos.x, a.pos.z);
      const must = time < 0.75;
      const range = f.open ? 28 : 20;
      // The bar drops as the stone gets twitchy, as an open gate runs down, and when chasing the game.
      let bar = f.open ? 0.24 - (1 - f.left / f.span) * 0.14 - used * 0.1 - (near.d < 3 ? 0.06 : 0) : 0.56 - used * 0.34;
      bar += (near.d < 1.9 ? 0.05 : 0) - (this.desperate ? 0.12 : 0) + (this.protecting ? 0.12 : 0);
      const p = this.bestPass(a);
      const there = p.to ? this.shotQuality(p.to.pos.x, p.to.pos.z) : 0;
      // One more pass only when it leads to a clearly better throw.
      const extra = p.to && !must && p.v > 0.6 && there > t.q * 1.5 + 0.15 && this.m.rng.chance(this.skill.wits);
      if (t.i >= 0 && d < range && t.q > bar && !extra) { mind.target = t.i; return this.startShot(mind, it, time); }
      const pressed = near.d < 2.6;
      const passBar = 0.9 - used * 0.35 - (pressed ? 0.2 : 0) - (this.ownFort.open ? 0.1 : 0);
      const worth = there > t.q + 0.05 || pressed || d > range;
      if (p.to && m.ball.heldFor > 0.3 && ((p.v > passBar && worth) || must)) {
        it.pass = p.lane < 1.2 || (d > 22 && p.lane < 1.8) ? 'lob' : 'flat';
        it.passTo = p.to.id;
        return it;
      }
      if (must && t.i >= 0) { mind.target = t.i; return this.startShot(mind, it, time); }
      if (near.o && (near.o.state === 'windup' || near.o.state === 'lunge') && near.d < 3 && m.rng.chance(this.skill.dodge)) return this.sidestep(a, near.o, it);
    }

    // Head for the edge of the zone, opposite whichever ward looks softest.
    const t = mind.target >= 0 && this.targets().includes(mind.target) ? mind.target : this.targets()[0] ?? 4;
    if (due) mind.target = this.bestTarget(a.pos.x, a.pos.z).i;
    const p = m.targetPoint(this.side, t), ring = SIEGE.zone + 0.7;
    const gx = clamp(p.x * 0.75, -7.5, 7.5), gzz = this.gz - this.dir * Math.sqrt(Math.max(1, ring * ring - gx * gx));
    let vx = gx - a.pos.x, vz = gzz - a.pos.z;
    const l0 = Math.max(1.5, hypot(vx, vz)); vx /= l0; vz /= l0;
    for (const e of m.side(other(this.side))) {
      if (e.state === 'down') continue;
      const dx = a.pos.x - e.pos.x, dz = a.pos.z - e.pos.z, q = hypot(dx, dz) || 1;
      if (q > 5) continue;
      const w = ((5 - q) / 5) ** 2 * 2.2;
      vx += (dx / q) * w * 1.25; vz += (dz / q) * w * 0.75;
    }
    if (Math.abs(a.pos.x) > 11.8) vx -= Math.sign(a.pos.x) * 0.8;
    const l = Math.max(1, hypot(vx, vz));
    it.mx = vx / l; it.mz = vz / l;
    it.sprint = a.stamina > 0.25 && l0 > 3 && near.d > 1.1;
    return it;
  }

  protected override startShot(mind: Mind, it: Intent, time = 9): Intent {
    super.startShot(mind, it);
    // Somebody is about to flatten us: get it away now rather than perfectly.
    const a = this.m.holder;
    if (a && this.enemyFort.open && this.nearestFoe(a.pos).d < 2.8) mind.chargeTo = Math.min(mind.chargeTo, this.m.rng.range(0.3, 0.55));
    // Never charge for longer than the stone will put up with.
    mind.chargeTo = Math.min(mind.chargeTo, Math.max(0.05, (time - 0.12) / SHOT.chargeTime));
    return it;
  }

  // ---- without it ---------------------------------------------------------

  private hustle(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const b = this.m.ball;
    this.go(a, it, clamp(b.pos.x + b.vel.x * 0.45, -14, 14), clamp(b.pos.z + b.vel.z * 0.45, -20, 20), true, 0.3);
    if (due && this.brawl(a, mind, 0.2)) it.tackle = true;
    return it;
  }

  private siegeSupport(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m, b = m.ball, f = this.enemyFort, ours = m.inPossession === this.side;
    // Our throw is on its way: get to where it will come back out.
    if (b.mode === 'shot' && b.thrower >= 0 && m.athletes[b.thrower]!.side === this.side && a.role !== 'anchor') {
      const ex = clamp(b.landX * 0.75 + (a.role === 'striker' ? 0 : a.role === 'wing' ? 3.5 : -3.5), -12, 12);
      this.go(a, it, ex, this.gz - this.dir * (a.role === 'striker' ? 5 : 7.5), true, 0.5);
      return it;
    }
    if (due) {
      const bu = b.pos.z * this.dir, G = PITCH.halfLength;
      const pushUp = this.desperate || f.open;
      let baseU: number, baseX: number;
      const flip = Math.sin(m.now * 0.35 + mind.phase * 0.4 + this.side) > 0 ? 1 : -1;
      if (a.role === 'striker') { baseU = clamp(bu + 8, -2, G - 5.5); baseX = flip * 4; }
      else if (a.role === 'wing') { baseU = clamp(bu + 5, -7, G - 8); baseX = 8.5 * this.dir; }
      else if (a.role === 'runner') { baseU = clamp(bu + 3, -7, G - 8.5); baseX = -8.5 * this.dir; }
      else { baseU = pushUp ? clamp(bu - 3, -8, G - 11.5) : clamp(bu - 9, -14, 5); baseX = -b.pos.x * 0.3; }
      if (this.protecting && a.role !== 'striker') baseU -= 5;
      let best = -Infinity;
      for (let i = 0; i < 7; i++) {
        const x = clamp(baseX + (i ? m.rng.range(-4.5, 4.5) : 0), -13, 13), u = clamp(baseU + (i ? m.rng.range(-3.5, 3.5) : 0), -16, G - 3.5), z = u * this.dir;
        const open = Math.min(6, this.nearestFoe({ x, z }).d);
        let crowd = 9, lane = 4;
        for (const o of m.side(this.side)) if (o !== a) crowd = Math.min(crowd, hypot(o.pos.x - x, o.pos.z - z));
        for (const e of m.side(other(this.side))) lane = Math.min(lane, segDist(e.pos.x, e.pos.z, b.pos.x, b.pos.z, x, z).d);
        const v = open * 0.5 + Math.min(crowd, 6) * 0.35 + (ours ? lane * 0.4 + this.shotQuality(x, z) * 2.6 * this.skill.wits : 0)
          - hypot(x - mind.x, z - mind.z) * 0.08 - Math.abs(u - baseU) * 0.1;
        if (v > best) { best = v; mind.x = x; mind.z = z; }
      }
      mind.sprint = a.stamina > 0.4 && hypot(mind.x - a.pos.x, mind.z - a.pos.z) > 4;
    }
    this.go(a, it, mind.x, mind.z, mind.sprint, 0.6);
    it.sprint = mind.sprint && it.sprint;
    // Clear the way: flatten whoever is minding the ward nearest to us.
    if (due && this.brawl(a, mind, m.inZone(a.pos.x, a.pos.z, this.side) ? 0.16 * this.skill.wits + 0.03 : 0.03)) it.tackle = true;
    return it;
  }

  /** Stand between a ward (or the open gate) and the stone; dive across for a throw. */
  private guard(a: Athlete, mind: Mind, it: Intent, due: boolean): Intent {
    const m = this.m, b = m.ball, own = this.ownFort, keeper = a.role === 'keeper';
    const back = own.end * PITCH.halfLength;
    const incoming = b.hot && b.holder < 0 && b.vel.z * own.end > 3;
    if (incoming) {
      const delay = this.skill.react + (keeper ? 0 : 0.07) + (9 - a.def.ratings.handling) * 0.012 + m.keeperFatigue * 0.3;
      if (m.now - this.shotAt >= delay) {
        // Step to the nearest point of the flight path that can still be reached.
        const s = segDist(a.pos.x, a.pos.z, b.pos.x, b.pos.z, b.pos.x + b.vel.x * 1.2, b.pos.z + b.vel.z * 1.2);
        const x = b.pos.x + b.vel.x * 1.2 * s.t, z = b.pos.z + b.vel.z * 1.2 * s.t;
        if (s.d < 4.5) {
          this.go(a, it, x, z, true, 0.12);
          it.mx *= 1.6; it.mz *= 1.6; it.sprint = true;
          if (!keeper && due && dist2d(a.pos, b.pos) < 4 && s.d < 1.6) it.leap = m.rng.chance(0.3 + 0.4 * this.skill.wits);
        }
      }
      return it;
    }
    // Pounce on anything loose nearby when first to it.
    if (b.mode === 'free' && Math.abs(b.pos.z - back) < 9 && dist2d(a.pos, b.pos) < Math.min(7, this.nearestFoe(b.pos).d + 0.8)) {
      this.go(a, it, b.pos.x + b.vel.x * 0.2, b.pos.z + b.vel.z * 0.2, true, 0.1);
      return it;
    }
    const i = this.guarding.get(a.slot) ?? 4;
    const p = m.targetPoint(other(this.side), i), dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = hypot(dx, dz) || 1;
    const off = clamp(d * 0.2, 1.5, keeper ? 2.6 : 3.2);
    let x = p.x + (dx / d) * off, z = p.z + (dz / d) * off;
    if (own.open && !keeper) { x = p.x * 1.05 + (dx / d) * 2; }
    z = own.end * Math.min(z * own.end, PITCH.halfLength - 0.9);
    this.go(a, it, x, z, hypot(x - a.pos.x, z - a.pos.z) > 1.8, 0.18);
    if (hypot(it.mx, it.mz) < 0.2) a.facing = Math.atan2(dx, dz);
    // Do not just watch a carrier wind up right in front of you.
    const h = m.holder;
    if (!keeper && due && h && h.side !== this.side && dist2d(h.pos, a.pos) < 2.4 && h.safeUntil < m.now && m.now - mind.tackleAt > this.skill.tackleRest && m.rng.chance(this.skill.tackle)) {
      it.mx = h.pos.x - a.pos.x; it.mz = h.pos.z - a.pos.z; it.tackle = true; mind.tackleAt = m.now;
    }
    return it;
  }

  // ---- signature moves ----------------------------------------------------

  protected override useSpecial(a: Athlete, mind: Mind): boolean {
    const m = this.m;
    if (m.humans[this.side] || !m.canSpecial(a) || a.role === 'keeper' || a.state !== 'move') return false;
    const f = this.enemyFort, own = this.ownFort, has = m.hasBall(a), h = m.holder;
    const d = hypot(a.pos.x, a.pos.z - this.gz);
    const foes = m.side(other(this.side)).filter((o) => o.state !== 'down');
    const within = (r: number) => foes.filter((o) => dist2d(o.pos, a.pos) < r).length;
    if (!m.rng.chance(0.35 + this.skill.wits * 0.35)) return false;
    // The less sharp just press the button as soon as something is nearby.
    const crude = m.rng.chance((1 - this.skill.wits) * 0.12) && within(6) >= 1;
    switch (a.team.special.id) {
      case 'earthshaker':
        return crude || (d < 12 && within(5.8) >= (f.open ? 1 : 2)) || (f.open && f.left < 3.5 && within(6.4) >= 1) || (!!h && h.side !== a.side && own.standing <= 2 && dist2d(h.pos, a.pos) < 4.5);
      case 'fortress':
        // Brace the wards when a throw is brewing, or brace the thrower when the gate is up.
        return crude || (!!h && h.side !== a.side && !own.open && hypot(h.pos.x, h.pos.z + this.gz) < (own.standing <= 2 ? 17 : 12)) || (has && f.open && within(3.5) >= 1);
      case 'windstep': return has && (d < 16 || crude) && (f.open || f.targets.length > 0);
      case 'rocket': {
        if (!has || d > 23) return false;
        const t = this.bestTarget(a.pos.x, a.pos.z);
        mind.target = t.i;
        return crude || t.q > 0.4 || f.open;
      }
      case 'stampede': {
        // The horns are the only way to carry the stone over the ward ring.
        if (has) return d > 7 && d < 18 && (f.open || within(4) >= 1 || m.ball.heldFor > 1.5) && ((a.facing = Math.atan2(-a.pos.x * 0.8, this.gz - a.pos.z)), true);
        if (h && h.side !== a.side) {
          const q = dist2d(h.pos, a.pos);
          if (q > 2.5 && q < 9 && own.standing <= 2) { a.facing = Math.atan2(h.pos.x - a.pos.x, h.pos.z - a.pos.z); return true; }
          return false;
        }
        // Bulldoze the guards while a team mate lines one up, or carry it through the ring.
        const mark = foes.filter((o) => dist2d(o.pos, a.pos) < 8 && dist2d(o.pos, a.pos) > 1.8 && (o.pos.z - a.pos.z) * this.dir > 0)[0];
        if (m.inPossession === this.side && mark && d < 17 && (f.open || within(8) >= 2)) { a.facing = Math.atan2(mark.pos.x - a.pos.x, mark.pos.z - a.pos.z); return true; }
        return false;
      }
      case 'seconddeath':
        return (!own.open && own.standing < 3) || m.side(this.side).filter((o) => o.state === 'down').length >= 2;
    }
  }

  protected override steerRush(a: Athlete, it: Intent) {
    const m = this.m, h = m.holder;
    if (h && h.side !== a.side) { super.steerRush(a, it); return; }
    if (h === a) {
      const t = this.bestTarget(a.pos.x, a.pos.z), p = m.targetPoint(this.side, Math.max(0, t.i));
      it.mx = p.x * 0.6 - a.pos.x; it.mz = this.gz - a.pos.z; it.target = t.i >= 0 ? t.i : undefined;
      it.shoot = a.t > 0.25 && (hypot(p.x - a.pos.x, p.z - a.pos.z) < 7.5 || a.t > a.dur - 0.12);
      return;
    }
    // Aim at guards still standing, then at the gate.
    let bx = 0, bz = this.gz, bd = 7;
    for (const o of m.side(other(this.side))) {
      if (o.state === 'down' || o.state === 'stagger' || a.hitMask & (1 << o.id)) continue;
      const d = dist2d(o.pos, a.pos);
      if (d < bd && (o.pos.x - a.pos.x) * Math.sin(a.facing) + (o.pos.z - a.pos.z) * Math.cos(a.facing) > 0) { bd = d; bx = o.pos.x; bz = o.pos.z; }
    }
    it.mx = bx - a.pos.x; it.mz = bz - a.pos.z;
  }
}
