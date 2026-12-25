/** Career: one club, a squad you build with in-game gold, and an endless ladder of rivals. */
import { ARENAS, ARENA_IDS, type ArenaId } from '../data/arenas';
import { RATING_KEYS, ROLES, TEAMS, TEAM_IDS, overall, type AthleteDef, type RatingKey, type Role, type TeamDef, type TeamId } from '../data/teams';
import { Rng } from '../sim/math';
import type { AthleteStats, Difficulty } from '../sim/types';

export interface SquadMember extends AthleteDef {
  uid: number;
  /** Total training steps bought, capped per athlete. */
  trained: number;
  goals: number; matches: number;
}
export interface CareerState {
  team: TeamId;
  seed: number;
  gold: number;
  /** Wins raise renown; renown raises difficulty and rewards. */
  renown: number;
  played: number; won: number; streak: number;
  nextUid: number;
  /** First five are the starters, in role order. */
  squad: SquadMember[];
  market: (SquadMember & { price: number })[];
  next: { opponent: TeamId; arena: ArenaId };
}

export const MAX_SQUAD = 9;
export const MAX_TRAINING = 6;
/** Career ratings cannot run away: exhibition rosters stay the yardstick. */
export const RATING_CAP = 10;

const FIRST: Record<TeamId, string[]> = {
  ironjaw: ['Grokk', 'Urzha', 'Bolg', 'Mugra', 'Snagga', 'Dorga', 'Thokk'],
  stonewall: ['Bruni', 'Helga', 'Dorin', 'Marta', 'Snorri', 'Gunnhild', 'Orik'],
  silverwind: ['Faelar', 'Mirelle', 'Sylas', 'Nimue', 'Elowen', 'Thandor', 'Isolde'],
  scrapheap: ['Bizzle', 'Gribnit', 'Wizzo', 'Pip-Squeak', 'Klonk', 'Nozzle', 'Sprog'],
  redhorn: ['Bruno', 'Clarabelle', 'Rufus', 'Magda', 'Oxley', 'Brindle', 'Tarquin'],
  graveyard: ['Mortimer', 'Ophelia', 'Lazarus', 'Tibia', 'Cranius', 'Agatha', 'Sepulchra'],
};
const LAST = ['Boneshaker', 'Lunchmoney', 'the Unready', 'Halfbrick', 'Mudwrestle', 'von Splat', 'Kneecapper', 'the Damp', 'Wobblesworth', 'Trapdoor', 'Oops', 'Barrelroll', 'the Third', 'Sideways', 'Nosebleed', 'Fistbump'];
const BIOS = ['Answered an advert for a florist.', 'References available on request. Please do not request them.', 'Claims to have invented falling over.', 'Previously a door.', 'Works for gold and biscuits.', 'Banned from two leagues and a bakery.', 'Trains exclusively on stairs.', 'Will not discuss the goose incident.'];

/** What each role leans on, used for generation. */
const LEAN: Record<Role, RatingKey[]> = {
  keeper: ['handling', 'toughness'], anchor: ['power', 'toughness'], wing: ['handling', 'accuracy'], runner: ['speed'], striker: ['accuracy', 'power'],
};

export function generate(team: TeamId, role: Role, level: number, rng: Rng, uid: number): SquadMember {
  const base = TEAMS[team].roster.find((a) => a.role === role)!.ratings;
  const ratings = { ...base };
  for (const k of RATING_KEYS) {
    const d = Math.round(rng.bell() * 1.8 + level * 0.35 + (LEAN[role].includes(k) ? 0.4 : -0.5));
    ratings[k] = Math.max(2, Math.min(RATING_CAP - 1, ratings[k] + d));
  }
  return { uid, name: `${rng.pick(FIRST[team])} ${rng.pick(LAST)}`, number: 10 + Math.floor(rng.next() * 89), role, ratings, bio: rng.pick(BIOS), trained: 0, goals: 0, matches: 0 };
}

export const priceOf = (a: AthleteDef) => Math.max(60, Math.round((overall(a) - 38) ** 1.55 / 5) * 10);
export const trainCost = (a: SquadMember) => 40 + a.trained * 30;

export function newCareer(team: TeamId, seed: number): CareerState {
  const squad: SquadMember[] = TEAMS[team].roster.map((a, i) => ({
    ...a, ratings: { ...a.ratings }, uid: i + 1, trained: 0, goals: 0, matches: 0,
  }));
  const s: CareerState = { team, seed, gold: 120, renown: 0, played: 0, won: 0, streak: 0, nextUid: 10, squad, market: [], next: { opponent: 'ironjaw', arena: 'iron-pit' } };
  // New clubs start a little green: everyone a point short in their weakest areas.
  for (const m of squad) for (const k of RATING_KEYS) if (!LEAN[m.role].includes(k)) m.ratings[k] = Math.max(2, m.ratings[k] - 1);
  return refresh(s);
}

/** New opponent and transfer list, derived only from the seed and match count. */
function refresh(s: CareerState): CareerState {
  const rng = new Rng(s.seed + s.played * 104729 + 7);
  const foes = TEAM_IDS.filter((t) => t !== s.team && (s.played === 0 || t !== s.next.opponent));
  const opponent = rng.pick(foes);
  const home = s.played % 2 === 0;
  s.next = { opponent, arena: ARENA_IDS.find((a) => ARENAS[a].home === (home ? s.team : opponent))! };
  s.market = Array.from({ length: 4 }, () => {
    const a = generate(s.team, rng.pick(ROLES), Math.min(4, s.renown / 3), rng, s.nextUid++);
    return { ...a, price: priceOf(a) };
  });
  return s;
}

export function careerDifficulty(s: CareerState): Difficulty { return s.renown < 3 ? 'rookie' : s.renown < 9 ? 'pro' : 'legend'; }
export const tierName = (s: CareerState) => (['Mudlark League', 'Iron Division', 'Grand Siege'] as const)[s.renown < 3 ? 0 : s.renown < 9 ? 1 : 2];

export function careerTeam(s: CareerState): TeamDef { return { ...TEAMS[s.team], roster: s.squad.slice(0, 5) }; }

export interface MatchReward { win: number; goals: number; clean: number; total: number }
export function rewardFor(s: CareerState, mine: number, theirs: number): MatchReward {
  const won = mine > theirs;
  const win = won ? 80 + Math.min(s.renown, 12) * 8 : 30;
  const goals = Math.min(60, mine * 12);
  const clean = theirs <= 6 && won ? 25 : 0;
  return { win, goals, clean, total: win + goals + clean };
}

export function finishCareerMatch(s: CareerState, mine: number, theirs: number, stats: AthleteStats[]): { state: CareerState; reward: MatchReward } {
  const n = structuredClone(s);
  const reward = rewardFor(n, mine, theirs), won = mine > theirs;
  n.gold += reward.total;
  n.played++;
  if (won) { n.won++; n.streak++; n.renown++; } else { n.streak = 0; n.renown = Math.max(0, n.renown - 1); }
  n.squad.slice(0, 5).forEach((m, i) => { m.matches++; m.goals += stats[i]?.goals ?? 0; });
  return { state: refresh(n), reward };
}

export function sign(s: CareerState, uid: number): CareerState | string {
  const a = s.market.find((m) => m.uid === uid);
  if (!a) return 'That athlete has already moved on.';
  if (s.gold < a.price) return `You are ${a.price - s.gold} gold short.`;
  if (s.squad.length >= MAX_SQUAD) return 'The bench is full. Release someone first.';
  const n = structuredClone(s), { price, ...m } = n.market.find((x) => x.uid === uid)!;
  n.gold -= price; n.squad.push(m); n.market = n.market.filter((x) => x.uid !== uid);
  return n;
}
export function train(s: CareerState, uid: number, k: RatingKey): CareerState | string {
  const n = structuredClone(s), m = n.squad.find((x) => x.uid === uid);
  if (!m) return 'No such athlete.';
  if (m.trained >= MAX_TRAINING) return `${m.name} has learned everything they are willing to learn.`;
  if (m.ratings[k] >= RATING_CAP) return 'Already as good as it gets.';
  const c = trainCost(m);
  if (n.gold < c) return `You are ${c - n.gold} gold short.`;
  n.gold -= c; m.trained++; m.ratings[k]++;
  return n;
}
/** Swap a bench player with the starter who plays the same slot. */
export function promote(s: CareerState, uid: number, slot: number): CareerState | string {
  const n = structuredClone(s), i = n.squad.findIndex((m) => m.uid === uid);
  if (i < 0 || slot < 0 || slot > 4) return 'No such athlete.';
  [n.squad[i], n.squad[slot]] = [n.squad[slot]!, n.squad[i]!];
  return n;
}
export function release(s: CareerState, uid: number): CareerState | string {
  const n = structuredClone(s), i = n.squad.findIndex((m) => m.uid === uid);
  if (i < 5) return i < 0 ? 'No such athlete.' : 'Bench them before letting them go.';
  n.gold += Math.round(priceOf(n.squad[i]!) * 0.35);
  n.squad.splice(i, 1);
  return n;
}
