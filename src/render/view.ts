/** Owns the WebGL scene for one match: turns simulation state and events into the show. */
import * as THREE from 'three';
import type { ArenaId } from '../data/arenas';
import { TEAMS } from '../data/teams';
import { clamp, lerp } from '../sim/math';
import type { Match } from '../sim/match';
import { attackDir } from '../sim/rules';
import type { SimEvent, Side } from '../sim/types';
import { Arena } from './arena';
import { loadTeamSprites, releaseTeamSprites, terrainTile } from './atlas';
import { Afterimages, AthleteView } from './athletes';
import { BallView, DEFAULT_LOOK, type BallLook } from './ball';
import { Effects, flameMesh, type CellName } from './effects';
import { HazardArt } from './hazardview';
import type { Theme } from './themes';

export interface ViewOptions {
  quality: 'low' | 'high';
  shake: boolean;
  reducedMotion: boolean;
  /** Draw a team-coloured outline around every athlete. */
  teamOutlines: boolean;
  look?: BallLook;
}

/** Blue versus orange: distinguishable under all common colour-vision deficiencies. */
export const MARK: [THREE.Color, THREE.Color] = [new THREE.Color('#2fb4ff'), new THREE.Color('#ff8a1f')];
export const MARK_CSS = ['#35b6ff', '#ff9430'] as const;
const STEER = [new THREE.Color('#ffe14a'), new THREE.Color('#7dffb0')];

const TILT = 0.565; // radians below horizontal
const FOV = 31;

export class GameView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 1, 320);
  readonly athletes: AthleteView[] = [];
  readonly fx: Effects;
  arena!: Arena;
  ball!: BallView;
  private hazard: HazardArt | null = null;
  private ghosts: Afterimages;
  private markers: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = [];
  private arrows: THREE.Sprite[] = [];
  private reticle: THREE.Mesh;
  private telegraph: THREE.Mesh;
  private flames: { value: number } | null = null;
  private focus = new THREE.Vector3(0, 0, 0);
  private dist = 40;
  private shakeAmt = 0;
  private time = 0;
  private acc = 0;
  private slow = 0;
  private disposed = false;
  private introT = 0;

  private constructor(readonly match: Match, public opts: ViewOptions) {
    this.fx = new Effects(this.scene, opts.quality === 'high' ? 700 : 320);
    this.fx.density = opts.quality === 'high' ? 1 : 0.5;
    this.ghosts = new Afterimages(this.scene);
    const flat = (tex: THREE.Texture, size: number, order: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      m.renderOrder = order; m.position.y = 0.05;
      this.scene.add(m);
      return m;
    };
    const texs = [markTexture(0), markTexture(1)], steer = steerTexture();
    for (const a of match.athletes) {
      const m = flat(texs[a.side]!, 2 + a.radius, 1);
      (m.material as THREE.MeshBasicMaterial).color.copy(MARK[a.side]);
      m.visible = !match.out.has(a.id);
      this.markers.push(m);
    }
    for (const s of [0, 1] as Side[]) {
      const r = flat(steer, 3.4, 3);
      (r.material as THREE.MeshBasicMaterial).color.copy(STEER[s]!);
      r.visible = false;
      this.rings.push(r);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTexture(match.cfg.humans[0] && match.cfg.humans[1] ? `P${s + 1}` : ''), color: STEER[s], depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
      sp.renderOrder = 20; sp.visible = false;
      this.scene.add(sp);
      this.arrows.push(sp);
    }
    this.reticle = flat(steer, 2.4, 3);
    this.reticle.visible = false;
    this.telegraph = flat(discTexture(), 2, 2);
    this.telegraph.visible = false;
  }

  static async create(match: Match, arena: ArenaId, opts: ViewOptions): Promise<GameView> {
    const v = new GameView(match, opts);
    const [h, a] = match.cfg.teams;
    releaseTeamSprites([h.id, a.id]);
    v.arena = new Arena(arena);
    const th = v.arena.theme;
    const [sh, sa] = await Promise.all([
      loadTeamSprites(h.id), loadTeamSprites(a.id), v.arena.build(h.id, a.id, opts.quality, MARK),
    ]);
    v.scene.add(v.arena.group);
    v.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    for (const at of match.athletes) {
      const av = new AthleteView(at, at.side === 0 ? sh : sa, v.scene, th.spriteTint);
      av.sprite.visible = av.shadow.visible = !match.out.has(at.id);
      v.athletes.push(av);
    }
    v.ball = new BallView(v.scene, opts.look ?? DEFAULT_LOOK, v.fx.tex);
    await v.ball.load();
    const f = flameMesh(v.arena.flames, th.ghosts);
    v.flames = f.time;
    v.scene.add(f.mesh);
    if (match.hazards.id) {
      v.hazard = new HazardArt(match.hazards.view, th, await terrainTile(th.trim));
      v.scene.add(v.hazard.group);
    }
    v.placeCamera(1, true);
    return v;
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  get theme(): Theme { return this.arena.theme; }

  /** Simulation speed multiplier for impact freeze and slow motion. */
  get timeScale(): number {
    if (this.opts.reducedMotion) return 1;
    return this.slow > 0 ? (this.slow > 0.35 ? 0.35 : 0.12) : 1;
  }

  // ---- per frame ----------------------------------------------------------

  update(alpha: number, dt: number) {
    if (this.disposed) return;
    this.time += dt;
    this.slow = Math.max(0, this.slow - dt);
    const m = this.match, t = this.time;
    this.acc += dt;
    const tick = this.acc > 0.05;
    if (tick) this.acc = 0;

    for (const v of this.athletes) {
      const a = v.a;
      if (m.out.has(a.id)) continue;
      const steered = m.controlled[a.side] === a.id && !!m.humans[a.side];
      const outline = steered ? STEER[a.side]! : this.opts.teamOutlines ? MARK[a.side] : null;
      v.update(m, alpha, dt, t, outline, steered ? 5 : 3.5);
      const mk = this.markers[a.id]!;
      mk.position.set(v.world.x, 0.045, v.world.z);
      mk.visible = !steered;
      (mk.material as THREE.MeshBasicMaterial).opacity = a.state === 'down' ? 0.25 : 0.7;
      if (tick) this.trails(v);
    }

    this.ball.update(m, alpha, dt, t, this.camera);
    for (const s of [0, 1] as Side[]) {
      const id = m.controlled[s], on = !!m.humans[s] && id >= 0 && m.phase !== 'finished';
      const ring = this.rings[s]!, arrow = this.arrows[s]!;
      ring.visible = arrow.visible = on;
      if (!on) continue;
      const v = this.athletes[id]!, w = v.world;
      ring.position.set(w.x, 0.055, w.z);
      ring.rotation.y = t * 1.6;
      ring.scale.setScalar(0.94 + Math.sin(t * 5) * 0.05 + v.a.radius * 0.2);
      arrow.position.set(w.x, w.y + v.height * (v.a.state === 'down' ? 0.5 : 1.0) + 0.55 + Math.sin(t * 6) * 0.1, w.z);
      arrow.scale.setScalar(1.05);
    }

    const b = m.ball;
    this.reticle.visible = b.mode === 'pass' && b.receiver >= 0;
    if (this.reticle.visible) {
      this.reticle.position.set(b.landX, 0.05, b.landZ);
      this.reticle.rotation.y = -t * 3;
      (this.reticle.material as THREE.MeshBasicMaterial).color.copy(MARK[m.athletes[b.receiver]!.side]);
    }
    this.telegraphs();
    if (tick) this.ballTrail();
    this.motes(dt);
    this.arena.update(dt, t);
    if (this.flames) this.flames.value = t;
    this.hazard?.update(dt, t, this.fx);
    this.ghosts.update(dt);
    this.fx.update(dt);
    this.placeCamera(dt, false);
  }

  private trails(v: AthleteView) {
    const a = v.a, w = v.world, m = this.match, sp = Math.hypot(a.vx, a.vz);
    if (a.sprinting && sp > 6 && a.pos.y < 0.1) {
      this.fx.emit({ cell: 'puff', x: w.x - a.vx * 0.05, y: 0.18, z: w.z - a.vz * 0.05, color: this.theme.dust, n: 0.7, speed: [0.3, 1.2], up: [0.5, 1.5], size: [0.2, 0.65], life: [0.25, 0.45], alpha: 0.75, drag: 3 });
    }
    if (a.windstepUntil > m.now && sp > 2) this.ghosts.spawn(v, new THREE.Color(0.65, 1, 0.85));
    if (a.state === 'rush') { this.ghosts.spawn(v, new THREE.Color(1, 0.3, 0.12), 0.25); this.fx.dust(w.x, w.z, this.theme.dust, 4); }
    if (a.state === 'dodge') this.ghosts.spawn(v, new THREE.Color(1, 1, 1), 0.2);
    if (a.state === 'down' && a.t > 0.3) {
      // Orbiting comedy stars.
      const k = this.time * 4 + a.id;
      this.fx.emit({ cell: 'star', x: w.x + Math.cos(k) * 0.9, y: 1.25 + Math.sin(k * 2) * 0.12, z: w.z + Math.sin(k) * 0.9, color: 0xffd63c, n: 1, speed: [0, 0.1], up: [0.1, 0.3], size: [0.42, 0.12], life: [0.35, 0.45], jitter: 0.02, spin: 5 });
    }
    if (a.fortressUntil > m.now) this.fx.emit({ cell: 'spark', x: w.x, y: 0.3, z: w.z, color: 0xffb84a, n: 0.8, speed: [0.5, 1.4], up: [2, 5], size: [0.4, 0.1], life: [0.3, 0.6], jitter: 0.7 }, true);
    if (m.secondDeathUntil[a.side] > m.now) this.fx.emit({ cell: 'wisp', x: w.x, y: 0.5, z: w.z, color: 0x5ff0c8, n: 0.5, speed: [0.1, 0.5], up: [1.5, 3], size: [0.5, 0.2], life: [0.5, 0.9], jitter: 0.6, spin: 0.4 }, true);
    if (a.exhausted && sp > 1 && this.fx.density > 0.6) this.fx.emit({ cell: 'wisp', x: w.x, y: v.height * 0.95, z: w.z, color: 0x9fdcff, n: 0.4, speed: [0.6, 1.6], up: [1.5, 2.5], gravity: 9, size: [0.22, 0.14], life: [0.4, 0.5] });
  }

  private ballTrail() {
    const b = this.match.ball, w = this.ball.world, sp = Math.hypot(b.vel.x, b.vel.z);
    if (b.rocket) {
      this.fx.emit({ cell: 'puff', x: w.x, y: w.y, z: w.z, color: 0xe8dccc, n: 3, speed: [0.2, 1], up: [0, 1], size: [0.4, 1.4], life: [0.5, 0.9], alpha: 0.9 });
      this.fx.emit({ cell: 'dot', x: w.x, y: w.y, z: w.z, color: 0xff7a1c, n: 3, speed: [0.5, 2], up: [-1, 1], size: [0.9, 0.2], life: [0.2, 0.4] }, true);
    } else if (sp > 8 && b.holder < 0) {
      this.fx.emit({ cell: 'spark', x: w.x, y: w.y, z: w.z, color: this.ball.spark, n: 1, speed: [0.2, 1.6], up: [-0.5, 1.4], size: [0.4, 0.05], life: [0.2, 0.4], jitter: 0.25 }, true);
    }
  }

  private moteT = 0;
  private motes(dt: number) {
    this.moteT += dt * this.fx.density * (this.opts.reducedMotion ? 0.3 : 1);
    if (this.moteT < 0.09) return;
    this.moteT = 0;
    const f = this.focus, x = f.x + (Math.random() - 0.5) * 34, z = f.z + (Math.random() - 0.5) * 44, y = Math.random() * 6;
    const base = { x, y, z, n: 1, spin: 2, jitter: 0 };
    switch (this.theme.mote) {
      case 'ember': this.fx.emit({ ...base, cell: 'dot', color: 0xff8a2a, speed: [0.2, 1], up: [0.8, 2.2], size: [0.2, 0.06], life: [1.2, 2.4], drag: 0.1 }, true); break;
      case 'spark': this.fx.emit({ ...base, x: -19, cell: 'spark', color: 0xffc060, speed: [0.5, 2], up: [1, 4], gravity: 3, size: [0.3, 0.05], life: [0.7, 1.4] }, true); break;
      case 'leaf': this.fx.emit({ ...base, y: y + 3, cell: Math.random() < 0.6 ? 'leaf' : 'petal', color: Math.random() < 0.6 ? 0x9cc84a : 0xffc8dc, speed: [0.4, 1.4], up: [-1.2, -0.4], size: [0.26, 0.26], life: [1.6, 2.8], drag: 0 }); break;
      case 'wisp': this.fx.emit({ ...base, cell: 'wisp', color: 0x58e8c0, speed: [0.2, 0.8], up: [0.3, 1], size: [0.4, 0.15], life: [1.2, 2.2], spin: 0.4 }, true); break;
      case 'soot': this.fx.emit({ ...base, x: -20, y: 6, cell: 'smoke', color: 0x6a5a5a, speed: [0.3, 1], up: [1, 2.4], size: [0.6, 2], life: [1.4, 2.4], alpha: 0.32 }); break;
      case 'dust': this.fx.emit({ ...base, cell: 'dot', color: 0xffe2a8, speed: [0.4, 1.4], up: [0, 0.4], size: [0.14, 0.14], life: [1.4, 2.6], drag: 0 }, true); break;
    }
  }

  private telegraphs() {
    const T = this.telegraph, mat = T.material as THREE.MeshBasicMaterial;
    const caster = this.match.athletes.find((a) => a.state === 'cast' && (a.special === 'earthshaker' || a.special === 'stampede'));
    T.visible = !!caster;
    if (!caster) return;
    const w = this.athletes[caster.id]!.world, k = clamp(caster.t / caster.dur, 0, 1);
    mat.color.set(0xff5a1c);
    mat.opacity = 0.35 + Math.sin(this.time * 34) * 0.15;
    if (caster.special === 'earthshaker') { T.position.set(w.x, 0.05, w.z); T.rotation.y = 0; T.scale.set(6.5 * (0.5 + k * 0.5), 1, 6.5 * (0.5 + k * 0.5)); }
    else {
      const L = 9;
      T.rotation.y = caster.facing;
      T.position.set(w.x + Math.sin(caster.facing) * L, 0.05, w.z + Math.cos(caster.facing) * L);
      T.scale.set(1.3, 1, L * k + 0.5);
    }
  }

  // ---- camera -------------------------------------------------------------

  private placeCamera(dt: number, snap: boolean) {
    const m = this.match, b = this.ball?.world ?? new THREE.Vector3();
    const narrow = this.camera.aspect < 1.5 ? 1.5 / this.camera.aspect : 1;
    let tx = b.x * 0.42, tz = b.z * 0.86, want = 36;
    // Keep steered athletes in frame as well as the stone.
    let n = 0, sx = 0, sz = 0;
    for (const s of [0, 1] as Side[]) {
      const id = m.controlled[s];
      if (!m.humans[s] || id < 0) continue;
      const p = m.athletes[id]!.pos; sx += p.x; sz += p.z; n++;
    }
    if (n) {
      sx /= n; sz /= n;
      const gap = Math.abs(sz - b.z);
      tx = lerp(tx, sx * 0.42, 0.35); tz = lerp(tz, sz * 0.86, 0.32);
      want += clamp((gap - 9) * 0.6, 0, 9);
    }
    if (m.phase === 'play' && m.ball.holder >= 0) tz += attackDir(m.athletes[m.ball.holder]!.side) * 1.8; // look upfield
    if (m.phase === 'goal' && !this.opts.reducedMotion) want = 30;
    if (m.phase === 'finished') { tx = 0; tz = 0; want = 36; const w = m.winner; if (w !== null) { const c = m.mvp().pos; tx = c.x * 0.5; tz = c.z * 0.8; want = 28; } }
    tz = clamp(tz, -17, 17);
    const lookX = tx - 1.6;
    want *= narrow;

    const k = snap ? 1 : 1 - Math.exp(-dt * (m.phase === 'warmup' ? 3.2 : 4.2));
    this.focus.x += (lookX - this.focus.x) * k;
    this.focus.z += (tz - this.focus.z) * k;
    this.dist += (want - this.dist) * (snap ? 1 : 1 - Math.exp(-dt * 2));

    let tilt = TILT, dist = this.dist, side = 0;
    // Opening flyover: start low so the whole venue shows, then settle into the broadcast angle.
    if (m.now < 3 && !this.opts.reducedMotion && m.phase === 'warmup') {
      this.introT = clamp(m.now / 2.7, 0, 1);
      const e = this.introT * this.introT * (3 - 2 * this.introT);
      tilt = lerp(0.2, TILT, e); dist = lerp(47, this.dist, e); side = (1 - e) * 12;
    }
    const cam = this.camera;
    // The rig trails the focus a little, which swings the gates into view near either end.
    const camZ = this.focus.z * 0.72 + side;
    cam.position.set(this.focus.x + Math.cos(tilt) * dist, Math.sin(tilt) * dist, camZ);
    cam.lookAt(this.focus.x, 1.1, this.focus.z);
    if (this.shakeAmt > 0.001 && this.opts.shake && !this.opts.reducedMotion) {
      const s = this.shakeAmt;
      cam.position.x += Math.sin(this.time * 71) * s * 0.35;
      cam.position.y += Math.sin(this.time * 93 + 1) * s * 0.5;
      cam.rotateZ(Math.sin(this.time * 57) * s * 0.012);
    }
    this.shakeAmt *= Math.exp(-dt * 7);
    cam.updateMatrixWorld();
  }

  private shake(k: number) { this.shakeAmt = Math.max(this.shakeAmt, k); }
  private freeze(t: number) { if (!this.opts.reducedMotion) this.slow = Math.max(this.slow, t); }

  // ---- events -------------------------------------------------------------

  onEvent(e: SimEvent) {
    const fx = this.fx, th = this.theme;
    const V = (id: number) => this.athletes[id]!;
    switch (e.type) {
      case 'kickoff': fx.ring(0, 0, 0.5, 6, this.ball.color, 0.6); this.arena.crowd.cheer(0.5); break;
      case 'bounce':
        if (e.wall) {
          fx.emit({ cell: 'spark', ...e.pos, color: this.ball.spark, n: 6, speed: [2, 6], up: [-1, 4], size: [0.5, 0.1], life: [0.2, 0.4] }, true);
          if (e.speed > 9) this.shake(0.15);
        } else if (e.speed > 4) fx.dust(e.pos.x, e.pos.z, th.dust, 3);
        break;
      case 'pass': V(e.who).punch(1.6); break;
      case 'complete': V(e.who).punch(-1.4); break;
      case 'intercept': {
        const v = V(e.who); v.punch(-2); v.flash = 0.6;
        fx.word('SNATCH!', v.world.x, v.height + 1.2, v.world.z, { fill: '#c8f4ff', size: 3 });
        this.arena.crowd.cheer(0.55);
        break;
      }
      case 'shot': {
        const v = V(e.who); v.punch(2.4);
        fx.ring(v.world.x, v.world.z, 0.4, 2.2, e.sweet ? 0xffe14a : 0xffffff, 0.3);
        if (e.sweet && !e.rocket) fx.word('SWEET!', v.world.x, v.height + 1, v.world.z, { fill: '#ffe14a', size: 2.4, life: 0.55 });
        if (e.rocket) { fx.word('FWOOSH!', v.world.x, v.height + 1.2, v.world.z, { fill: '#fff', burst: '#ff6a1c', size: 4.4 }); this.shake(0.7); }
        this.arena.crowd.cheer(e.long ? 0.6 : 0.45);
        break;
      }
      case 'save': {
        const v = V(e.who); v.punch(-3); v.flash = 0.7;
        fx.word(e.held ? pick(['SAVED!', 'DENIED!', 'NOPE!']) : pick(['PARRIED!', 'OFF THE FACE!', 'SWATTED!']), v.world.x, v.height + 1.3, v.world.z, { fill: '#fff', burst: '#2a6ad0', size: 4 });
        fx.emit({ cell: 'star', ...this.at(v), color: 0xffffff, n: 6, speed: [2, 6], up: [2, 6], gravity: 14, size: [0.4, 0.2], life: [0.4, 0.8] });
        this.shake(0.4); this.freeze(0.08); this.arena.crowd.cheer(0.8);
        break;
      }
      case 'block': { const v = V(e.who); v.punch(-2.5); v.flash = 0.6; fx.word('BLOCKED!', v.world.x, v.height + 1.2, v.world.z, { size: 3.2 }); this.arena.crowd.cheer(0.5); break; }
      case 'post':
        fx.word('CLANG!', e.pos.x, e.pos.y + 1.6, e.pos.z, { fill: '#ffe9b0', burst: '#6a4a3a', size: 3.8 });
        fx.emit({ cell: 'spark', ...e.pos, color: 0xffc860, n: 14, speed: [3, 9], up: [0, 6], gravity: 10, size: [0.7, 0.1], life: [0.3, 0.6] }, true);
        this.shake(0.5); this.arena.crowd.cheer(0.6);
        break;
      case 'windup': fx.dust(V(e.who).world.x, V(e.who).world.z, th.dust, 2); break;
      case 'whiff': {
        const v = V(e.who);
        fx.dust(v.world.x, v.world.z, th.dust, 5);
        if (Math.random() < 0.55) fx.word(pick(['WHIFF!', 'MISSED!', 'AIR!', 'OOPS!']), v.world.x, v.height + 0.9, v.world.z, { fill: '#d8d0c8', size: 2.2, life: 0.6 });
        break;
      }
      case 'hit': {
        const v = V(e.target), a = V(e.who);
        v.flash = 0.9; v.punch(-4.5); a.punch(-1.5);
        const mx = (v.world.x + a.world.x) / 2, mz = (v.world.z + a.world.z) / 2;
        fx.emit({ cell: 'star', x: mx, y: 1.5, z: mz, color: 0xffe07a, n: e.big ? 9 : 5, speed: [3, 8], up: [2, 7], gravity: 16, size: [0.5, 0.2], life: [0.35, 0.7], spin: 8 });
        fx.dust(v.world.x, v.world.z, th.dust, e.big ? 9 : 5);
        fx.ring(mx, mz, 0.3, e.big ? 3.4 : 2, 0xfff0c0, 0.28, 0.22);
        this.debris(v.a.team.id, mx, mz, e.big ? 5 : 2);
        if (e.big || e.dislodged || Math.random() < 0.35) {
          fx.word(e.big ? pick(['WHAM!', 'KRUNCH!', 'BA-DOOM!', 'SPLAT!']) : pick(['BONK!', 'THWACK!', 'OOF!', 'BONK AGAIN!', 'CLONK!', 'BIFF!']), mx, Math.max(v.height, 2.2) + 1.1, mz,
            e.big ? { fill: '#fff', burst: '#e0381c', size: 4.6, life: 0.85 } : { fill: '#ffd84a', size: 2.9 });
        }
        this.shake(e.big ? 0.8 : e.dislodged ? 0.42 : 0.2);
        this.freeze(e.big ? 0.13 : e.dislodged ? 0.07 : 0);
        this.arena.crowd.cheer(e.big ? 0.75 : 0.4);
        break;
      }
      case 'bounceoff': { const v = V(e.target); v.punch(-2); fx.word('TONK!', v.world.x, v.height + 1.2, v.world.z, { fill: '#fff', burst: '#c8923a', size: 3.6 }); this.shake(0.4); break; }
      case 'knockout': this.freeze(0.16); this.shake(1); this.arena.crowd.cheer(0.85); break;
      case 'revive': { const v = V(e.who); v.punch(3.5); fx.ring(v.world.x, v.world.z, 2, 0.6, 0xffffff, 0.35); break; }
      case 'dodge': fx.dust(V(e.who).world.x, V(e.who).world.z, th.dust, 4); break;
      case 'leap': V(e.who).punch(2); fx.dust(V(e.who).world.x, V(e.who).world.z, th.dust, 3); break;
      case 'momentum': this.arena.crowd.cheer(0.6); break;
      case 'special': this.special(e); break;
      case 'hazardhit': { const v = V(e.who); v.flash = 0.8; v.punch(3); fx.word(pick({ steam: ['TOASTY!', 'HOT HOT!'], bumpers: ['BOING!', 'SPROING!'], dustdevil: ['WHEEE!', 'DIZZY!'], barriers: ['BUMP!'], wind: ['WHOOSH!'], mist: ['BRRR!'] }[e.id]), v.world.x, v.height + 1.2, v.world.z, { fill: '#ffe14a', size: 3 }); this.shake(0.3); break; }
      case 'hazard':
        if (e.id === 'bumpers' && e.stage === 'fire') { fx.word('BOING!', e.pos.x, 2.8, e.pos.z, { fill: '#d8ff52', size: 2.8 }); fx.emit({ cell: 'gear', x: e.pos.x, y: 1.2, z: e.pos.z, color: 0xe0b050, n: 4, speed: [2, 5], up: [3, 6], gravity: 14, size: [0.35, 0.25], life: [0.4, 0.8] }); }
        break;
      case 'goal': this.goal(e); break;
      case 'final': this.arena.crowd.cheer(1); break;
    }
  }

  private at(v: AthleteView) { return { x: v.world.x, y: v.world.y + v.height * 0.6, z: v.world.z }; }

  /** Themed bits that fly off when somebody gets flattened. Harmless, silly, no gore. */
  private debris(team: string, x: number, z: number, n: number) {
    const [cell, color] = ({
      ironjaw: ['chunk', 0x9a9aa0], stonewall: ['chunk', 0xd8a040], silverwind: ['feather', 0xf6f2e2],
      scrapheap: ['gear', 0xe0b050], redhorn: ['chunk', 0xc8823c], graveyard: ['bone', 0xf2e8c8],
    } as Record<string, [CellName, number]>)[team]!;
    this.fx.emit({ cell, x, y: 1.5, z, color, n, speed: [2, 6], up: [4, 9], gravity: 18, size: [0.42, 0.36], life: [0.7, 1.3], spin: 10, bounce: true });
  }

  private special(e: Extract<SimEvent, { type: 'special' }>) {
    const v = this.athletes[e.who]!, { x, z } = v.world, fx = this.fx;
    if (e.stage === 'start') {
      fx.word(`${TEAMS[v.a.team.id].special.name.toUpperCase()}!`, x, v.height + 1.9, z, { fill: '#fff3c8', burst: '#5b1f8a', size: 5.4, life: 1.05 });
      v.flash = 0.9;
      fx.ring(x, z, 3, 0.5, 0xffe14a, 0.4);
      this.arena.crowd.cheer(0.9);
      return;
    }
    if (e.stage === 'fail') { fx.word(pick(['EVERYONE MISSED!', 'NOTHING BUT AIR!', 'WHOA THERE!']), x, v.height + 1.2, z, { fill: '#d8d0c8', size: 3.4, life: 1 }); fx.dust(x, z, this.theme.dust, 10); return; }
    switch (e.id) {
      case 'earthshaker':
        fx.word('KA-THOOM!', x, 4.6, z, { fill: '#fff', burst: '#e0381c', size: 6.2, life: 1 });
        fx.ring(x, z, 0.6, 6.8, 0xffa030, 0.55, 0.3); fx.ring(x, z, 0.3, 5, 0xfff0c0, 0.4, 0.12);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; fx.emit({ cell: 'chunk', x: x + Math.sin(a) * 2.4, y: 0.3, z: z + Math.cos(a) * 2.4, color: this.theme.dust, n: 2, dir: [Math.sin(a), Math.cos(a)], cone: 0.3, speed: [4, 9], up: [4, 9], gravity: 20, size: [0.55, 0.35], life: [0.6, 1], spin: 8, bounce: true }); fx.dust(x + Math.sin(a) * 3.6, z + Math.cos(a) * 3.6, this.theme.dust, 2, [Math.sin(a), Math.cos(a)]); }
        this.shake(1.6); this.freeze(0.12);
        break;
      case 'fortress': fx.ring(x, z, 0.5, 5, 0xffc04a, 0.6, 0.2); this.shake(0.4); break;
      case 'windstep': fx.emit({ cell: 'feather', x, y: 1.4, z, color: 0xf2fff2, n: 14, speed: [2, 6], up: [1, 5], size: [0.4, 0.3], life: [0.5, 1], spin: 7, gravity: 4 }); break;
      case 'stampede': fx.dust(x, z, this.theme.dust, 14); this.shake(0.6); break;
      case 'seconddeath':
        for (const o of this.athletes) if (o.a.side === v.a.side) { fx.ring(o.world.x, o.world.z, 0.3, 2.4, 0x5ff0c8, 0.7); fx.emit({ cell: 'wisp', ...this.at(o), y: 0.4, color: 0x5ff0c8, n: 9, speed: [0.4, 1.5], up: [3, 7], size: [0.9, 0.2], life: [0.5, 1], spin: 0.4 }, true); }
        break;
      case 'rocket': break;
    }
  }

  private goal(e: Extract<SimEvent, { type: 'goal' }>) {
    const end = attackDir(e.side), z = end * 21, fx = this.fx, k = TEAMS[this.match.cfg.teams[e.side].id].colors;
    this.arena.flashPortal(end < 0 ? 0 : 1);
    this.arena.crowd.cheer(1);
    fx.word(e.own ? 'OWN GOAL!' : e.points === 3 ? 'THREE!' : pick(['SCORE!', 'GOAL!', 'SIEGED!']), 0, 5.8, z - end * 2, { fill: '#fff', burst: e.points === 3 ? '#8a2ad0' : '#e08a1c', size: 7.4, life: 1.6 });
    const cols = [k.primary, k.accent, k.secondary, '#fff3c8'];
    for (let i = 0; i < 8; i++) fx.emit({ cell: 'confetti', x: (Math.random() - 0.5) * 10, y: 3 + Math.random() * 2, z: z - end * (1 + Math.random() * 3), color: new THREE.Color(cols[i % 4]), n: 9, dir: [0, -end], cone: 1.3, speed: [3, 13], up: [6, 14], gravity: 9, drag: 1.2, size: [0.34, 0.34], life: [1.4, 2.6], spin: 12, bounce: true });
    fx.emit({ cell: 'dot', x: 0, y: 2, z, color: this.ball.color, n: 26, speed: [4, 13], up: [-2, 8], size: [1.4, 0.2], life: [0.4, 0.9] }, true);
    fx.ring(0, z - end * 0.6, 1, 8, this.ball.spark, 0.7, 0.2);
    this.shake(1.2);
    this.freeze(0.42);
  }

  /** Project an athlete's head to screen pixels for DOM overlays. */
  project(id: number, w: number, h: number, up = 1) {
    const v = this.athletes[id]!, p = v.world.clone();
    p.y += v.height * up;
    p.project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, visible: Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98 };
  }

  projectPoint(x: number, y: number, z: number, w: number, h: number) {
    const p = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, visible: Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98 };
  }

  /** Where a screen position (normalised -1..1) meets the pitch, for mouse aiming. */
  groundPoint(nx: number, ny: number): { x: number; z: number } | null {
    const o = this.camera.position, d = new THREE.Vector3(nx, ny, 0.5).unproject(this.camera).sub(o);
    if (d.y >= -1e-4) return null;
    const t = -o.y / d.y;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }

  dispose() {
    this.disposed = true;
    // Free GPU memory while everything is still attached. Cached textures simply upload again when next used.
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of m.material ? [m.material].flat() : []) { (mat as THREE.MeshBasicMaterial).map?.dispose(); mat.dispose(); }
    });
    for (const v of this.athletes) v.dispose();
    this.arena?.dispose();
    this.ball?.dispose();
    this.scene.clear();
  }
}

const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.translate(size / 2, size / 2); g.lineJoin = g.lineCap = 'round';
  draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Side markers differ by shape as well as colour: home is a ring, away is a broken diamond. */
function markTexture(side: Side) {
  return canvasTex(128, (g) => {
    const path = () => {
      g.beginPath();
      if (side === 0) g.arc(0, 0, 42, 0, 7);
      else for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, b = a + Math.PI / 2, P = (q: number, k: number) => [Math.cos(q) * k, Math.sin(q) * k] as const; const [x0, y0] = P(a, 54), [x1, y1] = P(b, 54); g.moveTo(x0 * 0.82 + x1 * 0.18, y0 * 0.82 + y1 * 0.18); g.lineTo(x0 * 0.18 + x1 * 0.82, y0 * 0.18 + y1 * 0.82); }
    };
    path(); g.strokeStyle = 'rgba(15,6,8,.7)'; g.lineWidth = 15; g.stroke();
    path(); g.strokeStyle = '#fff'; g.lineWidth = 7.5; g.stroke();
  });
}
function steerTexture() {
  return canvasTex(192, (g) => {
    for (const [w, c] of [[19, 'rgba(15,6,8,.75)'], [10, '#fff']] as const) {
      g.strokeStyle = c; g.lineWidth = w;
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.24; g.beginPath(); g.arc(0, 0, 70, a, a + 1.1); g.stroke(); }
    }
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(92, 0); g.lineTo(74, 10); g.lineTo(74, -10); g.fill(); }
  });
}
function arrowTexture(label: string) {
  return canvasTex(128, (g) => {
    g.beginPath(); g.moveTo(-34, label ? 8 : -18); g.lineTo(34, label ? 8 : -18); g.lineTo(0, 48); g.closePath();
    g.strokeStyle = '#170c0e'; g.lineWidth = 16; g.stroke(); g.fillStyle = '#fff'; g.fill();
    if (label) { g.font = '52px Bangers, sans-serif'; g.textAlign = 'center'; g.strokeText(label, 0, -8); g.fillText(label, 0, -8); }
  });
}
function discTexture() {
  return canvasTex(256, (g) => {
    const r = g.createRadialGradient(0, 0, 20, 0, 0, 124); r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(0.86, 'rgba(255,255,255,.6)'); r.addColorStop(0.9, '#fff'); r.addColorStop(1, '#fff');
    g.fillStyle = r; g.beginPath(); g.arc(0, 0, 124, 0, 7); g.fill();
  });
}
