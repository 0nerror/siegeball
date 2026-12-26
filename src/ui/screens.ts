/** Title, exhibition setup, loading, pause, halftime, results, help and credits. */
import type { App, MatchSpec, Screen } from '../app';
import { ARENAS, ARENA_IDS, type ArenaId } from '../data/arenas';
import { crestSvg } from '../data/crests';
import { ROLE_NAMES, TEAMS, type TeamId } from '../data/teams';
import { ACTIONS, ACTION_NAMES, PAD_LABELS, TOUCH_LABELS, keyLabel, type Device } from '../input/input';
import { assetUrl, portrait } from '../render/atlas';
import type { Match } from '../sim/match';
import type { AthleteStats, Difficulty, Rules, Side } from '../sim/types';
import { button, choice, h, onOff } from './dom';
import { careerScreen, seasonScreen } from './modes';
import { figure, outcome, teamPicker } from './picker';
import { settingsScreen } from './settings';

export const DIFFICULTIES: { v: Difficulty; label: string; hint: string }[] = [
  { v: 'rookie', label: 'Gentle', hint: 'Opponents hesitate and miss more' },
  { v: 'pro', label: 'Proper', hint: 'A fair fight' },
  { v: 'legend', label: 'Unkind', hint: 'Sharp reactions, sharper elbows' },
];
const RULES: { v: Rules; label: string; hint: string }[] = [
  { v: 'siege', label: 'Siege', hint: 'Break two wards, storm the open gate' },
  { v: 'classic', label: 'Classic', hint: 'The original two and three point goals' },
];
export const LENGTHS = [{ v: 60, label: '1 min' }, { v: 120, label: '2 min' }, { v: 180, label: '3 min' }, { v: 300, label: '5 min' }];

/** Remembered for this visit so a second match starts in a few presses. */
const setup = { mine: 'ironjaw' as TeamId, theirs: 'stonewall' as TeamId, arena: 'iron-pit' as ArenaId, difficulty: 'pro' as Difficulty, half: 180, hazards: true, rules: 'siege' as Rules, firstTo: 0 };

export function titleScreen(app: App): Screen {
  const { season, career, tutorialDone } = app.store.data;
  const item = (label: string, note: string, run: () => void, focus = false, cls = '') =>
    h('button', { type: 'button', class: `pennant ${cls}`, onclick: run, 'data-focus': focus }, h('span', null, label), h('small', null, note));
  const notes: string[] = [];
  if (app.store.recovered) notes.push('Your save file could not be read, so a fresh one was started. The old one was kept aside.');
  if (!app.store.persistent) notes.push('This browser is blocking storage, so progress will not be saved.');
  const el = h('section', { class: 'screen title', style: `background-image:url("${assetUrl('illustrated/ui/key-art.png')}")` },
    h('div', { class: 'masthead' }, h('h1', null, 'Siegeball'), h('p', null, 'Glory. Gold. Broken bones.')),
    h('nav', { 'aria-label': 'Main menu' },
      item('Play', 'One match, any two teams', () => exhibition(app), true, 'big'),
      item('Two players', 'Same screen, no mercy', () => exhibition(app, true)),
      item('Championship', season && season.stage !== 'done' ? `${TEAMS[season.team].name}, in progress` : 'Five rounds, then playoffs', () => app.show(seasonScreen(app))),
      item('Career', career ? `${career.gold} gold in the vault` : 'Build a club from scraps', () => app.show(careerScreen(app))),
      item('Practice', tutorialDone ? 'Lessons and free play' : 'Start here if you are new', () => app.show(practiceScreen(app)))),
    h('footer', null, button('How to play', () => app.push(helpScreen(app)), 'link'), button('Settings', () => app.push(settingsScreen(app)), 'link'), button('Credits', () => app.push(creditsScreen(app)), 'link')),
    notes.length ? h('div', { class: 'notes', role: 'status' }, notes.map((n) => h('p', null, n))) : null);
  return { el };
}

export function exhibition(app: App, versus = false) {
  const pickMine = () => app.show(teamPicker({
    title: versus ? 'Player one, choose a team' : 'Choose your team', initial: setup.mine, confirm: (n) => `Play as the ${n.split(' ').pop()}`,
    onPick: (id) => { setup.mine = id; if (setup.theirs === id) setup.theirs = TEAMS[id].id === 'ironjaw' ? 'stonewall' : 'ironjaw'; pickTheirs(); }, back: app.title,
  }));
  const pickTheirs = () => app.show(teamPicker({
    title: versus ? 'Player two, choose a team' : 'Choose your opponent', initial: setup.theirs, taken: setup.mine, takenLabel: versus ? 'Player one' : 'Your team', confirm: (n) => `${versus ? 'Play as' : 'Face'} the ${n.split(' ').pop()}`,
    onPick: (id) => { setup.theirs = id; app.show(matchOptions(app, versus, pickTheirs)); }, back: pickMine,
  }));
  pickMine();
}

function matchOptions(app: App, versus: boolean, back: () => void): Screen {
  const H = TEAMS[setup.mine], A = TEAMS[setup.theirs];
  const pads = app.input.gamepads();
  const devices: [Device, Device] = pads.length > 1 ? [pads[0]!.index, pads[1]!.index] : ['keyboard', pads[0]?.index ?? 'keyboard'];
  const start = button('Kick off', () => void app.start({
    mode: versus ? 'versus' : 'exhibition', teams: [H, A], arena: setup.arena, difficulty: setup.difficulty, halfSeconds: setup.half, hazards: setup.hazards, rules: setup.rules, firstTo: setup.rules === 'siege' ? setup.firstTo : 0,
    devices: versus ? devices : ['auto', null],
  }), 'btn primary', { 'data-focus': true });
  const warn = h('p', { class: 'warn', role: 'status' });
  const check = () => {
    if (!versus) return;
    const bad = devices[0] === devices[1];
    start.disabled = bad;
    warn.textContent = !app.input.gamepads().length ? 'Two players need at least one gamepad. Connect one, press any button on it, then come back to this screen.' : bad ? 'Each player needs their own controller.' : '';
  };
  const devOpts = [{ v: 'keyboard' as Device, label: app.input.local === 'touch' ? 'Touch screen' : 'Keyboard and mouse' }, ...pads.map((g, i) => ({ v: g.index as Device, label: `Gamepad ${i + 1}`, hint: g.id }))];
  const hazardNote = h('p', { class: 'hazard-note' });
  const venues = ARENA_IDS.map((id) => {
    const a = ARENAS[id];
    return h('button', { type: 'button', class: 'venue', role: 'radio', onclick: () => { setup.arena = id; paint(); } },
      h('img', { src: assetUrl(`venues/${id}.webp`), alt: '', loading: 'lazy' }), h('strong', null, a.name), h('small', null, a.home === setup.mine ? 'Your ground' : a.home === setup.theirs ? 'Their ground' : `Home of the ${TEAMS[a.home].race}`));
  });
  const finish = choice('Finish', [{ v: 0, label: 'Full time' }, { v: 3, label: 'First to 3 breaches', hint: 'Or whoever leads at full time' }], () => setup.firstTo, (v) => { setup.firstTo = v; });
  const paint = () => {
    finish.hidden = setup.rules !== 'siege';
    venues.forEach((b, i) => b.setAttribute('aria-checked', String(ARENA_IDS[i] === setup.arena)));
    const a = ARENAS[setup.arena];
    hazardNote.replaceChildren(h('b', null, `${a.hazard.name}. `), setup.hazards ? a.hazard.blurb : 'Switched off for this match.');
  };
  paint(); check();
  const badge = (id: TeamId, s: string) => h('div', { class: `vs-team ${s}` }, h('span', { html: crestSvg(id, 84) }), h('strong', null, TEAMS[id].name));
  const el = h('section', { class: 'screen setup' },
    h('header', { class: 'bar' }, button('Back', back, 'btn small'), h('h1', null, 'Set the match'), start),
    h('div', { class: 'vs' }, badge(H.id, 'l'), h('em', null, 'versus'), badge(A.id, 'r')),
    h('div', { class: 'setup-body' },
      h('div', { class: 'venues', role: 'radiogroup', 'aria-label': 'Venue' }, venues),
      h('div', { class: 'sheet' },
        versus ? [choice('Player one', devOpts, () => devices[0], (v) => { devices[0] = v; check(); }), choice('Player two', devOpts, () => devices[1], (v) => { devices[1] = v; check(); })]
          : choice('Opponent skill', DIFFICULTIES, () => setup.difficulty, (v) => { setup.difficulty = v; }),
        choice('Rules', RULES, () => setup.rules, (v) => { setup.rules = v; paint(); }),
        choice('Each half', LENGTHS, () => setup.half, (v) => { setup.half = v; }),
        finish,
        onOff('Arena hazard', () => setup.hazards, (v) => { setup.hazards = v; paint(); }),
        hazardNote, warn)));
  return { el, back };
}

export function practiceScreen(app: App): Screen {
  const go = (mode: 'practice' | 'tutorial') => void app.start({
    mode, teams: [TEAMS[setup.mine], TEAMS[setup.theirs]], arena: ARENA_IDS.find((a) => ARENAS[a].home === setup.mine)!, difficulty: 'rookie', rules: 'siege', halfSeconds: 180, hazards: false, devices: ['auto', null],
  });
  const el = h('section', { class: 'screen choose' },
    h('header', { class: 'bar' }, button('Back', app.title, 'btn small'), h('h1', null, 'Practice')),
    h('div', { class: 'two' },
      h('button', { type: 'button', class: 'poster', onclick: () => go('tutorial'), 'data-focus': !app.store.data.tutorialDone }, figure('scrapheap'), h('strong', null, 'Lessons'), h('p', null, 'Eleven short steps from walking to storming a gate. About four minutes.')),
      h('button', { type: 'button', class: 'poster', onclick: () => go('practice'), 'data-focus': app.store.data.tutorialDone }, figure('ironjaw'), h('strong', null, 'Free practice'), h('p', null, 'Two defenders, no clock, and as many stones as you can throw.'))),
    h('p', { class: 'foot' }, `You will train with the ${TEAMS[setup.mine].name}. Pick someone else under Play.`));
  return { el, back: app.title };
}

const TIPS = [
  'Two wards down and the gate goes up. You have nine seconds.', 'One keeper cannot guard three wards. Switch the attack.', 'The stone bursts out of your hands after four seconds. Pass before it does.', 'Wards shove the stone back, not the runner. Send somebody in and throw to them.',
  'Let go of a throw in the gold band and it flies straighter.', 'Lobs clear tall defenders. They also give everyone time to look up.', 'Missing a tackle leaves you on the floor. Pick your moment.',
  'Momentum comes from passes, steals, saves and broken wards. Spend it.', 'A dodge costs a quarter of your stamina.', 'Broken wards spit the stone back out. Follow your throw in.', 'Losing a ward hands you a little momentum. Small mercies.',
];
export function loadingScreen(s: MatchSpec): Screen {
  return { el: h('section', { class: 'screen loading', role: 'status' }, h('div', null, h('span', { html: crestSvg(s.teams[0].id, 110) }), h('span', { html: crestSvg(s.teams[1].id, 110) })),
    h('h1', null, ARENAS[s.arena].name), h('p', null, ARENAS[s.arena].blurb), h('p', { class: 'tip' }, TIPS[Math.floor(Math.random() * TIPS.length)]!)) };
}

export function errorScreen(app: App, title: string, text: string, retry?: () => void): Screen {
  return { el: h('section', { class: 'screen loading', role: 'alert' }, h('h1', null, title), h('p', null, text),
    h('div', { class: 'actions' }, retry ? button('Try again', retry, 'btn primary', { 'data-focus': true }) : button('Reload', () => location.reload(), 'btn primary', { 'data-focus': true }), button('Main menu', app.title))), back: app.title };
}

export function pauseScreen(app: App, note?: string): Screen {
  const spec = app.spec!, practice = spec.mode === 'practice' || spec.mode === 'tutorial';
  const resume = () => app.play();
  let sure = false;
  const leave: HTMLButtonElement = button(practice ? 'Finish practice' : spec.forfeit ? 'Forfeit' : 'Leave match', () => {
    if (!practice && !sure) { sure = true; leave.textContent = spec.forfeit ?? 'Leave without a result?'; leave.classList.add('danger'); return; }
    if (spec.forfeit) app.forfeit(); else app.title();
  }, 'btn');
  const el = h('section', { class: 'panel pause', role: 'dialog', 'aria-label': 'Paused' }, h('h1', null, 'Paused'), note ? h('p', { class: 'warn' }, note) : null,
    button('Resume', resume, 'btn primary', { 'data-focus': true }),
    spec.mode === 'season' || spec.mode === 'career' ? null : button('Restart', () => app.rematch()),
    button('How to play', () => app.push(helpScreen(app))), button('Settings', () => app.push(settingsScreen(app))), leave);
  return { el, back: resume };
}

const ROWS: [string, keyof AthleteStats][] = [['Shots', 'shots'], ['Passes', 'passes'], ['Saves', 'saves'], ['Interceptions', 'interceptions'], ['Tackles', 'tackles'], ['Knockouts', 'knockouts']];
export function statTable(m: Match): HTMLElement {
  const sum = (s: Side, k: keyof AthleteStats) => m.side(s).reduce((n, a) => n + a.stats[k], 0);
  const tot = Math.max(0.01, m.possession[0] + m.possession[1]), pos = Math.round((m.possession[0] / tot) * 100);
  const row = (label: string, a: number, b: number, suffix = '') => h('tr', { style: `--l:${a / Math.max(1, a + b)}` }, h('td', { class: a > b ? 'win' : '' }, a + suffix), h('th', { scope: 'row' }, label), h('td', { class: b > a ? 'win' : '' }, b + suffix));
  return h('table', { class: 'stats' }, h('tbody', null, row('Possession', pos, 100 - pos, '%'), (m.siege ? [['Breaches', 'goals'], ['Wards broken', 'seals']] : [['Goals', 'goals']] as [string, keyof AthleteStats][]).map(([l, k]) => row(l, sum(0, k as keyof AthleteStats), sum(1, k as keyof AthleteStats))), ROWS.map(([l, k]) => row(l, sum(0, k), sum(1, k)))));
}
const bigScore = (m: Match) => h('div', { class: 'big-score' },
  h('span', { html: crestSvg(m.cfg.teams[0].id, 84) }), h('b', null, String(m.score[0])), h('i', null, 'to'), h('b', null, String(m.score[1])), h('span', { html: crestSvg(m.cfg.teams[1].id, 84) }));

export function halftimePanel(m: Match, touch = false): HTMLElement {
  return h('div', { class: 'halftime panel' }, h('h1', null, 'Halftime'), statTable(m), h('p', { class: 'foot' }, touch ? 'Tap the screen to get on with it.' : 'Press pass to get on with it.'));
}

export function resultsScreen(app: App, m: Match, spec: MatchSpec, extra: HTMLElement | null): Screen {
  const w = m.winner!, mvp = m.mvp(), solo = spec.mode !== 'versus';
  const title = solo ? (w === 0 ? 'Victory' : 'Defeat') : `Player ${w === 0 ? 'one' : 'two'} wins`;
  const s = mvp.stats;
  const line = [s.goals && (m.siege ? `${s.goals} breach${s.goals > 1 ? 'es' : ''}` : `${s.goals} goal${s.goals > 1 ? 's' : ''}`), s.seals && `${s.seals} ward${s.seals > 1 ? 's' : ''}`, s.assists && `${s.assists} assist${s.assists > 1 ? 's' : ''}`, s.saves && `${s.saves} save${s.saves > 1 ? 's' : ''}`, s.knockouts && `${s.knockouts} knockout${s.knockouts > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  const face = h('img', { alt: '' });
  void portrait(mvp.team.id, 420, 0.72).then((u) => { face.src = u; });
  const sheet = h('section', { class: 'panel results', role: 'dialog', 'aria-label': 'Result' },
    h('h1', null, title), h('p', { class: 'sub' }, `${m.cfg.teams[w].name} take it${m.period === 3 ? ' in overtime' : ''}.`), bigScore(m), extra,
    h('div', { class: 'res-body' }, statTable(m),
      h('div', { class: 'mvp', style: `--team:${mvp.team.colors.primary};--accent:${mvp.team.colors.accent}` }, face, h('div', null, h('small', null, 'Player of the match'), h('strong', null, mvp.def.name), h('p', null, `${ROLE_NAMES[mvp.role]}, ${mvp.team.name}`), h('p', null, line || 'Mostly shouting')))),
    h('div', { class: 'actions' }, spec.next ? button(spec.next.label, spec.next.run, 'btn primary', { 'data-focus': true }) : [
      button('Rematch', () => app.rematch(), 'btn primary', { 'data-focus': true }), button('Change teams', () => { app.quit(); exhibition(app, spec.mode === 'versus'); }), button('Main menu', app.title)]));
  const pic = (side: Side) => outcome(m.cfg.teams[side].id, side === w, side ? 'right' : 'left');
  return { el: h('div', { class: 'aftermath' }, pic(0), sheet, pic(1)), back: spec.next ? undefined : app.title };
}

export function helpScreen(app: App): Screen {
  const back = () => app.pop();
  const k = app.settings.keys, touch = app.input.local === 'touch';
  const el = h('section', { class: 'screen sheet-screen' }, h('header', { class: 'bar' }, button('Back', back, 'btn small', { 'data-focus': true }), h('h1', null, 'How to play')),
    h('div', { class: 'cols' },
      h('div', { class: 'sheet' }, h('h2', null, 'The rules, such as they are'), h('ul', { class: 'rules' },
        ['Five a side. Each fortress has a gate held shut by three glowing wards.', 'Throw the Siegestone at a ward to smash it. Break any two and the gate flies open for nine seconds.', 'Throw the stone through the open gate for a breach. One breach, one point, both fortresses rebuilt.', 'Miss your chance and the gate slams shut with one ward repaired.',
          'You cannot carry the stone into the ward ring. Throw from outside, or pass to somebody already in there: they get one quick throw.', 'Hold the stone for four seconds and it bursts free.', 'Level at the end? Next breach wins. After a minute both gates jam open.', 'There are no fouls. There is a dodge button.', 'Classic rules, with two and three point goals, are still there under Play.', 'Every hit wears down grit. Run out of grit and you get a short nap.', 'Passes, steals, saves and broken wards fill your momentum. A full bar buys one signature move.'].map((t) => h('li', null, t)))),
      h('div', { class: 'sheet' }, h('h2', null, 'Controls'), h('table', { class: 'keys' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, touch ? 'Touch screen' : 'Keyboard and mouse'), h('th', null, 'Gamepad'))),
        h('tbody', null, ACTIONS.map((a) => h('tr', null, h('th', { scope: 'row' }, ACTION_NAMES[a]), h('td', null, touch ? h('kbd', null, TOUCH_LABELS[a]) : k[a].slice(0, 2).map((c) => h('kbd', null, keyLabel(c)))), h('td', null, h('kbd', null, PAD_LABELS[a]))))))),
      h('div', { class: 'sheet wide' }, h('h2', null, 'Signature moves'), h('dl', { class: 'moves' }, Object.values(TEAMS).map((t) => [h('dt', null, h('span', { html: crestSvg(t.id, 40) }), t.special.name), h('dd', null, `${t.name}. ${t.special.blurb} ${t.special.siege}`)])))));
  return { el, back };
}

export function creditsScreen(app: App): Screen {
  const back = () => app.pop();
  const block = (t: string, ...p: string[]) => h('div', null, h('h2', null, t), p.map((x) => h('p', null, x)));
  return { el: h('section', { class: 'screen sheet-screen' }, h('header', { class: 'bar' }, button('Back', back, 'btn small', { 'data-focus': true }), h('h1', null, 'Credits')),
    h('div', { class: 'sheet credits' },
      block('Siegeball', 'An original full-contact fantasy arcade sport. Teams, characters, venues, jokes and artwork were made for this game.'),
      block('Artwork', 'Illustrated characters, terrain, key art and team line-up from the project’s own illustrated asset kit.'),
      block('Built with', 'Three.js, MIT licence.', 'Bangers, Grenze Gotisch and Barlow Condensed, SIL Open Font License.'),
      block('Privacy', 'Everything is saved on this device only. No accounts, tracking, adverts or purchases.'),
      block('Injuries', 'No goblins were harmed. Several goblins claim otherwise.'))), back };
}
