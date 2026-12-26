/** Training steps, driven only by simulation state and events. */
import type { Action } from '../input/input';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';

export interface Step {
  title: string;
  /** Text with {action} placeholders replaced by the current button names. */
  text: string;
  /** Different wording for the on-screen controls, where they work differently. */
  touch?: string;
  actions: Action[];
  /** How much progress completes the step. */
  goal: number;
  /** Called when the step begins. */
  setup?: (m: Match) => void;
  /** Progress added by an event. */
  on?: (e: SimEvent, m: Match) => number;
  /** Progress added each simulated second. */
  tick?: (m: Match) => number;
}

const mine = (id: number) => id >= 0 && id < 5;
const me = (m: Match) => m.athletes[m.controlled[0]];
const giveMe = (m: Match) => { if (m.phase === 'play' && !(m.holder && m.holder.side === 0)) m.gift(4); };

export const STEPS: Step[] = [
  { title: 'Walk before you brawl', text: 'Move with {up} {left} {down} {right}. Your athlete wears the yellow ring.', touch: 'Put your left thumb anywhere on the left and drag to move. Your athlete wears the yellow ring.', actions: ['up', 'left', 'down', 'right'], goal: 2,
    tick: (m) => (Math.hypot(me(m)?.vx ?? 0, me(m)?.vz ?? 0) > 2 ? 1 : 0) },
  { title: 'Leg it', text: 'Hold {sprint} while moving to sprint. Run dry and you will have to wait for your breath.', touch: 'Push your thumb past the edge of the ring to sprint. Run dry and you will have to wait for your breath.', actions: ['sprint'], goal: 1.2,
    tick: (m) => (me(m)?.sprinting ? 1 : 0) },
  { title: 'Share the stone', text: 'Tap {pass} to pass towards wherever you are pointing. You take over the receiver.', actions: ['pass'], goal: 2, setup: giveMe,
    on: (e) => (e.type === 'complete' && mine(e.who) && mine(e.from) ? 1 : 0) },
  { title: 'Over the top', text: 'Hold {pass} a moment to lob. Lobs sail over defenders but hang in the air.', actions: ['pass'], goal: 1, setup: giveMe,
    on: (e) => (e.type === 'pass' && e.lob && mine(e.who) ? 1 : 0) },
  { title: 'Break a ward', text: 'Attack to the right. Hold {shoot}, steer up or down to pick one of the three glowing wards, let go to throw.', actions: ['shoot'], goal: 1, setup: giveMe,
    on: (e) => (e.type === 'seal' && !e.own && mine(e.who) ? 1 : 0) },
  { title: 'The sweet spot', text: 'Release {shoot} while the meter is in the gold band. The throw flies truer.', actions: ['shoot'], goal: 1, setup: giveMe,
    on: (e) => (e.type === 'shot' && e.sweet && mine(e.who) ? 1 : 0) },
  { title: 'Open the gate', text: 'Two broken wards blow the gate open. The ring pushes the stone out, so throw from its edge.', actions: ['shoot', 'pass'], goal: 1, setup: (m) => { giveMe(m); if (m.forts[1].standing < 2 || m.forts[1].open) m.forts[1].reset(); },
    on: (e) => (e.type === 'gateopen' && e.side === 1 ? 1 : 0) },
  { title: 'Breach!', text: 'Throw the stone through the open gate. In a match you get nine seconds. Today it is propped open.', actions: ['shoot', 'pass'], goal: 1, setup: (m) => { giveMe(m); m.forts[1].jam(); },
    on: (e) => (e.type === 'goal' && e.side === 0 ? 1 : 0) },
  { title: 'Twinkle toes', text: 'Carrying the stone, press {tackle} to dodge. It costs stamina and tacklers sail past.', touch: 'Carrying the stone, tap Dodge. It costs stamina and tacklers sail past.', actions: ['tackle'], goal: 1, setup: giveMe,
    on: (e) => (e.type === 'dodge' && mine(e.who) ? 1 : 0) },
  { title: 'Hello, face', text: 'Without the stone, press {tackle} to flatten a defender. {switch} swaps to whoever is closest.', actions: ['tackle', 'switch'], goal: 1,
    setup: (m) => { if (m.phase === 'play') m.gift(6); },
    on: (e) => (e.type === 'hit' && mine(e.who) ? 1 : 0) },
  { title: 'The stupid button', text: 'Broken wards, passes, saves and steals fill momentum. It is full now: press {special}.', actions: ['special'], goal: 1,
    setup: (m) => { giveMe(m); m.momentum[0] = 100; },
    on: (e) => (e.type === 'special' && e.stage === 'fire' && mine(e.who) ? 1 : 0) },
];

export class Tutorial {
  index = 0;
  progress = 0;
  private begun = false;
  onAdvance: ((done: boolean) => void) | null = null;

  constructor(private m: Match, private steps: Step[] = STEPS) {}
  get step(): Step | null { return this.steps[this.index] ?? null; }
  get done() { return this.index >= this.steps.length; }
  get count() { return this.steps.length; }

  event(e: SimEvent) { const s = this.step; if (s?.on && this.begun) this.add(s.on(e, this.m)); }
  update(dt: number) {
    const s = this.step;
    if (!s || this.m.phase !== 'play') return;
    if (!this.begun) { this.begun = true; s.setup?.(this.m); }
    if (s.tick) this.add(s.tick(this.m) * dt);
  }
  /** Player can always move on. */
  skip() { if (this.step) this.advance(); }
  private add(n: number) {
    if (n <= 0 || !this.step) return;
    this.progress += n;
    if (this.progress >= this.step.goal) this.advance();
  }
  private advance() { this.index++; this.progress = 0; this.begun = false; this.onAdvance?.(this.done); }
}
