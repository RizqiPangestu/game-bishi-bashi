import { vignette, type Mood, type View } from './art.ts';
import { play } from './audio.ts';
import { FRENZY, makeSim, type GameInfo } from './games/index.ts';
import type { Sim } from './games/sim.ts';
import { kit } from './kit.ts';
import { music, rush } from './music.ts';
import { Rng, newSeed } from './rng.ts';

export interface Contestant {
  name: string;
  hero: number;
  /** Three lists of key codes, one for each button. */
  keys: string[][];
  /** Turned to face someone across the table. */
  flip?: boolean;
}

export interface RoundOptions {
  game: GameInfo;
  seed: number;
  level: number;
  contestants: Contestant[];
  /** Go straight to the countdown, with this much of it left. Without it, How to Play stays until everyone is ready. */
  countMs?: number;
  /** Someone pressed ready. Online, the room says when to start, through `go`. */
  onReady?: () => void;
  playMs: number;
  goal?: number;
  /** Follow the real clock even if the page stalls: online, time runs for everyone. */
  live?: boolean;
  onScore?: (scores: number[]) => void;
}

export interface Round {
  done: Promise<number[]>;
  stop: () => void;
  /** Ends How to Play and starts the countdown. */
  go: (countMs: number) => void;
  /** Says who else is still reading. */
  note: (text: string) => void;
}

const STEP = 1 / 60;
const COUNT = 2.1;
const SYMBOLS = ['Triangle', 'Circle', 'Square'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Fits the 400 x 460 stage into a canvas and returns what is visible around it. */
export function fit(canvas: HTMLCanvasElement): [CanvasRenderingContext2D, View] {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const s = Math.min(w / 400, h / 460);
  const g = canvas.getContext('2d')!;
  const x = (w / s - 400) / 2;
  const y = (h / s - 460) / 2;
  g.setTransform(s, 0, 0, s, x * s, y * s);
  return [g, { l: -x, t: -y, r: 400 + x, b: 460 + y }];
}

/** Lets a sim play itself, a little slower than a perfect player. Used to show how each game works. */
export class Demo {
  private sim: Sim;
  private readonly game: GameInfo;
  private readonly hero: number;
  private readonly wait: number;
  private seen = -1;
  private since = 0;
  private left = 0;
  pressed = -1;
  private hold = 0;

  constructor(game: GameInfo, hero: number) {
    this.game = game;
    this.hero = hero;
    this.sim = makeSim(game, newSeed(), 0, hero);
    this.wait = game.timed ? 0 : 0.32;
  }

  advance(dt: number) {
    if (this.sim.t > this.game.time) this.sim = makeSim(this.game, newSeed(), 0, this.hero);
    for (this.left += dt; this.left >= STEP; this.left -= STEP) {
      const c = this.sim.cue();
      this.since = c === this.seen ? this.since + STEP : 0;
      this.seen = c;
      if ((this.hold -= STEP) <= 0) this.pressed = -1;
      if (c >= 0 && this.since >= this.wait) {
        this.sim.press(c);
        this.pressed = c;
        this.hold = 0.14;
        this.seen = -1;
      }
      this.sim.tick(STEP);
      this.sim.fx.length = 0;
    }
  }

  draw(canvas: HTMLCanvasElement) {
    const [g, v] = fit(canvas);
    this.sim.draw(kit, g, v);
    return [g, v] as const;
  }
}

export function startRound(host: HTMLElement, o: RoundOptions): Round {
  let waiting = o.countMs === undefined;
  const length = o.playMs / 1000;
  const root = document.createElement('div');
  root.className = `stage n${o.contestants.length}`;
  const sides = o.contestants.map((c) => {
    const panel = document.createElement('section');
    panel.className = c.flip ? 'panel flip' : 'panel';
    const canvas = document.createElement('canvas');
    const pads = document.createElement('div');
    pads.className = 'pads';
    const sim = makeSim(o.game, o.seed, o.level, c.hero);
    const buttons = [0, 1, 2].map((b) => {
      const pad = document.createElement('button');
      pad.className = `pad p${b}`;
      pad.tabIndex = -1;
      pad.setAttribute('aria-label', SYMBOLS[b]);
      const label = document.createElement('small');
      label.textContent = o.game.buttons[b];
      pad.append(document.createElement('i'), label);
      pads.append(pad);
      return pad;
    });
    const make = (tag: string, cls: string, text = '', ...inside: Node[]) => {
      const e = document.createElement(tag);
      e.className = cls;
      e.append(text, ...inside);
      return e;
    };
    const score = make('b', 'score');
    const call = make('strong', 'call');
    const time = make('i', 'time');
    const hud = make('header', 'hud', '', make('b', 'name', c.name), call, score, time);
    const howto = make('div', 'howto', '', make('small', '', 'How to play'), make('strong', '', o.game.title), make('p', '', o.game.hint));
    const view = make('div', 'view');
    const ready = document.createElement('button');
    ready.className = 'go red ready';
    ready.textContent = "I'm ready!";
    view.append(canvas);
    const cabinet = make('div', 'inner', '', hud, howto, view, ready, pads);
    panel.append(cabinet);
    root.append(panel);
    return { panel, score, call, time, canvas, sim, keys: c.keys, buttons, ready, isReady: false, demo: new Demo(o.game, c.hero), shake: 0 };
  });
  host.replaceChildren(root);
  // Softly while the game is shown; it starts over, at full volume, on GO.
  root.classList.toggle('teaching', waiting);
  if (waiting) music(o.game.id, { volume: 0.4 });

  // Some rounds get an uninvited guest. It comes from the seed, so everyone suffers the same one.
  const luck = new Rng(o.seed ^ 0x5eed);
  const guest = luck.next() < 0.55 ? { kind: luck.int(3), at: length * luck.range(0.3, 0.65), called: false } : null;
  let clock = -(o.countMs ?? COUNT * 1000) / 1000;
  let left = 0;
  let last = performance.now();
  let frame = 0;
  let beeped = 4;
  let over = false;
  let finish: (scores: number[]) => void;
  const done = new Promise<number[]>((resolve) => (finish = resolve));
  const scores = () => sides.map((s) => s.sim.score);

  const go = (countMs: number) => {
    if (!waiting) return;
    waiting = false;
    clock = -countMs / 1000;
    root.classList.remove('teaching');
    music('');
    for (const s of sides) {
      for (const p of s.buttons) p.classList.remove('down');
    }
  };
  const setReady = (i: number) => {
    const side = sides[i];
    if (!waiting || side.isReady) return;
    side.isReady = true;
    side.ready.disabled = true;
    side.ready.textContent = 'Ready!';
    play('toot');
    if (o.onReady) o.onReady();
    else if (sides.every((s) => s.isReady)) go(COUNT * 1000);
  };

  const press = (i: number, b: number) => {
    if (waiting) return;
    const side = sides[i];
    side.buttons[b].classList.add('down');
    if (clock < 0 || over) return;
    side.sim.press(b);
    sound(side);
  };
  const sound = (side: (typeof sides)[number]) => {
    for (const f of side.sim.fx.splice(0)) play(f);
    if (side.sim.jolt && !calm.matches) side.shake = 0.3;
    side.sim.jolt = false;
  };

  const abort = new AbortController();
  const { signal } = abort;
  sides.forEach((side, i) => side.buttons.forEach((pad, b) => {
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i, b); }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'])
      pad.addEventListener(type, () => pad.classList.remove('down'), { signal });
  }));
  sides.forEach((side, i) => {
    // The click is for keyboards. A touch counts at once, even while another finger is down.
    side.ready.addEventListener('pointerdown', () => setReady(i), { signal });
    side.ready.addEventListener('click', () => setReady(i), { signal });
  });
  if (waiting && sides.length === 1) sides[0].ready.focus({ preventScroll: true });
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    sides.forEach((side, i) => side.keys.forEach((codes, b) => {
      if (!codes.includes(e.code)) return;
      e.preventDefault();
      if (e.type === 'keyup') side.buttons[b].classList.remove('down');
      else if (e.repeat) return;
      // The middle key also says ready, for people sharing a keyboard.
      else if (waiting && b === 1) setReady(i);
      else press(i, b);
    }));
  };
  addEventListener('keydown', onKey, { signal });
  addEventListener('keyup', onKey, { signal });

  /** Touches the page only when the text changes, and restarts the little bounce. */
  const write = (e: HTMLElement, text: string) => {
    if (e.textContent === text) return;
    e.textContent = text;
    if (text && e.classList.contains('call') && !calm.matches) e.animate([{ transform: 'scale(1.7)' }, { transform: 'scale(1)' }], 220);
  };

  const render = (side: (typeof sides)[number]) => {
    const { canvas, sim, demo } = side;
    const teaching = waiting;
    const [g, v] = teaching ? demo.draw(canvas) : fit(canvas);
    if (teaching) side.buttons.forEach((p, b) => p.classList.toggle('down', demo.pressed === b));
    if (!teaching) {
      if (side.shake > 0) g.translate(Math.sin(side.shake * 90) * 7, 0);
      const here = guest && clock > guest.at && clock < guest.at + 1.8;
      sim.draw(kit, g, v, here ? { kind: guest.kind, done: (clock - guest.at) / 1.8 } : undefined);
    }
    vignette(g, v);
    if (teaching) return;
    // Everything the player reads is in the bar above the picture, never on top of the game.
    const goal = o.goal ? ` / ${o.goal}` : '';
    write(side.score, `${sim.score}${goal}`);
    side.score.classList.toggle('made', !!o.goal && sim.score >= o.goal);
    const rest = Math.max(0, length - clock);
    const hurry = clock >= 0 && rest < FRENZY && !over;
    side.time.style.transform = `scaleX(${Math.min(1, rest / length)})`;
    side.panel.classList.toggle('hurry', hurry);
    write(side.call, clock < 0 ? String(Math.min(3, Math.ceil(-clock / 0.7)))
      : clock < 0.6 ? 'GO!' : over ? 'Time!' : hurry ? `Double! ${Math.ceil(rest)}` : '');
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const real = (now - last) / 1000;
    last = now;
    kit.pace(real);
    const dt = Math.max(0, o.live ? real : Math.min(real, 0.1));
    const before = clock;
    if (!waiting) clock += dt;
    if (waiting) for (const s of sides) s.demo.advance(Math.min(dt, 0.1));
    else if (clock < 0) {
      const n = Math.min(3, Math.ceil(-clock / 0.7));
      if (n < beeped) { beeped = n; play('count'); }
    } else if (!over) {
      if (before < 0) {
        play('go');
        // The parade's notes fall on a half-beat grid that starts 1.2 seconds in; the song joins that grid.
        const pace = 1 + o.level * (o.game.id === 'drums' ? 0.25 : 0.12);
        const half = 0.25 / pace;
        music(o.game.id, { pace, delay: o.game.id === 'drums' ? Math.max(0, (1.2 % half) - clock) : 0.25 });
        for (const s of sides) for (const p of s.buttons) p.classList.remove('down');
      }
      if (clock >= length - FRENZY && !sides[0].sim.frenzy) {
        for (const s of sides) s.sim.frenzy = true;
        rush();
        play('whistle');
      }
      if (guest && !guest.called && clock >= guest.at) {
        guest.called = true;
        play((['goat', 'coo', 'cluck'] as const)[guest.kind]);
      }
      left += before < 0 ? clock : dt;
      for (; left >= STEP; left -= STEP) {
        for (const s of sides) s.sim.tick(STEP);
      }
      for (const s of sides) {
        sound(s);
        s.shake = Math.max(0, s.shake - dt);
      }
      o.onScore?.(scores());
      if (clock >= length) {
        over = true;
        music('');
        play('end');
        const result = scores();
        if (o.live) finish(result);
        else setTimeout(() => { if (!signal.aborted) finish(result); }, 1100);
      }
    }
    for (const s of sides) render(s);
  };
  frame = requestAnimationFrame(loop);

  return {
    done,
    go,
    note(text) {
      if (waiting && sides[0].isReady) sides[0].ready.textContent = text;
    },
    stop() {
      cancelAnimationFrame(frame);
      abort.abort();
      music('');
      root.remove();
    },
  };
}

/** A still picture of something small, taken on the 3D stage. */
function snapshot(size: number, span: number, put: () => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const s = size / span;
  g.setTransform(s, 0, 0, s, size / 2 - 200 * s, size / 2 - 230 * s);
  kit.begin(g, { l: 200 - span / 2, t: 230 - span / 2, r: 200 + span / 2, b: 230 + span / 2 });
  put();
  kit.end();
  return canvas;
}

export const markIcon = (b: number) => snapshot(64, 60, () => kit.mark(b, 200, 230, 25));

export function portrait(hero: number, mood: Mood = 'idle') {
  const canvas = snapshot(264, 152, () => kit.snack(hero, 200, 236, 1, mood, 0.4, 0, { ry: -0.22 }));
  canvas.className = 'portrait';
  return canvas;
}
