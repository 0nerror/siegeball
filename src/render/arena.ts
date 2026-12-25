/**
 * Builds a finished venue around a supplied greybox GLB: textured masonry, a full spectator
 * bowl, arcades, towers, banners, gates and theme pieces. Static geometry is merged by material.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ARENAS, type ArenaId } from '../data/arenas';
import { CRESTS } from '../data/crests';
import { TEAMS, type TeamId } from '../data/teams';
import { PITCH } from '../sim/constants';
import { Rng } from '../sim/math';
import { assetUrl, terrainTile } from './atlas';
import { Crowd, type Seat } from './crowd';
import { buildFloor } from './floor';
import { bowlPath, inkHull, merge, paint, strip, sweep, worldUV } from './geo';
import { THEMES, type Theme } from './themes';

const INK = 0x140a0c;
/** Bright because they multiply the dark grass tile. */
const LEAF = [0xe8ffb0, 0xffffc0, 0xc8f0a0].map((c) => new THREE.Color(c).multiplyScalar(1.7));
/** GLB parts replaced by better ones, or that would block the broadcast camera. */
const DROP = /^(Pitch|Center|Endline|Siege_arc|Touchline|Tier|Bench|Side_banner|Banner_post|Goal_glow|Flag_|Bunting|Banner_stripe)/;
const PROP = /^(Basalt_spire|Lava_crystal|Furnace|Chimney|Ancient_trunk|Leaf_cluster|Tomb|Ghost_lamp|Scrap_crate|Scrap_wheel|Colossal_horn)/;

const ROWS_LOW = 4, ROWS_HIGH = 5, TREAD = 1.15, RISE = 0.62, PODIUM = 2.1, MID = 3.3;
const LOW_TOP = PODIUM + ROWS_LOW * RISE, LOW_OFF = ROWS_LOW * TREAD;
const HIGH_BASE = LOW_TOP + MID;
const TOP_OFF = LOW_OFF + ROWS_HIGH * TREAD, TOP_Y = HIGH_BASE + ROWS_HIGH * RISE;
const NEAR_X = 15.5;

const gradient = (() => {
  const t = new THREE.DataTexture(new Uint8Array([88, 150, 208, 255]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

type Bucket = 'wall' | 'trim' | 'solid' | 'glow' | 'leaf';

export interface Flame { x: number; y: number; z: number; s: number }

export class Arena {
  readonly group = new THREE.Group();
  readonly theme: Theme;
  readonly crowd = new Crowd();
  readonly flames: Flame[] = [];
  private spinners: { o: THREE.Object3D; rate: number }[] = [];
  private portals: THREE.ShaderMaterial[] = [];
  /** 0 is the gate at -z. */
  readonly portalMeshes: THREE.Mesh[] = [];
  private animated: { value: number }[] = [];
  private disposables: { dispose(): void }[] = [];
  private portalFlash: [number, number] = [0, 0];

  constructor(readonly id: ArenaId) { this.theme = THEMES[id]; }

  async build(home: TeamId, away: TeamId, quality: 'low' | 'high', marks: [THREE.Color, THREE.Color]) {
    const theme = this.theme, id = this.id;
    const venueHome = ARENAS[id].home;
    const [gltf, wallTile, trimTile, leafTile, floor] = await Promise.all([
      new GLTFLoader().loadAsync(assetUrl(`arenas/${id}.glb`)),
      terrainTile(theme.wall), terrainTile(theme.trim), terrainTile('silverbough'),
      buildFloor(theme, venueHome, quality === 'high' ? 3072 : 1536),
    ]);
    this.group.add(floor);
    const bins: Record<Bucket, THREE.BufferGeometry[]> = { wall: [], trim: [], solid: [], glow: [], leaf: [] };
    const ink: THREE.BufferGeometry[] = [];
    const add = (b: Bucket, g: THREE.BufferGeometry, color: THREE.ColorRepresentation, o: { uv?: number; ao?: number; y0?: number; y1?: number; ink?: number; keepUv?: boolean } = {}) => {
      let geo = strip(g);
      if (!o.keepUv) geo = worldUV(geo, o.uv ?? 3.4);
      paint(geo, color, o.ao ?? 1, o.y0 ?? 0, o.y1 ?? 1);
      if (o.ink !== 0) ink.push(inkHull(geo, o.ink ?? 0.045));
      bins[b].push(geo);
    };

    // ---- supplied greybox: walls, gate towers, lintels and themed set pieces ----
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((n) => {
      const mesh = n as THREE.Mesh;
      if (!mesh.isMesh || DROP.test(mesh.name)) return;
      const name = mesh.name, mat = mesh.material as THREE.MeshStandardMaterial;
      const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      g.computeBoundingBox();
      const c = g.boundingBox!.getCenter(new THREE.Vector3());
      if (PROP.test(name)) {
        // Far-side props become pilasters on the gallery between the two tiers.
        if (c.x > 0) return;
        const k = 1.35, ox = -(18.9 + LOW_OFF - 0.55);
        g.translate(23.1, 0, 0);
        g.translate(0, 0, -Math.round(c.z / 8) * 8);
        g.scale(k, k, k);
        g.translate(ox, LOW_TOP - 0.1, Math.round(c.z / 8) * 9.2);
      }
      if (/glow$/.test(mat.name)) add('glow', g, theme.glow);
      else if (/shadow$/.test(mat.name)) add('wall', g, new THREE.Color(theme.wallTint).multiplyScalar(theme.wallGain ?? 1), { ao: 0.6, y0: 0, y1: 1.6 });
      else if (/accent$/.test(mat.name)) {
        if (/Leaf/.test(name)) add('leaf', g, LEAF[0]!, { ao: 0.6, y0: c.y - 1, y1: c.y + 1, uv: 2 });
        else if (/horn/i.test(name)) add('solid', g, 0xf0e2c0, { ao: 0.55, y0: LOW_TOP, y1: LOW_TOP + 4 });
        else add('trim', g, theme.trimTint, { uv: 2.6 });
      } else if (/wood/i.test(mat.name)) add('solid', g, 0x6a4026, { ao: 0.6, y0: 0, y1: 4 });
      else add('solid', g, 0xf0dfb8);
    });
    disposeScene(gltf.scene);

    // ---- spectator bowl ----
    const seats: Seat[] = [];
    const glowTint = new THREE.Color(theme.glow), wallTint = new THREE.Color(theme.wallTint).multiplyScalar(theme.wallGain ?? 1), trimTint = new THREE.Color(theme.trimTint);
    const shade = (k: number, base = wallTint) => base.clone().multiplyScalar(k);
    const tier = (rows: number, off: number, y: number, dark: number) => {
      for (let r = 0; r < rows; r++) {
        const o0 = off + r * TREAD, y0 = y + r * RISE;
        add('wall', sweep({ off: o0, y: y0 }, { off: o0 + TREAD, y: y0 }, NEAR_X, 3.4), shade(0.42 * dark), { keepUv: true, ink: 0 });
        add('trim', sweep({ off: o0 + TREAD, y: y0 }, { off: o0 + TREAD, y: y0 + RISE }, NEAR_X, 3.4), shade(0.55 * dark, trimTint), { keepUv: true, ink: 0 });
        const path = bowlPath(o0 + TREAD * 0.45, NEAR_X, 1.22);
        for (const p of path) seats.push({ x: p.x + (srnd(p.s + r) - 0.5) * 0.35, y: y0, z: p.z + (srnd(p.s * 3 + r) - 0.5) * 0.35, shade: (0.72 + 0.28 * (r / rows)) * dark });
      }
    };
    // Podium, lit from below by whatever is bubbling in the moat.
    const podium = sweep({ off: 0, y: -1.2 }, { off: 0, y: PODIUM }, NEAR_X, 3.4);
    add('wall', podium, wallTint, { keepUv: true, ink: 0 });
    tintLow(bins.wall.at(-1)!, glowTint, -1.2, 1.7, 1.1);
    this.railing(add, 0, PODIUM, theme);
    tier(ROWS_LOW, 0.3, PODIUM, 1);
    add('wall', sweep({ off: LOW_OFF + 0.3, y: LOW_TOP }, { off: LOW_OFF + 0.3, y: HIGH_BASE }, NEAR_X, 3.4), shade(0.62), { keepUv: true, ink: 0 });
    this.railing(add, LOW_OFF + 0.35, HIGH_BASE, theme);
    tier(ROWS_HIGH, LOW_OFF + 0.6, HIGH_BASE, 0.84);
    add('wall', sweep({ off: TOP_OFF + 0.6, y: TOP_Y }, { off: TOP_OFF + 2.2, y: TOP_Y }, NEAR_X, 3.4), shade(0.5), { keepUv: true, ink: 0 });

    // Near side: a sunken standing terrace, seen over the shoulders of the front rows.
    for (let r = 0; r < 4; r++) {
      const x = 17.1 + r * 1.5, y = -0.95 - r * 0.8;
      add('wall', new THREE.BoxGeometry(1.5, 0.8, 58).translate(x + 0.1, y - 0.4, 0), shade(0.4), { ink: 0 });
      for (let z = -27; z < 27; z += 1.18) seats.push({ x: x + (srnd(z * 5 + r) - 0.5) * 0.3, y, z: z + (r % 2) * 0.55 + (srnd(z + r * 7) - 0.5) * 0.4, shade: 0.5 - r * 0.07, back: true });
    }

    // ---- arcades ----
    this.arcade(add, theme, TOP_OFF + 1.3, TOP_Y, 4.3, 4.5, 0.8, 1);
    this.arcade(add, theme, LOW_OFF + 0.28, LOW_TOP + 0.05, 3.3, MID - 0.25, 0.3, 0.82);

    // ---- towers with braziers ----
    const crown = bowlPath(TOP_OFF + 1.4, NEAR_X, 0.5), total = crown.at(-1)!.s;
    const towers: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const p = crown.reduce((a, b) => (Math.abs(b.s - (total * i) / 8) < Math.abs(a.s - (total * i) / 8) ? b : a));
      const ang = Math.atan2(p.nx, p.nz);
      const at = (g: THREE.BufferGeometry, y: number) => g.rotateY(ang).translate(p.x, y, p.z);
      const h = 7.4;
      add('wall', at(new THREE.BoxGeometry(2.7, h, 2.7), TOP_Y + h / 2), wallTint, { ao: 0.55, y0: TOP_Y, y1: TOP_Y + 5 });
      add('trim', at(new THREE.BoxGeometry(3.3, 0.5, 3.3), TOP_Y + h), trimTint);
      add('trim', at(new THREE.BoxGeometry(3.05, 0.35, 3.05), TOP_Y + h * 0.62), trimTint);
      for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]] as const) add('wall', at(new THREE.BoxGeometry(0.75, 0.9, 0.75).translate(dx, 0, dz), TOP_Y + h + 0.65), wallTint);
      add('trim', at(new THREE.CylinderGeometry(0.95, 0.5, 0.8, 8), TOP_Y + h + 0.9), 0x8a6a4a);
      this.flames.push({ x: p.x, y: TOP_Y + h + 1.35, z: p.z, s: 2.1 });
      towers.push(new THREE.Vector3(p.x, TOP_Y + h, p.z));
    }
    // Braziers on the podium give the lower bowl some life.
    for (const z of [-20, -9.6, 9.6, 20]) {
      const x = -18.55;
      add('trim', new THREE.CylinderGeometry(0.55, 0.3, 0.6, 8).translate(x, PODIUM + 0.9, z), 0x8a6a4a);
      add('wall', new THREE.BoxGeometry(0.7, 0.7, 0.7).translate(x, PODIUM + 0.35, z), wallTint);
      this.flames.push({ x, y: PODIUM + 1.25, z, s: 1.15 });
    }

    this.gates(add, theme, marks);
    this.themePieces(add, towers);

    // ---- bake it all down ----
    const mats: Record<Bucket, THREE.Material> = {
      wall: toon(wallTile), trim: toon(trimTile), solid: toon(null), leaf: toon(leafTile),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    for (const b of Object.keys(bins) as Bucket[]) {
      const g = merge(bins[b]);
      if (!g) continue;
      const m = new THREE.Mesh(g, mats[b]);
      m.name = `static-${b}`;
      this.group.add(m);
    }
    const hull = merge(ink);
    if (hull) {
      const m = new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
      m.name = 'static-ink';
      this.group.add(m);
    }

    this.moat(theme);
    this.banners(venueHome, away === venueHome ? home : away);
    this.bunting(towers, [home, away]);
    this.sky(theme);

    // Leave gaps in the crowd where set pieces and braziers stand.
    const blocked = (s: Seat) => s.y > LOW_TOP - 0.8 && s.y < HIGH_BASE - 0.5 && s.x < -18 && [-18.4, -9.2, 0, 9.2, 18.4].some((z) => Math.abs(s.z - z) < 1.7);
    const use = seats.filter((s) => !blocked(s) && (quality === 'high' || srnd(s.x * 7 + s.z) > 0.35));
    this.group.add(await this.crowd.build(use, theme, home, away));

    const [sk, gr, hi] = theme.hemi;
    this.group.add(new THREE.HemisphereLight(sk, gr, hi));
    const sun = new THREE.DirectionalLight(...theme.sun);
    sun.position.set(18, 30, 16);
    this.group.add(sun);
  }

  private railing(add: Adder, off: number, y: number, theme: Theme) {
    for (const [o, h] of [[off - 0.12, 0.34]] as const) {
      add('trim', sweep({ off: o, y: y - 0.1 }, { off: o, y: y + h }, NEAR_X, 2.6), theme.trimTint, { keepUv: true, ink: 0 });
      add('trim', sweep({ off: o, y: y + h }, { off: o + 0.42, y: y + h }, NEAR_X, 2.6), new THREE.Color(theme.trimTint).multiplyScalar(1.15), { keepUv: true, ink: 0 });
      add('solid', sweep({ off: o - 0.02, y: y - 0.2 }, { off: o - 0.02, y: y - 0.1 }, NEAR_X, 2.6), INK, { keepUv: true, ink: 0 });
    }
  }

  private arcade(add: Adder, theme: Theme, off: number, y: number, span: number, h: number, depth: number, dim: number) {
    const path = bowlPath(off, NEAR_X, 0.25), total = path.at(-1)!.s;
    const n = Math.round(total / span), w = total / n;
    const tint = new THREE.Color(theme.wallTint).multiplyScalar(dim * (theme.wallGain ?? 1)), trim = new THREE.Color(theme.trimTint).multiplyScalar(dim);
    let k = 0;
    for (let i = 0; i < n; i++) {
      while (path[k + 1] && path[k]!.s < (i + 0.5) * w) k++;
      const p = path[k]!;
      const place = (g: THREE.BufferGeometry) => g.rotateY(Math.atan2(p.nx, p.nz)).translate(p.x, y, p.z);
      if (theme.arch === 'trunk') {
        // Living columns: gnarled trunks that fork into the canopy.
        const lean = (srnd(i * 3.1) - 0.5) * 0.35;
        add('solid', place(new THREE.CylinderGeometry(0.28, 0.6, h * 1.05, 6).rotateZ(lean).translate(-w / 2, h * 0.5, 0)), 0x6b4a30, { ao: 0.5, y0: y, y1: y + h });
        add('solid', place(new THREE.TorusGeometry(w / 2, 0.2, 5, 10, Math.PI).scale(1, 0.8, 1).translate(0, h * 0.62, 0)), 0x7a5636, { ao: 0.7, y0: y, y1: y + h });
        if (depth > 0.5) for (let q = 0; q < 3; q++) {
          const g = new THREE.IcosahedronGeometry(1.25 + srnd(i + q * 9) * 0.9, 1);
          jitter(g, 0.22, i * 7 + q);
          add('leaf', place(g.translate((q - 1) * w * 0.36, h * 1.1 + srnd(i * 5 + q) * 1.2, srnd(q + i) - 0.5)), LEAF[(i + q) % 3]!, { uv: 2.4, ao: 0.5, y0: y + h * 0.8, y1: y + h * 1.7 });
        }
        continue;
      }
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
      const hole = new THREE.Path(), a = w * 0.33, spring = h * 0.46;
      hole.moveTo(-a, 0.001); hole.lineTo(-a, spring);
      if (theme.arch === 'round') hole.absarc(0, spring, a, Math.PI, 0, true);
      else if (theme.arch === 'pointed') { hole.quadraticCurveTo(-a * 0.9, spring + a * 0.9, 0, Math.min(h * 0.92, spring + a * 1.5)); hole.quadraticCurveTo(a * 0.9, spring + a * 0.9, a, spring); }
      else { hole.lineTo(-a * 0.7, h * 0.76); hole.lineTo(a * 0.7, h * 0.76); }
      hole.lineTo(a, spring); hole.lineTo(a, 0.001); hole.closePath();
      s.holes.push(hole);
      add('wall', place(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 7 }).translate(0, 0, -depth / 2)), tint, { ao: 0.6, y0: y, y1: y + h, ink: depth > 0.5 ? 0.05 : 0.03 });
      add('trim', place(new THREE.BoxGeometry(w * 0.2, h * 1.02, depth + 0.35).translate(-w / 2, h / 2, 0)), trim, { ao: 0.6, y0: y, y1: y + h });
      if (depth > 0.5) {
        add('trim', place(new THREE.BoxGeometry(w * 1.02, 0.45, depth + 0.5).translate(0, h + 0.2, 0)), trim);
        for (const d of [-0.25, 0.25]) add('wall', place(new THREE.BoxGeometry(w * 0.26, 0.75, depth).translate(w * d, h + 0.8, 0)), tint);
      } else add('solid', place(new THREE.PlaneGeometry(w * 0.7, h * 0.9).rotateY(Math.PI).translate(0, h * 0.45, depth * 0.45)), new THREE.Color(theme.floorShade).multiplyScalar(0.8), { ink: 0 });
    }
  }

  private gates(add: Adder, theme: Theme, marks: [THREE.Color, THREE.Color]) {
    for (const e of [-1, 1] as const) {
      const z = e * PITCH.halfLength;
      // The gate at -z is attacked by side 0, so it belongs to side 1.
      const mark = marks[e < 0 ? 1 : 0];
      for (const sx of [-1, 1]) {
        const x = sx * 4.22;
        add('trim', new THREE.CylinderGeometry(0.95, 1.12, 0.4, 8).translate(x, 3.95, z), theme.trimTint);
        add('trim', new THREE.ConeGeometry(1.16, 2.1, 8, 3).translate(x, 5.2, z), mark.clone().lerp(new THREE.Color(0xffffff), 0.12).multiplyScalar(0.95), { ao: 0.4, y0: 4.1, y1: 6.2, uv: 1.7 });
        for (let q = 0; q < 8; q++) {
          // Ribs and studs keep the roof from reading as a bare cone.
          const a = (q / 8) * Math.PI * 2 + Math.PI / 8;
          add('trim', new THREE.BoxGeometry(0.07, 2.35, 0.09).rotateZ(0.5).translate(0.6, 5.22, 0).rotateY(a).translate(x, 0, z), 0x8a6a4a, { ink: 0 });
        }
        add('solid', new THREE.SphereGeometry(0.2, 8, 6).translate(x, 6.15, z), 0xf4c45a);
        add('glow', new THREE.BoxGeometry(0.12, 2.42, 0.16).translate(sx * 3.52, 2.01, z - e * 0.72), mark.clone().multiplyScalar(1.5), { ink: 0 });
      }
      add('glow', new THREE.BoxGeometry(7.1, 0.12, 0.16).translate(0, 3.26, z - e * 0.72), mark.clone().multiplyScalar(1.5), { ink: 0 });
      add('glow', new THREE.BoxGeometry(7.1, 0.12, 0.16).translate(0, 0.78, z - e * 0.72), mark.clone().multiplyScalar(1.5), { ink: 0 });
      // Masonry sill below the opening, so "elevated" reads at a glance.
      add('wall', new THREE.BoxGeometry(7.2, 0.72, 0.9).translate(0, 0.36, z + e * 0.05), new THREE.Color(theme.wallTint).multiplyScalar(theme.wallGain ?? 1), { ao: 0.6, y0: 0, y1: 0.7 });

      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
        uniforms: { uTime: { value: 0 }, uColor: { value: mark.clone() }, uFlash: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          uniform float uTime, uFlash; uniform vec3 uColor; varying vec2 vUv;
          void main() {
            vec2 p = (vUv - .5) * vec2(3., 1.);
            float r = length(p), a = atan(p.y, p.x);
            float s = sin(a * 3. - r * 9. + uTime * 2.4) * .5 + .5;
            float band = step(.62, s) * .5 + step(.86, s) * .5;
            float edge = smoothstep(.36, .5, max(abs(vUv.x - .5), abs(vUv.y - .5)));
            float k = .16 + band * .34 + edge * .5 + uFlash * (1.2 - r * .4);
            gl_FragColor = vec4(mix(uColor, vec3(1.), uFlash * .6) * k, 1.);
          }`,
      });
      this.portals[e < 0 ? 0 : 1] = mat;
      const portal = new THREE.Mesh(new THREE.PlaneGeometry(7.1, 2.42), mat);
      portal.position.set(0, 2.01, z);
      portal.renderOrder = 6;
      this.portalMeshes[e < 0 ? 0 : 1] = portal;
      this.group.add(portal);

      // Chain net behind the opening.
      const pts: number[] = [], D = 1.75, y0 = 0.75, y1 = 3.25, X = 3.5;
      const seg = (...v: number[]) => pts.push(v[0]!, v[1]!, z + e * v[2]!, v[3]!, v[4]!, z + e * v[5]!);
      for (let x = -X; x <= X + 0.01; x += 0.5) { seg(x, y0, D, x, y1, D * 0.75); seg(x, y1, 0.3, x, y1, D * 0.75); }
      for (let y = y0; y <= y1; y += 0.42) { seg(-X, y, D, X, y, D); seg(-X, y, 0, -X, y, D); seg(X, y, 0, X, y, D); }
      const net = new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)),
        new THREE.LineBasicMaterial({ color: 0xf2dcae, transparent: true, opacity: 0.55 }),
      );
      this.group.add(net);
    }
  }

  private themePieces(add: Adder, towers: THREE.Vector3[]) {
    const rng = new Rng(this.id.length * 131);
    switch (this.id) {
      case 'iron-pit':
        // Volcanic teeth around the rim and iron spikes along the podium.
        for (const p of bowlPath(TOP_OFF + 5, NEAR_X, 6.5)) {
          const h = rng.range(8, 17);
          const g = new THREE.ConeGeometry(rng.range(2.4, 4.2), h, 6); jitter(g, 0.5, p.s);
          add('wall', g.translate(p.x + p.nx * 2, TOP_Y - 2 + h / 2, p.z + p.nz * 2), 0x7a4438, { ao: 0.5, y0: TOP_Y, y1: TOP_Y + 9, ink: 0.09 });
        }
        for (const p of bowlPath(-0.35, NEAR_X, 3.1)) add('trim', new THREE.ConeGeometry(0.2, 1.1, 5).rotateX(-0.5).rotateY(Math.atan2(-p.nx, -p.nz) + Math.PI).translate(p.x, PODIUM + 0.25, p.z), 0xc8c0c0, { ink: 0.03 });
        break;
      case 'great-forge':
        for (const [z, r, y, rate] of [[-13.8, 3, 11.9, 0.35], [-9.2, 1.9, 13.6, -0.55], [13.8, 3, 11.9, -0.35], [9.2, 1.9, 13.6, 0.55]] as const) {
          this.spinner(gear(r, 12, 0.6), 0xd09a48, new THREE.Vector3(-(18.9 + TOP_OFF + 0.2), y, z), rate);
        }
        for (const t of towers) {
          add('trim', new THREE.CylinderGeometry(0.8, 1.05, 6, 8).translate(t.x - 1.5, t.y + 2, t.z), 0x9a8a80, { ao: 0.6, y0: t.y, y1: t.y + 5 });
        }
        break;
      case 'silverbough':
        for (const p of bowlPath(-0.6, NEAR_X, 1.5)) {
          // Flowering hedge along the podium foot.
          const g = new THREE.IcosahedronGeometry(rng.range(0.45, 0.8), 2); jitter(g, 0.12, p.s);
          add('leaf', g.translate(p.x, PODIUM + 0.12, p.z), rng.pick(LEAF), { uv: 1.7, ao: 0.55, y0: PODIUM - 1, y1: PODIUM + 0.6, ink: 0.035 });
          if (rng.chance(0.7)) add('solid', new THREE.IcosahedronGeometry(0.17, 0).translate(p.x - p.nx * 0.55, PODIUM + rng.range(0, 0.6), p.z + rng.range(-0.5, 0.5)), rng.pick([0xffe07a, 0xf6b0c8, 0xffffff]), { ink: 0.02 });
        }
        for (const p of bowlPath(TOP_OFF + 7, NEAR_X, 7)) {
          for (let q = 0; q < 3; q++) {
            const g = new THREE.IcosahedronGeometry(rng.range(2.6, 4.4), 1); jitter(g, 0.6, p.s + q);
            add('leaf', g.translate(p.x + rng.range(-2, 2), TOP_Y + rng.range(2, 8), p.z + rng.range(-3, 3)), rng.pick(LEAF), { uv: 4, ao: 0.5, y0: TOP_Y, y1: TOP_Y + 9, ink: 0.09 });
          }
        }
        break;
      case 'boneyard':
        for (const t of towers) {
          add('wall', new THREE.ConeGeometry(2.3, 6.5, 4).rotateY(Math.PI / 4).translate(t.x - 1.2, t.y + 3.6, t.z), 0x6a6294, { ao: 0.6, y0: t.y, y1: t.y + 5 });
        }
        for (const p of bowlPath(-0.4, NEAR_X, 2.6)) {
          const w = rng.range(0.7, 1), h = rng.range(0.9, 1.5);
          const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.6); s.absarc(0, h * 0.6, w / 2, 0, Math.PI, false); s.closePath();
          add('wall', new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false, curveSegments: 5 }).rotateZ(rng.range(-0.14, 0.14)).rotateY(Math.atan2(p.nx, p.nz)).translate(p.x, PODIUM - 0.1, p.z), 0xb8b4d0, { ao: 0.6, y0: PODIUM, y1: PODIUM + 1, ink: 0.035 });
        }
        break;
      case 'scrapheap-bowl':
        for (const [z, r, y, rate] of [[-13.8, 2.8, 12, 0.8], [4.6, 2.2, 13, -1.1], [16, 3, 11.6, 0.6]] as const) {
          this.spinner(gear(r, 9, 0.5), 0xb87838, new THREE.Vector3(-(18.9 + TOP_OFF + 0.2), y, z), rate);
        }
        for (const p of bowlPath(TOP_OFF + 4.5, NEAR_X, 2.8)) {
          const s = rng.range(1.4, 3.4);
          const g = rng.chance(0.5) ? new THREE.BoxGeometry(s, s * rng.range(0.6, 1.8), s) : new THREE.CylinderGeometry(s * 0.45, s * 0.45, s * 1.6, 9);
          add('trim', g.rotateZ(rng.range(-0.5, 0.5)).rotateY(rng.range(0, 3)).translate(p.x, TOP_Y + rng.range(0.5, 5), p.z), rng.pick([0xc87840, 0x8a6aa8, 0x9ab040, 0xb0a090]), { ao: 0.6, y0: TOP_Y, y1: TOP_Y + 6, ink: 0.07 });
        }
        for (const p of bowlPath(-0.45, NEAR_X, 3.4)) {
          add('solid', new THREE.TorusGeometry(0.5, 0.2, 6, 12).rotateY(Math.atan2(p.nx, p.nz)).translate(p.x, PODIUM - 0.3, p.z), rng.pick([0x33262e, 0x6b358c, 0x8a9a30]), { ink: 0.03 });
        }
        break;
      case 'redhorn-coliseum':
        for (const t of towers) for (const s of [-1, 1]) {
          const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, s * 1.2), new THREE.Vector3(0.4, 0.4, s * 2.9), new THREE.Vector3(0.8, 1.9, s * 3.9), new THREE.Vector3(1.1, 4, s * 3.5)]);
          const g = new THREE.TubeGeometry(curve, 10, 0.62, 7);
          taper(g, 10, 7);
          add('solid', g.translate(t.x, t.y - 0.8, t.z), 0xf4e6c4, { ao: 0.55, y0: t.y, y1: t.y + 3, ink: 0.06 });
        }
        break;
    }
  }

  private spinner(g: THREE.BufferGeometry, color: number, pos: THREE.Vector3, rate: number) {
    const o = new THREE.Group();
    const geo = paint(strip(g), color);
    o.add(new THREE.Mesh(geo, toon(null)), new THREE.Mesh(inkHull(geo, 0.07), new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide })));
    // Gears are built in the XY plane; face them toward the pitch.
    const pivot = new THREE.Group();
    pivot.rotation.y = Math.PI / 2;
    pivot.position.copy(pos);
    pivot.add(o);
    this.group.add(pivot);
    this.spinners.push({ o, rate });
  }

  /** Glowing channel between pitch wall and stands. */
  private moat(theme: Theme) {
    const g = merge([
      sweep({ off: -3.4, y: -0.25 }, { off: 0.1, y: -0.25 }, NEAR_X, 1),
    ])!;
    const deep = new THREE.Color(theme.floorShade), hot = new THREE.Color(theme.glow);
    const t = { value: 0 };
    this.animated.push(t);
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, toneMapped: false,
      uniforms: { uTime: t, uDeep: { value: deep }, uHot: { value: hot }, uCalm: { value: this.id === 'iron-pit' || this.id === 'great-forge' ? 1 : this.id === 'redhorn-coliseum' ? 0.25 : 0.55 } },
      vertexShader: 'varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        uniform float uTime, uCalm; uniform vec3 uDeep, uHot; varying vec3 vW;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = vW.zx * .8;
          float a = n(p + vec2(uTime * .25, uTime * .12)) * .65 + n(p * 2.3 - uTime * .3) * .35;
          // Posterised so it reads as painted, not simulated.
          float k = floor(smoothstep(.3, .95, a) * 5.) / 5.;
          vec3 c = mix(uDeep, uHot, k * uCalm + .1);
          c = mix(c, vec3(1., .82, .4), step(.9, k) * uCalm * .55);
          c *= .82;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    });
    this.group.add(new THREE.Mesh(g, mat));
    // Dark ground skirt so nothing floats.
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(220, 220).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.floorShade).multiplyScalar(0.7) }));
    skirt.position.y = -7;
    this.group.add(skirt);
  }

  private banners(home: TeamId, away: TeamId) {
    const make = (id: TeamId, w: number, h: number) => {
      const t = bannerTexture(id);
      this.disposables.push(t);
      const mat = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28 });
      const u = { value: 0 };
      this.animated.push(u);
      mat.onBeforeCompile = (s) => {
        s.uniforms.uTime = u;
        s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
          float sway = (.5 - uv.y);
          vec4 iw = instanceMatrix * vec4(0., 0., 0., 1.);
          transformed.z += sin(uTime * 1.7 + iw.z * .7 + uv.y * 4.) * .16 * (1. - uv.y) + .04; transformed.x += sin(uTime * 1.1 + iw.z) * .05 * (1. - uv.y) * sway;`);
      };
      const g = new THREE.PlaneGeometry(w, h, 1, 6).translate(0, -h / 2, 0);
      return { g, mat };
    };
    const place = (id: TeamId, w: number, h: number, spots: { p: { x: number; z: number; nx: number; nz: number }; y: number; out: number }[]) => {
      const { g, mat } = make(id, w, h);
      const im = new THREE.InstancedMesh(g, mat, spots.length);
      const o = new THREE.Object3D();
      spots.forEach((s, i) => {
        o.position.set(s.p.x - s.p.nx * s.out, s.y, s.p.z - s.p.nz * s.out);
        o.rotation.set(0, Math.atan2(-s.p.nx, -s.p.nz), 0);
        o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      });
      im.frustumCulled = false;
      this.group.add(im);
    };
    const podium = bowlPath(0, NEAR_X, 0.5), crown = bowlPath(TOP_OFF + 1.4, NEAR_X, 0.5);
    const every = (path: typeof podium, gap: number, start: number) => {
      const out: typeof podium = []; let next = start;
      for (const p of path) if (p.s >= next) { out.push(p); next += gap; }
      return out;
    };
    place(home, 1.7, 2.1, every(podium, 9.4, 3).map((p) => ({ p, y: PODIUM + 0.12, out: 0.24 })));
    place(away, 1.7, 2.1, every(podium, 9.4, 7.7).map((p) => ({ p, y: PODIUM + 0.12, out: 0.24 })));
    const total = crown.at(-1)!.s;
    const tower = (i: number) => crown.reduce((a, b) => (Math.abs(b.s - (total * i) / 8) < Math.abs(a.s - (total * i) / 8) ? b : a));
    place(home, 2.3, 5, [0, 2, 4, 6, 8].map((i) => ({ p: tower(i), y: TOP_Y + 6.9, out: 1.75 })));
    place(away, 2.3, 5, [1, 3, 5, 7].map((i) => ({ p: tower(i), y: TOP_Y + 6.9, out: 1.75 })));
  }

  private bunting(towers: THREE.Vector3[], teams: [TeamId, TeamId]) {
    const cols = [TEAMS[teams[0]].colors.primary, TEAMS[teams[0]].colors.accent, TEAMS[teams[1]].colors.primary, TEAMS[teams[1]].colors.accent, '#efe0bd'].map((c) => new THREE.Color(c));
    const pos: number[] = [], col: number[] = [], line: number[] = [];
    const strand = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
      const n = Math.round(a.distanceTo(b) / 0.85);
      const at = (t: number) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0));
      for (let i = 0; i < n; i++) {
        const p = at(i / n), q = at((i + 1) / n), m = at((i + 0.5) / n);
        line.push(p.x, p.y, p.z, q.x, q.y, q.z);
        const c = cols[i % cols.length]!;
        pos.push(p.x, p.y, p.z, q.x, q.y, q.z, m.x + 0.12, m.y - 0.95, m.z);
        for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
      }
    };
    for (let i = 0; i + 1 < towers.length; i++) strand(towers[i]!, towers[i + 1]!, 2.6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    this.group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(line, 3)), new THREE.LineBasicMaterial({ color: INK })));
  }

  private sky(theme: Theme) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d')!, rng = new Rng(this.id.length * 77 + 5);
    const gr = g.createLinearGradient(0, 0, 0, 300);
    gr.addColorStop(0, theme.sky[0]); gr.addColorStop(0.55, theme.sky[1]); gr.addColorStop(1, theme.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    if (this.id === 'boneyard') {
      g.fillStyle = '#f2f0d0'; g.beginPath(); g.arc(300, 190, 40, 0, 7); g.fill();
      g.fillStyle = 'rgba(160,160,170,.4)'; for (const [x, y, r] of [[286, 180, 9], [312, 200, 12], [306, 172, 5]] as const) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    }
    // Inked cloud banks.
    for (let i = 0; i < 26; i++) {
      const x = rng.next() * 1024, y = rng.range(70, 250), s = rng.range(18, 60);
      for (const pass of [0, 1]) for (let k = 0; k < 7; k++) {
        g.fillStyle = pass ? theme.sky[1] : 'rgba(20,8,10,.35)';
        g.globalAlpha = pass ? 0.75 : 1;
        g.beginPath(); g.ellipse(x + (k - 3) * s * 0.62, y + Math.abs(k - 3) * s * 0.12 + (pass ? 0 : 2.5), s * (1 - Math.abs(k - 3) * 0.17), s * 0.34, 0, 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    dome.renderOrder = -10;
    this.group.add(dome);
  }

  flashPortal(end: 0 | 1) { this.portalFlash[end] = 1; }

  update(dt: number, time: number) {
    for (const s of this.spinners) s.o.rotation.z += s.rate * dt;
    for (const u of this.animated) u.value = time;
    this.portals.forEach((m, i) => {
      this.portalFlash[i as 0 | 1] = Math.max(0, this.portalFlash[i as 0 | 1]! - dt * 0.7);
      m.uniforms.uTime!.value = time;
      m.uniforms.uFlash!.value = this.portalFlash[i as 0 | 1]!;
    });
    this.crowd.update(dt, time);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.geometry) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const map = (mat as THREE.MeshBasicMaterial).map;
        map?.dispose();
        mat.dispose();
      }
    });
    for (const d of this.disposables) d.dispose();
  }
}

type Adder = (b: Bucket, g: THREE.BufferGeometry, color: THREE.ColorRepresentation, o?: { uv?: number; ao?: number; y0?: number; y1?: number; ink?: number; keepUv?: boolean }) => void;

const srnd = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

function toon(tile: HTMLCanvasElement | null): THREE.MeshToonMaterial {
  let map: THREE.CanvasTexture | null = null;
  if (tile) {
    map = new THREE.CanvasTexture(tile);
    map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  return new THREE.MeshToonMaterial({ map, gradientMap: gradient, vertexColors: true, side: THREE.DoubleSide });
}

/** Blend a glow colour into the lowest part of a surface. */
function tintLow(g: THREE.BufferGeometry, c: THREE.Color, y0: number, y1: number, k: number) {
  const p = g.attributes.position as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, 1 - (p.getY(i) - y0) / (y1 - y0)) * k;
    col.setXYZ(i, col.getX(i) * (1 - t * 0.4) + c.r * t * 1.5, col.getY(i) * (1 - t * 0.4) + c.g * t * 1.5, col.getZ(i) * (1 - t * 0.4) + c.b * t * 1.5);
  }
}

function jitter(g: THREE.BufferGeometry, amt: number, seed: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 50) * 1.3 + Math.round(p.getY(i) * 50) * 2.7 + Math.round(p.getZ(i) * 50) * 3.9 + seed;
    p.setXYZ(i, p.getX(i) + (srnd(k) - 0.5) * amt * 2, p.getY(i) + (srnd(k + 5) - 0.5) * amt * 2, p.getZ(i) + (srnd(k + 9) - 0.5) * amt * 2);
  }
  g.computeVertexNormals();
}

function taper(g: THREE.BufferGeometry, along: number, around: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= along; i++) {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < around; j++) { const k = i * (around + 1) + j; cx += p.getX(k) / around; cy += p.getY(k) / around; cz += p.getZ(k) / around; }
    const s = Math.max(0.05, 1 - (i / along) ** 1.4);
    for (let j = 0; j <= around; j++) { const k = i * (around + 1) + j; p.setXYZ(k, cx + (p.getX(k) - cx) * s, cy + (p.getY(k) - cy) * s, cz + (p.getZ(k) - cz) * s); }
  }
  g.computeVertexNormals();
}

function gear(r: number, teeth: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, w = Math.PI / teeth;
    for (const [da, rr] of [[-w, r * 0.8], [-w * 0.45, r * 0.8], [-w * 0.32, r], [w * 0.32, r], [w * 0.45, r * 0.8]] as const) {
      const x = Math.cos(a + da) * rr, y = Math.sin(a + da) * rr;
      if (i === 0 && da === -w) s.moveTo(x, y); else s.lineTo(x, y);
    }
  }
  s.closePath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, h = new THREE.Path();
    h.absarc(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, r * 0.17, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -depth / 2);
}

function bannerTexture(id: TeamId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const g = c.getContext('2d')!, k = TEAMS[id].colors;
  const shape = (i: number) => { g.beginPath(); g.moveTo(i, 4); g.lineTo(256 - i, 4); g.lineTo(256 - i, 300 - i * 0.4); g.lineTo(128, 380 - i * 1.6); g.lineTo(i, 300 - i * 0.4); g.closePath(); };
  shape(5); g.fillStyle = '#140a0c'; g.fill();
  shape(13); g.fillStyle = k.accent; g.fill();
  shape(25); g.fillStyle = k.primary; g.fill();
  // Woven streaks and folds.
  g.save(); shape(25); g.clip();
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,230,190'},${0.03 + srnd(i) * 0.06})`; g.fillRect(srnd(i * 3) * 256, 0, 2 + srnd(i * 5) * 12, 384); }
  g.restore();
  g.translate(48, 78); g.scale(1.6, 1.6);
  const p = new Path2D(CRESTS[id]);
  g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#140a0c'; g.stroke(p);
  g.fillStyle = k.accent; g.fill(p, 'evenodd');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function disposeScene(o: THREE.Object3D) {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });
}
