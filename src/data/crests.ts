/** Team emblems redrawn from the approved jersey art as 100x100 vector paths. */
import type { TeamId } from './teams';
import { TEAMS } from './teams';

function sun(): string {
  let d = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, w = 0.17, r = i % 2 ? 40 : 47;
    const p = (ang: number, rad: number) => `${(50 + Math.cos(ang) * rad).toFixed(1)} ${(50 + Math.sin(ang) * rad).toFixed(1)}`;
    d += `M${p(a - w, 25)} L${p(a, r)} L${p(a + w, 25)} Z `;
  }
  return `${d}M50 28 A22 22 0 1 0 50 72 A22 22 0 1 0 50 28 Z M57 36 A15 15 0 1 1 57 64 A18 18 0 0 0 57 36 Z`;
}

export const CRESTS: Record<TeamId, string> = {
  ironjaw: 'M12 22 Q50 38 88 22 L82 64 L69 38 L61 57 L53 40 L47 40 L39 57 L31 38 L18 64 Z M24 86 Q50 97 76 86 L73 60 L63 79 L55 66 L50 80 L45 66 L37 79 L27 60 Z',
  stonewall: 'M4 78 L34 26 L49 52 L61 33 L96 78 L80 78 L62 54 L50 72 L34 47 L20 78 Z M30 88 L50 78 L70 88 Z',
  silverwind: 'M12 80 C16 44 44 20 92 12 C86 26 78 32 66 36 C76 37 81 36 86 34 C78 49 67 53 56 53 C64 56 69 55 74 54 C64 69 51 71 40 69 C46 74 51 74 56 73 C43 87 25 88 12 80 Z',
  scrapheap: 'M50 6 C62 24 61 40 54 54 C61 38 74 28 90 33 C96 49 85 58 74 55 C76 63 70 69 62 69 L64 77 L36 77 L38 69 C30 69 24 63 26 55 C15 58 4 49 10 33 C26 28 39 38 46 54 C39 40 38 24 50 6 Z M33 82 H67 V92 H33 Z',
  redhorn: 'M5 14 C8 38 24 42 38 38 L62 38 C76 42 92 38 95 14 C102 44 84 56 69 55 L62 70 L57 93 L43 93 L38 70 L31 55 C16 56 -2 44 5 14 Z M39 52 L48 59 L41 63 Z M61 52 L52 59 L59 63 Z',
  graveyard: sun(),
};

/** Inline SVG shield badge for menus and the scoreboard. */
export function crestSvg(id: TeamId, size = 64): string {
  const c = TEAMS[id].colors;
  return `<svg class="crest" width="${size}" height="${size}" viewBox="0 0 120 132" aria-hidden="true">
    <path d="M60 4 L114 18 V70 C114 102 86 120 60 129 C34 120 6 102 6 70 V18 Z" fill="${c.primary}" stroke="#17100f" stroke-width="7" stroke-linejoin="round"/>
    <path d="M60 13 L106 25 V70 C106 97 82 112 60 120 C38 112 14 97 14 70 V25 Z" fill="none" stroke="${c.accent}" stroke-width="3.5"/>
    <g transform="translate(26 30) scale(.68)"><path d="${CRESTS[id]}" fill="${c.accent}" fill-rule="evenodd" stroke="#17100f" stroke-width="3" paint-order="stroke" stroke-linejoin="round"/></g>
  </svg>`;
}
