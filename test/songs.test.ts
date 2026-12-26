import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GAMES } from '../src/games/index.ts';
import { SONGS } from '../src/songs.ts';

test('the menu, the results and every game have their own song', () => {
  assert.deepEqual(Object.keys(SONGS).sort(), ['menu', 'results', ...GAMES.map((g) => g.id)].sort());
  const all = Object.values(SONGS);
  assert.equal(new Set(all.map((s) => s.title)).size, all.length);
  assert.equal(new Set(all.map((s) => s.tune.join())).size, all.length);
});

for (const [id, s] of Object.entries(SONGS)) {
  test(`${id}: every bar is written correctly`, () => {
    const size = s.tune[0].length;
    assert.equal(s.tune.length, 8);
    for (const bar of s.tune) assert.match(bar, new RegExp(`^[1-9a-g.-]{${size}}$`));
    for (const bar of s.low) assert.match(bar, new RegExp(`^[158.]{${size}}$`));
    for (const bar of s.drums) assert.match(bar, new RegExp(`^[kshcwbt.]{${size}}$`));
    assert.equal(s.comp === undefined, s.chop === undefined);
    if (s.chop) assert.match(s.chop, new RegExp(`^[x.]{${size}}$`));
    for (const [bar, step] of s.gags ?? []) assert.ok(bar < 8 && step < size);
  });
}
