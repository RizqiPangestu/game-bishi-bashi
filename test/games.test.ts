import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FRENZY, GAMES, goalAt, makeSim } from '../src/games/index.ts';

const DT = 1 / 60;

/** Plays the right button, `react` seconds after it becomes right. Reaction 0 is a perfect player. */
function play(i: number, seed: number, level: number, react: number) {
  const sim = makeSim(GAMES[i], seed, level, 0);
  let seen = -1;
  let since = 0;
  for (let t = 0; t < GAMES[i].time; t += DT) {
    const c = sim.cue();
    since = c === seen ? since + DT : 0;
    seen = c;
    if (c >= 0 && since >= react) {
      sim.press(c);
      since = 0;
      seen = -1;
    }
    sim.frenzy = t >= GAMES[i].time - FRENZY;
    sim.tick(DT);
  }
  return sim.score;
}

GAMES.forEach((game, i) => {
  test(`${game.id}: a quick human can pass, and doing nothing can't`, () => {
    for (const level of [0, 1, 2]) {
      for (let seed = 1; seed <= 20; seed++) {
        const score = play(i, seed, level, game.timed ? 0 : 0.3);
        assert.ok(score >= goalAt(game, level), `level ${level} seed ${seed}: ${score} < ${goalAt(game, level)}`);
        assert.ok(score <= 1000, `over the server's limit: ${score}`);
      }
    }
    const idle = makeSim(game, 7, 0, 0);
    for (let t = 0; t < game.time; t += DT) idle.tick(DT);
    // A parked scooter still catches what lands in its lane, and a kite starts out in the calm.
    if (game.id === 'delivery' || game.id === 'kite') assert.ok(idle.score < game.goal);
    else assert.equal(idle.score, 0);
  });

  test(`${game.id}: the same seed gives the same round`, () => {
    assert.equal(play(i, 42, 0.5, 0), play(i, 42, 0.5, 0));
  });

  test(`${game.id}: mashing one button almost never passes`, () => {
    let passed = 0;
    for (let seed = 0; seed < 100; seed++) {
      const sim = makeSim(game, seed, 0, 0);
      for (let f = 0; f < game.time * 60; f++) {
        sim.frenzy = f >= (game.time - FRENZY) * 60;
        if (f % 8 === 0) sim.press(seed % 3);
        sim.tick(DT);
      }
      if (sim.score >= game.goal) passed++;
    }
    assert.ok(passed <= 10, `${passed} of 100 passed`);
  });
});
