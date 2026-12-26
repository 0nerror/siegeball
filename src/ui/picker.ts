/** Team selection built straight on top of the approved line-up painting. */
import type { Screen } from '../app';
import { crestSvg } from '../data/crests';
import { RATING_KEYS, ROLE_NAMES, TEAMS, overall, teamRatings, type TeamId } from '../data/teams';
import { assetUrl } from '../render/atlas';
import { button, h } from './dom';

/** Left to right in team-lineup.png, with the slice edges as fractions of its width. */
export const LINEUP: TeamId[] = ['ironjaw', 'stonewall', 'silverwind', 'scrapheap', 'redhorn', 'graveyard'];
const EDGES = [0, 0.197, 0.343, 0.479, 0.637, 0.858, 1];

/** One team's figure cut from the painting. */
export function figure(id: TeamId, cls = 'figure'): HTMLElement {
  const i = LINEUP.indexOf(id), a = EDGES[i]!, w = EDGES[i + 1]! - a;
  return h('div', { class: cls, style: `aspect-ratio:${2172 * w}/724;background-image:url("${assetUrl('illustrated/ui/team-lineup.png')}");background-size:${100 / w}% 100%;background-position:${(a / (1 - w)) * 100}% 0` });
}

const outcomeUrl = (id: TeamId, won: boolean) => assetUrl(`illustrated/results/${id}-${won ? 'victory' : 'defeat'}.webp`);
/** The big painting of a team that has just won or lost. Decorative: the words beside it say the same. */
export function outcome(id: TeamId, won: boolean, cls = ''): HTMLElement {
  const im = h('img', { class: `outcome ${won ? 'won' : 'lost'} ${cls}`, alt: '', draggable: false, src: outcomeUrl(id, won) }) as HTMLImageElement;
  im.addEventListener('error', () => im.remove());
  return im;
}
/** Fetch both paintings while the players are still celebrating, so they are there when the score sheet appears. */
export function fetchOutcome(winner: TeamId, loser: TeamId) { new Image().src = outcomeUrl(winner, true); new Image().src = outcomeUrl(loser, false); }

export const ratingBars = (r: Record<string, number>) => h('dl', { class: 'ratings' }, RATING_KEYS.map((k) => [
  h('dt', null, k[0]!.toUpperCase() + k.slice(1)), h('dd', null, h('div', { class: 'track' }, h('i', { style: `--v:${r[k]! / 10}` })), h('span', null, r[k]!.toFixed(r[k]! % 1 ? 1 : 0)))]));

export function teamPicker(o: { title: string; confirm: (name: string) => string; initial: TeamId; taken?: TeamId; takenLabel?: string; onPick: (id: TeamId) => void; back: () => void }): Screen {
  let sel: TeamId = o.initial === o.taken ? LINEUP.find((t) => t !== o.taken)! : o.initial;
  const info = h('div', { class: 'team-info' });
  let armed = false;
  const slices = LINEUP.map((id, i) => {
    const b: HTMLButtonElement = h('button', {
      type: 'button', class: 'slice', disabled: id === o.taken, 'aria-label': `${TEAMS[id].name}, ${TEAMS[id].race}`,
      'data-focus': id === sel, style: `left:${EDGES[i]! * 100}%;width:${(EDGES[i + 1]! - EDGES[i]!) * 100}%;--accent:${TEAMS[id].colors.accent};--team:${TEAMS[id].colors.primary}`,
      onpointerdown: () => { armed = sel === id; },
      onfocus: () => { sel = id; paint(); },
      onclick: (e: MouseEvent) => { if (e.detail === 0 || armed) o.onPick(id); else { sel = id; paint(); } armed = true; },
    }, h('span', null, id === o.taken ? o.takenLabel ?? 'Taken' : TEAMS[id].race));
    return b;
  });
  const go = button('', () => o.onPick(sel), 'btn primary');
  const paint = () => {
    slices.forEach((b, i) => b.classList.toggle('sel', LINEUP[i] === sel));
    const t = TEAMS[sel];
    go.textContent = o.confirm(t.name);
    info.style.setProperty('--team', t.colors.primary); info.style.setProperty('--accent', t.colors.accent);
    info.replaceChildren(
      h('div', { class: 'ti-head' }, h('span', { html: crestSvg(sel, 92) }), h('div', null, h('h2', null, t.name), h('p', { class: 'motto' }, `“${t.motto}”`),
        h('p', null, h('b', null, 'Good at: '), t.style), h('p', null, h('b', null, 'Bad at: '), t.weakness), h('p', null, h('b', null, `${t.special.name}: `), t.special.blurb))),
      ratingBars(teamRatings(t) as unknown as Record<string, number>),
      h('ul', { class: 'roster' }, t.roster.map((a) => h('li', null, h('b', null, String(overall(a))), h('div', null, h('strong', null, a.name), h('em', null, ROLE_NAMES[a.role]), h('small', null, a.bio))))));
  };
  paint();
  const el = h('section', { class: 'screen picker' },
    h('header', { class: 'bar' }, button('Back', o.back, 'btn small'), h('h1', null, o.title), go),
    h('div', { class: 'lineup' }, h('img', { src: assetUrl('illustrated/ui/team-lineup.png'), alt: '' }), slices),
    info);
  return { el, back: o.back };
}
