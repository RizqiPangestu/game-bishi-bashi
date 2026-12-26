import type { Fx } from './games/sim.ts';

/** The band. How each one sounds is in music.ts. */
export type Player = 'kazoo' | 'tuba' | 'xylo' | 'pluck' | 'accordion' | 'whistle' | 'gong' | 'organ' | 'chip' | 'theremin'
  | 'brass' | 'bassoon' | 'duck' | 'bell' | 'slap';

/**
 * An original tune, written as text. Every bar is a string with one character per step:
 * 1-9 is a note of the scale (8 is 1 an octave up in a seven-note scale), a-g the same notes an octave lower,
 * - holds the note, and . is a rest. Bass, chop and drum bars repeat underneath.
 */
export interface Song {
  title: string;
  bpm: number;
  /** Steps in a beat. */
  div: number;
  /** MIDI number of note 1. */
  root: number;
  scale: number[];
  /** The scale note each bar's chord is built on. */
  chords: number[];
  lead: Player;
  tune: string[];
  bass: Player;
  /** 1 root, 5 fifth, 8 octave of the chord. */
  low: string[];
  comp?: Player;
  /** x plays the chord. */
  chop?: string;
  /** k kick, s snare, h hat, c clap, w woodblock, b cowbell, t tom. */
  drums: string[];
  /** Silly noises that belong to the song: bar, step, sound. */
  gags?: [number, number, Fx][];
  /** Keeps its speed to the end, because the game is played to its beat. */
  steady?: true;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const SPICY = [0, 1, 4, 5, 7, 8, 10];
const PENTA = [0, 2, 4, 7, 9];
const PELOG = [0, 1, 3, 7, 8];
const BLUES = [0, 3, 5, 6, 7, 10];
const WHOLE = [0, 2, 4, 6, 8, 10];

/** One for each game, by its id, plus the menus and the results. */
export const SONGS: Record<string, Song> = {
  menu: {
    title: 'Night Market Strut', bpm: 126, div: 2, root: 65, scale: MAJOR, chords: [1, 1, 4, 5, 1, 6, 2, 5],
    lead: 'kazoo', tune: ['5.35.6.3', '5-3.1.2.', '4.64.8.6', '5-..2345', '5.35.6.8', '9-8.6.5.', '46.42.4.', '5.4.2-..'],
    bass: 'tuba', low: ['1...5...'], comp: 'accordion', chop: '..x...x.', drums: ['k.h.s.hh', 'k.h.s.w.'],
    gags: [[3, 2, 'honk'], [7, 6, 'quack']],
  },
  results: {
    title: 'Elevator Full of Snacks', bpm: 104, div: 2, root: 60, scale: MAJOR, chords: [1, 6, 2, 5],
    lead: 'whistle', tune: ['3--5..7.', '6-5.3...', '4--6..8.', '7-6.4...', '3--5..9.', '8-6.5...', '2.4.6.4.', '5---....'],
    bass: 'slap', low: ['1..5..5.'], comp: 'organ', chop: 'x..x..x.', drums: ['k.hws.hw'],
    gags: [[3, 6, 'burp'], [7, 6, 'ding']],
  },
  skewer: {
    title: 'Hot Coals Hustle', bpm: 152, div: 2, root: 57, scale: SPICY, chords: [1, 1, 2, 1, 4, 1, 2, 1],
    lead: 'pluck', tune: ['1.12345.', '5454321.', '2.23456.', '5.3.1.1.', '4.45678.', '8765543.', '2345432.', '1.1.1...'],
    bass: 'bassoon', low: ['1.511.5.'], comp: 'brass', chop: '....x...', drums: ['k.ksk.s.', 'kkhsk.st'],
    gags: [[7, 6, 'yelp']],
  },
  cracker: {
    title: 'Chew Chew Train', bpm: 172, div: 2, root: 67, scale: PENTA, chords: [1, 1, 4, 1],
    lead: 'xylo', tune: ['13131.5.', '53531...', '24246.4.', '3.2.1...', '1313568.', '86865...', '6.5.4.2.', '1.3.1...'],
    bass: 'tuba', low: ['1.5.1.5.'], drums: ['whwhwhwh', 'whwhcwcw'],
    gags: [[1, 5, 'chomp'], [3, 5, 'chomp'], [7, 5, 'burp']],
  },
  delivery: {
    title: 'Scooter Boogie', bpm: 164, div: 2, root: 62, scale: BLUES, chords: [1, 1, 3, 1, 5, 3, 1, 5],
    lead: 'brass', tune: ['1.2.34.2', '1...6-..', '3.4.53.2', '1.a.1...', '5.5.64.5', '3.3.42.3', '1.2.3.5.', '6-5-....'],
    bass: 'slap', low: ['1.151.58', '1.158.51'], comp: 'organ', chop: '..x..x..', drums: ['khshkhsh'],
    gags: [[1, 6, 'honk'], [7, 5, 'honk'], [7, 6, 'honk']],
  },
  bonk: {
    title: 'Sneaky Little Whiskers', bpm: 138, div: 2, root: 57, scale: HARMONIC, chords: [1, 1, 4, 5],
    lead: 'bassoon', tune: ['1.3.5.3.', '6.5.....', '4.6.8.6.', '7.5.....', '1.3.5.8.', '7.6.5.4.', '3.4.2.g.', '1...1...'],
    bass: 'pluck', low: ['1...5...', '1...5.5.'], comp: 'xylo', chop: '..x...x.', drums: ['w..w..w.', 'w..wc.c.'],
    gags: [[1, 5, 'squeak'], [3, 5, 'squeak'], [7, 6, 'bonk']],
  },
  pour: {
    title: 'Steady Hands, Shaky Tray', bpm: 116, div: 2, root: 64, scale: LYDIAN, chords: [1, 2, 1, 2, 6, 2, 4, 5],
    lead: 'accordion', tune: ['5--4.5.7', '6--4.2..', '3--2.3.5', '4-----..', '8--7.6.5', '6--5.4.2', '4.5.6.7.', '5---....'],
    bass: 'pluck', low: ['1..5..8.'], comp: 'pluck', chop: '...x..x.', drums: ['k..hs..h'],
    gags: [[3, 6, 'glug'], [7, 5, 'glug']],
  },
  gongs: {
    title: 'The Impatient Temple', bpm: 96, div: 2, root: 60, scale: PELOG, chords: [1, 1, 4, 1],
    lead: 'gong', tune: ['1...3...', '2.......', '4...5...', '3.......', '5...4...', '2...3...', '1.......', '........'],
    bass: 'tuba', low: ['1.......'], drums: ['w.......', 'w.....w.'],
    gags: [[7, 4, 'hiccup']],
  },
  chickens: {
    title: 'Barnyard Panic', bpm: 184, div: 2, root: 62, scale: MAJOR, chords: [1, 1, 5, 1, 4, 1, 5, 1],
    lead: 'duck', tune: ['1.1.3.13', '5.5.3...', '2.2.4.24', '5.4.3...', '6.6.8.68', '5.3.1...', '2.4.7.5.', '8.8.8...'],
    bass: 'tuba', low: ['1.5.1.5.'], comp: 'pluck', chop: '.x.x.x.x', drums: ['k.s.k.ss'],
    gags: [[1, 6, 'cluck'], [3, 6, 'cluck'], [5, 6, 'moo']],
  },
  // Two steps are one beat of the notes that fall in the game.
  drums: {
    title: 'Parade Down the Wrong Street', bpm: 120, div: 4, root: 60, scale: MIXO, chords: [1, 7, 4, 1],
    lead: 'brass', tune: ['1.1.3-5.', '4.2.7...', '6.6.4-2.', '3.1.1...', '5.5.8-5.', '7.4.2...', '4.6.9.7.', '8---....'],
    bass: 'tuba', low: ['1...5...'], comp: 'organ', chop: '..x...x.', drums: ['k.h.k.hh', 'k.h.k.tt'],
    steady: true,
  },
  odd: {
    title: 'One of You Is Lying', bpm: 132, div: 2, root: 61, scale: WHOLE, chords: [1, 1, 3, 2],
    lead: 'theremin', tune: ['1--3--5-', '4--2....', '3--5--7-', '6--4....', '5--6--4-', '3--4--2-', '1--2--3-', '4-----..'],
    bass: 'pluck', low: ['1..1..5.'], comp: 'xylo', chop: 'x..x....', drums: ['w.w.c.w.'],
    gags: [[1, 6, 'boing'], [3, 6, 'quack'], [7, 6, 'rimshot']],
  },
  hands: {
    title: 'Win Lose Whatever', bpm: 144, div: 2, root: 63, scale: DORIAN, chords: [1, 4, 1, 5],
    lead: 'chip', tune: ['1.5.4.5.', '6.4.2.4.', '3.5.8.5.', '7.5.....', '8.7.5.7.', '6.8.6.4.', '3.2.1.2.', '5.5.....'],
    bass: 'chip', low: ['11.51.5.', '1.115.8.'], drums: ['k.c.kkc.', 'k.c.k.cc'],
    gags: [[3, 4, 'pop'], [3, 6, 'pop'], [7, 4, 'zip']],
  },
  kite: {
    title: 'String Theory', bpm: 156, div: 2, root: 67, scale: MAJOR, chords: [1, 5, 4, 1, 6, 4, 5, 1],
    lead: 'whistle', tune: ['1-3-5-', '7--5..', '6-8-6-', '5--...', '8-6-8-', '9--6..', '7-5-4-', '3--1..'],
    bass: 'pluck', low: ['1.....', '1...5.'], comp: 'accordion', chop: '..x.x.', drums: ['k.h.h.', 'k.h.hh'],
    gags: [[3, 3, 'whistle'], [7, 4, 'coo']],
  },
  pole: {
    title: 'Up Up Up Oh No', bpm: 168, div: 2, root: 60, scale: MAJOR, chords: [1, 2, 3, 4, 5, 6, 7, 1],
    lead: 'xylo', tune: ['1.2.3.1.', '2.3.4.2.', '3.4.5.3.', '4.5.6.4.', '5.6.7.5.', '6.7.8.6.', '7.8.9.7.', '8.6.4.2.'],
    bass: 'bassoon', low: ['1.1.5.5.'], drums: ['k.w.k.w.', 'k.w.kwkw'],
    gags: [[7, 4, 'slide']],
  },
  sack: {
    title: 'Hop to It', bpm: 160, div: 3, root: 65, scale: MIXO, chords: [1, 1, 4, 1, 7, 4, 1, 5],
    lead: 'pluck', tune: ['1.35.35.3123', '5..3..1.....', '4.68.68.6456', '5..3..5.....', '7.97.97.5745', '6..4..6.....', '5.35.31.3121', '2..5..5.....'],
    bass: 'tuba', low: ['1.....5.....'], comp: 'accordion', chop: '..x..x..x..x', drums: ['k.hs.hk.hs.h'],
    gags: [[1, 9, 'boing'], [3, 9, 'boing'], [5, 9, 'boing'], [7, 9, 'ribbit']],
  },
  photo: {
    title: 'Everybody Look Expensive', bpm: 122, div: 4, root: 57, scale: MINOR, chords: [1, 6, 3, 7],
    lead: 'chip', tune: ['5..5.3..5...8...', '6..6.5..3.......', '5..5.7..9...7...', '4..4.2..7.......', '8..8.5..3...5...', '6..8.6..5.......', '3..5.7..5...3...', '2.2.4.4.7.......'],
    bass: 'slap', low: ['1.8.1.8.1.8.1.8.'], comp: 'brass', chop: '......x...x.....', drums: ['k.h.c.h.k.h.c.hh'],
    gags: [[1, 12, 'shutter'], [5, 12, 'shutter'], [7, 12, 'kiss']],
  },
  tower: {
    title: 'Wibble Wobble Works', bpm: 108, div: 2, root: 58, scale: MAJOR, chords: [1, 4, 5, 1, 6, 2, 5, 1],
    lead: 'tuba', tune: ['1..2.3..', '4..6....', '5..4.2..', '3..1....', '6..5.3..', '2..4....', '5.6.7.9.', '8-..1...'],
    bass: 'bassoon', low: ['1...1...'], comp: 'pluck', chop: '..x...xx', drums: ['k..ks..h', 'k..ks.b.'],
    gags: [[1, 5, 'plop'], [3, 5, 'plop'], [5, 5, 'plop'], [7, 6, 'splat']],
  },
  balloon: {
    title: 'Please Do Not Pop', bpm: 134, div: 2, root: 62, scale: HARMONIC, chords: [1, 1, 5, 5, 4, 1, 5, 1],
    lead: 'organ', tune: ['1.2.3.4.', '5.4.3.2.', '2.3.4.5.', '6.5.4.2.', '4.5.6.7.', '8.7.6.5.', '7.7.9.9.', '8...8...'],
    bass: 'tuba', low: ['1.5.8.5.'], comp: 'xylo', chop: '.x.x.x.x', drums: ['h.h.h.h.', 'hhhhs.s.'],
    gags: [[3, 7, 'squeak'], [6, 6, 'puff'], [7, 6, 'pop']],
  },
  itch: {
    title: 'Scratch That', bpm: 178, div: 2, root: 64, scale: SPICY, chords: [1, 2, 1, 2, 3, 2, 7, 1],
    lead: 'kazoo', tune: ['5.6.5.3.', '2.3.4...', '5.6.8.5.', '4.3.2...', '3.5.7.8.', '9.8.6...', '7.5.4.2.', '1.1.....'],
    bass: 'slap', low: ['1.811.81'], comp: 'pluck', chop: '..x.x.x.', drums: ['kshskshs', 'kshskscc'],
    gags: [[1, 6, 'scratch'], [3, 6, 'scratch'], [5, 5, 'buzz'], [7, 4, 'sneeze']],
  },
  snore: {
    title: 'Grandpa Never Sleeps', bpm: 92, div: 2, root: 53, scale: MINOR, chords: [1, 1, 6, 5],
    lead: 'bell', tune: ['5...3...', '1.2.3...', '6...4...', '5.......', '8...5...', '6.5.3...', '4...2...', '1.......'],
    bass: 'bassoon', low: ['1.......', '1...5...'], drums: ['w.......', 'w...w...'],
    gags: [[3, 4, 'snore'], [7, 4, 'snore']],
  },
};
