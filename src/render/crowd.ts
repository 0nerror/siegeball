/** Spectators cut from the approved illustrated art. One draw call for the whole bowl. */
import * as THREE from 'three';
import { TEAM_IDS, type TeamId } from '../data/teams';
import { Rng } from '../sim/math';
import { assetUrl, cutCell, loadAtlas, loadImage } from './atlas';
import type { Theme } from './themes';

const CELL = 128, COLS = 6, POSES: [('idle' | 'action'), string][] = [['idle', 'S'], ['idle', 'SE'], ['idle', 'SW'], ['action', 'throw_windup_E'], ['action', 'stagger_E'], ['idle', 'N']];

let sheet: Promise<THREE.CanvasTexture> | null = null;
/** Small shared atlas of every race idling and cheering. Built once, reused by all venues. */
function crowdSheet(): Promise<THREE.CanvasTexture> {
  sheet ??= (async () => {
    const meta = await loadAtlas();
    const c = document.createElement('canvas');
    c.width = CELL * COLS; c.height = CELL * TEAM_IDS.length;
    const g = c.getContext('2d')!;
    await Promise.all(TEAM_IDS.map(async (id, row) => {
      const t = meta.teams[id];
      const [idle, action] = await Promise.all([t.idle, t.action].map((s) => loadImage(assetUrl(`illustrated/${s.file}`))));
      POSES.forEach(([kind, name], col) => {
        const f = t[kind].frames[name]!, im = kind === 'idle' ? idle! : action!;
        const ppu = kind === 'idle' ? t.idlePixelsPerUnit : t.actionPixelsPerUnit;
        // Common scale across races: 3.5 world units per cell.
        const s = CELL / 3.5 / ppu;
        const cell = cutCell(im, f.cell, s);
        g.save();
        g.beginPath(); g.rect(col * CELL + 3, row * CELL + 3, CELL - 6, CELL - 6); g.clip();
        g.drawImage(cell, col * CELL + CELL / 2 - f.anchor[0] * s, row * CELL + CELL - 4 - f.anchor[1] * s);
        g.restore();
      });
    }));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  })();
  sheet.catch(() => { sheet = null; });
  return sheet;
}

export interface Seat { x: number; y: number; z: number; shade: number; /** Seen from behind, in the foreground. */ back?: boolean }

export class Crowd {
  mesh!: THREE.InstancedMesh;
  private mat!: THREE.ShaderMaterial;
  /** 0 calm .. 1 delirious. */
  excitement = 0.15;

  async build(seats: Seat[], theme: Theme, home: TeamId, away: TeamId): Promise<THREE.Object3D> {
    const tex = await crowdSheet();
    const rng = new Rng(4242);
    const g = new THREE.PlaneGeometry(3.5, 3.5);
    g.translate(0, 1.75 - 0.11, 0);
    this.mat = new THREE.ShaderMaterial({
      alphaToCoverage: true, side: THREE.DoubleSide, transparent: theme.ghosts, toneMapped: false,
      uniforms: {
        uMap: { value: tex }, uTime: { value: 0 }, uExcite: { value: 0.1 }, uTint: { value: new THREE.Vector3(...theme.crowdTint) },
        uFog: { value: new THREE.Color(theme.fog) }, uRange: { value: new THREE.Vector2(theme.fogNear, theme.fogFar) }, uGhost: { value: theme.ghosts ? 1 : 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeat; attribute vec4 aLook;
        uniform float uTime, uExcite; varying vec2 vUv; varying float vShade; varying float vDepth; varying vec3 vCloth;
        void main() {
          // Everybody dressed themselves this morning: a banner-coloured wash per spectator.
          float k = fract(aLook.x * 7.31 + aLook.y * 3.7);
          vCloth = k < .22 ? vec3(1.25, .62, .55) : k < .44 ? vec3(1.3, 1.02, .5) : k < .6 ? vec3(1., .68, 1.3) : k < .76 ? vec3(.62, 1.02, .72) : k < .9 ? vec3(.66, .86, 1.3) : vec3(1.1, 1., .88);
          float ph = aLook.x * 6.283;
          float hype = clamp(uExcite * 1.6 - aLook.y, 0., 1.);
          float beat = abs(sin(uTime * (3.2 + aLook.x * 2.6) + ph));
          float cheer = step(.35, hype) * step(.35, fract(uTime * (1.1 + aLook.x) + aLook.x));
          float col = aLook.z > 4.5 ? 5. : mix(aLook.z, 3. + step(.5, aLook.x), cheer);
          vUv = vec2((uv.x + col) / ${COLS}., (uv.y + aLook.w) / ${TEAM_IDS.length}.);
          vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
          float flip = aLook.x > .5 ? 1. : -1.;
          vec3 w = aSeat.xyz + right * position.x * flip * .82 + vec3(0., position.y * .82 + beat * (.06 + hype * .55), 0.);
          vShade = aSeat.w;
          vec4 mv = viewMatrix * vec4(w, 1.);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec3 uTint, uFog; uniform vec2 uRange; uniform float uGhost;
        varying vec2 vUv; varying float vShade; varying float vDepth; varying vec3 vCloth;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          float a = clamp((t.a - .45) / max(fwidth(t.a), 1e-3) + .5, 0., 1.);
          if (a < .1) discard;
          float l = dot(t.rgb, vec3(.3, .59, .11));
          vec3 c = t.rgb * mix(vec3(1.), vCloth, .75) * uTint * vShade * 1.15;
          // Flatten contrast so the stands read as a warm mass behind the action, not as noise.
          c = mix(c, uFog * .3, .2);
          c = mix(c, (vec3(.10, .55, .48) * (.35 + l * 3.)) * vShade, uGhost * .8);
          c = mix(c, uFog, smoothstep(uRange.x, uRange.y, vDepth) * .85);
          gl_FragColor = vec4(c, a * mix(1., .72, uGhost));
          #include <colorspace_fragment>
        }`,
    });
    const n = seats.length;
    const seat = new Float32Array(n * 4), look = new Float32Array(n * 4);
    seats.forEach((s, i) => {
      seat.set([s.x, s.y, s.z, s.shade * rng.range(0.82, 1.12)], i * 4);
      const r = rng.next();
      const id = r < 0.52 ? home : r < 0.72 ? away : rng.pick(TEAM_IDS);
      look.set([rng.next(), rng.next(), s.back ? 5 : Math.floor(rng.next() * 3), TEAM_IDS.length - 1 - TEAM_IDS.indexOf(id)], i * 4);
    });
    g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(seat, 4));
    g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    this.mesh = new THREE.InstancedMesh(g, this.mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'crowd';
    return this.mesh;
  }

  update(dt: number, time: number) {
    this.excitement = Math.max(0.12, this.excitement - dt * 0.28);
    const u = this.mat.uniforms;
    u.uTime!.value = time;
    u.uExcite!.value += (this.excitement - u.uExcite!.value) * Math.min(1, dt * 5);
  }
  cheer(k: number) { this.excitement = Math.max(this.excitement, k); }
}
