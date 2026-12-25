/** How hard is it for a person? A plain bot plays through the pad with delayed reactions. */
import { it } from 'vitest';
import { TEAMS, TEAM_IDS } from '../../src/data/teams';
import { Match } from '../../src/sim/match';
import { Rng } from '../../src/sim/math';
import type { Difficulty, Rules } from '../../src/sim/types';
import { novice } from './novice';

const RULES = (process.env.RULES as Rules) ?? 'siege';
it('novice results', () => {
  for (const d of ['rookie', 'pro', 'legend'] as Difficulty[]) {
    let w = 0, f = 0, a = 0; const n = 24;
    for (let k = 0; k < n; k++) {
      const m = new Match({ teams: [TEAMS[TEAM_IDS[k % 6]!], TEAMS[TEAM_IDS[(k + 1 + (k % 5)) % 6]!]], humans: [true, false], difficulty: d, halfSeconds: 120, hazard: null, seed: 100 + k, rules: RULES });
      const bot = novice(m, new Rng(k + 1), 14);
      for (let i = 0; i < 60 * 900 && m.phase !== 'finished'; i++) { m.step([bot(i), null]); m.drain(); }
      f += m.score[0]; a += m.score[1]; if (m.winner === 0) w++;
    }
    process.stderr.write(`HUMAN ${d}: wins ${w}/${n}, for ${(f / n).toFixed(1)}, against ${(a / n).toFixed(1)}\n`);
  }
}, 60000);
