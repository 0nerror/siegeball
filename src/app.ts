/** Application shell: screen routing, the frame loop, and the life of a match from loading to results. */
import * as THREE from 'three';
import { Commentary } from './game/commentary';
import { Mixer } from './audio/mixer';
import { ARENAS, type ArenaId } from './data/arenas';
import { stoneById } from './data/cosmetics';
import type { TeamDef } from './data/teams';
import { Session } from './game/session';
import { Input, type Device } from './input/input';
import { STEPS, Tutorial } from './modes/tutorial';
import { GameView } from './render/view';
import { openStore } from './save/store';
import { Match } from './sim/match';
import type { Difficulty, PadState, Rules, SimEvent, Side } from './sim/types';
import { h } from './ui/dom';
import { Hud } from './ui/hud';
import { focusFirst, move } from './ui/nav';
import { errorScreen, halftimePanel, loadingScreen, pauseScreen, resultsScreen, titleScreen } from './ui/screens';

export interface Screen { el: HTMLElement; back?: () => void }

export interface MatchSpec {
  mode: 'exhibition' | 'versus' | 'season' | 'career' | 'practice' | 'tutorial';
  teams: [TeamDef, TeamDef];
  arena: ArenaId;
  difficulty: Difficulty;
  halfSeconds: number;
  hazards: boolean;
  rules: Rules;
  firstTo?: number;
  /** Input device for each side; null is computer controlled. */
  devices: [Device | null, Device | null];
  /** Called once, the moment the result is final. May return extra content for the results screen. */
  onResult?: (m: Match) => HTMLElement | null;
  /** Where "Continue" goes for modes that have one. */
  next?: { label: string; run: () => void };
  /** Text shown when the player tries to leave a match that counts. */
  forfeit?: string;
}

export class App {
  readonly store = openStore();
  readonly input: Input;
  readonly mixer: Mixer;
  readonly talk: Commentary;
  readonly renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private layer = h('div', { class: 'layer' });
  private overlay = h('div', { class: 'layer overlay' });
  private screens: Screen[] = [];
  private session: Session | null = null;
  private view: GameView | null = null;
  private hud: Hud | null = null;
  private tutorial: Tutorial | null = null;
  spec: MatchSpec | null = null;
  private last = performance.now();
  private resultsIn = -1;
  private sampled = false;
  private token = 0;
  /** Dynamic resolution: drops render scale when frames run long. */
  private scale = 1; private slowFrames = 0; private frames = 0;

  constructor(root: HTMLElement) {
    this.canvas = h('canvas', { class: 'stage', 'aria-label': 'Siegeball match' });
    root.append(this.canvas, this.layer, this.overlay);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.input = new Input(this.settings.keys);
    this.mixer = new Mixer(() => this.settings);
    this.talk = new Commentary(this.settings.commentary);
    this.talk.onSpeak = (s) => this.hud?.say(s);
    this.talk.onQuip = (who, text, shout) => { if (this.settings.banter) this.hud?.quip(who, text, shout); };
    this.input.onGamepadLost = (i) => this.gamepadLost(i);
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('blur', () => this.autoPause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); this.mixer.suspend(document.hidden); });
    // Browsers unlock audio only inside a real gesture, so this runs straight from the event. Capture phase:
    // nothing that handles the key first can swallow it.
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(ev, () => { if (!this.mixer.running || !this.mixer.ready) this.mixer.unlock(); }, true);
    void this.mixer.preload();
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('pointermove', () => document.body.classList.remove('nav-keys'));
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.quit(); this.show(errorScreen(this, 'The graphics card took a knock.', 'The browser lost its 3D context. Reloading the page usually fixes it.')); });
    this.applySettings();
    this.resize();
    requestAnimationFrame((t) => this.frame(t));
  }

  get settings() { return this.store.data.settings; }
  get inMatch() { return !!this.session; }

  /** Push settings to everything that listens, and persist them. */
  applySettings(save = false) {
    const s = this.settings;
    this.input.keys = s.keys;
    this.input.mouseButtons = s.mouseAim;
    this.talk.enabled = s.commentary;
    if (!s.commentary) this.talk.clear();
    this.mixer.apply();
    document.documentElement.style.setProperty('--text', String(s.textScale));
    document.body.classList.toggle('calm', s.reducedMotion);
    if (this.view) Object.assign(this.view.opts, { shake: s.shake, reducedMotion: s.reducedMotion, teamOutlines: s.teamOutlines });
    if (this.session) (this.session.match.cfg as { autoSwitch?: boolean }).autoSwitch = s.autoSwitch;
    if (save) this.store.save();
    this.resize();
  }

  // ---- screens ------------------------------------------------------------

  /** Replace every open screen. */
  show(s: Screen) { this.screens = [s]; this.mount(); }
  /** Open on top; `pop` returns to what was there. */
  push(s: Screen) { this.screens.push(s); this.mount(); }
  pop() { if (this.screens.length > 1) { this.screens.pop(); this.mount(); } }
  private mount() {
    const s = this.screens[this.screens.length - 1];
    const host = this.inMatch ? this.overlay : this.layer;
    this.layer.replaceChildren(); this.overlay.replaceChildren();
    if (s) { host.append(s.el); s.el.scrollTop = 0; focusFirst(s.el); }
    if (this.hud && this.inMatch) this.layer.append(this.hud.el);
    this.input.enabled = !s;
  }
  private get top(): Screen | null { return this.screens[this.screens.length - 1] ?? null; }
  title = () => { this.quit(); this.show(titleScreen(this)); };

  private key(e: KeyboardEvent) {
    const s = this.top;
    if (e.defaultPrevented && s) return;
    if (!s) {
      if (!this.session || e.repeat) return;
      if (this.input.keys.pause.includes(e.code) || e.code === 'Escape') { e.preventDefault(); this.pause(); }
      else if (this.input.keys.pass.includes(e.code) || e.code === 'Enter') this.session.match.skip();
      else this.practiceKey(e.code);
      return;
    }
    // Holding Enter must not press the first button of every screen that follows.
    if (e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); return; }
    const typing = e.target instanceof HTMLInputElement && e.target.type !== 'range';
    const dir = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] } as Record<string, [number, number]>)[e.code];
    if (dir && !typing) { e.preventDefault(); move(s.el, dir[0], dir[1]); }
    else if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); s.back?.(); }
    else if (e.code === 'Tab') document.body.classList.add('nav-keys');
  }

  practiceKey(code: string) {
    const m = this.session?.match;
    if (!m?.cfg.practice || m.phase !== 'play') return;
    if (code === 'Digit1') m.gift(m.controlled[0]);
    else if (code === 'Digit2') m.momentum[0] = 100;
    else if (code === 'Digit3') this.tutorial?.skip();
  }

  // ---- match life ---------------------------------------------------------

  async start(spec: MatchSpec) {
    this.quit();
    this.spec = spec;
    const token = ++this.token, s = this.settings;
    this.show(loadingScreen(spec));
    try {
      const practice = spec.mode === 'practice' || spec.mode === 'tutorial';
      const match = new Match({
        rules: spec.rules, firstTo: spec.firstTo, teams: spec.teams, humans: [spec.devices[0] !== null, spec.devices[1] !== null], difficulty: spec.difficulty,
        halfSeconds: spec.halfSeconds, hazard: spec.hazards ? ARENAS[spec.arena].hazard.id : null,
        seed: (Math.random() * 2 ** 31) | 0, practice, autoSwitch: s.autoSwitch,
      });
      await document.fonts.load('40px Bangers');
      const view = await GameView.create(match, spec.arena, {
        quality: s.quality, shake: s.shake, reducedMotion: s.reducedMotion, teamOutlines: s.teamOutlines, look: stoneById(this.store.data.cosmetics.stone).look,
      });
      if (token !== this.token) { view.dispose(); return; } // player backed out while loading
      this.view = view;
      this.renderer.compile(view.scene, view.camera);
      this.session = new Session(match, view, { pads: () => this.pads(), onEvent: (e) => this.onEvent(e), onFrame: (dt) => this.onFrame(dt) });
      this.hud = new Hud(match, view, this.input, spec.devices);
      if (spec.mode === 'tutorial') {
        this.tutorial = new Tutorial(match, STEPS);
        this.tutorial.onAdvance = (done) => { this.hud?.flash(done ? 'Training complete' : 'Nicely done', '', 1.6); if (done) { this.store.data.tutorialDone = true; this.store.save(); } };
        this.hud.tutorial = this.tutorial;
      }
      if (practice) this.hud.el.append(h('div', { class: 'practice-keys' },
        h('span', null, h('kbd', null, '1'), 'Give me the stone'), h('span', null, h('kbd', null, '2'), 'Fill momentum'),
        spec.mode === 'tutorial' ? h('span', null, h('kbd', null, '3'), 'Skip lesson') : null));
      this.talk.newMatch();
      this.resultsIn = -1; this.scale = 1; this.frames = this.slowFrames = 0;
      this.play();
      this.resize();
      this.mixer.loop('crowd.bed', 1.5);
    } catch (err) {
      if (token !== this.token) return;
      console.error(err);
      this.quit();
      this.show(errorScreen(this, 'The teams never arrived.', 'Some game files could not be loaded. Check your connection and try again.', () => void this.start(spec)));
    }
  }

  /** Close every menu and hand control to the match. */
  play() {
    this.screens = []; this.mount();
    (document.activeElement as HTMLElement | null)?.blur();
    this.input.reset();
    if (this.session) { this.session.paused = false; this.mixer.hold(false); }
  }

  pause(note?: string) {
    if (!this.session || this.session.paused || this.resultsIn >= 0 || this.session.match.phase === 'finished') return;
    this.session.paused = true;
    this.mixer.hold(true);
    this.show(pauseScreen(this, note));
  }
  private autoPause() { if (this.session && !this.top) this.pause('Paused because the window lost focus.'); }
  private gamepadLost(i: number) {
    const d = this.spec?.devices;
    if (!d || !this.session || this.top) return;
    if (d.includes(i) || (d.includes('auto') && this.input.lastDevice === 'gamepad')) {
      this.input.lastDevice = 'keyboard';
      this.pause('A gamepad was disconnected. Plug it back in, or carry on with the keyboard if you are playing solo.');
    }
  }

  /** Tear the match down. Safe to call at any time. */
  quit() {
    this.token++;
    this.view?.dispose();
    this.view = null; this.session = null; this.hud = null; this.tutorial = null;
    this.talk.clear();
    this.mixer.stop('crowd.bed');
    this.mixer.hold(false);
    this.renderer.clear();
  }

  forfeit() { const s = this.session; if (s) { s.match.concede(0); this.play(); } }
  rematch() { if (this.spec) void this.start(this.spec); }

  private pads(): [PadState | null, PadState | null] {
    this.sampled = true;
    const d = this.spec!.devices;
    return d.map((x) => {
      if (x === null) return null;
      const p = this.input.sample(x);
      if (this.settings.mouseAim && (x === 'keyboard' || (x === 'auto' && this.input.lastDevice === 'keyboard')) && this.input.pointer.moved && this.view) {
        const r = this.canvas.getBoundingClientRect();
        p.aim = this.view.groundPoint(((this.input.pointer.x - r.left) / r.width) * 2 - 1, 1 - ((this.input.pointer.y - r.top) / r.height) * 2);
      }
      return p;
    }) as [PadState | null, PadState | null];
  }

  private onEvent(e: SimEvent) {
    const m = this.session!.match;
    this.mixer.onEvent(e, m, this.pan);
    this.hud?.onEvent(e);
    this.tutorial?.event(e);
    this.talk.react(e, m);
    if (e.type === 'whistle' && e.kind === 'half') this.hud?.el.append(halftimePanel(m));
    if (e.type === 'kickoff') this.hud?.el.querySelector('.halftime')?.remove();
    if (e.type === 'final') {
      this.bookResult(m);
      this.resultsIn = 3.4;
    }
  }
  private pan = (x: number, z: number) => { const p = this.view?.projectPoint(x, 1, z, 2, 1); return p ? (p.x - 1) * 0.7 : 0; };
  private extra: HTMLElement | null = null;
  private bookResult(m: Match) {
    const r = this.store.data.records, spec = this.spec!;
    if (spec.mode !== 'versus') {
      const mine = m.score[0] - m.score[1];
      r.played++; r.goals += m.side(0).reduce((n, a) => n + a.stats.goals, 0); r.knockouts += m.side(0).reduce((n, a) => n + a.stats.knockouts, 0);
      if (mine > 0) { r.won++; r.biggestWin = Math.max(r.biggestWin, mine); }
    }
    this.extra = spec.onResult?.(m) ?? null;
    this.store.save();
  }

  private onFrame(dt: number) {
    if (this.sampled) { this.input.endSample(); this.sampled = false; }
    this.hud?.update(dt);
    this.tutorial?.update(dt);
    this.talk.update(dt);
    this.heat(dt);
    if (this.resultsIn > 0 && (this.resultsIn -= dt) <= 0) {
      this.resultsIn = 0;
      this.show(resultsScreen(this, this.session!.match, this.spec!, this.extra));
    }
  }

  private heatT = 0;
  /** Tell the crowd recording how exciting things look. */
  private heat(dt: number) {
    const m = this.session?.match;
    if (!m || (this.heatT += dt) < 0.4) return;
    this.heatT = 0;
    const near = Math.max(0, (Math.abs(m.ball.pos.z) - 6) / 15), late = !m.cfg.practice && (m.period === 3 || (m.period === 2 && m.clock < 30)) ? 0.3 : 0;
    this.mixer.mood(m.phase === 'halftime' ? 0 : Math.min(1, near * 0.45 + late + (m.forts.some((f) => f.open) ? 0.5 : 0) + (m.phase === 'goal' ? 0.6 : 0)));
  }

  // ---- loop ---------------------------------------------------------------

  private frame(t: number) {
    requestAnimationFrame((x) => this.frame(x));
    const dt = (t - this.last) / 1000;
    this.last = t;
    const nav = this.input.pollMenu(Math.min(dt, 0.1));
    const s = this.top;
    if (s) {
      if (nav.move) move(s.el, nav.move[0], nav.move[1]);
      if (nav.ok) (document.activeElement as HTMLElement | null)?.click();
      if (nav.back) s.back?.();
      else if (nav.pause && this.session?.paused && this.screens.length === 1) this.play();
    } else if (this.session) {
      if (nav.pause) this.pause();
      if (nav.ok) this.session.match.skip();
    }
    if (this.session) { this.session.frame(this.renderer, dt); if (!this.session?.paused) this.adapt(dt); }
  }

  private adapt(dt: number) {
    if (dt > 0.25) return; // a stall, not a trend
    this.frames++;
    if (dt > 1 / 45) this.slowFrames++;
    if (this.frames < 90) return;
    if (this.slowFrames > 55 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.15); this.resize(); }
    this.frames = this.slowFrames = 0;
  }

  resize() {
    const w = window.innerWidth, hh = window.innerHeight;
    const cap = this.settings.quality === 'high' ? 2 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * this.scale);
    this.renderer.setSize(w, hh);
    this.view?.resize(w, hh);
    if (this.session?.paused && this.view) this.renderer.render(this.view.scene, this.view.camera);
  }
  /** For automated tests and debugging only. */
  get debug() { return { match: this.session?.match ?? null, session: this.session, view: this.view, tutorial: this.tutorial, scale: this.scale, mixer: this.mixer, talk: this.talk }; }
}
export const sideName = (m: Match, s: Side) => m.cfg.teams[s].name;
