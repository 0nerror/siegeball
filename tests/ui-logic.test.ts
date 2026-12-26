import { describe, expect, it } from 'vitest';
import { Commentary } from '../src/game/commentary';
import { LINES, type Cue } from '../src/data/commentary';
import { DEFAULT_KEYS, deadzone, keyLabel, rebind, thumbStick } from '../src/input/input';
import { TEAMS } from '../src/data/teams';
import { Match } from '../src/sim/match';
import { pickNeighbour, type Box } from '../src/ui/nav';
import { touchButtons } from '../src/ui/touch';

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

describe('touch controls', () => {
  it('walks inside the ring and sprints well past it, without flickering at the edge', () => {
    expect(thumbStick(3, 0, 50)).toMatchObject({ x: 0, y: 0, sprint: false });
    const half = thumbStick(25, 0, 50); expect(half.x).toBeGreaterThan(0.3); expect(half.x).toBeLessThan(0.7);
    const edge = thumbStick(0, -50, 50); expect(edge.y).toBeCloseTo(-1); expect(edge.sprint).toBe(false);
    expect(thumbStick(72, 0, 50).sprint).toBe(true);
    expect(thumbStick(62, 0, 50, false).sprint).toBe(false); expect(thumbStick(62, 0, 50, true).sprint).toBe(true);
    expect(thumbStick(50, 0, 50, true).sprint).toBe(false);
  });
  it('trails a thumb that wanders far away and keeps the knob in the ring', () => {
    const s = thumbStick(120, 160, 50);
    expect(Math.hypot(s.knobX, s.knobY)).toBeCloseTo(50); expect(Math.hypot(s.x, s.y)).toBeCloseTo(1);
    expect(Math.hypot(120 - s.dragX, 160 - s.dragY)).toBeCloseTo(87.5);
    expect(thumbStick(60, 0, 50)).toMatchObject({ dragX: 0, dragY: 0 });
  });
  it('offers only the buttons that do something', () => {
    const m = new Match({ teams: [TEAMS.ironjaw, TEAMS.stonewall], humans: [true, false], difficulty: 'pro', halfSeconds: 90, hazard: null, seed: 4, rules: 'siege' });
    for (let i = 0; i < 600 && m.phase !== 'play'; i++) m.step([null, null]);
    const labels = () => Object.values(touchButtons(m, 0)).map((b) => b?.label);
    m.controlled[0] = 4; m.gift(6); expect(labels()).toEqual(['Switch', 'Leap', 'Tackle', undefined]);
    m.gift(4); m.momentum[0] = 100; expect(labels()).toEqual(['Throw', 'Pass', 'Dodge', 'Special']);
    // While a pass is on its way to you, the big button must not swap you off the catch.
    m.gift(3); m.controlled[0] = 4; m.ball.holder = -1; m.ball.mode = 'pass'; m.ball.receiver = 4; m.momentum[0] = 0;
    expect(touchButtons(m, 0).main?.action).toBe('shoot');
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
