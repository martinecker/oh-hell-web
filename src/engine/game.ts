import { fullDeck, isJoker, sortHand, suitOf, type Card, type Suit } from './cards';
import { Rng } from './rng';
import { forbiddenBid, legalCards, roundSizes, winningIndex, type Play, type Rules } from './rules';
import { scoreRound } from './scoring';

export type Phase = 'bidding' | 'playing' | 'roundOver' | 'gameOver';

export interface RoundResult {
  cards: number;
  bids: number[];
  tricks: number[];
  points: number[];
}

/** The full, authoritative state. Plain JSON. Whoever hosts a game owns this. */
export interface GameState {
  rules: Rules;
  players: number;
  rng: number;
  phase: Phase;
  /** Index into roundSizes(rules). */
  round: number;
  cards: number;
  dealer: number;
  turn: number;
  hands: Card[][];
  turnUp: Card;
  /** Jokers turned up before `turnUp` and burned. Everybody saw them, nobody holds them. */
  burned: Card[];
  trump: Suit | null;
  bids: (number | null)[];
  tricksWon: number[];
  trick: Play[];
  /** Completed tricks of the current round, in order. */
  history: Play[][];
  results: RoundResult[];
  scores: number[];
}

export type Action =
  | { type: 'bid'; seat: number; bid: number }
  | { type: 'play'; seat: number; card: Card }
  | { type: 'nextRound' };

/** Public facts only: hidden cards never appear in an event. */
export type GameEvent =
  | { type: 'roundStarted'; cards: number; dealer: number; burned: Card[]; turnUp: Card; trump: Suit | null }
  | { type: 'bid'; seat: number; bid: number }
  | { type: 'played'; seat: number; card: Card }
  | { type: 'trickWon'; seat: number; trick: Play[]; winning: number }
  | { type: 'roundScored'; result: RoundResult }
  | { type: 'gameOver'; winners: number[] };

export interface Step {
  state: GameState;
  events: GameEvent[];
}

/** What one seat is allowed to know. AI and remote clients only ever see this. */
export interface PlayerView extends Omit<GameState, 'rng' | 'hands'> {
  seat: number;
  hand: Card[];
  handCounts: number[];
  legal: Card[];
  forbiddenBid: number | null;
  totalRounds: number;
}

export class IllegalAction extends Error {}

export function createGame(rules: Rules, players: number, seed: number): Step {
  if (players < 3 || players > 4) throw new IllegalAction('Oh Hell needs 3 or 4 players');
  if (players * rules.maxCards >= 54) throw new IllegalAction('Not enough cards for that many players');
  const rng = new Rng(seed);
  const dealer = rng.int(players);
  const state: GameState = {
    rules,
    players,
    rng: rng.state,
    phase: 'bidding',
    round: 0,
    cards: 0,
    dealer,
    turn: 0,
    hands: [],
    turnUp: 0,
    burned: [],
    trump: null,
    bids: [],
    tricksWon: [],
    trick: [],
    history: [],
    results: [],
    scores: Array(players).fill(0),
  };
  return deal(state);
}

function deal(state: GameState): Step {
  const { players, rules, dealer } = state;
  const rng = new Rng(state.rng);
  const cards = roundSizes(rules)[state.round]!;
  const deck = rng.shuffle(fullDeck(rules.jokers));
  const dealt = Array.from({ length: players }, (_, seat) => deck.slice(seat * cards, (seat + 1) * cards));

  let at = players * cards;
  const burned: Card[] = [];
  if (rules.jokerTurnUp === 'burn') while (isJoker(deck[at]!)) burned.push(deck[at++]!);
  const turnUp = deck[at]!;
  const trump = isJoker(turnUp) ? null : suitOf(turnUp);

  return {
    state: {
      ...state,
      rng: rng.state,
      phase: 'bidding',
      cards,
      turn: (dealer + 1) % players,
      hands: dealt.map((h) => sortHand(h, trump)),
      turnUp,
      burned,
      trump,
      bids: Array(players).fill(null),
      tricksWon: Array(players).fill(0),
      trick: [],
      history: [],
    },
    events: [{ type: 'roundStarted', cards, dealer, burned, turnUp, trump }],
  };
}

/** Pure transition. Throws IllegalAction and leaves `state` untouched on a bad move. */
export function applyAction(state: GameState, action: Action): Step {
  switch (action.type) {
    case 'bid':
      return bid(state, action.seat, action.bid);
    case 'play':
      return play(state, action.seat, action.card);
    case 'nextRound':
      return nextRound(state);
  }
}

function bid(state: GameState, seat: number, amount: number): Step {
  if (state.phase !== 'bidding') throw new IllegalAction('Not in the bidding phase');
  if (seat !== state.turn) throw new IllegalAction('Not your turn to bid');
  if (!Number.isInteger(amount) || amount < 0 || amount > state.cards) throw new IllegalAction('Bid out of range');
  if (amount === forbiddenBid(state.rules, state.cards, state.bids)) {
    throw new IllegalAction('The bids may not add up to the number of tricks');
  }
  const bids = state.bids.map((b, i) => (i === seat ? amount : b));
  const done = bids.every((b) => b !== null);
  return {
    state: {
      ...state,
      bids,
      phase: done ? 'playing' : 'bidding',
      turn: (seat + 1) % state.players, // after the dealer this is the first leader
    },
    events: [{ type: 'bid', seat, bid: amount }],
  };
}

function play(state: GameState, seat: number, card: Card): Step {
  if (state.phase !== 'playing') throw new IllegalAction('Not in the playing phase');
  if (seat !== state.turn) throw new IllegalAction('Not your turn to play');
  const hand = state.hands[seat]!;
  if (!hand.includes(card)) throw new IllegalAction('That card is not in your hand');
  if (!legalCards(hand, state.trick, state.trump, state.rules).includes(card)) throw new IllegalAction('You have to follow suit');

  const trick = [...state.trick, { seat, card }];
  const events: GameEvent[] = [{ type: 'played', seat, card }];
  const next: GameState = {
    ...state,
    hands: state.hands.map((h, i) => (i === seat ? h.filter((c) => c !== card) : h)),
    trick,
    turn: (seat + 1) % state.players,
  };
  if (trick.length < state.players) return { state: next, events };

  const winning = winningIndex(trick, state.trump, state.rules);
  const winner = trick[winning]!.seat;
  events.push({ type: 'trickWon', seat: winner, trick, winning });
  next.trick = [];
  next.history = [...state.history, trick];
  next.tricksWon = state.tricksWon.map((t, i) => (i === winner ? t + 1 : t));
  next.turn = winner;
  if (next.history.length < state.cards) return { state: next, events };

  const bids = state.bids as number[];
  const points = bids.map((b, i) => scoreRound(state.rules, b, next.tricksWon[i]!));
  const result: RoundResult = { cards: state.cards, bids: [...bids], tricks: next.tricksWon, points };
  next.results = [...state.results, result];
  next.scores = state.scores.map((s, i) => s + points[i]!);
  events.push({ type: 'roundScored', result });
  if (state.round + 1 < roundSizes(state.rules).length) {
    next.phase = 'roundOver';
  } else {
    next.phase = 'gameOver';
    events.push({ type: 'gameOver', winners: leaders(next.scores) });
  }
  return { state: next, events };
}

function nextRound(state: GameState): Step {
  if (state.phase !== 'roundOver') throw new IllegalAction('The round is not over');
  return deal({ ...state, round: state.round + 1, dealer: (state.dealer + 1) % state.players });
}

export function leaders(scores: readonly number[]): number[] {
  const best = Math.max(...scores);
  return scores.flatMap((s, i) => (s === best ? [i] : []));
}

export function viewFor(state: GameState, seat: number): PlayerView {
  const { rng: _rng, hands, ...open } = state;
  const hand = hands[seat]!;
  const myTurn = state.turn === seat;
  return {
    ...open,
    seat,
    hand: [...hand],
    handCounts: hands.map((h) => h.length),
    legal: myTurn && state.phase === 'playing' ? legalCards(hand, state.trick, state.trump, state.rules) : [],
    forbiddenBid: myTurn && state.phase === 'bidding' ? forbiddenBid(state.rules, state.cards, state.bids) : null,
    totalRounds: roundSizes(state.rules).length,
  };
}
