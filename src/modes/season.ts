/** Championship: five-round league, top four to semi-finals, then a final. Pure and serialisable. */
import { ARENAS, ARENA_IDS, type ArenaId } from '../data/arenas';
import { TEAMS, TEAM_IDS, overall, type TeamId } from '../data/teams';
import { Rng } from '../sim/math';
import type { Difficulty } from '../sim/types';

export interface Fixture { home: TeamId; away: TeamId; score: [number, number] | null }
export interface Row { p: number; w: number; l: number; f: number; a: number; pts: number }
export interface SeasonState {
  team: TeamId;
  difficulty: Difficulty;
  halfSeconds: number;
  seed: number;
  round: number;
  stage: 'league' | 'semi' | 'final' | 'done';
  rounds: Fixture[][];
  table: Record<TeamId, Row>;
  champion: TeamId | null;
  eliminated: boolean;
}

/** Circle-method round robin: everyone meets everyone once. */
export function roundRobin(ids: readonly TeamId[]): [TeamId, TeamId][][] {
  const a = [...ids], n = a.length, out: [TeamId, TeamId][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const round: [TeamId, TeamId][] = [];
    for (let i = 0; i < n / 2; i++) {
      const p = a[i]!, q = a[n - 1 - i]!;
      round.push((r + i) % 2 ? [p, q] : [q, p]);
    }
    out.push(round);
    a.splice(1, 0, a.pop()!);
  }
  return out;
}

export function newSeason(team: TeamId, difficulty: Difficulty, halfSeconds: number, seed: number): SeasonState {
  const rng = new Rng(seed);
  const ids = [...TEAM_IDS].map((id) => ({ id, k: rng.next() })).sort((a, b) => a.k - b.k).map((x) => x.id);
  const table = Object.fromEntries(TEAM_IDS.map((id) => [id, { p: 0, w: 0, l: 0, f: 0, a: 0, pts: 0 }])) as Record<TeamId, Row>;
  return {
    team, difficulty, halfSeconds, seed, round: 0, stage: 'league', table, champion: null, eliminated: false,
    rounds: roundRobin(ids).map((r) => r.map(([home, away]) => ({ home, away, score: null }))),
  };
}

export function standings(s: SeasonState): TeamId[] {
  return [...TEAM_IDS].sort((x, y) => {
    const a = s.table[x], b = s.table[y];
    return b.pts - a.pts || (b.f - b.a) - (a.f - a.a) || b.f - a.f || x.localeCompare(y);
  });
}

export const currentRound = (s: SeasonState): Fixture[] => s.rounds[s.round] ?? [];
export const myFixture = (s: SeasonState): Fixture | null =>
  currentRound(s).find((f) => f.score === null && (f.home === s.team || f.away === s.team)) ?? null;
export const venueFor = (f: Fixture): ArenaId => ARENA_IDS.find((a) => ARENAS[a].home === f.home)!;

/** Plausible off-screen result, nudged by real squad strength. */
export function simulate(home: TeamId, away: TeamId, rng: Rng): [number, number] {
  const str = (id: TeamId) => TEAMS[id].roster.reduce((n, a) => n + overall(a), 0) / 5;
  const edge = (str(home) - str(away)) * 0.08 + 0.6;
  const pts = (bias: number) => Math.max(0, Math.round((rng.bell() * 6 + 12 + bias) / 1)) ;
  const s: [number, number] = [pts(edge), pts(-edge)];
  for (const i of [0, 1] as const) if (s[i] === 1) s[i] = 2; // one point is unscorable
  if (s[0] === s[1]) s[rng.chance(0.5 + edge * 0.05) ? 0 : 1] += 2;
  return s;
}

function book(s: SeasonState, f: Fixture, score: [number, number]) {
  f.score = score;
  if (s.stage !== 'league') return;
  const h = s.table[f.home], a = s.table[f.away];
  h.p++; a.p++; h.f += score[0]; h.a += score[1]; a.f += score[1]; a.a += score[0];
  const [w, l] = score[0] > score[1] ? [h, a] : [a, h];
  w.w++; w.pts += 3; l.l++;
}
const winnerOf = (f: Fixture) => (f.score![0] > f.score![1] ? f.home : f.away);

/** Record the player's result, play out the rest of the round and move on. */
export function finishRound(s: SeasonState, mine: [number, number] | null): SeasonState {
  const n = structuredClone(s);
  const rng = new Rng(n.seed + n.round * 7717 + 13);
  const my = myFixture(n);
  if (my && mine) book(n, my, mine);
  for (const f of currentRound(n)) if (f.score === null) book(n, f, simulate(f.home, f.away, rng));
  n.round++;
  if (n.stage === 'league' && n.round >= 5) {
    const t = standings(n);
    n.stage = 'semi';
    n.rounds.push([{ home: t[0]!, away: t[3]!, score: null }, { home: t[1]!, away: t[2]!, score: null }]);
    n.eliminated = !t.slice(0, 4).includes(n.team);
  } else if (n.stage === 'semi') {
    const [a, b] = n.rounds[n.round - 1]!.map(winnerOf) as [TeamId, TeamId];
    n.stage = 'final';
    n.rounds.push([{ home: a, away: b, score: null }]);
    n.eliminated = n.team !== a && n.team !== b;
  } else if (n.stage === 'final') {
    n.champion = winnerOf(n.rounds[n.round - 1]![0]!);
    n.stage = 'done';
  }
  return n;
}
