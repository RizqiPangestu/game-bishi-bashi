/** The connection to game-room-server. The messages are the ones in its internal/games/snackrumble. */
export const PROTOCOL = 1;

export interface PlayerView {
  nickname: string;
  hero: number;
  connected: boolean;
  ready: boolean;
  finished: boolean;
  score: number;
  gained: number;
  total: number;
}

export interface RoomView {
  code: string;
  phase: 'lobby' | 'howto' | 'intro' | 'playing' | 'results' | 'over';
  you: number;
  host: number;
  players: (PlayerView | null)[];
  rounds: number;
  match: number;
  round: number;
  game: string;
  seed: number;
  /** Milliseconds until this phase ends. */
  timeLeft: number;
  playMs: number;
}

type ServerMessage =
  | { type: 'welcome'; token: string; code: string }
  | { type: 'room'; room: RoomView }
  | { type: 'scores'; scores: number[] }
  | { type: 'error'; error: string }
  | { type: 'bye'; reason: string }
  | { type: 'ping' };

export interface Handlers {
  room: (room: RoomView) => void;
  scores: (scores: number[]) => void;
  /** Lost for now; trying to get back in. */
  retrying: () => void;
  ended: (why: string) => void;
}

const SAVED = 'snackrumble.seat';
const RETRY_FOR = 25_000;
/** A free Render service sleeps, and can take about a minute to start. */
const CONNECT_FOR = 80_000;

const WHY: Record<string, string> = {
  version: 'The game was updated. Reload the page and try again.',
  noRoom: 'There is no room with that code. Check the five letters.',
  roomFull: 'That room is full.',
  serverFull: 'The server is full. Try again in a few minutes.',
  badRequest: 'The server did not accept that. Reload the page and try again.',
  left: '',
  idle: 'The room closed because nobody was playing.',
  restart: 'The server restarted, so the room closed. Make a new one.',
  replaced: 'You opened this room in another tab, so this one stopped.',
};

export async function serverUrl(): Promise<string> {
  try {
    const config: { gameServerUrl?: string } = await (await fetch('/config.json')).json();
    if (config.gameServerUrl) return config.gameServerUrl;
  } catch {
    // The Vite dev server has no /config.json.
  }
  return location.protocol === 'http:' ? `ws://${location.hostname}:8787/snackrumble` : '';
}

export const hasSavedSeat = () => sessionStorage.getItem(SAVED) !== null;

export class Net {
  private ws: WebSocket | null = null;
  private seat: { code: string; token: string } | null = null;
  private closed = false;
  private lostAt = 0;
  private timer = 0;
  private readonly url: string;
  private readonly on: Handlers;

  constructor(url: string, on: Handlers) {
    this.url = url;
    this.on = on;
  }

  create(nickname: string, hero: number) {
    this.open({ type: 'create', nickname, hero });
  }

  join(code: string, nickname: string, hero: number) {
    this.open({ type: 'join', code, nickname, hero });
  }

  rejoin() {
    this.seat = JSON.parse(sessionStorage.getItem(SAVED)!);
    this.open({ type: 'rejoin', ...this.seat });
  }

  send(message: object) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  leave() {
    this.send({ type: 'leave' });
    this.end('left', false);
  }

  private end(why: string, tell = true) {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    sessionStorage.removeItem(SAVED);
    this.ws?.close();
    if (tell) this.on.ended(WHY[why] ?? why);
  }

  private open(hello: object) {
    const ws = new WebSocket(this.url);
    this.ws = ws;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => ws.close(), this.lostAt ? 5000 : CONNECT_FOR);
    ws.onopen = () => {
      clearTimeout(this.timer);
      ws.send(JSON.stringify({ v: PROTOCOL, ...hello }));
    };
    ws.onmessage = (e) => {
      if (this.closed || ws !== this.ws) return;
      const m: ServerMessage = JSON.parse(e.data);
      if (m.type === 'welcome') {
        this.lostAt = 0;
        this.seat = { code: m.code, token: m.token };
        sessionStorage.setItem(SAVED, JSON.stringify(this.seat));
      } else if (m.type === 'room') this.on.room(m.room);
      else if (m.type === 'scores') this.on.scores(m.scores);
      else if (m.type === 'error') this.end(m.error);
      else if (m.type === 'bye') this.end(m.reason);
    };
    ws.onclose = () => {
      if (this.closed || ws !== this.ws) return;
      clearTimeout(this.timer);
      if (!this.seat) return this.end("Couldn't reach the game server. Try again in a minute.");
      this.lostAt ||= Date.now();
      if (Date.now() - this.lostAt > RETRY_FOR) return this.end('Lost the connection to the room.');
      this.on.retrying();
      this.timer = window.setTimeout(() => this.open({ type: 'rejoin', ...this.seat }), 1200);
    };
  }
}
