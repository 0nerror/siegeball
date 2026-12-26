/**
 * See-through thumb controls for phones and tablets. The left side of the screen is one big stick that appears
 * wherever the thumb lands; the right side has at most four buttons, which change name with the situation.
 */
import type { Input, PadAction } from '../input/input';
import { thumbStick } from '../input/input';
import type { Match } from '../sim/match';
import type { Side } from '../sim/types';
import { h, setText, toggle } from './dom';

export interface TouchButton { action: PadAction; label: string }
type Slot = 'main' | 'pass' | 'tackle' | 'special';

/** What each button does right now. Throwing and switching are never both useful, so they share one. */
export function touchButtons(m: Match, side: Side): Record<Slot, TouchButton | null> {
  const a = m.athletes[m.controlled[side]], has = !!a && m.hasBall(a);
  // A pass on its way to you: no button may swap you off the catch.
  const due = !!a && m.ball.mode === 'pass' && m.ball.receiver === a.id;
  return {
    main: has || due || a?.state === 'charge' ? { action: 'shoot', label: m.siege ? 'Throw' : 'Shoot' } : { action: 'switch', label: 'Switch' },
    pass: { action: 'pass', label: has || due ? 'Pass' : 'Leap' },
    tackle: { action: 'tackle', label: has ? 'Dodge' : 'Tackle' },
    special: a && m.canSpecial(a) ? { action: 'special', label: 'Special' } : null,
  };
}

const icon = (body: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICONS: Record<string, string> = {
  Throw: icon('<circle cx="7.5" cy="16.5" r="4"/><path d="M12 12 20 4M13.5 4H20v6.5"/>'),
  Switch: icon('<path d="M4 9h14l-4-4M20 15H6l4 4"/>'),
  Pass: icon('<circle cx="5" cy="12" r="2.5"/><path d="M11 12h9M16 7.5 20.5 12 16 16.5"/>'),
  Leap: icon('<path d="M12 16V4M6.5 9.5 12 4l5.5 5.500M5 20h14"/>'),
  Tackle: icon('<path d="M12 2.500l2 5.5 5.5-2.500L17 11l4.5 2.5-5.5 1 .5 6-4.5-4-4.5 4 .5-6-5.5-1L7 11 4.5 5.5 10 8z"/>'),
  Dodge: icon('<path d="M5 20c0-6 13-5 13-11 0-3-2.5-4.5-5-4.500M16.5 1.5 13 4.500l3.5 3.5"/>'),
  Special: icon('<path d="M13.5 2 5 13.500h6L10 22l9-12h-6.500z"/>'),
};
ICONS.Shoot = ICONS.Throw!;

export class TouchPad {
  readonly el: HTMLElement;
  private zone = h('div', { class: 'tp-zone' });
  private knob = h('i');
  private stick = h('div', { class: 'tp-stick' }, h('span', null, 'Sprint'), this.knob);
  private buttons = {} as Record<Slot, { el: HTMLElement; icon: HTMLElement; label: HTMLElement; now: TouchButton | null }>;
  /** Every finger on a button keeps the action it pressed, even if the button has been renamed since. */
  private fingers = new Map<number, { slot: Slot; action: PadAction }>();
  private thumb: { id: number; x: number; y: number } | null = null;
  private sprint = false;
  private on = false;

  constructor(private m: Match, private input: Input, private side: Side, private act: { pause: () => void; skip: () => void }) {
    for (const s of ['main', 'pass', 'tackle', 'special'] as Slot[]) {
      const ic = h('em'), label = h('b');
      this.buttons[s] = { el: h('div', { class: `tp-btn ${s}`, 'data-slot': s, role: 'button', hidden: true }, ic, label), icon: ic, label, now: null };
    }
    const pause = h('div', { class: 'tp-pause', role: 'button', 'aria-label': 'Pause' }, h('i'), h('i'));
    this.zone.append(this.stick);
    this.el = h('div', { class: 'touchpad', hidden: true }, this.zone, Object.values(this.buttons).map((b) => b.el), pause);
    this.el.addEventListener('pointerdown', (e) => this.down(e, pause));
    this.el.addEventListener('pointermove', (e) => { if (this.thumb?.id === e.pointerId) this.steer(e.clientX, e.clientY); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.el.addEventListener(ev, (e) => this.up(e.pointerId));
    // Stops scrolling, double-tap zoom, the text magnifier and the pretend mouse clicks that follow a tap.
    for (const ev of ['touchstart', 'touchmove', 'touchend']) this.el.addEventListener(ev, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }

  private down(e: PointerEvent, pause: HTMLElement) {
    const t = e.target as Element;
    e.preventDefault();
    if (pause.contains(t)) { this.act.pause(); return; }
    const slot = t.closest<HTMLElement>('.tp-btn')?.dataset.slot as Slot | undefined, now = slot && this.buttons[slot].now;
    if (slot && now) {
      this.el.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { slot, action: now.action });
      this.input.press(now.action);
      this.buttons[slot].el.classList.add('held');
      if (now.action === 'pass') this.act.skip();
    } else if (!this.thumb && this.zone.contains(t)) {
      this.el.setPointerCapture(e.pointerId);
      this.thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.stick.classList.add('held');
      this.steer(e.clientX, e.clientY);
    }
  }

  private up(id: number) {
    const f = this.fingers.get(id);
    if (f) {
      this.fingers.delete(id);
      const left = [...this.fingers.values()];
      if (!left.some((o) => o.action === f.action)) this.input.release(f.action);
      if (!left.some((o) => o.slot === f.slot)) this.buttons[f.slot].el.classList.remove('held');
    }
    if (this.thumb?.id === id) this.letGo();
  }

  private letGo() {
    this.thumb = null; this.sprint = false;
    this.input.steer(0, 0, false);
    this.stick.classList.remove('held', 'sprint');
    this.stick.style.translate = ''; this.knob.style.translate = '';
  }

  private steer(x: number, y: number) {
    const t = this.thumb!, r = this.stick.offsetWidth / 2, s = thumbStick(x - t.x, y - t.y, r, this.sprint);
    // The stick trails a thumb that wanders off, so turning back never needs a long way home.
    t.x += s.dragX; t.y += s.dragY;
    this.sprint = s.sprint;
    this.input.steer(s.x, s.y, s.sprint);
    toggle(this.stick, 'sprint', s.sprint);
    const box = this.zone.getBoundingClientRect();
    this.stick.style.translate = `${t.x - box.left - this.stick.offsetLeft - r}px ${t.y - box.top - this.stick.offsetTop - r}px`;
    this.knob.style.translate = `${s.knobX}px ${s.knobY}px`;
  }

  /** Call every frame. Hiding lets go of everything, so no button can stay stuck behind a menu. */
  update(on: boolean) {
    if (on !== this.on) {
      this.on = on; this.el.hidden = !on;
      if (!on) { for (const id of [...this.fingers.keys()]) this.up(id); this.letGo(); }
    }
    if (!on) return;
    toggle(this.el, 'rest', this.m.phase === 'halftime');
    const want = touchButtons(this.m, this.side);
    for (const s of Object.keys(want) as Slot[]) {
      const b = this.buttons[s], n = want[s];
      if (b.now?.label === n?.label) continue;
      b.now = n;
      b.el.hidden = !n;
      if (n) { setText(b.label, n.label); b.icon.innerHTML = ICONS[n.label] ?? ''; }
    }
  }
}
