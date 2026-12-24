import { DECK_SIZE, isJoker, rankOf, suitOf, type Card, type Suit } from '../engine/cards';
import type { Action, PlayerView } from '../engine/game';
import type { Rng } from '../engine/rng';
import { beats, forbiddenBid, type Play } from '../engine/rules';
import { scoreRound } from '../engine/scoring';

export type Difficulty = 'easy' | 'normal' | 'hard';

const SAMPLES: Record<Difficulty, number> = { easy: 0, normal: 30, hard: 220 };

/**
 * Picks a move from what the seat can legitimately see. Normal and hard deal
 * the unseen cards out at random many times (respecting suits players have
 * shown to be out of) and play each deal to the end with a quick policy.
 */
export function chooseAction(view: PlayerView, difficulty: Difficulty, rng: Rng): Action {
  return view.phase === 'bidding'
    ? { type: 'bid', seat: view.seat, bid: chooseBid(view, difficulty, rng) }
    : { type: 'play', seat: view.seat, card: chooseCard(view, difficulty, rng) };
}

// ---------------------------------------------------------------- bidding

function estimateTricks(hand: readonly Card[], trump: Suit | null, players: number): number {
  const trumps = trump === null ? 0 : hand.filter((c) => !isJoker(c) && suitOf(c) === trump).length;
  const crowd = players === 3 ? 1.15 : 1;
  let sum = 0;
  for (const c of hand) {
    if (isJoker(c)) sum += 0.95;
    else {
      const r = rankOf(c);
      if (suitOf(c) === trump) sum += Math.min(0.95, (0.2 + 0.055 * r + 0.04 * trumps) * crowd);
      else {
        const length = hand.filter((o) => !isJoker(o) && suitOf(o) === suitOf(c)).length;
        const base = r === 12 ? 0.72 : r === 11 ? 0.45 : r === 10 ? 0.22 : r >= 8 ? 0.08 : 0.02;
        sum += Math.max(0, base * crowd - Math.max(0, length - 3) * 0.08);
      }
    }
  }
  return sum;
}

function chooseBid(view: PlayerView, difficulty: Difficulty, rng: Rng): number {
  const n = view.cards;
  const open: number[] = [];
  for (let b = 0; b <= n; b++) if (b !== view.forbiddenBid) open.push(b);

  const estimate = estimateTricks(view.hand, view.trump, view.players);
  const samples = SAMPLES[difficulty];
  if (samples === 0) {
    const target = estimate + (rng.next() - 0.5) * 1.4;
    return nearest(open, target);
  }

  const candidates = open.filter((b) => Math.abs(b - estimate) <= 2.6);
  const totals = candidates.map(() => 0);
  for (let s = 0; s < samples; s++) {
    const hands = sampleHands(view, rng);
    for (let i = 0; i < candidates.length; i++) {
      const bids = [...view.bids];
      bids[view.seat] = candidates[i]!;
      fillBids(bids, hands, view);
      totals[i]! += rollout(view, hands, bids as number[], null);
    }
  }
  return candidates[argMax(totals)] ?? nearest(open, estimate);
}

/** Guess the bids of players who have yet to speak, in order, honouring the dealer rule. */
function fillBids(bids: (number | null)[], hands: Card[][], view: PlayerView): void {
  for (let k = 1; k <= view.players; k++) {
    const seat = (view.dealer + k) % view.players;
    if (bids[seat] !== null) continue;
    const barred = forbiddenBid(view.rules, view.cards, bids);
    const open: number[] = [];
    for (let b = 0; b <= view.cards; b++) if (b !== barred) open.push(b);
    bids[seat] = nearest(open, estimateTricks(hands[seat]!, view.trump, view.players));
  }
}

function nearest(options: number[], target: number): number {
  return options.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
}

// ---------------------------------------------------------------- playing

function chooseCard(view: PlayerView, difficulty: Difficulty, rng: Rng): Card {
  const legal = view.legal;
  if (legal.length === 1) return legal[0]!;
  const bids = view.bids as number[];
  const samples = SAMPLES[difficulty];
  if (samples === 0) {
    if (rng.next() < 0.12) return legal[rng.int(legal.length)]!;
    const need = bids[view.seat]! - view.tricksWon[view.seat]!;
    return quickPick(legal, view.trick, view.trump, need, view.players);
  }
  const totals = legal.map(() => 0);
  for (let s = 0; s < samples; s++) {
    const hands = sampleHands(view, rng);
    for (let i = 0; i < legal.length; i++) totals[i]! += rollout(view, hands, bids, legal[i]!);
  }
  return legal[argMax(totals)]!;
}

function strength(c: Card, trump: Suit | null): number {
  if (isJoker(c)) return 100;
  return rankOf(c) + (suitOf(c) === trump ? 30 : 0);
}

/** The policy every seat follows inside a simulated deal. */
function quickPick(legal: readonly Card[], trick: readonly Play[], trump: Suit | null, need: number, players: number): Card {
  let low = legal[0]!;
  let high = legal[0]!;
  for (const c of legal) {
    const s = strength(c, trump);
    if (s < strength(low, trump)) low = c;
    if (s > strength(high, trump)) high = c;
  }
  if (trick.length === 0) return need > 0 ? high : low;

  let best = trick[0]!.card;
  for (let i = 1; i < trick.length; i++) if (beats(trick[i]!.card, best, trump)) best = trick[i]!.card;

  let lowWin = -1;
  let highWin = -1;
  let lowLoss = -1;
  let highLoss = -1;
  for (const c of legal) {
    const s = strength(c, trump);
    if (beats(c, best, trump)) {
      if (lowWin < 0 || s < strength(lowWin, trump)) lowWin = c;
      if (highWin < 0 || s > strength(highWin, trump)) highWin = c;
    } else {
      if (lowLoss < 0 || s < strength(lowLoss, trump)) lowLoss = c;
      if (highLoss < 0 || s > strength(highLoss, trump)) highLoss = c;
    }
  }
  const last = trick.length === players - 1;
  if (need > 0) {
    if (lowWin < 0) return lowLoss;
    return last ? lowWin : highWin;
  }
  if (highLoss >= 0) return highLoss;
  return last ? highWin : lowWin;
}

/** Plays a guessed deal to the end of the round and scores it for `view.seat`. */
function rollout(view: PlayerView, dealt: Card[][], bids: number[], first: Card | null): number {
  const { players, trump, seat: me, rules } = view;
  const hands = dealt.map((h) => h.slice());
  const won = view.tricksWon.slice();
  let trick = view.trick.slice();
  let turn = view.phase === 'bidding' ? (view.dealer + 1) % players : view.turn;
  let forced = first;

  let left = 0;
  for (const h of hands) left += h.length;
  while (left > 0) {
    const hand = hands[turn]!;
    let card: Card;
    if (forced !== null) {
      card = forced;
      forced = null;
    } else {
      card = quickPick(quickLegal(hand, trick, trump), trick, trump, bids[turn]! - won[turn]!, players);
    }
    hand.splice(hand.indexOf(card), 1);
    left--;
    trick.push({ seat: turn, card });
    if (trick.length === players) {
      let best = trick[0]!;
      for (let i = 1; i < players; i++) if (beats(trick[i]!.card, best.card, trump)) best = trick[i]!;
      won[best.seat]!++;
      turn = best.seat;
      trick = [];
    } else turn = (turn + 1) % players;
  }

  let rivals = 0;
  for (let i = 0; i < players; i++) if (i !== me) rivals += scoreRound(rules, bids[i]!, won[i]!);
  return scoreRound(rules, bids[me]!, won[me]!) - (0.3 * rivals) / (players - 1);
}

function quickLegal(hand: Card[], trick: Play[], trump: Suit | null): Card[] {
  if (trick.length === 0) return hand;
  const lead = trick[0]!.card;
  const led = isJoker(lead) ? trump : suitOf(lead);
  if (led === null) return hand;
  let follows = false;
  for (const c of hand) if (!isJoker(c) && suitOf(c) === led) follows = true;
  return follows ? hand.filter((c) => isJoker(c) || suitOf(c) === led) : hand;
}

// ---------------------------------------------------------------- hidden cards

/** voids[seat][suit] is true once a seat failed to follow that suit. */
function knownVoids(view: PlayerView): boolean[][] {
  const voids = Array.from({ length: view.players }, () => [false, false, false, false]);
  for (const trick of [...view.history, view.trick]) {
    const lead = trick[0];
    if (!lead) continue;
    const led = isJoker(lead.card) ? view.trump : suitOf(lead.card);
    if (led === null) continue;
    for (const p of trick) if (!isJoker(p.card) && suitOf(p.card) !== led) voids[p.seat]![led] = true;
  }
  return voids;
}

export function sampleHands(view: PlayerView, rng: Rng): Card[][] {
  const seen = new Uint8Array(DECK_SIZE);
  seen[view.turnUp] = 1;
  for (const c of view.burned) seen[c] = 1;
  for (const c of view.hand) seen[c] = 1;
  for (const t of view.history) for (const p of t) seen[p.card] = 1;
  for (const p of view.trick) seen[p.card] = 1;
  const unseen: Card[] = [];
  for (let c = 0; c < DECK_SIZE; c++) if (!seen[c]) unseen.push(c);

  const voids = knownVoids(view);
  const freedom = (seat: number) => voids[seat]!.filter((v) => !v).length;
  const others = Array.from({ length: view.players }, (_, i) => i)
    .filter((i) => i !== view.seat)
    .sort((a, b) => freedom(a) - freedom(b));

  for (let attempt = 0; attempt < 6; attempt++) {
    const strict = attempt < 5;
    const pool = rng.shuffle(unseen.slice());
    const hands: Card[][] = Array.from({ length: view.players }, () => []);
    hands[view.seat] = view.hand.slice();
    let ok = true;
    for (const seat of others) {
      const want = view.handCounts[seat]!;
      const hand = hands[seat]!;
      for (let i = pool.length - 1; i >= 0 && hand.length < want; i--) {
        const c = pool[i]!;
        if (strict && !isJoker(c) && voids[seat]![suitOf(c)]) continue;
        hand.push(c);
        pool.splice(i, 1);
      }
      if (hand.length < want) ok = false;
    }
    if (ok) return hands;
  }
  throw new Error('Could not deal the unseen cards');
}

function argMax(values: number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i]! > values[best]!) best = i;
  return best;
}
