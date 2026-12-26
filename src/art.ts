/** Colours, words, and what is still flat. Everything solid is a model on the 3D stage (kit.ts, models.ts). */
import type { Kit } from './kit.ts';

export type G = CanvasRenderingContext2D;
/** What is visible, in stage units. The stage itself is 400 x 460; wide or tall screens show more around it. */
export interface View { l: number; t: number; r: number; b: number }
/** 'away' is turned around, showing its back. */
export type Mood = 'idle' | 'happy' | 'ouch' | 'chew' | 'away';

export const INK = '#2a1230';
export const BTN = ['#ff4b3e', '#ffc21a', '#1aa0ff'];
export const LANES = [80, 200, 320];
export const HEROES = [
  { name: 'Tahu', color: '#ffb84d' },
  { name: 'Cabe', color: '#ff4a35' },
  { name: 'Onde', color: '#d98a3d' },
  { name: 'Lemper', color: '#4fbf5b' },
  { name: 'Esmo', color: '#ff86b8' },
  { name: 'Telo', color: '#9a62d8' },
];

const mixed = new Map<string, string>();
/** Blends two #rrggbb (or #rgb) colours; k = 0 is all `a`. */
export function mix(a: string, b: string, k: number): string {
  const key = a + b + k;
  let out = mixed.get(key);
  if (!out) {
    const parts = [a, b].map((c) => {
      const h = c.length === 4 ? c.replace(/[^#]/g, '$&$&') : c;
      return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    });
    out = `#${[0, 1, 2].map((i) => Math.round(parts[0][i] + (parts[1][i] - parts[0][i]) * k).toString(16).padStart(2, '0')).join('')}`;
    mixed.set(key, out);
  }
  return out;
}

export function line(g: G, pts: number[], color: string, lw: number) {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = lw;
  g.strokeStyle = color;
  g.stroke();
}

export function txt(g: G, s: string, x: number, y: number, size: number, fill = '#fff', outline = true) {
  g.font = `${size}px "Dela Gothic One", "Arial Black", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (outline) {
    g.lineJoin = 'round';
    g.lineWidth = Math.max(4, size / 4);
    g.strokeStyle = INK;
    g.strokeText(s, x, y + size * 0.07);
    g.strokeText(s, x, y);
  }
  if (outline && size > 19) {
    const light = g.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    light.addColorStop(0.3, fill);
    light.addColorStop(1, mix(fill, '#ff7a1a', fill === '#fff' ? 0.3 : 0.45));
    g.fillStyle = light;
  } else g.fillStyle = fill;
  g.fillText(s, x, y);
}

export function star(g: G, x: number, y: number, r: number, fill: string, lw = 3, points = 5, inner = 0.45, turn = 0) {
  const pts: number[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2 + turn;
    const d = i % 2 ? r * inner : r;
    pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (!lw) return;
  g.lineWidth = lw;
  g.lineJoin = 'round';
  g.strokeStyle = INK;
  g.stroke();
}

/** Darkened corners, like a lamp hangs over the table. */
export function vignette(g: G, v: View) {
  const w = v.r - v.l;
  const h = v.b - v.t;
  const dark = g.createRadialGradient(200, 230, Math.min(w, h) * 0.42, 200, 230, Math.hypot(w, h) * 0.56);
  dark.addColorStop(0, 'rgba(30,5,45,0)');
  dark.addColorStop(1, 'rgba(30,5,45,.32)');
  g.fillStyle = dark;
  g.fillRect(v.l - 12, v.t, w + 24, h);
}

/**
 * An uninvited guest: 0 a nosy goat, 1 a pigeon, 2 a hen on a tightrope. n runs from 0 to 1.
 * They stay in the strip above the game, where they are in nobody's way.
 */
export function cameo(k: Kit, v: View, kind: number, n: number) {
  const across = v.l - 40 + n * (v.r - v.l + 80);
  if (kind === 0) k.model('goat', Math.min(350, v.r - 50), v.t - 44 + Math.min(1, Math.sin(n * Math.PI) * 1.7) * 50, 0.56, 60, { rz: Math.PI, ry: 0.35 });
  else if (kind === 1) k.model(`pigeon${Math.floor(n * 22) % 2}`, across, v.t + 26 + Math.sin(n * 20) * 4, 0.6, 60, { ry: 0.3 });
  else {
    k.rod(v.l - 10, v.t + 47, v.r + 10, v.t + 47, 1.6, 'cloth:#c9a878', 60);
    k.model(`hen${Math.floor(n * 26) % 2}`, across, v.t + 26, 0.62, 60, { rz: Math.sin(n * 30) * 0.1, ry: 0.25 });
  }
}
