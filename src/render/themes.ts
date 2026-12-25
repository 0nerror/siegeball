/** Visual identity of each venue. Gameplay dimensions never change. */
import type { ArenaId } from '../data/arenas';

export interface Theme {
  floor: string;
  /** Terrain tile used for masonry, and its tint. */
  wall: string; wallTint: number;
  /** Brightens dark tiles used as pale stone. */
  wallGain?: number;
  trim: string; trimTint: number;
  accent: number; glow: number;
  line: string; arc: string;
  sky: [string, string, string];
  fog: number; fogNear: number; fogFar: number;
  hemi: [number, number, number]; sun: [number, number];
  arch: 'round' | 'pointed' | 'square' | 'trunk';
  /** Drifting ambient particle. */
  mote: 'ember' | 'spark' | 'leaf' | 'wisp' | 'soot' | 'dust';
  crowdTint: [number, number, number];
  ghosts: boolean;
  /** Multiplied over athletes to sit them in the scene. Keep subtle. */
  spriteTint: [number, number, number];
  floorShade: string;
  dust: number;
}

export const THEMES: Record<ArenaId, Theme> = {
  'iron-pit': {
    floor: 'iron-pit', wall: 'great-forge', wallTint: 0xb98a78, trim: 'scrapheap-bowl', trimTint: 0xc7a08c,
    accent: 0xb3372a, glow: 0xff7a1f, line: '#ffe9c4', arc: '#ffc04a',
    sky: ['#2a1216', '#7a2a1c', '#f0803a'], fog: 0x5a2219, fogNear: 48, fogFar: 105,
    hemi: [0xffcfa0, 0x5a2a20, 2.1], sun: [0xffdcb0, 2.3], arch: 'round', mote: 'ember',
    crowdTint: [0.82, 0.66, 0.6], ghosts: false, spriteTint: [1.08, 1.02, 0.98], floorShade: '#2a0d08', dust: 0xc8703c,
  },
  'great-forge': {
    floor: 'great-forge', wall: 'great-forge', wallTint: 0xb9b2c4, trim: 'scrapheap-bowl', trimTint: 0xe0b070,
    accent: 0xc8923a, glow: 0xffa030, line: '#ffe2a0', arc: '#ff9a3a',
    sky: ['#0e0d14', '#2a2230', '#6a4020'], fog: 0x1e1a24, fogNear: 46, fogFar: 100,
    hemi: [0xffdcae, 0x2c2c44, 1.9], sun: [0xffc88a, 2.4], arch: 'square', mote: 'spark',
    crowdTint: [0.78, 0.68, 0.6], ghosts: false, spriteTint: [1.08, 1.04, 1.0], floorShade: '#0a0a12', dust: 0xa09a90,
  },
  silverbough: {
    floor: 'silverbough', wall: 'boneyard', wallTint: 0xc2cfa8, trim: 'great-forge', trimTint: 0xe0b888,
    accent: 0x3f8f5a, glow: 0xd8f58a, line: '#fffbe0', arc: '#ffe27a',
    sky: ['#5fa8b8', '#b8dca8', '#fff2b8'], fog: 0xa8cc9a, fogNear: 52, fogFar: 125,
    hemi: [0xfff8d8, 0x4a6a3a, 2.4], sun: [0xfff0c0, 2.5], arch: 'trunk', mote: 'leaf',
    crowdTint: [0.86, 0.9, 0.76], ghosts: false, spriteTint: [1.1, 1.1, 1.04], floorShade: '#0c2208', dust: 0xb8c890,
  },
  boneyard: {
    floor: 'boneyard', wall: 'boneyard', wallTint: 0x9a92bc, trim: 'great-forge', trimTint: 0x8c94b4,
    accent: 0x4a2466, glow: 0x5ff0c8, line: '#e6fff4', arc: '#6ff0cf',
    sky: ['#0a0a1c', '#241c44', '#4a4a80'], fog: 0x1c1a38, fogNear: 44, fogFar: 98,
    hemi: [0xb8c8ff, 0x3a2a5a, 2.1], sun: [0xc8d8ff, 1.9], arch: 'pointed', mote: 'wisp',
    crowdTint: [0.42, 0.95, 0.82], ghosts: true, spriteTint: [1.04, 1.06, 1.12], floorShade: '#0a0818', dust: 0x9a9ac0,
  },
  'scrapheap-bowl': {
    floor: 'scrapheap-bowl', wall: 'scrapheap-bowl', wallTint: 0xc8b09a, trim: 'great-forge', trimTint: 0xb8a060,
    accent: 0x6b358c, glow: 0xb8e83a, line: '#f6ffd0', arc: '#d8ff52',
    sky: ['#2c2438', '#7c5a4a', '#d8b05a'], fog: 0x6a5040, fogNear: 48, fogFar: 105,
    hemi: [0xffe8b8, 0x4a3a4a, 2.2], sun: [0xffe2a0, 2.2], arch: 'square', mote: 'soot',
    crowdTint: [0.8, 0.78, 0.6], ghosts: false, spriteTint: [1.08, 1.06, 1.0], floorShade: '#180c0a', dust: 0xb88a60,
  },
  'redhorn-coliseum': {
    floor: 'redhorn-coliseum', wall: 'great-forge', wallTint: 0xffdca8, wallGain: 2.5, trim: 'redhorn-coliseum', trimTint: 0xb89a88,
    accent: 0x9a2a20, glow: 0xffb84a, line: '#fff8e2', arc: '#a8261c',
    sky: ['#4a78a8', '#e0a868', '#ffe0a0'], fog: 0xd8a870, fogNear: 56, fogFar: 130,
    hemi: [0xfff0d0, 0x8a5a3a, 2.3], sun: [0xffecd0, 2.1], arch: 'round', mote: 'dust',
    crowdTint: [0.9, 0.78, 0.66], ghosts: false, spriteTint: [1.06, 1.03, 0.98], floorShade: '#4a2408', dust: 0xe8b878,
  },
};
