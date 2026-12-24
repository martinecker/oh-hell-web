import { randomBytes } from 'node:crypto';
import { chooseAction, type Difficulty } from '../ai/ai';
import { applyAction, createGame, IllegalAction, viewFor, type Action, type GameState, type PlayerView, type Step } from '../engine/game';
import { randomSeed, Rng } from '../engine/rng';
import { DEFAULT_RULES } from '../engine/rules';
import { cleanScoring } from '../engine/scoring';
import { NAME_LENGTH, type ClientMessage, type Refusal, type RoomInfo, type ServerMessage, type TableOptions } from '../net/protocol';

/** One connection. The rooms neither know nor care what carries it. */
export interface Peer {
  send(message: ServerMessage): void;
  close(): void;
  /** Where people can reach this server, if the page could not tell. */
  readonly base: string | null;
}

export type Think = (view: PlayerView, difficulty: Difficulty) => Promise<Action>;

interface Seat {
  name: string;
  /** Proves who sits here. Null while nobody does. */
  token: string | null;
  peer: Peer | null;
  /** The AI covers for an absent player from this time on. */
  coverFrom: number;
}

interface SavedRoom {
  code: string;
  options: TableOptions;
  owner: number;
  seats: { name: string; token: string | null }[];
  state: GameState | null;
  lastSeen: number;
}

/** How long a turn waits for a player whose connection dropped. */
export const GRACE = 25_000;
/** A room nobody is connected to is kept this long. */
export const KEEP = 48 * 3600_000;
const MAX_ROOMS = 200;
const AI_NAMES = ['Lilith', 'Mephisto', 'Azazel', 'Belial', 'Asmodeus', 'Moloch', 'Baphomet'];

const secret = (bytes: number) => randomBytes(bytes).toString('base64url');

class Room {
  readonly code: string;
  readonly seats: Seat[];
  lastSeen = Date.now();
  state: GameState | null = null;
  private owner = 0;
  private ready = new Set<number>();
  private thinking: GameState | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(readonly options: TableOptions, private think: Think, private changed: () => void, saved?: SavedRoom) {
    this.code = saved?.code ?? secret(12);
    this.seats = Array.from({ length: options.players }, (_, i) => ({
      name: saved?.seats[i]!.name ?? '', token: saved?.seats[i]!.token ?? null, peer: null, coverFrom: 0,
    }));
    if (saved) {
      this.state = saved.state;
      this.owner = saved.owner;
      this.lastSeen = saved.lastSeen;
    }
  }

  save(): SavedRoom {
    const { code, options, owner, state, lastSeen } = this;
    return { code, options, owner, state, lastSeen, seats: this.seats.map(({ name, token }) => ({ name, token })) };
  }

  get empty(): boolean {
    return this.seats.every((s) => s.token === null);
  }

  get deserted(): boolean {
    return this.seats.every((s) => s.peer === null);
  }

  info(): RoomInfo {
    return {
      options: this.options,
      playing: this.state !== null,
      seats: this.seats.map((s) => ({ name: s.name, kind: s.token ? 'human' : this.state ? 'ai' : 'open', online: s.peer !== null })),
      host: this.host,
      ready: [...this.ready],
    };
  }

  /** Whoever opened the table, or the first player present while they are away. */
  private get host(): number {
    if (this.seats[this.owner]!.peer) return this.owner;
    const present = this.seats.findIndex((s) => s.peer);
    return present < 0 ? this.owner : present;
  }

  // ---------------------------------------------------------- coming and going

  /** Sits `peer` down and returns the seat, or null when there is no room. */
  sit(peer: Peer, name: string, token?: string): number | null {
    let at = token ? this.seats.findIndex((s) => s.token === token) : -1;
    if (at < 0) {
      at = this.seats.findIndex((s) => s.token === null);
      if (at < 0) return null;
      const seat = this.seats[at]!;
      seat.name = ''; // the AI that sat here does not keep its name taken
      seat.name = this.unique(name);
      seat.token = secret(16);
    }
    const seat = this.seats[at]!;
    const old = seat.peer;
    seat.peer = peer;
    if (old && old !== peer) {
      old.send({ t: 'refused', why: 'replaced' });
      old.close();
    }
    peer.send({ t: 'seated', code: this.code, token: seat.token!, seat: at, base: peer.base });
    this.announce();
    if (this.state) peer.send({ t: 'sync', view: viewFor(this.state, at) });
    this.advance();
    return at;
  }

  /** The connection is gone. On purpose means nobody has to wait for them. */
  drop(at: number, peer: Peer, onPurpose: boolean): void {
    const seat = this.seats[at]!;
    if (seat.peer !== peer) return; // somebody else speaks for this seat by now
    seat.peer = null;
    seat.coverFrom = Date.now() + (onPurpose ? 0 : GRACE);
    this.lastSeen = Date.now();
    this.ready.delete(at);
    // Between games a seat is given up for good. During one it stays theirs.
    if (onPurpose && (!this.state || this.state.phase === 'gameOver')) this.vacate(at);
    this.announce();
    this.advance();
  }

  /** True when the seat is free now. */
  remove(by: number, at: number): boolean {
    const seat = this.seats[at];
    if (!Number.isInteger(at) || this.state || by !== this.host || at === by || !seat?.token) return false;
    seat.peer?.send({ t: 'refused', why: 'removed' });
    seat.peer?.close();
    seat.peer = null;
    this.vacate(at);
    this.announce();
    return true;
  }

  private vacate(at: number): void {
    const seat = this.seats[at]!;
    seat.token = null;
    seat.name = this.state ? this.aiName() : '';
    if (at === this.owner) {
      const next = this.seats.findIndex((s) => s.token !== null);
      if (next >= 0) this.owner = next;
    }
  }

  private unique(name: string): string {
    const taken = (n: string) => this.seats.some((s) => s.name.toLowerCase() === n.toLowerCase());
    if (!taken(name)) return name;
    for (let i = 2; ; i++) {
      const next = `${name.slice(0, NAME_LENGTH - 2)} ${i}`;
      if (!taken(next)) return next;
    }
  }

  private aiName(): string {
    return AI_NAMES.find((n) => !this.seats.some((s) => s.name.toLowerCase() === n.toLowerCase()))!;
  }

  announce(): void {
    const room = this.info();
    for (const s of this.seats) s.peer?.send({ t: 'room', room });
    this.changed();
  }

  // ---------------------------------------------------------- the game

  start(by: number): void {
    if (this.state || by !== this.host) return;
    this.begin();
  }

  private begin(): void {
    for (const s of this.seats) if (!s.token) s.name = '';
    for (const s of this.seats) if (!s.token) s.name = this.aiName();
    const { roundPattern, jokerTurnUp, scoring, players } = this.options;
    this.state = createGame({ ...DEFAULT_RULES, ...scoring, roundPattern, jokerTurnUp }, players, randomSeed()).state;
    this.ready.clear();
    this.announce();
    this.seats.forEach((s, i) => s.peer?.send({ t: 'sync', view: viewFor(this.state!, i) }));
    this.advance();
  }

  act(at: number, action: Action): void {
    if (!this.state) return;
    try {
      this.publish(applyAction(this.state, action));
    } catch (e) {
      if (!(e instanceof IllegalAction)) throw e;
      // Their table shows something else than ours. Set it straight.
      this.seats[at]!.peer?.send({ t: 'sync', view: viewFor(this.state, at) });
    }
  }

  setReady(at: number): void {
    const phase = this.state?.phase;
    if ((phase !== 'roundOver' && phase !== 'gameOver') || this.ready.has(at)) return;
    this.ready.add(at);
    this.announce();
    this.advance();
  }

  private publish(step: Step): void {
    this.state = step.state;
    this.seats.forEach((s, i) => s.peer?.send({ t: 'update', events: step.events, view: viewFor(step.state, i) }));
    this.changed();
    this.advance();
  }

  /** Does whatever does not need a person. Safe to call at any time. */
  private advance(): void {
    clearTimeout(this.timer);
    const { state } = this;
    if (!state || this.deserted) return;

    if (state.phase === 'roundOver' || state.phase === 'gameOver') {
      if (!this.seats.every((s, i) => !s.peer || this.ready.has(i))) return;
      if (state.phase === 'gameOver') return this.begin();
      this.ready.clear();
      this.announce();
      // A fresh seed every round, so that no hand gives away anything about later ones.
      this.publish(applyAction({ ...state, rng: randomSeed() }, { type: 'nextRound' }));
      return;
    }

    const seat = this.seats[state.turn]!;
    if (seat.peer || this.thinking === state) return;
    const wait = seat.token ? seat.coverFrom - Date.now() : 0;
    if (wait > 0) {
      this.timer = setTimeout(() => this.advance(), wait);
      return;
    }
    this.thinking = state;
    const view = viewFor(state, state.turn);
    void this.think(view, this.options.difficulty)
      .catch(() => chooseAction(view, 'easy', new Rng(randomSeed())))
      .then((action) => {
        if (this.thinking === state) this.thinking = null;
        // Somebody may have come back to play this turn themselves.
        if (this.state === state && !seat.peer) this.act(state.turn, action);
      });
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.state = null;
  }
}

/** All the tables of this server, and who sits where. */
export class Rooms {
  private rooms = new Map<string, Room>();
  private places = new Map<Peer, { room: Room; seat: number }>();

  constructor(private think: Think, private changed: () => void = () => {}) {}

  get size(): number {
    return this.rooms.size;
  }

  save(): SavedRoom[] {
    return [...this.rooms.values()].map((r) => r.save());
  }

  load(saved: SavedRoom[]): void {
    for (const s of saved) this.rooms.set(s.code, new Room(s.options, this.think, this.changed, s));
    this.sweep();
  }

  /** Forgets rooms nobody has been to for a long time. */
  sweep(): void {
    for (const room of this.rooms.values()) if (room.deserted && Date.now() - room.lastSeen > KEEP) this.close(room);
  }

  /** `data` comes straight from the network: nothing about it can be trusted. */
  receive(peer: Peer, data: unknown): void {
    const m = data as ClientMessage;
    if (typeof m !== 'object' || m === null) return this.refuse(peer, 'bad');
    const place = this.places.get(peer);

    switch (m.t) {
      case 'ping':
        return peer.send({ t: 'pong' });
      case 'create': {
        const name = cleanName(m.name);
        const options = cleanOptions(m.options);
        if (place || !name || !options) return this.refuse(peer, 'bad');
        if (this.rooms.size >= MAX_ROOMS) return this.refuse(peer, 'busy');
        const room = new Room(options, this.think, this.changed);
        this.rooms.set(room.code, room);
        this.places.set(peer, { room, seat: 0 });
        room.sit(peer, name);
        return;
      }
      case 'peek':
      case 'join': {
        const room = typeof m.code === 'string' ? this.rooms.get(m.code) : undefined;
        if (place) return this.refuse(peer, 'bad');
        if (!room) return this.refuse(peer, 'gone');
        if (m.t === 'peek') return peer.send({ t: 'room', room: room.info() });
        const name = cleanName(m.name);
        if (!name) return this.refuse(peer, 'bad');
        const seat = room.sit(peer, name, typeof m.token === 'string' ? m.token : undefined);
        if (seat === null) return this.refuse(peer, 'full');
        this.forget(room, seat);
        this.places.set(peer, { room, seat });
        return;
      }
    }

    if (!place) return this.refuse(peer, 'bad');
    const { room, seat } = place;
    switch (m.t) {
      case 'start':
        return room.start(seat);
      case 'remove':
        if (room.remove(seat, m.seat)) this.forget(room, m.seat);
        return;
      case 'bid':
        return room.act(seat, { type: 'bid', seat, bid: m.bid });
      case 'play':
        return room.act(seat, { type: 'play', seat, card: m.card });
      case 'ready':
        return room.setReady(seat);
      case 'leave':
        return this.drop(peer, true);
      default:
        return this.refuse(peer, 'bad');
    }
  }

  /** Call when a connection has closed, whatever the reason. */
  drop(peer: Peer, onPurpose = false): void {
    const place = this.places.get(peer);
    if (!place) return;
    this.places.delete(peer);
    place.room.drop(place.seat, peer, onPurpose);
    if (place.room.empty) this.close(place.room);
  }

  /** Whoever was connected to this seat no longer speaks for it. */
  private forget(room: Room, seat: number): void {
    for (const [p, at] of this.places) if (at.room === room && at.seat === seat) this.places.delete(p);
  }

  private close(room: Room): void {
    room.dispose();
    this.rooms.delete(room.code);
    this.changed();
  }

  private refuse(peer: Peer, why: Refusal): void {
    peer.send({ t: 'refused', why });
  }
}

function cleanName(name: unknown): string {
  if (typeof name !== 'string') return '';
  // Letters of any script are welcome, invisible and direction changing characters are not.
  return [...name.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim()].slice(0, NAME_LENGTH).join('').trim();
}

function cleanOptions(o: unknown): TableOptions | null {
  if (typeof o !== 'object' || o === null) return null;
  const { players, difficulty, roundPattern, jokerTurnUp } = o as TableOptions;
  const scoring = cleanScoring((o as TableOptions).scoring);
  const ok =
    (players === 3 || players === 4) &&
    ['easy', 'normal', 'hard'].includes(difficulty) &&
    ['up', 'upDown'].includes(roundPattern) &&
    ['burn', 'noTrump'].includes(jokerTurnUp);
  return ok && scoring ? { players, difficulty, roundPattern, jokerTurnUp, scoring } : null;
}
