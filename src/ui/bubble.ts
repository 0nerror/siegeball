/** Hand-inked speech bubbles: round for talking, jagged for shouting. Drawn to fit whatever is said. */
import { Rng } from '../sim/math';
import { h } from './dom';

const NS = 'http://www.w3.org/2000/svg';

/** Outline around a w by h text box. `tail` is where the point goes, relative to the box's top left. */
export function bubblePath(w: number, hh: number, shout: boolean, tail: [number, number], seed: number): { d: string; pad: number } {
  const r = new Rng(seed), cx = w / 2, cy = hh / 2, pad = shout ? 26 : 16;
  const P = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const at = Math.atan2(tail[1] - cy, tail[0] - cx);
  if (!shout) {
    // A slightly wonky superellipse with one curved tail.
    const pts: [number, number][] = [], n = 36, a = w / 2 + 13, b = hh / 2 + 10;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = 1 + (r.next() - 0.5) * 0.012;
      pts.push([cx + Math.sign(c) * Math.abs(c) ** 0.5 * a * k, cy + Math.sign(s) * Math.abs(s) ** 0.5 * b * k]);
    }
    const near = pts.map((p, i) => [Math.hypot(p[0] - tail[0], p[1] - tail[1]), i] as const).sort((p, q) => p[0] - q[0])[0]![1];
    let d = '';
    for (let i = 0; i < n; i++) {
      const j = (near + 1 + i) % n, p = pts[j]!;
      d += i ? `L${P(...p)}` : `M${P(...p)}`;
      if (i === n - 2) { const q = pts[(near + 1) % n]!; d += `Q${P((p[0] + tail[0]) / 2, (p[1] + tail[1]) / 2)} ${P(...tail)}Q${P((q[0] * 0.6 + tail[0] * 0.4), (q[1] * 0.6 + tail[1] * 0.4))} ${P(...q)}`; break; }
    }
    return { d: `${d}Z`, pad };
  }
  // Spikes, longer at the corners, with the longest pointing at whoever is yelling.
  const n = Math.max(11, Math.round((w + hh) / 26)), out: string[] = [];
  let bi = 0, bd = 9;
  for (let i = 0; i < n; i++) { const q = Math.abs(Math.atan2(Math.sin((i / n) * 6.2832 - at), Math.cos((i / n) * 6.2832 - at))); if (q < bd) { bd = q; bi = i; } }
  const edge = (t: number, g: number): [number, number] => {
    const c = Math.cos(t), s = Math.sin(t);
    return [cx + Math.sign(c) * Math.abs(c) ** 0.55 * (w / 2 + g), cy + Math.sign(s) * Math.abs(s) ** 0.55 * (hh / 2 + g)];
  };
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    out.push(P(...(i === bi ? tail : edge(t + (r.next() - 0.5) * 0.12, 17 + r.next() * 9))), P(...edge(t + Math.PI / n, 6)));
  }
  return { d: `M${out.join('L')}Z`, pad };
}

export class Bubble {
  readonly el: HTMLElement;
  private svg = document.createElementNS(NS, 'svg');
  private shadow = document.createElementNS(NS, 'path');
  private path = document.createElementNS(NS, 'path');
  private text = h('p');
  private seed = 1;
  constructor(cls: string) {
    this.shadow.setAttribute('class', 'shade'); this.path.setAttribute('class', 'ink');
    this.svg.append(this.shadow, this.path); this.svg.setAttribute('aria-hidden', 'true');
    this.el = h('div', { class: `bubble ${cls}`, hidden: true });
    const body = h('div', { class: 'body' });
    body.append(this.svg, this.text);
    this.el.append(body);
  }
  /** `tail` maps the text box size to where the point should reach. */
  show(text: string, shout: boolean, tail: (w: number, h: number) => [number, number]) {
    this.text.textContent = text;
    this.el.classList.toggle('shout', shout);
    this.el.hidden = false;
    const w = this.text.offsetWidth, hh = this.text.offsetHeight;
    const { d, pad } = bubblePath(w, hh, shout, tail(w, hh), this.seed++);
    this.svg.setAttribute('viewBox', `${-pad} ${-pad} ${w + pad * 2} ${hh + pad * 2}`);
    Object.assign(this.svg.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${w + pad * 2}px`, height: `${hh + pad * 2}px` });
    this.path.setAttribute('d', d); this.shadow.setAttribute('d', d);
    // Restart the entrance.
    this.el.classList.remove('in'); void this.el.offsetWidth; this.el.classList.add('in');
  }
  hide() { this.el.hidden = true; }
}
