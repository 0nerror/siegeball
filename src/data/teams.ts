/** Team identity, rosters and balance starting points. Pure data: no DOM, no three.js. */

export type TeamId = 'ironjaw' | 'stonewall' | 'silverwind' | 'scrapheap' | 'redhorn' | 'graveyard';
export type Role = 'keeper' | 'anchor' | 'wing' | 'runner' | 'striker';
export type SpecialId = 'earthshaker' | 'fortress' | 'windstep' | 'rocket' | 'stampede' | 'seconddeath';

/** All ratings run 1..10. */
export interface Ratings {
  speed: number;
  power: number;
  toughness: number;
  handling: number;
  accuracy: number;
}
export type RatingKey = keyof Ratings;
export const RATING_KEYS: RatingKey[] = ['speed', 'power', 'toughness', 'handling', 'accuracy'];

export interface AthleteDef {
  name: string;
  number: number;
  role: Role;
  ratings: Ratings;
  /** One-line scouting report shown in menus. */
  bio: string;
}

export interface TeamDef {
  id: TeamId;
  name: string;
  short: string;
  race: string;
  motto: string;
  style: string;
  weakness: string;
  colors: { primary: string; secondary: string; accent: string };
  special: { id: SpecialId; name: string; blurb: string; siege: string };
  /** Physical feel multipliers. */
  feel: {
    radius: number;
    /** Acceleration and steering response. Low = wide turns. */
    agility: number;
    /** Missed tackle and stagger recovery time. High = slow. */
    recovery: number;
    /** Stamina regeneration. */
    endurance: number;
  };
  roster: AthleteDef[];
}

export const ROLES: Role[] = ['keeper', 'anchor', 'wing', 'runner', 'striker'];

export const ROLE_NAMES: Record<Role, string> = {
  keeper: 'Keeper', anchor: 'Anchor', wing: 'Wing', runner: 'Runner', striker: 'Striker',
};

const r = (speed: number, power: number, toughness: number, handling: number, accuracy: number): Ratings =>
  ({ speed, power, toughness, handling, accuracy });

export const TEAMS: Record<TeamId, TeamDef> = {
  ironjaw: {
    id: 'ironjaw', name: 'Ironjaw Raiders', short: 'IRN', race: 'Orcs',
    motto: 'We came. We saw. We bit it.',
    style: 'Heavy contact', weakness: 'Slow to recover from a missed tackle',
    colors: { primary: '#7d1f2a', secondary: '#6d8a34', accent: '#f0b13c' },
    special: { id: 'earthshaker', name: 'Earthshaker', blurb: 'Pound the ground. Anyone standing nearby stops standing.', siege: 'Shakes an open gate so hard it sticks: 3 more seconds to throw.' },
    feel: { radius: 0.72, agility: 1, recovery: 1.2, endurance: 1 },
    roster: [
      { name: 'Grubba Doorslam', number: 1, role: 'keeper', ratings: r(5, 7, 8, 8, 6), bio: 'Has never let anything past her, including compliments.' },
      { name: 'Morg the Reasonable', number: 44, role: 'anchor', ratings: r(5, 9, 9, 6, 5), bio: 'Always apologises. Afterwards.' },
      { name: 'Skabba Two-Lunch', number: 22, role: 'wing', ratings: r(7, 7, 7, 6, 6), bio: 'Benched once for eating the bench.' },
      { name: 'Krunk Ankleby', number: 13, role: 'runner', ratings: r(8, 8, 7, 6, 6), bio: 'Runs in straight lines. Turning is for elves.' },
      { name: 'Ugga Skullthunk', number: 9, role: 'striker', ratings: r(7, 8, 7, 6, 8), bio: 'Shoots first. Asks what sport this is later.' },
    ],
  },
  stonewall: {
    id: 'stonewall', name: 'Stonewall Guard', short: 'STN', race: 'Dwarves',
    motto: 'No.',
    style: 'Defence and blocks', weakness: 'Low top speed',
    colors: { primary: '#22304f', secondary: '#c8923a', accent: '#f4e3c2' },
    special: { id: 'fortress', name: 'Iron Fortress', blurb: 'Plant your boots. Tackles bounce off you and everyone beside you.', siege: 'Every standing ward gets a stone shell that eats one hit.' },
    feel: { radius: 0.7, agility: 1.05, recovery: 0.9, endurance: 1.05 },
    roster: [
      { name: 'Hilda Portcullis', number: 1, role: 'keeper', ratings: r(4, 6, 9, 9, 5), bio: 'Legally classified as a wall in three kingdoms.' },
      { name: 'Bron Kegstand', number: 50, role: 'anchor', ratings: r(3, 8, 10, 6, 5), bio: 'Was carried off once. By four people. In shifts.' },
      { name: 'Dagna Ledgerbeard', number: 17, role: 'wing', ratings: r(5, 6, 8, 7, 7), bio: 'Invoices opponents for time spent on the ground.' },
      { name: 'Olin Quickish', number: 7, role: 'runner', ratings: r(6, 6, 7, 6, 6), bio: 'Fastest dwarf alive. It is not a crowded field.' },
      { name: 'Thurl Anvilkiss', number: 10, role: 'striker', ratings: r(4, 8, 8, 7, 8), bio: 'The nickname has a story. Ask his teeth.' },
    ],
  },
  silverwind: {
    id: 'silverwind', name: 'Silverwind Falcons', short: 'SLV', race: 'Elves',
    motto: 'You may applaud now.',
    style: 'Passing and evasion', weakness: 'Goes down easily, and theatrically',
    colors: { primary: '#1e5a3c', secondary: '#e9e3cf', accent: '#a9c3c9' },
    special: { id: 'windstep', name: 'Windstep', blurb: 'Three seconds of pure pace. Tacklers grab nothing but breeze.', siege: 'Break a ward while it lasts and the stone whistles back to your hand.' },
    feel: { radius: 0.55, agility: 1.15, recovery: 1.05, endurance: 1 },
    roster: [
      { name: 'Aelith Neverdive', number: 1, role: 'keeper', ratings: r(7, 4, 5, 9, 7), bio: 'Dives constantly. The name is marketing.' },
      { name: 'Thessaly Oakhart', number: 33, role: 'anchor', ratings: r(6, 5, 6, 7, 7), bio: 'Once stared a shot out of the air.' },
      { name: 'Ysmere Featherlight', number: 18, role: 'wing', ratings: r(9, 3, 3, 8, 8), bio: 'Weighs less than the ball. Has been confused for it.' },
      { name: 'Caelwyn Glide', number: 21, role: 'runner', ratings: r(9, 4, 4, 8, 6), bio: 'Moisturises at halftime.' },
      { name: 'Lioriel Sharpe', number: 11, role: 'striker', ratings: r(8, 5, 4, 7, 9), bio: 'Four hundred years of target practice. Still smug about it.' },
    ],
  },
  scrapheap: {
    id: 'scrapheap', name: 'Scrapheap Lunatics', short: 'SCR', race: 'Goblins',
    motto: 'It was like that when we got here!',
    style: 'Trick play', weakness: 'Feeble without the gadgets',
    colors: { primary: '#5b2a78', secondary: '#a7c22f', accent: '#ffc93c' },
    special: { id: 'rocket', name: 'Rocket Toss', blurb: 'Strap a rocket to the stone. Needs the stone. Also needs a rocket.', siege: 'Hits from anywhere, cracks a shielded ward and flattens its guards.' },
    feel: { radius: 0.5, agility: 1.2, recovery: 0.95, endurance: 1 },
    roster: [
      { name: 'Nib Glueface', number: 1, role: 'keeper', ratings: r(7, 3, 5, 8, 5), bio: 'The glue is a competitive advantage. And permanent.' },
      { name: 'Big Trevor', number: 99, role: 'anchor', ratings: r(6, 5, 5, 5, 4), bio: 'Two goblins in one jersey. Nobody has proved it.' },
      { name: 'Fizzwick Boom', number: 3, role: 'wing', ratings: r(8, 3, 3, 5, 5), bio: 'Eyebrows sold separately.' },
      { name: 'Snotley Dash', number: 88, role: 'runner', ratings: r(10, 2, 2, 6, 4), bio: 'Fast because he is usually being chased.' },
      { name: 'Zizzi Kaboomska', number: 12, role: 'striker', ratings: r(8, 4, 3, 5, 7), bio: 'Every shot is a warning shot.' },
    ],
  },
  redhorn: {
    id: 'redhorn', name: 'Redhorn Stampede', short: 'RED', race: 'Minotaurs',
    motto: 'Gate? What gate?',
    style: 'Breakthrough attacks', weakness: 'Turns like a loaded barge',
    colors: { primary: '#8f2a1e', secondary: '#efe0bd', accent: '#d08a3a' },
    special: { id: 'stampede', name: 'Stampede', blurb: 'Lower the horns and go. Miss everybody and you will feel silly.', siege: 'The only way to carry the stone over the ward ring. Throw mid-gallop.' },
    feel: { radius: 0.82, agility: 0.76, recovery: 1, endurance: 0.95 },
    roster: [
      { name: 'Barnaby Gorehoof', number: 1, role: 'keeper', ratings: r(5, 8, 9, 7, 5), bio: 'Guards the gate because he does not fit through it.' },
      { name: 'Bessa Ironflank', number: 66, role: 'anchor', ratings: r(6, 9, 9, 6, 5), bio: 'Do not mention milk.' },
      { name: 'Angus McMaze', number: 25, role: 'wing', ratings: r(7, 7, 8, 6, 7), bio: 'Great sense of direction. Terrible with corridors.' },
      { name: 'Taurina Vroom', number: 8, role: 'runner', ratings: r(9, 7, 7, 6, 6), bio: 'Top speed: alarming. Brakes: theoretical.' },
      { name: 'Hector Hornswoggle', number: 10, role: 'striker', ratings: r(8, 9, 8, 6, 7), bio: 'Has put more balls through fences than gates.' },
    ],
  },
  graveyard: {
    id: 'graveyard', name: 'Graveyard Royals', short: 'GRV', race: 'Undead',
    motto: 'Over our dead bodies. Again.',
    style: 'Endurance', weakness: 'No real burst of speed',
    colors: { primary: '#4a2466', secondary: '#4f9d8b', accent: '#e8dcb5' },
    special: { id: 'seconddeath', name: 'Second Death', blurb: 'Fallen Royals get straight back up. For a while, so does everyone else you had.', siege: 'One broken ward knits itself back together.' },
    feel: { radius: 0.56, agility: 1.05, recovery: 0.95, endurance: 1.6 },
    roster: [
      { name: 'Lord Ossington', number: 1, role: 'keeper', ratings: r(6, 5, 7, 8, 6), bio: 'Two hundred seasons unbeaten. Two hundred seasons buried.' },
      { name: 'Dame Mortia Rattle', number: 40, role: 'anchor', ratings: r(5, 7, 8, 6, 6), bio: 'You can hear her coming. It does not help.' },
      { name: 'Percival Ribbs', number: 24, role: 'wing', ratings: r(6, 5, 6, 7, 8), bio: 'Lost his head in the playoffs. Finished the match.' },
      { name: 'Femur the Swift', number: 5, role: 'runner', ratings: r(7, 5, 6, 7, 6), bio: 'No lungs, no problem.' },
      { name: 'Countess Clavicle', number: 13, role: 'striker', ratings: r(6, 6, 6, 7, 8), bio: 'Aims for the heart, for old times\' sake.' },
    ],
  },
};

export const TEAM_IDS = Object.keys(TEAMS) as TeamId[];

export function overall(a: AthleteDef): number {
  const x = a.ratings;
  return Math.round(((x.speed + x.power + x.toughness + x.handling + x.accuracy) / 5) * 10);
}

/** Five display stats for team select, averaged from the real roster so they never lie. */
export function teamRatings(t: TeamDef): Ratings {
  const out = r(0, 0, 0, 0, 0);
  for (const a of t.roster) for (const k of RATING_KEYS) out[k] += a.ratings[k] / t.roster.length;
  return out;
}
