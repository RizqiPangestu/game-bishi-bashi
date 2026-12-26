import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import './style.css';
import { HEROES } from './art.ts';
import { isMuted, play, toggleMute, unlock, type Sound } from './audio.ts';
import { GAMES, gameById, goalAt, type GameInfo } from './games/index.ts';
import { isMusicOff, music, toggleMusic } from './music.ts';
import { Net, hasSavedSeat, serverUrl, type RoomView } from './net.ts';
import { newSeed, Rng } from './rng.ts';
import { Demo, markIcon, portrait, startRound, type Contestant, type Round } from './stage.ts';

const app = document.getElementById('app')!;
const toastBox = document.getElementById('toast')!;
const store = {
  get: (k: string) => localStorage.getItem(`snackrumble.${k}`) ?? '',
  set: (k: string, v: string | number) => localStorage.setItem(`snackrumble.${k}`, String(v)),
};
const me = { name: store.get('name'), hero: (Number(store.get('hero')) || 0) % HEROES.length };
const myName = () => me.name || HEROES[me.hero].name;

const KEYS = {
  one: [['KeyA', 'KeyJ', 'ArrowLeft', 'Digit1'], ['KeyS', 'KeyK', 'ArrowDown', 'Digit2'], ['KeyD', 'KeyL', 'ArrowRight', 'Digit3']],
  shared: [
    [['KeyA'], ['KeyS'], ['KeyD']],
    [['KeyJ'], ['KeyK'], ['KeyL']],
    [['ArrowLeft'], ['ArrowDown'], ['ArrowRight']],
  ],
};

/* ---------------------------------------------------------------- small helpers */

type Child = Node | string | null;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...children: Child[]) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...children.filter((c) => c !== null));
  return e;
}

function button(label: Child, cls: string, run: () => void) {
  const b = el('button', cls, label);
  b.type = 'button';
  b.onclick = () => {
    play('click');
    run();
  };
  return b;
}

let toastTimer = 0;
function toast(text: string) {
  if (!text) return;
  toastBox.textContent = text;
  toastBox.className = 'on';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toastBox.className = ''), 4500);
}

/** Stops whatever is running before the next screen: a round, the title demo, or a timer. */
let cleanup: () => void = () => {};

function screen(cls: string, ...children: Child[]) {
  cleanup();
  cleanup = () => {};
  app.className = cls;
  app.replaceChildren(...children.filter((c) => c !== null));
  scrollTo(0, 0);
  // A round has its own song. After one, leave room for the trombone.
  if (cls === 'result') music('results', { delay: 1.6 });
  else if (cls !== 'playing') music('menu');
}

/** Someone still hammering the buttons when a round ends must not press what appears under their thumb. */
function guard(...buttons: HTMLButtonElement[]) {
  for (const b of buttons) b.disabled = true;
  setTimeout(() => {
    for (const b of buttons) b.disabled = false;
    if (buttons[0]?.isConnected) buttons[0].focus({ preventScroll: true });
  }, 700);
}

function runRound(options: Parameters<typeof startRound>[1], quit: () => void, extra: Child = null): Round {
  const host = el('div', 'host');
  const cross = button('✕', 'quit', quit);
  cross.setAttribute('aria-label', 'Quit');
  // Phones send no click while another finger is on a pad, so a touch is handled by itself.
  cross.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || document.elementFromPoint(e.clientX, e.clientY) !== cross) return;
    e.preventDefault();
    cross.onclick = null;
    // After the click that may still follow, so it can't land on the next screen.
    setTimeout(quit, 50);
  });
  screen('playing', host, extra, cross);
  const round = startRound(host, options);
  cleanup = round.stop;
  return round;
}

/* ---------------------------------------------------------------- title */

/** What each snack says when it's picked. */
const VOICES: Sound[] = ['grumble', 'yelp', 'giggle', 'toot', 'kiss', 'burp'];

function home() {
  history.replaceState(null, '', location.pathname);
  const canvas = el('canvas', 'demo');
  const caption = el('p', 'caption');

  const name = el('input');
  name.id = 'nickname';
  name.maxLength = 14;
  name.placeholder = HEROES[me.hero].name;
  name.value = me.name;
  name.autocomplete = 'off';
  name.oninput = () => {
    me.name = name.value.trim();
    store.set('name', me.name);
  };
  const label = el('label', '', 'Your name');
  label.htmlFor = 'nickname';

  let demo: Demo;
  let index = Math.floor(Math.random() * GAMES.length);
  let shown = 0;
  const nextDemo = () => {
    index = (index + 1) % GAMES.length;
    demo = new Demo(GAMES[index], me.hero);
    caption.textContent = GAMES[index].title;
    shown = 0;
  };
  const heroes = el('div', 'heroes');
  HEROES.forEach((h, i) => {
    const b = button(portrait(i), 'hero', () => {
      me.hero = i;
      store.set('hero', i);
      name.placeholder = h.name;
      for (const [k, other] of [...heroes.children].entries()) other.setAttribute('aria-pressed', String(k === i));
      index--;
      nextDemo();
      play(VOICES[i]);
    });
    b.setAttribute('aria-label', h.name);
    b.setAttribute('aria-pressed', String(i === me.hero));
    heroes.append(b);
  });

  const best = Number(store.get('best')) || 0;
  const solo = button('Play solo', 'go red', () => soloRun());
  const online = button('Play online', 'go blue', () => onlineMenu());
  const two = button('2 on this screen', 'go white', () => localMatch(2));
  const three = button('3 on this screen', 'go white', () => localMatch(3));
  const practice = button('Practise a game', 'go white wide', practiceMenu);
  const mute = button(isMuted() ? 'Sound: off' : 'Sound: on', 'go white', () => {
    toggleMute();
    mute.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
  });
  const tunes = button(isMusicOff() ? 'Music: off' : 'Music: on', 'go white', () => {
    toggleMusic();
    tunes.textContent = isMusicOff() ? 'Music: off' : 'Music: on';
  });
  const keys = el('p', 'keys', markIcon(0), markIcon(1), markIcon(2), 'Tap the three buttons, or use A\u00a0S\u00a0D.');

  screen('home',
    el('header', 'awning', el('h1', '', 'Snack Rumble!'), el('p', '', 'Three buttons. Eighteen silly games. Zero dignity.')),
    el('div', 'columns',
      el('div', 'cabinet', canvas, caption),
      el('div', 'menu',
        el('div', 'field', label, name), heroes, solo, online, two, three, practice, tunes, mute,
        best ? el('p', 'best', `Best solo score: ${best}`) : null, keys)));
  nextDemo();
  let last = performance.now();
  let frame = requestAnimationFrame(function loop(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if ((shown += dt) > 7) nextDemo();
    demo.advance(dt);
    demo.draw(canvas);
    frame = requestAnimationFrame(loop);
  });
  cleanup = () => cancelAnimationFrame(frame);
}

function practiceMenu() {
  screen('list',
    el('h2', '', 'Practise a game'),
    el('div', 'games', ...GAMES.map((game) =>
      button(el('span', '', el('b', '', game.title), el('small', '', game.hint)), 'game', () => void practise(game)))),
    button('Back', 'go white', home));
}

async function practise(game: GameInfo) {
  const [score] = await runRound({
    game, seed: newSeed(), level: 0, playMs: game.time * 1000,
    goal: goalAt(game, 0), contestants: [{ name: myName(), hero: me.hero, keys: KEYS.one }],
  }, practiceMenu).done;
  const ok = score >= goalAt(game, 0);
  play(ok ? 'fanfare' : 'trombone');
  const again = button('Again', 'go red', () => void practise(game));
  const back = button('Other games', 'go white', practiceMenu);
  screen('result', portrait(me.hero, ok ? 'happy' : 'ouch'), el('h2', '', ok ? 'Nicely done!' : 'Not quite!'),
    el('p', 'big', `${score} / ${goalAt(game, 0)}`), el('div', 'row', again, back));
  guard(again, back);
}

/* ---------------------------------------------------------------- solo */

async function soloRun() {
  let lives = 3;
  let total = 0;
  let deck: GameInfo[] = [];
  const rng = new Rng(newSeed());
  for (let round = 0; lives > 0; round++) {
    if (!deck.length) deck = rng.shuffle(GAMES);
    const game = deck.pop()!;
    const level = round * 0.12;
    const goal = goalAt(game, level);
    const [score] = await runRound({
      game, seed: newSeed(), level, goal, playMs: game.time * 1000,
      contestants: [{ name: `${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}`, hero: me.hero, keys: KEYS.one }],
    }, home).done;
    total += score;
    const ok = score >= goal;
    if (!ok) lives--;
    play(ok ? 'fanfare' : 'trombone');
    if (lives > 0) {
      await new Promise<void>((next) => {
        const go = button('Next game', 'go red', next);
        screen('result', portrait(me.hero, ok ? 'happy' : 'ouch'),
          el('h2', '', ok ? 'You made it!' : 'Lost a heart!'),
          el('p', 'big', `${score} / ${goal}`),
          el('p', 'hearts', `${'♥'.repeat(lives)}${'♡'.repeat(3 - lives)}`),
          el('p', '', `Round ${round + 1} · ${total} points so far`),
          el('div', 'row', go));
        guard(go);
      });
      continue;
    }
    const best = Number(store.get('best')) || 0;
    if (total > best) {
      store.set('best', total);
      play('cheer');
    }
    const again = button('Play again', 'go red', () => void soloRun());
    const back = button('Main menu', 'go white', home);
    screen('result', portrait(me.hero, total > best ? 'happy' : 'ouch'),
      el('h2', '', total > best ? 'New best score!' : 'Game over'),
      el('p', 'big', String(total)),
      el('p', '', `You reached round ${round + 1}.${best && total <= best ? ` Your best is ${best}.` : ''}`),
      el('div', 'row', again, back));
    guard(again, back);
  }
}

/* ---------------------------------------------------------------- standings, for same-screen and online */

interface Row { name: string; hero: number; score: number; gained: number; total: number; away?: boolean; you?: boolean }

/** 5, 3, 2 and 1 points for the best scores. Equal scores share a place, and 0 earns nothing. Same as the server. */
function award(scores: number[]) {
  return scores.map((s) => (s > 0 ? [5, 3, 2, 1][scores.filter((o) => o > s).length] ?? 0 : 0));
}

function standings(rows: Row[], final: boolean) {
  const top = Math.max(1, ...rows.map((r) => r.total));
  return el('ol', 'standings', ...[...rows].sort((a, b) => b.total - a.total).map((r) => {
    const bar = el('i');
    bar.style.width = `${(r.total / top) * 100}%`;
    bar.style.background = HEROES[r.hero].color;
    return el('li', `${r.away ? 'away' : ''} ${r.you ? 'you' : ''}`,
      portrait(r.hero, r.total === top || r.gained === 5 ? 'happy' : 'idle'),
      el('div', '', el('b', '', r.name), el('span', 'track', bar)),
      el('span', 'pts', String(r.total), final ? null : el('small', '', `${r.score} scored, +${r.gained}`)));
  }));
}

function winners(rows: Row[]) {
  const top = Math.max(...rows.map((r) => r.total));
  const names = rows.filter((r) => r.total === top).map((r) => r.name);
  return names.length > 1 ? `${names.join(' & ')} tie!` : `${names[0]} wins!`;
}

async function localMatch(n: number) {
  const rounds = 5;
  const heroes = [0, 1, 2].map((i) => (me.hero + i) % HEROES.length);
  const rows: Row[] = heroes.slice(0, n).map((hero, i) =>
    ({ name: `P${i + 1} ${HEROES[hero].name}`, hero, score: 0, gained: 0, total: 0 }));
  const deck = new Rng(newSeed()).shuffle(GAMES).slice(0, rounds);
  for (let round = 0; round < rounds; round++) {
    const game = deck[round];
    // Two people sharing an upright phone sit across from each other.
    const across = n === 2 && matchMedia('(orientation: portrait) and (pointer: coarse)').matches;
    const contestants: Contestant[] = rows.map((r, i) =>
      ({ name: r.name, hero: r.hero, keys: KEYS.shared[i], flip: across && i === 1 }));
    const scores = await runRound({
      game, seed: newSeed(), level: round * 0.15, contestants, playMs: game.time * 1000,
    }, home).done;
    const points = award(scores);
    rows.forEach((r, i) => {
      r.score = scores[i];
      r.gained = points[i];
      r.total += points[i];
    });
    play('fanfare');
    const final = round === rounds - 1;
    await new Promise<void>((next) => {
      const go = button(final ? 'Rematch' : 'Next game', 'go red', next);
      const back = button('Main menu', 'go white', home);
      screen('result', el('h2', '', final ? winners(rows) : `Round ${round + 1} of ${rounds}`),
        standings(rows, final), el('div', 'row', go, back));
      guard(go, back);
    });
  }
  void localMatch(n);
}

/* ---------------------------------------------------------------- online */

let net: Net | null = null;

function onlineMenu(code = '') {
  const input = el('input', 'code');
  input.id = 'room-code';
  input.maxLength = 5;
  input.value = code;
  input.placeholder = 'ABCDE';
  input.autocomplete = 'off';
  input.setAttribute('autocapitalize', 'characters');
  input.oninput = () => (input.value = input.value.toUpperCase().replace(/[^A-Z]/g, ''));
  const label = el('label', '', 'Room code');
  label.htmlFor = 'room-code';
  const form = el('form', 'join', label, input);
  const join = el('button', 'go blue', 'Join room');
  form.append(join);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (input.value.length === 5) void connect((n) => n.join(input.value, myName(), me.hero));
    else toast('A room code has five letters.');
  };
  const make = button('Make a room', 'go red', () => void connect((n) => n.create(myName(), me.hero)));
  screen('online', portrait(me.hero, 'happy'), el('h2', '', code ? 'You were invited!' : 'Play online'),
    el('p', '', 'Up to six players, each on their own phone or computer.'),
    ...(code ? [form, el('p', '', 'or'), make] : [make, el('p', '', 'or'), form]),
    button('Back', 'go white', home));
}

async function connect(enter: (net: Net) => void) {
  let cancelled = false;
  const note = el('p', '', 'Connecting…');
  screen('online', portrait(me.hero), el('h2', '', 'Finding your table'), note, button('Cancel', 'go white', () => {
    cancelled = true;
    net?.leave();
    net = null;
    home();
  }));
  const slow = setTimeout(() => (note.textContent = 'Waking the game server. This can take about a minute.'), 4000);
  cleanup = () => clearTimeout(slow);
  const url = await serverUrl();
  if (cancelled) return;
  if (!url) {
    home();
    return toast('Online play is not set up on this site yet.');
  }
  net = new Net(url, onlineHandlers());
  enter(net);
}

function onlineHandlers() {
  let playing = '';
  let room: RoomView;
  let board: HTMLElement | null = null;
  let seated = 0;
  let current: Round | null = null;

  const leave = () => {
    net?.leave();
    net = null;
    home();
  };
  const rowsOf = (r: RoomView): Row[] => r.players.flatMap((p, i) =>
    p ? [{ name: p.nickname, hero: p.hero, score: p.score, gained: p.gained, total: p.total, away: !p.connected, you: i === r.you }] : []);
  const showScores = (scores: number[]) => {
    board?.replaceChildren(...room.players.flatMap((p, i) =>
      p && i !== room.you ? [el('span', '', `${p.nickname} ${scores[i] ?? 0}`)] : []));
  };

  const play1 = (r: RoomView) => {
    const game = gameById(r.game);
    if (!game) return toast('This page is out of date. Reload it.');
    const mine = r.players[r.you]!;
    let sent = 0;
    let sentAt = 0;
    board = el('div', 'live');
    const round = current = runRound({
      game, seed: r.seed, level: (r.round - 1) * 0.15, countMs: r.phase === 'intro' ? r.timeLeft : undefined,
      onReady: () => net?.send({ type: 'ready', round: r.round }), playMs: r.playMs, live: true,
      contestants: [{ name: mine.nickname, hero: mine.hero, keys: KEYS.one }],
      onScore: ([score]) => {
        const now = performance.now();
        if (score === sent || now - sentAt < 500) return;
        sent = score;
        sentAt = now;
        net?.send({ type: 'score', round: r.round, score, final: false });
      },
    }, leave, board);
    showScores([]);
    void round.done.then(([score]) => net?.send({ type: 'score', round: r.round, score, final: true }));
  };

  const lobby = (r: RoomView) => {
    const here = r.players.filter(Boolean).length;
    if (here > seated) play('doorbell');
    seated = here;
    const host = r.you === r.host;
    const ready = r.players.filter((p) => p?.connected).length;
    const start = button(ready < 2 ? 'Waiting for players…' : 'Start!', 'go red', () => net?.send({ type: 'start' }));
    start.disabled = ready < 2;
    const link = `${location.origin}/?room=${r.code}`;
    const invite = button('Invite friends', 'go blue', () => {
      // Sharing and the clipboard both need https; without them, show the link itself.
      if (navigator.share) navigator.share({ title: 'Snack Rumble!', url: link }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => toast('Link copied.'), () => toast(link));
      else toast(link);
    });
    const seats = el('div', 'seats', ...r.players.map((p, i) => p
      ? el('div', p.connected ? 'seat' : 'seat away', portrait(p.hero), el('b', '', p.nickname),
        el('small', '', i === r.host ? 'Host' : i === r.you ? 'You' : p.connected ? '' : 'Away'))
      : el('div', 'seat empty', el('b', '', 'Free seat'))));
    const rounds = el('div', 'row rounds', ...[5, 7, 10].map((n) => {
      const b = button(`${n} rounds`, 'pick', () => net?.send({ type: 'rounds', rounds: n }));
      b.disabled = !host;
      b.setAttribute('aria-pressed', String(n === r.rounds));
      return b;
    }));
    screen('lobby', el('p', '', 'Room code'), el('h2', 'roomcode', r.code), invite, seats, rounds,
      host ? start : el('p', '', 'The host starts the game.'), button('Leave', 'go white', leave));
  };

  return {
    room(r: RoomView) {
      room = r;
      const key = `${r.match}.${r.round}`;
      const before = r.phase === 'howto' || (r.phase === 'intro' && !r.players[r.you]!.finished);
      if (before && playing !== key) {
        playing = key;
        play1(r);
      }
      if (playing === key && r.phase === 'intro') current?.go(r.timeLeft);
      if (r.phase === 'howto') {
        const slow = r.players.flatMap((p) => (p && !p.ready ? [p.nickname] : []));
        current?.note(slow.length > 2 ? `Waiting for ${slow.length} players…` : `Waiting for ${slow.join(' & ')}…`);
        return;
      }
      if (r.phase === 'intro' || r.phase === 'playing') {
        if (playing !== key) {
          // The page was reloaded during this round. Hand in the last score, so nobody has to wait for it.
          const mine = r.players[r.you]!;
          if (r.phase === 'playing' && !mine.finished) net?.send({ type: 'score', round: r.round, score: mine.score, final: true });
          screen('online', portrait(me.hero), el('h2', '', 'Round in progress'), el('p', '', "You're in from the next one."),
            button('Leave', 'go white', leave));
        } else showScores(r.players.map((p) => p?.score ?? 0));
        return;
      }
      board = null;
      if (r.phase === 'lobby') return lobby(r);
      const rows = rowsOf(r);
      const final = r.phase === 'over';
      if (!app.classList.contains('result')) play('fanfare');
      const go = button('Back to the room', 'go red', () => net?.send({ type: 'again' }));
      const quit = button('Leave', 'go white', leave);
      screen('result', el('h2', '', final ? winners(rows) : `Round ${r.round} of ${r.rounds}`), standings(rows, final),
        final ? null : el('p', '', r.round < r.rounds ? 'Next game coming up…' : 'Adding it all up…'),
        el('div', 'row', final && r.you === r.host ? go : null, final && r.you !== r.host ? el('p', '', 'The host can start another match.') : null, quit));
      guard(...(final && r.you === r.host ? [go, quit] : [quit]));
    },
    scores: showScores,
    retrying: () => toast('Connection lost. Getting you back in…'),
    ended(why: string) {
      net = null;
      home();
      toast(why);
    },
  };
}

/* ---------------------------------------------------------------- start */

for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(type, unlock);
// Safari still zooms on a double tap or pinch, and long presses open a menu.
addEventListener('gesturestart', (e) => e.preventDefault());
addEventListener('contextmenu', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });

await Promise.all([document.fonts.load('20px "Dela Gothic One"'), document.fonts.load('800 20px "M PLUS Rounded 1c"')]).catch(() => {});
const invited = new URLSearchParams(location.search).get('room')?.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
try {
  // The first picture starts the 3D engine, and fails if the browser has none.
  portrait(me.hero);
} catch (e) {
  app.append(el('h2', '', 'This game needs 3D graphics'), el('p', '', 'Turn on WebGL or hardware acceleration, or try another browser.'));
  throw e;
}
if (hasSavedSeat()) void connect((n) => n.rejoin());
else if (invited) onlineMenu(invited);
else home();
