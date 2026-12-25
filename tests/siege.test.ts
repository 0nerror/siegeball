import { describe, expect, it } from 'vitest';
import { TEAMS } from '../src/data/teams';
import { DT, PITCH, SIEGE } from '../src/sim/constants';
import { Fortress } from '../src/sim/fortress';
import { Match } from '../src/sim/match';
import { Rng } from '../src/sim/math';
import { other } from '../src/sim/rules';
import { emptyPad, type SimEvent } from '../src/sim/types';
import { makeMatch, runUntil, toPlay } from './helpers';

const siege = (over = {}) => { const m = makeMatch({ rules: 'siege', ...over }); toPlay(m); return m; };
/** Send everybody far away so nothing interferes with a scripted throw. */
const clear = (m: ReturnType<typeof siege>) => m.athletes.forEach((a, i) => { a.pos.x = i % 2 ? 13 : -13; a.pos.z = i - 5; a.state = 'down'; a.t = 0; a.dur = 99; });
function hurl(m: ReturnType<typeof siege>, target: number, who = 4) {
  const p = m.targetPoint(0, target), b = m.ball;
  m.gift(who); // sets possession, then becomes a throw
  b.holder = -1; b.mode = 'shot'; b.hot = true; b.thrower = who; b.tried = 0; b.banks = 0;
  b.pos = { x: p.x, y: p.y, z: p.z + 6 }; b.prev = { ...b.pos }; b.vel = { x: 0, y: 1.5, z: -24 };
}
const steps = (m: ReturnType<typeof siege>, sec: number) => { const e: SimEvent[] = []; for (let t = 0; t < sec; t += DT) { m.step([null, null]); e.push(...m.drain()); } return e; };

describe('siege rules', () => {
  it('breaks a ward only on a real hit, and rebounds the stone', () => {
    const m = siege(); clear(m); hurl(m, 0);
    const ev = steps(m, 0.4);
    expect(ev.filter((e) => e.type === 'seal')).toHaveLength(1);
    expect(m.forts[1].seals.map((s) => s.alive)).toEqual([false, true, true]);
    expect(m.ball.vel.z).toBeGreaterThan(0);
    expect(m.score).toEqual([0, 0]);
    expect(m.athletes[4]!.stats.seals).toBe(1);
  });
  it('a slow or dropped stone does nothing to a ward', () => {
    const m = siege(); clear(m); hurl(m, 1); m.ball.hot = false; m.ball.mode = 'free';
    steps(m, 0.4);
    expect(m.forts[1].standing).toBe(3);
  });
  it('any two broken wards open the gate for nine seconds, then it closes with one repair', () => {
    for (const pair of [[0, 1], [0, 2], [1, 2]] as const) {
      const m = siege(); clear(m);
      hurl(m, pair[0]); steps(m, 0.4); expect(m.forts[1].open).toBe(false);
      clear(m); hurl(m, pair[1]);
      const ev = steps(m, 0.4);
      expect(ev.some((e) => e.type === 'gateopen' && e.side === 1)).toBe(true);
      expect(m.forts[1].left).toBeGreaterThan(SIEGE.window - 0.5);
      clear(m);
      const later = steps(m, SIEGE.window + 0.2);
      expect(later.some((e) => e.type === 'gatewarn')).toBe(true);
      expect(later.some((e) => e.type === 'gateclose')).toBe(true);
      expect(m.forts[1].standing).toBe(2);
    }
  });
  it('rejects the stone at a closed gate and scores one breach through an open one', () => {
    const m = siege(); clear(m); m.forts[1].seals[1]!.alive = false; hurl(m, 4);
    expect(steps(m, 0.5).some((e) => e.type === 'reject')).toBe(true);
    expect(m.score).toEqual([0, 0]);
    clear(m); m.forts[1].break(m.forts[1].seals[0]!); hurl(m, 4);
    expect(steps(m, 0.5).some((e) => e.type === 'goal' && e.side === 0 && e.points === 1)).toBe(true);
    expect(m.score).toEqual([1, 0]);
    steps(m, 5);
    expect(m.forts.every((f) => f.standing === 3 && !f.open)).toBe(true);
  });
  it('repels a carried stone at the ward ring but lets free runners in', () => {
    const m = siege({ humans: [true, false], autoSwitch: false }), a = m.athletes[m.controlled[0]]!;
    m.athletes.forEach((o) => { if (o !== a) m.out.add(o.id); });
    a.pos.x = 0; a.pos.z = -8; m.gift(a.id);
    const pad = { ...emptyPad(), x: 1 };
    let nearest = 99, repelled = false;
    for (let i = 0; i < 110; i++) { m.step([pad, null]); if (m.hasBall(a)) nearest = Math.min(nearest, Math.hypot(a.pos.x, a.pos.z + PITCH.halfLength)); repelled ||= m.drain().some((e) => e.type === 'repel'); }
    expect(nearest).toBeGreaterThan(SIEGE.zone - 0.01);
    expect(repelled).toBe(true);
    m.ball.holder = -1; m.ball.mode = 'free'; m.ball.pos.x = 12; m.ball.pos.z = 15;
    for (let i = 0; i < 90; i++) m.step([pad, null]);
    expect(Math.hypot(a.pos.x, a.pos.z + PITCH.halfLength)).toBeLessThan(SIEGE.zone - 2);
  });
  it('bursts out of the hands after the hold limit', () => {
    const m = siege({ humans: [true, false], autoSwitch: false }), a = m.athletes[m.controlled[0]]!;
    m.athletes.forEach((o) => { if (o !== a) m.out.add(o.id); });
    m.gift(a.id);
    const ev: SimEvent[] = []; let t = 0;
    while (m.hasBall(a) && t < 6) { m.step([emptyPad(), null]); ev.push(...m.drain()); t += DT; }
    expect(t).toBeGreaterThan(3.8); expect(t).toBeLessThan(4.2);
    expect(ev.some((e) => e.type === 'overload')).toBe(true);
  });
  it('a stone shell absorbs one hit but not a rocket', () => {
    const m = siege(); clear(m); m.forts[1].seals[0]!.shieldUntil = m.now + 5; hurl(m, 0);
    expect(steps(m, 0.4).some((e) => e.type === 'shielded')).toBe(true);
    expect(m.forts[1].standing).toBe(3);
    clear(m); m.forts[1].seals[0]!.shieldUntil = m.now + 5; hurl(m, 0); m.ball.rocket = true;
    steps(m, 0.4);
    expect(m.forts[1].standing).toBe(2);
  });
  it('repairs are seeded', () => {
    const roll = (s: number) => { const f = new Fortress(0); f.break(f.seals[0]!); f.break(f.seals[2]!); return f.repair(new Rng(s))!.index; };
    for (let s = 1; s < 6; s++) expect(roll(s)).toBe(roll(s));
    expect(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(roll)).size).toBe(2);
  });
  it('sudden death ends on one breach, and the gates jam open after a minute', () => {
    const m = siege({ halfSeconds: 20 });
    m.period = 3; m.score[0] = m.score[1] = 1; m.overtimeT = SIEGE.jamAfter;
    const ev = runUntil(m, (x) => x.phase === 'finished', 300);
    expect(ev.some((e) => e.type === 'gatesjam')).toBe(true);
    expect(Math.abs(m.score[0] - m.score[1])).toBe(1);
  });
  it('first-to-three ends early and matches are deterministic', () => {
    const run = () => { const m = makeMatch({ rules: 'siege', difficulty: 'legend', firstTo: 1, seed: 21 }); runUntil(m, (x) => x.phase === 'finished'); return m; };
    const a = run(), b = run();
    expect(a.score).toEqual(b.score); expect(a.now).toBe(b.now);
    expect(Math.max(...a.score)).toBe(1);
  });
  it('every AI match finishes with somebody ahead, wards broken and gates opened', () => {
    for (let k = 0; k < 6; k++) {
      const m = makeMatch({ rules: 'siege', seed: 60 + k, halfSeconds: 90, home: 'redhorn', away: 'scrapheap' });
      const ev = runUntil(m, (x) => x.phase === 'finished');
      expect(m.winner).not.toBeNull();
      expect(ev.filter((e) => e.type === 'seal').length).toBeGreaterThan(3);
      expect(ev.some((e) => e.type === 'gateopen')).toBe(true);
    }
  });
});

describe('a player\'s team mates', () => {
  /** The person at the pad does nothing at all and is left out of every count. Rates are per defender per minute of defending. */
  const idle = () => {
    const gap = [0, 0], marking = [0, 0], swings = [0, 0], time = [0, 0]; let chasing = 0, loose = 0;
    for (const seed of [3, 11, 27, 42, 58, 73]) {
      const m = new Match({ teams: [TEAMS.ironjaw, TEAMS.ironjaw], humans: [true, false], difficulty: 'pro', halfSeconds: 90, hazard: null, seed, rules: 'siege' });
      for (let i = 0; i < 60 * 180 && m.phase !== 'finished'; i++) {
        m.step([emptyPad(), null]);
        const me = m.controlled[0]!, poss = m.inPossession;
        for (const e of m.drain()) if (e.type === 'windup' && e.who !== me && poss === other(m.athletes[e.who]!.side)) swings[other(poss)]!++;
        if (m.phase !== 'play') continue;
        if (poss === null) { loose++; if (m.side(0).some((a) => a.id !== me && m.brains[0].jobOf(a) === 'chase')) chasing++; continue; }
        const d = other(poss), minds = (m.brains[d] as unknown as { minds: { mark: number }[] }).minds;
        for (const a of m.side(d)) {
          if (a.id === me || a.role === 'keeper') continue;
          time[d]! += DT / 60;
          // The computer's anchor never marks anybody, so anchors are left out to compare like with like.
          if (m.brains[d].jobOf(a) !== 'mark' || a.role === 'anchor') continue;
          const o = m.athletes[minds[a.slot]!.mark]!;
          marking[d]!++; gap[d]! += Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z);
        }
      }
    }
    return { gap: gap.map((g, i) => g / marking[i]!), swings: swings.map((x, i) => x / time[i]!), chasing: chasing / loose };
  };
  const r = idle();
  it('go for a loose stone without waiting for the player', () => { expect(r.chasing).toBeGreaterThan(0.95); });
  it('mark as tightly as the computer\'s team', () => { expect(r.gap[0]!).toBeLessThan(r.gap[1]! * 1.2); });
  it('tackle as readily as the computer\'s team when defending', () => { expect(r.swings[0]!).toBeGreaterThan(r.swings[1]! * 0.85); });
});
