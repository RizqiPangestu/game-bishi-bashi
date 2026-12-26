import { CapsuleGeometry, ConeGeometry, LatheGeometry, SphereGeometry, Vector2, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HEROES, mix } from './art.ts';
import { slabGeometry, type Builder } from './kit.ts';

/** Every model, built from simple parts. Units are stage units, y points down, z towards the player. */

const DARK = '#17100f';

interface HeroBody { make: () => BufferGeometry; material: string; shoulder: number; front: (x: number, y: number) => number }

const oval = (rx: number, ry: number, rz: number) => (x: number, y: number) => rz * Math.sqrt(Math.max(0.05, 1 - (x / rx) ** 2 - (y / ry) ** 2));

function bend(g: BufferGeometry, move: (x: number, y: number, z: number) => [number, number, number]) {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...move(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
}

export const HERO_BODIES: HeroBody[] = [
  { material: 'crust:', shoulder: 38, front: () => 28, make: () => new RoundedBoxGeometry(78, 76, 56, 6, 11) },
  {
    material: 'gloss:#d3261c', shoulder: 31, front: (x, y) => oval(35, 60, 33)(x - 1, y + 14),
    make: () => bend(new LatheGeometry([[0.1, -48], [5, -42], [12, -30], [21, -13], [29, 5], [34, 22], [32, 34], [22, 41], [9, 41], [0.1, 38]].map(([r, h]) => new Vector2(r, h)), 40),
      (x, y, z) => [x + 2 - (y < 6 ? ((6 - y) / 54) ** 2 * 26 : 0), y, z * 0.96]),
  },
  { material: 'dough:', shoulder: 39, front: oval(41, 40, 41), make: () => new SphereGeometry(41, 40, 28).scale(1, 0.97, 1) },
  { material: 'leaf:', shoulder: 30, front: (x) => Math.sqrt(Math.max(1, 961 - x * x)), make: () => new CapsuleGeometry(31, 30, 10, 36).scale(1, 0.96, 1) },
  {
    material: 'ice:', shoulder: 31, front: () => 16,
    make: () => {
      const pts: number[] = [-29, 34];
      for (let a = 0; a <= 16; a++) pts.push(-Math.cos((a / 16) * Math.PI) * 29, -18 - Math.sin((a / 16) * Math.PI) * 28);
      pts.push(29, 34);
      const g = slabGeometry(pts, 22, 5);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 90 + 0.5, uv.getY(i) / 90 + 0.5);
      return g;
    },
  },
  {
    material: 'root:', shoulder: 34, front: (x, y) => oval(38, 50, 35)(x, y + 1),
    make: () => bend(new SphereGeometry(1, 40, 30), (x, y, z) => {
      const lump = 1 + Math.sin(x * 5 + y * 4) * 0.03 + Math.sin(z * 6 - y * 7) * 0.025;
      const slim = 1 - Math.max(0, y) ** 2 * 0.28;
      return [x * 38 * lump * slim, y * 49, z * 35 * lump * slim];
    }),
  },
];

type Face = 'idle' | 'happy' | 'ouch' | 'chew';

function hero(b: Builder, i: number, face: Face) {
  const { front } = HERO_BODIES[i];
  const color = HEROES[i].color;
  const leg = mix(color, '#2a1410', 0.55);
  for (const d of [-1, 1]) {
    b.rod(d * 14, 30, 0, d * 15, 49, 0, 4.2, leg);
    b.ball(d * 16, 52, 6, 10, 6, 15, '#5b3420').box(d * 16, 56, 6, 19, 3, 28, '#3a2418', undefined, 1.4);
  }
  // Small, still, dark eyes: a glint is all the life they need.
  for (const x of [-13, 14]) {
    const y = -9;
    const z = front(x, y);
    if (i === 1) continue;
    if (face === 'happy') b.arc(x, y + 2, z + 1, 5.6, 1.7, Math.PI + 0.25, Math.PI * 2 - 0.25, DARK);
    else if (face === 'ouch') {
      const s = x < 0 ? 1 : -1;
      b.rod(x - 5 * s, y - 5, z + 1, x + 4 * s, y, z + 1.5, 1.6, DARK).rod(x + 4 * s, y, z + 1.5, x - 5 * s, y + 5, z + 1, 1.6, DARK);
    } else b.ball(x, y, z, 4.6, 5.8, 3, DARK).ball(x - 1.6, y - 2.2, z + 2.4, 1.4, 1.4, 1, '#ffffff', undefined, 8);
  }
  const my = 11;
  const mz = front(0, my) + 0.6;
  if (face === 'idle') b.arc(0.5, my - 4, mz, 8, 1.5, 0.45, Math.PI - 0.45, DARK);
  else if (face === 'happy') b.ball(0.5, my, mz - 1, 11, 7.5, 3, '#4a0f16').ball(0.5, my + 4, mz + 0.6, 6.5, 3, 2, '#d9596a').box(0.5, my - 5, mz + 1, 15, 3, 2, '#fbf6ea', undefined, 1);
  else if (face === 'ouch') b.ball(0.5, my + 2, mz - 1, 6, 6.5, 3, '#4a0f16');
  else b.ball(0.5, my + 1, mz - 1, 13, 10, 3, '#4a0f16').ball(0.5, my + 6, mz + 0.6, 8, 4, 2, '#d9596a');

  if (i === 0) {
    for (const d of [-1, 1]) {
      b.ball(d * 8 + 0.5, 5, mz + 1.5, 9.5, 3.4, 2.6, '#3b2114', { rz: d * 0.2 }).ball(d * 17 + 0.5, 4.5, mz + 1, 4, 2, 2, '#3b2114', { rz: -d * 0.6 });
      b.ball(d * 14 + 0.5, -20, mz + 1, 8, 2.2, 2, '#3b2114', { rz: d * (face === 'ouch' ? 0.35 : -0.12) });
    }
  }
  if (i === 1) {
    const z = front(0, -10) + 2;
    for (const d of [-1, 1]) {
      b.box(1 + d * 13, -10, z - 1, 21, 14, 3, '#14141c', { ry: d * 0.32 }, 5);
      b.rod(1 + d * 23, -12, z - 5, 1 + d * 32, -11, 4, 1.4, '#14141c');
    }
    b.rod(-3, -12, z + 1, 5, -12, z + 1, 1.5, '#14141c');
    b.ball(2, -40, 0, 19, 7, 18, '#4c8a34').rod(2, -42, 0, -3, -56, 0, 4.2, '#5d9a3c').rod(-3, -56, 0, 4, -65, 0, 3.6, '#6fae48');
    for (let k = 0; k < 6; k++) b.ball(2 + Math.cos(k * 1.05) * 17, -36, Math.sin(k * 1.05) * 16, 6, 5, 6, '#4c8a34', undefined, 9);
  }
  if (i === 2) {
    for (let k = 0; k < 190; k++) {
      // Spread evenly over the ball, keeping the face clear.
      const h = 1 - (2 * (k + 0.5)) / 190;
      const r = Math.sqrt(1 - h * h);
      const [x, y, z] = [Math.cos(k * 2.39996) * r, h, Math.sin(k * 2.39996) * r];
      if (z > 0.55 && Math.abs(x) < 0.6 && y > -0.42 && y < 0.62) continue;
      b.add(new SphereGeometry(1, 6, 5), x * 41, y * 39.6, z * 41, k % 7 ? '#f1dfb4' : '#dcc188', [2, 3.4, 1.5], { rx: y * 1.4, ry: Math.atan2(x, z), rz: k * 1.7 });
    }
    b.ball(0.5, 30, front(0, 30) + 2, 4, 4, 3, '#7d1f2c');
    for (const d of [-1, 1]) b.add(new ConeGeometry(7, 14, 14), d * 9 + 0.5, 30, front(0, 30) + 2, '#a32a3a', [1, 1, 0.5], { rz: d * -1.57 });
  }
  if (i === 3) {
    b.cyl(0, -27, 0, 32.4, 8, '#c23a2c', undefined, 32.4, 36);
    b.ball(30, -27, 10, 6, 5, 5, '#c23a2c').box(38, -20, 10, 5, 17, 3, '#c23a2c', { rz: -0.4 }, 1.4).box(35, -17, 13, 5, 18, 3, '#a82f24', { rz: 0.1 }, 1.4);
    b.cyl(0, 25, 0, 31.8, 3, '#d8c08c', undefined, 31.8, 36);
    // Sticky rice peeping out of the top, and the leaf folded across the front.
    for (let k = 0; k < 60; k++) {
      const r = 21 * Math.sqrt((k + 0.5) / 60);
      const a = k * 2.39996;
      b.ball(Math.cos(a) * r, -44 - Math.sqrt(Math.max(0, 1 - (r / 25) ** 2)) * 7, Math.sin(a) * r, 5, 3.6, 3.8, k % 4 ? '#f6f0e0' : '#e6dcc2', { rz: k }, 8);
    }
    b.cyl(0, -40, 0, 25.5, 6, '#96a455', undefined, 24, 32);
    b.rod(-16, 36, 16, 20, 33, 20, 1.2, '#d9b67c');
  }
  if (i === 4) {
    b.box(0, 43, 0, 14, 34, 6, '#dcb27a', undefined, 3);
    for (const x of [-13, 13]) b.box(x, -17, 16.4, 4, 44, 2, '#ff9cc2', undefined, 1);
    b.ball(15, -42, 12, 4, 4, 4, '#f3e6b0').ball(8, -45, 11, 7, 5, 3, '#6d4bb0', { rz: 0.4 }).ball(22, -39, 11, 7, 5, 3, '#6d4bb0', { rz: 0.4 });
  }
  if (i === 5) {
    b.cyl(6, -48, 0, 24, 3, '#1f1c26', { rz: 0.14 }).cyl(8, -62, 0, 15.5, 27, '#1f1c26', { rz: 0.14 }, 17).cyl(6.6, -53, 0, 16.4, 6, '#a8283a', { rz: 0.14 });
  }
}

const grandpa = (b: Builder, awake: boolean) => {
  b.ball(0, 62, 0, 46, 48, 40, '#e6e0d2').cyl(0, 52, 0, 47, 5, '#5a4632').ball(0, 24, 0, 34, 20, 28, '#e6e0d2');
  for (const d of [-1, 1]) {
    b.rod(d * 34, 28, 6, d * 46, 62, 22, 10, '#ddd6c6').ball(d * 44, 68, 28, 9, 8, 10, '#c99470');
    b.rod(d * 20, 98, 10, d * 24, 104, 48, 13, '#4c5866').rod(d * 24, 106, 48, d * 24, 142, 50, 11, '#4c5866').ball(d * 24, 150, 60, 11, 8, 19, '#7a4632');
    b.ball(d * 31, -18, 0, 6, 9, 5, '#c99470').ball(d * 28, -26, -4, 9, 14, 14, '#e9e6e0');
  }
  b.ball(0, -18, 0, 31, 35, 30, '#d3a07c').ball(0, -8, 27, 7, 7, 8, '#cc8a6c');
  b.ball(0, 12, 20, 21, 17, 13, '#eeece6').ball(-10, 0, 27, 12, 5, 6, '#f5f3ee', { rz: 0.2 }).ball(10, 0, 27, 12, 5, 6, '#f5f3ee', { rz: -0.2 });
  for (const d of [-1, 1]) {
    b.ball(d * 12, awake ? -34 : -29, 25, 9, 3, 3, '#f0eee8', { rz: d * (awake ? 0.35 : -0.15) });
    if (awake) b.ball(d * 12, -21, 26, 5.5, 6, 3, '#f8f4ec').ball(d * 12 - 1.5, -21, 28.4, 2.6, 3, 1.4, '#2a1c14');
    else b.arc(d * 12, -23, 27.5, 5, 1.1, 0.3, Math.PI - 0.3, '#7a4f3a');
  }
};

const finger = (b: Builder, x: number, y: number, tilt: number, long: number) =>
  b.rod(x, y, 0, x + Math.sin(tilt) * long, y - Math.cos(tilt) * long, 0, 7, '#dfae88');
const fist = (b: Builder) => {
  b.box(0, 12, 0, 56, 44, 30, '#dfae88', undefined, 13).box(0, 42, 0, 38, 24, 26, '#dfae88', undefined, 9).box(0, 56, 0, 46, 14, 32, '#34557a', undefined, 5);
  return b;
};

const henWith = (stride: number) => (b: Builder) => {
  b.ball(0, 2, 0, 25, 19, 17, '#efe8da').ball(-17, -7, 0, 14, 12, 12, '#e6dcc8', { rz: 0.6 });
  for (const k of [-0.5, 0, 0.5]) b.ball(-31, -18 + Math.abs(k) * 6, k * 9, 14, 5, 3.4, k ? '#c9b490' : '#5e4a3a', { rz: 0.75 });
  b.ball(15, -11, 0, 10, 15, 10, '#efe8da', { rz: 0.35 }).ball(20, -23, 0, 9, 9, 8, '#f4eee2');
  for (const [x, y, r] of [[15, -33, 4], [20, -35, 5], [25, -32, 4]]) b.ball(x, y, 0, r, r + 1, 2.4, '#c42a22', undefined, 10);
  b.add(new ConeGeometry(3.8, 11, 10), 32, -22, 0, '#d99a35', [1, 1, 1], { rz: 1.57 }).ball(27, -13, 0, 3, 5, 2, '#c42a22', undefined, 10);
  for (const d of [-1, 1]) {
    b.ball(23, -25, d * 7.2, 1.7, 1.9, 1.2, DARK, undefined, 8).ball(-3, 2, d * 15, 17, 10, 4, '#d9cbb0', { rz: 0.15 });
    const f = d * stride;
    b.rod(2, 18, d * 6, 2 + f, 33, d * 6, 1.5, '#d08a2e').rod(2 + f, 33, d * 6, 9 + f, 34, d * 6, 1.4, '#d08a2e').rod(2 + f, 33, d * 6, 7 + f, 34, d * 11, 1.2, '#d08a2e');
  }
};

export const MODELS: Record<string, (b: Builder) => void> = {
  hen0: henWith(9),
  hen1: henWith(-9),
  grandpa: (b) => grandpa(b, false),
  'grandpa-awake': (b) => grandpa(b, true),
  rock: (b) => {
    fist(b);
    for (const x of [-20, -7, 7, 20]) b.ball(x, -4, 13, 7.4, 10, 8, '#d9a680');
    b.ball(8, 14, 18, 17, 7, 7, '#e4b591', { rz: -0.2 });
  },
  paper: (b) => {
    fist(b);
    for (const [x, t, l] of [[-21, -0.16, 34], [-7, -0.05, 42], [7, 0.05, 40], [21, 0.16, 32]]) finger(b, x, -6, t, l);
    b.rod(24, 20, 0, 44, 2, 4, 7.4, '#dfae88');
  },
  scissors: (b) => {
    fist(b);
    finger(b, -10, -6, -0.28, 44);
    finger(b, 6, -6, 0.28, 44);
    for (const x of [14, 24]) b.ball(x - 2, 0, 13, 7, 10, 8, '#d9a680');
    b.ball(10, 14, 18, 16, 7, 7, '#e4b591', { rz: -0.2 });
  },
  pepper: (b) => {
    b.slab([0, -28, 27, 20, -27, 20], 15, '#cf2b20', 0, 6);
    for (const y of [2, 13]) b.box(0, y, 13.4, 30 + y, 3, 1.4, '#5a1410', { rz: -0.1 }, 0.6);
  },
  corn: (b) => {
    b.cyl(0, 0, 0, 21, 22, '#f0dc9a', { rx: Math.PI / 2 }).cyl(0, 0, 0, 8, 24, '#e2cb8a', { rx: Math.PI / 2 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (const z of [-7, 1, 9]) b.ball(Math.cos(a) * 22, Math.sin(a) * 22, z, 4.6, 4.6, 4.6, i % 5 ? '#f3b21c' : '#e09a12', undefined, 9);
    }
  },
  fishcake: (b) => {
    b.box(0, 0, 0, 44, 44, 24, '#2f86c9', undefined, 7);
    for (const y of [-9, 8]) b.box(0, y, 12.2, 36, 3, 1.4, '#123d63', { rz: -0.12 }, 0.6);
  },
  cracker: (b) => {
    for (let i = 0; i < 90; i++) {
      const r = 41 * Math.sqrt((i + 0.5) / 90);
      const a = i * 2.39996;
      const n = 6 + ((i * 7) % 5);
      b.ball(Math.cos(a) * r, Math.sin(a) * r, Math.sin(i * 1.9) * 3, n, n * 0.9, 5, ['#f4e3bd', '#ead2a0', '#f9eed3'][i % 3], undefined, 9);
    }
  },
  parcel: (b) => {
    b.box(0, 0, 0, 58, 44, 50, '#b98a56', undefined, 2).box(0, 0, 0, 12, 44.8, 50.8, '#d8c39a', undefined, 1).box(-15, 6, 25.4, 17, 12, 1, '#f3efe6', undefined, 0);
  },
  tree: (b) => {
    b.cyl(0, -40, 0, 9, 80, '#5b3f2b', undefined, 6, 10);
    for (const [x, y, z, r, c] of [[0, -112, 0, 46, '#3f7a35'], [26, -92, 10, 33, '#4c8b3d'], [-28, -94, 6, 34, '#376c30'], [4, -142, 4, 32, '#5a9a45']] as const) b.ball(x, y, z, r, r * 0.88, r, c, undefined, 12);
  },
  scooter: (b) => {
    // Seen from behind.
    b.cyl(0, 41, 0, 19, 13, '#17171b', { rz: Math.PI / 2 }).cyl(0, 41, 0, 9, 14, '#b9bcc4', { rz: Math.PI / 2 });
    b.ball(0, 14, 4, 24, 25, 34, '#c3271f').ball(0, 26, 16, 17, 12, 18, '#a81f18');
    b.box(0, 14, 38, 26, 9, 4, '#ff5a3c', undefined, 2).box(0, 31, 34, 22, 12, 2, '#f0ede4', undefined, 1);
    b.box(0, -9, 6, 32, 10, 52, '#2a2023', undefined, 5).rod(24, 36, 16, 25, 40, 44, 5, '#c9ccd2');
    b.box(0, 0, -44, 40, 44, 8, '#c3271f', undefined, 6).rod(-36, -26, -42, 36, -26, -42, 3.4, '#2a2a30');
    for (const d of [-1, 1]) b.rod(d * 26, -26, -42, d * 34, -46, -44, 1.6, '#9aa0aa').ball(d * 35, -50, -43, 9, 6, 2, '#c9d3dd');
  },
  crate: (b) => {
    b.box(0, 0, -34, 106, 58, 5, '#a87343', undefined, 1);
    for (const y of [-21, 0, 21]) b.box(0, y, 32, 108, 18, 5, y ? '#b98350' : '#a87343', undefined, 1);
    for (const d of [-1, 1]) {
      b.box(d * 51, 0, 0, 5, 58, 66, '#9a6839', undefined, 1).box(d * 44, 0, 35, 9, 60, 4, '#8f5f33', undefined, 1);
      for (const y of [-21, 0, 21]) b.ball(d * 44, y, 37.4, 1.7, 1.7, 1, '#3d3a3a', undefined, 8);
    }
  },
  rat: (b) => {
    b.ball(0, 26, 0, 34, 42, 26, '#77727a').ball(0, 32, 14, 23, 32, 15, '#a59da0');
    for (const d of [-1, 1]) {
      b.ball(d * 25, -30, -4, 15, 17, 5, '#77727a').ball(d * 25, -30, 0, 10, 12, 3, '#c98f8f');
      b.rod(d * 28, 24, 12, d * 20, 34, 30, 5, '#6b666e').ball(d * 19, 35, 32, 5, 5, 5, '#c98f8f', undefined, 9);
      b.ball(d * 11, -10, 25, 3.4, 3.8, 2, DARK, undefined, 10);
      for (const k of [-3, 2, 7]) b.rod(d * 10, 6 + k * 0.4, 34, d * 36, 3 + k, 30, 0.5, '#d9d4d4');
    }
    b.ball(0, -6, 4, 28, 26, 25, '#77727a').ball(0, 4, 24, 15, 11, 15, '#8a848c').ball(0, 0, 39, 4.4, 3.6, 3.6, '#b5555f', undefined, 10);
    // A robber's mask.
    b.box(0, -11, 21, 48, 14, 7, '#1b1a20', undefined, 5);
    for (const d of [-1, 1]) b.ball(d * 11, -11, 25, 5, 4, 1.6, '#f3efe6').ball(d * 11, -11, 26.4, 2.4, 2.8, 1.2, DARK, undefined, 9);
    b.box(-3, 14, 34, 5, 8, 2, '#f5efda', undefined, 0.8).box(3, 14, 34, 5, 8, 2, '#f5efda', undefined, 0.8);
  },
  cat: (b) => {
    b.ball(0, 28, 0, 33, 42, 26, '#efe7da').ball(18, 24, 8, 18, 25, 17, '#cf8a45');
    b.ball(0, -8, 4, 31, 27, 25, '#f3ece0').ball(15, -18, 8, 17, 15, 17, '#cf8a45');
    for (const d of [-1, 1]) {
      const c = d < 0 ? '#efe7da' : '#cf8a45';
      b.add(new ConeGeometry(12, 26, 4), d * 20, -36, 2, c, [1, 1, 0.5], { ry: Math.PI / 4, rz: d * 0.24 }).add(new ConeGeometry(7, 17, 4), d * 20, -33, 6, '#dba39a', [1, 1, 0.4], { ry: Math.PI / 4, rz: d * 0.24 });
      b.ball(d * 11, -10, 27, 4.6, 5, 2.4, '#7a9a3c').ball(d * 11, -10, 29, 1.6, 4.2, 1.2, DARK, undefined, 9).ball(d * 6, 5, 27, 8, 6, 6, '#fbf6ec');
      for (const k of [-3, 2]) b.rod(d * 12, 5 + k * 0.4, 32, d * 42, 2 + k * 1.6, 27, 0.5, '#ffffff');
    }
    b.ball(0, 0, 32, 3.4, 2.4, 2.4, '#c9727a', undefined, 9).cyl(0, 19, 4, 25, 5, '#2f6f8f').ball(0, 24, 29, 5, 5, 5, '#d8b045');
  },
  goat: (b) => {
    b.ball(0, 0, 0, 27, 34, 28, '#ece5d8').ball(0, 26, 12, 17, 20, 18, '#e2d6c4').ball(0, 38, 22, 12, 7, 8, '#cfa596').ball(0, 58, 12, 5, 15, 4, '#d5cab6');
    for (const d of [-1, 1]) {
      b.rod(d * 12, -28, -4, d * 19, -54, -12, 5.5, '#8d7a62').rod(d * 19, -54, -12, d * 17, -72, -26, 4, '#75644f');
      b.ball(d * 36, -8, -4, 17, 7, 4, '#dccbb8', { rz: d * 0.35 }).ball(d * 18, -4, 21, 5, 5.4, 3, '#c9a13c').box(d * 18.4, -4, 24, 7, 2.2, 1.4, DARK, undefined, 0.6);
      b.ball(d * 4, 36, 29, 1.7, 1.2, 1, '#5a3a34', undefined, 8);
    }
  },
  pigeon0: (b) => pigeon(b, -1),
  pigeon1: (b) => pigeon(b, 1),
  bee: (b) => {
    b.ball(0, 0, 0, 27, 19, 18, '#e2a51e');
    for (const x of [-9, 5]) b.cyl(x, 0, 0, 18.6 - Math.abs(x + 2) * 0.35, 6, '#231a16', { rz: Math.PI / 2 });
    b.ball(25, -2, 0, 12, 12, 12, '#231a16').ball(31, -5, 8, 3, 4, 3, '#4a3a34', undefined, 9);
    for (const d of [-1, 1]) b.ball(-4, -20, d * 11, 10, 17, 1.6, '#dfe9ee', { rx: d * 0.4, rz: -0.35 }).rod(28, -11, d * 4, 37, -21, d * 6, 1, '#231a16');
    b.add(new ConeGeometry(3, 10, 8), -30, 0, 0, '#231a16', [1, 1, 1], { rz: -1.57 });
  },
  mallet: (b) => {
    b.rod(0, 0, 0, 0, 74, 0, 4.4, '#b98350').cyl(0, 0, 0, 19, 50, '#a87343', { rz: Math.PI / 2 }).cyl(-19, 0, 0, 20, 5, '#5a5f69', { rz: Math.PI / 2 }).cyl(19, 0, 0, 20, 5, '#5a5f69', { rz: Math.PI / 2 });
  },
  tap: (b) => {
    b.cyl(0, 10, 0, 12, 34, '#c6a24e').cyl(0, 27, 0, 14, 5, '#b18e3e').ball(0, -8, 0, 13, 9, 13, '#d3b05c').rod(-17, -20, 0, 17, -20, 0, 3.4, '#d3b05c').ball(0, -18, 0, 5, 7, 5, '#c6a24e');
  },
  kite: (b) => {
    const [t, r, d, l] = [[0, -54], [40, -4], [0, 50], [-40, -4]];
    for (const [p, q, c] of [[t, r, '#d9a32a'], [r, d, '#c23a2c'], [d, l, '#2b78b8'], [l, t, '#c23a2c']] as const) b.slab([0, -4, ...p, ...q], 1.2, c, 0, 0.6);
    b.rod(0, -54, 2, 0, 50, 2, 1.7, '#7a5230').rod(-40, -4, 2, 40, -4, 2, 1.7, '#7a5230');
  },
  bow: (b) => {
    b.ball(0, 0, 0, 3, 3, 3, '#f0ead8', undefined, 9).ball(-7, 0, 0, 7, 4.4, 1.6, '#d9a32a', { rz: 0.4 }, 10).ball(7, 0, 0, 7, 4.4, 1.6, '#d9a32a', { rz: -0.4 }, 10);
  },
  sack: (b) => {
    b.lathe(0, 0, 0, [0.1, -44, 30, -44, 36, -36, 37, -10, 34, 12, 38, 24, 41, 26, 36, 27, 31, 18], '#b89a68');
    b.cyl(0, -13, 0, 35.6, 3, '#8a7048', undefined, 35, 26).box(0, 12, 35, 30, 22, 2, '#a5854f', { rx: 0.05 }, 1);
  },
  armchair: (b) => {
    const [c, d] = ['#7d2b2a', '#652020'];
    b.box(0, -20, -34, 138, 190, 34, c, undefined, 15).box(0, 68, 4, 112, 42, 76, d, undefined, 11);
    for (const s of [-1, 1]) b.box(s * 64, 46, 6, 28, 86, 86, c, undefined, 13).cyl(s * 58, 98, 34, 5, 16, '#3a261a').ball(s * 34, -60, -18, 3, 3, 2, d, undefined, 9);
    for (const y of [-60, -20]) b.ball(0, y, -18, 3, 3, 2, d, undefined, 9);
  },
  pump: (b) => {
    b.box(0, 24, 0, 58, 10, 44, '#4a4e58', undefined, 4).cyl(0, 2, 0, 17, 40, '#c6322a').cyl(0, -20, 0, 18.6, 6, '#b9bcc4').cyl(0, 20, 0, 18.6, 6, '#b9bcc4').cyl(0, -30, 0, 6, 16, '#b9bcc4').ball(8, 2, 16, 5, 5, 3, '#f0ede4');
  },
  bump: (b) => {
    b.ball(0, 0, 0, 27, 27, 14, '#d8392f').ball(0, 0, 9, 13, 13, 8, '#ef6a58');
  },
  scratcher: (b) => {
    b.rod(0, 0, 0, 34, 92, 26, 4.2, '#c69a5e').box(-2, -6, 0, 32, 12, 8, '#c69a5e', undefined, 4);
    for (const x of [-14, -5, 4, 13]) b.rod(x, -8, 0, x - 1, -17, -8, 2.6, '#b5884c');
  },
  hook: (b) => {
    b.box(0, -12, 0, 20, 14, 14, '#d9a32a', undefined, 3).arc(0, 2, 0, 7, 2.4, -1.2, Math.PI + 0.5, '#8d929c');
  },
  plate: (b) => {
    b.lathe(0, 0, 0, [0.1, 0, 22, 0, 31, 5, 32, 7, 22, 3, 0.1, 2], '#ece8df');
    for (let i = 0; i < 7; i++) b.ball(Math.cos(i * 0.9) * (i ? 12 : 0), -8 - (i ? 0 : 9), Math.sin(i * 0.9) * (i ? 12 : 0), 8, 7, 8, i % 2 ? '#c98236' : '#b8702a', undefined, 11);
  },
};

function pigeon(b: Builder, flap: number) {
  b.ball(0, 0, 0, 34, 17, 16, '#7d8596', { rz: 0.1 }).ball(29, -13, 0, 12, 13, 11, '#5c6478').ball(23, -5, 0, 14, 12, 12, '#4f7a72', { rz: 0.6 });
  b.add(new ConeGeometry(3.4, 11, 10), 44, -11, 0, '#4a4348', [1, 1, 1], { rz: 1.57 }).box(-40, 3, 0, 32, 4, 20, '#5c6478', { rz: 0.05 }, 2);
  for (const d of [-1, 1]) b.ball(32, -16, d * 9.6, 2.2, 2.4, 1.4, '#c95a2a', undefined, 8).ball(-3, -4 + flap * 17, d * 34, 17, 3, 32, '#9aa2b2', { rx: d * flap * 0.5 });
}

for (const i of HEROES.keys()) {
  for (const f of ['idle', 'happy', 'ouch', 'chew'] as const) MODELS[`hero${i}-${f}`] = (b) => hero(b, i, f);
  MODELS[`arm${i}`] = (b) => {
    const c = mix(HEROES[i].color, '#2a1410', 0.45);
    b.rod(-3, 0, 0, 20, 0, 0, 4, c).ball(24, 0, 0, 7.4, 6.6, 6.6, c, undefined, 12).ball(23, -5, 4, 3, 3.4, 3, c, undefined, 9);
  };
}
