/** Visible, telegraphed versions of the arena hazards. */
import * as THREE from 'three';
import { BARRIER_HALF, BUMPER_R, MIST_Z, WIND_X, type HazardView } from '../sim/hazards';
import type { Effects } from './effects';
import { inkHull, paint, strip, worldUV } from './geo';
import type { Theme } from './themes';

export class HazardArt {
  readonly group = new THREE.Group();
  private bodies: THREE.Object3D[] = [];
  private warn: THREE.Mesh[] = [];
  private mist: THREE.ShaderMaterial | null = null;
  private acc = 0;
  private twist = 0;

  constructor(private view: HazardView, private theme: Theme, tile: HTMLCanvasElement) {
    const map = new THREE.CanvasTexture(tile);
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.colorSpace = THREE.SRGBColorSpace;
    const solid = (g: THREE.BufferGeometry, color: THREE.ColorRepresentation, textured = true, ink = 0.05) => {
      const geo = paint(worldUV(strip(g), 2.4), color, 0.6, 0, 1.4);
      const o = new THREE.Group();
      o.add(new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: textured ? map : null, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.06 })));
      o.add(new THREE.Mesh(inkHull(geo, ink), new THREE.MeshBasicMaterial({ color: 0x140a0c, side: THREE.BackSide })));
      return o;
    };
    for (const p of view.points) {
      const body = new THREE.Group();
      body.position.set(p.x, 0, p.z);
      if (view.id === 'steam') {
        body.add(solid(new THREE.CylinderGeometry(1.25, 1.4, 0.14, 10), 0xb0a8a8));
        for (let i = -2; i <= 2; i++) { const s = solid(new THREE.BoxGeometry(0.16, 0.12, 1.9 - Math.abs(i) * 0.3), 0x3a2a2a, false, 0.02); s.position.set(i * 0.4, 0.1, 0); body.add(s); }
      } else if (view.id === 'barriers') {
        const H = BARRIER_HALF;
        const slab = solid(new THREE.BoxGeometry(H.x * 2, H.h, H.z * 2).translate(0, H.h / 2, 0), 0xe0d0c0);
        const cap = solid(new THREE.BoxGeometry(H.x * 2 + 0.24, 0.24, H.z * 2 + 0.24).translate(0, H.h, 0), theme.accent);
        body.add(slab, cap);
      } else if (view.id === 'bumpers') {
        body.add(solid(new THREE.CylinderGeometry(BUMPER_R * 0.86, BUMPER_R * 0.96, 1.25, 12).translate(0, 0.62, 0), 0xd06a34));
        for (const y of [0.3, 0.95]) body.add(solid(new THREE.TorusGeometry(BUMPER_R * 0.95, 0.11, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0), 0xf2c23c, false, 0.03));
        body.add(solid(new THREE.CylinderGeometry(BUMPER_R * 0.6, BUMPER_R * 0.8, 0.28, 12).translate(0, 1.38, 0), 0x7a3aa0, false, 0.03));
      }
      this.group.add(body);
      this.bodies.push(body);
      const w = new THREE.Mesh(
        view.id === 'barriers' ? new THREE.PlaneGeometry(4, 1.5) : view.id === 'wind' ? new THREE.PlaneGeometry(6, 42) : new THREE.PlaneGeometry(4, 4),
        new THREE.MeshBasicMaterial({ map: hazardTexture(view.id === 'barriers' || view.id === 'wind'), transparent: true, depthWrite: false, opacity: 0, toneMapped: false }),
      );
      w.geometry.rotateX(-Math.PI / 2);
      w.position.set(p.x, 0.055, p.z);
      w.renderOrder = 2;
      if (view.id !== 'mist' && view.id !== 'wind') this.group.add(w);
      this.warn.push(w);
    }
    if (view.id === 'mist') {
      this.mist = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, toneMapped: false,
        uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(0x9ff0dc) } },
        vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */ `uniform float uT, uA; uniform vec3 uC; varying vec2 vUv; varying vec3 vP;
          float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
          float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          void main() { vec2 p = vP.xz * .32 + vP.y; float a = n(p + vec2(uT * .3, uT * .1)) * .6 + n(p * 2.4 - uT * .25) * .4;
            float e = smoothstep(0., .32, vUv.y) * smoothstep(1., .68, vUv.y); a = floor(smoothstep(.28, .8, a) * 4.) / 4.;
            gl_FragColor = vec4(uC, a * e * uA * .42); 
            #include <colorspace_fragment>
          }`,
      });
      for (const y of [0.3, 1.1, 1.9]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(30, MIST_Z * 2 + 3).rotateX(-Math.PI / 2), this.mist);
        m.position.y = y; m.renderOrder = y > 1 ? 7 : 3;
        this.group.add(m);
      }
    }
  }

  update(dt: number, time: number, fx: Effects) {
    const v = this.view;
    this.acc += dt;
    const tick = this.acc > 0.045;
    if (tick) this.acc = 0;
    v.points.forEach((p, i) => {
      const b = this.bodies[i]!, w = this.warn[i]!.material as THREE.MeshBasicMaterial;
      b.position.x = p.x; b.position.z = p.z;
      switch (v.id) {
        case 'steam':
          w.opacity = p.warn > 0 ? 0.55 + Math.sin(time * 22) * 0.3 : p.level > 0 ? 0.8 : 0.12;
          if (tick && p.warn > 0) fx.emit({ cell: 'smoke', x: p.x, y: 0.3, z: p.z, n: 1, color: 0xf2e6da, speed: [0.2, 1], up: [2, 4], size: [0.2, 0.7], life: [0.3, 0.6], alpha: 0.6, jitter: 0.6 });
          if (tick && p.level > 0) {
            fx.emit({ cell: 'puff', x: p.x, y: 0.4, z: p.z, n: 3, color: 0xfff2e6, speed: [0.4, 2], up: [9, 15], size: [0.6, 2.1], life: [0.4, 0.75], alpha: 0.85, jitter: 0.6, drag: 0.8 });
            fx.emit({ cell: 'dot', x: p.x, y: 0.5, z: p.z, n: 2, color: this.theme.glow, speed: [0.5, 2], up: [6, 13], size: [0.7, 0.2], life: [0.3, 0.6], jitter: 0.6 }, true);
          }
          break;
        case 'barriers':
          b.position.y = -(BARRIER_HALF.h + 0.2) * (1 - p.level) + (p.warn > 0 ? Math.sin(time * 50) * 0.03 : 0);
          b.visible = p.level > 0.01;
          w.opacity = p.warn > 0 ? 0.6 + Math.sin(time * 22) * 0.35 : 0.42;
          if (tick && p.level > 0.02 && p.level < 0.98) fx.dust(p.x + (Math.random() - 0.5) * 3.4, p.z, this.theme.dust, 1);
          break;
        case 'bumpers': {
          const s = 1 + p.level * 0.28 * Math.cos(time * 38);
          b.scale.set(s, 2 - s, s);
          w.opacity = 0.2;
          break;
        }
        case 'wind':
          if (tick && (p.level > 0.1 || p.warn)) for (const side of [-1, 1]) {
            const d = side * v.dir;
            fx.emit({ cell: 'line', x: side * (WIND_X + 1 + Math.random() * 5), y: 0.4 + Math.random() * 2.6, z: (Math.random() - 0.5) * 38, n: 1, color: 0xf6ffe2, dir: [0, d], cone: 0.04, speed: [12, 17], up: [0, 0.2], size: [0.9, 1.5], life: [0.35, 0.6], alpha: 0.6 * Math.max(p.level, 0.4), spin: 0, drag: 0, stretch: 1.6 });
            if (Math.random() < 0.5) fx.emit({ cell: 'leaf', x: side * (WIND_X + 1 + Math.random() * 5), y: 0.5 + Math.random() * 2.4, z: (Math.random() - 0.5) * 36, n: 1, color: 0xb8d84a, dir: [0, d], cone: 0.2, speed: [8, 13], up: [-0.5, 1.5], size: [0.35, 0.35], life: [0.6, 1.1], spin: 9, drag: 0 });
          }
          break;
        case 'dustdevil':
          w.opacity = p.level * 0.4;
          this.warn[i]!.position.set(p.x, 0.055, p.z);
          this.twist += dt * 13;
          if (tick && p.level > 0.05) for (let k = 0; k < 4; k++) {
            const y = (k / 4) * 4.2 + Math.random() * 0.8, r = 0.35 + y * 0.34, a = this.twist + k * 1.7;
            fx.emit({ cell: k === 1 ? 'chunk' : 'puff', x: p.x + Math.cos(a) * r, y, z: p.z + Math.sin(a) * r, n: 1, color: k === 1 ? 0xa87a4a : 0xf2cf96, dir: [-Math.sin(a), Math.cos(a)], cone: 0.1, speed: [6, 8], up: [0.6, 1.6], size: k === 1 ? [0.3, 0.25] : [0.5, 0.95], life: [0.22, 0.4], alpha: 0.8 * p.level, drag: 1 });
          }
          break;
        case 'mist':
          this.mist!.uniforms.uT!.value = time;
          this.mist!.uniforms.uA!.value = p.level;
          break;
      }
    });
  }
}

function hazardTexture(stripes: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = stripes ? 96 : 256;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffd23c'; g.lineWidth = 20;
  if (stripes) {
    g.beginPath(); g.rect(6, 6, 244, 84); g.clip();
    for (let i = -2; i < 9; i++) { g.beginPath(); g.moveTo(i * 38, 100); g.lineTo(i * 38 + 60, -6); g.stroke(); }
    g.lineWidth = 12; g.strokeRect(6, 6, 244, 84);
  } else {
    g.translate(128, 128); g.lineWidth = 18; g.setLineDash([34, 20]); g.beginPath(); g.arc(0, 0, 108, 0, 7); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
