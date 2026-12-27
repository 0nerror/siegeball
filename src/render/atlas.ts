/** Loads the approved illustrated atlases and cuts them into independent, mip-mapped frame textures. */
import * as THREE from 'three';
import { ANIMATION_PACKS, TRIAL_PACKS, type AnimationPack } from '../data/animations';
import type { TeamId } from '../data/teams';
import { AnimSet, DIRS, FLIP, mirrored, type Action, type Clip, type Dir } from './anim';

type Rect = [number, number, number, number];
interface FrameMeta { cell: Rect; opaqueBounds: Rect; anchor: [number, number] }
interface SheetMeta { file: string; imageSize: [number, number]; frames: Record<string, FrameMeta> }
type RunRef = string | { frame: string; mirrorX: boolean };
interface TeamMeta {
  height: number; idle: SheetMeta; action: SheetMeta;
  idlePixelsPerUnit: number; actionPixelsPerUnit: number;
  runSequences: Record<'E' | 'W' | 'S' | 'N', RunRef[]>;
}
export interface AtlasMeta {
  teams: Record<TeamId, TeamMeta>;
  terrain: { file: string; tiles: Record<string, Rect> };
}

type Cardinal = 'E' | 'W' | 'S' | 'N';

export interface Frame {
  tex: THREE.CanvasTexture;
  /** World size of the whole cell. */
  w: number; h: number;
  /** Ground anchor as uv (origin bottom left). */
  ax: number; ay: number;
  /** World height of the visible art. */
  top: number;
  /** Texel size for outline sampling. */
  px: number; py: number;
  /** Pixels per world unit, so outlines are equally thick on every sheet. */
  ppu: number;
}
export interface TeamSprites {
  height: number;
  /** Front idle pose. */
  front: Frame;
  anims: AnimSet<Frame>;
}

export const assetUrl = (p: string) => `${import.meta.env.BASE_URL}assets/${p}`;
const illustrated = (p: string) => assetUrl(`illustrated/${p}`);

const images = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = images.get(url);
  if (!p) {
    p = new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => { images.delete(url); no(new Error(`Could not load ${url}`)); };
      im.src = url;
    });
    images.set(url, p);
  }
  return p;
}

let meta: Promise<AtlasMeta> | null = null;
export function loadAtlas(): Promise<AtlasMeta> {
  meta ??= fetch(illustrated('atlas.json')).then((r) => {
    if (!r.ok) throw new Error(`atlas.json: HTTP ${r.status}`);
    return r.json() as Promise<AtlasMeta>;
  }).catch((e) => { meta = null; throw e; });
  return meta;
}

/** Copy one cell, dropping the near-invisible coloured fringe pixels the art guide warns about. */
export function cutCell(im: HTMLImageElement, cell: Rect, scale = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(cell[2] * scale); c.height = Math.round(cell[3] * scale);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, cell[0], cell[1], cell[2], cell[3], 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height);
  const a = d.data;
  for (let i = 3; i < a.length; i += 4) if (a[i]! < 24) a[i - 3] = a[i - 2] = a[i - 1] = a[i] = 0;
  g.putImageData(d, 0, 0);
  return c;
}

/** Cut away the empty part of a cell, which is most of it. Leaves room for the outline. Returns the corner kept and the picture. */
function trim(c: HTMLCanvasElement, room = 16): [number, number, HTMLCanvasElement] {
  const { width: w, height: h } = c, a = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  let l = w, r = -1, t = h, b = -1;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (a[i]) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; }
  if (r < 0) return [0, 0, c];
  l = Math.max(0, l - room); t = Math.max(0, t - room); r = Math.min(w, r + 1 + room); b = Math.min(h, b + 1 + room);
  const out = document.createElement('canvas');
  out.width = r - l; out.height = b - t;
  out.getContext('2d')!.drawImage(c, -l, -t);
  c.width = c.height = 0; // hand the full-size copy back at once; phones are short of canvas memory
  return [l, t, out];
}

function toFrame(im: HTMLImageElement, f: FrameMeta, ppu: number): Frame {
  const [x, y, c] = trim(cutCell(im, f.cell));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 2;
  return {
    tex, w: c.width / ppu, h: c.height / ppu, ax: (f.anchor[0] - x) / c.width, ay: 1 - (f.anchor[1] - y) / c.height,
    top: (f.anchor[1] - f.opaqueBounds[1]) / ppu, px: 1 / c.width, py: 1 / c.height, ppu,
  };
}

interface PackClip { file: string; loop: boolean; stride?: number; frames: (FrameMeta & { durationMs?: number; events?: string[] })[] }
interface PackMeta { pixelsPerUnit: number; defaultFrameDurationMs?: number; clips: Record<string, PackClip> }

/** Viewer switches: ignore packs entirely, or play every frame in a sheet regardless of `only`. */
export const packOptions = { off: false, everyFrame: false, trial: false };

/** Add a drawn animation pack. Every clip stands alone: one bad sheet only costs that one direction. */
async function loadPack(set: AnimSet<Frame>, pack: AnimationPack) {
  let m: PackMeta;
  try {
    const r = await fetch(illustrated(`${pack.folder}/atlas.json`));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    m = await r.json() as PackMeta;
  } catch (e) { console.warn(`Animation pack ${pack.folder} is unavailable, using key poses.`, e); return; }
  await Promise.all(Object.entries(m.clips).map(async ([key, c]) => {
    const parts = key.split(':'), dir = parts.at(-1) as Dir, action = (parts.length > 1 ? parts[0] : pack.action) as Action;
    if (pack.skip?.[dir] || !DIRS.includes(dir)) return;
    try {
      const im = await loadImage(illustrated(`${pack.folder}/${c.file}`));
      const all = c.frames.map((_, i) => i), used = (!packOptions.everyFrame && pack.only?.[dir]) || all;
      const stride = c.stride ?? pack.strides?.[dir] ?? pack.stride;
      // A frame may play twice in a cycle; it still needs only one texture.
      const cache = new Map<number, Frame>();
      const cut = (i: number) => {
        let g = cache.get(i);
        if (!g) {
          const f = c.frames[i]!, [size, drop] = (action === 'run' && pack.fit?.[dir]?.[i]) || [1, 0];
          cache.set(i, (g = toFrame(im, { ...f, anchor: [f.anchor[0], f.anchor[1] - drop] }, m.pixelsPerUnit / size)));
        }
        return g;
      };
      const clip: Clip<Frame> = {
        loop: c.loop, authored: true, oneSided: pack.oneSided, maxRate: pack.maxRate, hand: pack.grips?.[key] ?? (action === 'windup' ? pack.hands?.[dir] : undefined), part: used.length / all.length, stride: stride && (stride * used.length) / all.length,
        frames: used.map((i) => ({ f: c.frames[i]!, i })).map(({ f, i }) => ({ frame: cut(i), mirror: false, ms: f.durationMs ?? m.defaultFrameDurationMs ?? 85, events: f.events ?? pack.events?.[i] })),
      };
      set.add(action, dir, clip);
      if (pack.flip) set.add(action, FLIP[dir], mirrored(clip));
    } catch (e) { console.warn(`Animation ${pack.folder}/${key} is unavailable, using key poses.`, e); }
  }));
}

const sprites = new Map<TeamId, Promise<TeamSprites>>();
export function loadTeamSprites(id: TeamId): Promise<TeamSprites> {
  let p = sprites.get(id);
  if (!p) {
    p = (async () => {
      const t = (await loadAtlas()).teams[id];
      const [idle, action] = await Promise.all([loadImage(illustrated(t.idle.file)), loadImage(illustrated(t.action.file))]);
      const cache = new Map<string, Frame>();
      const act = (n: string) => {
        let f = cache.get(n);
        if (!f) cache.set(n, (f = toFrame(action, t.action.frames[n]!, t.actionPixelsPerUnit)));
        return f;
      };
      const anims = new AnimSet<Frame>();
      const still = (frame: Frame): Clip<Frame> => ({ frames: [{ frame, mirror: false, ms: 1000 }], loop: true, authored: false });
      for (const d of DIRS) anims.add('idle', d, still(toFrame(idle, t.idle.frames[d]!, t.idlePixelsPerUnit)));
      // The original kit: two key poses for each of four headings, and one pose per action facing right.
      for (const d of ['E', 'W', 'S', 'N'] as Cardinal[]) {
        anims.add('run', d, { loop: true, authored: false, frames: t.runSequences[d].map((r) =>
          typeof r === 'string' ? { frame: act(r), mirror: false, ms: 110, events: ['step'] } : { frame: act(r.frame), mirror: r.mirrorX, ms: 110, events: ['step'] }) });
      }
      anims.add('windup', 'E', still(act('throw_windup_E'))).add('throw', 'E', still(act('throw_release_E')))
        .add('tackle', 'E', still(act('tackle_E'))).add('stagger', 'E', still(act('stagger_E')));
      if (!packOptions.off) await Promise.all((ANIMATION_PACKS[id] ?? []).map((pack) => loadPack(anims, pack)));
      if (packOptions.trial) for (const pack of TRIAL_PACKS[id] ?? []) await loadPack(anims, pack);
      return { height: t.height, front: anims.get('idle', 'S')!.frames[0]!.frame, anims };
    })();
    p.catch(() => sprites.delete(id));
    sprites.set(id, p);
  }
  return p;
}

export function releaseTeamSprites(keep: TeamId[]) {
  for (const [id, p] of sprites) {
    if (keep.includes(id)) continue;
    sprites.delete(id);
    void p.then((s) => {
      for (const c of s.anims.all()) for (const f of c.frames) f.frame.tex.dispose();
    }).catch(() => undefined);
  }
}

/** One terrain tile as its own canvas so nothing samples across the atlas. */
export async function terrainTile(name: string): Promise<HTMLCanvasElement> {
  const m = (await loadAtlas()).terrain;
  const im = await loadImage(illustrated(m.file));
  const [x, y, w, h] = m.tiles[name]!;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  // One pixel inset avoids any neighbour bleed from resampling.
  c.getContext('2d')!.drawImage(im, x + 1, y + 1, w - 2, h - 2, 0, 0, w, h);
  return c;
}

/** Head-and-shoulders crop of the front idle pose, as a data URL for UI portraits. */
const portraits = new Map<string, Promise<string>>();
export function portrait(id: TeamId, size = 160, zoom = 1): Promise<string> {
  const key = `${id}:${size}:${zoom}`;
  let p = portraits.get(key);
  if (!p) {
    p = (async () => {
      const t = (await loadAtlas()).teams[id];
      const im = await loadImage(illustrated(t.idle.file));
      const f = t.idle.frames.SE!;
      const [bx, by, bw, bh] = f.opaqueBounds;
      const s = (id === 'scrapheap' || id === 'stonewall' ? bh * 0.6 : bh * 0.45) / zoom;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      // Centre on the opaque mass of the head rows.
      const cx = f.cell[0] + bx + bw / 2;
      g.drawImage(im, cx - s / 2, f.cell[1] + by - s * 0.03, s, s, 0, 0, size, size);
      return c.toDataURL('image/png');
    })();
    portraits.set(key, p);
  }
  return p;
}
