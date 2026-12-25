/** The Siegestone: supplied bronze cage around a crackling arcane core, plus trail and ground marker. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { lerp } from '../sim/math';
import type { Match } from '../sim/match';
import { assetUrl } from './atlas';
import { inkHull, merge, paint, strip } from './geo';

export interface BallLook { core: string; spark: string; cage: string }
export const DEFAULT_LOOK: BallLook = { core: '#a63cff', spark: '#f0b8ff', cage: '#a8763e' };

const TRAIL = 22;

export class BallView {
  readonly group = new THREE.Group();
  private spin = new THREE.Group();
  private core: THREE.ShaderMaterial;
  private halo: THREE.Sprite;
  private marker: THREE.Mesh;
  private pool: THREE.Mesh;
  private trail: THREE.Mesh;
  private pts: THREE.Vector3[] = [];
  private trailPos: Float32Array;
  readonly world = new THREE.Vector3();
  readonly color: THREE.Color;
  readonly spark: THREE.Color;

  constructor(scene: THREE.Object3D, private look: BallLook, glowTex: THREE.Texture) {
    this.color = new THREE.Color(look.core);
    this.spark = new THREE.Color(look.spark);
    this.core = new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: { uTime: { value: 0 }, uA: { value: this.color }, uB: { value: this.spark }, uHot: { value: 0 } },
      vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        uniform float uTime, uHot; uniform vec3 uA, uB; varying vec3 vP, vN;
        float h(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
        float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main() {
          vec3 q = vP * 7.;
          float a = n(q + uTime * 1.6), b = n(q * 1.9 - uTime * 2.1);
          float vein = 1. - smoothstep(.0, .13, abs(a - b));
          float rim = 1. - abs(normalize(vN).z);
          vec3 c = mix(uA * .55, uA * 1.25, smoothstep(.3, .7, a));
          c = mix(c, uB * 1.5, vein); c += uB * pow(rim, 2.5) * .8;
          c = mix(c, vec3(1., .75, .3) * 1.6, uHot * (.4 + vein * .6));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.375, 3), this.core);
    this.spin.add(core);
    this.group.add(this.spin);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: this.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    this.halo.scale.setScalar(2.5); this.halo.renderOrder = 6;
    this.group.add(this.halo);
    void glowTex;

    const ringMat = new THREE.MeshBasicMaterial({ map: markerTexture(), transparent: true, depthWrite: false, color: this.spark, toneMapped: false });
    this.marker = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), ringMat);
    this.marker.renderOrder = 3;
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTexture(), color: this.color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.5 }));
    this.pool.renderOrder = 2;

    this.trailPos = new Float32Array(TRAIL * 2 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3).setUsage(THREE.DynamicDrawUsage));
    const al = new Float32Array(TRAIL * 2), idx: number[] = [];
    for (let i = 0; i < TRAIL; i++) { al[i * 2] = al[i * 2 + 1] = 1 - i / (TRAIL - 1); if (i + 1 < TRAIL) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('aA', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uC: { value: this.color.clone() }, uS: { value: 0 } },
      vertexShader: 'attribute float aA; varying float vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 uC; uniform float uS; varying float vA; void main() { gl_FragColor = vec4(mix(uC, vec3(1.), vA * vA * .6), vA * vA * uS); }',
    }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 6;
    scene.add(this.group, this.marker, this.pool, this.trail);
  }

  /** Bronze cage and runes from the supplied prop, restyled to match the cover art. */
  async load() {
    const gltf = await new GLTFLoader().loadAsync(assetUrl('props/siegestone.glb'));
    gltf.scene.updateMatrixWorld(true);
    const cage: THREE.BufferGeometry[] = [], rune: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || /crystal/i.test(m.name)) return;
      const g = strip(m.geometry.clone().applyMatrix4(m.matrixWorld));
      g.deleteAttribute('uv');
      (/cage/i.test(m.name) ? cage : rune).push(paint(g, 0xffffff));
    });
    const c = merge(cage), r = merge(rune);
    if (c) {
      this.spin.add(new THREE.Mesh(c, new THREE.MeshToonMaterial({ color: this.look.cage, emissive: this.look.cage, emissiveIntensity: 0.35 })));
      this.spin.add(new THREE.Mesh(inkHull(c, 0.022), new THREE.MeshBasicMaterial({ color: 0x170c0e, side: THREE.BackSide })));
    }
    if (r) this.spin.add(new THREE.Mesh(r, new THREE.MeshBasicMaterial({ color: 0xffe9a0, toneMapped: false })));
  }

  /** Drawn position minus the rules' position. Only ever visual: eases to the thrower's hand and back. */
  private readonly off = new THREE.Vector3();

  update(m: Match, alpha: number, dt: number, time: number, cam: THREE.Camera, hand: THREE.Vector3 | null = null) {
    const b = m.ball, w = this.world;
    w.set(lerp(b.prev.x, b.pos.x, alpha), lerp(b.prev.y, b.pos.y, alpha), lerp(b.prev.z, b.pos.z, alpha));
    const k0 = Math.min(1, dt * (b.holder >= 0 ? 22 : 14));
    if (hand) this.off.lerp(new THREE.Vector3().subVectors(hand, w), k0); else this.off.multiplyScalar(1 - k0);
    w.add(this.off);
    // A phase reset teleports the stone; do not draw a streak across the pitch.
    if (this.pts[0] && this.pts[0].distanceTo(w) > 5) this.pts.length = 0;
    this.group.position.copy(w);
    this.spin.rotation.set(b.spin * 0.6, b.spin * 0.35, b.spin * 0.8);
    const held = b.holder >= 0;
    this.core.uniforms.uTime!.value = time;
    this.core.uniforms.uHot!.value += ((b.rocket ? 1 : 0) - this.core.uniforms.uHot!.value) * Math.min(1, dt * 10);
    const pulse = 1 + Math.sin(time * 6) * 0.06;
    this.group.scale.setScalar(held ? 0.94 : 1.08);
    this.halo.scale.setScalar((held ? 2.1 : 2.9) * pulse);
    this.halo.material.opacity = held ? 0.5 : 0.75;
    this.marker.visible = !held && m.phase !== 'goal';
    this.marker.position.set(w.x, 0.05, w.z);
    this.marker.rotation.y = time * 1.8;
    this.marker.scale.setScalar(Math.max(0.45, 1.15 - w.y * 0.09));
    this.pool.position.set(w.x, 0.045, w.z);
    (this.pool.material as THREE.MeshBasicMaterial).opacity = 0.42 / (1 + w.y * 0.25);

    const v = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
    this.pts.unshift(w.clone());
    if (this.pts.length > TRAIL) this.pts.pop();
    const camPos = cam.position, dir = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = 0; i < TRAIL; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)]!, q = this.pts[Math.min(i + 1, this.pts.length - 1)]!;
      dir.subVectors(p, q);
      if (dir.lengthSq() > 1e-6 || i === 0) side.crossVectors(dir, camPos.clone().sub(p)).normalize();
      const k = (b.rocket ? 0.62 : 0.36) * (1 - i / TRAIL);
      this.trailPos.set([p.x + side.x * k, p.y + side.y * k, p.z + side.z * k, p.x - side.x * k, p.y - side.y * k, p.z - side.z * k], i * 6);
    }
    (this.trail.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    const s = (this.trail.material as THREE.ShaderMaterial).uniforms;
    s.uS!.value += ((held ? 0 : Math.min(0.85, Math.max(0, v - 5) / 13)) - s.uS!.value) * Math.min(1, dt * 12);
    if (b.rocket) s.uC!.value.set(1, 0.5, 0.12); else s.uC!.value.copy(this.color);
  }

  dispose() { for (const o of [this.group, this.marker, this.pool, this.trail]) o.removeFromParent(); }
}

let halo: THREE.CanvasTexture | null = null;
export function haloTexture(): THREE.CanvasTexture {
  if (halo) return halo;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.3, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  halo = new THREE.CanvasTexture(c);
  return halo;
}
function markerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64, 64); g.lineWidth = 9; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, 48, i * 2.094, i * 2.094 + 1.35); g.stroke(); }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill();
  return new THREE.CanvasTexture(c);
}
