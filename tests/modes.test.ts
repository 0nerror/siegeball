import { describe, expect, it } from 'vitest';
import { ROLES, TEAMS, TEAM_IDS, type TeamId } from '../src/data/teams';
import { MAX_SQUAD, MAX_TRAINING, RATING_CAP, careerTeam, finishCareerMatch, newCareer, promote, release, sign, train, type CareerState } from '../src/modes/career';
import { currentRound, finishRound, myFixture, newSeason, roundRobin, simulate, standings, venueFor, type SeasonState } from '../src/modes/season';
import { STEPS, Tutorial } from '../src/modes/tutorial';
import { Rng } from '../src/sim/math';
import { Match } from '../src/sim/match';
import { emptyPad, emptyStats } from '../src/sim/types';

const ok = (r: CareerState | string): CareerState => { if (typeof r === 'string') throw new Error(r); return r; };

describe('championship', () => {
  it('has everyone play everyone exactly once', () => {
    const seen = new Set<string>();
    for (const r of roundRobin(TEAM_IDS)) {
      expect(new Set(r.flat()).size).toBe(6);
      for (const p of r) seen.add([...p].sort().join());
    }
    expect(seen.size).toBe(15);
  });
  const run = (win: boolean, seed: number) => {
    let s: SeasonState = newSeason('graveyard', 'pro', 60, seed);
    const me = s.team;
    for (let i = 0; i < 9 && s.stage !== 'done'; i++) {
      const f = myFixture(s);
      const mine: [number, number] | null = f ? ((f.home === me) === win ? [30, 2] : [2, 30]) : null;
      s = finishRound(JSON.parse(JSON.stringify(s)) as SeasonState, mine);
    }
    return s;
  };
  it('crowns a player who wins everything', () => {
    for (let k = 1; k <= 20; k++) {
      const s = run(true, k);
      expect(s.stage).toBe('done'); expect(s.champion).toBe('graveyard');
      expect(s.rounds.length).toBe(7);
    }
  });
  it('finishes without a player who loses everything', () => {
    const s = run(false, 3);
    expect(s.stage).toBe('done'); expect(s.eliminated).toBe(true);
    expect(s.champion).not.toBe('graveyard');
    expect(standings(s)[5]).toBe('graveyard');
  });
  it('keeps the table consistent and playoffs out of it', () => {
    const s = run(true, 7), rows = Object.values(s.table);
    expect(rows.every((r) => r.p === 5 && r.w + r.l === 5 && r.pts === r.w * 3)).toBe(true);
    expect(rows.reduce((n, r) => n + r.f - r.a, 0)).toBe(0);
  });
  it('gives every fixture a venue and never simulates a draw or a single point', () => {
    expect(currentRound(newSeason('ironjaw', 'pro', 60, 1)).every((f) => venueFor(f))).toBe(true);
    const rng = new Rng(5);
    for (let i = 0; i < 500; i++) { const [a, b] = simulate('ironjaw', 'silverwind', rng); expect(a !== b && a !== 1 && b !== 1).toBe(true); }
  });
});

describe('career', () => {
  const c = newCareer('stonewall', 11);
  it('never touches the exhibition rosters', () => {
    const before = JSON.stringify(TEAMS);
    let s: CareerState = { ...structuredClone(c), gold: 9999 };
    s = ok(train(s, 1, 'speed')); s = ok(sign(s, s.market[0]!.uid)); s = ok(promote(s, s.squad[5]!.uid, 2));
    expect(careerTeam(s).roster).toHaveLength(5);
    expect(JSON.stringify(TEAMS)).toBe(before);
  });
  it('charges for training and caps it', () => {
    let s: CareerState = { ...structuredClone(c), gold: 99999 };
    const g = s.gold;
    s = ok(train(s, 5, 'speed'));
    expect(s.gold).toBe(g - 40);
    for (let i = 1; i < MAX_TRAINING; i++) s = ok(train(s, 5, i % 2 ? 'speed' : 'handling'));
    expect(typeof train(s, 5, 'speed')).toBe('string');
    expect(s.squad.every((m) => Object.values(m.ratings).every((v) => v <= RATING_CAP))).toBe(true);
    expect(typeof train({ ...structuredClone(c), gold: 0 }, 5, 'speed')).toBe('string');
  });
  it('limits squad size, protects starters and refunds releases', () => {
    let s: CareerState = { ...structuredClone(c), gold: 99999 };
    while (s.squad.length < MAX_SQUAD && s.market.length) s = ok(sign(s, s.market[0]!.uid));
    expect(s.squad.length).toBe(MAX_SQUAD);
    expect(typeof release(s, s.squad[0]!.uid)).toBe('string');
    const after = ok(release(s, s.squad[8]!.uid));
    expect(after.gold).toBeGreaterThan(s.gold);
  });
  it('pays more for winning, moves renown and always finds a new rival', () => {
    const stats = ROLES.map(() => ({ ...emptyStats(), goals: 1 }));
    const w = finishCareerMatch(c, 12, 4, stats), l = finishCareerMatch(c, 4, 12, stats);
    expect(w.reward.total).toBeGreaterThan(l.reward.total); expect(l.reward.total).toBeGreaterThan(0);
    expect(w.state.renown).toBe(1); expect(l.state.renown).toBe(0);
    expect(w.state.squad[0]!.goals).toBe(1);
    let s = c, prev: TeamId | null = null;
    for (let i = 0; i < 40; i++) { expect(s.next.opponent).not.toBe(s.team); expect(s.next.opponent).not.toBe(prev); prev = s.next.opponent; s = finishCareerMatch(s, 9, 2, stats).state; }
  });
});

describe('tutorial', () => {
  it('can be completed with ordinary controls', () => {
    const m = new Match({ teams: [TEAMS.ironjaw, TEAMS.stonewall], humans: [true, false], difficulty: 'rookie', halfSeconds: 60, hazard: null, seed: 2, practice: true });
    const t = new Tutorial(m);
    const reached: number[] = [];
    let held = 0;
    for (let i = 0; i < 60 * 240 && !t.done; i++) {
      const p = emptyPad(), me = m.athletes[m.controlled[0]]!, foe = m.athletes[6]!, k = i % 50;
      const has = m.hasBall(me);
      switch (t.index) {
        case 0: p.x = 1; break;
        case 1: p.x = i % 120 < 60 ? 1 : -1; p.sprint = true; break;
        case 2: p.pass = has && k < 4; break;
        case 3: p.pass = has && k < 30; break;
        case 4: p.shoot = has && k < 25; break;
        case 5: held = me.state === 'charge' ? held + 1 : 0; p.shoot = has && !(me.charge > 0.8); break;
        case 6: p.x = has && me.pos.z > -14 ? 1 : 0; p.y = has ? -Math.sign(me.pos.x) * 0.4 : 0; p.shoot = has && me.pos.z <= -13 && !(me.charge > 0.8); break;
        case 7: p.x = 1; p.tackle = has && k < 3; break;
        case 8: { const dx = foe.pos.x - me.pos.x, dz = foe.pos.z - me.pos.z, d = Math.hypot(dx, dz); p.y = dx / d; p.x = -dz / d; p.tackle = !has && d < 2.6 && k % 25 < 3; break; }
        case 9: p.special = k < 3; break;
      }
      if (reached.at(-1) !== t.index) reached.push(t.index);
      m.step([p, null]);
      for (const e of m.drain()) t.event(e);
      t.update(1 / 60);
    }
    expect(reached).toEqual(STEPS.map((_, i) => i));
    expect(t.done).toBe(true);
  });
});
