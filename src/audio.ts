import type { Fx } from './games/sim.ts';

/** All sound is made in code. Browsers only allow it after a tap or key press, so `unlock` runs on each one. */
let ac: AudioContext | null = null;
let out: GainNode;
let muted = localStorage.getItem('snackrumble.mute') === '1';
/** Where sounds go: straight out, or into a song's own channel while it plays. */
let bus: AudioNode;
let hiss: AudioBuffer | null = null;

export function unlock() {
  if (!ac) {
    ac = new AudioContext();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.5;
    // Everything at once can get loud. This keeps it from crackling.
    const limit = ac.createDynamicsCompressor();
    out.connect(limit).connect(ac.destination);
    bus = out;
  }
  if (ac.state !== 'running') void ac.resume();
}

export const audio = () => ac;

/** Sends the sounds made in `run` into another channel. With null, they go straight out. */
export function withBus(to: AudioNode | null, run: (to: AudioNode) => void) {
  const before = bus;
  bus = to ?? out;
  run(bus);
  bus = before;
}

// Silence while the page is in the background, and carry on where it was after.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void ac?.suspend();
  else void ac?.resume();
});

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('snackrumble.mute', muted ? '1' : '0');
  if (ac) out.gain.value = muted ? 0 : 0.5;
}

function tone(freq: number, at: number, len: number, type: OscillatorType, vol: number, slide = 1) {
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  o.frequency.exponentialRampToValueAtTime(freq * slide, at + len);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(g).connect(bus);
  o.start(at);
  o.stop(at + len);
}

/** A burst of hiss through a filter: crunches, splats, pops and puffs. */
function noise(at: number, len: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass') {
  if (!ac) return;
  if (!hiss) {
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  s.buffer = hiss;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  s.connect(f).connect(g).connect(bus);
  s.start(at, Math.random() * 0.5, len);
}

/** A wobbly voice: the pitch goes through `notes` while it shakes `rate` times a second. */
function voice(at: number, len: number, notes: number[], rate: number, depth: number, vol: number, type: OscillatorType = 'sawtooth') {
  if (!ac) return;
  const o = ac.createOscillator();
  const lfo = ac.createOscillator();
  const amount = ac.createGain();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  o.type = type;
  notes.forEach((n, i) => i ? o.frequency.linearRampToValueAtTime(n, at + (len * i) / (notes.length - 1)) : o.frequency.setValueAtTime(n, at));
  lfo.frequency.value = rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(o.frequency);
  f.type = 'lowpass';
  f.frequency.value = 1500;
  g.gain.setValueAtTime(0.001, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.02);
  g.gain.setValueAtTime(vol, at + len * 0.7);
  g.gain.linearRampToValueAtTime(0.001, at + len);
  o.connect(f).connect(g).connect(bus);
  for (const n of [o, lfo]) {
    n.start(at);
    n.stop(at + len);
  }
}

export type Sound = Fx | 'click' | 'count' | 'go' | 'end' | 'trombone' | 'fanfare' | 'doorbell'
  | 'kick' | 'snare' | 'hat' | 'clap' | 'wood' | 'cowbell' | 'tom';

/** `at` is a time on the audio clock, for music. Without it, the sound plays now. */
export function play(s: Sound, at?: number) {
  if (!ac || ac.state !== 'running') return;
  const t = at ?? ac.currentTime;
  // A little off-key every time, so mashing never sounds like a machine.
  const k = 0.88 + Math.random() * 0.28;
  const run = (notes: number[], gap: number, type: OscillatorType = 'square') =>
    notes.forEach((n, i) => tone(n, t + i * gap, gap * 1.8, type, 0.14));
  switch (s) {
    case 'good': return tone(660, t, 0.1, 'square', 0.13, 1.5);
    case 'great': return run([660, 880, 1320], 0.06);
    case 'bad': return tone(190, t, 0.32, 'sawtooth', 0.2, 0.45);
    case 'tap': return tone(320, t, 0.05, 'triangle', 0.2, 0.7);
    case 'b0': return tone(392, t, 0.3, 'triangle', 0.4, 0.98);
    case 'b1': return tone(523, t, 0.3, 'triangle', 0.4, 0.98);
    case 'b2': return tone(698, t, 0.3, 'triangle', 0.4, 0.98);
    case 'boing': return voice(t, 0.38, [150 * k, 420 * k, 260 * k], 19, 60, 0.25, 'triangle');
    case 'splat': noise(t, 0.22, 700, 0.6); return tone(150 * k, t, 0.2, 'sine', 0.4, 0.4);
    case 'squish': noise(t, 0.07, 1600, 0.3); return tone(260 * k, t, 0.11, 'sine', 0.35, 2.2);
    case 'crunch': return [0, 0.035, 0.07].forEach((d) => noise(t + d, 0.04, 2600 * k, 0.5, 'bandpass'));
    case 'gulp': tone(420, t, 0.12, 'sine', 0.4, 0.4); return tone(170, t + 0.13, 0.14, 'sine', 0.45, 2.4);
    case 'raspberry': return voice(t, 0.5, [105 * k, 85 * k, 62 * k], 31, 34, 0.34);
    case 'honk': tone(370 * k, t, 0.11, 'sawtooth', 0.16, 0.95); return tone(466 * k, t + 0.1, 0.16, 'sawtooth', 0.16, 0.92);
    case 'bonk': noise(t, 0.03, 2200, 0.4); return tone(720 * k, t, 0.13, 'sine', 0.45, 0.5);
    case 'meow': return voice(t, 0.5, [430 * k, 820 * k, 390 * k], 9, 24, 0.24);
    case 'glug': return [0, 0.08, 0.16].forEach((d, i) => tone((230 + i * 70) * k, t + d, 0.07, 'sine', 0.4, 1.6));
    case 'cluck': return [0, 0.1, 0.2, 0.34].forEach((d, i) => voice(t + d, i === 3 ? 0.2 : 0.07, [600 * k, (i === 3 ? 1150 : 480) * k], 40, 40, 0.24));
    case 'pop': return tone(300 * k, t, 0.07, 'sine', 0.5, 3.2);
    case 'whistle': return tone(620 * k, t, 0.24, 'sine', 0.22, 1.9);
    case 'slide': return tone(1300 * k, t, 0.6, 'sine', 0.25, 0.14);
    case 'squeak': return tone(950 * k, t, 0.09, 'sine', 0.22, 1.7);
    case 'shutter': noise(t, 0.03, 4000, 0.5, 'highpass'); noise(t + 0.07, 0.04, 3000, 0.4, 'highpass'); return run([880, 1175], 0.07);
    case 'burst': noise(t, 0.3, 3200, 0.9); return voice(t + 0.12, 0.8, [760, 520, 900, 180], 26, 90, 0.2);
    case 'puff': noise(t, 0.09, 1100 * k, 0.4, 'bandpass'); return tone(240 * k, t, 0.09, 'sine', 0.2, 1.5);
    case 'giggle': return [0, 0.08, 0.16, 0.24].forEach((d, i) => voice(t + d, 0.07, [(820 - i * 60) * k, (640 - i * 50) * k], 30, 20, 0.2, 'triangle'));
    case 'scratch': return noise(t, 0.06, 3400 * k, 0.4, 'bandpass');
    case 'buzz': return voice(t, 0.55, [210, 260, 200], 28, 22, 0.16);
    case 'snore': noise(t, 0.6, 320, 0.4); return voice(t, 0.6, [62, 88, 58], 24, 18, 0.22);
    case 'snort': return voice(t, 0.24, [90, 190], 38, 40, 0.3);
    case 'grumble': return voice(t, 0.6, [170, 130, 190, 90], 13, 28, 0.32);
    case 'tiptoe': return tone(780 * k, t, 0.05, 'triangle', 0.25, 0.8);
    case 'goat': return voice(t, 0.85, [430, 470, 380], 15, 70, 0.3);
    case 'coo': voice(t, 0.3, [330, 420, 340], 24, 26, 0.25, 'triangle'); noise(t + 0.55, 0.2, 700, 0.6); return tone(150, t + 0.55, 0.2, 'sine', 0.4, 0.4);
    case 'quack': return [0, 0.13].forEach((d) => voice(t + d, 0.1, [330 * k, 210 * k], 46, 60, 0.3));
    case 'moo': return voice(t, 0.8, [135 * k, 185 * k, 120 * k], 8, 7, 0.36);
    case 'burp': return voice(t, 0.42, [95 * k, 150 * k, 72 * k], 24, 32, 0.4);
    case 'hiccup': tone(330 * k, t, 0.07, 'sawtooth', 0.2, 2.4); return tone(700 * k, t + 0.08, 0.05, 'sine', 0.3, 0.5);
    case 'sneeze': voice(t, 0.3, [300 * k, 520 * k], 12, 25, 0.18); noise(t + 0.32, 0.25, 3000, 0.7, 'highpass'); return voice(t + 0.32, 0.22, [620 * k, 210 * k], 30, 40, 0.26);
    case 'toot': return voice(t, 0.45, [390 * k, 470 * k, 455 * k, 300 * k], 34, 45, 0.24);
    case 'twang': return voice(t, 0.6, [190 * k, 175 * k], 23, 55, 0.3, 'triangle');
    case 'sproing': return voice(t, 0.5, [240 * k, 520 * k, 330 * k, 610 * k], 27, 80, 0.24, 'triangle');
    case 'plop': tone(520 * k, t, 0.09, 'sine', 0.42, 0.35); return tone(260 * k, t + 0.07, 0.08, 'sine', 0.3, 2.3);
    case 'zip': return tone(280 * k, t, 0.14, 'sawtooth', 0.12, 5);
    case 'ribbit': return [0, 0.15].forEach((d, i) => voice(t + d, 0.12, [170 * k, (i ? 300 : 210) * k], 52, 60, 0.32));
    case 'yelp': return voice(t, 0.26, [420 * k, 980 * k, 640 * k], 14, 30, 0.24);
    case 'chomp': noise(t, 0.05, 1800 * k, 0.5, 'bandpass'); return tone(190 * k, t + 0.03, 0.08, 'triangle', 0.35, 0.6);
    case 'kiss': noise(t, 0.05, 2600, 0.3, 'bandpass'); return tone(480 * k, t + 0.03, 0.1, 'sine', 0.36, 3.4);
    case 'ding': return [1, 2.76, 5.4].forEach((m, i) => tone(1050 * k * m, t, 0.6 / (i + 1), 'sine', 0.2 / (i + 1)));
    case 'laugh': return [0, 0.11, 0.22, 0.33, 0.44].forEach((d, i) => voice(t + d, 0.09, [(430 - i * 32) * k, (300 - i * 24) * k], 25, 24, 0.27));
    case 'cheer':
      noise(t, 0.7, 1500, 0.22, 'bandpass');
      return [0, 1, 2, 3, 4].forEach((i) => voice(t + i * 0.03, 0.6, [(260 + i * 70) * k, (420 + i * 95) * k, (380 + i * 80) * k], 6 + i, 14, 0.08));
    case 'aww': return [0, 1, 2, 3].forEach((i) => voice(t + i * 0.02, 0.7, [(330 + i * 62) * k, (215 + i * 42) * k], 5 + i, 7, 0.1));
    case 'rimshot': noise(t, 0.07, 1800, 0.5); noise(t + 0.13, 0.07, 1800, 0.5); noise(t + 0.3, 0.45, 5000, 0.4, 'highpass'); return tone(180, t + 0.3, 0.1, 'triangle', 0.4, 0.6);
    case 'yodel': return [330, 554, 370, 622, 440].forEach((f, i) => voice(t + i * 0.11, 0.12, [f * k, f * k], 7, 9, 0.2, 'triangle'));
    case 'doorbell': tone(784, t, 0.35, 'sine', 0.3); tone(622, t + 0.22, 0.45, 'sine', 0.3); return voice(t + 0.6, 0.24, [300, 560], 20, 35, 0.2);
    case 'trombone': return [311, 294, 277, 247].forEach((f, i) => voice(t + i * 0.3, i === 3 ? 0.9 : 0.27, i === 3 ? [f, f * 0.94, f * 0.8] : [f, f * 0.97], 6, i === 3 ? 14 : 3, 0.26));
    case 'fanfare': return [392, 392, 523, 659, 523, 784].forEach((f, i) => voice(t + i * 0.115, i === 5 ? 0.55 : 0.11, [f * 0.94, f], 7, 9, 0.24));

    case 'kick': return tone(130, t, 0.13, 'sine', 0.6, 0.35);
    case 'snare': noise(t, 0.11, 2400, 0.26, 'bandpass'); return tone(190, t, 0.07, 'triangle', 0.18, 0.7);
    case 'hat': return noise(t, 0.035, 7000, 0.14, 'highpass');
    case 'clap': return [0, 0.012, 0.026].forEach((d) => noise(t + d, 0.06, 1500, 0.24, 'bandpass'));
    case 'wood': return tone(900, t, 0.05, 'sine', 0.26, 0.8);
    case 'cowbell': tone(560, t, 0.16, 'square', 0.07); return tone(845, t, 0.16, 'square', 0.07);
    case 'tom': return tone(200, t, 0.2, 'sine', 0.45, 0.5);

    case 'click': return tone(420 * k, t, 0.08, 'sine', 0.4, 2.6);
    case 'count': tone(560, t, 0.13, 'square', 0.1); return voice(t, 0.16, [260, 340, 250], 30, 45, 0.28);
    case 'go': noise(t, 0.4, 4500, 0.18, 'highpass'); return voice(t, 0.55, [520, 700, 690, 660], 32, 55, 0.3);
    case 'end': tone(2100, t, 0.16, 'square', 0.1, 0.98); tone(2140, t + 0.2, 0.5, 'square', 0.1, 0.97); return voice(t + 0.2, 0.5, [500, 300, 180], 28, 50, 0.2);
  }
}
