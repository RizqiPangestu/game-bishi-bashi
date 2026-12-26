import { BTN, HEROES, LANES, txt, type G, type View } from '../art.ts';
import type { Kit } from '../kit.ts';
import { Sim, type Fx } from './sim.ts';

/** Watch the gongs, then play the tune back. */
export class Gongs extends Sim {
  protected hitFx: Fx[] = ['ding'];
  protected missFx: Fx[] = ['raspberry', 'twang'];
  private size = 3;
  private tune: number[] = this.fresh();
  private clock = 0;
  private shown = 0;
  private at = -1;
  private ring = [0, 0, 0];

  private fresh() {
    return Array.from({ length: this.size }, () => this.rng.int(3));
  }

  private again() {
    this.tune = this.fresh();
    this.at = -1;
    this.shown = 0;
    this.clock = -0.35;
  }

  private hit(b: number) {
    this.ring[b] = 0.28;
    this.fx.push(`b${b}` as 'b0' | 'b1' | 'b2');
  }

  protected onPress(b: number) {
    if (this.at < 0) return;
    this.hit(b);
    if (b !== this.tune[this.at]) {
      this.miss(200, 170, 'Off key!', 0.6, 4);
      return this.again();
    }
    this.score += 4;
    if (++this.at < this.tune.length) return;
    this.win(6, 200, 170, 'Encore!', 'great');
    if (this.size < 6) this.size++;
    this.again();
  }

  protected step(dt: number) {
    for (let i = 0; i < 3; i++) this.ring[i] = Math.max(0, this.ring[i] - dt);
    if (this.at >= 0) return;
    this.clock += dt;
    const gap = Math.max(0.28, 0.42 - this.level * 0.07);
    if (this.clock < gap) return;
    this.clock = 0;
    if (this.shown < this.tune.length) this.hit(this.tune[this.shown++]);
    else this.at = 0;
  }

  cue() {
    return this.at < 0 ? -1 : this.tune[this.at];
  }

  protected paint(k: Kit) {
    const F = 408;
    k.set({ sky: '#c0566a', ground: '#8f6470', floor: F });
    k.box(200, 216, 384, 16, 24, 'wood:#8a4f34', -10);
    for (const x of [18, 382]) {
      k.box(x, 312, 16, 192, 24, 'wood:#8a4f34', -10);
      k.box(x, F - 5, 30, 12, 90, 'wood:#7a452e', -10);
    }
    k.snack(this.hero, 200, 161, 0.82, this.mood, this.t, -10);
    LANES.forEach((x, i) => {
      const on = this.ring[i] > 0;
      const swing = on ? Math.sin(this.t * 46) * 0.16 * (this.ring[i] / 0.28) : 0;
      for (const d of [-26, 26]) k.rod(x + d, 222, x + d * 0.9, 262, 1.6, 'cloth:#4a2a22', -10, Math.sin(swing) * 40);
      const z = Math.sin(swing) * 60;
      const turn = { rx: Math.PI / 2 + swing };
      if (on) k.cyl(x, 304, 61, 3, 'glow:#fff0bc', z - 14, turn);
      k.cyl(x, 304, 52, 11, on ? 'metal:#ffe9a8' : 'metal:#c9953c', z, turn);
      k.ring(x, 304, 49, 4.4, on ? 'metal:#fff4cc' : 'metal:#a87626', z + 5, { rx: swing });
      k.mark(i, x, 304, 24, z + 12);
    });
  }

  protected words(g: G) {
    const yours = this.at >= 0;
    txt(g, yours ? 'Your turn!' : 'Listen…', 200, 434, 27, yours ? '#ffc21a' : '#fff');
  }
}

interface Runner { x: number; y: number; speed: number }

/** Count the chickens as they bolt past. */
export class Chickens extends Sim {
  protected hitFx: Fx[] = ['cluck', 'ding'];
  protected missFx: Fx[] = ['raspberry', 'moo'];
  private flock: Runner[] = [];
  private options: number[] = [];
  private count = 0;
  private round = 0;
  private rest = 0;
  private asking = false;

  constructor(...args: ConstructorParameters<typeof Sim>) {
    super(...args);
    this.start();
  }

  private start() {
    this.count = 3 + this.round + this.rng.int(4);
    this.round++;
    this.asking = false;
    this.flock = Array.from({ length: this.count }, (_, i) => ({
      x: -30 - i * this.rng.range(34, 52),
      y: 200 + this.rng.int(4) * 48,
      speed: 300 + this.level * 90 + this.rng.range(-30, 60),
    }));
    const low = this.count - this.rng.int(3);
    this.options = [low, low + 1, low + 2];
  }

  protected onPress(b: number) {
    if (!this.asking || this.rest > 0) return;
    if (this.options[b] === this.count) this.win(20, LANES[b], 250, 'Correct!');
    else this.miss(LANES[b], 250, `It was ${this.count}`, 0.6, 20);
    this.rest = 0.7;
  }

  protected step(dt: number) {
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.start();
      return;
    }
    for (const c of this.flock) c.x += c.speed * dt;
    if (this.flock.every((c) => c.x > 440)) this.asking = true;
  }

  cue() {
    return this.asking && this.rest <= 0 ? this.options.indexOf(this.count) : -1;
  }

  protected paint(k: Kit, v: View) {
    const F = 398;
    k.set({ sky: '#8cc4e2', ground: '#93a85a', floor: F, eye: 60, look: 'grass' });
    k.onStand(this.hero, 200, 128, 0.62, this.mood, this.t, -300, F, '#5a7a94');
    if (!this.asking) {
      for (const c of this.flock) {
        // Rows further back are further away.
        const z = -240 + ((c.y - 200) / 144) * 300;
        const hop = Math.abs(Math.sin(c.x / 16)) * 9;
        k.model(`hen${Math.floor(c.x / 24) & 1}`, k.across(c.x, z), F - 34 * 1.15 - hop, 1.15, z, { ry: 0.12 });
      }
    }
    // The barn doors they run between.
    if (v.l < 0) for (const d of [-1, 1]) k.box(200 + d * (200 + (v.r - 400) / 2 + 14), 318, v.r - 400 + 28, 262, 24, 'wood:#a8613c', 90);
    if (this.asking) LANES.forEach((x, i) => {
      k.box(x, 326, 96, 96, 34, `gloss:${BTN[i]}`, 30);
      k.label(i, x, 428, 16, 50);
    });
  }

  protected words(g: G) {
    if (!this.asking) return;
    txt(g, 'How many?', 200, 236, 38);
    LANES.forEach((x, i) => txt(g, String(this.options[i]), x * 1.04 - 8, 330, 48));
  }
}

interface Note { lane: number; at: number; hit: boolean }
const FALL = 1.15;

/** Drum along: press each lane as its note lands on the skin. */
export class Drums extends Sim {
  protected shoutAt = 444;
  private notes: Note[] = [];
  private nextAt = 1.2;
  private flash = [0, 0, 0];
  private streak = 0;

  protected onPress(b: number) {
    this.flash[b] = 0.14;
    const n = this.notes.find((k) => !k.hit && k.lane === b && Math.abs(k.at - this.t) < 0.16);
    if (!n) {
      this.streak = 0;
      this.stun = 0.12;
      this.score = Math.max(0, this.score - 2);
      return void this.fx.push('tap');
    }
    n.hit = true;
    this.streak++;
    const perfect = Math.abs(n.at - this.t) < 0.065;
    this.win(perfect ? 5 : 3, LANES[b], 320, perfect ? 'Dung!' : 'Tak!', `b${b}` as 'b0');
    if (this.streak % 10 === 0) this.win(6, 200, 220, `${this.streak} in a row!`, 'great');
  }

  protected step(dt: number) {
    for (let i = 0; i < 3; i++) this.flash[i] = Math.max(0, this.flash[i] - dt);
    while (this.nextAt < this.t + FALL) {
      this.notes.push({ lane: this.rng.int(3), at: this.nextAt, hit: false });
      const beat = 0.5 / (1 + this.level * 0.25);
      this.nextAt += this.rng.next() < 0.3 ? beat / 2 : beat;
    }
    for (const n of this.notes) if (!n.hit && n.at < this.t - 0.16) this.streak = 0;
    this.notes = this.notes.filter((n) => !n.hit && n.at > this.t - 0.3);
  }

  cue() {
    return this.notes.find((n) => !n.hit && Math.abs(n.at - this.t) < 0.02)?.lane ?? -1;
  }

  protected paint(k: Kit) {
    const F = 424;
    k.set({ sky: '#3b3566', ground: '#5a5378', floor: F, eye: 10, flags: false });
    k.box(200, F - 60, 420, 110, 40, 'cloth:#7a2436', -1720);
    k.snack(this.hero, 200, F - 115 - 57 * 2.7, 2.7, this.mood, this.t, -1700);
    LANES.forEach((x, i) => {
      k.box(x, F - 3, 86, 5, 1700, '#2b2740', -850);
      for (const d of [-46, 46]) k.box(x + d, F - 5, 4, 8, 1700, `glow:${BTN[i]}`, -850);
      const on = this.flash[i] > 0;
      k.cyl(x, F - 26, 50, 52, `gloss:${BTN[i]}`, 0);
      k.cyl(x, F - 53, 48, 5, on ? 'glow:#fff6dc' : 'cloth:#f0e6d0', 0);
      k.ring(x, F - 52, 50, 3, 'metal:#d9dce2', 0);
      k.ring(x, F - 4, 50, 3, 'metal:#d9dce2', 0);
    });
    for (const n of this.notes) {
      const away = (n.at - this.t) / FALL;
      k.mark(n.lane, LANES[n.lane], F - 34 - Math.max(0, 1 - away * 5) * 46, 29, -away * 1600 + 4);
    }
  }

  protected words(g: G) {
    if (this.streak > 2) txt(g, `${this.streak}×`, 352, 40, 28, '#ffc21a');
  }
}

const TWISTS = ['mood', 'tilt', 'size', 'hat'] as const;

/** Two are the same. Press the one that isn't. */
export class OddOne extends Sim {
  protected hitFx: Fx[] = ['pop', 'ding'];
  protected missFx: Fx[] = ['quack', 'raspberry'];
  private odd = 0;
  private who = 0;
  private twist: (typeof TWISTS)[number] = 'mood';
  private age = 0;

  constructor(...args: ConstructorParameters<typeof Sim>) {
    super(...args);
    this.deal();
  }

  private deal() {
    this.odd = this.rng.int(3);
    this.who = this.rng.int(HEROES.length);
    this.twist = TWISTS[this.rng.int(TWISTS.length)];
    this.age = 0;
  }

  protected onPress(b: number) {
    if (this.age < 0.15) return;
    if (b === this.odd) this.win(6, LANES[b], 200, 'Spotted!');
    else this.miss(LANES[b], 200, 'Nope!', 0.8, 4);
    this.deal();
  }

  protected step(dt: number) {
    this.age += dt;
  }

  cue() {
    return this.age > 0.15 ? this.odd : -1;
  }

  protected paint(k: Kit) {
    const F = 414;
    k.set({ sky: '#4f8fc4', ground: '#7c8ba6', floor: F });
    const drop = Math.max(0, 1 - this.age * 7) * 60;
    LANES.forEach((x, i) => {
      const odd = i === this.odd;
      k.box(x, 270, 112, 214, 10, '#ece6da', -70);
      k.cyl(x, 390, 53, 48, 'wood:#b98a5c', 0);
      k.ring(x, 367, 53, 3, 'metal:#d3b05c', 0);
      const s = this.twist === 'size' && odd ? 0.7 : 0.95;
      const y = 366 - 57 * s - drop;
      const rz = this.twist === 'tilt' ? (odd ? 0.3 : -0.08) : 0;
      k.snack(this.who, x, y, s, this.twist === 'mood' && odd ? 'ouch' : 'idle', 0.4, 0, { rz });
      if (this.twist === 'hat') k.cone(x + Math.sin(rz) * 60, y - 68, 21, 44, `cloth:${odd ? '#e0b02c' : '#c23a2c'}`, 4);
      k.label(i, x, 438, 15, 80);
    });
  }

  protected words(g: G) {
    txt(g, this.stun > 0 ? 'Look closer!' : 'Odd one out?', 200, 118, 29);
  }
}

const GOALS = ['WIN', 'LOSE', 'DRAW'];

/** Rock, paper, scissors, but read the sign first: sometimes you have to lose. */
export class Hands extends Sim {
  protected hitFx: Fx[] = ['pop', 'zip'];
  protected missFx: Fx[] = ['quack', 'raspberry'];
  private theirs = 0;
  private goal = 0;

  constructor(...args: ConstructorParameters<typeof Sim>) {
    super(...args);
    this.deal();
  }

  private deal() {
    this.theirs = this.rng.int(3);
    const r = this.rng.next();
    this.goal = r < 0.4 ? 0 : r < 0.8 ? 1 : 2;
  }

  /** Buttons are rock, paper, scissors, so each one is beaten by the next. */
  cue() {
    return (this.theirs + [1, 2, 0][this.goal]) % 3;
  }

  protected onPress(b: number) {
    if (b === this.cue()) this.win(7, LANES[b], 300, 'Yes!');
    else this.miss(LANES[b], 300, 'Read the sign!', 0.8, 5);
    this.deal();
  }

  protected step() {}

  protected paint(k: Kit) {
    const F = 414;
    k.set({ sky: '#d99a48', ground: '#a8685a', floor: F });
    k.box(200, 126, 286, 60, 14, `gloss:${['#23854a', '#b8344e', '#4c5470'][this.goal]}`, 10);
    for (const x of [100, 300]) k.rod(x, 60, x, 98, 2, 'metal:#a9acb4', 10);
    k.cyl(200, 240, 72, 12, 'cloth:#ece6da', -20, { rx: Math.PI / 2 });
    k.ring(200, 240, 72, 4, 'metal:#d3b05c', -14, {});
    const kinds = ['rock', 'paper', 'scissors'];
    k.model(kinds[this.theirs], 200, 242, 1.05, 26, { ry: Math.sin(this.t * 2) * 0.18 });
    k.onStand(this.hero, 46, 250, 0.66, this.mood, this.t, -60, F);
    LANES.forEach((x, i) => {
      k.box(x, 382, 104, 104, 30, `gloss:${BTN[i]}`, 10);
      k.model(kinds[i], x, 384, 0.74, 44, { ry: -0.12 });
    });
  }

  protected words(g: G) {
    txt(g, `${GOALS[this.goal]} this!`, 200, 126, 29);
  }
}
