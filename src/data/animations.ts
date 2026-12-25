/**
 * Drawn animation packs, by team. To add one: put its folder under public/assets/illustrated/, then list it here.
 * Any clip that is missing, fails to load or is listed under `skip` falls back to the original key poses.
 */
import type { Action, Dir } from '../render/anim';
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
  /** Directions that should play only some of their frames, in this order. */
  only?: Partial<Record<Dir, number[]>>;
}

export const ANIMATION_PACKS: Partial<Record<TeamId, AnimationPack[]>> = {
  ironjaw: [{
    folder: 'animation-pilot/ironjaw', action: 'run', stride: 4.4, strides: { E: 5.2, W: 3.6 }, events: { 0: ['step'], 4: ['step'] },
    // Side-on art switches between an open-chest and a turned-away torso halfway through, which pops badly in
    // motion. Both halves lead with the same leg anyway, so play the half that agrees with itself until the
    // sheets are redrawn. See docs/V2-REPORT.md. The viewer (anim.html) can still show every frame.
    only: { E: [0, 1, 2, 3], W: [4, 5, 6, 7] },
  }],
};
