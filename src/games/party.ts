import { BTN, INK, LANES, line, txt, type G, type View } from '../art.ts';
import type { Kit } from '../kit.ts';
import { Sim, type Fx } from './sim.ts';

/** Nudge left and right to keep the kite in the calm patch while the wind bullies it. */
export class Kite extends Sim {
  protected hitFx: Fx[] = ['whistle', 'zip'];
  protected missFx: Fx[] = ['twang', 'yelp'];
  private x = 0;
  private v = 0;
  private wind = 0.5;
  private gust = 1.2;
  private calm = 0;

  protected onPress(b: number) {
    this.fx.push('tap');
    if (b !== 1) this.v += b === 0 ? -0.62 : 0.62;
  }

  protected step(dt: number) {
    this.gust -= dt;
    if (this.gust <= 0) {
      this.gust = this.rng.range(0.7, 1.5);
      const side = this.rng.next() < 0.5 ? -1 : 1;
      this.wind = side * this.rng.range(0.5, 1) * (1 + this.level * 0.2);
    }
    this.v += (this.wind + this.x * 0.8 - this.v * 0.9) * dt;
    this.x += this.v * dt;
    if (Math.abs(this.x) > 1) {
      this.x = this.v = this.calm = 0;
      return this.miss(200, 200, 'Tangled!', 0.7, 6);
    }
    this.calm = Math.abs(this.x) < 0.36 ? this.calm + dt : 0;
    if (this.calm >= 0.5) {
      this.calm = 0;
      this.win(3, 200 + this.x * 160, 160);
    }
  }

  cue() {
    const ahead = this.x + this.v * 0.35;
    return ahead > 0.12 ? 0 : ahead < -0.12 ? 2 : -1;
  }

  protected paint(k: Kit) {
    const F = 412;
    k.set({ sky: '#7ab6dc', ground: '#8aa85c', floor: F, look: 'grass', flags: false });
    const kx = 200 + this.x * 160;
    const mid = [(200 + kx) / 2 + this.v * 26, 290];
    k.rod(222, 336, mid[0], mid[1], 0.9, 'cloth:#f4eede', 10);
    k.rod(mid[0], mid[1], kx, 190, 0.9, 'cloth:#f4eede', 10);
    k.model('kite', kx, 180, 1, 10, { rz: this.v * 0.5, ry: this.v * 0.4 });
    for (let i = 1; i < 5; i++) k.model('bow', kx - Math.sin(this.v * 0.5) * (50 + i * 17) + Math.sin(this.t * 7 + i) * 6, 180 + 48 + i * 17, 0.8, 8, { rz: Math.sin(this.t * 7 + i) * 0.5 });
    k.snack(this.hero, 200, F - 57 * 0.95, 0.95, this.mood, this.t);
  }

  protected words(g: G, v: View) {
    // The calm patch, and which way it is blowing.
    g.lineWidth = 3;
    g.setLineDash([9, 8]);
    g.strokeStyle = Math.abs(this.x) < 0.36 ? 'rgba(190,255,200,.95)' : 'rgba(255,255,255,.75)';
    g.beginPath();
    g.roundRect(142, 100, 116, 172, 24);
    g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const span = v.r - v.l + 80;
      const dx = (((this.t * this.wind * 260 + i * 137) % span) + span) % span;
      line(g, [v.l - 40 + dx, 110 + i * 40, v.l + 10 + dx, 110 + i * 40], 'rgba(255,255,255,.4)', 3);
    }
    txt(g, this.wind > 0 ? 'WIND ››' : '‹‹ WIND', 200, 74, 22);
  }
}

const POLE = 18;

/** Climb left, right, left, right. When the pole wobbles, stop and hug it. */
export class Pole extends Sim {
  protected hitFx: Fx[] = ['squeak', 'kiss'];
  protected missFx: Fx[] = ['slide'];
  private height = 0;
  private last = 2;
  private wait = 1.6;
  private wobble = 0;

  private slip() {
    this.height = Math.max(0, this.height - 5);
    this.settle();
    this.miss(200, 200, 'Greasy!', 0.6, 4);
  }

  private settle() {
    this.wobble = 0;
    this.wait = this.rng.range(1.2, 2.6) / (1 + this.level * 0.2);
  }

  protected onPress(b: number) {
    if (this.wobble > 0) {
      if (b !== 1) return this.slip();
      this.settle();
      return this.win(4, 200, 200, 'Hug!');
    }
    if (b === 1 || b === this.last) return void this.fx.push('tap');
    this.last = b;
    this.score++;
    this.fx.push('squeak');
    if (++this.height < POLE) return;
    this.height = 0;
    this.win(10, 200, 170, 'Prize!', 'great');
  }

  protected step(dt: number) {
    if (this.wobble > 0) {
      this.wobble -= dt;
      if (this.wobble <= 0) this.slip();
      return;
    }
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wobble = Math.max(0.65, 0.95 - this.level * 0.1);
      this.fx.push('boing');
    }
  }

  cue() {
    return this.wobble > 0 ? 1 : this.last === 0 ? 2 : 0;
  }

  protected paint(k: Kit) {
    const F = 414;
    k.set({ sky: '#7ab6dc', ground: '#86a860', floor: F, look: 'grass' });
    const tilt = this.wobble > 0 ? Math.sin(this.t * 34) * 0.05 : 0;
    const at = (x: number, y: number) => [200 + x * Math.cos(tilt) - y * Math.sin(tilt), F + x * Math.sin(tilt) + y * Math.cos(tilt)] as const;
    k.rod(...at(0, 0), ...at(0, -302), 10, 'wood:#c99a68', 0);
    k.cyl(200, F - 4, 34, 10, 'wood:#8a5f3e', 0);
    k.ring(...at(0, -300), 70, 4.5, 'wood:#d8a860', 0);
    for (const [x, z, c] of [[-70, 0, '#c23a2c'], [70, 0, '#2b78b8'], [0, 70, '#d9a32a'], [0, -70, '#3f7d57']] as const) {
      const [px, py] = at(x, -272);
      k.rod(...at(x, -300), px, py - 14, 0.9, 'cloth:#efe6d2', z);
      k.box(px, py, 28, 28, 28, `gloss:${c}`, z, { ry: this.t * 0.4 });
      k.box(px, py, 6, 29, 29, 'gloss:#f3e6c0', z, { ry: this.t * 0.4 });
      k.rod(...at(0, -300), ...at(x, -300), 2, 'wood:#d8a860', 0, z);
    }
    const [hx, hy] = at(this.last === 0 ? -7 : 7, -60 - (this.height / POLE) * 178);
    k.snack(this.hero, hx, hy, 0.85, this.wobble > 0 ? 'chew' : this.mood, this.t, 36, { rz: tilt + (this.last === 0 ? -0.07 : 0.07) });
    const c = this.cue();
    k.mark(c, [66, 316, 334][c], 260, 27 + Math.sin(this.t * 14) * 3, 20);
  }

  protected words(g: G) {
    if (this.wobble > 0) txt(g, 'HOLD ON!', 200, 440, 28, BTN[1]);
  }
}

/** Hop down the track. Press the shape you land on, as you land: pressing in mid-air is a trip. */
export class SackRace extends Sim {
  protected hitFx: Fx[] = ['boing', 'sproing', 'ribbit'];
  protected missFx: Fx[] = ['splat', 'yelp'];
  private pads = Array.from({ length: 5 }, () => this.rng.int(3));
  private air = 0;
  private hops = 0;

  private get length() {
    return 0.62 / (1 + this.level * 0.18);
  }

  protected onPress(b: number) {
    const late = this.air - this.length;
    if (late < -0.12) return this.miss(130, 220, 'Too eager!', 0.45, 2);
    if (b !== this.pads[0]) return this.miss(130, 220, 'Faceplant!', 0.55, 3);
    const crisp = late < 0.13;
    this.win(crisp ? 6 : 3, 230, 190, crisp ? 'Boing!' : 'Hop');
    this.pads = [...this.pads.slice(1), this.rng.int(3)];
    this.air = 0;
    this.hops++;
  }

  protected step(dt: number) {
    this.air += dt;
  }

  cue() {
    return this.air >= this.length - 0.03 ? this.pads[0] : -1;
  }

  protected paint(k: Kit) {
    const F = 398;
    k.set({ sky: '#dca468', ground: '#a87858', floor: F });
    const n = Math.min(1, this.air / this.length);
    for (let i = -4; i < 10; i++) k.box(130 + (i + 0.5 - n) * 110, F - 1, 5, 2, 220, '#ece2cf', 0);
    this.pads.forEach((p, i) => {
      const x = 130 + (i + 1 - n) * 110;
      k.cyl(x, F - 3, 45, 6, 'cloth:#ece6da', 34);
      k.ring(x, F - 6, 45, 3, `gloss:${BTN[p]}`, 34);
      k.label(p, x, F + 34, i === 0 ? 24 : 19, 92);
    });
    const down = this.stun > 0;
    const y = F - 46 - Math.sin(n * Math.PI) * 92;
    const rz = down ? 1.25 : Math.sin(n * Math.PI * 2) * 0.12;
    k.snack(this.hero, 130 + (down ? 34 : 0), y - (down ? -14 : 36), 0.86, this.mood, this.t, 30, { rz, ry: 0.35 });
    k.model('sack', 130, y + (down ? 18 : 2), 1.04, 30, { rz });
  }

  protected words(g: G) {
    txt(g, `${this.hops} hop${this.hops === 1 ? '' : 's'}`, 316, 128, 23);
  }
}

/** Get all three to look at once. Call the ones who look away, and leave the ones who are already posing. */
export class Photo extends Sim {
  protected hitFx: Fx[] = ['shutter'];
  protected missFx: Fx[] = ['honk', 'quack'];
  private look = [0, 0, 0];
  private together = 0;
  private flash = 0;

  protected onPress(b: number) {
    if (this.flash > 0) return;
    if (this.look[b] > 0.35) {
      this.look[b] = 0;
      return this.miss(LANES[b], 190, 'Hmph!', 0.25, 2);
    }
    this.look[b] = this.rng.range(1.6, 2.5) / (1 + this.level * 0.18);
    this.fx.push(`b${b}` as Fx);
  }

  protected step(dt: number) {
    this.flash = Math.max(0, this.flash - dt);
    for (let i = 0; i < 3; i++) this.look[i] = Math.max(0, this.look[i] - dt);
    this.together = this.look.every((l) => l > 0) ? this.together + dt : 0;
    if (this.together < 0.2) return;
    this.win(12, 200, 170, 'Cheese!');
    this.look = [0, 0, 0];
    this.together = 0;
    this.flash = 0.45;
  }

  cue() {
    return this.flash > 0 ? -1 : this.look.findIndex((l) => l <= 0);
  }

  private readonly turn = [Math.PI, Math.PI, Math.PI];

  protected paint(k: Kit) {
    const F = 386;
    k.set({ sky: '#b8708c', ground: '#8c6a7c', floor: F });
    k.box(200, 262, 400, 250, 8, 'cloth:#d9c7b4', -110);
    LANES.forEach((x, i) => {
      const on = this.look[i] > 0 || this.flash > 0;
      this.turn[i] += ((on ? 0 : Math.PI) - this.turn[i]) * 0.28;
      k.snack((this.hero + i) % 6, x, F - 58, 1.02, on && this.turn[i] < 0.6 ? 'happy' : 'idle', on ? 0 : this.t + i, 0, { ry: this.turn[i] + (on ? 0 : Math.sin(this.t * 2 + i) * 0.12) });
      if (on && this.flash <= 0) k.box(x, 402, Math.min(74, this.look[i] * 34), 8, 8, this.look[i] < 0.5 ? `glow:${BTN[0]}` : 'glow:#ffffff', 40);
      k.label(i, x, 434, 17, 60);
    });
  }

  protected words(g: G, v: View) {
    for (const [x, y, a, b] of [[20, 118, 1, 1], [380, 118, -1, 1], [20, 384, 1, -1], [380, 384, -1, -1]])
      line(g, [x + a * 32, y, x, y, x, y + b * 32], 'rgba(255,255,255,.9)', 5);
    if (this.flash > 0) {
      g.globalAlpha = Math.min(0.35, this.flash);
      g.fillStyle = '#fff';
      g.fillRect(v.l, v.t, v.r - v.l, v.b - v.t);
      g.globalAlpha = 1;
    }
  }
}

interface Block { x: number; w: number; b: number }

/** Drop each block with its own button when it is over the tower. */
export class Tower extends Sim {
  protected hitFx: Fx[] = ['squish', 'plop'];
  protected missFx: Fx[] = ['slide', 'moo'];
  private stack: Block[] = [{ x: 0, w: 110, b: 1 }];
  private next = this.rng.int(3);
  private swing = 0;
  private fall = 0;

  private get x() {
    return Math.sin(this.swing) * 135;
  }

  private get top() {
    return this.stack[this.stack.length - 1];
  }

  protected onPress(b: number) {
    if (this.fall > 0) return;
    if (b !== this.next) return this.miss(200, 170, 'Wrong button!', 0.45, 3);
    const off = Math.abs(this.x - this.top.x);
    this.next = this.rng.int(3);
    if (off > this.top.w * 0.72) {
      this.stack = [{ x: 0, w: 110, b: 1 }];
      return this.miss(200, 200, 'Timberrr!', 0.7, 3);
    }
    const perfect = off < 13;
    const w = perfect ? this.top.w : Math.max(44, this.top.w - off * 0.5);
    this.stack.push({ x: perfect ? this.top.x : (this.x + this.top.x) / 2, w, b });
    this.fall = 0.18;
    this.win(perfect ? 9 : 5, 200, 190, perfect ? 'Perfect!' : 'Plop!');
    if ((this.stack.length - 1) % 8 === 0) this.win(8, 200, 140, 'Sky high!', 'great');
  }

  protected step(dt: number) {
    this.fall = Math.max(0, this.fall - dt);
    this.swing += dt * (2.5 + this.level * 0.5);
  }

  cue() {
    return this.fall <= 0 && Math.abs(this.x - this.top.x) < 9 ? this.next : -1;
  }

  protected paint(k: Kit, v: View) {
    const F = 414;
    k.set({ sky: '#dcb468', ground: '#a87478', floor: F });
    k.cyl(200, F - 5, 84, 12, 'wood:#a8714a', 0);
    const shown = this.stack.slice(-6);
    shown.forEach((s, i) => {
      const y = F - 28 - i * 33 - (i === shown.length - 1 ? this.fall * 300 : 0);
      k.box(200 + s.x, y, s.w, 32, 66, i % 2 ? 'cloth:#f3e8d0' : 'cloth:#ead9b6', 0);
      k.mark(s.b, 200 + s.x, y, 9, 34);
    });
    const x = 200 + this.x;
    k.rod(v.l - 20, 62, v.r + 20, 62, 6, 'metal:#d9a32a', -30);
    k.rod(200, 62, x, 108, 1.4, 'metal:#a9acb4', -30, 0);
    k.model('hook', x, 112, 1, 0);
    k.box(x, 144, this.top.w, 36, 66, 'cloth:#f8efdc', 0);
    k.mark(this.next, x, 144, 15, 36);
    k.snack(this.hero, 46, F - 57 * 0.72, 0.72, this.mood, this.t, 30);
  }

  protected words(g: G) {
    txt(g, `${this.stack.length - 1}`, 352, 382, 40);
  }
}

/** Mash to inflate, then tie it off before it goes bang. It trembles when it is close. */
export class Balloon extends Sim {
  protected hitFx: Fx[] = ['squeak', 'zip'];
  protected missFx: Fx[] = ['burst'];
  private pumps = 0;
  private limit = 9 + this.rng.int(12);
  private rest = 0;
  private puff = 0;

  private get shaky() {
    return this.pumps >= this.limit - 4;
  }

  private fresh() {
    this.pumps = 0;
    this.limit = 9 + this.rng.int(12);
    this.rest = 0.45;
  }

  protected onPress(b: number) {
    if (this.rest > 0) return;
    if (b === 2) {
      if (this.pumps < 3) return void this.fx.push('tap');
      const brave = this.shaky;
      this.win(this.pumps + (brave ? 6 : 0), 200, 180, brave ? 'So brave!' : 'Tied!', brave ? 'great' : 'squeak');
      return this.fresh();
    }
    this.pumps++;
    this.puff = 0.1;
    this.fx.push('puff');
    if (this.pumps < this.limit) return;
    this.miss(200, 200, 'BANG!', 0.8);
    this.fresh();
  }

  protected step(dt: number) {
    this.rest = Math.max(0, this.rest - dt);
    this.puff = Math.max(0, this.puff - dt);
  }

  cue() {
    return this.rest > 0 ? -1 : this.shaky ? 2 : 0;
  }

  protected paint(k: Kit) {
    const F = 394;
    k.set({ sky: '#4a9c9a', ground: '#7c8a86', floor: F });
    const jitter = this.shaky ? Math.sin(this.t * 70) * 3.5 : 0;
    const r = 20 + this.pumps * 5 + this.puff * 50;
    k.model('pump', 200, F - 30, 1, 0, undefined, 1, 'shiny:');
    if (this.stun <= 0) {
      const y = 322 - r * 1.1;
      k.rod(200, F - 70, 200, 322, 3.4, 'metal:#c9ccd2');
      k.ball(200 + jitter, y, r, `gloss:${this.shaky ? '#d8201c' : '#e0567e'}`, 0, r * 1.1);
      k.cone(200 + jitter, 324, 7, 10, `gloss:${this.shaky ? '#d8201c' : '#e0567e'}`);
    } else for (let i = 0; i < 12; i++) {
      const d = 40 + (0.8 - this.stun) * 170;
      k.box(200 + Math.cos(i * 0.55) * d, 220 + Math.sin(i * 0.55) * d + (0.8 - this.stun) * 60, 20, 15, 2, 'gloss:#e0567e', Math.sin(i * 2.3) * 70, { rx: this.t * 7 + i, rz: i });
    }
    k.snack(this.hero, 66, F - 57 * 0.88, 0.88, this.shaky ? 'ouch' : this.mood, this.t, 24);
    k.box(139, 428, 226, 40, 12, 'cloth:#ece6da', 0);
    k.box(318, 428, 116, 40, 12, 'cloth:#ece6da', 0);
    k.label(0, 54, 428, 12, 14);
    k.label(1, 88, 428, 12, 14);
    k.label(2, 286, 428, 12, 14);
  }

  protected words(g: G) {
    txt(g, 'PUMP!', 170, 429, 21, INK, false);
    txt(g, 'TIE', 340, 429, 21, INK, false);
  }
}

const ITCHES = [[92, 210], [200, 300], [308, 210]];

/** Scratch the itch as fast as you can, wherever it jumps. That buzzing one is not an itch. */
export class Itch extends Sim {
  protected hitFx: Fx[] = ['giggle', 'laugh'];
  protected missFx: Fx[] = ['raspberry', 'sneeze'];
  private spot = this.rng.int(3);
  private left = 5;
  private bee = 0;
  private scratch = 0;

  private move() {
    this.spot = (this.spot + 1 + this.rng.int(2)) % 3;
    this.left = 3 + this.rng.int(4);
    this.bee = this.rng.next() < 0.27 ? 0.75 : 0;
    if (this.bee) this.fx.push('buzz');
  }

  protected onPress(b: number) {
    const [x, y] = ITCHES[b];
    if (this.bee > 0 && b === this.spot) {
      this.miss(x, y - 40, 'BEE!', 0.8, 6);
      return this.move();
    }
    if (this.bee > 0 || b !== this.spot) return this.miss(x, y - 40, 'Not there!', 0.3, 2);
    this.scratch = 0.09;
    this.score++;
    this.fx.push('scratch');
    if (--this.left > 0) return;
    this.win(4, x, y - 40, 'Ahhh!');
    this.move();
  }

  protected step(dt: number) {
    this.scratch = Math.max(0, this.scratch - dt);
    if (this.bee <= 0) return;
    this.bee -= dt;
    if (this.bee <= 0) this.move();
  }

  cue() {
    return this.bee > 0 ? -1 : this.spot;
  }

  protected paint(k: Kit) {
    const F = 402;
    k.set({ sky: '#e0b860', ground: '#8f9a62', floor: F });
    const wiggle = Math.sin(this.t * 30) * (this.scratch > 0 ? 5 : 0.8);
    const mood = this.stun > 0 ? 'ouch' : this.scratch > 0 || this.cheer > 0 ? 'happy' : 'idle';
    k.snack(this.hero, 200 + wiggle, F - 57 * 2.4, 2.4, mood, mood === 'happy' ? 0 : this.t, -20);
    const [x, y] = ITCHES[this.spot];
    if (this.bee > 0) k.model('bee', x, y + Math.sin(this.t * 24) * 6, 1.05, 80, { ry: 0.3, rz: Math.sin(this.t * 40) * 0.05 }, 1, 'shiny:');
    else {
      k.model('bump', x, y, 0.95 + Math.sin(this.t * 14) * 0.08, 62, undefined, 1, 'shiny:');
      if (this.scratch > 0) k.model('scratcher', x + 4, y + Math.sin(this.t * 60) * 14, 1, 84);
    }
    LANES.forEach((l, i) => k.label(i, l, 436, 16, 50));
  }

  protected words(g: G) {
    const [x, y] = ITCHES[this.spot];
    if (this.bee > 0) txt(g, 'BZZZ', x, y + 46, 20);
    else txt(g, String(this.left), 200 + (x - 200) * 1.08, y + 6, 25);
  }
}

const WALK = 12;

/** Tiptoe one, two, three, one, two, three. When Grandpa stirs, take your hands off. */
export class Snore extends Sim {
  protected hitFx: Fx[] = ['giggle', 'zip'];
  protected missFx: Fx[] = ['grumble'];
  private at = 0;
  private foot = 0;
  private state: 'asleep' | 'stirring' | 'awake' = 'asleep';
  private clock = 1.8;

  protected onPress(b: number) {
    if (this.state === 'awake') {
      this.at = 0;
      this.foot = 0;
      return this.miss(200, 200, 'CAUGHT!', 0.8, 6);
    }
    if (b !== this.foot) return void this.fx.push('squeak');
    this.foot = (this.foot + 1) % 3;
    this.score++;
    this.fx.push('tiptoe');
    if (++this.at < WALK) return;
    this.at = 0;
    this.win(9, 200, 190, 'Got a snack!');
  }

  protected step(dt: number) {
    this.clock -= dt;
    if (this.clock > 0) return;
    if (this.state === 'asleep') {
      // Sometimes he only mumbles and goes straight back to sleep.
      this.state = 'stirring';
      this.clock = Math.max(0.38, 0.5 - this.level * 0.04);
      this.fx.push('snort');
    } else if (this.state === 'stirring' && this.rng.next() < 0.75) {
      this.state = 'awake';
      this.clock = this.rng.range(0.6, 1.1);
    } else {
      this.state = 'asleep';
      this.clock = this.rng.range(1, 2.4);
      this.fx.push('snore');
    }
  }

  cue() {
    return this.state === 'asleep' ? this.foot : -1;
  }

  protected paint(k: Kit) {
    const F = 402;
    k.set({ sky: '#4a5a8c', ground: '#8a6248', floor: F, look: 'room', flags: false });
    const breath = this.state === 'asleep' ? 1 + Math.sin(this.t * 3) * 0.018 : 1;
    k.cyl(306, F - 1, 118, 3, 'cloth:#7a3440', 10);
    k.model('armchair', 306, F - 106, 1, 0);
    k.model(this.state === 'awake' ? 'grandpa-awake' : 'grandpa', 306, F - 142, 0.9, 16, { rx: this.state === 'asleep' ? 0.08 : 0, ry: this.state === 'awake' ? -0.35 : 0 }, breath);
    k.cyl(206, F - 56, 30, 6, 'wood:#a8714a', 30);
    k.cyl(206, F - 28, 4, 54, 'wood:#8a5a3a', 30);
    k.cyl(206, F - 3, 19, 5, 'wood:#8a5a3a', 30);
    k.model('plate', 206, F - 60, 0.85, 30, undefined, 1, 'shiny:');
    const x = 30 + (this.at / WALK) * 132;
    k.snack(this.hero, x, F - 57 * 0.84 - (this.at % 2) * 7, 0.84, this.state === 'awake' && this.stun <= 0 ? 'ouch' : this.mood, this.state === 'awake' ? 0 : this.t, 50, { ry: 0.55, rz: this.at % 2 ? 0.05 : -0.05 });
    LANES.forEach((l, i) => {
      const next = this.state !== 'awake' && i === this.foot;
      if (next) k.ring(k.across(l, 134), 110 + 326 * 0.866, 19, 2.4, 'glow:#fff1c8', 134, {});
      k.label(i, l, 436, next ? 16 : 13, 134);
    });
  }

  protected words(g: G) {
    const word = this.state === 'asleep' ? 'Zzz' : this.state === 'stirring' ? 'Hmm…?' : 'FREEZE!';
    txt(g, word, 200, this.state === 'asleep' ? 112 + Math.sin(this.t * 3) * 4 : 112, this.state === 'awake' ? 44 : 32, this.state === 'awake' ? BTN[0] : '#fff');
  }
}
