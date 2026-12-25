/** Pooled comic effects: inked particles, ground rings, impact words. No allocations per hit. */
import * as THREE from 'three';
import { Rng } from '../sim/math';

const rng = new Rng(90210);
const INK = '#170c0e';

// ---- particle sheet ---------------------------------------------------------

export const CELL = { puff: 0, star: 1, chunk: 2, spark: 3, dot: 4, leaf: 5, confetti: 6, smoke: 7, wisp: 8, line: 9, bolt: 10, feather: 11, bone: 12, gear: 13, note: 14, petal: 15 } as const;
export type CellName = keyof typeof CELL;

function sheet(): THREE.CanvasTexture {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S * 4;
  const g = c.getContext('2d')!;
  g.lineJoin = g.lineCap = 'round';
  const cell = (name: CellName, draw: () => void) => {
    const i = CELL[name];
    g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); draw(); g.restore();
  };
  const inked = (path: () => void, fill: string, w = 9) => {
    g.beginPath(); path(); g.closePath(); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); g.fillStyle = fill; g.fill();
  };
  const blob = (r: number, n: number, d: number) => () => {
    for (let i = 0; i <= n * 8; i++) { const a = (i / (n * 8)) * Math.PI * 2, k = r + Math.abs(Math.sin((a * n) / 2)) * d; g.lineTo(Math.cos(a) * k, Math.sin(a) * k * 0.86); }
  };
  cell('puff', () => { inked(blob(34, 6, 14), '#fff', 8); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.ellipse(6, 16, 34, 20, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-6, -6, 30, 22, 0, 0, 7); g.fill(); });
  const star = (n: number, R: number, r: number) => () => { for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? r : R; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } };
  cell('star', () => inked(star(5, 52, 23), '#fff', 10));
  cell('chunk', () => { inked(() => { g.moveTo(-34, 12); g.lineTo(-20, -26); g.lineTo(14, -34); g.lineTo(38, -4); g.lineTo(18, 30); g.lineTo(-16, 32); }, '#fff', 9); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(-34, 12); g.lineTo(38, -4); g.lineTo(18, 30); g.lineTo(-16, 32); g.fill(); });
  cell('spark', () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-58, 0); g.quadraticCurveTo(10, -12, 58, 0); g.quadraticCurveTo(10, 12, -58, 0); g.fill(); });
  cell('dot', () => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 58); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); });
  cell('leaf', () => { inked(() => { g.moveTo(-46, 6); g.quadraticCurveTo(-6, -38, 46, -4); g.quadraticCurveTo(0, 34, -46, 6); }, '#fff', 7); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-40, 5); g.lineTo(34, -3); g.stroke(); });
  cell('confetti', () => inked(() => { g.rect(-26, -15, 52, 30); }, '#fff', 6));
  cell('smoke', () => { inked(blob(40, 7, 12), '#fff', 6); });
  cell('wisp', () => { const r = g.createRadialGradient(0, 14, 0, 0, 14, 34); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, -60); g.quadraticCurveTo(40, 10, 0, 50); g.quadraticCurveTo(-40, 10, 0, -60); g.fill(); });
  cell('line', () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-60, 0); g.lineTo(40, -5); g.lineTo(60, 0); g.lineTo(40, 5); g.fill(); });
  cell('bolt', () => inked(() => { g.moveTo(8, -52); g.lineTo(-24, 8); g.lineTo(-2, 6); g.lineTo(-10, 52); g.lineTo(26, -10); g.lineTo(4, -8); }, '#fff', 8));
  cell('feather', () => { inked(() => { g.moveTo(-50, 14); g.quadraticCurveTo(-10, -34, 50, -20); g.quadraticCurveTo(24, 26, -50, 14); }, '#fff', 6); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 12, 0); g.lineTo(i * 12 + 12, 12); g.stroke(); } });
  cell('bone', () => inked(() => { g.moveTo(-26, -8); g.arc(-34, -14, 12, 0.6, 4.6, true); g.arc(-34, 14, 12, 1.6, 5.6, true); g.lineTo(26, 8); g.arc(34, 14, 12, 3.6, 1.6, true); g.arc(34, -14, 12, 4.6, 2.6, true); }, '#fff', 7));
  cell('gear', () => { inked(() => { for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, k = i % 4 < 2 ? 46 : 33; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } }, '#fff', 8); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); });
  cell('note', () => { g.fillStyle = INK; g.fillRect(-10, -50, 20, 60); g.beginPath(); g.arc(0, 36, 13, 0, 7); g.fill(); });
  cell('petal', () => inked(() => { g.moveTo(-30, 0); g.quadraticCurveTo(0, -36, 30, 0); g.quadraticCurveTo(0, 22, -30, 0); }, '#fff', 5));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

interface P {
  on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  g: number; drag: number; life: number; max: number; s0: number; s1: number; r: number; vr: number;
  cell: number; cr: number; cg: number; cb: number; a: number; floor: number; stretch: number;
}

export interface Emit {
  cell: CellName; x: number; y: number; z: number; color?: THREE.Color | number; n?: number;
  /** Launch speed range and upward bias. */
  speed?: [number, number]; up?: [number, number]; dir?: [number, number]; cone?: number;
  size?: [number, number]; life?: [number, number]; gravity?: number; drag?: number; spin?: number; alpha?: number; jitter?: number; bounce?: boolean; stretch?: number;
}

class Layer {
  readonly mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private next = 0;
  private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute;
  constructor(scene: THREE.Object3D, tex: THREE.Texture, private max: number, additive: boolean) {
    const g = new THREE.PlaneGeometry(1, 1);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.B = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const [n, a] of [['iPos', this.A], ['iRot', this.B], ['iCol', this.C]] as const) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMap: { value: tex } },
      vertexShader: /* glsl */ `
        attribute vec4 iPos, iRot, iCol; varying vec2 vUv; varying vec4 vC;
        void main() {
          vec2 c = vec2(mod(iRot.z, 4.), 3. - floor(iRot.z / 4.));
          vUv = (uv * .98 + .01 + c) / 4.; vC = iCol;
          float s = sin(iRot.x), k = cos(iRot.x);
          vec2 p = position.xy * vec2(iRot.y, 1.) * iPos.w; p = vec2(p.x * k - p.y * s, p.x * s + p.y * k);
          vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); mv.xy += p;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; varying vec2 vUv; varying vec4 vC;
        void main() { vec4 t = texture2D(uMap, vUv); t.rgb *= vC.rgb; t.a *= vC.a; if (t.a < .01) discard; gl_FragColor = t; 
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 9 : 8;
    this.mesh.count = 0;
    scene.add(this.mesh);
    for (let i = 0; i < max; i++) this.ps.push({ on: false } as P);
  }
  spawn(): P { const p = this.ps[this.next]!; this.next = (this.next + 1) % this.max; p.on = true; return p; }
  update(dt: number) {
    let n = 0;
    const a = this.A.array as Float32Array, b = this.B.array as Float32Array, c = this.C.array as Float32Array;
    for (const p of this.ps) {
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; continue; }
      p.vy -= p.g * dt;
      const d = Math.max(0, 1 - p.drag * dt);
      p.vx *= d; p.vz *= d; if (p.g <= 0) p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor && p.vy < 0) { p.y = p.floor; p.vy *= -0.45; p.vx *= 0.6; p.vz *= 0.6; p.vr *= 0.5; }
      p.r += p.vr * dt;
      const t = 1 - p.life / p.max, i = n * 4;
      a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = p.s0 + (p.s1 - p.s0) * Math.sqrt(t);
      b[i] = p.r; b[i + 1] = p.stretch; b[i + 2] = p.cell;
      c[i] = p.cr; c[i + 1] = p.cg; c[i + 2] = p.cb; c[i + 3] = p.a * Math.min(1, (1 - t) * 3);
      n++;
    }
    this.mesh.count = n;
    if (!n) return;
    for (const at of [this.A, this.B, this.C]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 4); at.needsUpdate = true; }
  }
  clear() { for (const p of this.ps) p.on = false; }
}

// ---- impact words -----------------------------------------------------------

const wordCache = new Map<string, THREE.CanvasTexture>();
function wordTexture(word: string, fill: string, burst: string): THREE.CanvasTexture {
  const key = `${word}|${fill}|${burst}`;
  let t = wordCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const g = c.getContext('2d')!;
  g.translate(256, 144); g.lineJoin = 'round';
  if (burst) {
    const n = 15;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + 0.1, k = i % 2 ? 0.68 : 0.9 + rng.next() * 0.1; g.lineTo(Math.cos(a) * 246 * k, Math.sin(a) * 136 * k); }
    g.closePath(); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); g.fillStyle = burst; g.fill();
  }
  g.rotate(-0.07);
  let size = 150;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  do { size -= 6; g.font = `${size}px Bangers, Impact, sans-serif`; } while (g.measureText(word).width > (burst ? 330 : 470) && size > 30);
  g.lineWidth = size * 0.24; g.strokeStyle = INK; g.strokeText(word, 4, 9);
  g.lineWidth = size * 0.18; g.strokeText(word, 0, 0);
  g.fillStyle = fill; g.fillText(word, 0, 0);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  wordCache.set(key, t);
  if (wordCache.size > 60) { const k = wordCache.keys().next().value!; wordCache.get(k)!.dispose(); wordCache.delete(k); }
  return t;
}

interface Word { s: THREE.Sprite; life: number; max: number; size: number; vy: number }

// ---- ground rings -----------------------------------------------------------

interface Ring { m: THREE.Mesh; mat: THREE.ShaderMaterial; life: number; max: number; from: number; to: number }

export class Effects {
  private readonly solid: Layer;
  private readonly glow: Layer;
  private words: Word[] = [];
  private wordAt = 0;
  private rings: Ring[] = [];
  private ringAt = 0;
  readonly tex: THREE.Texture;
  private c = new THREE.Color();
  density = 1;

  constructor(scene: THREE.Object3D, max = 700) {
    this.tex = sheet();
    this.solid = new Layer(scene, this.tex, max, false);
    this.glow = new Layer(scene, this.tex, Math.round(max * 0.7), true);
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
      s.visible = false; s.renderOrder = 30;
      scene.add(s);
      this.words.push({ s, life: 0, max: 1, size: 1, vy: 0 });
    }
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color() }, uA: { value: 1 }, uW: { value: 0.12 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform vec3 uColor; uniform float uA, uW; varying vec2 vUv; void main() { float r = length(vUv); float w = uW * (1. + .35 * sin(atan(vUv.y, vUv.x) * 9.)); float a = smoothstep(1. - w - .05, 1. - w, r) * (1. - smoothstep(.95, 1., r)); if (a * uA < .01) discard; gl_FragColor = vec4(uColor, a * uA); \n#include <colorspace_fragment>\n }',
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat);
      m.visible = false; m.renderOrder = 3; m.position.y = 0.06;
      scene.add(m);
      this.rings.push({ m, mat, life: 0, max: 1, from: 0, to: 1 });
    }
  }

  emit(e: Emit, glow = false) {
    const L = glow ? this.glow : this.solid;
    let n = (e.n ?? 1) * this.density;
    n = Math.floor(n) + (rng.next() < n % 1 ? 1 : 0);
    const col = this.c.set(e.color ?? 0xffffff);
    const [s0, s1] = e.size ?? [0.5, 0.8], [v0, v1] = e.speed ?? [1, 3], [u0, u1] = e.up ?? [1, 3], [l0, l1] = e.life ?? [0.4, 0.7];
    const base = e.dir ? Math.atan2(e.dir[0], e.dir[1]) : 0, cone = e.dir ? e.cone ?? 0.6 : Math.PI, j = e.jitter ?? 0.15;
    for (let i = 0; i < n; i++) {
      const p = L.spawn(), a = base + rng.range(-cone, cone), v = rng.range(v0, v1);
      p.x = e.x + rng.range(-j, j); p.y = e.y + rng.range(-j, j) * 0.5; p.z = e.z + rng.range(-j, j);
      p.vx = Math.sin(a) * v; p.vz = Math.cos(a) * v; p.vy = rng.range(u0, u1);
      p.g = e.gravity ?? 0; p.drag = e.drag ?? 1.5; p.life = p.max = rng.range(l0, l1);
      const k = rng.range(0.75, 1.25); p.s0 = s0 * k; p.s1 = s1 * k;
      p.r = rng.range(0, 6.28); p.vr = (e.spin ?? 2) * rng.range(-1, 1);
      p.cell = CELL[e.cell]; p.a = e.alpha ?? 1; p.floor = e.bounce ? 0.12 : -99; p.stretch = e.stretch ?? 1;
      const t = rng.range(0.88, 1.1); p.cr = col.r * t; p.cg = col.g * t; p.cb = col.b * t;
    }
  }

  word(text: string, x: number, y: number, z: number, o: { fill?: string; burst?: string; size?: number; life?: number } = {}) {
    const w = this.words[this.wordAt++ % this.words.length]!;
    w.s.material.map = wordTexture(text, o.fill ?? '#fff3c8', o.burst ?? '');
    w.s.material.needsUpdate = true;
    w.s.position.set(x, y, z);
    w.s.visible = true;
    w.life = w.max = o.life ?? 0.75; w.size = o.size ?? 3; w.vy = 1.4;
    w.s.material.rotation = rng.range(-0.14, 0.14);
  }

  ring(x: number, z: number, from: number, to: number, color: THREE.ColorRepresentation, life = 0.5, width = 0.14) {
    const r = this.rings[this.ringAt++ % this.rings.length]!;
    r.m.position.x = x; r.m.position.z = z; r.m.visible = true;
    r.from = from; r.to = to; r.life = r.max = life;
    r.mat.uniforms.uColor!.value.set(color); r.mat.uniforms.uW!.value = width;
  }

  dust(x: number, z: number, color: number, n = 5, dir?: [number, number]) {
    this.emit({ cell: 'puff', x, y: 0.2, z, color, n, speed: [0.8, 3], up: [0.4, 1.6], size: [0.25, 0.8], life: [0.25, 0.5], drag: 3, alpha: 0.85, spin: 1, dir });
  }

  update(dt: number) {
    this.solid.update(dt); this.glow.update(dt);
    for (const w of this.words) {
      if (w.life <= 0) continue;
      w.life -= dt;
      const t = 1 - w.life / w.max;
      // Slam in oversized, settle, then drift.
      const k = t < 0.16 ? 1.7 - (t / 0.16) * 0.75 : t < 0.26 ? 0.95 + ((t - 0.16) / 0.1) * 0.05 : 1;
      w.s.scale.set(w.size * k, w.size * k * 0.5625, 1);
      w.s.position.y += w.vy * dt * (t > 0.3 ? 1 : 0);
      w.s.material.opacity = Math.min(1, (1 - t) * 5);
      if (w.life <= 0) w.s.visible = false;
    }
    for (const r of this.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      const t = 1 - Math.max(0, r.life) / r.max, k = r.from + (r.to - r.from) * (1 - (1 - t) ** 2.2);
      r.m.scale.set(k, 1, k);
      r.mat.uniforms.uA!.value = 1 - t * t;
      if (r.life <= 0) r.m.visible = false;
    }
  }

  clear() {
    this.solid.clear(); this.glow.clear();
    for (const w of this.words) { w.life = 0; w.s.visible = false; }
    for (const r of this.rings) { r.life = 0; r.m.visible = false; }
  }
}

// ---- brazier flames ---------------------------------------------------------

export function flameMesh(spots: { x: number; y: number; z: number; s: number }[], ghost: boolean): { mesh: THREE.Object3D; time: { value: number } } {
  const g = new THREE.PlaneGeometry(1.5, 2.2).translate(0, 1, 0), time = { value: 0 };
  const at = new Float32Array(spots.length * 4);
  spots.forEach((s, i) => at.set([s.x, s.y, s.z, s.s], i * 4));
  g.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uTime: time, uA: { value: new THREE.Color(ghost ? 0x0a6a5a : 0xd8380c) }, uB: { value: new THREE.Color(ghost ? 0x3fe0b8 : 0xff9a1c) }, uC: { value: new THREE.Color(ghost ? 0xe0fff4 : 0xfff0a0) } },
    vertexShader: `attribute vec4 iAt; varying vec2 vUv; varying float vP; void main() { vUv = uv; vP = iAt.x * 1.7 + iAt.z;
      vec4 mv = viewMatrix * vec4(iAt.xyz, 1.); mv.xy += position.xy * iAt.w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uA, uB, uC; varying vec2 vUv; varying float vP;
      void main() {
        vec2 p = vec2((vUv.x - .5) * 2., vUv.y);
        float t = floor(uTime * 12.) / 12. + vP;
        p.x += (sin(p.y * 7. - t * 9.) * .16 + sin(p.y * 13. - t * 14.) * .07) * p.y;
        float w = (1. - p.y) * (.35 + .5 * sqrt(max(p.y, 0.) + .03)) * 1.15;
        float d = abs(p.x) / max(w, .001);
        float h = .92 + sin(t * 11.) * .06;
        if (d > 1. || p.y > h) discard;
        float in2 = abs(p.x) / max(w * .62 * (1. - p.y * .55), .001), in3 = abs(p.x) / max(w * .34 * (1. - p.y * 1.1), .001);
        vec3 c = d > .84 ? vec3(.09, .03, .03) : uA;
        if (in2 < 1. && p.y < .74) c = uB;
        if (in3 < 1. && p.y < .5) c = uC;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(g, mat, spots.length);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return { mesh, time };
}
