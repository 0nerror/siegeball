import { describe, expect, it } from 'vitest';
import { ARENAS } from '../src/data/arenas';
import { BALL, MOMENTUM, PHASE, PITCH, TACKLE } from '../src/sim/constants';
import { TEAMS } from '../src/data/teams';
import { Match } from '../src/sim/match';
import { attackDir } from '../src/sim/rules';
import { emptyPad, type PadState, type SimEvent } from '../src/sim/types';
import { makeMatch, runUntil, toPlay } from './helpers';

/** Freeze every athlete except those listed by knocking them out of the play area list. */
function only(m: Match, ...ids: number[]) { for (const a of m.athletes) if (!ids.includes(a.id)) m.out.add(a.id); }
function drive(m: Match, pad: Partial<PadState>, seconds: number, side: 0 | 1 = 0): SimEvent[] {
  const seen: SimEvent[] = [];
  const p = { ...emptyPad(), ...pad };
  for (let i = 0; i < seconds * 60; i++) { m.step(side === 0 ? [p, null] : [null, p]); seen.push(...m.drain()); }
  return seen;
}
const types = (e: SimEvent[]) => e.map((x) => x.type);

describe('match flow', () => {
  it('runs warmup, play, halftime and a result', () => {
    const m = makeMatch({ halfSeconds: 40 });
    expect(m.phase).toBe('warmup');
    const ev = runUntil(m, (x) => x.phase === 'finished', 900);
    expect(m.phase).toBe('finished');
    expect(m.winner).toBe(m.score[0] > m.score[1] ? 0 : 1);
    expect(ev.filter((e) => e.type === 'whistle').map((e) => (e as { kind: string }).kind)).toContain('half');
  });

  it('is deterministic for a given seed', () => {
    const run = () => { const m = makeMatch({ halfSeconds: 45, seed: 99 }); runUntil(m, (x) => x.phase === 'finished'); return [m.score, m.now, m.ball.pos]; };
    expect(run()).toEqual(run());
  });

  it('pauses the clock through a goal and the reset', () => {
    const m = makeMatch();
    toPlay(m);
    only(m, 4);
    m.gift(4);
    const a = m.athletes[4]!;
    m.ball.holder = -1; m.ball.mode = 'shot'; m.ball.thrower = 4;
    m.ball.releaseX = 0; m.ball.releaseZ = -15;
    m.ball.pos = { x: 0, y: 2, z: -19 }; m.ball.vel = { x: 0, y: 1, z: -20 };
    a.noCatchUntil = m.now + 5;
    runUntil(m, (x) => x.phase === 'goal', 2);
    expect(m.phase).toBe('goal');
    expect(m.score).toEqual([2, 0]);
    const clock = m.clock;
    runUntil(m, (x) => x.phase === 'play', PHASE.goal + PHASE.warmup + 1);
    expect(m.phase).toBe('play');
    expect(m.clock).toBe(clock);
    // Everybody is back on their own half and the stone is at midfield.
    expect(Math.abs(m.ball.pos.z)).toBeLessThan(0.5);
    for (const p of m.active) expect(p.pos.z * attackDir(p.side)).toBeLessThan(0);
  });

  it('scores 3 from beyond the arc and credits the defender\'s own goal as 2', () => {
    const shoot = (side: 0 | 1, thrower: number, rz: number) => {
      const m = makeMatch(); toPlay(m); only(m, thrower);
      const d = attackDir(side);
      Object.assign(m.ball, { mode: 'shot', holder: -1, thrower, releaseX: 0, releaseZ: rz, pos: { x: 0, y: 2, z: 19 * d }, vel: { x: 0, y: 1, z: 22 * d } });
      m.athletes[thrower]!.noCatchUntil = m.now + 9;
      const ev = runUntil(m, (x) => x.phase === 'goal', 2);
      return { score: m.score, goal: ev.find((e) => e.type === 'goal') as Extract<SimEvent, { type: 'goal' }> };
    };
    expect(shoot(0, 4, -5).score).toEqual([3, 0]);
    const own = shoot(1, 1, 10);
    expect(own.score).toEqual([0, 2]);
    expect(own.goal.own).toBe(true);
  });

  it('lets a shot in the air beat the buzzer, then ends the period without another kickoff', () => {
    const m = makeMatch({ halfSeconds: 30 });
    toPlay(m);
    only(m, 4);
    m.clock = 0.05;
    m.athletes[4]!.noCatchUntil = m.now + 9;
    Object.assign(m.ball, { mode: 'shot', holder: -1, thrower: 4, releaseX: 0, releaseZ: 0, pos: { x: 0, y: 2.4, z: -14 }, vel: { x: 0, y: 2.2, z: -20 } });
    const ev = runUntil(m, (x) => x.phase === 'halftime', 8);
    const g = ev.find((e) => e.type === 'goal') as Extract<SimEvent, { type: 'goal' }>;
    expect(g.buzzer).toBe(true);
    expect(types(ev)).not.toContain('kickoff');
    expect(m.period).toBe(2);
  });

  it('plays sudden death when level and stops at the first goal', () => {
    const m = makeMatch({ halfSeconds: 30, seed: 3 });
    toPlay(m);
    m.period = 2; m.clock = 0.01; m.score[0] = m.score[1] = 6; m.ball.mode = 'free';
    runUntil(m, (x) => x.period === 3 && x.phase === 'play', 12);
    expect(m.period).toBe(3);
    const ev = runUntil(m, (x) => x.phase === 'finished', 600);
    expect(ev.filter((e) => e.type === 'goal')).toHaveLength(1);
    expect(m.score[0]).not.toBe(m.score[1]);
  });

  it('keeps every athlete and the stone in bounds in every arena', () => {
    for (const arena of Object.values(ARENAS)) {
      const m = makeMatch({ hazard: arena.hazard.id, halfSeconds: 60, seed: 21 });
      const bad: string[] = [];
      runUntil(m, (x) => {
        for (const a of x.active) {
          if (!(Math.abs(a.pos.x) <= PITCH.halfWidth + 0.01 && Math.abs(a.pos.z) <= PITCH.halfLength + 0.01 && Number.isFinite(a.pos.y))) bad.push(`${arena.id} athlete ${a.id} ${JSON.stringify(a.pos)}`);
        }
        const b = x.ball.pos;
        if (!(Math.abs(b.z) <= PITCH.halfLength + 2 && Math.abs(b.x) <= PITCH.halfWidth && b.y >= BALL.radius - 0.01)) bad.push(`${arena.id} ball ${JSON.stringify(b)}`);
        return x.phase === 'finished';
      });
      expect(bad.slice(0, 5)).toEqual([]);
      expect(m.phase).toBe('finished');
    }
  });
});

describe('possession', () => {
  it('goes free, held, pass, held and switches the human to the receiver', () => {
    const m = makeMatch({ humans: [true, false] });
    toPlay(m);
    only(m, 4, 3);
    m.gift(4);
    m.athletes[3]!.pos.x = 5; m.athletes[3]!.pos.z = m.athletes[4]!.pos.z;
    expect(m.controlled[0]).toBe(4);
    drive(m, { y: 1, pass: true }, 0.05);
    drive(m, { y: 1 }, 0.05);
    expect(m.ball.mode).toBe('pass');
    expect(m.controlled[0]).toBe(3);
    const ev = drive(m, {}, 1.5);
    expect(types(ev)).toContain('complete');
    expect(m.ball.holder).toBe(3);
  });

  it('lobs when pass is held', () => {
    const m = makeMatch({ humans: [true, false] });
    toPlay(m); only(m, 4, 3); m.gift(4);
    const ev = drive(m, { pass: true }, 0.4);
    expect(ev.find((e) => e.type === 'pass')).toMatchObject({ lob: true });
  });

  it('charges a shot and only fires on release', () => {
    const m = makeMatch({ humans: [true, false] });
    toPlay(m); only(m, 4); m.gift(4);
    drive(m, { shoot: true }, 0.4);
    expect(m.athletes[4]!.state).toBe('charge');
    expect(m.athletes[4]!.charge).toBeGreaterThan(0.5);
    const ev = drive(m, {}, 0.1);
    expect(types(ev)).toContain('shot');
    expect(m.ball.mode).toBe('shot');
  });
});

describe('contact', () => {
  function duel(seed = 1) {
    const m = makeMatch({ humans: [true, false], home: 'redhorn', away: 'scrapheap', seed });
    toPlay(m); only(m, 4, 9); m.controlled[0] = 4;
    const a = m.athletes[4]!, o = m.athletes[9]!;
    a.pos = { x: 0, y: 0, z: 0 }; o.pos = { x: 0, y: 0, z: -1.9 }; a.facing = Math.PI;
    return { m, a, o };
  }
  it('dislodges the stone and staggers the carrier', () => {
    const { m, o } = duel();
    m.gift(9);
    const ev = drive(m, { tackle: true }, 0.4);
    expect(types(ev)).toContain('hit');
    expect(m.ball.holder).not.toBe(9);
    expect(['stagger', 'move']).toContain(o.state);
  });
  it('knocks out at zero grit and always lets the athlete back up', () => {
    const { m, o } = duel();
    o.grit = 5;
    const ev = drive(m, { tackle: true }, 0.4);
    expect(types(ev)).toContain('knockout');
    expect(o.state).toBe('down');
    drive(m, {}, TACKLE.knockout + 0.1);
    expect(o.state).not.toBe('down');
    expect(o.grit).toBeGreaterThan(0);
    expect(o.safeUntil).toBeGreaterThan(m.now);
  });
  it('punishes a miss with recovery time', () => {
    const { m, a, o } = duel();
    o.pos.z = 15;
    const ev = drive(m, { tackle: true }, 0.45);
    expect(types(ev)).toContain('whiff');
    expect(a.state).toBe('recover');
  });
  it('moves human control away from a floored athlete', () => {
    const m = makeMatch({ humans: [true, false] });
    toPlay(m);
    const a = m.athletes[4]!;
    m.controlled[0] = 4; a.state = 'down'; a.dur = 4; a.t = 0;
    drive(m, {}, 0.8);
    expect(m.controlled[0]).not.toBe(4);
  });
});

describe('momentum and specials', () => {
  it('cannot be farmed by tackling', () => {
    const m = makeMatch({ humans: [true, false], home: 'redhorn', away: 'scrapheap' });
    toPlay(m); only(m, 4, 9);
    for (let i = 0; i < 12; i++) {
      const a = m.athletes[4]!, o = m.athletes[9]!;
      a.pos = { x: 0, y: 0, z: 0 }; o.pos = { x: 0, y: 0, z: -1.8 }; o.safeUntil = 0; o.state = 'move'; o.grit = 200; a.state = 'move';
      a.facing = Math.PI; m.controlled[0] = 4;
      m.gift(9);
      drive(m, { tackle: true }, 0.35); drive(m, {}, 0.3);
    }
    expect(m.momentum[0]).toBeLessThan(MOMENTUM.steal * 3);
  });
  it('caps, announces once, and is spent by the special', () => {
    const m = makeMatch({ humans: [true, false] });
    toPlay(m);
    m.addMomentum(0, 500); m.addMomentum(0, 500);
    expect(m.momentum[0]).toBe(MOMENTUM.max);
    expect(m.drain().filter((e) => e.type === 'momentum')).toHaveLength(1);
    const ev = drive(m, { special: true }, 0.1);
    expect(types(ev)).toContain('special');
    expect(m.momentum[0]).toBeLessThan(MOMENTUM.max);
  });
  it('allows one special per side at a time, and Rocket Toss needs the stone', () => {
    const m = makeMatch({ home: 'scrapheap' });
    toPlay(m); m.momentum[0] = 100;
    const a = m.athletes[4]!;
    if (m.ball.holder === 4) m.ball.holder = -1;
    expect(m.canSpecial(a)).toBe(false);
    m.gift(4);
    expect(m.canSpecial(a)).toBe(true);
    m.athletes[3]!.special = 'rocket';
    expect(m.canSpecial(a)).toBe(false);
  });
});

describe('AI roles', () => {
  it('never assigns more than one chaser and one presser per side', () => {
    const m = makeMatch({ halfSeconds: 60, seed: 5 });
    let sawChase = 0, sawPress = 0;
    runUntil(m, (x) => {
      if (x.phase === 'play') for (const b of x.brains) {
        const jobs = b.minds.map((k) => k.job);
        const chase = jobs.filter((j) => j === 'chase').length, press = jobs.filter((j) => j === 'press').length;
        expect(chase).toBeLessThanOrEqual(1);
        expect(press).toBeLessThanOrEqual(1);
        sawChase += chase; sawPress += press;
      }
      return x.phase === 'finished';
    });
    expect(sawChase).toBeGreaterThan(50);
    expect(sawPress).toBeGreaterThan(50);
  });
});

describe('holding on', () => {
  const idle = (seed: number) => new Match({ teams: [TEAMS.ironjaw, TEAMS.silverwind], humans: [true, false], difficulty: 'pro', halfSeconds: 60, hazard: null, seed, rules: 'classic' });
  it('takes the stone away from anyone who sits on it', () => {
    const m = new Match({ teams: [TEAMS.stonewall, TEAMS.graveyard], humans: [true, false], difficulty: 'pro', halfSeconds: 300, hazard: null, seed: 3, rules: 'classic' });
    for (const a of m.athletes) if (a.id !== 4) m.out.add(a.id);
    while (m.phase !== 'play') m.step([emptyPad(), null]);
    m.gift(4); m.drain();
    const seen: string[] = [];
    let t = 0;
    while (m.ball.holder === 4 && t < 20) { m.step([emptyPad(), null]); t += 1 / 60; seen.push(...m.drain().map((e) => e.type)); }
    expect(t).toBeCloseTo(BALL.holdLimit, 1);
    expect(seen.filter((x) => x === 'restless' || x === 'stall')).toEqual(['restless', 'stall']);
  });
  it('rarely lets a tackle bundle the stone in off the keeper, and credits the tackler', () => {
    let own = 0, goals = 0;
    for (let s = 1; s <= 12; s++) {
      const m = idle(s);
      for (let i = 0; i < 60 * 300 && m.phase !== 'finished'; i++) { m.step([emptyPad(), null]); for (const e of m.drain()) if (e.type === 'goal') { goals++; if (e.own) own++; } }
    }
    expect(goals).toBeGreaterThan(20);
    expect(own / goals).toBeLessThan(0.05);
  });
});

