/** Pure scoring and clock rules. Everything here is directly unit tested. */
import { BALL, PITCH } from './constants';
import type { Side, V3 } from './types';

/** z direction a side attacks. Side 0 attacks toward -z (screen right). */
export const attackDir = (side: Side): 1 | -1 => (side === 0 ? -1 : 1);
export const gateZ = (attacker: Side) => attackDir(attacker) * PITCH.halfLength;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

export interface Crossing { t: number; x: number; y: number; inside: boolean; frame: boolean }

/**
 * Swept test of the stone's centre against the plane z = planeZ between two positions.
 * Returns null when the plane was not crossed in the outward direction.
 */
export function sweepGate(prev: V3, next: V3, planeZ: number): Crossing | null {
  const out = Math.sign(planeZ);
  const a = prev.z * out, b = next.z * out, p = planeZ * out;
  if (!(a < p && b >= p)) return null;
  const t = (p - a) / (b - a);
  const x = prev.x + (next.x - prev.x) * t;
  const y = prev.y + (next.y - prev.y) * t;
  // The stone may graze the frame a little and still squeeze through.
  const squeeze = BALL.radius * 0.45;
  const inside = Math.abs(x) <= PITCH.gateHalfWidth - squeeze
    && y >= PITCH.gateMinY + squeeze * 0.5 && y <= PITCH.gateMaxY - squeeze * 0.5;
  const frame = !inside
    && Math.abs(x) <= PITCH.gateHalfWidth + 0.75
    && y >= PITCH.gateMinY - 0.45 && y <= PITCH.gateMaxY + 0.7;
  return { t, x, y, inside, frame };
}

export function releaseDistance(x: number, z: number, attacker: Side): number {
  return Math.hypot(x, z - gateZ(attacker));
}

/** Two points inside the siege arc, three when released beyond it. Own goals are always two. */
export function pointsFor(releaseX: number, releaseZ: number, attacker: Side, own = false): 2 | 3 {
  if (own) return 2;
  return releaseDistance(releaseX, releaseZ, attacker) > PITCH.arcRadius ? 3 : 2;
}

export type PeriodEnd = 'halftime' | 'overtime' | 'finished';

/** What happens when a period runs out. Period 1 and 2 are halves; 3 is sudden death. */
export function endOfPeriod(period: number, score: readonly [number, number]): PeriodEnd {
  if (period === 1) return 'halftime';
  return score[0] === score[1] ? 'overtime' : 'finished';
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds - 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
