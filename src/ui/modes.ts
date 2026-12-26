/** Championship and career screens. */
import type { App, Screen } from '../app';
import { ARENAS } from '../data/arenas';
import { STONES } from '../data/cosmetics';
import { crestSvg } from '../data/crests';
import { RATING_KEYS, ROLE_NAMES, ROLES, TEAMS, overall, type TeamId } from '../data/teams';
import {
  MAX_SQUAD, MAX_TRAINING, careerDifficulty, careerTeam, finishCareerMatch, newCareer, priceOf, promote, release, sign, tierName, train, trainCost,
  type CareerState, type SquadMember,
} from '../modes/career';
import { currentRound, finishRound, myFixture, newSeason, standings, venueFor, type Fixture, type SeasonState } from '../modes/season';
import type { Difficulty } from '../sim/types';
import { button, choice, h } from './dom';
import { figure, outcome, ratingBars, teamPicker } from './picker';
import { DIFFICULTIES, LENGTHS } from './screens';

const seed = () => (Math.random() * 2 ** 31) | 0;
const crest = (id: TeamId, n = 34) => h('span', { class: 'mini', html: crestSvg(id, n) });

// ---- championship ---------------------------------------------------------

export function seasonScreen(app: App): Screen {
  const s = app.store.data.season;
  if (!s) return teamPicker({ title: 'Championship: choose your team', initial: 'ironjaw', confirm: (n) => `Enter the ${n.split(' ').pop()}`, onPick: (id) => app.show(seasonSetup(app, id)), back: app.title });
  return s.stage === 'done' ? ceremony(app, s) : seasonHub(app, s);
}

function seasonSetup(app: App, team: TeamId): Screen {
  let diff: Difficulty = 'pro', half = 120;
  const back = () => app.show(seasonScreen(app));
  const el = h('section', { class: 'screen sheet-screen' }, h('header', { class: 'bar' }, button('Back', back, 'btn small'), h('h1', null, 'New championship'),
    button('Begin', () => { app.store.data.season = newSeason(team, diff, half, seed()); app.store.save(); app.show(seasonScreen(app)); }, 'btn primary', { 'data-focus': true })),
    h('div', { class: 'sheet' }, h('p', null, `The ${TEAMS[team].name} play every rival once. The top four go to the semi-finals. Winner takes a trophy and most of their teeth home.`),
      choice('Opponent skill', DIFFICULTIES, () => diff, (v) => { diff = v; }), choice('Each half', LENGTHS, () => half, (v) => { half = v; })));
  return { el, back };
}

function fixtureRow(f: Fixture, me: TeamId): HTMLElement {
  return h('li', { class: f.home === me || f.away === me ? 'me' : '' }, crest(f.home), h('span', null, TEAMS[f.home].name), h('b', null, f.score ? `${f.score[0]} to ${f.score[1]}` : 'v'), h('span', null, TEAMS[f.away].name), crest(f.away));
}

function seasonHub(app: App, s: SeasonState): Screen {
  const f = myFixture(s), stage = s.stage === 'league' ? `Round ${s.round + 1} of 5` : s.stage === 'semi' ? 'Semi-finals' : 'The final';
  const save = (n: SeasonState) => { app.store.data.season = n; if (n.stage === 'done' && n.champion === n.team) app.store.data.records.trophies++; app.store.save(); };
  const go = () => {
    if (!f) { save(finishRound(s, null)); app.show(seasonScreen(app)); return; }
    const foe = f.home === s.team ? f.away : f.home;
    void app.start({
      mode: 'season', teams: [TEAMS[s.team], TEAMS[foe]], arena: venueFor(f), difficulty: s.difficulty, halfSeconds: s.halfSeconds, hazards: true, rules: 'siege', devices: ['auto', null],
      forfeit: 'Forfeit? It counts as a loss',
      onResult: (m) => { const [a, b] = m.score; save(finishRound(s, f.home === s.team ? [a, b] : [b, a])); return null; },
      next: { label: 'Continue', run: () => { app.quit(); app.show(seasonScreen(app)); } },
    });
  };
  let sure = false;
  const drop: HTMLButtonElement = button('Abandon', () => { if (!sure) { sure = true; drop.textContent = 'Really abandon?'; drop.classList.add('danger'); return; } app.store.data.season = null; app.store.save(); app.title(); }, 'btn small');
  const order = standings(s);
  const foe = f ? (f.home === s.team ? f.away : f.home) : null;
  const el = h('section', { class: 'screen sheet-screen' },
    h('header', { class: 'bar' }, button('Main menu', app.title, 'btn small'), h('h1', null, stage), button(f ? 'Play match' : 'Watch the results', go, 'btn primary', { 'data-focus': true })),
    h('div', { class: 'cols' },
      h('div', { class: 'sheet' }, h('h2', null, 'Standings'), h('table', { class: 'league' },
        h('thead', null, h('tr', null, ['', 'Team', 'P', 'W', 'L', 'For', 'Agst', 'Pts'].map((x) => h('th', null, x)))),
        h('tbody', null, order.map((id, i) => { const r = s.table[id]; return h('tr', { class: `${id === s.team ? 'me' : ''} ${i === 3 ? 'cut' : ''}` }, h('td', null, i + 1), h('td', null, crest(id, 26), TEAMS[id].name), [r.p, r.w, r.l, r.f, r.a].map((n) => h('td', null, n)), h('td', null, h('b', null, r.pts))); }))),
        h('p', { class: 'foot' }, 'Top four reach the semi-finals. A win is worth three points.')),
      h('div', { class: 'sheet' }, h('h2', null, foe ? `Next: ${TEAMS[foe].name}` : s.eliminated ? 'Your season is over' : 'Next'),
        foe && f ? h('p', null, `At ${ARENAS[venueFor(f)].name}. ${TEAMS[foe].weakness}.`) : h('p', null, 'The others will settle it without you. You could heckle.'),
        h('ul', { class: 'fixtures' }, currentRound(s).map((x) => fixtureRow(x, s.team))),
        s.round > 0 ? [h('h2', null, 'Last round'), h('ul', { class: 'fixtures' }, s.rounds[s.round - 1]!.map((x) => fixtureRow(x, s.team)))] : null, drop)));
  return { el, back: app.title };
}

const TROPHY = `<svg viewBox="0 0 200 260" aria-hidden="true"><g stroke="#17100f" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
<path d="M50 60 C4 48 6 128 66 132 M150 60 C196 48 194 128 134 132" fill="none" stroke-width="22"/><path d="M50 60 C4 48 6 128 66 132 M150 60 C196 48 194 128 134 132" fill="none" stroke="#e9b44a" stroke-width="10"/>
<path d="M44 40 H156 C156 120 138 158 100 160 C62 158 44 120 44 40Z" fill="#e9b44a"/><path d="M58 48 C60 104 70 136 90 148 C76 118 72 84 74 48Z" fill="#fff0b8" stroke="none"/>
<path d="M88 158 H112 L118 200 H82Z" fill="#c8862c"/><path d="M58 200 H142 L152 246 H48Z" fill="#7d1f2a"/><circle cx="100" cy="92" r="26" fill="#a94bff"/><path d="M100 68 L112 90 L100 116 L88 90Z" fill="#f0d8ff" stroke-width="4"/></g></svg>`;

function ceremony(app: App, s: SeasonState): Screen {
  const won = s.champion === s.team, t = TEAMS[s.champion!];
  const again = () => { app.store.data.season = null; app.store.save(); app.show(seasonScreen(app)); };
  const el = h('section', { class: `screen ceremony ${won ? 'won' : ''}`, style: `--team:${t.colors.primary};--accent:${t.colors.accent}` },
    outcome(s.champion!, true), h('div', null, h('div', { class: 'trophy', html: TROPHY }), h('h1', null, won ? 'Champions' : `${t.name} win it`),
      h('p', null, won ? `The ${t.name} lift the Siege Cup. Somebody has already dropped it.` : `Your ${TEAMS[s.team].name} finished ${['first', 'second', 'third', 'fourth', 'fifth', 'last'][standings(s).indexOf(s.team)]} in the league. The cup would only have needed dusting.`),
      h('p', { class: 'motto' }, `“${t.motto}”`), h('div', { class: 'actions' }, button('New championship', again, 'btn primary', { 'data-focus': true }), button('Main menu', app.title))));
  return { el, back: app.title };
}

// ---- career ---------------------------------------------------------------

type Tab = 'Next match' | 'Squad' | 'Signings' | 'Stones';
let tab: Tab = 'Next match';
let picked = 1;

export function careerScreen(app: App): Screen {
  if (!app.store.data.career) return teamPicker({ title: 'Career: choose your club', initial: 'scrapheap', confirm: (n) => `Run the ${n.split(' ').pop()}`, onPick: (id) => { app.store.data.career = newCareer(id, seed()); app.store.save(); tab = 'Next match'; app.show(careerScreen(app)); }, back: app.title });
  const c = () => app.store.data.career!;
  const body = h('div', { class: 'career-body' }), msg = h('p', { class: 'warn', role: 'status' }), purse = h('div', { class: 'purse' });
  const tabs = (['Next match', 'Squad', 'Signings', 'Stones'] as Tab[]).map((t) => button(t, () => { tab = t; msg.textContent = ''; paint(); }, 'tab', { role: 'tab' }));
  const act = (r: CareerState | string, ok: string, focus?: string) => {
    if (typeof r === 'string') msg.textContent = r;
    else { app.store.data.career = r; app.store.save(); msg.textContent = ok; paint(); if (focus) body.querySelector<HTMLElement>(focus)?.focus(); }
  };
  const play = () => {
    const s = c();
    void app.start({
      mode: 'career', teams: [careerTeam(s), TEAMS[s.next.opponent]], arena: s.next.arena, difficulty: careerDifficulty(s), halfSeconds: 120, hazards: true, rules: 'siege', devices: ['auto', null], forfeit: 'Forfeit? It counts as a loss',
      onResult: (m) => {
        const { state, reward } = finishCareerMatch(s, m.score[0], m.score[1], m.side(0).map((a) => a.stats));
        app.store.data.career = state;
        return h('dl', { class: 'reward' }, ([['Appearance and result', reward.win], ['Breaches', reward.goals], ['Tight defence', reward.clean], ['Total gold', reward.total]] as [string, number][]).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));
      },
      next: { label: 'Back to the club', run: () => { app.quit(); app.show(careerScreen(app)); } },
    });
  };
  const card = (m: SquadMember, right: HTMLElement | null, extra = '') => h('div', { class: `athlete-row ${extra}` }, h('b', null, String(overall(m))), h('div', null, h('strong', null, m.name), h('small', null, `${ROLE_NAMES[m.role]}. ${m.bio}`)), right);

  const pages: Record<Tab, () => (HTMLElement | null)[]> = {
    'Next match': () => {
      const s = c(), t = TEAMS[s.next.opponent];
      return [h('div', { class: 'sheet next' }, figure(s.next.opponent), h('div', null, h('small', null, tierName(s)), h('h2', null, t.name), h('p', { class: 'motto' }, `“${t.motto}”`), h('p', null, `At ${ARENAS[s.next.arena].name}. ${ARENAS[s.next.arena].blurb}`),
        h('p', null, h('b', null, 'Good at: '), t.style), h('p', null, h('b', null, 'Bad at: '), t.weakness),
        h('dl', { class: 'records' }, ([['Played', s.played], ['Won', s.won], ['Streak', s.streak], ['Renown', s.renown]] as [string, number][]).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
        button('Play match', play, 'btn primary', { 'data-focus': true })))];
    },
    Squad: () => {
      const s = c(), m = s.squad.find((x) => x.uid === picked) ?? s.squad[0]!, i = s.squad.indexOf(m);
      const list = (from: number, to: number) => s.squad.slice(from, to).map((a, k) => h('button', { type: 'button', class: `athlete-row pick ${a.uid === m.uid ? 'sel' : ''}`, 'data-uid': a.uid, onclick: () => { picked = a.uid; msg.textContent = ''; paint(); body.querySelector<HTMLElement>(`[data-uid="${a.uid}"]`)?.focus(); } },
        h('b', null, String(overall(a))), h('div', null, h('strong', null, a.name), h('small', null, from === 0 ? `Playing ${ROLE_NAMES[ROLES[k]!].toLowerCase()}${ROLES[k] !== a.role ? `, natural ${ROLE_NAMES[a.role].toLowerCase()}` : ''}` : `Bench, ${ROLE_NAMES[a.role].toLowerCase()}`))));
      return [h('div', { class: 'cols' }, h('div', { class: 'sheet' }, h('h2', null, 'Starting five'), list(0, 5), h('h2', null, 'Bench'), s.squad.length > 5 ? list(5, 99) : h('p', null, 'Empty. Sign someone.')),
        h('div', { class: 'sheet' }, h('h2', null, m.name), h('p', null, m.bio), h('p', null, `${m.matches} match${m.matches === 1 ? '' : 'es'}, ${m.goals} goal${m.goals === 1 ? '' : 's'}.`), ratingBars(m.ratings as unknown as Record<string, number>),
          h('h2', null, 'Training'), h('p', null, m.trained >= MAX_TRAINING ? 'Has learned everything they are willing to learn.' : `Next session costs ${trainCost(m)} gold. ${MAX_TRAINING - m.trained} left.`),
          h('div', { class: 'opts wrap' }, RATING_KEYS.map((k) => button(`+1 ${k}`, () => act(train(c(), m.uid, k), `${m.name} trained ${k}.`, `[data-train="${k}"]`), 'opt', { 'data-train': k, disabled: m.trained >= MAX_TRAINING || m.ratings[k] >= 10 }))),
          h('h2', null, i < 5 ? 'Swap position' : 'Bring on for'),
          h('div', { class: 'opts wrap' }, s.squad.slice(0, 5).map((o, k) => o.uid === m.uid ? null : button(`${ROLE_NAMES[ROLES[k]!]}: ${o.name.split(' ')[0]}`, () => act(promote(c(), m.uid, k), `${m.name} will play ${ROLE_NAMES[ROLES[k]!].toLowerCase()}.`, `[data-uid="${m.uid}"]`), 'opt'))),
          i >= 5 ? button(`Release for ${Math.round(priceOf(m) * 0.35)} gold`, () => act(release(c(), m.uid), `${m.name} has cleared out their locker.`), 'btn small') : null))];
    },
    Signings: () => {
      const s = c();
      return [h('div', { class: 'sheet' }, h('p', null, `Fresh faces every match. ${MAX_SQUAD - s.squad.length} squad places free.`), s.market.length ? s.market.map((a) => {
        const row = card(a, button(`Sign for ${a.price}`, () => act(sign(c(), a.uid), `${a.name} signed. They are on the bench.`), 'btn small', { disabled: s.gold < a.price || s.squad.length >= MAX_SQUAD }));
        row.append(ratingBars(a.ratings as unknown as Record<string, number>));
        return row;
      }) : h('p', null, 'Nobody left to sign until the next match.'))];
    },
    Stones: () => {
      const k = app.store.data.cosmetics;
      return [h('div', { class: 'sheet' }, h('p', null, 'Looks only. Your chosen stone is used in every mode.'), h('div', { class: 'stones' }, STONES.map((x) => {
        const own = k.owned.includes(x.id), on = k.stone === x.id;
        return h('div', { class: `stone-card ${on ? 'on' : ''}` }, h('div', { class: 'gem', style: `--core:${x.look.core};--spark:${x.look.spark};--cage:${x.look.cage}` }), h('strong', null, x.name), h('p', null, x.blurb),
          button(on ? 'In use' : own ? 'Use' : `Buy for ${x.cost}`, () => {
            const s = c();
            if (!own) { if (s.gold < x.cost) return; s.gold -= x.cost; k.owned.push(x.id); }
            k.stone = x.id; app.store.save(); msg.textContent = `${x.name} equipped.`; paint();
          }, 'btn small', { disabled: on || (!own && c().gold < x.cost) }));
      })))];
    },
  };
  const paint = () => {
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.textContent === tab)));
    purse.replaceChildren(h('b', null, String(c().gold)), ' gold');
    body.replaceChildren(...pages[tab]().filter((x): x is HTMLElement => !!x));
  };
  paint();
  const el = h('section', { class: 'screen sheet-screen' }, h('header', { class: 'bar' }, button('Main menu', app.title, 'btn small'), crest(c().team, 52), h('h1', null, TEAMS[c().team].name), purse),
    h('div', { class: 'tabs', role: 'tablist' }, tabs), msg, body);
  return { el, back: app.title };
}
