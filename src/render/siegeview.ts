/** The siege made visible: three carved wards tethered to each gate, and a portcullis that means it. */
import * as THREE from 'three';
import { PITCH, SIEGE } from '../sim/constants';
import { clamp } from '../sim/math';
import type { Match } from '../sim/match';
import type { Side } from '../sim/types';
import type { Theme } from './themes';

const INK = '#170c0e';
const DOOR = { w: 7.15, h: 2.5, y: 2.0 };

type G = CanvasRenderingContext2D;
function canvas(w: number, hh: number, draw: (g: G) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const g = c.getContext('2d')!; g.lineJoin = g.lineCap = 'round';
  draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const css = (c: THREE.Color, k = 1) => `rgb(${[c.r, c.g, c.b].map((x) => Math.round(255 * Math.min(1, Math.pow(x * k, 1 / 2.2)))).join(',')})`;

/** Three different runes: a tower, a crossed hammer, an eye. Strokes in a -40..40 box. */
const RUNES: ((g: G) => void)[] = [
  (g) => { g.moveTo(-20, 32); g.lineTo(-20, -14); g.lineTo(-32, -30); g.moveTo(20, 32); g.lineTo(20, -14); g.lineTo(32, -30); g.moveTo(-20, 4); g.lineTo(20, 4); g.moveTo(0, 4); g.lineTo(0, -34); },
  (g) => { g.moveTo(0, 36); g.lineTo(0, -34); g.moveTo(-28, -34); g.lineTo(28, -34); g.lineTo(0, -6); g.closePath(); g.moveTo(-26, 18); g.lineTo(26, 18); },
  (g) => { g.moveTo(-36, 0); g.quadraticCurveTo(0, -38, 36, 0); g.quadraticCurveTo(0, 38, -36, 0); g.moveTo(10, 0); g.arc(0, 0, 10, 0, 7); g.moveTo(0, -30); g.lineTo(0, -40); g.moveTo(0, 30); g.lineTo(0, 40); },
];

/** Carved stone medallion with a glowing rune, inked like the athletes. */
function wardArt(stone: CanvasImageSource, color: THREE.Color, rune: number, mode: 'whole' | 'shell' | 'asleep'): THREE.CanvasTexture {
  return canvas(256, 256, (g) => {
    g.translate(128, 128);
    const chipped = (r: number, d: number, seed: number) => {
      g.beginPath();
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832, k = r + Math.sin(i * 12.9 + seed) * d; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
      g.closePath();
    };
    const fill = (tint: string) => { g.save(); g.clip(); g.drawImage(stone, -128, -128, 256, 256); g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(-128, -128, 256, 256); g.restore(); };
    chipped(108, 5, rune); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); fill(mode === 'asleep' ? '#8a8078' : '#f3dcb4');
    // Bevel: light from the upper left like the rest of the art.
    g.lineWidth = 9; g.strokeStyle = 'rgba(255,240,205,.6)'; g.beginPath(); g.arc(0, 0, 99, 2.7, 4.9); g.stroke();
    g.strokeStyle = 'rgba(30,12,16,.45)'; g.beginPath(); g.arc(0, 0, 99, -0.5, 1.8); g.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.39; g.save(); g.rotate(a); g.translate(0, -91); g.beginPath(); g.moveTo(-7, 6); g.lineTo(0, -8); g.lineTo(7, 6); g.closePath(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.fillStyle = mode === 'asleep' ? '#4a4040' : css(color, 1.2); g.fill(); g.restore(); }
    // The well.
    chipped(72, 3, rune + 5); g.lineWidth = 9; g.strokeStyle = INK; g.stroke();
    const r = g.createRadialGradient(0, 0, 6, 0, 0, 74);
    if (mode === 'asleep') { r.addColorStop(0, '#5a5055'); r.addColorStop(1, '#2a2024'); }
    else { r.addColorStop(0, '#fff'); r.addColorStop(0.3, css(color.clone().lerp(new THREE.Color(1, 1, 1), 0.45))); r.addColorStop(0.72, css(color)); r.addColorStop(1, css(color, 0.18)); }
    g.fillStyle = r; g.fill();
    g.scale(1.2, 1.2);
    g.beginPath(); RUNES[rune]!(g); g.lineWidth = 17; g.strokeStyle = INK; g.stroke();
    g.lineWidth = 8; g.strokeStyle = mode === 'asleep' ? '#8a7c78' : '#fffbe6'; g.stroke();
    if (mode === 'shell') {
      g.scale(1 / 1.2, 1 / 1.2);
      // Dwarven stone plates bolted over the front.
      for (let i = 0; i < 4; i++) {
        g.save(); g.rotate((i / 4) * 6.2832 + 0.785);
        g.beginPath(); g.moveTo(-40, -112); g.lineTo(40, -112); g.lineTo(52, -60); g.lineTo(18, -26); g.lineTo(-18, -26); g.lineTo(-52, -60); g.closePath();
        g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); fill('#d8a860');
        for (const x of [-22, 22]) { g.beginPath(); g.arc(x, -88, 8, 0, 7); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#ffd98a'; g.fill(); }
        g.restore();
      }
    }
  });
}

/** Scorched, cracked stone left on the ground under a broken ward. */
function rubbleArt(stone: CanvasImageSource): THREE.CanvasTexture {
  return canvas(256, 256, (g) => {
    g.translate(128, 128);
    const s = g.createRadialGradient(0, 0, 10, 0, 0, 120); s.addColorStop(0, 'rgba(20,8,14,.75)'); s.addColorStop(0.6, 'rgba(20,8,14,.45)'); s.addColorStop(1, 'rgba(20,8,14,0)');
    g.fillStyle = s; g.fillRect(-128, -128, 256, 256);
    g.strokeStyle = INK; g.lineWidth = 5;
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2; g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a + 0.2) * 52, Math.sin(a + 0.2) * 52); g.lineTo(Math.cos(a) * (80 + (i % 3) * 14), Math.sin(a) * (80 + (i % 3) * 14)); g.stroke(); }
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4, d = 18 + ((i * 37) % 74), q = 9 + ((i * 13) % 13);
      g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d); g.rotate(i);
      g.beginPath(); for (let k = 0; k < 5; k++) { const b = (k / 5) * 6.2832; g.lineTo(Math.cos(b) * q * (1 + (k % 2) * 0.3), Math.sin(b) * q * 0.8); } g.closePath();
      g.lineWidth = 7; g.stroke(); g.save(); g.clip(); g.drawImage(stone, -40, -40, 80, 80); g.fillStyle = 'rgba(255,226,180,.35)'; g.fillRect(-40, -40, 80, 80); g.restore(); g.restore();
    }
  });
}

/** Heavy timber gate with iron straps, painted on the same terrain stone and inked. */
function doorArt(iron: CanvasImageSource, color: THREE.Color): THREE.CanvasTexture {
  const W = 1024, H = 358;
  return canvas(W, H, (g) => {
    const n = 13;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * W, w = W / n, k = 0.8 + ((i * 7) % 5) * 0.07;
      const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, `rgb(${150 * k},${92 * k},${50 * k})`); l.addColorStop(0.25, `rgb(${176 * k},${112 * k},${64 * k})`); l.addColorStop(1, `rgb(${96 * k},${54 * k},${32 * k})`);
      g.fillStyle = l; g.fillRect(x, 0, w, H);
      g.strokeStyle = 'rgba(50,22,14,.65)'; g.lineWidth = 3;
      for (let q = 0; q < 4; q++) { const gx = x + w * (0.2 + q * 0.2); g.beginPath(); g.moveTo(gx, 0); g.bezierCurveTo(gx + 7 * Math.sin(i + q), H * 0.3, gx - 8 * Math.cos(i * q), H * 0.6, gx + 3, H); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    }
    const plate = (path: () => void, tint: string) => { g.beginPath(); path(); g.closePath(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.save(); g.clip(); g.drawImage(iron, 0, 0, W, W); g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, W, H); g.restore(); };
    for (const y of [38, H - 92]) {
      plate(() => g.rect(-10, y, W + 20, 54), '#9a94a4');
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, y + 4, W, 9);
      for (let i = 0; i < 13; i++) { const x = (i + 0.5) * (W / 13); g.beginPath(); g.arc(x, y + 27, 13, 0, 7); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#e8b45a'; g.fill(); g.beginPath(); g.arc(x - 4, y + 22, 4, 0, 7); g.fillStyle = '#fff2c8'; g.fill(); }
    }
    // The seal of the house, in its marker colour.
    plate(() => { g.moveTo(W / 2 - 92, 60); g.lineTo(W / 2 + 92, 60); g.lineTo(W / 2 + 92, 190); g.lineTo(W / 2, 318); g.lineTo(W / 2 - 92, 190); }, '#b8b0c0');
    g.save(); g.translate(W / 2, 168); g.scale(1.55, 1.55); g.beginPath(); RUNES[0]!(g); g.lineWidth = 20; g.strokeStyle = INK; g.stroke(); g.lineWidth = 10; g.strokeStyle = css(color, 1.3); g.stroke(); g.restore();
    g.strokeStyle = INK; g.lineWidth = 16; g.strokeRect(0, 0, W, H);
  });
}

const GLOW_FRAG = 'uniform vec3 uColor; uniform float uK; varying vec2 vUv; void main(){ float r=length(vUv-.5)*2.; float a=pow(max(0.,1.-r),2.2)*uK; gl_FragColor=vec4(uColor*a,1.); }';
const BEAM_FRAG = 'uniform vec3 uColor; uniform float uK,uTime; varying vec2 vUv; void main(){ float w=sin(vUv.x*22.-uTime*7.)*.13+sin(vUv.x*9.+uTime*4.)*.1; float d=abs(vUv.y-.5+w*.8); float a=(smoothstep(.13,.02,d)+smoothstep(.5,.0,d)*.35)*uK; gl_FragColor=vec4(mix(uColor,vec3(1.),smoothstep(.06,.0,d)*.8)*a,1.); }';
const RING_FRAG = 'uniform vec3 uColor; uniform float uK,uTime,uAt; varying vec2 vUv; void main(){ float near=smoothstep(.16,.0,abs(vUv.x-uAt)); float bars=.55+.45*step(.5,fract(vUv.x*42.+vUv.y*1.2-uTime*.8)); float a=(1.-vUv.y)*(1.-vUv.y)*bars*(uK*near); gl_FragColor=vec4(mix(uColor,vec3(1.),.25)*a,1.); }';
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const SPRITE = 'varying vec2 vUv; uniform float uSize; void main(){ vUv=uv; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uSize; gl_Position=projectionMatrix*c; }';

const additive = (frag: string, color: THREE.Color, vert = VERT) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, vertexShader: vert, fragmentShader: frag,
  uniforms: { uColor: { value: color.clone() }, uK: { value: 0 }, uTime: { value: 0 }, uAt: { value: 0.5 }, uSize: { value: 1 } },
});

interface WardView { sprite: THREE.Sprite; glow: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; rubble: THREE.Mesh; whole: THREE.Texture; shell: THREE.Texture; asleep: THREE.Texture; pop: number; back: number }
interface EndView { door: THREE.Group; lift: number; vel: number; kick: number; wards: WardView[]; spill: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; ring: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }

export class SiegeView {
  readonly group = new THREE.Group();
  /** Indexed by the side that defends it. */
  readonly ends: [EndView, EndView];
  private textures: THREE.Texture[] = [];

  constructor(private m: Match, theme: Theme, stone: CanvasImageSource, marks: [THREE.Color, THREE.Color]) {
    const keep = <T extends THREE.Texture>(t: T) => { this.textures.push(t); return t; };
    const rubble = keep(rubbleArt(stone)), quad = new THREE.PlaneGeometry(1, 1);
    this.ends = ([0, 1] as Side[]).map((side): EndView => {
      const f = m.forts[side], end = f.end, z = end * PITCH.halfLength, mark = marks[side];
      const face = new THREE.MeshLambertMaterial({ map: keep(doorArt(stone, mark)), emissive: 0xffffff, emissiveIntensity: 0.16 });
      face.emissiveMap = face.map;
      const edge = new THREE.MeshLambertMaterial({ color: 0x4a2c1c });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(DOOR.w, DOOR.h, 0.42), [edge, edge, edge, edge, face, face]);
      const door = new THREE.Group();
      door.add(slab);
      // Iron teeth along the bottom.
      const iron = new THREE.MeshLambertMaterial({ color: 0x6a6470 });
      for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 5).rotateX(Math.PI), iron); t.position.set(-3.2 + i * 0.8, -DOOR.h / 2 - 0.18, 0); door.add(t); }
      door.position.set(0, DOOR.y, z - end * 0.25);
      this.group.add(door);

      const wards = f.seals.map((s): WardView => {
        const whole = keep(wardArt(stone, mark, s.index, 'whole')), shell = keep(wardArt(stone, mark, s.index, 'shell')), asleep = keep(wardArt(stone, mark, s.index, 'asleep'));
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: whole, alphaTest: 0.5, toneMapped: false }));
        sprite.position.set(s.pos.x, s.pos.y, s.pos.z); sprite.renderOrder = 4;
        const glow = new THREE.Mesh(quad, additive(GLOW_FRAG, mark, SPRITE));
        glow.position.copy(sprite.position); glow.renderOrder = 3; glow.frustumCulled = false;
        // A crackling tether to the gate: these three are what is holding it shut.
        const to = new THREE.Vector3(s.pos.x ? Math.sign(s.pos.x) * 3.4 : 0, s.pos.x ? 3.1 : 3.3, z - end * 0.5), from = sprite.position.clone();
        const len = to.distanceTo(from), beam = new THREE.Mesh(quad, additive(BEAM_FRAG, mark));
        beam.position.copy(to).add(from).multiplyScalar(0.5); beam.scale.set(len, 0.85, 1); beam.renderOrder = 6;
        beam.rotation.z = Math.atan2(to.y - from.y, to.x - from.x);
        beam.visible = !!s.pos.x;
        const rub = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: rubble, transparent: true, depthWrite: false, toneMapped: false, color: theme.wallTint }));
        rub.position.set(s.pos.x, 0.04, s.pos.z - end * 0.5); rub.renderOrder = 1; rub.visible = false;
        this.group.add(sprite, glow, beam, rub);
        return { sprite, glow, beam, rubble: rub, whole, shell, asleep, pop: 0, back: 1 };
      });

      // Light pouring out over the pitch while the gate is up.
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(15, 13).rotateX(-Math.PI / 2), additive(GLOW_FRAG, mark.clone().lerp(new THREE.Color(1, 0.85, 0.5), 0.45)));
      spill.position.set(0, 0.06, z - end * 4); spill.renderOrder = 2;
      // The ring that turns carriers away, lit only where one is about to touch it.
      const arc = new THREE.CylinderGeometry(SIEGE.zone, SIEGE.zone, 1.5, 72, 1, true, end > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
      const ring = new THREE.Mesh(arc, additive(RING_FRAG, mark)); ring.position.set(0, 0.75, z); ring.renderOrder = 6;
      this.group.add(spill, ring);
      return { door, lift: 0, vel: 0, kick: 0, wards, spill, ring };
    }) as [EndView, EndView];
  }

  pop(side: Side, index: number) { this.ends[side].wards[index]!.pop = 1; }
  shudder(side: Side) { this.ends[side].kick = 1; }

  update(dt: number, time: number) {
    const m = this.m, h = m.holder;
    for (const side of [0, 1] as Side[]) {
      const f = m.forts[side], v = this.ends[side];
      // Flung up on a spring, dropped by gravity.
      // Small fixed steps: one long frame must not make the spring explode.
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const h1 = Math.min(left, 1 / 120);
        if (f.open) { v.vel += ((1 - v.lift) * 190 - v.vel * 13) * h1; v.lift += v.vel * h1; }
        else if (v.lift > 0) { v.vel -= 26 * h1; v.lift += v.vel * h1; if (v.lift <= 0) { v.lift = 0; v.vel = 0; v.kick = 1; } } else v.vel = 0;
      }
      v.kick = Math.max(0, v.kick - dt * 3.5);
      const late = f.open && !f.jammed && f.left < SIEGE.warn ? Math.sin(time * 46) * 0.05 : 0;
      v.door.position.y = DOOR.y + clamp(v.lift, 0, 1.25) * 2.72 + late + Math.sin(time * 60) * v.kick * 0.05;
      v.spill.material.uniforms.uK!.value = clamp(v.lift, 0, 1) * (0.42 + Math.sin(time * (f.left < SIEGE.warn ? 16 : 6)) * 0.12);
      f.seals.forEach((s, i) => {
        const w = v.wards[i]!, awake = s.alive && !f.open;
        w.back = s.alive ? Math.min(1, w.back + dt * 2.2) : 0;
        w.pop = Math.max(0, w.pop - dt * 3);
        w.sprite.visible = s.alive; w.rubble.visible = !s.alive;
        const mat = w.sprite.material;
        mat.map = s.shieldUntil > m.now ? w.shell : awake ? w.whole : w.asleep;
        const grow = w.back < 1 ? 1 - Math.pow(1 - w.back, 3) * Math.cos(w.back * 9) : 1;
        w.sprite.scale.setScalar(SIEGE.sealRadius * 2.55 * grow * (1 + w.pop * 0.25));
        w.sprite.position.y = s.pos.y + Math.sin(time * 1.7 + i * 2) * 0.07;
        mat.rotation = Math.sin(time * 0.8 + i * 2.1) * 0.05;
        const g = w.glow.material.uniforms;
        g.uSize!.value = 5.6; g.uK!.value = awake ? 0.62 + Math.sin(time * 3.4 + i) * 0.14 + w.pop : 0;
        const b = w.beam.material.uniforms;
        b.uK!.value = awake ? 0.8 : 0; b.uTime!.value = time;
      });
      const r = v.ring.material.uniforms;
      r.uTime!.value = time;
      let k = 0;
      if (h && h.side !== side) {
        const dx = h.pos.x, dz = h.pos.z - f.end * PITCH.halfLength, d = Math.hypot(dx, dz);
        k = clamp(1 - (d - SIEGE.zone) / 4.5, 0, 1);
        const a = Math.atan2(dx, dz), start = f.end > 0 ? Math.PI / 2 : -Math.PI / 2;
        r.uAt!.value = (((a - start) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / Math.PI;
      }
      r.uK!.value += (k * 0.95 - r.uK!.value) * Math.min(1, dt * 10);
    }
  }

  dispose() { for (const t of this.textures) t.dispose(); }
}
