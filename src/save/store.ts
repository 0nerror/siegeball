/** Versioned local save with migration and corruption recovery. Nothing ever leaves the device. */
import { ACTIONS, DEFAULT_KEYS, type Bindings } from '../input/input';
import type { CareerState } from '../modes/career';
import type { SeasonState } from '../modes/season';

export const SAVE_VERSION = 3;
export const SAVE_KEY = 'siegeball.save';
export const BACKUP_KEY = 'siegeball.save.unreadable';

export interface Settings {
  master: number; sfx: number; crowd: number; music: number; muted: boolean;
  commentary: boolean; banter: boolean;
  quality: 'low' | 'high';
  shake: boolean; reducedMotion: boolean; teamOutlines: boolean; textScale: number;
  mouseAim: boolean; autoSwitch: boolean;
  keys: Bindings;
}

export interface SaveData {
  version: number;
  settings: Settings;
  records: { played: number; won: number; biggestWin: number; goals: number; knockouts: number; trophies: number };
  /** Ids of cosmetics the player owns, and the equipped one. */
  cosmetics: { owned: string[]; stone: string };
  tutorialDone: boolean;
  season: SeasonState | null;
  career: CareerState | null;
}

export function defaultSettings(): Settings {
  return {
    master: 0.8, sfx: 0.9, crowd: 0.7, music: 0.6, muted: false, commentary: true, banter: true,
    quality: 'high', shake: true, reducedMotion: false, teamOutlines: false, textScale: 1, mouseAim: false, autoSwitch: true,
    keys: structuredClone(DEFAULT_KEYS),
  };
}
export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION, settings: defaultSettings(),
    records: { played: 0, won: 0, biggestWin: 0, goals: 0, knockouts: 0, trophies: 0 },
    cosmetics: { owned: ['arcane'], stone: 'arcane' }, tutorialDone: false, season: null, career: null,
  };
}

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Each entry upgrades a save from its key version to the next. */
const MIGRATIONS: Record<number, (s: Loose) => Loose> = {
  // v1 kept a single volume and a flat list of unlocked stones.
  1: (s) => {
    const st = isObj(s.settings) ? { ...s.settings } : {};
    if (typeof st.volume === 'number') { st.master = st.volume; delete st.volume; }
    const owned = Array.isArray(s.unlocked) ? s.unlocked.filter((x) => typeof x === 'string') : [];
    const { unlocked: _drop, ...rest } = s;
    return { ...rest, version: 2, settings: st, cosmetics: { owned: [...new Set(['arcane', ...owned])], stone: 'arcane' } };
  },
  // v2 passed, threw, tackled and switched from the keyboard. Anyone who never changed those moves to the mouse layout.
  2: (s) => {
    const st = isObj(s.settings) ? s.settings : {}, keys = isObj(st.keys) ? st.keys : null;
    const old: Loose = { pass: ['Space'], shoot: ['KeyJ'], tackle: ['KeyK'], switch: ['KeyQ'] };
    if (!keys || Object.keys(old).some((a) => JSON.stringify(keys[a]) !== JSON.stringify(old[a]))) return { ...s, version: 3 };
    const taken = new Set(Object.entries(keys).filter(([a]) => !(a in old)).flatMap(([, v]) => (Array.isArray(v) ? v : [])));
    const moved = Object.fromEntries(Object.keys(old).map((a) => [a, DEFAULT_KEYS[a as keyof Bindings].filter((c) => !taken.has(c))]));
    return { ...s, version: 3, settings: { ...st, keys: { ...keys, ...moved } } };
  },
};

/** Fill in anything missing or of the wrong type from the defaults. */
function conform<T extends object>(base: T, v: unknown): T {
  if (!isObj(v)) return base;
  const out = { ...base } as Loose;
  for (const k of Object.keys(base)) {
    const b = (base as Loose)[k], x = v[k];
    if (isObj(b)) out[k] = conform(b, x);
    else if (Array.isArray(b)) { if (Array.isArray(x)) out[k] = x; }
    else if (typeof x === typeof b && !(typeof x === 'number' && !Number.isFinite(x))) out[k] = x;
  }
  return out as T;
}

export function migrate(raw: unknown): SaveData {
  if (!isObj(raw)) throw new Error('save is not an object');
  let s: Loose = raw;
  let v = typeof s.version === 'number' ? s.version : 1;
  if (v > SAVE_VERSION) throw new Error(`save is from a newer version (${v})`);
  while (v < SAVE_VERSION) { s = MIGRATIONS[v]!(s); v = s.version as number; }
  const d = defaultSave();
  const out = conform(d, s);
  out.version = SAVE_VERSION;
  for (const a of ACTIONS) out.settings.keys[a] = out.settings.keys[a].filter((c) => typeof c === 'string');
  if (!out.cosmetics.owned.includes(out.cosmetics.stone)) out.cosmetics.stone = 'arcane';
  // Mode states are validated by shape; a damaged one is dropped rather than crashing the menu.
  const season = s.season as SeasonState | null;
  out.season = isObj(season) && Array.isArray(season.rounds) && isObj(season.table) ? season : null;
  const career = s.career as CareerState | null;
  out.career = isObj(career) && Array.isArray(career.squad) && career.squad.length >= 5 && Array.isArray(career.market) ? career : null;
  return out;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

export class Store {
  data: SaveData;
  /** Set when a save could not be read; the original text is kept aside. */
  recovered = false;
  /** False when the browser refuses storage (private windows). */
  persistent = true;

  constructor(private io: Storage | null) {
    let text: string | null = null;
    try { text = io?.getItem(SAVE_KEY) ?? null; } catch { this.persistent = false; }
    if (!io) this.persistent = false;
    if (text === null) { this.data = defaultSave(); return; }
    try { this.data = migrate(JSON.parse(text)); } catch {
      this.recovered = true;
      try { io!.setItem(BACKUP_KEY, text); } catch { /* storage full: nothing more we can do */ }
      this.data = defaultSave();
    }
  }
  save() {
    if (!this.io) return;
    try { this.io.setItem(SAVE_KEY, JSON.stringify(this.data)); this.persistent = true; } catch { this.persistent = false; }
  }
  /** Wipe progress but keep the player's settings. */
  resetProgress() { const s = this.data.settings; this.data = defaultSave(); this.data.settings = s; this.save(); }
}

export function openStore(): Store {
  let io: Storage | null = null;
  try { io = window.localStorage; } catch { io = null; }
  return new Store(io);
}
