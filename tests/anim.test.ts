import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ANIMATION_PACKS, TRIAL_PACKS } from '../src/data/animations';
import { AnimSet, Animator, DIRS, clipMs, frameAt, mirrored, phaseOf, tackleStages, type Clip } from '../src/render/anim';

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
  it('uses each side\'s own drawing when a lopsided team has both', () => {
    const s = kit().add('windup', 'E', clip('right', [50, 50], { loop: false, oneSided: true })).add('windup', 'W', clip('left', [50, 50], { loop: false, oneSided: true }));
    for (const [d, side, name] of [['E', 1, 'right0'], ['SE', 1, 'right0'], ['N', 1, 'right0'], ['W', -1, 'left0'], ['SW', -1, 'left0'], ['NW', -1, 'left0'], ['S', -1, 'left0']] as const) {
      const r = s.resolve('windup', d, d, side);
      expect(r.clip.frames[0]!.frame).toBe(name); expect(r.mirror).toBe(false); expect(r.dir).toBe(side > 0 ? 'E' : 'W');
    }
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

describe('animation packs on disk', () => {
  const root = new URL('../public/assets/illustrated/', import.meta.url);
  const packs = Object.entries(ANIMATION_PACKS).flatMap(([team, list]) => list!.map((p) => ({ team, p, clips: JSON.parse(readFileSync(new URL(`${p.folder}/atlas.json`, root), 'utf8')).clips as Record<string, { file: string; frames: { events?: string[] }[] }> })));
  it('only lists frames that exist, and keeps both landings in a full run cycle', () => {
    for (const { team, p, clips } of packs) for (const [d, order] of Object.entries(p.only ?? {})) {
      const c = clips[d]!, at = (i: number) => (c.frames[i]!.events ?? p.events?.[i] ?? []).includes('step');
      expect(order.every((i) => i < c.frames.length), `${team} ${d}`).toBe(true);
      if (order.length === 8) expect([order.filter(at).length, at(order[0]!), at(order[4]!)], `${team} ${d}`).toEqual([2, true, true]);
    }
  });
  it('has art files and a hand position for every drawn wind-up', () => {
    for (const { team, p, clips } of packs) for (const [key, c] of Object.entries(clips)) {
      expect(existsSync(new URL(`${p.folder}/${c.file}`, root)), `${team} ${key}`).toBe(true);
      const [act, d] = key.split(':');
      if (act === 'windup') expect((p.grips?.[key] ?? p.hands?.[d as 'E' | 'W'])?.length, `${team} ${key}`).toBe(c.frames.length);
      if (act === 'throw') expect(c.frames[0]!.events).toContain('release');
      if (act === 'tackle') expect(c.frames[4]!.events).toContain('contact');
    }
  });
  it('gives every team a full set of reactions, and lopsided teams a left-hand set of their own', () => {
    const once = ['stagger', 'fall', 'getup', 'fall2', 'getup2', 'catch', 'dodge', 'leap', 'special'], loops = ['celebrate', 'victory', 'sulk', 'defeat'];
    for (const [team, list] of Object.entries(ANIMATION_PACKS)) {
      const p = list!.find((q) => q.folder.startsWith('animation-reactions/'))!, own = ['ironjaw', 'scrapheap'].includes(team);
      const { clips } = JSON.parse(readFileSync(new URL(`${p.folder}/atlas.json`, root), 'utf8')) as { clips: Record<string, { loop: boolean; frames: { cell: number[] }[] }> };
      expect(!!p.oneSided, team).toBe(own);
      for (const d of own ? ['E', 'W'] : ['E']) { for (const a of once) expect(clips[`${a}:${d}`]?.loop, `${team} ${a}:${d}`).toBe(false); for (const a of ['knockout', 'knockout2', 'shock']) expect(clips[`${a}:${d}`]?.loop, `${team} ${a}:${d}`).toBe(true); }
      for (const d of ['S', 'N']) expect([clips[`windup:${d}`]?.frames.length, clips[`throw:${d}`]?.frames.length, clips[`tackle:${d}`]?.frames.length], `${team} throws and tackles ${d}`).toEqual([4, 4, 8]);
      for (const a of loops) expect(clips[`${a}:S`]?.loop, `${team} ${a}`).toBe(true);
      // The stone is drawn separately, so every frame that can hold it says where the hands are.
      for (const a of ['catch', 'dodge', 'leap', 'special']) for (const d of own ? ['E', 'W'] : ['E']) expect(p.grips?.[`${a}:${d}`]?.length, `${team} ${a}:${d} hands`).toBe(clips[`${a}:${d}`]!.frames.length);
      for (const k of Object.keys(p.grips ?? {})) expect(clips[k], `${team} ${k}`).toBeTruthy();
    }
  });
  it('has a winning and a losing picture for every team', () => {
    for (const team of Object.keys(ANIMATION_PACKS)) for (const k of ['victory', 'defeat']) expect(existsSync(new URL(`results/${team}-${k}.webp`, root)), `${team} ${k}`).toBe(true);
  });
  it('keeps art on trial out of the game', () => {
    const live = new Set(packs.map(({ p }) => p.folder));
    for (const p of Object.values(TRIAL_PACKS).flat()) {
      expect(live.has(p!.folder)).toBe(false);
      expect(existsSync(new URL(`${p!.folder}/atlas.json`, root))).toBe(true);
    }
  });
  it('gives lopsided teams their own left run, never a mirrored one', () => {
    for (const id of ['scrapheap', 'ironjaw'] as const) {
      expect(ANIMATION_PACKS[id]![0]!.skip?.W).toBeTruthy();
      const p = ANIMATION_PACKS[id]!.find((q) => q.folder === `animation-jointed/${id}`)!;
      const { clips } = JSON.parse(readFileSync(new URL(`${p.folder}/atlas.json`, root), 'utf8')) as { clips: Record<string, { frames: unknown[] }> };
      expect([p.flip, p.oneSided, clips.E!.frames.length, clips.W!.frames.length]).toEqual([undefined, true, 8, 8]);
    }
  });
  it.each(['redhorn', 'graveyard', 'stonewall', 'silverwind', 'scrapheap', 'ironjaw'] as const)('runs %s to the right on the eight jointed poses alone', (id) => {
    const runs = packs.filter(({ team, p, clips }) => team === id && p.action === 'run' && clips.E && !p.skip?.E);
    expect(runs.map(({ p }) => p.folder)).toEqual([`animation-jointed/${id}`]);
    expect(runs[0]!.clips.E!.frames.map((f) => !!f.events?.includes('step'))).toEqual([true, false, false, false, true, false, false, false]);
  });
  it.each(['redhorn', 'graveyard', 'stonewall', 'silverwind'] as const)('runs %s to the left on the same art, mirrored, with the same foot leading', (id) => {
    expect(ANIMATION_PACKS[id]!.filter((p) => p.flip).map((p) => p.folder)).toEqual([`animation-jointed/${id}`]);
    expect(ANIMATION_PACKS[id]![0]!.skip?.W).toBeTruthy();
    const e = clip('e', Array(8).fill(95), { stride: 5.2 }); e.frames[0]!.events = e.frames[4]!.events = ['step'];
    const w = mirrored(e);
    expect(w.frames.map((f) => f.frame)).toEqual(['e4', 'e5', 'e6', 'e7', 'e0', 'e1', 'e2', 'e3']);
    expect(w.frames.every((f) => f.mirror) && e.frames.every((f) => !f.mirror)).toBe(true);
    expect([w.stride, !!w.frames[0]!.events, !!w.frames[4]!.events]).toEqual([5.2, true, true]);
  });
});
