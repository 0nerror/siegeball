import type { BallLook } from '../render/ball';

/** Cosmetic Siegestones. Looks only: they never change how the stone behaves. */
export interface StoneDef { id: string; name: string; cost: number; blurb: string; look: BallLook }
export const STONES: StoneDef[] = [
  { id: 'arcane', name: 'Arcane Original', cost: 0, blurb: 'Factory purple. Hums faintly. Do not lick.', look: { core: '#a63cff', spark: '#f0b8ff', cage: '#a8763e' } },
  { id: 'ember', name: 'Hot Potato', cost: 150, blurb: 'Everyone wants it, nobody wants to hold it.', look: { core: '#ff5a1c', spark: '#ffe08a', cage: '#5a4a48' } },
  { id: 'frost', name: 'Cold Shoulder', cost: 150, blurb: 'Keeps the drinks chilled between halves.', look: { core: '#2c9cff', spark: '#e0fbff', cage: '#b8c8d8' } },
  { id: 'venom', name: 'Suspicious Green', cost: 250, blurb: 'It is probably just paint.', look: { core: '#58c81c', spark: '#e8ff9a', cage: '#6a4a8a' } },
  { id: 'royal', name: 'Crown Jewel', cost: 400, blurb: 'Stolen from a museum. The museum was Dwarven. Run.', look: { core: '#e0245a', spark: '#ffd8a0', cage: '#f0c040' } },
  { id: 'void', name: 'Night Shift', cost: 600, blurb: 'Absorbs light, sound and small pets.', look: { core: '#2a1a6a', spark: '#7af0ff', cage: '#8a8aa8' } },
];
export const stoneById = (id: string) => STONES.find((s) => s.id === id) ?? STONES[0]!;
