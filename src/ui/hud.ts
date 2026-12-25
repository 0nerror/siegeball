/** In-match overlay: scoreboard, athlete panels, charge meter, prompts, subtitles. */
import { crestSvg } from '../data/crests';
import { ROLE_NAMES } from '../data/teams';
import type { Subtitle } from '../audio/commentary';
import type { Action, Device, Input } from '../input/input';
import { portrait } from '../render/atlas';
import { MARK_CSS, type GameView } from '../render/view';
import type { Settings } from '../save/store';
import { SHOT } from '../sim/constants';
import type { Match } from '../sim/match';
import { formatClock } from '../sim/rules';
import type { SimEvent, Side } from '../sim/types';
import type { Tutorial } from '../modes/tutorial';
import { h, setText, setVar, toggle } from './dom';

interface Panel {
  side: Side; el: HTMLElement; name: HTMLElement; role: HTMLElement; stamina: HTMLElement; grit: HTMLElement; prompts: HTMLElement;
  meter: HTMLElement; pointer: HTMLElement; promptKey: string;
}

const sideShape = (s: Side) => `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">${s === 0
  ? '<circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="4"/>'
  : '<path d="M10 1 L19 10 L10 19 L1 10 Z" fill="currentColor"/>'}</svg>`;

export class Hud {
  readonly el: HTMLElement;
  private score: [HTMLElement, HTMLElement];
  private mom: [HTMLElement, HTMLElement];
  private clock = h('div', { class: 'sb-clock' });
  private period = h('div', { class: 'sb-period' });
  private panels: Panel[] = [];
  private sub = h('div', { class: 'subtitle', role: 'status', 'aria-live': 'polite', hidden: true });
  private subFace = h('img', { alt: '' });
  private subName = h('b');
  private subText = h('span');
  private flashEl = h('div', { class: 'flash', role: 'status' });
  private flashT = 0;
  private stonePtr = h('div', { class: 'pointer stone', hidden: true }, h('i'));
  private lesson = h('div', { class: 'lesson', hidden: true });
  private lessonKey = '';
  private faces: Partial<Record<'pip' | 'brann', string>> = {};
  tutorial: Tutorial | null = null;

  constructor(private m: Match, private view: GameView, private input: Input, private devices: [Device | null, Device | null], private settings: Settings) {
    const [H, A] = m.cfg.teams;
    const team = (s: Side) => {
      const t = [H, A][s]!;
      const score = h('div', { class: 'sb-score' }, '0');
      const bar = h('div', { class: 'mom', title: `${t.special.name}: momentum` }, h('i'), h('span', null, t.special.name));
      return { score, bar, el: h('div', { class: `sb-team s${s}`, style: `--team:${t.colors.primary};--accent:${t.colors.accent};--mark:${MARK_CSS[s]}` },
        h('div', { class: 'sb-plate' },
          h('span', { html: crestSvg(t.id, 44), class: 'sb-crest' }),
          h('span', { class: 'sb-name' }, h('em', { html: sideShape(s) }), t.name.split(' ')[0]!),
          score), bar) };
    };
    const a = team(0), b = team(1);
    this.score = [a.score, b.score]; this.mom = [a.bar, b.bar];
    this.sub.append(this.subFace, h('p', null, this.subName, this.subText));
    this.el = h('div', { class: 'hud' },
      h('div', { class: 'scoreboard' }, a.el, h('div', { class: 'sb-mid' }, this.clock, this.period), b.el),
      this.flashEl, this.lesson, this.stonePtr);
    for (const s of [0, 1] as Side[]) if (m.cfg.humans[s]) this.addPanel(s);
    this.el.append(this.sub);
    void portrait('scrapheap', 128).then((u) => { this.faces.pip = u; });
    void portrait('stonewall', 128).then((u) => { this.faces.brann = u; });
  }

  private addPanel(side: Side) {
    const t = this.m.cfg.teams[side];
    const bar = (label: string, cls: string) => { const i = h('i'); return { i, el: h('div', { class: `stat ${cls}` }, h('span', null, label), h('div', { class: 'track' }, i)) }; };
    const face = h('img', { alt: '', class: 'face' });
    void portrait(t.id, 160).then((u) => { face.src = u; });
    const st = bar('Stamina', 'stamina'), gr = bar('Grit', 'grit');
    const p: Panel = {
      side, name: h('div', { class: 'ath-name' }), role: h('div', { class: 'ath-role' }), stamina: st.i, grit: gr.i, prompts: h('div', { class: 'prompts' }),
      meter: h('div', { class: 'charge', hidden: true, style: `--a:${SHOT.sweetMin * 100}%;--b:${SHOT.sweetMax * 100}%` }, h('b'), h('i')),
      pointer: h('div', { class: `pointer p${side}`, hidden: true }, h('i')), promptKey: '', el: null as never,
    };
    p.el = h('div', { class: `athlete s${side}`, style: `--team:${t.colors.primary};--accent:${t.colors.accent}` },
      h('div', { class: 'ath-card' }, face, h('div', { class: 'ath-body' }, p.name, p.role, st.el, gr.el)), p.prompts);
    this.panels.push(p);
    this.el.append(p.el, p.meter, p.pointer);
  }

  /** Short announcement under the scoreboard. */
  flash(title: string, detail = '', seconds = 2.4, low = false) {
    toggle(this.flashEl, 'low', low);
    this.flashEl.replaceChildren(h('b', null, title), detail ? h('span', null, detail) : '');
    this.flashEl.classList.remove('on'); void this.flashEl.offsetWidth; this.flashEl.classList.add('on');
    this.flashT = seconds;
  }

  say(s: Subtitle | null) {
    this.sub.hidden = !s || !this.settings.subtitles;
    if (!s) return;
    this.sub.dataset.who = s.speaker;
    this.subName.textContent = s.speaker === 'pip' ? 'Pip Sprocket' : 'Brann Copperbeard';
    this.subText.textContent = s.text;
    const f = this.faces[s.speaker];
    if (f) this.subFace.src = f;
  }

  onEvent(e: SimEvent) {
    const n = (id: number) => this.m.athletes[id]?.def.name ?? '';
    if (e.type === 'goal') {
      const own = e.own ? 'own goal' : `${e.points} points`;
      this.flash(e.who >= 0 ? n(e.who) : this.m.cfg.teams[e.side].name, own + (e.assist >= 0 ? `, assist ${n(e.assist)}` : ''), 3, true); // below, clear of the big GOAL burst
    } else if (e.type === 'clock') this.flash(`${e.left} seconds left`, '', 1.8);
    else if (e.type === 'whistle' && e.kind === 'overtime') this.flash('Overtime', 'Next goal wins', 3);
    else if (e.type === 'momentum' && this.m.cfg.humans[e.side]) this.flash(`${this.m.cfg.teams[e.side].special.name} ready`, `Press ${this.input.prompt('special', this.devices[e.side] ?? 'auto')}`, 2.2);
    else if (e.type === 'restless' && this.m.cfg.humans[this.m.athletes[e.who]!.side]) this.flash('The stone is getting restless', 'Pass or shoot', 2.4);
    else if (e.type === 'tired') this.flash('The keepers are exhausted', 'Shoot!', 2.6);
  }

  update(dt: number) {
    const m = this.m;
    if (this.flashT > 0 && (this.flashT -= dt) <= 0) this.flashEl.classList.remove('on');
    for (const s of [0, 1] as Side[]) {
      setText(this.score[s], String(m.score[s]));
      setVar(this.mom[s], '--v', (m.momentum[s] / 100).toFixed(2));
      toggle(this.mom[s], 'full', m.momentum[s] >= 100);
    }
    if (m.cfg.practice) { setText(this.clock, 'Practice'); toggle(this.clock, 'word', true); setText(this.period, 'No clock, no pressure'); }
    else {
      setText(this.clock, m.period === 3 ? formatClock(m.overtimeT) : formatClock(m.clock));
      setText(this.period, m.period === 3 ? 'Sudden death' : m.period === 2 ? '2nd half' : '1st half');
      toggle(this.clock, 'low', m.period < 3 && m.clock <= 10 && m.clock > 0);
    }
    const w = this.el.clientWidth, H = this.el.clientHeight;
    for (const p of this.panels) this.updatePanel(p, w, H);
    const b = this.view.projectPoint(m.ball.pos.x, m.ball.pos.y, m.ball.pos.z, w, H);
    this.point(this.stonePtr, b, w, H);
    this.updateLesson();
  }

  private updatePanel(p: Panel, w: number, H: number) {
    const m = this.m, a = m.athletes[m.controlled[p.side]];
    if (!a) return;
    setText(p.name, a.def.name);
    setText(p.role, `${ROLE_NAMES[a.role]}, no. ${a.def.number}`);
    setVar(p.stamina, '--v', a.stamina.toFixed(2));
    toggle(p.stamina.parentElement!, 'spent', a.exhausted);
    setVar(p.grit, '--v', Math.max(0, a.grit / a.maxGrit).toFixed(2));
    const at = this.view.project(a.id, w, H, 0.55);
    this.point(p.pointer, at, w, H);
    const charging = a.state === 'charge';
    p.meter.hidden = !charging;
    if (charging) {
      p.meter.style.transform = `translate(${Math.min(w - 40, at.x + H * 0.055)}px, ${at.y}px) translateY(-50%)`;
      setVar(p.meter, '--v', Math.min(1, a.charge).toFixed(3));
      toggle(p.meter, 'sweet', a.charge >= SHOT.sweetMin && a.charge <= SHOT.sweetMax);
    }
    const has = m.hasBall(a), ours = m.inPossession === p.side;
    const list: [Action, string][] = has ? [['pass', 'Pass, hold to lob'], ['shoot', 'Hold to shoot'], ['tackle', 'Dodge']]
      : ours ? [['tackle', 'Tackle'], ['sprint', 'Sprint'], ['switch', 'Take the carrier']]
        : [['tackle', 'Tackle'], ['switch', 'Switch'], ['pass', 'Leap']];
    if (m.canSpecial(a)) list.push(['special', m.cfg.teams[p.side].special.name]);
    const dev = this.devices[p.side] ?? 'auto';
    const key = list.map(([x, l]) => this.input.prompt(x, dev) + l).join('|');
    if (key !== p.promptKey) {
      p.promptKey = key;
      p.prompts.replaceChildren(...list.map(([x, l]) => h('span', { class: x === 'special' ? 'hot' : '' }, h('kbd', null, this.input.prompt(x, dev)), l)));
    }
  }

  /** Edge-of-screen arrow for something out of view. */
  private point(el: HTMLElement, at: { x: number; y: number; visible: boolean }, w: number, H: number) {
    if (el.hidden !== at.visible) el.hidden = at.visible;
    if (at.visible) return;
    const pad = 46, x = Math.max(pad, Math.min(w - pad, at.x)), y = Math.max(pad * 2.4, Math.min(H - pad, at.y));
    el.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(at.y - y, at.x - x)}rad)`;
  }

  private updateLesson() {
    const t = this.tutorial;
    if (!t) return;
    const s = t.step;
    const pct = s ? Math.min(1, t.progress / s.goal) : 1;
    const key = `${t.index}|${this.input.lastDevice}|${pct.toFixed(1)}`;
    if (key === this.lessonKey) return;
    this.lessonKey = key;
    this.lesson.hidden = false;
    if (!s) { this.lesson.replaceChildren(h('h3', null, 'Fully trained'), h('p', null, 'You know everything we know. Keep playing, or pause to leave.')); return; }
    const body = h('p');
    for (const part of s.text.split(/(\{\w+\})/)) {
      const a = /^\{(\w+)\}$/.exec(part)?.[1] as Action | undefined;
      if (!a) body.append(part);
      else if (this.input.lastDevice === 'gamepad' && (a === 'left' || a === 'down' || a === 'right')) continue; // one stick, one prompt
      else body.append(h('kbd', null, this.input.prompt(a, 'auto')));
    }
    this.lesson.replaceChildren(h('small', null, `Lesson ${t.index + 1} of ${t.count}`), h('h3', null, s.title), body,
      h('div', { class: 'track' }, h('i', { style: `--v:${pct}` })));
  }
}
