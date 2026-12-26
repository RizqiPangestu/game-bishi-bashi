import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  Euler, ExtrudeGeometry, Fog, Group, LatheGeometry, Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, Scene, ShadowMaterial, Shape, SphereGeometry,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, NeutralToneMapping,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BTN, mix, type G, type Mood, type View } from './art.ts';
import { HERO_BODIES, MODELS } from './models.ts';

/**
 * The 3D stage. Games say what is where every frame, in the same 400 x 460 units they think in (y points down);
 * z comes towards the player, and things at z = 0 land exactly on their stage position. Meshes are reused from one
 * frame to the next, and the market behind is rendered once per game, so a phone only draws what moves.
 */
export interface Turn { rx?: number; ry?: number; rz?: number }
export interface World {
  sky: string;
  ground: string;
  /** Stage height of the floor, for things at z = 0. */
  floor: number;
  /** Stage height of the player's eyes. Higher up shows more floor. */
  eye?: number;
  look?: 'paving' | 'grass' | 'road' | 'room';
  flags?: boolean;
}

const FAR_EYE = 1000;
const X0 = 200;
const Y0 = 230;

/* ---------------------------------------------------------------- textures, drawn once */

function texture(size: number, repeat: number, draw: (g: G, s: number) => void, color = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (color) t.colorSpace = SRGBColorSpace;
  return t;
}

let dice = 7;
/** Repeatable noise, so textures look the same every time. */
const rnd = () => (dice = (dice * 16807) % 2147483647) / 2147483647;

function blots(g: G, s: number, n: number, colors: string[], from: number, to: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const r = from + rnd() * (to - from);
    g.beginPath();
    g.ellipse(rnd() * s, rnd() * s, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 7);
    g.fill();
  }
}

const TEXTURES: Record<string, () => CanvasTexture> = {
  wood: () => texture(256, 1, (g, s) => {
    g.fillStyle = '#e8e0d8';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      g.strokeStyle = `rgba(70,40,20,${0.08 + rnd() * 0.24})`;
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath();
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / 40 + y / 25) * 4);
      g.stroke();
    }
    g.fillStyle = 'rgba(40,20,10,.55)';
    for (const y of [0, 64, 128, 192]) g.fillRect(0, y, s, 2.5);
  }),
  crust: () => texture(256, 1, (g, s) => {
    g.fillStyle = '#e6a54e';
    g.fillRect(0, 0, s, s);
    blots(g, s, 420, ['rgba(190,105,30,.28)', 'rgba(250,205,120,.3)', 'rgba(150,75,20,.2)', 'rgba(255,228,160,.25)'], 2, 17);
    blots(g, s, 500, ['rgba(110,50,15,.4)', 'rgba(255,236,190,.5)'], 0.6, 2);
  }),
  dough: () => texture(256, 1, (g, s) => {
    g.fillStyle = '#c98236';
    g.fillRect(0, 0, s, s);
    blots(g, s, 260, ['rgba(150,80,25,.25)', 'rgba(235,170,90,.3)'], 3, 18);
  }),
  leaf: () => texture(256, 1, (g, s) => {
    g.fillStyle = '#7f8f42';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 7) {
      g.fillStyle = x % 14 ? 'rgba(30,75,30,.13)' : 'rgba(190,225,140,.14)';
      g.fillRect(x, 0, 2 + rnd() * 2, s);
    }
    blots(g, s, 60, ['rgba(110,90,30,.28)', 'rgba(20,60,20,.3)'], 2, 12);
  }),
  root: () => texture(256, 1, (g, s) => {
    g.fillStyle = '#8a4a86';
    g.fillRect(0, 0, s, s);
    blots(g, s, 300, ['rgba(70,30,75,.3)', 'rgba(190,120,170,.25)', 'rgba(120,80,60,.2)'], 2, 15);
    for (let i = 0; i < 46; i++) {
      g.fillStyle = 'rgba(55,22,50,.6)';
      g.fillRect(rnd() * s, rnd() * s, 12 + rnd() * 30, 1.6);
    }
  }),
  ice: () => texture(256, 1, (g, s) => {
    const light = g.createLinearGradient(0, 0, 0, s);
    light.addColorStop(0, '#ff6fa8');
    light.addColorStop(1, '#ffb3cf');
    g.fillStyle = light;
    g.fillRect(0, 0, s, s);
    blots(g, s, 300, ['rgba(255,255,255,.35)', 'rgba(230,50,120,.2)'], 0.6, 4);
  }),
  paving: () => texture(512, 26, (g, s) => {
    g.fillStyle = '#cfc8c2';
    g.fillRect(0, 0, s, s);
    const n = 4;
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) {
      const w = s / n;
      const v = 205 + Math.floor(rnd() * 45);
      g.fillStyle = `rgb(${v},${v - 5},${v - 9})`;
      g.beginPath();
      g.roundRect(x * w + (y % 2) * w * 0.5 + 4, y * w + 4, w - 8, w - 8, 7);
      g.fill();
    }
    blots(g, s, 1400, ['rgba(60,45,40,.16)', 'rgba(255,255,255,.18)'], 0.6, 2.6);
  }),
  grass: () => texture(512, 26, (g, s) => {
    g.fillStyle = '#c3cbb8';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      g.strokeStyle = ['rgba(40,80,20,.4)', 'rgba(235,250,190,.35)', 'rgba(90,120,50,.4)'][i % 3];
      g.lineWidth = 1.4;
      const x = rnd() * s;
      const y = rnd() * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 7, y - 5 - rnd() * 8);
      g.stroke();
    }
  }),
  tar: () => texture(256, 10, (g, s) => {
    g.fillStyle = '#9a98a0';
    g.fillRect(0, 0, s, s);
    blots(g, s, 2600, ['rgba(20,20,26,.35)', 'rgba(235,235,240,.28)'], 0.5, 1.7);
  }),
};

const loaded = new Map<string, CanvasTexture>();
const tex = (name: string) => {
  let t = loaded.get(name);
  if (!t) loaded.set(name, (t = TEXTURES[name]()));
  return t;
};

/* ---------------------------------------------------------------- materials */

const materials = new Map<string, Material>();
/** 'gloss:#ff4b3e' is a surface and a colour. A colour alone is satin plastic. */
export function material(spec: string): Material {
  let m = materials.get(spec);
  if (m) return m;
  const [kind, c] = spec.includes(':') ? spec.split(':') : ['satin', spec];
  const color = new Color(c || '#ffffff');
  switch (kind) {
    case 'gloss': m = new MeshStandardMaterial({ color, roughness: 0.16 }); break;
    case 'metal': m = new MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.95 }); break;
    case 'cloth': m = new MeshStandardMaterial({ color, roughness: 0.95 }); break;
    case 'wood': m = new MeshStandardMaterial({ color, roughness: 0.75, map: tex('wood') }); break;
    case 'glow': m = new MeshBasicMaterial({ color, toneMapped: false }); break;
    // Button colours have to read at a glance, in any light.
    case 'token': m = new MeshStandardMaterial({ color, roughness: 0.42, emissive: color, emissiveIntensity: 0.14, envMapIntensity: 0.6 }); break;
    case 'glass': m = new MeshStandardMaterial({ color, roughness: 0.05, transparent: true, opacity: 0.24, depthWrite: false }); break;
    case 'model': m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }); break;
    case 'shiny': m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.2 }); break;
    case 'crust': case 'dough': case 'leaf': case 'root':
      m = new MeshStandardMaterial({ map: tex(kind), bumpMap: tex(kind), bumpScale: kind === 'leaf' ? 0.7 : 2.2, roughness: kind === 'leaf' ? 0.55 : 0.72 });
      break;
    case 'ice': m = new MeshStandardMaterial({ map: tex('ice'), roughness: 0.2, emissive: new Color('#ff4f8e'), emissiveIntensity: 0.12 }); break;
    default: m = new MeshStandardMaterial({ color, roughness: 0.45 });
  }
  materials.set(spec, m);
  return m;
}

/* ---------------------------------------------------------------- modelling: many parts, one mesh */

export class Builder {
  private readonly parts: BufferGeometry[] = [];

  /** Adds a part. Like the stage, y points down here and z towards the player. */
  add(geometry: BufferGeometry, x: number, y: number, z: number, color: string, size: [number, number, number] = [1, 1, 1], turn: Turn = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const q = new Quaternion().setFromEuler(new Euler(turn.rx ?? 0, turn.ry ?? 0, -(turn.rz ?? 0)));
    g.applyMatrix4(new Matrix4().compose(new Vector3(x, -y, z), q, new Vector3(...size)));
    const c = new Color(color);
    const n = g.getAttribute('position').count;
    const paint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) paint.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new BufferAttribute(paint, 3));
    this.parts.push(g);
    return this;
  }

  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string, turn?: Turn, detail = 18) {
    return this.add(new SphereGeometry(1, detail, Math.ceil(detail * 0.7)), x, y, z, color, [rx, ry, rz], turn);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn?: Turn, round = 3) {
    const r = Math.min(round, w / 2.1, h / 2.1, d / 2.1);
    return this.add(r > 0.4 ? new RoundedBoxGeometry(w, h, d, 2, r) : new BoxGeometry(w, h, d), x, y, z, color, undefined, turn);
  }

  /** Upright, unless turned. `top` is the radius at the top. */
  cyl(x: number, y: number, z: number, r: number, h: number, color: string, turn?: Turn, top = r, sides = 20) {
    return this.add(new CylinderGeometry(top, r, h, sides), x, y, z, color, undefined, turn);
  }

  rod(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, r: number, color: string) {
    const from = new Vector3(x1, -y1, z1);
    const to = new Vector3(x2, -y2, z2);
    const g = new CylinderGeometry(r, r, from.distanceTo(to), 9);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize()));
    const mid = from.add(to).multiplyScalar(0.5);
    return this.add(g, mid.x, -mid.y, mid.z, color).ball(x1, y1, z1, r, r, r, color, undefined, 9).ball(x2, y2, z2, r, r, r, color, undefined, 9);
  }

  /** Part of a ring facing the player. Angles run clockwise from the right, as on a canvas. */
  arc(x: number, y: number, z: number, r: number, tube: number, from: number, to: number, color: string) {
    return this.add(new TorusGeometry(r, tube, 8, 20, to - from), x, y, z, color, undefined, { rz: to });
  }

  /** A shape turned on a lathe: pairs of radius and height, from the bottom up. */
  lathe(x: number, y: number, z: number, profile: number[], color: string, turn?: Turn, sides = 26) {
    const pts: Vector2[] = [];
    for (let i = 0; i < profile.length; i += 2) pts.push(new Vector2(profile[i], profile[i + 1]));
    return this.add(new LatheGeometry(pts, sides), x, y, z, color, undefined, turn);
  }

  /** A flat outline with thickness and soft edges. */
  slab(pts: number[], depth: number, color: string, z = 0, bevel = 2) {
    return this.add(slabGeometry(pts, depth, bevel), 0, 0, z, color);
  }

  done() {
    return mergeGeometries(this.parts)!;
  }
}

export function slabGeometry(pts: number[], depth: number, bevel: number) {
  const s = new Shape();
  for (let i = 0; i < pts.length; i += 2) {
    if (i) s.lineTo(pts[i], -pts[i + 1]);
    else s.moveTo(pts[i], -pts[i + 1]);
  }
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** What is behind the games: all of it in two meshes, one lit and one glowing. */
function market(sky: string, room: boolean) {
  const b = new Builder();
  const glow = new Builder();
  const cloth = ['#b8392f', '#d99a2b', '#2f6f8f', '#3f7d57', '#a84a6c', '#6a4f8c'];
  const wear = ['#4a5568', '#7a4b3a', '#8a7a5c', '#3f5f5a', '#6b4660', '#a08060', '#39435e'];
  const flesh = ['#8d5a3c', '#a87350', '#c08a62', '#6f452e'];
  dice = 99;
  if (room) {
    b.box(0, -260, -330, 2600, 560, 20, mix(sky, '#201530', 0.25), undefined, 0);
    for (let x = -1200; x <= 1200; x += 100) b.box(x, -260, -317, 3, 560, 4, mix(sky, '#ffffff', 0.12), undefined, 0);
    b.box(0, -14, -316, 2600, 28, 10, '#5a3a28');
    for (const x of [-250, 330]) {
      b.box(x, -270, -314, 150, 190, 10, '#6b4630').box(x, -270, -311, 132, 172, 10, '#1d2a52');
      b.box(x, -270, -304, 6, 172, 8, '#6b4630').box(x, -270, -304, 132, 6, 8, '#6b4630');
      glow.ball(x + 32, -310, -304, 15, 15, 2, '#fff2c4');
    }
    return [b.done(), glow.done()];
  }
  for (let i = -8; i <= 8; i++) {
    const h = 260 + rnd() * 170;
    const x = i * 230 + rnd() * 60;
    const wall = mix(['#8a7466', '#75685f', '#9a8570'][Math.abs(i) % 3], sky, 0.35);
    b.box(x, -h / 2, -980, 190, h, 150, wall, undefined, 0);
    b.add(new ConeGeometry(160, 95, 4), x, -h - 46, -980, mix('#7c3f30', sky, 0.3), [1, 1, 0.8], { ry: Math.PI / 4 });
    for (let k = 0; k < 6; k++) if (rnd() > 0.35) glow.box(x - 55 + (k % 3) * 55, -h + 55 + Math.floor(k / 3) * 85, -902, 26, 40, 4, '#ffcf7a', undefined, 0);
    b.cyl(x + 118, -70, -760, 8, 140, '#4d3626').ball(x + 118, -185, -760, 62, 74, 58, mix('#2f5a38', sky, 0.2), undefined, 10).ball(x + 150, -150, -745, 42, 44, 42, mix('#3a6b42', sky, 0.2), undefined, 10);
  }
  for (let i = -8; i <= 8; i++) {
    const x = i * 186 + 60;
    const z = -400 - (Math.abs(i) % 2) * 40;
    const c = cloth[Math.abs(i * 5 + 2) % 6];
    b.box(x, -44, z + 40, 150, 88, 46, '#7a5238', undefined, 2).box(x, -91, z + 46, 162, 7, 62, '#a57a52', undefined, 1);
    b.box(x, -110, z - 40, 150, 200, 6, '#54372a', undefined, 0);
    for (const d of [-74, 74]) b.rod(x + d, 0, z + 60, x + d, -205, z + 60, 4, '#4a3022');
    for (let k = 0; k < 7; k++) {
      const sx = x - 72 + k * 24;
      const f = k % 2 ? '#ece2cf' : c;
      b.box(sx, -212, z + 34, 24, 4, 124, f, { rx: 0.36 }, 0).box(sx, -181, z + 93, 24, 20, 3, f, undefined, 0);
    }
    for (let k = 0; k < 18; k++) {
      const goods = ['#c8402c', '#e2a336', '#86a03c', '#d9793a', '#7d3a55'][(Math.floor(k / 6) + Math.abs(i)) % 5];
      b.ball(x - 62 + (k % 6) * 24, -103 - (k % 3 ? 0 : 9), z + 36 + Math.floor(k / 6) * 13, 10, 10, 10, goods, undefined, 9);
    }
    for (const d of [-40, 40]) {
      b.rod(x + d, -205, z + 70, x + d, -172, z + 70, 0.8, '#33241c');
      glow.ball(x + d, -164, z + 70, 8, 9, 8, '#ffdf9a', undefined, 10);
    }
  }
  // Shoppers, seen from a distance.
  for (let i = -18; i <= 18; i++) {
    const x = i * 74 + rnd() * 42;
    const z = -300 - rnd() * 80;
    const tall = 118 + rnd() * 32;
    const c = wear[Math.floor(rnd() * wear.length)];
    b.cyl(x, -tall * 0.25, z, 13, tall * 0.5, '#33323f', undefined, 15, 10);
    b.cyl(x, -tall * 0.62, z, 17, tall * 0.36, c, undefined, 20, 12).ball(x, -tall * 0.79, z, 20, 9, 13, c, undefined, 10);
    b.ball(x, -tall * 0.93, z, 11, 13, 11, flesh[Math.floor(rnd() * 4)], undefined, 10).ball(x, -tall * 0.97, z - 2, 11.6, 11, 11.4, '#231a18', undefined, 10);
  }
  return [b.done(), glow.done()];
}

/* ---------------------------------------------------------------- the stage */

type Slot = { list: Mesh[]; used: number };

class Kit {
  private gl: WebGLRenderer | null = null;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera();
  private readonly pool = new Map<string, Slot>();
  private readonly geometries = new Map<string, BufferGeometry>();
  private readonly backs = new Map<string, HTMLCanvasElement>();
  private catcher!: Mesh;
  private sun!: DirectionalLight;
  private world: World | null = null;
  private g!: G;
  private v!: View;
  /** Share of full sharpness, and how slow frames have been. */
  private quality = 1;
  private strain = 0;

  private start() {
    const gl = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    gl.setPixelRatio(1);
    gl.setSize(2, 2, false);
    gl.toneMapping = NeutralToneMapping;
    gl.toneMappingExposure = 1.12;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.setClearColor(0, 0);
    this.gl = gl;

    // A little photo studio, only ever seen as reflections.
    const studio = new Scene();
    const wall = (c: string, k: number, x: number, y: number, z: number, w: number, h: number, d: number) => {
      const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) }));
      m.position.set(x, y, z);
      studio.add(m);
    };
    const room = new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#6b6470', side: 1 }));
    studio.add(room);
    wall('#fff4e0', 7, -4, 9, 3, 7, 0.2, 5);
    wall('#cfe4ff', 3, 9, 3, 2, 0.2, 7, 5);
    wall('#ffd2a0', 2.4, -9, 1, 3, 0.2, 5, 4);
    wall('#ffeedd', 1.5, 0, 2, 9.5, 14, 9, 0.2);
    wall('#4a3a36', 1, 0, -9.5, 0, 20, 0.2, 20);
    const pmrem = new PMREMGenerator(gl);
    this.scene.environment = pmrem.fromScene(studio, 0.03).texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();

    this.sun = new DirectionalLight('#fff0d8', 2.5);
    this.sun.position.set(-210, 520, 430);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 1.6;
    this.sun.shadow.radius = 4;
    this.shadowRoom(330);
    this.scene.add(this.sun, this.sun.target, new AmbientLight('#cbd3ff', 0.35));
    this.catcher = new Mesh(new PlaneGeometry(5000, 5000), new ShadowMaterial({ opacity: 0.42 }));
    this.catcher.rotation.x = -Math.PI / 2;
    this.catcher.receiveShadow = true;
    this.scene.add(this.catcher);
  }

  private shadowRoom(r: number) {
    const c = this.sun.shadow.camera;
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-r, r, r, -r, 100, 1500];
    c.updateProjectionMatrix();
  }

  /** Lines the camera up so that z = 0 is exactly the stage, whatever shape the screen has. */
  private aim(v: View, eye: number) {
    const y = Y0 - eye;
    const near = 60;
    const k = near / FAR_EYE;
    this.camera.near = near;
    this.camera.far = 5200;
    this.camera.position.set(0, y, FAR_EYE);
    this.camera.projectionMatrix.makePerspective((v.l - X0) * k, (v.r - X0) * k, (Y0 - v.t - y) * k, (Y0 - v.b - y) * k, near, 5200);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  /** Renders into the corner of the shared canvas, which only ever grows. */
  private shoot(scene: Scene, w: number, h: number) {
    const gl = this.gl!;
    const el = gl.domElement;
    if (el.width < w || el.height < h) gl.setSize(Math.max(el.width, w), Math.max(el.height, h), false);
    gl.setViewport(0, 0, w, h);
    gl.setScissor(0, 0, w, h);
    gl.setScissorTest(true);
    gl.render(scene, this.camera);
    return [el, 0, el.height - h, w, h] as const;
  }

  begin(g: G, v: View) {
    if (!this.gl) this.start();
    this.g = g;
    this.v = v;
    this.world = null;
    for (const s of this.pool.values()) s.used = 0;
  }

  set(world: World) {
    this.world = world;
  }

  end() {
    const { g, v, world } = this;
    for (const s of this.pool.values()) for (let i = s.used; i < s.list.length; i++) s.list[i].visible = false;
    const scale = g.getTransform().a;
    if (world) g.drawImage(this.back(world, v, scale), v.l - 12, v.t - 12, v.r - v.l + 24, v.b - v.t + 24);
    this.catcher.visible = !!world;
    if (world) this.catcher.position.y = Y0 - world.floor;
    this.aim(v, world?.eye ?? 110);
    let w = (v.r - v.l) * scale;
    let h = (v.b - v.t) * scale;
    const q = Math.min(1, Math.sqrt(1.15e6 / (w * h))) * this.quality;
    w = Math.max(2, Math.round(w * q));
    h = Math.max(2, Math.round(h * q));
    g.drawImage(...this.shoot(this.scene, w, h), v.l, v.t, v.r - v.l, v.b - v.t);
  }

  /** Called with the time each frame took. If a phone can't keep up, trade sharpness for speed. */
  pace(dt: number) {
    if (dt > 0.25) return;
    this.strain = Math.max(0, this.strain + (dt > 0.026 ? 1 : -0.6));
    if (this.strain < 45 || this.quality < 0.5) return;
    this.strain = 0;
    this.quality -= 0.2;
    if (this.quality < 0.7 && this.gl) this.sun.castShadow = false;
  }

  /* ---- the picture behind, made once for each game and screen size ---- */

  private back(world: World, v: View, scale: number) {
    const wide: View = { l: v.l - 12, t: v.t - 12, r: v.r + 12, b: v.b + 12 };
    const w = Math.round((wide.r - wide.l) * scale);
    const h = Math.round((wide.b - wide.t) * scale);
    const key = `${JSON.stringify(world)}|${w}x${h}`;
    const seen = this.backs.get(key);
    if (seen) return seen;
    const { sky, ground, floor, look = 'paving', eye = 110 } = world;
    const pic = document.createElement('canvas');
    pic.width = w;
    pic.height = h;
    const p = pic.getContext('2d')!;
    const horizon = ((eye - wide.t) / (wide.b - wide.t)) * h;
    const air = p.createLinearGradient(0, 0, 0, Math.max(60, horizon + h * 0.18));
    const haze = mix(sky, '#ffe3c0', 0.45);
    air.addColorStop(0, mix(sky, '#141433', 0.5));
    air.addColorStop(0.6, mix(sky, '#8a90b0', 0.15));
    air.addColorStop(1, haze);
    p.fillStyle = air;
    p.fillRect(0, 0, w, h);

    const set = new Scene();
    set.environment = this.scene.environment;
    set.environmentIntensity = 0.5;
    set.fog = new Fog(mix(haze, sky, 0.4), 1150, 3300);
    const at = new Group();
    at.position.y = Y0 - floor;
    set.add(at);
    const plane = (name: string, color: string, width: number, y: number) => {
      const m = new Mesh(new PlaneGeometry(width, 6000), new MeshStandardMaterial({ color, map: tex(name), roughness: 0.86 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, y, -1500);
      m.receiveShadow = true;
      at.add(m);
      return m;
    };
    plane(look === 'grass' || look === 'road' ? 'grass' : look === 'room' ? 'wood' : 'paving', ground, 6000, 0);
    const sun = new DirectionalLight('#ffe6c4', 2.1);
    sun.position.set(-500, 900, 500);
    if (look === 'road') plane('tar', '#5a5862', 372, 0.6);
    else {
      const [solid, glowing] = market(sky, look === 'room');
      const m = new Mesh(solid, new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
      m.castShadow = m.receiveShadow = true;
      at.add(m, new Mesh(glowing, new MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false })));
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.normalBias = 2;
      const c = sun.shadow.camera;
      [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-1100, 1100, 900, -900, 50, 3500];
    }
    set.add(sun, new AmbientLight('#c4cbff', 0.45));
    this.aim(wide, eye);
    p.drawImage(...this.shoot(set, w, h), 0, 0, w, h);

    // Out of focus in the distance, sharp at the player's feet.
    const soft = document.createElement('canvas');
    soft.width = Math.max(8, Math.round((wide.r - wide.l) / 2.6));
    soft.height = Math.max(8, Math.round((wide.b - wide.t) / 2.6));
    const s = soft.getContext('2d')!;
    s.imageSmoothingQuality = 'high';
    s.drawImage(pic, 0, 0, soft.width, soft.height);
    s.globalAlpha = 0.33;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.drawImage(soft, x, y);
    s.globalAlpha = 1;
    s.globalCompositeOperation = 'destination-in';
    const near = ((floor - 45 - wide.t) / (wide.b - wide.t)) * soft.height;
    const mask = s.createLinearGradient(0, near - soft.height * 0.1, 0, near + soft.height * 0.06);
    mask.addColorStop(0, '#000');
    mask.addColorStop(1, 'transparent');
    s.fillStyle = mask;
    s.fillRect(0, 0, soft.width, soft.height);
    p.imageSmoothingQuality = 'high';
    if (look !== 'road') p.drawImage(soft, 0, 0, w, h);

    if (world.flags !== false && look !== 'road') this.flags(p, wide, scale);
    set.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as Material).dispose();
      }
    });
    sun.dispose();
    if (this.backs.size >= 5) this.backs.delete(this.backs.keys().next().value!);
    this.backs.set(key, pic);
    return pic;
  }

  /** Cloth pennants and warm bulbs along the top. */
  private flags(p: G, v: View, scale: number) {
    p.save();
    p.setTransform(scale, 0, 0, scale, -v.l * scale, -v.t * scale);
    const y = (x: number) => 60 + Math.sin(x / 90) * 7;
    p.lineWidth = 1.6;
    p.strokeStyle = '#3a2a24';
    p.beginPath();
    for (let x = v.l; x <= v.r; x += 8) p.lineTo(x, y(x));
    p.stroke();
    for (let i = Math.floor(v.l / 40); i * 40 < v.r; i++) {
      const x = i * 40;
      const c = BTN[((i % 3) + 3) % 3];
      const fold = p.createLinearGradient(x + 7, 0, x + 33, 0);
      fold.addColorStop(0, mix(c, '#1a0a10', 0.35));
      fold.addColorStop(0.35, mix(c, '#ffffff', 0.12));
      fold.addColorStop(0.6, mix(c, '#1a0a10', 0.22));
      fold.addColorStop(1, mix(c, '#1a0a10', 0.42));
      p.fillStyle = fold;
      p.beginPath();
      p.moveTo(x + 7, y(x + 7));
      p.lineTo(x + 33, y(x + 33));
      p.quadraticCurveTo(x + 25, y(x) + 12, x + 20, y(x) + 23);
      p.quadraticCurveTo(x + 15, y(x) + 12, x + 7, y(x + 7));
      p.fill();
      const halo = p.createRadialGradient(x, y(x) + 6, 1, x, y(x) + 6, 17);
      halo.addColorStop(0, 'rgba(255,244,205,1)');
      halo.addColorStop(0.2, 'rgba(255,214,130,.75)');
      halo.addColorStop(1, 'rgba(255,190,90,0)');
      p.fillStyle = halo;
      p.fillRect(x - 18, y(x) - 12, 36, 36);
    }
    p.restore();
  }

  /* ---- things on the stage ---- */

  private place(key: string, make: () => BufferGeometry, spec: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, t: Turn = {}, shadow = true) {
    let slot = this.pool.get(key);
    if (!slot) this.pool.set(key, (slot = { list: [], used: 0 }));
    let m = slot.list[slot.used];
    if (!m) {
      let geometry = this.geometries.get(key);
      if (!geometry) this.geometries.set(key, (geometry = make()));
      m = new Mesh(geometry);
      slot.list.push(m);
      this.scene.add(m);
    }
    slot.used++;
    m.visible = true;
    m.material = material(spec);
    const solid = shadow && !spec.startsWith('glass') && !spec.startsWith('glow');
    m.castShadow = solid;
    m.receiveShadow = solid;
    m.position.set(x - X0, Y0 - y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(t.rx ?? 0, t.ry ?? 0, -(t.rz ?? 0));
    return m;
  }

  /** Where to put something at depth z so that it shows at stage position x. */
  across(x: number, z: number) {
    return X0 + ((x - X0) * (FAR_EYE - z)) / FAR_EYE;
  }

  ball(x: number, y: number, r: number, m: string, z = 0, ry = r, rz = r, t?: Turn) {
    this.place('ball', () => new SphereGeometry(1, 28, 20), m, x, y, z, r, ry, rz, t);
  }

  box(x: number, y: number, w: number, h: number, d: number, m: string, z = 0, t?: Turn) {
    [w, h, d] = [w, h, d].map((n) => Math.max(1, Math.round(n)));
    const r = Math.min(5, w / 2.2, h / 2.2, d / 2.2);
    this.place(`box${w},${h},${d}`, () => new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z, 1, 1, 1, t);
  }

  /** Upright. Turn it with rx = Math.PI / 2 to face the player. */
  cyl(x: number, y: number, r: number, h: number, m: string, z = 0, t?: Turn) {
    this.place('cyl', () => new CylinderGeometry(1, 1, 1, 36), m, x, y, z, r, Math.max(0.01, h), r, t);
  }

  cone(x: number, y: number, r: number, h: number, m: string, z = 0, t?: Turn) {
    this.place('cone', () => new ConeGeometry(1, 1, 30), m, x, y, z, r, h, r, t);
  }

  /** A ring lying flat, unless turned. */
  ring(x: number, y: number, r: number, tube: number, m: string, z = 0, t: Turn = { rx: Math.PI / 2 }) {
    const k = Math.round((tube / r) * 100) / 100;
    this.place(`ring${k}`, () => new TorusGeometry(1, k, 10, 40), m, x, y, z, r, r, r, t);
  }

  rod(x1: number, y1: number, x2: number, y2: number, r: number, m: string, z1 = 0, z2 = z1) {
    const mesh = this.place('rod', () => new CylinderGeometry(1, 1, 1, 12), m, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, r, 1, r);
    const way = new Vector3(x2 - x1, y1 - y2, z2 - z1);
    mesh.scale.y = Math.max(0.01, way.length());
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), way.normalize());
  }

  /** A button's own shape, as a chunky glossy token. */
  mark(b: number, x: number, y: number, r: number, z = 0, m = `token:${BTN[b]}`, t?: Turn) {
    const make = () => {
      if (b === 1) {
        const pts: number[] = [];
        for (let a = 0; a < 32; a++) pts.push(Math.cos((a / 32) * 6.2832) * 0.84, Math.sin((a / 32) * 6.2832) * 0.84);
        return slabGeometry(pts, 0.34, 0.09);
      }
      return b === 0 ? slabGeometry([0, -0.92, 0.9, 0.7, -0.9, 0.7], 0.34, 0.1) : slabGeometry([-0.74, -0.74, 0.74, -0.74, 0.74, 0.74, -0.74, 0.74], 0.34, 0.11);
    };
    this.place(`mark${b}`, make, m, x, y, z, r, r, r, t);
  }

  /** A button's shape as a label: it shows at exactly this stage position and size, however near it is. */
  label(b: number, x: number, y: number, r: number, z = 0) {
    const k = (FAR_EYE - z) / FAR_EYE;
    const eye = this.world?.eye ?? 110;
    this.mark(b, this.across(x, z), eye + (y - eye) * k, r * k, z);
  }

  model(name: string, x: number, y: number, s = 1, z = 0, t?: Turn, stretch = 1, m = 'model:') {
    this.place(`model ${name}`, () => {
      const b = new Builder();
      MODELS[name](b);
      return b.done();
    }, m, x, y, z, s, s * stretch, s, t);
  }

  /** One of the snack characters: about 100 units tall at s = 1, centred on its body, with feet 57 below. */
  snack(hero: number, x: number, y: number, s: number, mood: Mood = 'idle', t = 0, z = 0, turn: Turn = {}) {
    const jump = mood === 'happy' ? Math.abs(Math.sin(t * 9)) : 0;
    const breathe = 1 + Math.sin(t * 3.2) * 0.008;
    const ry = (turn.ry ?? 0) + (mood === 'away' ? Math.PI : 0);
    const rz = (turn.rz ?? 0) + (mood === 'ouch' ? Math.sin(t * 34) * 0.07 : mood === 'happy' ? Math.sin(t * 9) * 0.05 : 0);
    const top = y - jump * 13 * s;
    const at: Turn = { rx: turn.rx, ry, rz };
    const body = HERO_BODIES[hero];
    this.place(`body${hero}`, body.make, body.material, x, top, z, s, s * breathe, s, at);
    const face = mood === 'chew' ? (Math.sin(t * 16) > 0 ? 'chew' : 'idle') : mood === 'away' ? 'idle' : mood;
    this.model(`hero${hero}-${face}`, x, top, s, z, at, 1, 'shiny:');
    for (const d of [-1, 1]) {
      const raise = mood === 'happy' ? 2.35 + Math.sin(t * 18 + d) * 0.2 : mood === 'ouch' ? 1.5 + Math.sin(t * 26) * 0.35 * d : 0.42 + Math.sin(t * 3.2 + d) * 0.05;
      // The shoulders turn with the body.
      const c = Math.cos(rz);
      const n = Math.sin(rz);
      const ax = d * body.shoulder * Math.cos(ry);
      const ay = 4;
      const az = -d * body.shoulder * Math.sin(ry);
      this.model(`arm${hero}`, x + (ax * c - ay * n) * s, top + (ax * n + ay * c) * s, s, z + az * s, { ry: ry + (d < 0 ? Math.PI : 0), rz: Math.PI / 2 - raise + (d * Math.cos(ry) < 0 ? -rz : rz) });
    }
  }

  /** The snack on a round stand that reaches the floor. */
  onStand(hero: number, x: number, y: number, s: number, mood: Mood, t: number, z: number, floor: number, color = '#a33b32') {
    this.snack(hero, x, y, s, mood, t, z);
    const top = y + 57 * s;
    this.cyl(x, top + 5, 52 * s, 10, 'wood:#c89a68', z);
    this.cyl(x, (top + 10 + floor) / 2, 46 * s, Math.max(1, floor - top - 10), `cloth:${color}`, z);
    this.ring(x, top + 13, 47 * s, 2.5, 'metal:#d8b066', z);
  }
}

export type { Kit };
export const kit = new Kit();
