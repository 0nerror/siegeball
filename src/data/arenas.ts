import type { TeamId } from './teams';

export type ArenaId = 'iron-pit' | 'great-forge' | 'silverbough' | 'boneyard' | 'scrapheap-bowl' | 'redhorn-coliseum';
export type HazardId = 'steam' | 'barriers' | 'wind' | 'mist' | 'bumpers' | 'dustdevil';

export interface ArenaDef {
  id: ArenaId;
  name: string;
  home: TeamId;
  blurb: string;
  hazard: { id: HazardId; name: string; blurb: string };
}

export const ARENAS: Record<ArenaId, ArenaDef> = {
  'iron-pit': {
    id: 'iron-pit', name: 'The Iron Pit', home: 'ironjaw',
    blurb: 'A colosseum built on an active volcano, because the land was cheap.',
    hazard: { id: 'steam', name: 'Steam vents', blurb: 'Sideline vents hiss, then blow. They launch the stone and anyone daydreaming.' },
  },
  'great-forge': {
    id: 'great-forge', name: 'The Great Forge', home: 'stonewall',
    blurb: 'An underground stadium where the scoreboard is hammered fresh every goal.',
    hazard: { id: 'barriers', name: 'Stone barriers', blurb: 'Two marked slabs rise and sink on a clockwork timer. Bank shots welcome.' },
  },
  silverbough: {
    id: 'silverbough', name: 'Silverbough', home: 'silverwind',
    blurb: 'A living amphitheatre. Please do not tackle the trees.',
    hazard: { id: 'wind', name: 'Wind lanes', blurb: 'Gusts along both flanks push the stone. They change direction to be annoying.' },
  },
  boneyard: {
    id: 'boneyard', name: 'The Boneyard', home: 'graveyard',
    blurb: 'Season tickets here never expire. Neither do the holders.',
    hazard: { id: 'mist', name: 'Midfield mist', blurb: 'A clammy fog rolls over halfway. Sprinting through it burns stamina twice as fast.' },
  },
  'scrapheap-bowl': {
    id: 'scrapheap-bowl', name: 'Scrapheap Bowl', home: 'scrapheap',
    blurb: 'Built entirely from things that fell off other stadiums.',
    hazard: { id: 'bumpers', name: 'Spring bumpers', blurb: 'Four springy barrels fling the stone, and you, somewhere new.' },
  },
  'redhorn-coliseum': {
    id: 'redhorn-coliseum', name: 'Redhorn Coliseum', home: 'redhorn',
    blurb: 'A sandstone bullring where the bulls own the ring.',
    hazard: { id: 'dustdevil', name: 'Dust devil', blurb: 'A small, badly behaved whirlwind wanders the flanks and picks up strays.' },
  },
};
export const ARENA_IDS = Object.keys(ARENAS) as ArenaId[];
