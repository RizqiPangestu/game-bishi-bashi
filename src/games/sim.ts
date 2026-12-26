import type { Rng } from '../rng.ts';
import { BTN, cameo, star, txt, type G, type Mood, type View } from '../art.ts';
import type { Kit } from '../kit.ts';

export type Fx = 'good' | 'great' | 'bad' | 'tap' | 'b0' | 'b1' | 'b2'
  | 'boing' | 'splat' | 'squish' | 'crunch' | 'gulp' | 'raspberry' | 'honk' | 'bonk' | 'meow' | 'glug' | 'cluck' | 'pop'
  | 'whistle' | 'slide' | 'squeak' | 'shutter' | 'burst' | 'puff' | 'giggle' | 'scratch' | 'buzz'
  | 'snore' | 'snort' | 'grumble' | 'tiptoe' | 'goat' | 'coo'
  | 'quack' | 'moo' | 'burp' | 'hiccup' | 'sneeze' | 'toot' | 'twang' | 'sproing' | 'plop' | 'zip' | 'ribbit' | 'yelp' | 'chomp'
  | 'kiss' | 'ding' | 'laugh' | 'cheer' | 'aww' | 'rimshot' | 'yodel';

/** Which noise plays never changes the game, so it doesn't use the round's own random numbers. */
const any = (list: Fx[]) => list[Math.floor(Math.random() * list.length)];
interface Bit { x: number; y: number; vx: number; vy: number; age: number; color: string; star: boolean }
interface Pop { text: string; age: number; color: string; good: boolean }

/** One player's run of a minigame. It has no clock, input or screen of its own, so tests can play it too. */
export abstract class Sim {
  score = 0;
  t = 0;
  /** While above 0 the player is dazed and presses don't count. */
  stun = 0;
  cheer = 0;
  /** The last seconds of a round: everything won or lost counts double. */
  frenzy = false;
  /** Each game's own silly noises for getting it right and wrong. */
  protected hitFx: Fx[] = ['good'];
  protected missFx: Fx[] = ['bad'];
  /** Good ones in a row. The crowd notices. */
  private roll = 0;
  /** Set by a mistake, for the screen to shake once. */
  jolt = false;
  readonly fx: Fx[] = [];
  readonly rng: Rng;
  /** 0 is the first round; higher is faster. */
  readonly level: number;
  readonly hero: number;
  /** Where words of praise and blame go: a strip this game leaves empty, so they never cover the action. */
  protected shoutAt = 26;
  private pop: Pop | null = null;
  private bits: Bit[] = [];

  constructor(rng: Rng, level: number, hero: number) {
    this.rng = rng;
    this.level = level;
    this.hero = hero;
  }

  protected abstract onPress(b: number): void;
  protected abstract step(dt: number): void;
  /** Puts the models on the 3D stage. */
  protected abstract paint(k: Kit, v: View): void;
  /** Draws words and thin lines on top. */
  protected words(_g: G, _v: View) {}
  /** The button a perfect player would press right now, or -1 for none. Drives the demo and the tests. */
  abstract cue(): number;

  press(b: number) {
    if (this.stun <= 0) this.onPress(b);
  }

  tick(dt: number) {
    this.t += dt;
    this.stun = Math.max(0, this.stun - dt);
    this.cheer = Math.max(0, this.cheer - dt);
    if (this.pop && (this.pop.age += dt) >= 0.8) this.pop = null;
    for (const b of this.bits) {
      b.age += dt;
      b.vy += 620 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.age < 0.6);
    this.step(dt);
  }

  /** `guest` is who is passing by, and how far along they are. */
  draw(k: Kit, g: G, v: View, guest?: { kind: number; done: number }) {
    k.begin(g, v);
    this.paint(k, v);
    if (guest) cameo(k, v, guest.kind, guest.done);
    k.end();
    this.words(g, v);
    for (const b of this.bits) {
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.age * 9 + b.vx);
      if (b.star) star(g, 0, 0, 7, b.color, 1.5);
      else {
        g.fillStyle = b.color;
        g.fillRect(-5, -3 * Math.cos(b.age * 14), 10, 6 * Math.cos(b.age * 14));
      }
      g.restore();
    }
    const p = this.pop;
    if (!p) return;
    g.save();
    g.globalAlpha = Math.min(1, (0.8 - p.age) * 4);
    g.translate(200, this.shoutAt);
    g.rotate(p.good ? -0.03 : 0.03);
    // Lands too big, then settles.
    const big = 1 + Math.max(0, 0.12 - p.age) * 3;
    g.scale(big, big);
    g.save();
    g.scale(Math.max(1.5, p.text.length / 3.4), 1);
    star(g, 0, 0, 24, p.good ? '#ff7a1a' : '#8a3fd0', 2.5, 11, 0.76, p.age);
    g.restore();
    txt(g, p.text, 0, 0, 19, p.color);
    g.restore();
  }

  get mood(): Mood {
    return this.stun > 0 ? 'ouch' : this.cheer > 0 ? 'happy' : 'idle';
  }

  protected win(points: number, x: number, y: number, word = '', fx: Fx = any(this.hitFx)) {
    if (++this.roll % 8 === 0) this.fx.push(any(['cheer', 'yodel']));
    if (this.frenzy) points *= 2;
    this.score += points;
    this.cheer = 0.45;
    this.fx.push(fx);
    this.pop = { text: word || `+${points}`, age: 0, color: '#fff', good: true };
    this.burst(x, y, fx === 'great' ? 12 : 5, false);
  }

  protected miss(x: number, y: number, word = 'Oops!', stun = 0.5, lose = 0) {
    this.score = Math.max(0, this.score - lose * (this.frenzy ? 2 : 1));
    this.stun = stun;
    this.jolt = true;
    this.fx.push(any(this.missFx));
    if (this.roll >= 5) this.fx.push('aww');
    else if (Math.random() < 0.2) this.fx.push('laugh');
    this.roll = 0;
    this.pop = { text: word, age: 0, color: '#ffe14a', good: false };
    this.burst(x, y, 4, true);
  }

  /** Confetti or stars. Only for show, so it doesn't use the round's own random numbers. */
  private burst(x: number, y: number, n: number, stars: boolean) {
    for (let i = 0; i < n && this.bits.length < 60; i++) {
      this.bits.push({
        x, y, age: 0, star: stars, vx: (Math.random() - 0.5) * 420, vy: -120 - Math.random() * 260,
        color: stars ? '#ffd83a' : [...BTN, '#ff86b8', '#4fd08a'][i % 5],
      });
    }
  }
}
