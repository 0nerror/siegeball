/** Loads the approved illustrated atlases and cuts them into independent, mip-mapped frame textures. */
import * as THREE from 'three';
import type { TeamId } from '../data/teams';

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

export const IDLE_DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'] as const;
export type Cardinal = 'E' | 'W' | 'S' | 'N';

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
}
export interface FrameRef { frame: Frame; mirror: boolean }
export interface TeamSprites {
  height: number;
  idle: Frame[];
  run: Record<Cardinal, FrameRef[]>;
  windup: Frame; release: Frame; tackle: Frame; stagger: Frame;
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

function toFrame(im: HTMLImageElement, f: FrameMeta, ppu: number): Frame {
  const c = cutCell(im, f.cell);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 2;
  const [, , w, h] = f.cell;
  return {
    tex, w: w / ppu, h: h / ppu, ax: f.anchor[0] / w, ay: 1 - f.anchor[1] / h,
    top: (f.anchor[1] - f.opaqueBounds[1]) / ppu, px: 1 / w, py: 1 / h,
  };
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
      const seq = (d: Cardinal): FrameRef[] => t.runSequences[d].map((r) =>
        typeof r === 'string' ? { frame: act(r), mirror: false } : { frame: act(r.frame), mirror: r.mirrorX });
      return {
        height: t.height,
        idle: IDLE_DIRS.map((d) => toFrame(idle, t.idle.frames[d]!, t.idlePixelsPerUnit)),
        run: { E: seq('E'), W: seq('W'), S: seq('S'), N: seq('N') },
        windup: act('throw_windup_E'), release: act('throw_release_E'), tackle: act('tackle_E'), stagger: act('stagger_E'),
      };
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
      const all = [...s.idle, s.windup, s.release, s.tackle, s.stagger, ...Object.values(s.run).flat().map((r) => r.frame)];
      for (const f of all) f.tex.dispose();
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
