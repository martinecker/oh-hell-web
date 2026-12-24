import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { chooseAction } from '../src/ai/ai';
import type { PlayerView } from '../src/engine/game';
import { Rng } from '../src/engine/rng';
import { DEFAULT_RULES } from '../src/engine/rules';
import { SCORING_PRESETS } from '../src/engine/scoring';
import type { ClientMessage, RoomInfo, ServerMessage, TableOptions } from '../src/net/protocol';
import { serveOnline } from '../src/server/online';
import { GRACE, KEEP, Rooms, type Peer, type Think } from '../src/server/rooms';

const rng = new Rng(7);
const think: Think = async (view) => chooseAction(view, 'easy', rng);
const options: TableOptions = { players: 4, difficulty: 'easy', rules: DEFAULT_RULES };

/** A person at an online table, as far as the server can tell. */
class Guest implements Peer {
  base = null;
  got: ServerMessage[] = [];
  closed = false;
  view: PlayerView | null = null;
  room: RoomInfo | null = null;
  seat = -1;
  token = '';
  code = '';
  refused: string[] = [];
  constructor(readonly rooms: Rooms) {}
  send(m: ServerMessage): void {
    this.got.push(structuredClone(m));
    if (m.t === 'sync' || m.t === 'update') this.view = m.view;
    if (m.t === 'room') this.room = m.room;
    if (m.t === 'refused') this.refused.push(m.why);
    if (m.t === 'seated') Object.assign(this, { seat: m.seat, token: m.token, code: m.code });
  }
  close(): void {
    this.closed = true;
    this.rooms.drop(this);
  }
  say(m: ClientMessage | unknown): this {
    this.rooms.receive(this, m);
    return this;
  }
  /** Makes a move if it is this guest's turn. */
  move(): boolean {
    const v = this.view!;
    if (v.phase === 'roundOver' && !this.room!.ready.includes(this.seat)) return this.say({ t: 'ready' }), true;
    if (v.turn !== this.seat || (v.phase !== 'bidding' && v.phase !== 'playing')) return false;
    const a = chooseAction(v, 'easy', rng);
    if (a.type === 'bid') this.say({ t: 'bid', bid: a.bid });
    if (a.type === 'play') this.say({ t: 'play', card: a.card });
    return true;
  }
}

const settle = async () => {
  for (let i = 0; i < 60; i++) await Promise.resolve();
};

function open(rooms: Rooms, guests: string[], o = options): Guest[] {
  const host = new Guest(rooms).say({ t: 'create', name: 'Host', options: o });
  return [host, ...guests.map((name) => new Guest(rooms).say({ t: 'join', code: host.code, name }))];
}

async function playOut(guests: Guest[]): Promise<void> {
  for (let i = 0; i < 5000; i++) {
    await settle();
    if (guests[0]!.view!.phase === 'gameOver') return;
    guests.forEach((g) => g.move());
  }
  throw new Error('The game never ended');
}

describe('online tables', () => {
  let rooms: Rooms;
  beforeEach(() => void (rooms = new Rooms(think)));
  afterEach(() => void vi.useRealTimers());

  it('plays whole games with any mix of people and AI', async () => {
    for (const names of [[], ['Ann'], ['Ann', 'Bo', 'Cy']]) {
      const guests = open(rooms, names);
      guests[0]!.say({ t: 'start' });
      await playOut(guests);
      for (const g of guests) {
        expect(g.view!.results).toHaveLength(10);
        expect(g.view!.scores).toEqual(guests[0]!.view!.scores);
        expect(g.refused).toEqual([]);
      }
    }
  });

  it('never sends anybody a card they may not see', async () => {
    const guests = open(rooms, ['Ann', 'Bo']);
    guests[0]!.say({ t: 'start' });
    await playOut(guests);
    let checked = 0;
    // Rebuild each round's hands from what was played, then look for them in everybody else's messages.
    for (const g of guests) {
      for (const m of g.got) {
        if (m.t !== 'sync' && m.t !== 'update') continue;
        const v = m.view as PlayerView & Record<string, unknown>;
        expect(v['hands']).toBeUndefined();
        expect(v['rng']).toBeUndefined();
        expect(v.seat).toBe(g.seat);
        expect(v.hand).toHaveLength(v.handCounts[g.seat]!);
        for (const other of guests) {
          if (other === g) continue;
          const theirs = other.got.find((o) => (o.t === 'sync' || o.t === 'update') && o.view.round === v.round && o.view.phase === v.phase && o.view.history.length === v.history.length && o.view.trick.length === v.trick.length && o.view.bids.join() === v.bids.join());
          if (!theirs || (theirs.t !== 'sync' && theirs.t !== 'update')) continue;
          const { hand: _hand, legal: _legal, ...open } = v;
          const cards = new Set<number>([open.turnUp, ...open.burned, ...open.trick.map((p) => p.card), ...open.history.flat().map((p) => p.card)]);
          for (const c of theirs.view.hand) {
            expect(cards.has(c)).toBe(false);
            expect(v.hand).not.toContain(c);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('refuses moves out of turn, cards from nowhere and nonsense', async () => {
    const [a, b] = open(rooms, ['Ann', 'Bo', 'Cy']) as [Guest, Guest, Guest, Guest];
    const all = [a, b];
    b.say({ t: 'start' });
    expect(a.view).toBeNull(); // only the host deals
    a.say({ t: 'start' });
    const before = JSON.stringify(a.view);
    const idle = all.find((g) => g.view!.turn !== g.seat)!;
    for (const m of [{ t: 'bid', bid: 0 }, { t: 'bid', bid: '0' }, { t: 'bid' }, { t: 'play', card: idle.view!.hand[0] }, { t: 'play', card: {} }, { t: 'ready' }, { t: 'nextRound' }, { t: 'remove', seat: 0 }, null, 5, 'x', [], {}]) idle.say(m);
    expect(JSON.stringify(a.view)).toBe(before);
    const stranger = new Guest(rooms);
    for (const m of [{ t: 'start' }, { t: 'bid', bid: 0 }, { t: 'join', code: 'nope', name: 'X' }, { t: 'join', code: a.code, name: '  ' }, { t: 'join', code: a.code, name: 'Eve' }, { t: 'create', name: 'X', options: { ...options, players: 9 } }]) stranger.say(m);
    expect(stranger.refused).toEqual(['bad', 'bad', 'gone', 'bad', 'full', 'bad']);
    expect(stranger.view).toBeNull();
  });

  it('keeps a seat for somebody whose connection drops, and lets the AI cover', async () => {
    vi.useFakeTimers();
    const [a, b] = open(rooms, ['Ann']) as [Guest, Guest];
    a.say({ t: 'start' });
    await settle();
    while (b.view!.turn !== b.seat) { a.move(); await settle(); }
    rooms.drop(b);
    expect(a.room!.seats[b.seat]).toMatchObject({ name: 'Ann', kind: 'human', online: false });
    const waiting = JSON.stringify(a.view);
    await vi.advanceTimersByTimeAsync(GRACE - 1000);
    expect(JSON.stringify(a.view)).toBe(waiting);
    await vi.advanceTimersByTimeAsync(2000);
    expect(JSON.stringify(a.view)).not.toBe(waiting);

    const back = new Guest(rooms).say({ t: 'join', code: b.code, name: 'Ann', token: b.token });
    expect(back.seat).toBe(b.seat);
    expect(back.view).not.toBeNull();
    vi.useRealTimers();
    await playOut([a, back]);
  });

  it('gives a returning player their turn back before the grace period is over', async () => {
    vi.useFakeTimers();
    const [a] = open(rooms, []) as [Guest];
    a.say({ t: 'start' });
    await settle();
    expect(a.view!.turn).toBe(a.seat);
    rooms.drop(a);
    await vi.advanceTimersByTimeAsync(GRACE * 3); // nobody is there, so the table stands still
    const back = new Guest(rooms).say({ t: 'join', code: a.code, name: 'Host', token: a.token });
    await settle();
    expect(back.view!.turn).toBe(back.seat);
    expect(back.view!.history).toEqual(a.view!.history);
  });

  it('only counts the newest connection of a seat', () => {
    const [a, b] = open(rooms, ['Ann']) as [Guest, Guest];
    const again = new Guest(rooms).say({ t: 'join', code: a.code, name: 'Ann', token: b.token });
    expect(again.seat).toBe(b.seat);
    expect(b.refused).toEqual(['replaced']);
    expect(b.closed).toBe(true);
    expect(a.room!.seats[b.seat]!.online).toBe(true);
    b.say({ t: 'leave' });
    expect(a.room!.seats[b.seat]!.online).toBe(true);
  });

  it('waits for everybody present before the next round, and for nobody else', async () => {
    const [a, b] = open(rooms, ['Ann']) as [Guest, Guest];
    a.say({ t: 'start' });
    for (let i = 0; i < 100 && a.view!.phase !== 'roundOver'; i++) { await settle(); for (const g of [a, b]) if (g.view!.phase !== 'roundOver') g.move(); }
    a.say({ t: 'ready' });
    await settle();
    expect(a.view!.phase).toBe('roundOver');
    expect(b.room!.ready).toEqual([a.seat]);
    rooms.drop(b);
    expect(a.view!.phase).toBe('bidding');
    expect(a.view!.round).toBe(1);
  });

  it('starts another game with the same people', async () => {
    const [a, b] = open(rooms, ['Ann']) as [Guest, Guest];
    a.say({ t: 'start' });
    await playOut([a, b]);
    a.say({ t: 'ready' });
    b.say({ t: 'ready' });
    expect(a.view).toMatchObject({ round: 0, phase: 'bidding', results: [] });
  });

  it('handles coming and going before the deal', () => {
    const [a, b] = open(rooms, ['Host']) as [Guest, Guest];
    expect(a.room!.seats.map((s) => s.name)).toEqual(['Host', 'Host 2', '', '']);
    b.say({ t: 'remove', seat: 0 });
    a.say({ t: 'remove', seat: '1' });
    expect(a.room!.seats[1]!.kind).toBe('human');
    a.say({ t: 'remove', seat: 1 });
    expect(a.room!.seats[1]!.kind).toBe('open');
    expect(b.refused).toContain('removed');
    const c = new Guest(rooms).say({ t: 'peek', code: a.code });
    expect(c.room!.seats).toHaveLength(4);
    expect(c.seat).toBe(-1);
    c.say({ t: 'join', code: a.code, name: 'Cy\u202e\u0000 <b>' });
    expect(c.room!.seats[1]!.name).toBe('Cy <b>');
    a.say({ t: 'leave' });
    expect(c.room!.host).toBe(1);
    c.say({ t: 'leave' });
    expect(rooms.size).toBe(0);
  });

  it('scores by what the table agreed on, and refuses impossible numbers', async () => {
    const wizard = SCORING_PRESETS.find((p) => p.name === 'Wizard')!.scoring;
    const [a] = open(rooms, [], { ...options, rules: { ...DEFAULT_RULES, ...wizard } }) as [Guest];
    a.say({ t: 'start' });
    await playOut([a]);
    for (const r of a.view!.results) r.points.forEach((p, i) => expect(p).toBe(r.bids[i] === r.tricks[i] ? 20 + 10 * r.tricks[i]! : -10 * Math.abs(r.bids[i]! - r.tricks[i]!)));
    for (const bad of [{ maxCards: 40 }, { jokers: 'yes' }, { ...wizard, madeBonus: 1e9 }, { ...wizard, pointsPerTrick: -1 }, { ...wizard, freeMisses: 0.5 }, { ...wizard, tricksAlwaysCount: 1 }] as object[]) {
      expect(new Guest(rooms).say({ t: 'create', name: 'X', options: { ...options, rules: { ...DEFAULT_RULES, ...bad } } }).refused).toEqual(['bad']);
    }
  });

  it('lets a late guest take over from the AI', async () => {
    const [a] = open(rooms, []) as [Guest];
    a.say({ t: 'start' });
    await settle();
    const late = new Guest(rooms).say({ t: 'join', code: a.code, name: 'Late' });
    expect(late.seat).toBe(1);
    expect(late.view!.seat).toBe(1);
    await playOut([a, late]);
  });

  it('picks running games up after a restart, and forgets old ones', async () => {
    const [a] = open(rooms, []) as [Guest];
    a.say({ t: 'start' });
    await settle();
    rooms.drop(a);
    const saved = JSON.parse(JSON.stringify(rooms.save()));
    const next = new Rooms(think);
    next.load(saved);
    const back = new Guest(next).say({ t: 'join', code: a.code, name: 'Host', token: a.token });
    expect(back.view!.hand).toEqual(a.view!.hand);
    await playOut([back]);
    saved[0].lastSeen -= KEEP + 1000;
    const later = new Rooms(think);
    later.load(saved);
    expect(later.size).toBe(0);
  });
});

describe('the connection', () => {
  let server: Server;
  let stop: () => void;
  let url: string;
  beforeEach(async () => {
    server = createServer();
    stop = serveOnline(server, new Rooms(think));
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    url = `ws://localhost:${(server.address() as AddressInfo).port}/online`;
  });
  afterEach(() => {
    stop();
    server.close();
  });
  const connect = async () => {
    const ws = new WebSocket(url);
    const got: ServerMessage[] = [];
    ws.on('message', (d) => got.push(JSON.parse(String(d))));
    ws.on('error', () => {});
    await new Promise((done) => ws.on('open', done));
    return { ws, got, say: (m: unknown) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)) };
  };
  const closed = (ws: WebSocket) => new Promise((done) => (ws.readyState === ws.CLOSED ? done(0) : ws.on('close', done)));

  it('opens a table and offers an address other devices can use', async () => {
    const { ws, got, say } = await connect();
    say({ t: 'create', name: 'Host', options });
    await vi.waitFor(() => expect(got.map((m) => m.t)).toEqual(['seated', 'room']));
    const seated = got[0] as ServerMessage & { t: 'seated' };
    expect(seated.code).toMatch(/^[\w-]{16}$/);
    if (seated.base) expect(seated.base).toMatch(/^http:\/\/[\d.]+:\d+\/$/);
    ws.close();
  });

  it('cuts off garbage, oversized messages and floods without falling over', async () => {
    const garbage = await connect();
    garbage.say('{nope');
    await closed(garbage.ws);
    const big = await connect();
    big.say({ t: 'create', name: 'x'.repeat(5000), options });
    await closed(big.ws);
    const flood = await connect();
    for (let i = 0; i < 200; i++) flood.say({ t: 'ping' });
    await closed(flood.ws);
    const fine = await connect();
    fine.say({ t: 'ping' });
    await vi.waitFor(() => expect(fine.got).toEqual([{ t: 'pong' }]));
    fine.ws.close();
  });
});
