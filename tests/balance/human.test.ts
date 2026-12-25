/** How hard is it for a person? A plain bot plays through the pad with delayed reactions. */
import { it } from 'vitest';
import { TEAMS, TEAM_IDS } from '../../src/data/teams';
import { Match } from '../../src/sim/match';
import { Rng } from '../../src/sim/math';
import { emptyPad, type Difficulty, type PadState, type Rules } from '../../src/sim/types';

/** Sees the world `delay` steps late and only does obvious things. */
function novice(m: Match, rng: Rng, delay: number) {
  const seen: { x: number; z: number; holder: number }[] = [];
  let hold = '', until = 0, passAt = 0;
  return (i: number): PadState => {
    seen.push({ x: m.ball.pos.x, z: m.ball.pos.z, holder: m.ball.holder });
    const s = seen[Math.max(0, i - delay)]!, p = emptyPad(), me = m.athletes[m.controlled[0]]!;
    const go = (x: number, z: number) => { const dx = x - me.pos.x, dz = z - me.pos.z, d = Math.hypot(dx, dz) || 1; p.y = dx / d; p.x = -dz / d; return d; };
    if (m.hasBall(me)) {
      const near = m.side(1).some((f) => f.state !== 'down' && Math.hypot(f.pos.x - me.pos.x, f.pos.z - me.pos.z) < 2.8);
      const dist = me.pos.z + 21;
      if (hold !== 'shot' && dist < (m.siege ? 13 : 11) && i > until) { hold = 'shot'; until = i + 60 * rng.range(0.4, 0.65); }
      if (hold === 'shot') { p.shoot = i < until; p.y = rng.chance(0.5) ? 0.6 : -0.6; if (i >= until) { hold = ''; until = i + 60; } }
      else { go(me.pos.x * 0.7, -21); p.sprint = me.stamina > 0.4; if (near && i > passAt) { p.pass = i % 6 < 3; if (!p.pass) passAt = i + 50; } }
      p.special = m.canSpecial(me) && rng.chance(0.02);
    } else {
      hold = '';
      const d = go(s.x, s.z);
      p.sprint = d > 4 && me.stamina > 0.4;
      const foe = s.holder >= 5 ? m.athletes[s.holder]! : null;
      if (foe && Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) < 2.2 && rng.chance(0.12)) p.tackle = true;
      p.special = m.canSpecial(me) && rng.chance(0.004);
      if (rng.chance(0.003)) p.switch = true;
    }
    return p;
  };
}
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
