import type { HazardId } from '../src/data/arenas';
import { TEAMS, type TeamId } from '../src/data/teams';
import { Match, type MatchConfig } from '../src/sim/match';
import type { SimEvent } from '../src/sim/types';

export function makeMatch(over: Partial<Omit<MatchConfig, 'teams'>> & { home?: TeamId; away?: TeamId } = {}): Match {
  const { home = 'ironjaw', away = 'stonewall', ...rest } = over;
  return new Match({
    teams: [TEAMS[home], TEAMS[away]], humans: [false, false], difficulty: 'pro',
    halfSeconds: 180, hazard: null as HazardId | null, seed: 7, rules: 'classic', ...rest,
  });
}

/** Step until the predicate holds or time runs out. Returns every event seen. */
export function runUntil(m: Match, done: (m: Match) => boolean, maxSeconds = 1200): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < maxSeconds * 60 && !done(m); i++) { m.step([null, null]); seen.push(...m.drain()); }
  return seen;
}
export const toPlay = (m: Match) => runUntil(m, (x) => x.phase === 'play', 10);
