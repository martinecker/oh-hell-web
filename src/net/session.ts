import type { Action, GameEvent, PlayerView } from '../engine/game';
import type { GameHost, SeatConfig, Update } from '../host/host';
import { ONLINE_PATH, type ClientMessage, type Refusal, type RoomInfo, type ServerMessage, type TableOptions } from './protocol';

export type Ending = Refusal | 'unreachable';

export interface SessionEvents {
  /** The room changed. `seat` is null while only looking at an invitation. */
  room(room: RoomInfo, seat: number | null): void;
  /** Set up a table for this game, from nothing. Also comes after a lost connection. */
  table(host: NetHost): void;
  /** The connection dropped (true) or is back (false). */
  offline(on: boolean): void;
  /** It is over and will not come back by itself. */
  ended(why: Ending): void;
}

/** Where this browser was sitting, to get back there after a reload. */
export interface Ticket {
  code: string;
  token: string;
  name: string;
}

const KEY = 'oh-hell.online';
const PING_EVERY = 12_000;
/** Without any word from the server for this long the connection counts as dead. */
const SILENCE = 9_000;

export function loadTicket(): Ticket | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Ticket | null;
    return t && typeof t.code === 'string' && typeof t.token === 'string' ? t : null;
  } catch {
    return null;
  }
}

export function dropTicket(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept, nothing to drop.
  }
}

type Intent =
  | { t: 'create'; name: string; options: TableOptions }
  | { t: 'peek'; code: string }
  | { t: 'join'; code: string; name: string; token?: string };

/** This browser's place at an online table. Reconnects by itself until told to stop. */
export class Session {
  room: RoomInfo | null = null;
  seat: number | null = null;
  /** The link to send to people. */
  invitation = '';
  private socket: WebSocket | null = null;
  private host: NetHost | null = null;
  private over = false;
  private tries = 0;
  private reached = false;
  private retry = 0;
  private pinger = 0;
  private deadline = 0;

  constructor(private intent: Intent, private on: SessionEvents) {
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('online', this.wake);
    this.connect();
  }

  get code(): string | null {
    return this.intent.t === 'create' ? null : this.intent.code;
  }

  /** From looking at an invitation to sitting down. */
  join(name: string): void {
    if (this.intent.t !== 'peek') return;
    this.intent = { t: 'join', code: this.intent.code, name };
    this.send(this.intent);
  }

  start(): void {
    this.send({ t: 'start' });
  }

  remove(seat: number): void {
    this.send({ t: 'remove', seat });
  }

  ready(): void {
    this.send({ t: 'ready' });
  }

  /** Gets up. During a game the seat stays reserved while the AI plays on, so the ticket is kept. */
  leave(): void {
    const over = this.host?.phase === 'gameOver';
    if (this.seat !== null && (!this.room?.playing || over)) dropTicket();
    this.send({ t: 'leave' });
    this.stop();
  }

  private stop(): void {
    this.over = true;
    clearTimeout(this.retry);
    clearInterval(this.pinger);
    clearTimeout(this.deadline);
    document.removeEventListener('visibilitychange', this.wake);
    removeEventListener('online', this.wake);
    const { socket } = this;
    this.socket = null;
    socket?.close();
  }

  private end(why: Ending): void {
    if (why === 'gone' || why === 'removed') dropTicket();
    this.stop();
    this.on.ended(why);
  }

  send(m: ClientMessage): void {
    // Whatever cannot be sent now is asked for again once the table is back.
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(m));
  }

  // ---------------------------------------------------------- the connection

  private connect(): void {
    const url = new URL(ONLINE_PATH, location.href.split(/[?#]/)[0]);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(url);
    this.socket = socket;
    this.expectWord();
    socket.onopen = () => {
      this.send(this.intent);
      clearInterval(this.pinger);
      this.pinger = window.setInterval(this.ping, PING_EVERY);
    };
    socket.onmessage = (e: MessageEvent<string>) => {
      if (this.socket !== socket) return;
      clearTimeout(this.deadline);
      if (!this.reached || this.tries) this.on.offline(false);
      this.reached = true;
      this.tries = 0;
      this.receive(JSON.parse(e.data) as ServerMessage);
    };
    socket.onclose = () => this.lost(socket);
  }

  private lost(socket: WebSocket): void {
    if (this.socket !== socket || this.over) return;
    this.socket = null;
    clearInterval(this.pinger);
    clearTimeout(this.deadline);
    this.tries++;
    if (!this.reached && this.tries >= 3) return this.end('unreachable');
    if (this.reached) this.on.offline(true);
    this.retry = window.setTimeout(() => this.connect(), Math.min(8000, 400 * 2 ** (this.tries - 1)));
  }

  private ping = (): void => {
    this.send({ t: 'ping' });
    this.expectWord();
  };

  private expectWord(): void {
    const { socket } = this;
    clearTimeout(this.deadline);
    this.deadline = window.setTimeout(() => {
      if (!socket) return;
      socket.close();
      this.lost(socket); // closing a dead connection properly can take a minute
    }, SILENCE);
  }

  /** A phone that was asleep finds out right away whether its connection survived. */
  private wake = (): void => {
    if (document.hidden || this.over) return;
    if (this.socket?.readyState === WebSocket.OPEN) this.ping();
    else if (!this.socket) {
      clearTimeout(this.retry);
      this.connect();
    }
  };

  private receive(m: ServerMessage): void {
    switch (m.t) {
      case 'seated': {
        const name = this.intent.t === 'peek' ? '' : this.intent.name;
        this.intent = { t: 'join', code: m.code, name, token: m.token };
        this.seat = m.seat;
        this.invitation = `${m.base ?? location.href.split(/[?#]/)[0]!}#join=${m.code}`;
        try {
          localStorage.setItem(KEY, JSON.stringify({ code: m.code, token: m.token, name } satisfies Ticket));
        } catch {
          // No way back after a reload then, but the game goes on.
        }
        return;
      }
      case 'room':
        this.room = m.room;
        this.host?.setRoom(m.room);
        this.on.room(m.room, this.seat);
        return;
      case 'sync':
        this.host = new NetHost(this, m.view, this.room!);
        this.on.table(this.host);
        return;
      case 'update':
        this.host?.push(m.events, m.view);
        return;
      case 'refused':
        if (m.why !== 'bad') this.end(m.why);
        return;
      case 'pong':
        return;
    }
  }
}

/** An online table as the director sees it: like any other, with one seat at this device. */
export class NetHost implements GameHost {
  seats: SeatConfig[] = [];
  readonly localSeats: readonly number[];
  private ready: number[] = [];
  private listeners = new Set<(u: Update) => void>();
  private roomListeners = new Set<() => void>();
  phase: PlayerView['phase'];

  constructor(private session: Session, private opening: PlayerView, room: RoomInfo) {
    this.localSeats = [opening.seat];
    this.phase = opening.phase;
    this.setRoom(room);
  }

  /** Call once the listeners are attached. */
  start(): void {
    const { cards, dealer, burned, turnUp, trump } = this.opening;
    this.push([{ type: 'roundStarted', cards, dealer, burned, turnUp, trump }], this.opening);
  }

  subscribe(listener: (u: Update) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onSeats(listener: () => void): () => void {
    this.roomListeners.add(listener);
    return () => this.roomListeners.delete(listener);
  }

  /** Who the table waits for before it goes on after the scores. */
  waitingFor(): number[] {
    return this.seats.flatMap((s, i) => (s.online && !this.ready.includes(i) ? [i] : []));
  }

  submit(action: Action): void {
    if (action.type === 'bid') this.session.send({ t: 'bid', bid: action.bid });
    else if (action.type === 'play') this.session.send({ t: 'play', card: action.card });
    else this.session.ready();
  }

  dispose(): void {
    this.listeners.clear();
    this.roomListeners.clear();
  }

  push(events: GameEvent[], view: PlayerView): void {
    this.phase = view.phase;
    const views = new Map([[view.seat, view]]);
    for (const event of events) for (const l of this.listeners) l({ event, views });
  }

  setRoom(room: RoomInfo): void {
    this.ready = room.ready;
    this.seats = room.seats.map((s) => ({
      name: s.name, kind: s.kind === 'human' ? 'human' : 'ai', difficulty: room.options.difficulty, online: s.online,
    }));
    for (const l of this.roomListeners) l();
  }
}
