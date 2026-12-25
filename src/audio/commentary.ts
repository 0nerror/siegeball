/** Priority queue for banter: cooldowns, no repeats, never talks over something more important. */
import { LINES, type Cue, type Speaker } from '../data/commentary';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';

export interface Subtitle { speaker: Speaker; text: string }

/** Higher interrupts lower. The number after it is the chance a routine moment earns a line. */
const PRIORITY: Record<Cue, [number, number]> = {
  buzzer: [9, 1], win: [10, 1], overtime: [9, 1], halftime: [8, 1], rocketgoal: [8, 1], owngoal: [8, 1], goal3: [7, 1], goal: [6, 1],
  comeback: [7, 1], blowout: [6, 0.8], knockout: [5, 0.75], tired: [7, 1], closing: [6, 1], stampedefail: [5, 1], bounceoff: [4, 0.7],
  save: [5, 0.8], post: [5, 0.85], special: [4, 0.8], hazard: [4, 0.7], intro: [3, 1], block: [3, 0.5], stall: [3, 1], intercept: [2, 0.4],
  wide: [3, 0.7], bighit: [2, 0.4], revive: [1, 0.3], whiff: [1, 0.18], kickoff: [1, 0.35],
};
const CUE_REST = 9, GAP = 1.6;

export class Commentary {
  private queue: Subtitle[] = [];
  private current: Subtitle | null = null;
  private until = 0;
  private quietUntil = 0;
  private level = 0;
  private t = 0;
  private lastCue = new Map<Cue, number>();
  /** Recently used exchanges, so nothing loops. */
  private recent: string[] = [];
  onSpeak: ((s: Subtitle | null) => void) | null = null;
  /** Optional recorded clip lookup; returns its length in seconds when one plays. */
  playClip: ((cue: Cue, index: number, beat: number) => number | null) | null = null;
  private pending: { cue: Cue; index: number; beat: number } | null = null;

  constructor(public enabled = true, private random: () => number = Math.random) {}

  say(cue: Cue, vars: { a?: string; b?: string; t?: string } = {}): boolean {
    if (!this.enabled) return false;
    const [pri, chance] = PRIORITY[cue];
    const busy = this.current !== null || this.queue.length > 0;
    if (busy ? pri <= this.level : this.t < this.quietUntil && pri < 6) return false;
    if (this.t - (this.lastCue.get(cue) ?? -99) < CUE_REST && pri < 6) return false;
    if (this.random() > chance) return false;
    const pool = LINES[cue].map((x, i) => ({ x, i, key: `${cue}:${i}` }));
    const usable = pool.filter((p) => !this.recent.includes(p.key) && p.x.every(([, s]) => (!s.includes('{a}') || vars.a) && (!s.includes('{b}') || vars.b)));
    // Every line of this cue used recently: big moments still get the least recent one, small ones stay quiet.
    if (!usable.length && pri < 6) return false;
    const pick = usable.length ? usable[Math.floor(this.random() * usable.length)]! : pool.sort((p, q) => this.recent.indexOf(p.key) - this.recent.indexOf(q.key))[0]!;
    this.recent = this.recent.filter((k) => k !== pick.key);
    this.recent.push(pick.key);
    if (this.recent.length > 26) this.recent.shift();
    this.lastCue.set(cue, this.t);
    this.level = pri;
    this.queue = pick.x.map(([speaker, s]) => ({ speaker, text: s.replace(/\{(\w)\}/g, (_, k: 'a' | 'b' | 't') => vars[k] ?? 'someone') }));
    this.current = null;
    this.pending = { cue, index: pick.i, beat: 0 };
    this.next();
    return true;
  }

  private next() {
    const n = this.queue.shift() ?? null;
    this.current = n;
    if (n) {
      const clip = this.pending ? this.playClip?.(this.pending.cue, this.pending.index, this.pending.beat++) ?? null : null;
      this.until = this.t + (clip ?? Math.min(3.4, 1.15 + n.text.length * 0.036));
    } else { this.level = 0; this.quietUntil = this.t + GAP; }
    this.onSpeak?.(n);
  }

  update(dt: number) {
    this.t += dt;
    if (this.current && this.t >= this.until) this.next();
  }
  clear() { this.queue = []; this.current = null; this.level = 0; this.onSpeak?.(null); }

  /** Map simulation events to cues. */
  react(e: SimEvent, m: Match) {
    const n = (id: number) => (id >= 0 ? firstName(m.athletes[id]!.def.name) : undefined);
    const team = (s: 0 | 1) => m.cfg.teams[s].name;
    if (m.cfg.practice && e.type !== 'goal' && e.type !== 'knockout' && e.type !== 'save') return;
    switch (e.type) {
      case 'kickoff': this.say(m.now < 5 ? 'intro' : 'kickoff'); break;
      case 'goal': {
        const v = { a: n(e.who), t: team(e.side) };
        const lead = m.score[e.side] - m.score[e.side ? 0 : 1];
        if (e.own) this.say('owngoal', v);
        else if (e.buzzer) this.say('buzzer', v);
        else if (e.rocket) this.say('rocketgoal', v);
        else if (lead === 0 && m.score[e.side] >= 4) this.say('comeback', v);
        else if (lead >= 12 && this.random() < 0.5) this.say('blowout', v);
        else this.say(e.points === 3 ? 'goal3' : 'goal', v);
        break;
      }
      case 'save': this.say('save', { a: n(e.who) }); break;
      case 'post': this.say('post'); break;
      case 'miss': if (e.wide) this.say('wide', { a: n(e.who) }); break;
      case 'block': this.say('block', { a: n(e.who) }); break;
      case 'intercept': this.say('intercept', { a: n(e.who) }); break;
      case 'hit': if (e.big || e.dislodged) this.say('bighit', { a: n(e.who), b: n(e.target) }); break;
      case 'knockout': this.say('knockout', { a: n(e.who), b: n(e.target) }); break;
      case 'whiff': this.say('whiff', { a: n(e.who) }); break;
      case 'revive': this.say('revive', { a: n(e.who) }); break;
      case 'bounceoff': this.say('bounceoff', { a: n(e.who) }); break;
      case 'special': if (e.stage === 'start') this.say('special', { a: n(e.who) }); else if (e.stage === 'fail') this.say('stampedefail', { a: n(e.who) }); break;
      case 'hazardhit': this.say('hazard', { a: n(e.who) }); break;
      case 'stall': this.say('stall'); break;
      case 'tired': this.say('tired'); break;
      case 'clock': if (e.left === 10) this.say('closing'); break;
      case 'whistle': if (e.kind === 'half') this.say('halftime'); else if (e.kind === 'overtime') this.say('overtime'); break;
      case 'final': this.say('win', { t: team(e.winner) }); break;
    }
  }
}

const TITLES = /^(Lord|Lady|Dame|Countess|Big) /;
export function firstName(full: string): string { return TITLES.test(full) ? full.split(' ').slice(0, 2).join(' ') : full.split(' ')[0]!; }
