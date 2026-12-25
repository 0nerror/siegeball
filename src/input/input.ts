/** Keyboard, mouse and gamepad input mapped to abstract actions. Fully rebindable. */
import type { PadState } from '../sim/types';
import { emptyPad } from '../sim/types';

export type Action = 'up' | 'down' | 'left' | 'right' | 'pass' | 'shoot' | 'tackle' | 'sprint' | 'switch' | 'special' | 'pause';
export const ACTIONS: Action[] = ['up', 'down', 'left', 'right', 'pass', 'shoot', 'tackle', 'sprint', 'switch', 'special', 'pause'];
export const ACTION_NAMES: Record<Action, string> = {
  up: 'Move up', down: 'Move down', left: 'Move left', right: 'Move right',
  pass: 'Pass (hold to lob) / leap', shoot: 'Shoot (hold to charge)', tackle: 'Tackle / dodge',
  sprint: 'Sprint', switch: 'Switch athlete', special: 'Signature move', pause: 'Pause',
};
export type Bindings = Record<Action, string[]>;

/** Left hand moves, right hand on the mouse. J, K, L and Q do the same jobs for anyone without a mouse. */
export const DEFAULT_KEYS: Bindings = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  pass: ['Mouse0', 'KeyL'], shoot: ['Mouse2', 'KeyJ'], tackle: ['Space', 'KeyK'], sprint: ['ShiftLeft', 'ShiftRight'], switch: ['Mouse1', 'KeyQ'], special: ['KeyE'], pause: ['Escape'],
};
/** Standard gamepad mapping button indices. */
export const PAD_BUTTONS: Record<Exclude<Action, 'up' | 'down' | 'left' | 'right'>, number[]> = {
  pass: [0], tackle: [1], shoot: [2], special: [3], switch: [4], sprint: [7, 5], pause: [9],
};
export const PAD_LABELS: Record<Action, string> = {
  up: 'Left stick', down: 'Left stick', left: 'Left stick', right: 'Left stick',
  pass: 'A', tackle: 'B', shoot: 'X', special: 'Y', switch: 'LB', sprint: 'RT', pause: 'Start',
};

/** Which device drives a side: the keyboard or a particular gamepad slot. */
export type Device = 'keyboard' | 'auto' | number;

export function keyLabel(code: string): string {
  const named: Record<string, string> = {
    Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click',
    Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R-Shift', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'Alt', AltRight: 'R-Alt', Enter: 'Enter', Tab: 'Tab', Backspace: 'Bksp',
    Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`',
  };
  return named[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}

/** Stick with a radial dead zone, rescaled so small tilts still give fine control. */
export function deadzone(x: number, y: number, dz = 0.22): [number, number] {
  const m = Math.hypot(x, y);
  if (m < dz) return [0, 0];
  const k = Math.min(1, (m - dz) / (0.92 - dz)) / m;
  return [x * k, y * k];
}

export class Input {
  private down = new Set<string>();
  /** Codes pressed since the last sample, so a tap shorter than a frame still registers. */
  private tapped = new Set<string>();
  private mouse = { x: 0, y: 0, moved: false };
  /** Last device the player actually touched; drives on-screen prompts. */
  lastDevice: 'keyboard' | 'gamepad' = 'keyboard';
  onDeviceChange: (() => void) | null = null;
  onGamepadLost: ((index: number) => void) | null = null;
  onGamepadFound: ((index: number) => void) | null = null;
  /** When set, the next key press, or click on the waiting button, is captured instead of played (rebinding). */
  capture: ((code: string) => void) | null = null;
  enabled = true;
  /** A right press that began in play must not open the browser menu when it is let go. */
  private swallowMenu = false;
  /** Gamepads whose buttons are ignored until let go, so a menu press never becomes a pass. */
  private muted = new Set<number>();
  private uiPrev: boolean[] = [];
  private uiRepeat = 0;

  constructor(public keys: Bindings, target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); e.stopPropagation(); const c = this.capture; this.capture = null; c(e.code); return; }
      this.touch('keyboard');
      if (this.enabled && this.isBound(e.code) && !isTyping(e.target)) e.preventDefault();
      if (!e.repeat) { this.down.add(e.code); this.tapped.add(e.code); }
    }, { capture: true });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    // Losing focus must never leave a key stuck down.
    target.addEventListener('blur', () => this.reset());
    target.addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.moved = true; });
    // Mouse buttons are bound like keys, under the names Mouse0 (left), Mouse1 (middle) and Mouse2 (right).
    target.addEventListener('mousedown', (e) => {
      const code = `Mouse${e.button}`;
      if (this.capture) { this.captureClick(e, code); return; }
      if (isTyping(e.target)) return;
      this.touch('keyboard');
      if (!this.enabled || e.button > 2) return;
      e.preventDefault(); // no middle-button scrolling, no dragging
      this.swallowMenu = e.button === 2;
      this.down.add(code); this.tapped.add(code);
    }, { capture: true });
    target.addEventListener('mouseup', (e) => this.down.delete(`Mouse${e.button}`));
    target.addEventListener('contextmenu', (e) => { if (this.enabled || this.swallowMenu) e.preventDefault(); this.swallowMenu = false; });
    target.addEventListener('gamepadconnected', (e) => this.onGamepadFound?.(e.gamepad.index));
    target.addEventListener('gamepaddisconnected', (e) => this.onGamepadLost?.(e.gamepad.index));
  }

  /** While rebinding, a click on the waiting button binds that mouse button; a click anywhere else is just a click. */
  private captureClick(e: MouseEvent, code: string) {
    if (e.button > 2 || !(e.target instanceof Element) || !e.target.closest('.listening')) return;
    e.preventDefault(); e.stopPropagation();
    // Swallow what the browser sends next, or the click would start listening all over again.
    const eat = (x: Event) => { x.preventDefault(); x.stopPropagation(); };
    const w = window, kinds = ['click', 'auxclick', 'contextmenu'];
    for (const k of kinds) w.addEventListener(k, eat, true);
    w.addEventListener('mouseup', () => setTimeout(() => { for (const k of kinds) w.removeEventListener(k, eat, true); }, 50), { once: true });
    const c = this.capture!; this.capture = null; c(code);
  }

  private touch(d: 'keyboard' | 'gamepad') {
    if (this.lastDevice === d) return;
    this.lastDevice = d;
    this.onDeviceChange?.();
  }
  private isBound(code: string) { return ACTIONS.some((a) => this.keys[a].includes(code)); }
  reset() { this.down.clear(); this.tapped.clear(); for (const g of this.gamepads()) this.muted.add(g.index); }
  /** Forget sub-frame taps once a simulation step has consumed them. */
  endSample() { this.tapped.clear(); }

  held(a: Action): boolean { return this.keys[a].some((c) => this.down.has(c) || this.tapped.has(c)); }

  gamepads(): Gamepad[] {
    try { return [...navigator.getGamepads()].filter((g): g is Gamepad => !!g && g.connected); } catch { return []; }
  }

  private fromPad(g: Gamepad): PadState {
    const p = emptyPad();
    [p.x, p.y] = deadzone(g.axes[0] ?? 0, g.axes[1] ?? 0);
    const b = (i: number) => (g.buttons[i]?.value ?? 0) > 0.4;
    if (b(12)) p.y = -1; if (b(13)) p.y = 1; if (b(14)) p.x = -1; if (b(15)) p.x = 1;
    p.pass = PAD_BUTTONS.pass.some(b); p.shoot = PAD_BUTTONS.shoot.some(b); p.tackle = PAD_BUTTONS.tackle.some(b);
    p.special = PAD_BUTTONS.special.some(b); p.switch = PAD_BUTTONS.switch.some(b); p.sprint = PAD_BUTTONS.sprint.some(b);
    const any = g.buttons.some((x) => x.pressed);
    if (p.x || p.y || any) this.touch('gamepad');
    if (this.muted.has(g.index)) {
      if (!any) this.muted.delete(g.index);
      else p.pass = p.shoot = p.tackle = p.special = p.switch = p.sprint = false;
    }
    return p;
  }

  private fromKeys(): PadState {
    const p = emptyPad();
    p.x = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0);
    p.y = (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0);
    if (p.x && p.y) { p.x *= Math.SQRT1_2; p.y *= Math.SQRT1_2; }
    p.pass = this.held('pass'); p.shoot = this.held('shoot'); p.tackle = this.held('tackle');
    p.sprint = this.held('sprint'); p.switch = this.held('switch'); p.special = this.held('special');
    return p;
  }

  /** 'auto' merges the keyboard and every gamepad, for solo play. */
  sample(device: Device): PadState {
    if (device === 'keyboard') return this.fromKeys();
    if (typeof device === 'number') {
      const g = this.gamepads().find((x) => x.index === device);
      return g ? this.fromPad(g) : emptyPad();
    }
    const p = this.fromKeys();
    for (const g of this.gamepads()) {
      const q = this.fromPad(g);
      if (q.x || q.y) { p.x = q.x; p.y = q.y; }
      for (const k of ['pass', 'shoot', 'tackle', 'sprint', 'switch', 'special'] as const) p[k] ||= q[k];
    }
    return p;
  }

  get pointer() { return this.mouse; }

  /** Edge-triggered gamepad buttons for menus. Call once per frame. */
  pollMenu(dt: number): { move: [number, number] | null; ok: boolean; back: boolean; pause: boolean } {
    const now: boolean[] = [];
    let x = 0, y = 0;
    for (const g of this.gamepads()) {
      g.buttons.forEach((b, i) => { now[i] = now[i] || b.pressed; });
      const [sx, sy] = deadzone(g.axes[0] ?? 0, g.axes[1] ?? 0, 0.5);
      if (now[12] || sy < -0.4) y = -1; if (now[13] || sy > 0.4) y = 1; if (now[14] || sx < -0.4) x = -1; if (now[15] || sx > 0.4) x = 1;
    }
    const edge = (i: number) => !!now[i] && !this.uiPrev[i];
    const out = { move: null as [number, number] | null, ok: edge(0), back: edge(1), pause: edge(9) };
    if (x || y) { this.uiRepeat -= dt; if (this.uiRepeat <= 0) { out.move = [x, y]; this.uiRepeat = 0.2; } } else this.uiRepeat = 0;
    if (now.some(Boolean)) this.touch('gamepad');
    this.uiPrev = now;
    return out;
  }

  prompt(a: Action, device?: Device): string {
    const pad = typeof device === 'number' || (device !== 'keyboard' && this.lastDevice === 'gamepad');
    return pad ? PAD_LABELS[a] : this.keys[a].length ? keyLabel(this.keys[a][0]!) : 'unbound';
  }
}

/** Assign a key to an action, removing it from wherever else it was used. */
export function rebind(keys: Bindings, action: Action, code: string): Bindings {
  const out = structuredClone(keys);
  for (const a of ACTIONS) out[a] = out[a].filter((c) => c !== code);
  out[action] = [code, ...out[action].slice(1)];
  return out;
}

const isTyping = (t: EventTarget | null) => t instanceof Element && !!t.closest('input, select, textarea, button');
