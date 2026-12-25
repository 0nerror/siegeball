import { describe, expect, it } from 'vitest';
import { Commentary } from '../src/game/commentary';
import { LINES, type Cue } from '../src/data/commentary';
import { DEFAULT_KEYS, deadzone, keyLabel, rebind } from '../src/input/input';
import { TEAMS } from '../src/data/teams';
import { Match } from '../src/sim/match';
import { pickNeighbour, type Box } from '../src/ui/nav';

describe('commentary', () => {
  const make = () => { const said: string[] = []; const c = new Commentary(true, () => 0); c.onSpeak = (s) => { if (s) said.push(s.text); }; return { c, said }; };
  it('does not repeat a line until the pool is used up', () => {
    const { c, said } = make();
    for (let i = 0; i < LINES.save.length; i++) { expect(c.say('save', { a: 'Nib' })).toBe(true); c.update(4); c.update(4); c.update(4); }
    expect(new Set(said).size).toBe(said.length);
    expect(c.say('save', { a: 'Nib' })).toBe(false);
  });
  it('lets big moments interrupt and ignores small ones while talking', () => {
    const { c, said } = make();
    c.say('whiff', { a: 'Krunk' });
    expect(c.say('intercept', { a: 'Krunk' })).toBe(true);
    expect(c.say('whiff', { a: 'Krunk' })).toBe(false);
    expect(c.say('goal3', { a: 'Ugga' })).toBe(true);
    expect(said.at(-1)).toContain('THREE');
  });
  it('leaves no unfilled placeholders and stays readable', () => {
    for (const cue of Object.keys(LINES) as Cue[]) for (const x of LINES[cue]) for (const [who, text] of x) {
      expect(['pip', 'brann']).toContain(who);
      expect(text.replace(/\{[abt]\}/g, '')).not.toMatch(/[{}]/);
      expect(text.length).toBeLessThan(90);
    }
  });
  it('has enough variety', () => { expect(Object.values(LINES).flat().length).toBeGreaterThan(80); });
  it('talks through a whole match without going silent or crashing', () => {
    const m = new Match({ teams: [TEAMS.redhorn, TEAMS.scrapheap], humans: [false, false], difficulty: 'pro', halfSeconds: 90, hazard: null, seed: 8 , rules: 'classic'});
    let n = 0; let s = 3; const c = new Commentary(true, () => (s = (s * 16807) % 2147483647) / 2147483647);
    c.onSpeak = (x) => { if (x) { n++; expect(x.text).not.toMatch(/[{}]|undefined|someone/); } };
    for (let i = 0; i < 60 * 600 && m.phase !== 'finished'; i++) { m.step([null, null]); for (const e of m.drain()) c.react(e, m); c.update(1 / 60); }
    expect(n).toBeGreaterThan(15);
  });
});

describe('input', () => {
  it('moves a key from its old action when rebound', () => {
    const k = rebind(DEFAULT_KEYS, 'pass', 'KeyJ');
    expect(k.pass).toEqual(['KeyJ', 'KeyL']); expect(k.shoot).toEqual(['Mouse2']);
    expect(DEFAULT_KEYS.pass).toEqual(['Mouse0', 'KeyL']);
  });
  it('plays from the mouse and space bar, with no key doing two jobs', () => {
    expect([DEFAULT_KEYS.pass[0], DEFAULT_KEYS.shoot[0], DEFAULT_KEYS.switch[0], DEFAULT_KEYS.tackle[0]].map((c) => keyLabel(c!))).toEqual(['Left click', 'Right click', 'Middle click', 'Space']);
    const all = Object.values(DEFAULT_KEYS).flat(); expect(new Set(all).size).toBe(all.length);
  });
  it('keeps the secondary key when rebinding the first', () => { expect(rebind(DEFAULT_KEYS, 'up', 'KeyI').up).toEqual(['KeyI', 'ArrowUp']); });
  it('has a dead zone and reaches full tilt', () => {
    expect(deadzone(0.1, 0.1)).toEqual([0, 0]);
    expect(Math.hypot(...deadzone(1, 0))).toBeCloseTo(1);
    expect(Math.hypot(...deadzone(0.8, 0.8))).toBeLessThanOrEqual(1.0001);
  });
});

describe('menu navigation', () => {
  const box = (left: number, top: number, w = 10, h = 10): Box => ({ left, top, right: left + w, bottom: top + h });
  const grid = [box(0, 0), box(20, 0), box(40, 0), box(0, 20), box(20, 20)];
  it('moves to the adjacent cell', () => {
    expect(pickNeighbour(grid[0]!, grid, 1, 0)).toBe(1);
    expect(pickNeighbour(grid[1]!, grid, 0, 1)).toBe(4);
    expect(pickNeighbour(grid[4]!, grid, 0, -1)).toBe(1);
  });
  it('stays put at the edge', () => { expect(pickNeighbour(grid[2]!, [grid[0]!, grid[1]!], 1, 0)).toBe(-1); });
});
