/**
 * Event-driven audio mixer. Plays only the real recordings listed in public/assets/audio/manifest.json.
 * Nothing is synthesised: heavier moments layer and slow down the same recordings. See docs/AUDIO.md.
 */
import { assetUrl } from '../render/atlas';
import type { Settings } from '../save/store';
import type { Match } from '../sim/match';
import type { SimEvent } from '../sim/types';

export type Bus = 'sfx' | 'crowd' | 'music';
const BUSES: Bus[] = ['sfx', 'crowd', 'music'];
interface ClipDef { files: string[]; bus: Bus; gain?: number; loop?: boolean }
interface Manifest { clips: Record<string, ClipDef> }
interface Shot { gain?: number; /** Playback speed; lower is bigger and heavier. */ rate?: number; /** Seconds from now. */ after?: number; /** -1 left to 1 right. */ pan?: number; minGap?: number }

export class Mixer {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  /** Closed while the match is paused or gone, so menus are never left with stray match noise. */
  private gate!: GainNode;
  private buses = {} as Record<Bus, GainNode>;
  private clips = new Map<string, { def: ClipDef; buffers: AudioBuffer[] }>();
  /** Loops the game wants running. They start as soon as they are decoded and audio is allowed. */
  private wanted = new Map<string, number>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private last = new Map<string, number>();
  private raw: Promise<{ name: string; def: ClipDef; data: ArrayBuffer[] }[]> | null = null;
  /** Resolves once every recording is decoded. Shared by every caller. */
  ready: Promise<void> | null = null;
  private held = false;
  private hidden = false;
  /** Usable recordings, or -1 while still unknown. */
  clipCount = -1;
  /** Times each recording has actually been started. For tests and the report. */
  readonly played = new Map<string, number>();
  private meter: AnalyserNode | null = null;

  constructor(private settings: () => Settings) {}

  /** Download early. This needs no permission, so everything is waiting when the first key is pressed. */
  preload() {
    this.raw ??= (async () => {
      const r = await fetch(assetUrl('audio/manifest.json'));
      if (!r.ok) throw new Error(`manifest.json: HTTP ${r.status}`);
      const m = await r.json() as Manifest;
      return Promise.all(Object.entries(m.clips ?? {}).map(async ([name, def]) => ({
        name, def, data: (await Promise.all(def.files.map(async (f) => {
          try { const q = await fetch(assetUrl(`audio/${f}`)); return q.ok ? await q.arrayBuffer() : null; } catch { return null; }
        }))).filter((x): x is ArrayBuffer => !!x),
      })));
    })().catch((e) => { console.warn('Sound recordings could not be loaded.', e); this.raw = null; return []; });
    return this.raw;
  }

  /**
   * Call directly from a real key press, click or tap. The context is created and resumed right here, before
   * anything is awaited, because browsers only honour the gesture for a moment. Safe to call repeatedly.
   */
  unlock() {
    if (!this.ctx) {
      try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
      this.wire(this.ctx);
      this.load();
    } else if (!this.raw) this.load(); // the download failed earlier; try again
    if (this.ctx.state !== 'running' && !this.hidden) void this.ctx.resume().catch(() => undefined);
  }
  get running() { return this.ctx?.state === 'running'; }

  private wire(ctx: AudioContext) {
    this.master = ctx.createGain(); this.gate = ctx.createGain();
    // Keeps a pile-up of bodies loud without crackling.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 5; limit.attack.value = 0.004; limit.release.value = 0.16;
    this.gate.connect(limit).connect(this.master).connect(ctx.destination);
    this.gate.gain.value = this.held ? 0 : 1;
    for (const b of BUSES) { this.buses[b] = ctx.createGain(); this.buses[b].connect(this.gate); }
    this.apply(true);
  }

  private load() {
    const ctx = this.ctx!;
    this.ready = this.preload().then(async (list) => {
      await Promise.all(list.map(async ({ name, def, data }) => {
        // decodeAudioData empties the buffer it is given, so hand it a copy.
        const buffers = (await Promise.all(data.map((d) => ctx.decodeAudioData(d.slice(0)).catch(() => null)))).filter((b): b is AudioBuffer => !!b);
        if (!buffers.length) return;
        this.clips.set(name, { def, buffers });
        if (this.wanted.has(name)) this.startLoop(name);
      }));
      this.clipCount = this.clips.size;
    });
  }

  apply(now = false) {
    if (!this.ctx) return;
    const s = this.settings(), t = this.ctx.currentTime, k = now ? 0.001 : 0.03;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, k);
    for (const b of BUSES) this.buses[b].gain.setTargetAtTime(s[b], t, k);
  }

  play(name: string, o: Shot = {}): boolean {
    const c = this.clips.get(name), ctx = this.ctx;
    // Never queue sounds for later: a thud half a second late is worse than none.
    if (!c || !ctx || ctx.state !== 'running' || this.held) return false;
    const t = ctx.currentTime, key = `${name}:${o.after ?? 0}`;
    if (t - (this.last.get(key) ?? -9) < (o.minGap ?? 0.05)) return false;
    this.last.set(key, t);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = c.buffers[Math.floor(Math.random() * c.buffers.length)]!;
    src.playbackRate.value = (o.rate ?? 1) * (c.def.bus === 'sfx' ? 0.94 + Math.random() * 0.12 : 0.98 + Math.random() * 0.04);
    g.gain.value = (c.def.gain ?? 1) * (o.gain ?? 1);
    let end: AudioNode = src.connect(g);
    if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, o.pan)); end = g.connect(p); }
    end.connect(this.buses[c.def.bus]);
    src.start(t + (o.after ?? 0));
    src.onended = () => { src.disconnect(); g.disconnect(); end.disconnect(); };
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
    return true;
  }

  // ---- loops ----------------------------------------------------------------

  /** Ask for a loop. It starts now or, if still decoding, the moment it can. Asking twice is harmless. */
  loop(name: string, gain = 1) { this.wanted.set(name, gain); if (!this.loops.has(name)) this.startLoop(name); else this.setLoopGain(name, gain); }
  private startLoop(name: string) {
    const c = this.clips.get(name), ctx = this.ctx;
    if (!c || !ctx || this.loops.has(name)) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain(), level = (c.def.gain ?? 1) * this.wanted.get(name)!;
    src.buffer = c.buffers[0]!; src.loop = true;
    gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.8);
    src.connect(gain).connect(this.buses[c.def.bus]);
    src.start();
    this.loops.set(name, { src, gain });
    this.played.set(name, (this.played.get(name) ?? 0) + 1);
  }
  stop(name: string) {
    this.wanted.delete(name);
    const l = this.loops.get(name);
    if (!l || !this.ctx) return;
    this.loops.delete(name);
    const t = this.ctx.currentTime;
    l.gain.gain.cancelScheduledValues(t); l.gain.gain.setTargetAtTime(0, t, 0.08);
    l.src.stop(t + 0.5);
  }
  setLoopGain(name: string, v: number) {
    this.wanted.set(name, v);
    const l = this.loops.get(name);
    if (l && this.ctx) l.gain.gain.setTargetAtTime((this.clips.get(name)!.def.gain ?? 1) * v, this.ctx.currentTime, 0.35);
  }
  get activeLoops() { return this.loops.size; }

  /** Hush the match while paused. */
  hold(on: boolean) {
    if (this.held === on) return;
    this.held = on;
    if (this.ctx) this.gate.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, on ? 0.05 : 0.12);
  }
  /** Tab hidden or shown again. */
  suspend(on: boolean) { this.hidden = on; if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined); }

  /** Loudness leaving the speakers right now (RMS, 0..1). Test hook. */
  level(): number {
    if (!this.ctx) return 0;
    if (!this.meter) { this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 2048; this.master.connect(this.meter); }
    const d = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(d);
    return Math.sqrt(d.reduce((n, x) => n + x * x, 0) / d.length);
  }

  // ---- the match --------------------------------------------------------------

  /** `pan` places a pitch position in the stereo field. */
  onEvent(e: SimEvent, m: Match, pan: (x: number, z: number) => number) {
    const at = (id: number) => { const a = m.athletes[id]; return a ? pan(a.pos.x, a.pos.z) : 0; };
    /** 0 for a goblin, 1 for a minotaur. */
    const mass = (id: number) => { const a = m.athletes[id]; return a ? Math.max(0, Math.min(1, (a.def.ratings.power - 2) / 7 * 0.6 + (a.team.feel.radius - 0.5) / 0.32 * 0.4)) : 0.5; };
    switch (e.type) {
      case 'whistle': this.play(e.kind === 'end' ? 'horn.final' : 'horn.period'); this.play('crowd.cheer'); break;
      case 'kickoff': this.play('stone.drop', { gain: 1.1 }); this.play('crowd.cheer', { gain: 0.6 }); break;
      case 'pass': this.play(e.lob ? 'throw.lob' : 'throw.pass', { pan: at(e.who), gain: 1.2 }); break;
      case 'shot':
        this.play('throw.shot', { pan: at(e.who), gain: e.rocket ? 1.4 : 1.15, rate: e.rocket ? 0.72 : 1 });
        if (e.rocket && !this.play('special.rocket')) this.play('swoosh', { rate: 0.55, gain: 1.5 });
        break;
      case 'complete': case 'pickup': this.play('stone.catch', { gain: 1, pan: at(e.who) }); break;
      case 'intercept': this.play('stone.catch', { gain: 1.3, pan: at(e.who) }); this.play('crowd.ooh', { gain: 0.6, minGap: 3 }); break;
      case 'save': this.play('hit.save', { gain: 1.2, pan: at(e.who) }); this.play('crowd.cheer', { gain: 0.9 }); break;
      case 'block': this.play('hit.save', { gain: 1, rate: 1.1, pan: at(e.who) }); break;
      case 'post': if (!this.play('stone.clang')) this.play('stone.wall', { gain: 1.4, rate: 1.25 }); this.play('crowd.ooh'); break;
      case 'miss': if (e.wide) this.play('crowd.ooh', { gain: 0.7, minGap: 3 }); break;
      case 'bounce': this.play(e.wall ? 'stone.wall' : 'stone.bounce', { gain: Math.min(1.3, 0.2 + e.speed / 13), rate: 1.12 - Math.min(0.3, e.speed / 80), pan: pan(e.pos.x, e.pos.z) }); break;
      case 'windup': this.play('swoosh', { gain: 0.4, pan: at(e.who) }); break;
      case 'whiff': this.play('swoosh', { gain: 0.9, rate: 0.9, pan: at(e.who) }); break;
      case 'dodge': case 'leap': this.play('swoosh', { gain: 0.5, rate: 1.25, pan: at(e.who) }); break;
      case 'hit': {
        const w = mass(e.who) * 0.65 + mass(e.target) * 0.35, p = at(e.target);
        if (!e.big && !e.dislodged) { this.play('hit.small', { gain: 0.75 + w * 0.5, rate: 1.15 - w * 0.3, pan: p }); break; }
        // A minor traffic accident: body, armour, then whatever they land on.
        this.play('hit.big', { gain: 0.95 + w * 0.5, rate: 1.12 - w * 0.36, pan: p });
        if (e.big || w > 0.5) this.play('hit.small', { gain: 0.8, rate: 0.72, after: 0.035, pan: p });
        if (e.big && w > 0.55) { this.play('stone.drop', { gain: 0.9, rate: 0.7, after: 0.07, pan: p }); this.play('stone.wall', { gain: 0.8, rate: 0.6, after: 0.13, pan: p }); }
        if (e.big) this.play('crowd.ooh', { gain: 0.75, after: 0.12, minGap: 2 });
        break;
      }
      case 'bounceoff': this.play('hit.save', { gain: 1.2, rate: 0.8, pan: at(e.target) }); break;
      case 'knockout': this.play('hit.knockout', { gain: 1.25, rate: 1.05 - mass(e.target) * 0.25, after: 0.08, pan: at(e.target) }); this.play('crowd.ooh', { minGap: 1.5 }); break;
      case 'momentum': this.play('momentum.full'); break;
      case 'special':
        if (e.stage === 'start') { if (!this.play(`special.${e.id}`)) this.play('swoosh', { gain: 1, rate: 0.6 }); }
        else if (e.stage === 'fire' && e.id === 'earthshaker') { this.play('hit.big', { gain: 1.5, rate: 0.55 }); this.play('stone.drop', { gain: 1.3, rate: 0.55, after: 0.05 }); this.play('hit.knockout', { rate: 0.6, after: 0.12 }); }
        else if (e.stage === 'fire' && e.id === 'fortress') this.play('stone.drop', { gain: 1.2, rate: 0.7 });
        break;
      case 'hazard': if (e.stage !== 'off') this.play(`hazard.${e.id}.${e.stage}`); break;
      case 'hazardhit': this.play('hit.small', { gain: 1, rate: 1.2, pan: at(e.who) }); break;
      case 'clock': this.play('clock.warning'); break;

      // Siege. Dedicated seal and gate recordings are on the wish list; until then real stone and impact
      // recordings are layered. Drop a `seal.break` or `gate.open` clip in and it takes over.
      case 'seal': {
        const p = pan(e.pos.x, e.pos.z);
        if (!this.play('seal.break', { pan: p })) { this.play('stone.wall', { gain: 1.6, rate: 0.75, pan: p }); this.play('hit.big', { gain: 1.1, rate: 0.85, pan: p }); this.play('stone.bounce', { gain: 0.9, rate: 1.3, after: 0.12, pan: p }); this.play('stone.bounce', { gain: 0.6, rate: 1.6, after: 0.24, pan: p }); }
        this.play('crowd.cheer', { gain: 1, after: 0.1 });
        break;
      }
      case 'shielded': case 'reject': if (!this.play('gate.reject')) { this.play('stone.wall', { gain: 1.5, rate: 0.85, pan: pan(e.pos.x, e.pos.z) }); this.play('hit.save', { gain: 0.8, rate: 0.75, pan: pan(e.pos.x, e.pos.z) }); } break;
      case 'gateopen': case 'gatesjam': if (!this.play('gate.open')) { this.play('stone.drop', { gain: 1.5, rate: 0.5, after: 0.1 }); this.play('hit.knockout', { gain: 1.2, rate: 0.55, after: 0.3 }); } this.play('crowd.roar', { gain: 0.9, after: 0.15 }); break;
      case 'gateclose': if (!this.play('gate.close')) this.play('stone.drop', { gain: 1.5, rate: 0.62 }); this.play('crowd.ooh', { gain: 0.8 }); break;
      case 'overload': this.play('hit.small', { gain: 1.1, rate: 1.35, pan: at(e.who) }); this.play('crowd.ooh', { gain: 0.5, minGap: 3 }); break;
      case 'repel': this.play('hit.save', { gain: 0.7, rate: 1.4, pan: at(e.who) }); break;
      case 'goal':
        this.play('horn.goal');
        this.play('crowd.roar', { gain: 1.25 }); this.play('crowd.cheer', { after: 0.7 }); this.play('crowd.cheer', { after: 1.9, gain: 0.8 });
        if (m.siege) { this.play('hit.big', { gain: 1.5, rate: 0.6 }); this.play('hit.knockout', { gain: 1.2, rate: 0.5, after: 0.1 }); this.play('stone.wall', { gain: 1.2, rate: 0.6, after: 0.2 }); }
        break;
      case 'final': this.play('crowd.roar', { gain: 1.2 }); break;
    }
  }

  /** The stands get louder as things get closer to breaking. `heat` is 0..1. */
  mood(heat: number) { if (this.wanted.has('crowd.bed')) { const v = Math.round((1.5 + heat * 1.2) * 10) / 10; if (v !== this.wanted.get('crowd.bed')) this.setLoopGain('crowd.bed', v); } }
}
