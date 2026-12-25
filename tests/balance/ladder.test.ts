import { test } from 'vitest';
import { TEAM_IDS } from '../../src/data/teams';
import { SKILL } from '../../src/sim/ai';
import type { Difficulty } from '../../src/sim/types';
import { makeMatch, runUntil } from '../helpers';

/** Same rules and same athletes, different brains: how often does the sharper side win? */
test('skill ladder', () => {
  for (const [hi, lo] of [['pro', 'rookie'], ['legend', 'pro'], ['legend', 'rookie']] as [Difficulty, Difficulty][]) {
    let won = 0, n = 0, f = 0, a = 0;
    for (let i = 0; i < 36; i++) {
      const side = i % 2, home = TEAM_IDS[i % 6]!, away = TEAM_IDS[(i + 1 + (Math.floor(i / 6) % 5)) % 6]!;
      const m = makeMatch({ rules: 'siege', home, away, seed: 4001 + i * 31 });
      const brains = m.brains as unknown as { skill: unknown }[];
      brains[side]!.skill = SKILL[hi]; brains[1 - side]!.skill = SKILL[lo];
      runUntil(m, (x) => x.phase === 'finished', 1500);
      n++; won += m.winner === side ? 1 : 0; f += m.score[side]!; a += m.score[1 - side]!;
    }
    console.log(`LADDER ${hi} beats ${lo} ${won}/${n}, ${(f / n).toFixed(1)} to ${(a / n).toFixed(1)}`);
  }
}, 300000);
