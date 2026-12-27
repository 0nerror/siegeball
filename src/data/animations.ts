/**
 * Drawn animation packs, by team. To add one: put its folder under public/assets/illustrated/, then list it here.
 * Any clip that is missing, fails to load or is listed under `skip` falls back to the original key poses.
 */
import type { Action, Dir } from '../render/anim';
import { GRIPS } from './grips';
import type { TeamId } from './teams';

export interface AnimationPack {
  /** Folder under assets/illustrated/ holding atlas.json. */
  folder: string;
  /** Action used for clips whose key is only a direction ("SE"). Keys may also be "tackle:SE". */
  action: Action;
  /** World units covered by one cycle, measured from how far the planted boot slides back in the art. */
  stride?: number;
  /** Directions whose drawn stride is longer or shorter than the rest. */
  strides?: Partial<Record<Dir, number>>;
  /** Frames where something happens, unless the atlas already says so. */
  events?: Record<number, string[]>;
  /** Directions to leave out, with the reason. */
  skip?: Partial<Record<Dir, string>>;
  /** Directions that should play only some of their frames, or play them in another order. Repeats are fine. */
  only?: Partial<Record<Dir, number[]>>;
  /** Frames drawn too small or large: [size, sheet pixels to lower the figure by]. */
  fit?: Partial<Record<Dir, Record<number, [number, number]>>>;
  /** Also play each cycle mirrored for the opposite heading, half a cycle later so the same foot leads both ways. */
  flip?: boolean;
  /** Lopsided costume: never flip these drawings for the opposite heading. */
  oneSided?: boolean;
  /** Quickest a full cycle may be played, in cycles per second. Small legs may go faster. */
  maxRate?: number;
  /** Throwing hand on each wind-up frame, per drawn heading: world units ahead of and above the feet. Only moves the drawn stone. */
  hands?: Partial<Record<Dir, Hands>>;
  /** The same for any other clip, by its key in the atlas. */
  grips?: Record<string, Hands>;
}
type Hands = [number, number][];

/** Throw and tackle sheets share one layout; only the hands and symmetry differ. Teams with their own W art are never mirrored. */
const actions = (team: TeamId, E: Hands, W?: Hands): AnimationPack => ({ folder: `animation-actions/${team}`, action: 'throw', hands: { E, W }, oneSided: !!W });

/** Hits, falls, winning, losing, catches, dodges, leaps, special moves, and throws and tackles seen from the front and behind. Every clip names its own action; the default is never used. See docs/REACTIONS.md. */
const reactions = (team: TeamId, oneSided = false): AnimationPack => ({ folder: `animation-reactions/${team}`, action: 'stagger', oneSided, grips: GRIPS[team] });

/**
 * Front and rear sheets hold two landings (0 and 4), each followed by its flight. In the art the leg reaching
 * forward in a flight is the one that lands at the start of the *same* half, so the flights are swapped here:
 * the foot you see reaching is then the foot that comes down. See docs/ROSTER-ANIMATION-REPORT.md.
 */
const SWAP = [0, 1, 6, 7, 4, 5, 2, 3];
/** As above, for sheets whose third frame is the heel coming down and fourth is the top of the flight. */
const SWAP_HEEL = [0, 1, 7, 6, 4, 5, 3, 2];
/** As above, for rear sheets whose second frame already stands on the other foot. */
const SWAP_REAR = [0, 5, 6, 7, 4, 1, 2, 3];

/**
 * Every side run starts on the right foot. Rear sheets, and Ironjaw's front one, are drawn left foot first, so
 * start those half a cycle later: a turn then keeps its feet.
 */
const rightFirst = (order: number[]) => [...order.slice(order.length / 2), ...order.slice(0, order.length / 2)];

export const ANIMATION_PACKS: Partial<Record<TeamId, AnimationPack[]>> = {
  ironjaw: [{
    folder: 'animation-pilot/ironjaw', action: 'run', stride: 4.4, strides: { E: 5.2, W: 3.6 }, events: { 0: ['step'], 4: ['step'] },
    skip: { E: 'Replaced by the jointed run below. To go back, remove this line and that pack.', W: 'The same.' },
    // If the drawn side runs are ever shown again: side-on art switches between an open-chest and a turned-away torso halfway through, which pops badly in
    // motion. Both halves lead with the same leg anyway, so play the half that agrees with itself until the
    // sheets are redrawn. See docs/V2-REPORT.md. The viewer (anim.html) can still show every frame.
    only: { E: [0, 1, 2, 3], W: [4, 5, 6, 7], S: rightFirst([0, 1, 2, 7, 4, 5, 6, 3]), N: rightFirst([0, 1, 2, 3, 4, 5, 6, 7]) },
  },
  // Baked by scripts/bake-roster.py, like the other three below. The feet are posed for exactly these strides.
  // Different gear on each side, so left and right are baked separately and never mirrored.
  { folder: 'animation-jointed/ironjaw', action: 'run', stride: 4.8, oneSided: true },
  actions('ironjaw', [[-0.3, 1.23], [-0.49, 1.74], [-0.68, 2.22], [-0.68, 2.69]], [[0.07, 1.27], [-0.22, 1.6], [-0.47, 1.82], [-0.33, 2.67]]),
  reactions('ironjaw', true)],
  // Side-on and diagonal runs have four poses. Strides sit a little under what the drawn feet cover, which keeps
  // the poses from holding long enough to look like a slideshow. See docs/ROSTER-ANIMATION-REPORT.md.
  stonewall: [{
    folder: 'animation-roster/stonewall', action: 'run', stride: 3.7, only: { S: SWAP_HEEL, N: rightFirst(SWAP) },
    skip: { E: 'Replaced by the jointed run below. To go back, remove this line and that pack.', W: 'The same run, mirrored.' },
  },
  { folder: 'animation-jointed/stonewall', action: 'run', stride: 3.5, flip: true },
    actions('stonewall', [[-0.19, 1.14], [-0.59, 1.5], [-0.64, 1.88], [-0.66, 2]]),
  reactions('stonewall')],
  silverwind: [{
    folder: 'animation-roster/silverwind', action: 'run', stride: 4.5,
    only: { S: [0, 1, 7, 6, 4, 5, 2, 3], N: rightFirst([0, 1, 2, 7, 4, 5, 6, 3]) },
    skip: { E: 'Replaced by the jointed run below. To go back, remove this line and that pack.', W: 'The same run, mirrored.' },
  },
  { folder: 'animation-jointed/silverwind', action: 'run', stride: 5, flip: true },
    actions('silverwind', [[0.09, 1.57], [-0.53, 1.78], [-0.56, 2.39], [-0.82, 2.56]]),
  reactions('silverwind')],
  scrapheap: [{
    folder: 'animation-roster/scrapheap', action: 'run', stride: 3.3, maxRate: 3,
    // The spring bracer jumps to the wrong arm on the other frames of these three.
    only: { NE: [2, 3], W: [0, 1], SW: [0, 1], S: SWAP, N: rightFirst(SWAP_REAR) },
    skip: { E: 'Replaced by the jointed run below. To go back, remove this line and that pack.', W: 'The same.' },
  },
  { folder: 'animation-jointed/scrapheap', action: 'run', stride: 3.3, maxRate: 3, oneSided: true },
  actions('scrapheap', [[-0.08, 0.84], [-0.63, 0.99], [-0.41, 1.43], [-0.49, 1.68]], [[0.065, 1.04], [-0.05, 1.01], [-0.26, 1.13], [-0.375, 1.5]]),
  reactions('scrapheap', true)],
  redhorn: [{
    folder: 'animation-roster/redhorn', action: 'run', stride: 5.2,
    // The first true eight-frame diagonals. Their drawn feet cover more ground than the four-pose sheets.
    strides: { SE: 6, SW: 6 },
    skip: { E: 'Replaced by the jointed run below. To go back, remove this line and that pack.', W: 'The same run, mirrored.' },
    // SE is drawn left foot first; start on the right, as S does, so a turn between them keeps its feet.
    // If W is ever shown again, use [0, 1] only: the chest turns away on 2 and 3.
    only: { W: [0, 1], S: SWAP_HEEL, N: SWAP_REAR, SE: [4, 5, 6, 7, 0, 1, 2, 3] },
  },
  // Baked by scripts/bake-jointed.py. The feet are posed for exactly this stride. See docs/JOINTED-ANIMATION.md.
  { folder: 'animation-jointed/redhorn', action: 'run', stride: 5.2, flip: true },
  actions('redhorn', [[-0.09, 1.72], [-0.39, 2.22], [-0.77, 2.71], [-0.47, 3.13]]),
  reactions('redhorn')],
  // N is drawn left foot first; start on the right, as S and the side runs do, so a turn keeps its feet.
  graveyard: [{
    folder: 'animation-roster/graveyard', action: 'run', stride: 5, only: { S: [0, 1, 6, 7, 4, 5, 3, 2], N: [4, 5, 6, 7, 0, 1, 2, 3] },
    skip: { E: 'Replaced by the jointed run below. To go back, remove this line and that pack.', W: 'The same run, mirrored.' },
  },
  // Baked by scripts/bake-graveyard.py. The feet are posed for exactly this stride.
  { folder: 'animation-jointed/graveyard', action: 'run', stride: 5, flip: true },
    actions('graveyard', [[0.15, 1.8], [-0.67, 1.85], [-0.65, 2.49], [-0.51, 2.64]]),
  reactions('graveyard')],
};

/**
 * Art waiting for approval. The game never loads these; only the developer pages do, with ?trial in the address
 * (anim.html and dev.html). Clips here replace the ones above. See docs/JOINTED-ANIMATION.md.
 */
export const TRIAL_PACKS: Partial<Record<TeamId, AnimationPack[]>> = {};
