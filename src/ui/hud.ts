/** In-match overlay: scoreboard, athlete panels, charge meter, prompts, siege state and speech bubbles. */
import { crestSvg } from '../data/crests';
import { ROLE_NAMES } from '../data/teams';
import type { Subtitle } from '../game/commentary';
import type { Action, Device, Input } from '../input/input';
import { portrait } from '../render/atlas';
import { MARK_CSS, type GameView } from '../render/view';
import { SHOT, SIEGE } from '../sim/constants';
import type { Match } from '../sim/match';
import { formatClock } from '../sim/rules';
import type { SimEvent, Side } from '../sim/types';
import type { Tutorial } from '../modes/tutorial';
import { Bubble } from './bubble';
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
  /** Commentary booth: Pip on the left, Brann on the right, one bubble at a time. */
  private booth = h('div', { class: 'booth', role: 'status', 'aria-live': 'polite', hidden: true });
  private hosts: Record<'pip' | 'brann', HTMLElement>;
  private talk = new Bubble('host');
  private quipEl = new Bubble('quip');
  private quipWho = -1;
  private quipT = 0;
  private quipNext: { text: string; shout: boolean; wait: number } | null = null;
  private wards: [HTMLElement, HTMLElement] | null = null;
  private count = h('div', { class: 'countdown', hidden: true }, h('b'), h('span'));
  private strainEl = h('div', { class: 'strain', hidden: true }, h('i'));
  private flashEl = h('div', { class: 'flash', role: 'status' });
  private flashT = 0;
  private stonePtr = h('div', { class: 'pointer stone', hidden: true }, h('i'));
  private lesson = h('div', { class: 'lesson', hidden: true });
  private lessonKey = '';
  tutorial: Tutorial | null = null;

  constructor(private m: Match, private view: GameView, private input: Input, private devices: [Device | null, Device | null]) {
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
    const host = (id: 'pip' | 'brann', name: string, team: 'scrapheap' | 'stonewall') => {
      const im = h('img', { alt: '' });
      void portrait(team, 160).then((u) => { im.src = u; });
      return h('figure', { class: id }, im, h('figcaption', null, name));
    };
    this.hosts = { pip: host('pip', 'Pip', 'scrapheap'), brann: host('brann', 'Brann', 'stonewall') };
    this.booth.append(this.hosts.pip, this.talk.el, this.hosts.brann);
    this.el = h('div', { class: 'hud' },
      h('div', { class: 'scoreboard' }, a.el, h('div', { class: 'sb-mid' }, this.clock, this.period), b.el),
      this.flashEl, this.lesson, this.stonePtr);
    for (const s of [0, 1] as Side[]) if (m.cfg.humans[s]) this.addPanel(s);
    if (m.siege) {
      // Each side's own wards sit under its name: the ones it has to protect.
      const mk = (s: Side) => h('div', { class: `wards s${s}`, role: 'img', 'aria-label': `${m.cfg.teams[s].name} wards` }, [0, 1, 2].map(() => h('i')));
      this.wards = [mk(0), mk(1)];
      a.el.append(this.wards[0]); b.el.append(this.wards[1]);
    }
    this.el.append(this.count, this.strainEl, this.quipEl.el, this.booth);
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
    this.booth.hidden = !s;
    if (!s) return;
    this.booth.dataset.who = s.speaker;
    for (const k of ['pip', 'brann'] as const) this.hosts[k].hidden = k !== s.speaker;
    this.talk.show(s.text, s.shout, (w, hh) => (s.speaker === 'pip' ? [-34, hh * 0.72] : [w + 34, hh * 0.72]));
  }

  /** A word from somebody on the pitch. */
  quip(who: number, text: string, shout: boolean) {
    // Let the impact lettering clear first.
    this.quipEl.hide(); this.quipWho = who; this.quipT = 0; this.quipNext = { text, shout, wait: 0.5 };
  }

  onEvent(e: SimEvent) {
    const n = (id: number) => this.m.athletes[id]?.def.name ?? '';
    if (e.type === 'goal') {
      const own = this.m.siege ? (e.own ? 'breached their own gate' : 'Breach') : e.own ? 'own goal' : `${e.points} points`;
      this.flash(e.who >= 0 ? n(e.who) : this.m.cfg.teams[e.side].name, own + (e.assist >= 0 ? `, assist ${n(e.assist)}` : ''), 3, true); // below, clear of the big GOAL burst
    } else if (e.type === 'clock') this.flash(`${e.left} seconds left`, '', 1.8);
    else if (e.type === 'whistle' && e.kind === 'overtime') this.flash('Overtime', this.m.siege ? 'Next breach wins' : 'Next goal wins', 3);
    else if (e.type === 'momentum' && this.m.cfg.humans[e.side]) this.flash(`${this.m.cfg.teams[e.side].special.name} ready`, `Press ${this.input.prompt('special', this.devices[e.side] ?? 'auto')}`, 2.2);
    else if (e.type === 'gatesjam') this.flash('Both gates are jammed open', 'Throw!', 2.6);
    else if (e.type === 'gateclose') this.flash('Gate closed', e.repaired >= 0 ? 'One ward repaired' : '', 1.8);
    else if (e.type === 'repel' && this.m.cfg.humans[this.m.athletes[e.who]!.side]) this.flash('The wards push the stone back', 'Throw it, or pass to someone inside', 2);
    else if (e.type === 'restless' && !this.m.siege && this.m.cfg.humans[this.m.athletes[e.who]!.side]) this.flash('The stone is getting restless', 'Pass or shoot', 2.4);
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
    if (m.siege) this.updateSiege(w, H);
    const b = this.view.projectPoint(m.ball.pos.x, m.ball.pos.y, m.ball.pos.z, w, H);
    this.point(this.stonePtr, b, w, H);
    this.updateQuip(w, H, dt);
    this.updateLesson();
  }

  private lastCount = '';
  private updateSiege(w: number, H: number) {
    const m = this.m;
    for (const s of [0, 1] as Side[]) {
      const f = m.forts[s], el = this.wards![s];
      f.seals.forEach((q, i) => { const c = el.children[i] as HTMLElement; toggle(c, 'broken', !q.alive); toggle(c, 'shell', q.shieldUntil > m.now); });
      toggle(el, 'open', f.open);
    }
    // One big countdown for whichever gate is up; the more urgent one if both are.
    const open = m.forts.filter((f) => f.open && !f.jammed).sort((p, q) => p.left - q.left)[0];
    this.count.hidden = !open || m.phase !== 'play';
    if (open && m.phase === 'play') {
      const n = String(Math.ceil(open.left)), key = `${open.side}${n}`;
      if (key !== this.lastCount) {
        this.lastCount = key;
        const human = m.humans[0] !== m.humans[1], mine = m.humans[open.side];
        setText(this.count.children[0] as HTMLElement, n);
        setText(this.count.children[1] as HTMLElement, human ? (mine ? 'Defend your gate' : 'Storm the gate') : `${m.cfg.teams[open.side].name.split(' ')[0]} gate open`);
        toggle(this.count, 'late', open.left <= SIEGE.warn);
        toggle(this.count, 'danger', human && !!mine);
        this.count.classList.toggle('left', open.end > 0); this.count.classList.toggle('right', open.end < 0);
        this.count.classList.remove('tick'); void this.count.offsetWidth; this.count.classList.add('tick');
      }
    }
    // Fuse over the carrier.
    const k = m.strain, show = m.ball.holder >= 0 && m.phase === 'play' && (k > 0.42 || m.fuse > 0);
    this.strainEl.hidden = !show;
    if (show) {
      const at = this.view.project(m.ball.holder, w, H, 1.12);
      this.strainEl.style.transform = `translate(${at.x}px, ${at.y}px)`;
      setVar(this.strainEl, '--v', (1 - k).toFixed(2));
      toggle(this.strainEl, 'hot', k > 0.74 || m.fuse > 0);
    }
  }

  private updateQuip(w: number, H: number, dt: number) {
    const q = this.quipNext;
    if (q && (q.wait -= dt) <= 0) {
      this.quipNext = null; this.quipT = 1.9;
      this.quipEl.show(q.text, q.shout, (bw, bh) => [bw * 0.42, bh + (q.shout ? 30 : 24)]);
    }
    if (this.quipT <= 0) return;
    this.quipT -= dt;
    const at = this.view.project(this.quipWho, w, H, 1.18);
    if (this.quipT <= 0 || !at.visible) { this.quipT = 0; this.quipEl.hide(); return; }
    this.quipEl.el.style.transform = `translate(${Math.max(90, Math.min(w - 90, at.x))}px, ${Math.max(H * 0.2, at.y)}px)`;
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
    const list: [Action, string][] = has ? [['pass', 'Pass, hold to lob'], ['shoot', m.siege ? 'Hold to throw' : 'Hold to shoot'], ['tackle', 'Dodge']]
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
    for (const part of (this.input.lastDevice === 'touch' && s.touch ? s.touch : s.text).split(/(\{\w+\})/)) {
      const a = /^\{(\w+)\}$/.exec(part)?.[1] as Action | undefined;
      if (!a) body.append(part);
      else if (this.input.lastDevice !== 'keyboard' && (a === 'left' || a === 'down' || a === 'right')) continue; // one stick, one prompt
      else body.append(h('kbd', null, this.input.prompt(a, 'auto')));
    }
    this.lesson.replaceChildren(h('small', null, `Lesson ${t.index + 1} of ${t.count}`), h('h3', null, s.title), body,
      h('div', { class: 'track' }, h('i', { style: `--v:${pct}` })));
  }
}
