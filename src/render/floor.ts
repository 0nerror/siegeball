/** Bakes the pitch: illustrated terrain, hand-worn chalk lines, siege arcs, crest and grime. */
import * as THREE from 'three';
import { CRESTS } from '../data/crests';
import { TEAMS, type TeamId } from '../data/teams';
import { PITCH } from '../sim/constants';
import { Rng } from '../sim/math';
import { terrainTile } from './atlas';
import type { Theme } from './themes';

const W = 32, L = 45; // slightly larger than the pitch so it tucks under the walls

export async function buildFloor(theme: Theme, home: TeamId, res: number): Promise<THREE.Mesh> {
  const tile = await terrainTile(theme.floor);
  const ppu = res / L;
  const c = document.createElement('canvas');
  // Canvas x runs along the pitch length so it matches the broadcast view.
  c.width = res; c.height = Math.round(W * ppu);
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const rng = new Rng(home.length * 977 + res);
  const T = 8.2 * ppu;

  // Mirrored repeats hide the seams of tiles that were never made to tile.
  for (let i = 0; i * T < c.width; i++) for (let j = 0; j * T < c.height; j++) {
    g.save();
    g.translate(i * T + (i % 2 ? T : 0), j * T + (j % 2 ? T : 0));
    g.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
    g.drawImage(tile, 0, 0, T + 1, T + 1);
    g.restore();
  }
  // Second, larger pass breaks up the repetition.
  g.globalAlpha = 0.28;
  g.globalCompositeOperation = 'soft-light';
  g.save(); g.rotate(0.16); g.drawImage(tile, -T, -T * 2, c.width * 1.3, c.width * 1.3); g.restore();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;

  const X = (z: number) => (L / 2 - z) * ppu; // screen right is -z
  const Y = (x: number) => (W / 2 + x) * ppu;

  // Broad mown/raked bands give a sense of speed.
  for (let k = -5; k <= 5; k++) {
    g.fillStyle = k & 1 ? 'rgba(0,0,0,.10)' : 'rgba(255,240,210,.07)';
    g.fillRect(X(k * 4 + 2), Y(-15), 4 * ppu, 30 * ppu);
  }
  // Pool of light over the middle, shade in the corners.
  const lg = g.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.1, c.width / 2, c.height / 2, c.width * 0.62);
  lg.addColorStop(0, 'rgba(255,236,200,.24)'); lg.addColorStop(0.5, 'rgba(255,236,200,.04)'); lg.addColorStop(1, hexA(theme.floorShade, 0.62));
  g.fillStyle = lg; g.fillRect(0, 0, c.width, c.height);

  // Worn patches in front of the gates and at midfield.
  for (const [z, x, s] of [[-17, 0, 6], [17, 0, 6], [0, 0, 5], [6, 4, 3], [-7, -5, 3.5], [11, -7, 3], [-12, 6, 3]] as const) {
    for (let i = 0; i < 26; i++) {
      g.fillStyle = hexA(theme.floorShade, 0.028);
      g.beginPath();
      g.ellipse(X(z + rng.bell() * s), Y(x + rng.bell() * s), rng.range(0.5, 2.2) * ppu, rng.range(0.3, 1.2) * ppu, rng.range(0, 3), 0, 7);
      g.fill();
    }
  }

  // Home crest at midfield, branded into the ground.
  g.save();
  g.translate(X(0), Y(0)); g.scale((4.4 * ppu) / 100, (4.4 * ppu) / 100); g.translate(-50, -50);
  const crest = new Path2D(CRESTS[home]);
  g.globalAlpha = 0.85; g.strokeStyle = theme.floorShade; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke(crest);
  g.globalAlpha = 0.6; g.fillStyle = TEAMS[home].colors.accent; g.fill(crest, 'evenodd');
  g.restore();

  // Lines are drawn on their own layer so wear can be erased out of them.
  const lines = document.createElement('canvas');
  lines.width = c.width; lines.height = c.height;
  const q = lines.getContext('2d')!;
  q.lineCap = 'round';
  const stroke = (col: string, w: number, path: () => void) => {
    q.strokeStyle = 'rgba(20,8,6,.55)'; q.lineWidth = (w + 0.1) * ppu; q.beginPath(); path(); q.stroke();
    q.strokeStyle = col; q.lineWidth = w * ppu; q.beginPath(); path(); q.stroke();
  };
  const hw = PITCH.halfWidth, hl = PITCH.halfLength - 0.2;
  stroke(theme.line, 0.16, () => q.rect(X(hl), Y(-hw), 2 * hl * ppu, 2 * hw * ppu));
  stroke(theme.line, 0.16, () => { q.moveTo(X(0), Y(-hw)); q.lineTo(X(0), Y(hw)); });
  stroke(theme.line, 0.16, () => q.arc(X(0), Y(0), 3.4 * ppu, 0, 7));
  for (const e of [1, -1]) {
    const cx = X(e * PITCH.halfLength), cy = Y(0), r = PITCH.arcRadius * ppu;
    const a0 = e > 0 ? -Math.PI / 2 : Math.PI / 2, a1 = a0 + Math.PI;
    // Siege arc: tinted zone plus a double line so the 3 point boundary is unmistakable.
    g.save(); g.globalAlpha = 0.16; g.fillStyle = theme.arc; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.fill(); g.restore();
    stroke(theme.arc, 0.3, () => q.arc(cx, cy, r, a0, a1));
    q.setLineDash([0.5 * ppu, 0.62 * ppu]);
    stroke(theme.line, 0.1, () => q.arc(cx, cy, r + 0.45 * ppu, a0, a1));
    q.setLineDash([]);
    stroke(theme.line, 0.12, () => q.rect(X(e > 0 ? hl : -hl + 2.8), Y(-4.6), 2.8 * ppu, 9.2 * ppu));
  }
  q.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 5200; i++) {
    q.globalAlpha = rng.range(0.12, 0.6);
    q.beginPath();
    q.ellipse(rng.next() * c.width, rng.next() * c.height, rng.range(0.03, 0.2) * ppu, rng.range(0.02, 0.09) * ppu, rng.range(0, 3), 0, 7);
    q.fill();
  }
  g.globalAlpha = 0.9;
  g.drawImage(lines, 0, 0);
  g.globalAlpha = 1;

  // Inked skid marks and scuffs, comic-panel style.
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rng.next() * c.width, y = rng.next() * c.height, a = rng.range(-0.5, 0.5), n = 2 + Math.floor(rng.next() * 3);
    g.strokeStyle = hexA(theme.floorShade, 0.34);
    for (let k = 0; k < n; k++) {
      const l = rng.range(0.4, 1.7) * ppu, o = k * 0.13 * ppu;
      g.lineWidth = rng.range(0.025, 0.06) * ppu;
      g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo(x + l * 0.5, y + o + l * a * 0.2, x + Math.cos(a) * l, y + o + Math.sin(a) * l); g.stroke();
    }
  }
  // Contact shade along the walls.
  for (const [x0, y0, x1, y1] of [[0, Y(-15), 0, Y(-12.6)], [0, Y(15), 0, Y(13.6)], [X(21.6), 0, X(19.6), 0], [X(-21.6), 0, X(-19.6), 0]] as const) {
    const s = g.createLinearGradient(x0, y0, x1, y1);
    s.addColorStop(0, hexA(theme.floorShade, 0.75)); s.addColorStop(1, hexA(theme.floorShade, 0));
    g.fillStyle = s;
    if (x0 === x1) g.fillRect(0, Math.min(y0, y1), c.width, Math.abs(y1 - y0));
    else g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), c.height);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(L, W);
  // Local +x -> world -z, local +y (canvas top) -> world -x.
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
  mesh.name = 'floor';
  return mesh;
}

export function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
