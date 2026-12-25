/**
 * One side's fortress: three ward seals and the gate they hold shut. Pure rules, no rendering.
 * Breaking any two seals opens the gate for a few seconds; a stone thrown through it is a breach.
 */
import { SIEGE, PITCH, BALL } from './constants';
import type { Rng } from './math';
import type { Side, V3 } from './types';

export interface Seal {
  readonly index: number;
  /** Centre of the target. */
  readonly pos: V3;
  alive: boolean;
  /** Match time until which an extra stone layer absorbs one hit. */
  shieldUntil: number;
}

export class Fortress {
  readonly seals: Seal[];
  /** Seconds left before an open gate slams shut; 0 when closed. */
  left = 0;
  /** How long this opening was when it started, for countdown displays. */
  span: number = SIEGE.window;
  /** Sudden death: the winch has snapped and the gate no longer closes. */
  jammed = false;
  /** Direction out of the pitch at this end. */
  readonly end: 1 | -1;

  constructor(readonly side: Side) {
    // Side 0 attacks -z, so it defends the gate at +z.
    this.end = side === 0 ? 1 : -1;
    this.seals = SIEGE.sealX.map((x, index) => ({
      index, pos: { x, y: SIEGE.sealY, z: this.end * (PITCH.halfLength - SIEGE.sealInset) }, alive: true, shieldUntil: 0,
    }));
  }

  get open() { return this.left > 0; }
  get standing() { return this.seals.reduce((n, s) => n + (s.alive ? 1 : 0), 0); }
  /** Seals that can currently be hit. The survivor goes dormant while the gate is open. */
  get targets(): Seal[] { return this.open ? [] : this.seals.filter((s) => s.alive); }

  reset() { this.left = 0; this.jammed = false; for (const s of this.seals) { s.alive = true; s.shieldUntil = 0; } }

  /** Returns true when this break opened the gate. */
  break(s: Seal): boolean {
    s.alive = false;
    s.shieldUntil = 0;
    if (this.seals.length - this.standing < SIEGE.sealsToOpen) return false;
    this.left = this.span = SIEGE.window;
    return true;
  }

  jam() { this.left = this.span = SIEGE.window; this.jammed = true; }

  extend(seconds: number) { if (this.open) { this.left += seconds; this.span = Math.max(this.span, this.left); } }

  /** Counts an open gate down. `hold` keeps it open while a throw is still in the air. */
  tick(dt: number, hold: boolean): 'closed' | 'warn' | null {
    if (!this.open || this.jammed) return null;
    const before = this.left;
    this.left -= dt;
    if (this.left <= 0) {
      if (hold) { this.left = 1e-3; return null; }
      this.left = 0;
      return 'closed';
    }
    return before > SIEGE.warn && this.left <= SIEGE.warn ? 'warn' : null;
  }

  /** Bring one broken seal back, chosen by the match's own seeded dice. */
  repair(rng: Rng): Seal | null {
    const broken = this.seals.filter((s) => !s.alive);
    if (!broken.length) return null;
    const s = rng.pick(broken);
    s.alive = true;
    s.shieldUntil = 0;
    return s;
  }

  /** First live seal touched by the stone travelling from a to b. */
  touch(a: V3, b: V3): Seal | null {
    const r = SIEGE.sealRadius + BALL.radius * 0.7;
    let best: Seal | null = null, bt = Infinity;
    for (const s of this.targets) {
      const t = sweepSphere(a, b, s.pos, r);
      if (t !== null && t < bt) { bt = t; best = s; }
    }
    return best;
  }
}

/** Earliest 0..1 position along ab that is inside the sphere, or null. */
export function sweepSphere(a: V3, b: V3, c: V3, r: number): number | null {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, fx = a.x - c.x, fy = a.y - c.y, fz = a.z - c.z;
  const C = fx * fx + fy * fy + fz * fz - r * r;
  if (C <= 0) return 0;
  const A = dx * dx + dy * dy + dz * dz, B = 2 * (fx * dx + fy * dy + fz * dz), D = B * B - 4 * A * C;
  if (A < 1e-9 || D < 0) return null;
  const t = (-B - Math.sqrt(D)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}
