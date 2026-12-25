import { describe, expect, it } from 'vitest';
import { endOfPeriod, formatClock, gateZ, pointsFor, sweepGate } from '../src/sim/rules';

const v = (x: number, y: number, z: number) => ({ x, y, z });

describe('gate crossing', () => {
  it('detects a crossing however fast the stone moves', () => {
    const c = sweepGate(v(0, 2, 10), v(0, 2, 40), 21)!;
    expect(c.inside).toBe(true);
    expect(c.t).toBeCloseTo(11 / 30);
  });
  it('interpolates position at the plane, not at either endpoint', () => {
    // Ends far wide of the gate but passes through the middle of it.
    const c = sweepGate(v(-6, 2, 20), v(6, 2, 22), 21)!;
    expect(c.x).toBeCloseTo(0);
    expect(c.inside).toBe(true);
  });
  it('rejects shots under, over and wide of the elevated opening', () => {
    expect(sweepGate(v(0, 0.42, 20), v(0, 0.42, 22), 21)!.inside).toBe(false);
    expect(sweepGate(v(0, 3.6, 20), v(0, 3.6, 22), 21)!.inside).toBe(false);
    expect(sweepGate(v(5, 2, 20), v(5, 2, 22), 21)!.inside).toBe(false);
  });
  it('flags the frame separately from a clear miss', () => {
    expect(sweepGate(v(3.6, 2, 20), v(3.6, 2, 22), 21)!.frame).toBe(true);
    expect(sweepGate(v(9, 2, 20), v(9, 2, 22), 21)!.frame).toBe(false);
  });
  it('works at both ends and ignores inbound travel', () => {
    expect(sweepGate(v(0, 2, -20), v(0, 2, -22), -21)!.inside).toBe(true);
    expect(sweepGate(v(0, 2, 22), v(0, 2, 20), 21)).toBeNull();
    expect(sweepGate(v(0, 2, 18), v(0, 2, 20), 21)).toBeNull();
  });
});

describe('scoring', () => {
  it('is worth 2 inside the arc and 3 beyond it', () => {
    const z = gateZ(0);
    expect(pointsFor(0, z + 8.9, 0)).toBe(2);
    expect(pointsFor(0, z + 9.1, 0)).toBe(3);
    expect(pointsFor(9.5, z + 1, 0)).toBe(3);
  });
  it('never pays 3 for an own goal', () => expect(pointsFor(0, 0, 1, true)).toBe(2));
});

describe('periods', () => {
  it('goes to halftime whatever the score', () => expect(endOfPeriod(1, [9, 0])).toBe('halftime'));
  it('goes to sudden death only when level', () => {
    expect(endOfPeriod(2, [4, 4])).toBe('overtime');
    expect(endOfPeriod(2, [4, 5])).toBe('finished');
  });
  it('formats the clock', () => {
    expect(formatClock(180)).toBe('3:00');
    expect(formatClock(59.01)).toBe('1:00');
    expect(formatClock(0)).toBe('0:00');
  });
});
