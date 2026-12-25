/** Arena hazards. All are predictable from match time, telegraphed, and removable. */
import type { HazardId } from '../data/arenas';
import { BALL } from './constants';
import { clamp, type Rng } from './math';
import type { Athlete, Ball, SimEvent, V3 } from './types';

export interface HazardCtx {
  now: number;
  athletes: Athlete[];
  ball: Ball;
  rng: Rng;
  emit: (e: SimEvent) => void;
  /** Knock an athlete about without a tackler. */
  shove: (a: Athlete, dx: number, dz: number, force: number) => boolean;
}

export interface HazardView {
  id: HazardId;
  /** steam: vents; barriers: slabs; bumpers: barrels; dustdevil: single point; wind/mist: zones. */
  points: { x: number; z: number; level: number; warn: number }[];
  dir: number;
}

const at = (x: number, z: number): V3 => ({ x, y: 0, z });

export const VENTS = [at(-13, -8), at(13, 8), at(-13, 8), at(13, -8)];
export const BARRIERS = [{ x: -7.5, z: 6.5 }, { x: 7.5, z: -6.5 }];
export const BARRIER_HALF = { x: 1.7, z: 0.45, h: 2.1 };
export const BUMPERS = [at(-10, 0), at(10, 0), at(-9, 13), at(9, -13)];
export const BUMPER_R = 0.95;
export const WIND_X = 8.5;
export const MIST_Z = 6;

export class Hazards {
  view: HazardView;
  private last = new Map<number, number>();
  private stage: 'off' | 'warn' | 'fire' = 'off';

  constructor(public id: HazardId | null) {
    const pts = id === 'steam' ? VENTS : id === 'barriers' ? BARRIERS : id === 'bumpers' ? BUMPERS
      : id === 'dustdevil' ? [at(-11, 0)] : id ? [at(0, 0)] : [];
    this.view = { id: id ?? 'steam', points: pts.map((p) => ({ x: p.x, z: p.z, level: 0, warn: 0 })), dir: 1 };
  }

  /** Cooldown so a hazard cannot juggle one athlete forever. */
  private ready(key: number, now: number, gap: number) {
    if (now - (this.last.get(key) ?? -99) < gap) return false;
    this.last.set(key, now);
    return true;
  }

  private setStage(s: 'off' | 'warn' | 'fire', c: HazardCtx, p: { x: number; z: number }) {
    if (s === this.stage) return;
    this.stage = s;
    c.emit({ type: 'hazard', id: this.view.id, stage: s, pos: at(p.x, p.z) });
  }

  step(c: HazardCtx, dt: number) {
    if (!this.id) return;
    const { view } = this;
    const b = c.ball;
    const free = b.mode === 'free' || b.mode === 'pass' || b.mode === 'shot';
    switch (this.id) {
      case 'steam': {
        // One diagonal pair at a time: 5.5s quiet, 1.4s hiss, 1.1s blast.
        const cyc = 8, k = c.now % cyc, pair = Math.floor(c.now / cyc) % 2;
        const warn = k > 5.5 && k <= 6.9, fire = k > 6.9;
        this.setStage(fire ? 'fire' : warn ? 'warn' : 'off', c, view.points[pair * 2]!);
        view.points.forEach((p, i) => {
          const on = Math.floor(i / 2) === pair;
          p.warn = on && warn ? (k - 5.5) / 1.4 : 0;
          p.level = on && fire ? 1 : 0;
          if (!p.level) return;
          for (const a of c.athletes) {
            if (Math.hypot(a.pos.x - p.x, a.pos.z - p.z) < 1.7 && this.ready(a.id, c.now, 3)
              && c.shove(a, -Math.sign(p.x), c.rng.range(-0.4, 0.4), 9)) {
              c.emit({ type: 'hazardhit', id: 'steam', who: a.id });
            }
          }
          if (free && b.pos.y < 3.5 && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.8 && this.ready(50, c.now, 1.2)) {
            b.vel.y = 13; b.vel.x = -Math.sign(p.x) * 5; b.vel.z += c.rng.range(-3, 3);
            b.mode = 'free';
          }
        });
        break;
      }
      case 'barriers': {
        // Slabs alternate: warn 1.2s, up 6s.
        const cyc = 15;
        view.points.forEach((p, i) => {
          const k = (c.now + i * 7.5) % cyc;
          p.warn = k < 1.2 ? k / 1.2 : 0;
          const target = k >= 1.2 && k < 7.4 ? 1 : 0;
          p.level = clamp(p.level + Math.sign(target - p.level) * dt * 3, 0, 1);
          if (i === 0) this.setStage(p.warn > 0 ? 'warn' : p.level > 0.5 ? 'fire' : 'off', c, p);
          if (p.level < 0.4) return;
          const H = BARRIER_HALF;
          for (const a of c.athletes) pushOutOfBox(a.pos, a.radius, p, H, (nx, nz) => {
            const vn = a.vx * nx + a.vz * nz;
            if (vn < 0) { a.vx -= vn * nx; a.vz -= vn * nz; }
          });
          if (free && b.pos.y - BALL.radius < H.h * p.level) pushOutOfBox(b.pos, BALL.radius, p, H, (nx, nz) => {
            const vn = b.vel.x * nx + b.vel.z * nz;
            if (vn < 0) {
              b.vel.x -= (1 + BALL.wallBounce) * vn * nx; b.vel.z -= (1 + BALL.wallBounce) * vn * nz;
              if (vn < -3) c.emit({ type: 'bounce', pos: { ...b.pos }, speed: -vn, wall: true });
              if (b.mode !== 'shot') b.mode = 'free';
            }
          });
        });
        break;
      }
      case 'wind': {
        const cyc = 14, k = c.now % cyc;
        const dir = Math.floor(c.now / cyc) % 2 ? 1 : -1;
        const level = clamp(Math.min((k - 4) / 1.2, (12.5 - k) / 1.2), 0, 1);
        this.setStage(k > 2.8 && k <= 4 ? 'warn' : level > 0 ? 'fire' : 'off', c, at(WIND_X * 1.3, 0));
        view.dir = dir;
        view.points[0]!.level = level;
        view.points[0]!.warn = k > 2.8 && k <= 4 ? 1 : 0;
        if (level <= 0) break;
        // Opposite flanks blow opposite ways, so neither side gains.
        const f = (x: number) => (Math.abs(x) > WIND_X ? Math.sign(x) * dir * level : 0);
        if (free) b.vel.z += f(b.pos.x) * 7 * dt;
        for (const a of c.athletes) if (a.state !== 'down') a.pos.z += f(a.pos.x) * 1.5 * dt;
        break;
      }
      case 'mist': {
        const cyc = 24, k = c.now % cyc;
        const p = view.points[0]!;
        p.warn = k > 8 && k < 9.5 ? 1 : 0;
        p.level = clamp(Math.min((k - 9) / 2.5, (22 - k) / 2.5), 0, 1);
        this.setStage(p.warn ? 'warn' : p.level > 0 ? 'fire' : 'off', c, p);
        if (p.level < 0.4) break;
        for (const a of c.athletes) {
          if (a.sprinting && Math.abs(a.pos.z) < MIST_Z) a.stamina = Math.max(0, a.stamina - 0.28 * dt);
        }
        break;
      }
      case 'bumpers': {
        view.points.forEach((p, i) => {
          p.level = Math.max(0, p.level - dt * 3);
          for (const a of c.athletes) {
            const dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz) || 1, m = BUMPER_R + a.radius;
            if (d >= m) continue;
            const nx = dx / d, nz = dz / d;
            a.pos.x = p.x + nx * m; a.pos.z = p.z + nz * m;
            // Only running into the barrel at speed sets it off.
            if (-(a.vx * nx + a.vz * nz) > 4.5 && this.ready(a.id, c.now, 2)) {
              p.level = 1;
              if (c.shove(a, nx, nz, 10)) c.emit({ type: 'hazardhit', id: 'bumpers', who: a.id });
            }
          }
          if (!free || b.pos.y > 2.2) return;
          const dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz) || 1, m = BUMPER_R + BALL.radius;
          if (d >= m) return;
          const nx = dx / d, nz = dz / d;
          b.pos.x = p.x + nx * m; b.pos.z = p.z + nz * m;
          const s = clamp(Math.hypot(b.vel.x, b.vel.z) * 1.15, 9, 20);
          const vn = b.vel.x * nx + b.vel.z * nz;
          const rx = b.vel.x - 2 * vn * nx + nx * 5, rz = b.vel.z - 2 * vn * nz + nz * 5, rl = Math.hypot(rx, rz) || 1;
          b.vel.x = (rx / rl) * s; b.vel.z = (rz / rl) * s; b.vel.y = Math.max(b.vel.y, 5);
          b.mode = 'free';
          p.level = 1;
          c.emit({ type: 'hazard', id: 'bumpers', stage: 'fire', pos: at(p.x, p.z) });
          void i;
        });
        break;
      }
      case 'dustdevil': {
        const p = view.points[0]!;
        const cyc = 26, k = c.now % cyc, flank = Math.floor(c.now / cyc) % 2 ? 1 : -1;
        p.level = clamp(Math.min((k - 6) / 1.5, (24 - k) / 1.5), 0, 1);
        p.warn = k > 4.5 && k < 6 ? 1 : 0;
        const s = clamp((k - 6) / 18, 0, 1);
        p.x = flank * (11 + Math.sin(k * 0.9) * 1.7);
        p.z = flank * (17 - s * 34);
        this.setStage(p.warn ? 'warn' : p.level > 0 ? 'fire' : 'off', c, p);
        if (p.level < 0.5) break;
        for (const a of c.athletes) {
          const dx = a.pos.x - p.x, dz = a.pos.z - p.z, d = Math.hypot(dx, dz) || 1;
          if (d < 1.5 && this.ready(a.id, c.now, 4) && c.shove(a, dx / d - dz / d, dz / d + dx / d, 8)) {
            c.emit({ type: 'hazardhit', id: 'dustdevil', who: a.id });
          }
        }
        if (free && b.pos.y < 4 && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.8 && this.ready(50, c.now, 1.5)) {
          const ang = c.rng.range(-0.9, 0.9);
          b.vel.x = -Math.sign(p.x) * Math.cos(ang) * 8; b.vel.z = Math.sin(ang) * 8; b.vel.y = 11;
          b.mode = 'free';
        }
        break;
      }
    }
  }
}

function pushOutOfBox(
  pos: { x: number; z: number }, r: number,
  box: { x: number; z: number }, h: { x: number; z: number },
  hit: (nx: number, nz: number) => void,
) {
  const dx = pos.x - box.x, dz = pos.z - box.z;
  const cx = clamp(dx, -h.x, h.x), cz = clamp(dz, -h.z, h.z);
  let nx = dx - cx, nz = dz - cz;
  const d = Math.hypot(nx, nz);
  if (d >= r) return;
  if (d > 1e-5) {
    nx /= d; nz /= d;
    pos.x = box.x + cx + nx * r; pos.z = box.z + cz + nz * r;
  } else {
    // Centre is inside the slab: leave through the nearest long face.
    nx = 0; nz = dz >= 0 ? 1 : -1;
    pos.z = box.z + nz * (h.z + r);
  }
  hit(nx, nz);
}
