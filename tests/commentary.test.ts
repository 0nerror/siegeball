import { describe, expect, it } from 'vitest';
import { LINES, QUIPS } from '../src/data/commentary';
import { Commentary, isShout } from '../src/game/commentary';
import { Rng } from '../src/sim/math';
import { bubblePath } from '../src/ui/bubble';
import { makeMatch } from './helpers';

/** Play whole matches with the commentary attached and collect what gets said. */
function listen(matches: number) {
  const rng = new Rng(4), talk = new Commentary(true, () => rng.next()), heard: string[][] = [], quips: string[][] = [];
  for (let k = 0; k < matches; k++) {
    const m = makeMatch({ rules: 'siege', seed: 30 + k, halfSeconds: 120, home: 'ironjaw', away: 'scrapheap' }), now: string[] = [], q: string[] = [];
    talk.onSpeak = (s) => { if (s) now.push(s.text); }; talk.onQuip = (_, t) => q.push(t);
    talk.newMatch();
    for (let i = 0; i < 60 * 900 && m.phase !== 'finished'; i++) { m.step([null, null]); for (const e of m.drain()) talk.react(e, m); talk.update(1 / 60); }
    heard.push(now); quips.push(q);
  }
  return { heard, quips };
}

describe('commentary', () => {
  it('fills every placeholder and barely repeats itself within a match', () => {
    const { heard, quips } = listen(4);
    for (const h of heard) {
      expect(h.length).toBeGreaterThan(40);
      expect(h.some((t) => /[{}]/.test(t))).toBe(false);
      expect(new Set(h).size / h.length).toBeGreaterThan(0.93);
    }
    expect(quips.every((q) => q.length > 5)).toBe(true);
    // A second match should mostly be new material.
    const first = new Set(heard[0]);
    expect(heard[1]!.filter((t) => first.has(t)).length / heard[1]!.length).toBeLessThan(0.45);
  });
  it('has something for every team and keeps player remarks short', () => {
    for (const set of Object.values(QUIPS)) for (const list of Object.values(set)) { expect(list.length).toBeGreaterThan(1); for (const t of list) expect(t.length).toBeLessThan(40); }
    for (const list of Object.values(LINES)) for (const x of list) for (const [, t] of x) expect(t.length).toBeLessThan(95);
  });
  it('knows shouting when it sees it', () => {
    expect(isShout('WHAM!')).toBe(true); expect(isShout('{a} says no.')).toBe(false); expect(isShout('Lovely form.')).toBe(false);
  });
  it('draws a closed outline that reaches the speaker', () => {
    for (const shout of [true, false]) {
      const { d } = bubblePath(200, 40, shout, [-34, 30], 3);
      expect(d.startsWith('M') && d.endsWith('Z')).toBe(true);
      expect(d).toContain('-34.0 30.0');
      expect(d).not.toMatch(/NaN|undefined/);
    }
  });
});
