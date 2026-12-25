/** Small typed DOM helpers. No framework: menus are plain elements rebuilt on navigation. */
type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'html') el.innerHTML = String(v); // only ever called with markup from this codebase
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') el.style.cssText = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids);
  return el;
}
function add(el: Element, kids: Child[]) {
  for (const c of kids) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) add(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

/** Write text only when it changed, so per-frame HUD updates never touch layout for nothing. */
export function setText(el: HTMLElement, s: string) { if (el.textContent !== s) el.textContent = s; }
export function setVar(el: HTMLElement, k: string, v: string) { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); }
export function toggle(el: HTMLElement, cls: string, on: boolean) { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); }

export interface Option<T> { v: T; label: string; hint?: string }

/** A labelled row of mutually exclusive buttons. */
export function choice<T>(label: string, options: Option<T>[], get: () => T, set: (v: T) => void, note?: string): HTMLElement {
  const buttons = options.map((o) => h('button', {
    type: 'button', class: 'opt', role: 'radio', title: o.hint,
    onclick: () => { set(o.v); paint(); },
  }, o.label));
  const paint = () => buttons.forEach((b, i) => b.setAttribute('aria-checked', String(options[i]!.v === get())));
  paint();
  return h('div', { class: 'row' },
    h('div', { class: 'row-label' }, h('span', null, label), note ? h('small', null, note) : null),
    h('div', { class: 'opts', role: 'radiogroup', 'aria-label': label }, buttons));
}
export const onOff = (label: string, get: () => boolean, set: (v: boolean) => void, note?: string) =>
  choice(label, [{ v: true, label: 'On' }, { v: false, label: 'Off' }], get, set, note);

export function slider(label: string, get: () => number, set: (v: number) => void): HTMLElement {
  const out = h('output', null, `${Math.round(get() * 100)}`);
  const input = h('input', {
    type: 'range', min: 0, max: 100, step: 5, value: Math.round(get() * 100), 'aria-label': label,
    oninput: () => { set(+input.value / 100); out.textContent = input.value; },
  });
  return h('div', { class: 'row' }, h('div', { class: 'row-label' }, h('span', null, label)), h('div', { class: 'slide' }, input, out));
}

export const button = (label: string, onclick: () => void, cls = 'btn', extra: Props = {}) =>
  h('button', { type: 'button', class: cls, onclick, ...extra }, label);
