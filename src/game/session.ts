/** Runs one match: fixed-step simulation, interpolated rendering, event fan-out. */
import type * as THREE from 'three';
import type { GameView } from '../render/view';
import { DT } from '../sim/constants';
import type { Match } from '../sim/match';
import type { PadState, SimEvent } from '../sim/types';

export interface SessionHooks {
  pads: () => [PadState | null, PadState | null];
  onEvent: (e: SimEvent) => void;
  onFrame: (dt: number) => void;
}

/** A long stall (tab switch, GC) never makes the game leap ahead by more than this. */
const MAX_FRAME = 0.1;

export class Session {
  paused = false;
  private acc = 0;
  constructor(readonly match: Match, readonly view: GameView, private hooks: SessionHooks) {}

  /** Advance by real elapsed seconds and draw. */
  frame(renderer: THREE.WebGLRenderer, elapsed: number) {
    const dt = Math.min(MAX_FRAME, Math.max(0, elapsed));
    if (!this.paused) {
      this.acc += dt * this.view.timeScale;
      let steps = 0;
      while (this.acc >= DT && steps++ < 8) {
        this.match.step(this.hooks.pads());
        this.acc -= DT;
        for (const e of this.match.drain()) { this.view.onEvent(e); this.hooks.onEvent(e); }
      }
      if (steps >= 8) this.acc = 0;
      this.view.update(this.acc / DT, dt);
    }
    this.hooks.onFrame(this.paused ? 0 : dt);
    renderer.render(this.view.scene, this.view.camera);
  }
}
