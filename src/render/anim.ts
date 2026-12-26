/**
 * Sprite animation: clips per action and direction, a phase that survives turns, and per-clip fallback.
 * Knows nothing about WebGL, so the match, the debug viewer and the tests all run the same code.
 */
export const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const;
export type Dir = (typeof DIRS)[number];
export type Action =
  | 'idle' | 'run' | 'sprint' | 'carry' | 'pass' | 'windup' | 'throw' | 'catch' | 'leap' | 'dodge' | 'tackle'
  | 'stagger' | 'fall' | 'knockout' | 'getup' | 'celebrate' | 'sulk' | 'special'
  /** At the final whistle, and a second way to go down. 'shock' is being zapped or scalded on your feet. */
  | 'victory' | 'defeat' | 'fall2' | 'knockout2' | 'getup2' | 'shock';

export interface ClipFrame<F> {
  frame: F;
  mirror: boolean;
  /** How long this drawing holds at normal speed. Frames may differ. */
  ms: number;
  /** Named moments: 'step' when a foot lands, 'release' when the stone leaves the hand, and so on. */
  events?: string[];
}
export interface Clip<F> {
  frames: ClipFrame<F>[];
  loop: boolean;
  /** Ground covered by one full cycle, in world units. Set for locomotion so feet can grip the pitch. */
  stride?: number;
  /** How much of a full two-step cycle these frames cover, when only some of a sheet is used. Default 1. */
  part?: number;
  /** Drawn motion: the renderer must not add bobbing, stretching or tilting of its own. */
  authored: boolean;
  /** Lopsided armour: never flip this drawing for the opposite heading. */
  oneSided?: boolean;
  /** Quickest this cycle may be played, in full cycles per second. */
  maxRate?: number;
  /** Where the throwing hand is on each frame: world units ahead of (the way the drawing faces) and above the feet. */
  hand?: [number, number][];
}

/** Cycle phase at which a frame starts. */
export function phaseOf(c: Clip<unknown>, index: number): number {
  let t = 0;
  for (let i = 0; i < Math.min(index, c.frames.length); i++) t += c.frames[i]!.ms;
  return t / clipMs(c);
}

/** Progress ranges for the three stages of a tackle, taken from where the drawing makes contact. */
export function tackleStages(c: Clip<unknown>): { windup: number; lunge: number; hit: number } {
  const k = c.frames.findIndex((f) => f.events?.includes('contact'));
  if (k < 1 || k >= c.frames.length - 1) return { windup: 0.3, lunge: 0.65, hit: 0.65 };
  return { windup: phaseOf(c, k - 1), lunge: phaseOf(c, k + 1), hit: phaseOf(c, k) };
}

export const clipMs = (c: Clip<unknown>) => c.frames.reduce((n, f) => n + f.ms, 0);

/** Index of the frame showing at a phase of 0..1, honouring individual durations. */
export function frameAt(c: Clip<unknown>, phase: number): number {
  let t = Math.min(Math.max(phase, 0), 0.999999) * clipMs(c);
  for (let i = 0; i < c.frames.length; i++) { t -= c.frames[i]!.ms; if (t < 0) return i; }
  return c.frames.length - 1;
}

/** What to use when a team has no drawing for an action yet. */
const FALLBACK: Partial<Record<Action, Action>> = {
  sprint: 'run', carry: 'run', pass: 'throw', throw: 'windup', catch: 'idle', leap: 'windup', dodge: 'idle',
  fall: 'stagger', knockout: 'fall', getup: 'knockout', celebrate: 'windup', sulk: 'idle', special: 'windup', run: 'idle',
  victory: 'celebrate', defeat: 'sulk', fall2: 'fall', knockout2: 'knockout', getup2: 'getup', shock: 'stagger',
};
const MOVING = new Set<Action>(['run', 'sprint', 'carry']);
const CARDINAL: Record<Dir, Dir> = { S: 'S', SE: 'E', E: 'E', NE: 'E', N: 'N', NW: 'W', W: 'W', SW: 'W' };
export const FLIP: Record<Dir, Dir> = { S: 'S', SE: 'SW', E: 'W', NE: 'NW', N: 'N', NW: 'NE', W: 'E', SW: 'SE' };

export interface Resolved<F> { clip: Clip<F>; mirror: boolean; action: Action; dir: Dir }

/** The same cycle for the opposite heading. Flipping swaps left and right feet, so it starts half a cycle later. */
export function mirrored<F>(c: Clip<F>): Clip<F> {
  const half = c.frames.length >> 1;
  return { ...c, frames: [...c.frames.slice(half), ...c.frames.slice(0, half)].map((f) => ({ ...f, mirror: !f.mirror })) };
}

/** All the clips one character type owns. */
export class AnimSet<F> {
  private drawn = new Map<string, Clip<F>>();
  /** The original key poses stay underneath, for headings and actions that have nothing better. */
  private poses = new Map<string, Clip<F>>();
  add(action: Action, dir: Dir, clip: Clip<F>) { if (clip.frames.length) (clip.authored ? this.drawn : this.poses).set(`${action}:${dir}`, clip); return this; }
  get(action: Action, dir: Dir, posesOnly = false) { const k = `${action}:${dir}`; return (posesOnly ? undefined : this.drawn.get(k)) ?? this.poses.get(k); }
  /** True when there is dedicated drawn motion for this action, not a stand-in. */
  has(action: Action, dir: Dir) { return !!this.get(action, dir)?.authored; }
  *all() { yield* this.drawn.values(); yield* this.poses.values(); }

  /**
   * Best clip for an action and heading. Order: exact, the four-way heading the caller prefers, side art
   * (mirrored when `side` is left), then the same search on the next-best action. Drawn motion only stands in
   * for its own kind: a leap borrows the old arms-up pose, not the start of a throw.
   */
  resolve(action: Action, dir: Dir, card: Dir = CARDINAL[dir], side: 1 | -1 = 1): Resolved<F> {
    for (let a: Action | undefined = action, guard = 0; a && guard < 8; a = FALLBACK[a], guard++) {
      const poses = !(a === action || MOVING.has(a) || (action === 'pass' && a === 'throw'));
      const exact = this.get(a, dir, poses);
      if (exact) return { clip: exact, mirror: false, action: a, dir };
      const four = this.get(a, card, poses);
      if (four) return { clip: four, mirror: false, action: a, dir: card };
      const s: Dir = side > 0 ? 'E' : 'W', flat = this.get(a, s, poses);
      if (flat) return { clip: flat, mirror: false, action: a, dir: s };
      let other = this.get(a, FLIP[s], poses);
      if (other?.oneSided) other = this.get(a, FLIP[s], true);
      if (other) return { clip: other, mirror: true, action: a, dir: s };
    }
    const idle = this.get('idle', dir) ?? this.get('idle', 'S');
    if (!idle) throw new Error('This character has no idle art');
    return { clip: idle, mirror: false, action: 'idle', dir };
  }
}

/** Slowest and fastest a drawn two-step cycle may be played, in cycles per second. */
const CADENCE: [number, number] = [0.7, 2.3];

/** Plays clips for one character. Phase is a fraction of the cycle, so swapping direction never restarts it. */
export class Animator<F> {
  phase = 0;
  index = 0;
  private clip: Clip<F> | null = null;
  private action: Action | null = null;
  private done = false;
  /** Called for every named moment that playback passes, in order, exactly once per pass. */
  onEvent: ((name: string, action: Action) => void) | null = null;

  /** Advance a movement cycle by ground covered. */
  travel(r: Resolved<F>, distance: number, dt: number) {
    const speed = dt > 0 ? distance / dt : 0;
    const part = r.clip.part ?? 1;
    const rate = r.clip.stride ? Math.min((r.clip.maxRate ?? CADENCE[1]) / part, Math.max(CADENCE[0] / part, speed / r.clip.stride)) : 1000 / clipMs(r.clip);
    return this.advance(r, rate * dt);
  }
  /** Advance by time at the clip's own speed. */
  tick(r: Resolved<F>, dt: number, rate = 1) { return this.advance(r, (dt * 1000 * rate) / clipMs(r.clip)); }
  /** Pin to a gameplay action's own progress (0..1), so drawn moments line up with what the rules are doing. */
  sync(r: Resolved<F>, progress: number) {
    this.enter(r);
    return this.advance(r, Math.max(0, Math.min(1, progress) - this.phase));
  }

  private enter(r: Resolved<F>) {
    if (r.action !== this.action) {
      if (!(MOVING.has(r.action) && this.action && MOVING.has(this.action))) this.phase = 0;
      this.action = r.action; this.done = false; this.index = -1;
    }
    this.clip = r.clip;
  }

  private advance(r: Resolved<F>, by: number): ClipFrame<F> {
    this.enter(r);
    const c = this.clip!, n = c.frames.length;
    let p = this.phase + by, wrapped = 0;
    if (c.loop) { wrapped = Math.floor(p); p -= wrapped; } else if (p >= 1) { p = 1; this.done = true; }
    const from = this.index, to = frameAt(c, p);
    this.phase = p; this.index = to;
    if (this.onEvent && (from !== to || (wrapped > 0 && n > 1))) {
      // Walk every frame passed so a slow browser frame cannot swallow an event.
      let i = from >= n ? to - 1 : from, hops = 0;
      do { i = (i + 1) % n; for (const e of c.frames[i]!.events ?? []) this.onEvent?.(e, r.action); } while (i !== to && ++hops < n);
    }
    return c.frames[to]!;
  }
  get finished() { return this.done; }
  get current() { return this.action; }
}
