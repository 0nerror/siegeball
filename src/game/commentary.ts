/** Priority queue for banter: cooldowns, no repeats, never talks over something more important. */
import { LINES, QUIPS, type Cue, type Quip, type Speaker } from '../data/commentary';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';

export interface Subtitle { speaker: Speaker; text: string; /** Yelled, so it gets a jagged bubble. */ shout: boolean }
/** A word in capitals means somebody is shouting. */
export const isShout = (t: string) => /[A-Z]{3,}/.test(t.replace(/\{\w\}/g, '')) && t.includes('!');

/** Higher interrupts lower. The number after it is the chance a routine moment earns a line. */
const PRIORITY: Record<Cue, [number, number]> = {
  buzzer: [9, 1], win: [10, 1], overtime: [9, 1], halftime: [8, 1], rocketgoal: [8, 1], owngoal: [8, 1], goal3: [7, 1], goal: [6, 1],
  comeback: [7, 1], blowout: [6, 0.8], knockout: [5, 0.75], tired: [7, 1], closing: [6, 1], stampedefail: [5, 1], bounceoff: [4, 0.7],
  save: [5, 0.8], post: [5, 0.85], special: [4, 0.8], hazard: [4, 0.7], intro: [3, 1], block: [3, 0.5], stall: [3, 1], intercept: [2, 0.4],
  wide: [3, 0.7],
  breach: [8, 1], counter: [8, 1], ownseal: [7, 1], gatesjam: [9, 1], gateopen: [7, 1], bankseal: [6, 1], sealagain: [5, 0.8], seal: [5, 0.9], gatewarn: [5, 0.55], gateclose: [6, 0.9],
  jam: [5, 1], mend: [5, 0.9], shielded: [5, 0.9], overload: [4, 0.8], reject: [4, 0.8], repel: [2, 0.35],
  bighit: [2, 0.4], revive: [1, 0.3], whiff: [1, 0.18], kickoff: [1, 0.35],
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
  /** When each exchange was last used, across matches, so the oldest comes round first. */
  private used = new Map<string, number>();
  private uses = 0;
  /** `uses` when this match began: anything later has already been heard today. */
  private matchStart = 0;
  onSpeak: ((s: Subtitle | null) => void) | null = null;
  /** An athlete has something to say. */
  onQuip: ((who: number, text: string, shout: boolean) => void) | null = null;

  constructor(public enabled = true, private random: () => number = Math.random) {}

  say(cue: Cue, vars: { a?: string; b?: string; t?: string } = {}): boolean {
    if (!this.enabled) return false;
    const [pri, chance] = PRIORITY[cue];
    const busy = this.current !== null || this.queue.length > 0;
    if (busy ? pri <= this.level : this.t < this.quietUntil && pri < 6) return false;
    if (this.t - (this.lastCue.get(cue) ?? -99) < CUE_REST && pri < 6) return false;
    if (this.random() > chance) return false;
    const pool = LINES[cue].map((x, i) => ({ x, i, key: `${cue}:${i}` }));
    const age = (k: string) => this.used.get(k) ?? -1;
    const fits = pool.filter((p) => p.x.every(([, s]) => (!s.includes('{a}') || vars.a) && (!s.includes('{b}') || vars.b))).sort((p, q) => age(p.key) - age(q.key));
    const fresh = fits.filter((p) => age(p.key) < this.matchStart);
    // Every line for this moment already heard in this match: big moments reuse the oldest, small ones stay quiet.
    if (!fits.length || (!fresh.length && pri < 7)) return false;
    // Choose among the longest-rested half, so new matches open with lines the last one did not use.
    const pick = fresh.length ? fresh[Math.floor(this.random() * Math.ceil(fresh.length / 2))]! : fits[0]!;
    this.used.set(pick.key, this.uses++);
    this.lastCue.set(cue, this.t);
    this.level = pri;
    this.queue = pick.x.map(([speaker, s]) => ({ speaker, shout: isShout(s), text: s.replace(/\{(\w)\}/g, (_, k: 'a' | 'b' | 't') => vars[k] ?? 'someone') }));
    this.current = null;
    this.next();
    return true;
  }

  private next() {
    const n = this.queue.shift() ?? null;
    this.current = n;
    if (n) {
      this.until = this.t + Math.min(3.2, 1.1 + n.text.length * 0.034);
    } else { this.level = 0; this.quietUntil = this.t + GAP; }
    this.onSpeak?.(n);
  }

  update(dt: number) {
    this.t += dt;
    if (this.current && this.t >= this.until) this.next();
  }
  /** Forget what was said today. Lines from earlier matches still go to the back of the queue. */
  newMatch() { this.matchStart = this.uses; this.lastCue.clear(); this.lastSeal = -1; this.opened = [-99, -99]; this.quipAt = -99; this.clear(); }
  clear() { this.queue = []; this.current = null; this.level = 0; this.onSpeak?.(null); }

  private lastSeal = -1;
  /** Commentary time at which each side's own gate last opened. */
  private opened: [number, number] = [-99, -99];

  private quipAt = -99;
  private quipped = new Set<string>();
  /** Now and then an athlete gets a word in. Never two at once. */
  private quip(who: number, kind: Quip, chance: number, m: Match) {
    if (!this.onQuip || who < 0 || this.t - this.quipAt < 5.5 || this.random() > chance) return;
    const pool = QUIPS[m.athletes[who]!.team.id][kind];
    let left = pool.filter((x) => !this.quipped.has(x));
    if (!left.length) { for (const x of pool) this.quipped.delete(x); left = pool; }
    const text = left[Math.floor(this.random() * left.length)]!;
    this.quipped.add(text);
    this.quipAt = this.t;
    this.onQuip(who, text, isShout(text));
  }
  private banter(e: SimEvent, m: Match) {
    switch (e.type) {
      case 'goal': if (!e.own) this.quip(e.who, 'breach', 0.9, m); break;
      case 'knockout': if (this.random() < 0.6) this.quip(e.who, 'smash', 0.8, m); else this.quip(e.target, 'ouch', 0.7, m); break;
      case 'hit': if (e.big) this.quip(e.who, 'smash', 0.3, m); break;
      case 'save': if (e.held) this.quip(e.who, 'save', 0.6, m); break;
      case 'seal': if (!e.own) this.quip(e.who, 'seal', 0.45, m); break;
      case 'overload': this.quip(e.who, 'burst', 0.7, m); break;
      case 'whiff': this.quip(e.who, 'whiff', 0.12, m); break;
      case 'revive': this.quip(e.who, 'up', 0.35, m); break;
    }
  }

  /** Map simulation events to cues. */
  react(e: SimEvent, m: Match) {
    this.banter(e, m);
    const n = (id: number) => (id >= 0 ? firstName(m.athletes[id]!.def.name) : undefined);
    const team = (s: 0 | 1) => m.cfg.teams[s].name;
    if (m.cfg.practice && !['goal', 'knockout', 'save', 'seal', 'gateopen', 'overload'].includes(e.type)) return;
    switch (e.type) {
      case 'kickoff': this.say(m.now < 5 ? 'intro' : 'kickoff'); break;
      case 'goal': {
        const v = { a: n(e.who), t: team(e.side) };
        const lead = m.score[e.side] - m.score[e.side ? 0 : 1];
        if (e.own) this.say('owngoal', v);
        else if (e.buzzer) this.say('buzzer', v);
        else if (e.rocket) this.say('rocketgoal', v);
        else if (m.siege) {
          if (this.t - this.opened[e.side] < 14 && this.random() < 0.6) this.say('counter', v);
          else if (lead === 0) this.say('comeback', v);
          else if (lead >= 3 && this.random() < 0.5) this.say('blowout', v);
          else this.say('breach', v);
        } else if (lead === 0 && m.score[e.side] >= 4) this.say('comeback', v);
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
      case 'seal': {
        const v = { a: n(e.who) }, again = e.who >= 0 && e.who === this.lastSeal;
        this.lastSeal = e.who;
        // The gate line that follows says it better.
        if (e.standing <= 1 && !e.own) break;
        this.say(e.own ? 'ownseal' : e.bank ? 'bankseal' : again ? 'sealagain' : 'seal', v);
        break;
      }
      case 'gateopen': this.opened[e.side] = this.t; this.say('gateopen'); break;
      case 'gatewarn': this.say('gatewarn'); break;
      case 'gateclose': this.say('gateclose'); break;
      case 'gatesjam': this.say('gatesjam'); break;
      case 'reject': if (e.speed > 9) this.say('reject'); break;
      case 'shielded': this.say('shielded'); break;
      case 'mend': this.say('mend'); break;
      case 'jam': this.say('jam'); break;
      case 'overload': this.say('overload', { a: n(e.who) }); break;
      case 'repel': this.say('repel', { a: n(e.who) }); break;
      case 'tired': this.say('tired'); break;
      case 'clock': if (e.left === 10) this.say('closing'); break;
      case 'whistle': if (e.kind === 'half') this.say('halftime'); else if (e.kind === 'overtime') this.say('overtime'); break;
      case 'final': this.say('win', { t: team(e.winner) }); break;
    }
  }
}

const TITLES = /^(Lord|Lady|Dame|Countess|Big) /;
export function firstName(full: string): string { return TITLES.test(full) ? full.split(' ').slice(0, 2).join(' ') : full.split(' ')[0]!; }
