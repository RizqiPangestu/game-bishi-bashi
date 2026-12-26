import { Rng } from '../rng.ts';
import { Bonk, Cracker, Delivery, Pour, Skewer } from './action.ts';
import { Chickens, Drums, Gongs, Hands, OddOne } from './brain.ts';
import { Balloon, Itch, Kite, Photo, Pole, SackRace, Snore, Tower } from './party.ts';
import type { Sim } from './sim.ts';

export interface GameInfo {
  /** Also the name the room server knows it by (internal/games/snackrumble/data.go). */
  id: string;
  title: string;
  hint: string;
  /** What each button does, shown on it in How to Play. */
  buttons: [string, string, string];
  /** Seconds. Online, the room server decides. */
  time: number;
  /** Points a solo player needs in the first round. */
  goal: number;
  /** Rewards pressing at the right instant, so waiting to react is too late. */
  timed?: true;
  make: new (rng: Rng, level: number, hero: number) => Sim;
}

export const GAMES: GameInfo[] = [
  { id: 'skewer', title: 'Skewer Rush', hint: 'Thread the pieces from left to right', buttons: ['Red bit', 'Yellow bit', 'Blue bit'], time: 14, goal: 60, make: Skewer },
  { id: 'cracker', title: 'Cracker Chomp', hint: 'Left, right, left, right… then gulp!', buttons: ['Chomp', 'Gulp', 'Chomp'], time: 14, goal: 50, make: Cracker },
  { id: 'delivery', title: 'Speedy Delivery', hint: 'Grab parcels, dodge potholes', buttons: ['Left lane', 'Middle', 'Right lane'], time: 16, goal: 60, make: Delivery },
  { id: 'bonk', title: 'Snack Bandits', hint: 'Bonk the thieves, not the cats', buttons: ['Bonk left', 'Bonk middle', 'Bonk right'], time: 15, goal: 55, make: Bonk },
  { id: 'pour', title: 'Perfect Pour', hint: 'Stop each glass on its white line', buttons: ['Stop left', 'Stop middle', 'Stop right'], time: 16, goal: 40, timed: true, make: Pour },
  { id: 'gongs', title: 'Gong Echo', hint: 'Watch the tune, then play it back', buttons: ['Left gong', 'Middle', 'Right gong'], time: 18, goal: 45, make: Gongs },
  { id: 'chickens', title: 'Chicken Census', hint: 'Count them as they run past', buttons: ['Left number', 'Middle', 'Right number'], time: 18, goal: 70, make: Chickens },
  { id: 'drums', title: 'Drum Parade', hint: 'Hit each note as it lands', buttons: ['Left drum', 'Middle', 'Right drum'], time: 16, goal: 60, timed: true, make: Drums },
  { id: 'odd', title: 'Odd Snack Out', hint: 'Press the one that is different', buttons: ['Left card', 'Middle', 'Right card'], time: 13, goal: 60, make: OddOne },
  { id: 'hands', title: 'Contrary Hands', hint: 'Read the sign: win, lose or draw', buttons: ['Rock', 'Paper', 'Scissors'], time: 15, goal: 90, make: Hands },
  { id: 'kite', title: 'Kite Fight', hint: 'Left and right: stay in the calm patch', buttons: ['Go left', 'Nothing!', 'Go right'], time: 15, goal: 45, make: Kite },
  { id: 'pole', title: 'Pole Climb', hint: 'Left, right, climb! Wobble? Hug it!', buttons: ['Climb', 'Hug!', 'Climb'], time: 15, goal: 50, make: Pole },
  { id: 'sack', title: 'Sack Race', hint: 'Press the shape as you land on it', buttons: ['Triangle', 'Circle', 'Square'], time: 15, goal: 60, timed: true, make: SackRace },
  { id: 'photo', title: 'Photo Panic', hint: 'Call anyone who looks away', buttons: ['Call left', 'Call middle', 'Call right'], time: 15, goal: 48, make: Photo },
  { id: 'tower', title: 'Tower of Tofu', hint: 'Drop it with its own button', buttons: ['Drop red', 'Drop yellow', 'Drop blue'], time: 16, goal: 45, timed: true, make: Tower },
  { id: 'balloon', title: 'Balloon Bluff', hint: 'Mash to pump, tie it before it pops!', buttons: ['Pump', 'Pump', 'Tie it!'], time: 15, goal: 28, make: Balloon },
  { id: 'itch', title: 'Itch Attack', hint: 'Scratch the itch! Never the bee!', buttons: ['Scratch left', 'Middle', 'Scratch right'], time: 14, goal: 32, make: Itch },
  { id: 'snore', title: 'Snore Patrol', hint: 'Tiptoe 1, 2, 3… freeze if he wakes!', buttons: ['Step 1', 'Step 2', 'Step 3'], time: 16, goal: 30, make: Snore },
];

/** The last seconds of every round, when points count double. */
export const FRENZY = 3;
export const gameById = (id: string) => GAMES.find((g) => g.id === id);
export const makeSim = (game: GameInfo, seed: number, level: number, hero: number): Sim =>
  new game.make(new Rng(seed), level, hero);
/** What a solo player needs to pass at this level. */
export const goalAt = (game: GameInfo, level: number) => Math.round(game.goal * (1 + Math.min(level, 2.5) * 0.25));
