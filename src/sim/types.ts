import type { AthleteDef, Role, SpecialId, TeamDef } from '../data/teams';
import type { HazardId } from '../data/arenas';

export type Side = 0 | 1;
export interface V3 { x: number; y: number; z: number }

export type AthleteState =
  | 'move' | 'windup' | 'lunge' | 'recover'
  | 'charge' | 'throw' | 'leap' | 'dodge'
  | 'stagger' | 'down' | 'cast' | 'rush' | 'cheer' | 'sulk';

export interface AthleteStats {
  goals: number; points: number; shots: number; assists: number; passes: number;
  saves: number; seals: number; interceptions: number; steals: number; tackles: number; knockouts: number;
}

export interface Athlete {
  /** 0..9; side * 5 + slot. */
  id: number;
  side: Side;
  slot: number;
  def: AthleteDef;
  role: Role;
  team: TeamDef;
  pos: V3;
  prev: V3;
  vx: number;
  vz: number;
  vy: number;
  /** Heading on the ground plane: atan2(x, z). */
  facing: number;
  state: AthleteState;
  /** Seconds spent in the current state. */
  t: number;
  /** Planned length of the current state where it has one. */
  dur: number;
  dirX: number;
  dirZ: number;
  grit: number;
  maxGrit: number;
  stamina: number;
  exhausted: boolean;
  radius: number;
  sprinting: boolean;
  charge: number;
  /** Siege: which seal (0..2) or gate spot (3..5) the current throw is lined up on, or -1. */
  target: number;
  /** No catching until this match time. */
  noCatchUntil: number;
  /** No tackle can affect this athlete until this match time. */
  safeUntil: number;
  fortressUntil: number;
  windstepUntil: number;
  /** Rush / lunge already connected with these ids. */
  hitMask: number;
  special: SpecialId | null;
  stats: AthleteStats;
}

export type BallMode = 'free' | 'held' | 'pass' | 'shot' | 'goal';

export interface Ball {
  pos: V3;
  prev: V3;
  vel: V3;
  mode: BallMode;
  holder: number;
  /** Who last deliberately sent the ball, for scoring credit. */
  thrower: number;
  /** Previous passer on the same side, for assists. */
  passer: number;
  receiver: number;
  releaseX: number;
  releaseZ: number;
  rocket: boolean;
  lob: boolean;
  /** Athletes who already had their one attempt to catch this flight. */
  tried: number;
  /** Where the receiver should run to. */
  landX: number;
  landZ: number;
  idle: number;
  /** Thrown hard and not yet caught or grounded: still able to break a seal. */
  hot: boolean;
  /** Walls and bodies struck since release, for trick-shot credit. */
  banks: number;
  /** Seconds the current carrier has had the stone. */
  heldFor: number;
  spin: number;
}

/** What an athlete is asked to do this step. Humans and AI produce exactly the same thing. */
export interface Intent {
  mx: number;
  mz: number;
  sprint: boolean;
  pass: 'none' | 'flat' | 'lob';
  passTo: number;
  shoot: boolean;
  tackle: boolean;
  leap: boolean;
  special: boolean;
  /** Optional explicit point inside the gate, -1..1 across. */
  aim: number | null;
  /** Optional ground direction to throw in; siege throws snap to the best target near it. */
  /** Siege: explicit target number chosen by the AI. */
  target?: number;
  aimDir?: { x: number; z: number } | null;
}

/** Raw, already-abstracted controls for one human. Axes are screen relative: +x right, +y down. */
export interface PadState {
  x: number; y: number;
  sprint: boolean;
  pass: boolean;
  shoot: boolean;
  tackle: boolean;
  switch: boolean;
  special: boolean;
  /** Mouse aim target on the ground plane, when enabled. */
  aim: { x: number; z: number } | null;
}

/** Siege: break wards, open the gate, throw it through. Classic: the original two and three point goals. */
export type Rules = 'siege' | 'classic';
export type Phase = 'warmup' | 'play' | 'goal' | 'halftime' | 'finished';
export type Difficulty = 'rookie' | 'pro' | 'legend';

export type SimEvent =
  | { type: 'whistle'; kind: 'start' | 'half' | 'overtime' | 'end' }
  | { type: 'kickoff' }
  | { type: 'pickup'; who: number }
  | { type: 'pass'; who: number; to: number; lob: boolean }
  | { type: 'complete'; who: number; from: number }
  | { type: 'intercept'; who: number; from: number }
  | { type: 'shot'; who: number; long: boolean; rocket: boolean; sweet: boolean }
  | { type: 'save'; who: number; from: number; held: boolean }
  | { type: 'block'; who: number; from: number }
  | { type: 'post'; pos: V3; speed: number }
  | { type: 'miss'; who: number; wide: boolean }
  | { type: 'bounce'; pos: V3; speed: number; wall: boolean }
  | { type: 'goal'; side: Side; who: number; assist: number; points: number; own: boolean; rocket: boolean; buzzer: boolean }
  | { type: 'windup'; who: number }
  | { type: 'hit'; who: number; target: number; damage: number; dislodged: boolean; big: boolean }
  | { type: 'knockout'; who: number; target: number }
  | { type: 'whiff'; who: number }
  | { type: 'bounceoff'; who: number; target: number }
  | { type: 'revive'; who: number }
  | { type: 'dodge'; who: number }
  | { type: 'leap'; who: number }
  | { type: 'special'; who: number; id: SpecialId; stage: 'start' | 'fire' | 'fail' }
  | { type: 'momentum'; side: Side }
  | { type: 'hazard'; id: HazardId; stage: 'warn' | 'fire' | 'off'; pos: V3 }
  | { type: 'hazardhit'; id: HazardId; who: number }
  | { type: 'stall' }
  /** `side` is always the fortress being attacked. */
  | { type: 'seal'; side: Side; index: number; who: number; pos: V3; standing: number; own: boolean; bank: boolean; rocket: boolean }
  | { type: 'shielded'; side: Side; index: number; who: number; pos: V3 }
  | { type: 'gateopen'; side: Side; who: number }
  | { type: 'gatewarn'; side: Side }
  | { type: 'gateclose'; side: Side; repaired: number }
  | { type: 'gatesjam' }
  | { type: 'reject'; pos: V3; speed: number }
  | { type: 'mend'; side: Side; index: number }
  | { type: 'jam'; side: Side; who: number }
  | { type: 'repel'; who: number }
  | { type: 'overload'; who: number; zone: boolean }
  | { type: 'restless'; who: number }
  | { type: 'clock'; left: number }
  | { type: 'tired' }
  | { type: 'halfend' }
  | { type: 'final'; winner: Side };

export function emptyStats(): AthleteStats {
  return { goals: 0, points: 0, shots: 0, assists: 0, passes: 0, saves: 0, seals: 0, interceptions: 0, steals: 0, tackles: 0, knockouts: 0 };
}
export function emptyPad(): PadState {
  return { x: 0, y: 0, sprint: false, pass: false, shoot: false, tackle: false, switch: false, special: false, aim: null };
}
export function emptyIntent(): Intent {
  return { mx: 0, mz: 0, sprint: false, pass: 'none', passTo: -1, shoot: false, tackle: false, leap: false, special: false, aim: null };
}
