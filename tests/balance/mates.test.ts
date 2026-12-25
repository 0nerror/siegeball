/** Do a person's four team mates work as hard as the computer's team? Counts per athlete per minute, goalkeepers left out. */
import { it } from 'vitest';
import { TEAMS, TEAM_IDS } from '../../src/data/teams';
import { Match } from '../../src/sim/match';
import { Rng } from '../../src/sim/math';
import type { Difficulty } from '../../src/sim/types';
import { novice } from './novice';

it('team mates', () => {
  const d = (process.env.DIFF as Difficulty) ?? 'pro', n = +(process.env.N ?? 24), still = process.env.STILL === '1';
  const T = [0, 1].map(() => ({ def: 0, off: 0, loose: 0, tackle: 0, hit: 0, steal: 0, block: 0, near: 0, free: 0, freeN: 0, chase: 0 }));
  let w = 0, f = 0, a = 0;
  for (let k = 0; k < n; k++) {
    const m = new Match({ teams: [TEAMS[TEAM_IDS[k % 6]!], TEAMS[TEAM_IDS[(k + 1 + (k % 5)) % 6]!]], humans: [true, false], difficulty: d, halfSeconds: 120, hazard: null, seed: 100 + k, rules: 'siege' });
    const bot = novice(m, new Rng(k + 1), 14), was = m.athletes.map((x) => x.state);
    for (let i = 0; i < 60 * 900 && m.phase !== 'finished'; i++) {
      const pad = bot(i); if (still && !m.hasBall(m.athletes[m.controlled[0]]!)) { pad.x = pad.y = 0; pad.tackle = pad.switch = false; }
      m.step([pad, null]); const me = m.controlled[0], poss = m.inPossession;
      for (const e of m.drain()) if (e.type === 'hit' && e.who !== me) { const t = T[m.athletes[e.who]!.side]!; t.hit++; if (e.dislodged) t.steal++; else if (poss === m.athletes[e.who]!.side) t.block++; }
      if (m.phase !== 'play') continue;
      for (const x of m.athletes) {
        const t = T[x.side]!; if (x.role === 'keeper' || x.id === me) continue;
        if (x.state === 'windup' && was[x.id] !== 'windup') t.tackle++;
        if (poss === null) { t.loose++; if (Math.hypot(x.vx, x.vz) > 3 && (m.ball.pos.x - x.pos.x) * x.vx + (m.ball.pos.z - x.pos.z) * x.vz > 0) t.chase++; } else if (poss === x.side) t.off++; else t.def++;
      }
      // How often is an attacker without the stone left with nobody within 3.5 m?
      if (poss !== null && i % 6 === 0) for (const o of m.side(poss)) if (o.role !== 'keeper' && o.state !== 'down' && !m.hasBall(o)) { const t = T[1 - poss]!; t.freeN++; if (!m.side((1 - poss) as 0 | 1).some((x) => x.id !== me && x.state !== 'down' && Math.hypot(x.pos.x - o.pos.x, x.pos.z - o.pos.z) < 3.5)) t.free++; }
      m.athletes.forEach((x) => { was[x.id] = x.state; });
    }
    f += m.score[0]; a += m.score[1]; if (m.winner === 0) w++;
  }
  const per = (x: number, s: number) => (x / (s / 3600)).toFixed(1);
  T.forEach((t, s) => { const all = t.def + t.off + t.loose; process.stderr.write(`${s ? 'COMPUTER ' : 'TEAMMATES'} tackles ${per(t.tackle, all)} hits ${per(t.hit, all)} steals ${per(t.steal, t.def)} blocks ${per(t.block, t.off)} | rivals left free ${(100 * t.free / t.freeN).toFixed(0)}% | going for loose stone ${(100 * t.chase / t.loose).toFixed(0)}%\n`); });
  process.stderr.write(`${d}${still ? ' standing still' : ''}: player wins ${w}/${n}, ${(f / n).toFixed(1)} to ${(a / n).toFixed(1)}\n`);
}, 300000);
