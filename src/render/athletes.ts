/** Illustrated 2.5D athletes: real 3D positions, camera-parallel art planes, projected silhouettes. */
import * as THREE from 'three';
import { angleDelta, clamp, lerp } from '../sim/math';
import type { Match } from '../sim/match';
import type { Athlete } from '../sim/types';
import { TACKLE } from '../sim/constants';
import { Animator, clipMs, tackleStages, DIRS, type Action, type ClipFrame, type Dir } from './anim';
import type { Frame, TeamSprites } from './atlas';

const VERT = /* glsl */ `
uniform vec2 uSize; uniform vec2 uAnchor; uniform float uMirror; uniform vec2 uSquash; uniform float uLean; uniform float uPivot;
uniform vec3 uFoot; uniform float uLift;
varying vec2 vUv;
vec2 art() {
  vec2 p = vec2((uv.x - uAnchor.x) * uSize.x * uMirror, (uv.y - uAnchor.y) * uSize.y) * uSquash;
  float c = cos(uLean), s = sin(uLean);
  p.y -= uPivot;
  p = vec2(p.x * c + p.y * s, -p.x * s + p.y * c);
  p.y += uPivot;
  return p;
}`;

const SPRITE_VERT = /* glsl */ `${VERT}
void main() {
  vUv = uv;
  vec2 p = art();
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 base = uFoot + vec3(0., uLift, 0.) + right * p.x;
  // Drawn parallel to the screen so the art is never foreshortened...
  gl_Position = projectionMatrix * viewMatrix * vec4(base + up * p.y, 1.);
  // ...but depth-tested as if standing upright, so heads do not sink into walls behind.
  vec4 u = projectionMatrix * viewMatrix * vec4(base + vec3(0., max(p.y, 0.), 0.), 1.);
  gl_Position.z = (u.z / u.w) * gl_Position.w;
}`;

const SPRITE_FRAG = /* glsl */ `
uniform sampler2D uMap; uniform vec2 uTexel; uniform vec4 uOutline; uniform vec4 uFlash; uniform vec3 uTint; uniform float uAlpha;
varying vec2 vUv;
float al(vec2 o) { return texture2D(uMap, vUv + o * uTexel).a; }
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = clamp((t.a - .5) / max(fwidth(t.a), 1e-3) + .5, 0., 1.);
  vec3 col = t.rgb;
  float lum = dot(col, vec3(.3, .59, .11));
  // The scans are painted dark; lift the mid-tones so athletes pop off the pitch.
  col = mix(vec3(lum), col, 1.12) * uTint;
  col = col * 1.18 + col * (1. - col) * .22;
  col = mix(col, uFlash.rgb, uFlash.a);
  if (uOutline.a > 0.) {
    float r = uOutline.a, d = r * .707, m = 0.;
    m = max(m, al(vec2(r, 0.))); m = max(m, al(vec2(-r, 0.))); m = max(m, al(vec2(0., r))); m = max(m, al(vec2(0., -r)));
    m = max(m, al(vec2(d, d))); m = max(m, al(vec2(-d, d))); m = max(m, al(vec2(d, -d))); m = max(m, al(vec2(-d, -d)));
    float o = clamp((m - .5) / max(fwidth(m), 1e-3) + .5, 0., 1.);
    col = mix(uOutline.rgb, col, a);
    a = max(a, o);
  }
  a *= uAlpha;
  if (a < .04) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

const SHADOW_VERT = /* glsl */ `${VERT}
void main() {
  vUv = uv;
  vec2 p = art();
  vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
  // Silhouette laid on the ground, falling away from the key light.
  vec3 w = vec3(uFoot.x, .035, uFoot.z) + right * p.x + (vec3(-.42, 0., -.34)) * max(p.y, 0.) + vec3(-.42, 0., -.34) * uLift;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
const SHADOW_FRAG = /* glsl */ `
uniform sampler2D uMap; uniform float uShade; varying vec2 vUv;
void main() { float a = smoothstep(.2, .7, texture2D(uMap, vUv).a) * uShade; if (a < .01) discard; gl_FragColor = vec4(.03, .01, .02, a); }`;

const quad = new THREE.PlaneGeometry(1, 1);

export const FLASH = new THREE.Color(1, 0.96, 0.85);

function spriteMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, side: THREE.DoubleSide, toneMapped: false,
    alphaToCoverage: true,
    uniforms: {
      uMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(1, 1) },
      uAnchor: { value: new THREE.Vector2(0.5, 0) }, uMirror: { value: 1 }, uSquash: { value: new THREE.Vector2(1, 1) },
      uLean: { value: 0 }, uPivot: { value: 0 }, uFoot: { value: new THREE.Vector3() }, uLift: { value: 0 },
      uOutline: { value: new THREE.Vector4(1, 0.8, 0.2, 0) }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
      uTint: { value: new THREE.Vector3(1, 1, 1) }, uAlpha: { value: 1 },
    },
  });
}

/** Screen-space heading: 0 faces the viewer, + turns toward screen right. Camera looks along -x. */
export const screenAngle = (facing: number) => Math.atan2(-Math.cos(facing), Math.sin(facing));

export class AthleteView {
  readonly sprite: THREE.Mesh;
  readonly shadow: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  private readonly shadowMat: THREE.ShaderMaterial;
  private dir8 = 0;
  private held = 1;
  private after: 'lunge' | 'leap' | 'cast' | null = null;
  private since = 0;
  private card: Dir = 'S';
  private side: 1 | -1 = 1;
  /** Seconds since the stone was caught, while the catch is still playing. */
  private catching = -1;
  readonly anim = new Animator<Frame>();
  /** Lying down: which of the two falls this is, and when the body met the ground. */
  private fall = { t: Infinity, face: false, landed: -1 };
  /** Zapped or scalded rather than knocked: shake instead of stumbling. Set by the event, cleared on recovery. */
  zapped = false;
  private squash = 0;
  private squashV = 0;
  private lean = 0;
  flash = 0;
  private readonly tint = new THREE.Vector3();
  private readonly scale: number;
  /** Set each frame for effects and UI. */
  readonly world = new THREE.Vector3();
  height: number;
  /** Where the drawn throwing hand is right now, if this frame has one. */
  hand: THREE.Vector3 | null = null;
  private readonly handAt = new THREE.Vector3();
  private frame: Frame;

  constructor(readonly a: Athlete, private sprites: TeamSprites, scene: THREE.Object3D, tint: [number, number, number]) {
    this.mat = spriteMaterial();
    const u = this.mat.uniforms;
    this.shadowMat = new THREE.ShaderMaterial({
      vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { ...pick(u, 'uMap', 'uSize', 'uAnchor', 'uMirror', 'uSquash', 'uLean', 'uPivot', 'uFoot', 'uLift'), uShade: { value: 0.6 } },
    });
    this.sprite = new THREE.Mesh(quad, this.mat);
    this.shadow = new THREE.Mesh(quad, this.shadowMat);
    this.sprite.frustumCulled = this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 2;
    this.sprite.renderOrder = 5;
    scene.add(this.shadow, this.sprite);
    // Team mates share one illustration; vary build and tone a touch so they read as individuals.
    this.scale = [1.04, 1.07, 0.96, 0.93, 1][a.slot]!;
    const v = [1, 0.9, 1.07, 0.96, 1.03][a.slot]!, w = [0, 0.02, -0.02, 0.035, -0.03][a.slot]!;
    this.tint.set(tint[0] * (v + w), tint[1] * v, tint[2] * (v - w));
    this.height = sprites.height * this.scale;
    this.frame = sprites.front;
  }

  /** The drawing last left behind as an afterimage while dodging. */
  ghosted = -1;
  /** The stone has just landed in these hands. */
  caught() { this.catching = 0; }

  punch(amount: number) { this.squashV += amount; }

  dispose() {
    this.sprite.removeFromParent(); this.shadow.removeFromParent();
    this.mat.dispose(); this.shadowMat.dispose();
  }

  update(m: Match, alpha: number, dt: number, time: number, outline: THREE.Color | null, outlineWidth: number) {
    const a = this.a, u = this.mat.uniforms, S = this.sprites;
    const x = lerp(a.prev.x, a.pos.x, alpha), y = lerp(a.prev.y, a.pos.y, alpha), z = lerp(a.prev.z, a.pos.z, alpha);
    this.world.set(x, y, z);
    const speed = Math.hypot(a.vx, a.vz);
    const ang = screenAngle(a.facing);
    const right = Math.sin(ang), toward = Math.cos(ang);
    if (Math.abs(right) > 0.22) this.side = right > 0 ? 1 : -1;

    // 8-way facing with hysteresis so slow turns do not flicker.
    // Small corrections straight after a turn wait a moment; a real change of direction never does.
    this.held += dt;
    if (Math.abs(angleDelta(this.dir8 * (Math.PI / 4), ang)) > Math.PI / 8 + (this.held < 0.3 ? 0.36 : 0.16)) {
      this.held = 0;
      this.dir8 = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;
    }
    // The original kit only has four running headings. Side-on art reads best, so favour it a little.
    const horiz = Math.abs(right) * (this.card === 'E' || this.card === 'W' ? 1.5 : 1.08);
    this.card = horiz > Math.abs(toward) ? (right > 0 ? 'E' : 'W') : toward > 0 ? 'S' : 'N';

    let mirror = 1, lean = 0, lift = y, sx = 1, sy = 1, pivot = 0, hop = 0;
    const dir = DIRS[this.dir8]!, A = this.anim, done = clamp(a.t / Math.max(a.dur, 0.01), 0, 1);
    let frame: Frame = this.frame;
    const show = (f: ClipFrame<Frame>, m: boolean) => { frame = f.frame; mirror = f.mirror !== m ? -1 : 1; };
    const find = (act: Action, d: Dir = dir) => S.anims.resolve(act, d, act === 'run' || act === 'sprint' || act === 'carry' ? this.card : d, this.side);
    /** Play an action pinned to the rules' own timer. True when it is drawn motion that needs no help. */
    const pose = (act: Action, progress = done) => { const r = find(act); show(A.sync(r, progress), r.mirror); return r.clip.authored; };

    /** Side-on tackle art makes no sense for a lunge straight up or down the screen, so those use the front and rear drawings if there are any. */
    const charge: Dir = Math.abs(right) >= 0.35 || S.anims.has('tackle', dir) ? dir : toward > 0 ? 'S' : 'N';
    const across = Math.abs(right) >= 0.35 || S.anims.has('tackle', charge);
    /** A tackle in the rules' three stages, so the drawn impact lands on the real one. */
    const tackle = (stage: 'windup' | 'lunge' | 'hit', k: number) => {
      const r = find('tackle', charge), s = tackleStages(r.clip);
      show(A.sync(r, stage === 'windup' ? k * s.windup * 0.999 : stage === 'lunge' ? lerp(s.windup, s.lunge - 0.001, k) : lerp(s.hit, 1, k)), r.mirror);
      return r.clip.authored;
    };
    /** Face the crowd and act up, each athlete a little out of step with the rest. */
    const perform = (act: Action) => {
      const r = find(act, 'S');
      if (!r.clip.authored) return false;
      show(A.tick(r, A.current === r.action ? dt : ((a.id * 0.37) % 1) * clipMs(r.clip) / 1000, 0.93 + a.slot * 0.035), r.mirror);
      return true;
    };
    const over = m.phase === 'finished', odd = a.slot % 2 === 1;
    if (a.state !== 'down') this.fall.t = Infinity;
    if (a.state !== 'stagger') this.zapped = false;
    this.hand = null;
    // What a recovery is recovering from. A special move also lingers for a moment if its owner stands still.
    if (a.state === 'cast' || a.state === 'leap' || a.state === 'lunge') { this.after = a.state; this.since = 0; }
    else if (a.state !== 'recover' && (a.state !== 'move' || this.after !== 'cast' || speed > 1.1 || (this.since += dt) > 0.35)) this.after = null;
    if (this.catching >= 0) { this.catching += dt; if (a.state !== 'move' || !m.hasBall(a)) this.catching = -1; }
    /** Keep a held stone in the drawn hands. Screen right is world -z; a touch toward the camera so it sits in front of the fist. */
    const grip = (act: Action, up = 0) => {
      const r = find(act), p = r.clip.hand?.[A.index];
      if (p && m.hasBall(a)) this.hand = this.handAt.set(x + 0.3, y + (p[1] + up) * this.scale, z - p[0] * (r.dir.endsWith('W') ? -1 : 1) * this.scale);
    };
    switch (a.state) {
      case 'move':
        if (this.after === 'cast' && find('special').clip.authored) { pose('special', 0.999); grip('special'); break; }
        if (find('catch').clip.authored) {
          // Hands out just before the stone arrives, then gather it in. On the run there is only time for a quick grab:
          // these drawings stand still, and feet that slide look worse than a short catch.
          const b = m.ball, slow = speed < (A.current === 'catch' ? 4.5 : 3.2), k = 0.25 + this.catching / 0.26;
          if (this.catching >= 0 && k < (slow ? 1 : 0.72)) { pose('catch', k); grip('catch'); break; }
          this.catching = -1;
          if (slow && b.mode === 'pass' && b.receiver === a.id && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 1 + Math.hypot(b.vel.x, b.vel.z) * 0.14) { pose('catch', 0.1); break; }
        }
        if (speed > 1.1) {
          const r = find(a.sprinting ? 'sprint' : m.hasBall(a) ? 'carry' : 'run');
          if (r.clip.authored) show(A.travel(r, (speed * dt) / this.scale, dt), r.mirror);
          else {
            // Two key poses cannot carry a run alone, so they get a hop and a squash.
            const was = A.index;
            show(A.tick(r, dt, clamp(4.2 + speed * 0.72, 5, 12.5) * 0.11), r.mirror);
            if (was !== A.index) this.squashV -= 0.5;
            hop = Math.abs(Math.sin(((A.phase * 2) % 1) * Math.PI)) * 0.13;
            lean = clamp(right * speed * 0.011, -0.14, 0.14) * (a.sprinting ? 1.7 : 1);
          }
        } else {
          const r = find('idle');
          show(A.tick(r, dt), r.mirror);
          if (!r.clip.authored) sy = 1 + Math.sin(time * 3.1 + a.id * 1.9) * 0.012; // breathing, offset per athlete
        }
        break;
      case 'charge':
        if (pose('windup', a.charge)) {
          grip('windup', 0.16);
          break;
        }
        sx = 1 + a.charge * 0.05; sy = 1 - a.charge * 0.07;
        lean = -this.side * a.charge * 0.12;
        lift += a.charge > 0.98 ? Math.sin(time * 70) * 0.02 : 0;
        break;
      case 'cast':
        if (find('special').clip.authored) {
          // The fists come down as the ground shakes, not before; a Windstep is too short to show every drawing.
          pose('special', a.special === 'earthshaker' ? (done < 0.88 ? done * 0.85 : 0.75 + done * 0.2) : a.special === 'windstep' ? 0.25 + done * 0.75 : done);
          grip('special');
        } else if (a.special === 'stampede') { if (!tackle('windup', done)) { sy = 0.92 - Math.sin(a.t * 40) * 0.02; lean = -this.side * 0.12; } }
        else { pose('special'); sy = 1.05 + Math.sin(a.t * 30) * 0.03; }
        break;
      case 'throw':
        if (!pose(m.ball.mode === 'pass' ? 'pass' : 'throw')) lean = this.side * 0.1 * (1 - done);
        break;
      // One tackle, three stages of the rules: a drawn clip runs wind-up, contact and recovery in thirds.
      case 'windup':
        // The rules leave this stage untimed on the athlete, so measure it here.
        if (!across && find('run').clip.authored) { const r = find('run'); show(A.travel(r, (speed * dt) / this.scale, dt), r.mirror); break; }
        if (!tackle('windup', clamp(a.t / TACKLE.windup, 0, 1))) { sx = 1.08; sy = 0.88; lean = -this.side * 0.14; }
        break;
      case 'lunge':
      case 'rush': {
        // A stampede is a gallop: with a drawn run, run.
        if (a.state === 'rush' && find('run').clip.authored) { const r = find('run'); show(A.travel(r, (speed * dt) / this.scale, dt), r.mirror); break; }
        const drawn = !across;
        if (drawn) { const r = find('run'); show(A.tick(r, dt, r.clip.authored ? 1.6 : 1.5), r.mirror); if (!r.clip.authored) { sx = 1.08; sy = 0.92; } }
        else if (tackle('lunge', done)) break;
        sx *= 1.1; lean = this.side * 0.16;
        if (a.state === 'rush') lift += Math.abs(Math.sin(time * 26)) * 0.16;
        break;
      }
      case 'recover':
        if (this.after === 'cast' && find('special').clip.authored) { pose('special', 0.999); grip('special'); break; }
        if (this.after === 'leap' && find('leap').clip.authored) { pose('leap', 0.999); grip('leap'); break; }
        if (!across && this.after === 'lunge' && find('run').clip.authored) { show(A.sync(find('idle'), 0), false); sy = 0.94; break; }
        // Landing or shaking off a spell also ends here: skip the drawn impact, there was none.
        if (!tackle('hit', this.after === 'lunge' ? done : 0.3 + done * 0.7)) { sy = 0.94; lean = this.side * (0.1 + Math.sin(a.t * 18) * 0.08); }
        break;
      case 'leap':
        // Crouch, spring, full stretch until the ground is close, then bend the knees for it.
        if (find('leap').clip.authored) { pose('leap', a.vy < 0 && y < 0.5 ? 0.8 : a.t < 0.06 ? 0.1 : a.t < 0.16 ? 0.3 : 0.6); grip('leap'); break; }
        pose('leap', clamp(a.t / 0.85, 0, 1)); sy = 1.07; sx = 0.96;
        break;
      case 'dodge':
        if (find('dodge').clip.authored) { pose('dodge'); grip('dodge'); break; }
        // A full pirouette through the eight idle views.
        { const r = find('idle', DIRS[(this.dir8 + Math.floor((a.t / 0.27) * 8)) % 8]!); show(A.sync(r, 0), r.mirror); }
        lift += 0.18; lean = this.side * 0.12;
        break;
      case 'stagger':
        if (this.zapped && S.anims.has('shock', 'E')) { const r = find('shock'); show(A.tick(r, dt), r.mirror); break; }
        if (!pose('stagger')) lean = -this.side * 0.3 * (1 - done) + Math.sin(a.t * 22) * 0.07 * (1 - done);
        break;
      case 'down': {
        const F = this.fall;
        if (a.t < F.t) { F.landed = -1; F.face = S.anims.has('fall2', 'E') && Math.random() < 0.5; }
        F.t = a.t;
        if (find('fall').clip.authored) {
          // The rules throw the body up first: stay in the air for as long as it does, and land when it lands.
          if (F.landed < 0 && a.t > 0.1 && y < 0.03) F.landed = a.t;
          const down = F.landed < 0 ? Math.min(0.49, a.t * 2.5) : 0.5 + (a.t - F.landed) / 0.36;
          const up = Math.min(0.6, Math.max(0.3, (a.dur - Math.max(F.landed, 0.4)) * 0.45)), rise = (a.t - (a.dur - up)) / up;
          if (rise > 0) pose(F.face ? 'getup2' : 'getup', rise);
          else if (down < 1) pose(F.face ? 'fall2' : 'fall', down);
          else { const r = find(F.face ? 'knockout2' : 'knockout'); show(A.tick(r, dt), r.mirror); }
          break;
        }
        const fall = clamp(a.t / 0.32, 0, 1), rise = clamp((a.t - (a.dur - 0.35)) / 0.35, 0, 1);
        const drawn = rise > 0 ? pose('getup', rise) : fall < 1 ? pose('fall', fall) : pose('knockout', clamp((a.t - 0.32) / Math.max(0.1, a.dur - 0.67), 0, 1));
        if (drawn) break;
        // Pratfall: tip over, bounce, lie flat, then sit up at the end.
        const flat = fall * fall * (1 - rise);
        lean = -this.side * 1.42 * flat;
        pivot = this.height * 0.16 * flat;
        lift += this.height * 0.02 * flat;
        sy = 1 - flat * 0.04;
        break;
      }
      case 'cheer': {
        if (perform(over && !odd ? 'victory' : 'celebrate')) break;
        const beat = Math.floor(time * 3.2 + a.id * 0.37) % 2, r = beat ? find('windup') : find('idle', a.id % 2 ? 'SE' : 'SW');
        show(A.sync(r, 0), r.mirror);
        hop = Math.abs(Math.sin((time * 3.2 + a.id * 0.37) * Math.PI)) * 0.55;
        break;
      }
      case 'sulk': {
        if (perform(over && !odd ? 'defeat' : 'sulk')) break;
        const r = find('sulk', a.id % 3 === 0 ? 'S' : 'N');
        show(A.tick(r, dt), r.mirror);
        if (!r.clip.authored) { sy = 0.95; lean = Math.sin(time * 1.4 + a.id) * 0.03; }
        break;
      }
    }

    // Spring for landing and impact squash.
    this.squashV += (-this.squash * 260 - this.squashV * 17) * dt;
    this.squash = clamp(this.squash + this.squashV * dt, -0.28, 0.28);
    sx *= 1 - this.squash * 0.7; sy *= 1 + this.squash;
    this.lean += (lean - this.lean) * Math.min(1, dt * (a.state === 'down' ? 16 : 20));
    this.flash = Math.max(0, this.flash - dt * 6);

    this.frame = frame;
    const k = this.scale;
    u.uMap!.value = frame.tex;
    u.uTexel!.value.set(frame.px, frame.py);
    u.uSize!.value.set(frame.w * k, frame.h * k);
    u.uAnchor!.value.set(frame.ax, frame.ay);
    u.uMirror!.value = mirror;
    u.uSquash!.value.set(sx, sy);
    u.uLean!.value = this.lean;
    u.uPivot!.value = pivot;
    u.uFoot!.value.set(x, 0.02, z);
    u.uLift!.value = lift + hop;
    this.shadowMat.uniforms.uShade!.value = 0.62 / (1 + (lift + hop) * 0.5);

    const now = m.now;
    const fl = u.uFlash!.value as THREE.Vector4;
    if (this.flash > 0) fl.set(FLASH.r, FLASH.g, FLASH.b, Math.min(0.85, this.flash));
    else if (a.fortressUntil > now) fl.set(1, 0.72, 0.25, 0.2 + Math.sin(time * 9) * 0.1);
    else if (a.windstepUntil > now) fl.set(0.7, 1, 0.9, 0.3);
    else if (m.secondDeathUntil[a.side] > now) fl.set(0.45, 1, 0.8, 0.16 + Math.sin(time * 7 + a.id) * 0.08);
    // The old single pose needed a strong glow to say something was coming. Drawings say it themselves, so let them be seen.
    else if (a.state === 'cast') { const k = S.anims.has('special', 'E') ? 0.4 : 1; fl.set(1, 0.85, 0.4, (0.25 + Math.sin(time * 40) * 0.2) * k); }
    else fl.w = 0;
    // Just revived: blink so everyone can see they are untouchable.
    u.uAlpha!.value = a.state === 'move' && a.safeUntil - now > 0.4 && !m.hasBall(a) ? 0.62 + Math.sin(time * 26) * 0.3 : 1;
    (u.uTint!.value as THREE.Vector3).copy(this.tint);
    const o = u.uOutline!.value as THREE.Vector4;
    if (outline) o.set(outline.r, outline.g, outline.b, outlineWidth * (frame.ppu / 113)); else o.w = 0;
  }

  /** Current art, for afterimages. */
  snapshot() {
    const u = this.mat.uniforms;
    return { frame: this.frame, uniforms: u };
  }
}

/** Fading copies of a sprite: Windstep, Stampede and sprinting carriers. */
export class Afterimages {
  private pool: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; life: number; max: number }[] = [];
  private next = 0;
  constructor(scene: THREE.Object3D, n = 14) {
    for (let i = 0; i < n; i++) {
      const mat = spriteMaterial();
      mat.transparent = true; mat.depthWrite = false; mat.alphaToCoverage = false;
      const mesh = new THREE.Mesh(quad, mat);
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 4;
      scene.add(mesh);
      this.pool.push({ mesh, mat, life: 0, max: 1 });
    }
  }
  spawn(v: AthleteView, color: THREE.Color, life = 0.32) {
    const p = this.pool[this.next++ % this.pool.length]!;
    const src = v.snapshot().uniforms;
    for (const k of ['uMap', 'uMirror', 'uLean', 'uPivot', 'uLift']) p.mat.uniforms[k]!.value = src[k]!.value;
    for (const k of ['uSize', 'uAnchor', 'uSquash', 'uFoot', 'uTexel']) p.mat.uniforms[k]!.value.copy(src[k]!.value);
    p.mat.uniforms.uFlash!.value.set(color.r, color.g, color.b, 0.75);
    p.life = p.max = life;
    p.mesh.visible = true;
  }
  update(dt: number) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.mat.uniforms.uAlpha!.value = Math.max(0, p.life / p.max) * 0.5;
      if (p.life <= 0) p.mesh.visible = false;
    }
  }
}

function pick<T extends Record<string, THREE.IUniform>>(o: T, ...k: string[]) {
  const out: Record<string, THREE.IUniform> = {};
  for (const n of k) out[n] = o[n]!;
  return out;
}
