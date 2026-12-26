import { BTN, LANES, type View } from '../art.ts';
import type { Kit } from '../kit.ts';
import { Sim, type Fx } from './sim.ts';

/** Thread the pieces onto the skewer in the order shown. */
export class Skewer extends Sim {
  protected hitFx: Fx[] = ['squish', 'plop'];
  protected missFx: Fx[] = ['splat', 'burp'];
  private order: number[] = this.fresh();
  private at = 0;

  private fresh() {
    return Array.from({ length: 5 }, () => this.rng.int(3));
  }

  protected onPress(b: number) {
    if (b !== this.order[this.at]) return this.miss(200, 150, 'Wrong bit!', 0.6);
    this.at++;
    if (this.at < 5) return this.win(3, 40 + this.at * 60, 190);
    this.win(8, 200, 170, 'Order up!', 'great');
    this.order = this.fresh();
    this.at = 0;
  }

  protected step() {}

  cue() {
    return this.order[this.at];
  }

  protected paint(k: Kit) {
    const F = 412;
    k.set({ sky: '#e08a5a', ground: '#a07a68', floor: F });
    k.box(200, 330, 430, 170, 40, 'wood:#a8714a', -120);
    k.snack(this.hero, 200, 176, 1.12, this.mood, this.t, -170);
    k.box(200, 330, 372, 66, 96, 'metal:#5b5d66', 0);
    k.box(200, 296, 356, 5, 84, '#1c1718', 0);
    for (let i = 0; i < 22; i++) {
      const heat = 0.5 + Math.sin(this.t * 3 + i * 2.1) * 0.5;
      k.ball(36 + (i % 11) * 33, 293, 13, heat > 0.45 ? 'glow:#ff6a24' : 'cloth:#4a2a22', i < 11 ? -16 : 16, 8, 11);
    }
    for (let i = 0; i < 19; i++) k.rod(30 + i * 19, 282, 30 + i * 19, 282, 1.6, 'metal:#a9acb4', -40, 44);
    for (const x of [40, 360]) k.rod(x, 362, x, F, 6, 'metal:#5b5d66', 20);
    k.rod(18, 240, 378, 240, 3.2, 'wood:#e8c898', 54);
    this.order.forEach((b, i) => {
      const x = 70 + i * 65;
      const next = i === this.at;
      if (next) k.ring(x, 240, 35, 2.6, 'glow:#fff1c8', 58, {});
      k.model(['pepper', 'corn', 'fishcake'][b], x, 240, next ? 1.12 + Math.sin(this.t * 9) * 0.04 : 0.95, 54, { ry: 0.25 }, 1, 'shiny:');
      if (i < this.at) k.ball(x, 208, 6, 'glow:#8dffa4', 60);
    });
  }
}

/** Chomp left, right, left, right, and swallow before your cheeks burst. */
export class Cracker extends Sim {
  protected hitFx: Fx[] = ['chomp', 'crunch'];
  protected missFx: Fx[] = ['raspberry', 'burp'];
  private last = 2;
  private mouth = 0;
  private bites = 0;
  private size = 10;

  protected onPress(b: number) {
    const full = this.mouth >= 6;
    if (b === 1) {
      if (!full) return void this.fx.push('tap');
      this.mouth = 0;
      return this.win(6, 200, 260, 'Gulp!', 'gulp');
    }
    if (full) return this.miss(200, 260, 'Mouth full!', 0.6);
    if (b === this.last) return void this.fx.push('tap');
    this.last = b;
    this.mouth++;
    this.score++;
    this.fx.push('crunch');
    if (++this.bites >= this.size) {
      this.bites = 0;
      this.win(5, 200, 130, 'All gone!', 'great');
    }
  }

  protected step() {}

  cue() {
    return this.mouth >= 6 ? 1 : this.last === 0 ? 2 : 0;
  }

  protected paint(k: Kit, v: View) {
    const F = 398;
    k.set({ sky: '#6fb7d8', ground: '#86a860', floor: F, look: 'grass' });
    k.rod(v.l - 20, 100, v.r + 20, 100, 4.5, 'wood:#b98a5c');
    const sway = Math.sin(this.t * 3) * 14;
    k.rod(200, 100, 200 + sway, 146, 1.2, 'cloth:#efe6d2');
    k.model('cracker', 200 + sway, 176, 1.05 * (1 - this.bites / (this.size * 1.4)), 0, { rz: sway * 0.02, ry: 0.35 });
    const lean = this.last === 0 ? -26 : 26;
    k.snack(this.hero, 200 + lean, 322, 1.25 + this.mouth * 0.012, this.stun > 0 ? 'ouch' : 'chew', this.t, 0, { rz: lean * 0.004 });
    for (let i = 0; i < 6; i++) k.ball(125 + i * 30, 432, 9, i < this.mouth ? `gloss:${BTN[0]}` : 'gloss:#efeae0', 40);
    const c = this.cue();
    k.mark(c, [50, 350, 350][c], c === 1 ? 372 : 300, 27 + Math.sin(this.t * 14) * 3, 30);
  }
}

interface Row { y: number; parcel: number; holes: number[]; hit: boolean }

/** Three lanes: collect the parcels, miss the potholes. */
export class Delivery extends Sim {
  protected shoutAt = 442;
  protected hitFx: Fx[] = ['honk', 'toot'];
  protected missFx: Fx[] = ['boing', 'sproing'];
  private lane = 1;
  private x = 200;
  private rows: Row[] = [];
  private wait = 0;
  private road = 0;

  protected onPress(b: number) {
    this.lane = b;
    this.fx.push('tap');
  }

  protected step(dt: number) {
    const speed = 300 + this.level * 130;
    this.road = (this.road + speed * dt) % 80;
    this.x += (LANES[this.lane] - this.x) * Math.min(1, dt * 18);
    this.wait -= dt;
    if (this.wait <= 0) {
      const parcel = this.rng.int(3);
      const holes = [0, 1, 2].filter((l) => l !== parcel && this.rng.next() < 0.6);
      this.rows.push({ y: 20, parcel, holes, hit: false });
      this.wait = Math.max(0.5, 0.85 - this.level * 0.18);
    }
    for (const r of this.rows) {
      r.y += speed * dt;
      if (r.hit || r.y < 335) continue;
      r.hit = true;
      if (r.parcel === this.lane && this.stun <= 0) {
        this.win(6, LANES[this.lane], 290);
        r.parcel = -1;
      } else if (r.holes.includes(this.lane)) this.miss(LANES[this.lane], 290, 'Bump!', 0.35, 3);
    }
    this.rows = this.rows.filter((r) => r.y < 620);
  }

  cue() {
    const next = this.rows.find((r) => !r.hit);
    return next && next.parcel !== this.lane ? next.parcel : -1;
  }

  protected paint(k: Kit) {
    const F = 404;
    k.set({ sky: '#7fc0e6', ground: '#7fa056', floor: F, eye: 20, look: 'road' });
    // Rows come towards you; the scooter is where z = 0.
    const far = (y: number) => (y - 345) * 6;
    for (let y = -40 + this.road; y < 520; y += 80) {
      for (const x of [140, 260]) k.box(x, F - 1, 7, 2, 190, '#e9e4d6', far(y));
    }
    for (let i = 0; i < 9; i++) {
      const y = -10 + ((this.road + i * 80) % 400);
      const z = far(y);
      if (z > 260) continue;
      for (const d of [-1, 1]) k.model('tree', 200 + d * (292 + ((i * 53) % 90)), F, 1.2 + (i % 3) * 0.22, z, { ry: i * 1.3 });
    }
    for (const d of [-1, 1]) for (let y = -40 + this.road; y < 460; y += 40) k.box(200 + d * 190, F - 7, 10, 14, 234, Math.round((y - this.road) / 40) % 2 ? '#c23a2c' : '#ece7da', far(y));
    for (const r of this.rows) {
      const z = far(r.y);
      if (z > 420) continue;
      for (const l of r.holes) {
        k.cyl(LANES[l], F - 1.4, 50, 2, 'cloth:#4a4650', z);
        k.cyl(LANES[l], F - 2, 42, 3, 'cloth:#0c090c', z);
        k.ring(LANES[l], F - 2, 45, 5, 'cloth:#a8a2a4', z);
        k.cyl(LANES[l] + 4, F - 3, 27, 2, 'gloss:#4f86ac', z + 6);
      }
      if (r.parcel >= 0) k.model('parcel', LANES[r.parcel], F - 32, 1.15, z, { ry: 0.3 });
    }
    const lean = (LANES[this.lane] - this.x) * 0.006;
    const bump = this.stun > 0 ? Math.sin(this.t * 50) * 3 : Math.sin(this.t * 30) * 0.7;
    k.model('scooter', this.x, 346 + bump, 0.95, 0, { rz: lean }, 1, 'shiny:');
    k.snack(this.hero, this.x, 288 + bump, 0.8, this.mood === 'idle' ? 'away' : this.mood, this.t, -8, { rz: lean });
  }
}

interface Visitor { thief: boolean; age: number; life: number; bonked: boolean }

/** Bonk the snack thieves. Leave the cats alone. */
export class Bonk extends Sim {
  protected hitFx: Fx[] = ['bonk', 'rimshot'];
  protected missFx: Fx[] = ['meow'];
  private spots: (Visitor | null)[] = [null, null, null];
  private wait = 0.2;
  private swing = [0, 0, 0];

  protected onPress(b: number) {
    this.swing[b] = 0.16;
    const v = this.spots[b];
    if (!v || v.bonked) {
      this.stun = 0.18;
      this.score = Math.max(0, this.score - 1);
      return void this.fx.push('tap');
    }
    v.bonked = true;
    v.age = v.life - 0.22;
    if (v.thief) this.win(8, LANES[b], 210, 'Bonk!');
    else this.miss(LANES[b], 210, 'Not the cat!', 0.7, 8);
  }

  protected step(dt: number) {
    for (let i = 0; i < 3; i++) {
      this.swing[i] = Math.max(0, this.swing[i] - dt);
      const v = this.spots[i];
      if (v && (v.age += dt) >= v.life) this.spots[i] = null;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = Math.max(0.32, 0.62 - this.level * 0.14) * this.rng.range(0.8, 1.2);
    const spot = this.rng.int(3);
    const thief = this.rng.next() < 0.72;
    if (this.spots[spot]) return;
    this.spots[spot] = { thief, age: 0, life: Math.max(0.7, 1.15 - this.level * 0.2), bonked: false };
  }

  cue() {
    return this.spots.findIndex((v) => v && v.thief && !v.bonked && v.age > 0.1);
  }

  protected paint(k: Kit) {
    const F = 402;
    k.set({ sky: '#e3b45c', ground: '#b98a68', floor: F });
    k.onStand(this.hero, 200, 150, 0.82, this.mood, this.t, -190, F);
    LANES.forEach((x, i) => {
      const c = this.spots[i];
      if (c) {
        const up = Math.min(1, c.age * 9, Math.max(0, (c.life - c.age) * 9));
        const hit = c.bonked ? 0.7 : 1;
        k.model(c.thief ? 'rat' : 'cat', x, 372 - up * 98 * hit, 0.98, 0, { rz: c.bonked ? Math.sin(this.t * 40) * 0.16 : Math.sin(this.t * 3 + i) * 0.04 }, Math.max(0.05, up * hit));
      }
      k.model('crate', x, 366, 1, 18);
      k.label(i, x, 436, 15, 60);
      if (this.swing[i] > 0) k.model('mallet', x + 8, 208 + (0.16 - this.swing[i]) * 160, 1, 46, { rz: -0.5 - this.swing[i] * 5 });
    });
  }
}

interface Glass { fill: number; target: number; speed: number; done: boolean; delay: number }

/** Three glasses, three taps: stop each pour right on its line. */
export class Pour extends Sim {
  protected hitFx: Fx[] = ['glug', 'plop'];
  protected missFx: Fx[] = ['splat', 'hiccup'];
  private glasses: Glass[] = this.fresh();
  private rest = 0;

  private fresh(): Glass[] {
    const delays = this.rng.shuffle([0, 0.45, 0.9]);
    return delays.map((delay) => ({
      fill: 0, done: false, delay,
      target: this.rng.range(0.55, 0.85),
      speed: this.rng.range(0.42, 0.62) * (1 + this.level * 0.3),
    }));
  }

  protected onPress(b: number) {
    const c = this.glasses[b];
    if (c.done || c.delay > 0) return;
    c.done = true;
    const off = Math.abs(c.fill - c.target);
    if (off < 0.035) this.win(12, LANES[b], 200, 'Perfect!', 'great');
    else if (off < 0.09) this.win(7, LANES[b], 200, 'Good!');
    else if (off < 0.18) this.win(2, LANES[b], 200, 'Meh', 'tap');
    else this.miss(LANES[b], 200, 'Too soon!', 0.2);
  }

  protected step(dt: number) {
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) this.glasses = this.fresh();
      return;
    }
    this.glasses.forEach((c, i) => {
      if (c.done) return;
      if (c.delay > 0) return void (c.delay -= dt);
      c.fill += c.speed * dt;
      if (c.fill >= 1.05) {
        c.done = true;
        this.miss(LANES[i], 200, 'Spill!', 0.2);
      }
    });
    if (this.glasses.every((c) => c.done)) this.rest = 0.6;
  }

  cue() {
    return this.rest > 0 ? -1 : this.glasses.findIndex((c) => !c.done && c.fill >= c.target - 0.01);
  }

  protected paint(k: Kit, v: View) {
    const F = 446;
    k.set({ sky: '#58a89c', ground: '#a0785e', floor: F });
    k.box(200, 418, 440, 28, 150, 'wood:#b07a4e', 10);
    k.rod(v.l - 20, 150, v.r + 20, 150, 8, 'metal:#d3b05c', -30);
    k.snack(this.hero, 200, 104, 0.62, this.mood, this.t, -30);
    this.glasses.forEach((c, i) => {
      const x = LANES[i];
      const h = 170;
      const f = Math.min(1, c.fill) * h;
      k.model('tap', x, 164, 0.9, 0, undefined, 1, 'shiny:');
      if (!c.done && c.delay <= 0) k.rod(x, 186, x + Math.sin(this.t * 30) * 0.8, 404 - f, 4.6, 'gloss:#a8551e');
      if (f > 1) {
        k.cyl(x, 402 - f / 2, 38, f, 'gloss:#9a4a18');
        k.cyl(x, 402 - f, 38, Math.min(8, f), 'cloth:#f0dcb8');
        for (let b = 0; b < 7; b++) k.ball(x + Math.cos(b * 0.9 + i) * 25, 399 - f, 7, 'cloth:#f6e8cc', Math.sin(b * 0.9 + i) * 25, 4);
      }
      k.cyl(x, 402 - h / 2, 42, h, 'glass:#e8f6ff');
      k.ring(x, 402 - h, 42, 1.7, 'gloss:#f2fbff');
      k.cyl(x, 402, 42, 5, 'gloss:#cfe4ec');
      k.ring(x, 402 - c.target * h, 45, 3, 'glow:#ffffff');
      k.label(i, x, 438, 14, 92);
    });
  }
}
