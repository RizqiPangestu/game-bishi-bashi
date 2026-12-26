import { audio, play, withBus } from './audio.ts';
import { SONGS, type Player, type Song } from './songs.ts';

/** Partials are [times the pitch, loudness]. A plucked note dies away; the others are held. */
interface Voice {
  wave: OscillatorType;
  partials: [number, number][];
  vol: number;
  cutoff: number;
  plucked?: number;
  /** Vibrato: speed, and depth as a share of the pitch. */
  shake?: [number, number];
  /** Starts this many times too low or high, and slides in. */
  scoop?: number;
}

const BAND: Record<Player, Voice> = {
  kazoo: { wave: 'sawtooth', partials: [[1, 1], [2.01, 0.4]], vol: 0.13, cutoff: 1900, shake: [7, 0.018], scoop: 0.88 },
  tuba: { wave: 'triangle', partials: [[1, 1], [2, 0.35]], vol: 0.36, cutoff: 700, plucked: 0.34, scoop: 0.92 },
  xylo: { wave: 'sine', partials: [[1, 1], [4, 0.35]], vol: 0.24, cutoff: 6000, plucked: 0.22 },
  pluck: { wave: 'sawtooth', partials: [[1, 1]], vol: 0.15, cutoff: 1500, plucked: 0.24 },
  accordion: { wave: 'square', partials: [[1, 0.6], [1.008, 0.6]], vol: 0.055, cutoff: 1700 },
  whistle: { wave: 'sine', partials: [[2, 1]], vol: 0.16, cutoff: 6000, shake: [6, 0.014], scoop: 0.93 },
  gong: { wave: 'sine', partials: [[1, 1], [2.76, 0.4], [5.4, 0.18]], vol: 0.2, cutoff: 7000, plucked: 1.5 },
  organ: { wave: 'sine', partials: [[1, 1], [2, 0.6], [3, 0.35]], vol: 0.09, cutoff: 5000, shake: [6, 0.006] },
  chip: { wave: 'square', partials: [[1, 1]], vol: 0.075, cutoff: 4500, plucked: 0.2 },
  theremin: { wave: 'sine', partials: [[1, 1], [2, 0.15]], vol: 0.2, cutoff: 4000, shake: [6.5, 0.035], scoop: 0.8 },
  brass: { wave: 'sawtooth', partials: [[1, 1], [1.005, 0.7]], vol: 0.085, cutoff: 1500, scoop: 0.95 },
  bassoon: { wave: 'sawtooth', partials: [[1, 1]], vol: 0.2, cutoff: 620, plucked: 0.26, scoop: 0.95 },
  duck: { wave: 'sawtooth', partials: [[1, 1], [2, 0.5]], vol: 0.13, cutoff: 1300, plucked: 0.17, scoop: 1.4 },
  bell: { wave: 'sine', partials: [[2, 1], [6, 0.25]], vol: 0.18, cutoff: 7000, plucked: 1 },
  slap: { wave: 'triangle', partials: [[1, 1], [3, 0.3]], vol: 0.32, cutoff: 1100, plucked: 0.2, scoop: 1.15 },
};

let song: Song | null = null;
let playing = '';
let bus: GainNode | null = null;
let step = 0;
let next = 0;
let pace = 1;
let delay = 0;
let volume = 1;
/** Semitones up, for the last seconds. */
let lift = 0;

export interface MusicOptions { pace?: number; delay?: number; volume?: number }

/** Plays a song from SONGS on a loop, or stops with ''. Asking for the song that's already on changes nothing. */
export function music(id: string, o: MusicOptions = {}) {
  const key = id && `${id}|${o.volume ?? 1}`;
  if (key === playing) return;
  playing = key;
  const ac = audio();
  if (bus && ac) {
    // Notes are queued a little ahead: fade the old song's own channel, so they stop with it.
    const old = bus;
    old.gain.setTargetAtTime(0, ac.currentTime, 0.02);
    setTimeout(() => old.disconnect(), 250);
  }
  bus = null;
  song = SONGS[id] ?? null;
  step = 0;
  next = 0;
  lift = 0;
  pace = song?.steady ? (o.pace ?? 1) : Math.min(o.pace ?? 1, 1.3);
  delay = o.delay ?? 0;
  volume = o.volume ?? 1;
  if (ac?.state === 'running') next = ac.currentTime + delay;
}

/** Faster and higher, for the last seconds. */
export function rush() {
  if (!song || song.steady) return;
  pace *= 1.3;
  lift = 2;
}

function note(ac: AudioContext, to: AudioNode, who: Player, pitch: number, at: number, held: number, loud = 1) {
  const v = BAND[who];
  const freq = 440 * 2 ** ((pitch + lift - 69) / 12);
  const len = v.plucked ?? Math.max(0.07, held * 0.92);
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  f.frequency.value = v.cutoff;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(v.vol * loud, at + 0.012);
  if (!v.plucked) g.gain.setValueAtTime(v.vol * loud, at + len * 0.75);
  g.gain.exponentialRampToValueAtTime(0.0008, at + len);
  f.connect(g).connect(to);
  for (const [times, amount] of v.partials) {
    const o = ac.createOscillator();
    const part = ac.createGain();
    o.type = v.wave;
    o.frequency.setValueAtTime(freq * times * (v.scoop ?? 1), at);
    if (v.scoop) o.frequency.exponentialRampToValueAtTime(freq * times, at + 0.07);
    if (v.shake) {
      const lfo = ac.createOscillator();
      const depth = ac.createGain();
      lfo.frequency.value = v.shake[0];
      depth.gain.value = freq * times * v.shake[1];
      lfo.connect(depth).connect(o.frequency);
      lfo.start(at);
      lfo.stop(at + len + 0.02);
    }
    part.gain.value = amount;
    o.connect(part).connect(f);
    o.start(at);
    o.stop(at + len + 0.02);
  }
}

/** MIDI pitch of a scale note, counted from 1 and carrying on into the next octaves. */
function pitchOf(s: Song, n: number) {
  const size = s.scale.length;
  const i = n - 1;
  return s.root + s.scale[((i % size) + size) % size] + Math.floor(i / size) * 12;
}

const DRUMS = { k: 'kick', s: 'snare', h: 'hat', c: 'clap', w: 'wood', b: 'cowbell', t: 'tom' } as const;

function schedule(ac: AudioContext, to: AudioNode, s: Song, at: number, length: number) {
  const size = s.tune[0].length;
  const bar = Math.floor(step / size);
  const i = step % size;
  const cycle = bar % s.tune.length;
  const chord = s.chords[bar % s.chords.length];
  const c = s.tune[cycle][i];
  const n = c >= '1' && c <= '9' ? Number(c) : c >= 'a' && c <= 'g' ? c.charCodeAt(0) - 96 - s.scale.length : null;
  if (n !== null) {
    let hold = 1;
    while (s.tune[cycle][i + hold] === '-') hold++;
    note(ac, to, s.lead, pitchOf(s, n), at, hold * length);
  }
  const l = s.low[bar % s.low.length][i];
  if (l !== '.') note(ac, to, s.bass, pitchOf(s, chord) - 24 + (l === '5' ? 7 : l === '8' ? 12 : 0), at, length);
  if (s.comp && s.chop?.[i] === 'x') {
    for (const k of [0, 2, 4]) note(ac, to, s.comp, pitchOf(s, chord + k) - 12, at, length * 0.7, 0.55);
  }
  const d = s.drums[bar % s.drums.length][i];
  withBus(to, () => {
    if (d in DRUMS) play(DRUMS[d as keyof typeof DRUMS], at);
    for (const [b, k, sound] of s.gags ?? []) if (b === cycle && k === i) play(sound, at);
  });
}

setInterval(() => {
  const ac = audio();
  if (!ac || !song || ac.state !== 'running') return;
  if (!bus) {
    bus = ac.createGain();
    bus.gain.value = 0.5 * volume;
    bus.connect(musicOut(ac));
  }
  if (!next) next = ac.currentTime + delay;
  const now = ac.currentTime;
  while (next < now + 0.2) {
    const length = 60 / (song.bpm * pace * song.div);
    // After a stall, skip what was missed instead of playing it all at once.
    if (next >= now - 0.02) schedule(ac, bus, song, Math.max(next, now), length);
    step++;
    next += length;
  }
}, 40);

/* ---------------------------------------------------------------- on and off, apart from the sound effects */

let off = localStorage.getItem('snackrumble.nomusic') === '1';
let gate: GainNode | null = null;

function musicOut(ac: AudioContext) {
  if (!gate) {
    gate = ac.createGain();
    gate.gain.value = off ? 0 : 1;
    withBus(null, (master) => gate!.connect(master));
  }
  return gate;
}

export const isMusicOff = () => off;
export function toggleMusic() {
  off = !off;
  localStorage.setItem('snackrumble.nomusic', off ? '1' : '0');
  if (gate) gate.gain.value = off ? 0 : 1;
}
