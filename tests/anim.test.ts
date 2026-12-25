import { describe, expect, it } from 'vitest';
import { AnimSet, Animator, DIRS, clipMs, frameAt, phaseOf, tackleStages, type Clip } from '../src/render/anim';

const clip = (id: string, ms: number[], over: Partial<Clip<string>> = {}): Clip<string> => ({ loop: true, authored: true, frames: ms.map((m, i) => ({ frame: `${id}${i}`, mirror: false, ms: m })), ...over });
const kit = () => { const s = new AnimSet<string>(); for (const d of DIRS) s.add('idle', d, clip(`idle${d}`, [1000], { authored: false })); for (const d of ['E', 'W', 'S', 'N'] as const) s.add('run', d, clip(`key${d}`, [100, 100], { authored: false })); return s.add('windup', 'E', clip('wind', [100], { authored: false })); };

describe('animation', () => {
  it('honours individual frame durations', () => {
    const c = clip('a', [100, 300, 100]);
    expect(clipMs(c)).toBe(500);
    expect([0, 0.19, 0.21, 0.79, 0.81, 1].map((p) => frameAt(c, p))).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it('falls back clip by clip: exact, four-way, mirrored, then the next-best action', () => {
    const s = kit();
    expect(s.resolve('run', 'SE').clip.frames[0]!.frame).toBe('keyE0');
    s.add('run', 'SE', clip('newSE', Array(8).fill(85), { stride: 4 }));
    expect(s.resolve('run', 'SE').clip.frames).toHaveLength(8);
    expect(s.resolve('run', 'SW').clip.frames[0]!.frame).toBe('keyW0');
    expect(s.resolve('carry', 'SE').clip.frames).toHaveLength(8);
    expect(s.resolve('windup', 'W', 'W', -1)).toMatchObject({ mirror: true, action: 'windup' });
    expect(s.resolve('getup', 'E').action).toBe('idle');
  });
  it('keeps its place in the cycle through a change of direction', () => {
    const s = kit(), a = new Animator<string>();
    for (const d of DIRS) s.add('run', d, clip(d, Array(8).fill(85), { stride: 4 }));
    a.travel(s.resolve('run', 'E'), 2.6, 0.4);
    const was = a.index;
    expect(was).toBe(5);
    a.travel(s.resolve('run', 'NE'), 0.001, 1 / 60);
    expect(a.index).toBe(was);
    a.travel(s.resolve('sprint', 'N'), 0.001, 1 / 60);
    expect(a.index).toBe(was);
  });
  it('cycles by ground covered, so running faster steps faster', () => {
    const s = kit().add('run', 'E', clip('e', Array(8).fill(85), { stride: 4 }));
    const cycles = (v: number) => { const a = new Animator<string>(); let n = 0; a.onEvent = () => n++; s.get('run', 'E')!.frames[0]!.events = ['step']; for (let t = 0; t < 120; t++) a.travel(s.resolve('run', 'E'), v / 60, 1 / 60); return n; };
    expect(cycles(4)).toBeGreaterThanOrEqual(2); expect(cycles(4)).toBeLessThanOrEqual(3);
    expect(cycles(8)).toBeGreaterThanOrEqual(4); expect(cycles(8)).toBeLessThanOrEqual(5);
  });
  it('fires each named moment once per pass, even across a slow frame', () => {
    const c = clip('t', [50, 50, 50, 50], { loop: false }); c.frames[2]!.events = ['release'];
    const s = kit().add('throw', 'E', c), a = new Animator<string>(), seen: string[] = [];
    a.onEvent = (n) => seen.push(n);
    a.sync(s.resolve('throw', 'E'), 0); a.sync(s.resolve('throw', 'E'), 0.95); a.sync(s.resolve('throw', 'E'), 1);
    expect(seen).toEqual(['release']); expect(a.finished).toBe(true);
    a.tick(s.resolve('idle', 'E'), 0.1); a.sync(s.resolve('throw', 'E'), 0);
    expect(a.index).toBe(0);
  });
  it('keeps feet planted when only part of a sheet is used', () => {
    const half: Clip<string> = { loop: true, authored: true, stride: 2, part: 0.5, frames: [0, 1, 2, 3].map((i) => ({ frame: `${i}`, mirror: false, ms: 85 })) };
    const an = new Animator<string>(), r = { clip: half, mirror: false, action: 'run' as const, dir: 'E' as const };
    for (let i = 0; i < 15; i++) an.travel(r, 7 / 60, 1 / 60); // 1.75 units at 7 a second
    expect(an.phase).toBeCloseTo(1.75 / 2, 5);
  });
  it('lets drawn motion stand in only for its own kind of action', () => {
    const s = kit().add('windup', 'E', clip('drawnWind', [50, 50, 50, 50], { loop: false })).add('throw', 'E', clip('drawnThrow', [50, 50], { loop: false }));
    expect(s.resolve('windup', 'E').clip.frames[0]!.frame).toBe('drawnWind0');
    expect(s.resolve('pass', 'E').clip.frames[0]!.frame).toBe('drawnThrow0');
    for (const a of ['leap', 'celebrate', 'special'] as const) expect(s.resolve(a, 'E').clip.frames[0]!.frame).toBe('wind0');
  });
  it('never flips lopsided art, and keeps the old pose for that side', () => {
    const s = kit().add('windup', 'E', clip('drawn', [50, 50], { loop: false, oneSided: true }));
    expect(s.resolve('windup', 'E')).toMatchObject({ mirror: false, clip: { authored: true } });
    expect(s.resolve('windup', 'NW', 'W', -1)).toMatchObject({ mirror: true, clip: { authored: false } });
  });
  it('lines the drawn impact up with the real one', () => {
    const c = clip('t', Array(8).fill(75), { loop: false }); c.frames[4]!.events = ['contact'];
    const g = tackleStages(c);
    expect([g.windup, g.hit, g.lunge]).toEqual([0.375, 0.5, 0.625]);
    expect(phaseOf(c, 4)).toBe(0.5);
    const a = new Animator<string>(), r = { clip: c, mirror: false, action: 'tackle' as const, dir: 'E' as const };
    a.sync(r, g.windup + 0.02); expect(a.index).toBe(3);
    a.sync(r, g.hit); expect(a.index).toBe(4); // caught someone early in the lunge
  });
});
