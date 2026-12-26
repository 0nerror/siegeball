/** Settings, applied live and saved on every change. */
import type { App, Screen } from '../app';
import { ACTIONS, ACTION_NAMES, DEFAULT_KEYS, PAD_LABELS, keyLabel, rebind, type Action } from '../input/input';
import type { Settings } from '../save/store';
import { button, choice, h, onOff, slider } from './dom';
import { focusFirst } from './nav';

type Tab = 'Sound' | 'Video' | 'Play' | 'Controls' | 'Save data';
let tab: Tab = 'Sound';

export function settingsScreen(app: App): Screen {
  const back = () => { app.input.capture = null; app.pop(); };
  const s = app.settings;
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => { s[k] = v; app.applySettings(true); };
  const get = <K extends keyof Settings>(k: K) => () => s[k];
  const body = h('div', { class: 'sheet settings' });
  const tabs = (['Sound', 'Video', 'Play', 'Controls', 'Save data'] as Tab[]).map((t) => button(t, () => { tab = t; paint(); }, 'tab', { role: 'tab' }));

  const pages: Record<Tab, () => (HTMLElement | null)[]> = {
    Sound: () => [
      app.mixer.clipCount !== 0 ? null : h('p', { class: 'warn' }, 'The sound recordings could not be loaded. Check your connection, then press any key to try again.'),
      onOff('Mute everything', get('muted'), set('muted')),
      slider('Master', get('master'), set('master')), slider('Impacts and stone', get('sfx'), set('sfx')), slider('Crowd', get('crowd'), set('crowd')),
      onOff('Commentary', get('commentary'), set('commentary'), 'Speech bubbles from Pip and Brann'), onOff('Athlete banter', get('banter'), set('banter'), 'Short bubbles over players at special moments'),
    ],
    Video: () => [
      choice('Graphics', [{ v: 'high' as const, label: 'High' }, { v: 'low' as const, label: 'Low' }], get('quality'), set('quality'), app.inMatch ? 'Crowd and particles change next match' : 'Low suits older laptops'),
      onOff('Screen shake', get('shake'), set('shake')),
      onOff('Reduced motion', get('reducedMotion'), set('reducedMotion'), 'No shake, slow motion or fly-in camera'),
      onOff('Team outlines', get('teamOutlines'), set('teamOutlines'), 'Blue for home, orange for away'),
      choice('Text size', [{ v: 1, label: 'Normal' }, { v: 1.15, label: 'Large' }, { v: 1.3, label: 'Huge' }], get('textScale'), set('textScale')),
    ],
    Play: () => [
      onOff('Switch for me', get('autoSwitch'), set('autoSwitch'), 'Hand you a nearby defender when the stone is lost'),
      onOff('Mouse aim', get('mouseAim'), set('mouseAim'), 'Pass and throw towards the mouse pointer instead of the way you are moving'),
    ],
    Controls: () => [
      app.input.local === 'touch' ? h('p', null, 'On this screen: drag your left thumb to move, push past the ring to sprint, and use the buttons on the right. The controls below are for a keyboard or gamepad.') : null,
      h('p', null, 'Choose a control to change it, then press the new key, or click the same button with the mouse button you want. Escape always pauses as well.'),
      h('table', { class: 'keys' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Keyboard and mouse'), h('th', null, 'Gamepad'))),
        h('tbody', null, ACTIONS.map((a) => h('tr', null, h('th', { scope: 'row' }, ACTION_NAMES[a]), h('td', null, keyButton(a)), h('td', null, h('kbd', null, PAD_LABELS[a])))))),
      button('Restore default controls', () => { s.keys = structuredClone(DEFAULT_KEYS); app.applySettings(true); paint(); }),
    ],
    'Save data': () => {
      const r = app.store.data.records;
      let sure = false;
      const wipe: HTMLButtonElement = button('Erase progress', () => {
        if (!sure) { sure = true; wipe.textContent = 'Erase everything? This cannot be undone'; wipe.classList.add('danger'); return; }
        app.store.resetProgress(); paint();
      });
      return [
        h('dl', { class: 'records' }, ([['Matches', r.played], ['Wins', r.won], ['Biggest win', r.biggestWin], ['Goals', r.goals], ['Knockouts', r.knockouts], ['Trophies', r.trophies]] as [string, number][]).map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
        h('p', null, app.store.persistent ? 'Saved in this browser only. Erasing removes your championship, career, stones and records. Settings stay.' : 'This browser is blocking storage, so nothing is being saved.'),
        app.inMatch ? h('p', { class: 'warn' }, 'Leave the match before erasing progress.') : wipe,
      ];
    },
  };
  const keyButton = (a: Action): HTMLButtonElement => {
    const b: HTMLButtonElement = button(s.keys[a].length ? s.keys[a].map(keyLabel).join(' or ') : 'Not set', () => {
      // Only one control waits at a time.
      if (body.querySelector('.listening')) { paint(a); body.querySelector<HTMLElement>(`[data-action="${a}"]`)?.click(); return; }
      b.textContent = 'Press a key or click here'; b.classList.add('listening');
      app.input.capture = (code) => {
        if (code !== 'Escape' || a === 'pause') { s.keys = rebind(s.keys, a, code); app.applySettings(true); }
        paint(a);
      };
    }, 'key', { 'data-action': a });
    return b;
  };
  const paint = (focus?: Action) => {
    app.input.capture = null;
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b.textContent === tab)));
    body.replaceChildren(...pages[tab]().filter((x): x is HTMLElement => !!x));
    if (focus) body.querySelector<HTMLElement>(`[data-action="${focus}"]`)?.focus();
    else if (!document.activeElement || document.activeElement === document.body) focusFirst(el);
  };
  const el: HTMLElement = h('section', { class: 'screen sheet-screen' }, h('header', { class: 'bar' }, button('Back', back, 'btn small', { 'data-focus': true }), h('h1', null, 'Settings')), h('div', { class: 'tabs', role: 'tablist' }, tabs), body);
  paint();
  return { el, back };
}
