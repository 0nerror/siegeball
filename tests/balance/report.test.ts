import { writeFileSync } from 'node:fs';
import { test } from 'vitest';
import { ARENAS } from '../../src/data/arenas';
import { TEAM_IDS } from '../../src/data/teams';
import type { Difficulty, Rules } from '../../src/sim/types';
import { makeMatch, runUntil } from '../helpers';

/** One shard of the round robin; scripts/balance.mjs runs several at once and totals them. */
const SHARD = Number(process.env.SHARD ?? 0), SHARDS = Number(process.env.SHARDS ?? 1), N = Number(process.env.N ?? 2);

test('round robin shard', () => {
  const rows: unknown[] = [];
  let n = 0;
  for (let i = 0; i < N; i++) for (const h of TEAM_IDS) for (const a of TEAM_IDS) {
    if (h === a || n++ % SHARDS !== SHARD) continue;
    const m = makeMatch({
      rules: (process.env.RULES as Rules) ?? 'siege', home: h, away: a, seed: 7919 * i + n, hazard: Object.values(ARENAS)[(n + i) % 6]!.hazard.id,
      difficulty: (process.env.DIFF as Difficulty) ?? 'pro',
    });
    const ev: Record<string, number> = {};
    let open = false;
    for (const e of runUntil(m, (x) => x.phase === 'finished', 1500)) {
      if (e.type === 'gateopen') open = true;
      else if (e.type === 'gateclose' || e.type === 'goal') open = false;
      else if (open && ['shot', 'save', 'block', 'miss', 'post', 'hit', 'intercept', 'pass'].includes(e.type)) ev[`OPEN.${e.type}`] = (ev[`OPEN.${e.type}`] ?? 0) + 1;
      if (e.type === 'hit' && e.dislodged) ev.dislodge = (ev.dislodge ?? 0) + 1;
      const k = e.type === 'goal' ? `goal${e.own ? 'own' : e.rocket ? 'rocket' : e.points}` : e.type;
      ev[k] = (ev[k] ?? 0) + 1;
    }
    if (process.env.TRACE && rows.length < 1) process.stderr.write(JSON.stringify(ev) + '\n');
    rows.push({ h, a, s: m.score, w: m.winner, ot: m.period === 3, len: m.now, ev });
  }
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows));
});
