/** Keyboard, mouse-aim and gamepad input mapped to abstract actions. Fully rebindable. */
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

export const DEFAULT_KEYS: Bindings = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  pass: ['Space'], shoot: ['KeyJ'], tackle: ['KeyK'], sprint: ['ShiftLeft', 'ShiftRight'], switch: ['KeyQ'], special: ['KeyE'], pause: ['Escape'],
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
  /** When set, the next key press is captured instead of played (rebinding). */
  capture: ((code: string) => void) | null = null;
  enabled = true;
  /** With mouse aim on, left button shoots and right button passes. */
  mouseButtons = false;
  private buttons = new Set<number>();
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
    target.addEventListener('mousedown', (e) => { if (!isTyping(e.target)) { this.buttons.add(e.button); this.touch('keyboard'); } });
    target.addEventListener('mouseup', (e) => this.buttons.delete(e.button));
    target.addEventListener('contextmenu', (e) => { if (this.mouseButtons && this.enabled) e.preventDefault(); });
    target.addEventListener('gamepadconnected', (e) => this.onGamepadFound?.(e.gamepad.index));
    target.addEventListener('gamepaddisconnected', (e) => this.onGamepadLost?.(e.gamepad.index));
  }

  private touch(d: 'keyboard' | 'gamepad') {
    if (this.lastDevice === d) return;
    this.lastDevice = d;
    this.onDeviceChange?.();
  }
  private isBound(code: string) { return ACTIONS.some((a) => this.keys[a].includes(code)); }
  reset() { this.down.clear(); this.tapped.clear(); this.buttons.clear(); for (const g of this.gamepads()) this.muted.add(g.index); }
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
    if (this.mouseButtons) { p.shoot ||= this.buttons.has(0); p.pass ||= this.buttons.has(2); }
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

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON');
