/**
 * Event-driven audio mixer. It plays only real recordings listed in public/assets/audio/manifest.json.
 * The project ships without audio files, so today it is silent by design: nothing here is synthesised.
 * See docs/AUDIO.md for the clip list.
 */
import type { Cue } from '../data/commentary';
import { assetUrl } from '../render/atlas';
import type { Settings } from '../save/store';
import type { SimEvent } from '../sim/types';

export type Bus = 'sfx' | 'crowd' | 'voice' | 'music';
interface ClipDef { files: string[]; bus: Bus; gain?: number; loop?: boolean }
interface Manifest { clips: Record<string, ClipDef> }

export class Mixer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buses = {} as Record<Bus, GainNode>;
  private clips = new Map<string, { def: ClipDef; buffers: AudioBuffer[] }>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private last = new Map<string, number>();
  /** Number of usable clips. Zero means the settings screen says so. */
  clipCount = 0;

  constructor(private settings: () => Settings) {}

  /** Browsers only allow audio after a user gesture. Safe to call repeatedly. */
  async unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined); return; }
    let m: Manifest;
    try {
      const r = await fetch(assetUrl('audio/manifest.json'));
      if (!r.ok) return;
      m = await r.json() as Manifest;
    } catch { return; }
    if (!m.clips || !Object.keys(m.clips).length || this.ctx) return;
    try { this.ctx = new AudioContext(); } catch { return; }
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.connect(ctx.destination);
    for (const b of ['sfx', 'crowd', 'voice', 'music'] as Bus[]) { this.buses[b] = ctx.createGain(); this.buses[b].connect(this.master); }
    this.apply();
    await Promise.all(Object.entries(m.clips).map(async ([name, def]) => {
      const buffers = (await Promise.all(def.files.map(async (f) => {
        try { return await ctx.decodeAudioData(await (await fetch(assetUrl(`audio/${f}`))).arrayBuffer()); } catch { return null; }
      }))).filter((b): b is AudioBuffer => !!b);
      if (buffers.length) { this.clips.set(name, { def, buffers }); this.clipCount++; }
    }));
  }

  apply() {
    if (!this.ctx || !this.master) return;
    const s = this.settings(), t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.03);
    for (const b of ['sfx', 'crowd', 'voice', 'music'] as Bus[]) this.buses[b].gain.setTargetAtTime(s[b], t, 0.03);
  }

  /** Returns clip length in seconds, or null when there is no such recording. */
  play(name: string, gain = 1, minGap = 0.05): number | null {
    const c = this.clips.get(name);
    if (!c || !this.ctx) return null;
    const t = this.ctx.currentTime;
    if (t - (this.last.get(name) ?? -9) < minGap) return null;
    this.last.set(name, t);
    const buf = c.buffers[Math.floor(Math.random() * c.buffers.length)]!;
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = buf; src.loop = !!c.def.loop;
    if (c.def.bus === 'sfx') src.playbackRate.value = 0.94 + Math.random() * 0.12;
    g.gain.value = (c.def.gain ?? 1) * gain;
    src.connect(g).connect(this.buses[c.def.bus]);
    src.start();
    if (src.loop) { this.stop(name); this.loops.set(name, { src, gain: g }); }
    return buf.duration;
  }
  stop(name: string) { const l = this.loops.get(name); if (l) { try { l.src.stop(); } catch { /* already stopped */ } this.loops.delete(name); } }
  setLoopGain(name: string, v: number) { const l = this.loops.get(name); if (l && this.ctx) l.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2); }
  suspend(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined); }

  voice(cue: Cue, index: number, beat: number) { return this.play(`voice.${cue}.${index}.${beat}`); }

  onEvent(e: SimEvent) {
    switch (e.type) {
      case 'whistle': this.play(e.kind === 'end' ? 'horn.final' : 'horn.period'); break;
      case 'kickoff': this.play('stone.drop'); break;
      case 'pass': this.play(e.lob ? 'throw.lob' : 'throw.pass'); break;
      case 'shot': this.play(e.rocket ? 'special.rocket' : 'throw.shot'); break;
      case 'complete': case 'pickup': this.play('stone.catch', 0.7); break;
      case 'intercept': this.play('stone.catch'); this.play('crowd.ooh'); break;
      case 'save': this.play('hit.save'); this.play('crowd.cheer', 0.8); break;
      case 'block': this.play('hit.save', 0.8); break;
      case 'post': this.play('stone.clang'); this.play('crowd.ooh'); break;
      case 'bounce': this.play(e.wall ? 'stone.wall' : 'stone.bounce', Math.min(1, e.speed / 14)); break;
      case 'windup': this.play('swoosh', 0.6); break;
      case 'whiff': this.play('swoosh'); break;
      case 'hit': this.play(e.big ? 'hit.big' : 'hit.small'); break;
      case 'knockout': this.play('hit.knockout'); this.play('crowd.ooh'); break;
      case 'momentum': this.play('momentum.full'); break;
      case 'special': if (e.stage === 'start') this.play(`special.${e.id}`); break;
      case 'hazard': if (e.stage !== 'off') this.play(`hazard.${e.id}.${e.stage}`); break;
      case 'goal': this.play('horn.goal'); this.play('crowd.roar'); break;
      case 'clock': this.play('clock.warning'); break;
    }
  }
}
