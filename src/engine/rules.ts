import { isJoker, rankOf, suitOf, type Card, type Suit } from './cards';

/**
 * Everything house-rule shaped lives here. The first block is what the house
 * rules spell out; the second block is choices they leave open.
 */
export interface Rules {
  minCards: number;
  maxCards: number;
  /** The bids of a round may not add up to the number of tricks. */
  screwTheDealer: boolean;
  madeBonus: number;
  pointsPerTrick: number;
  /** Tricks you may be off by before the penalty starts. */
  freeMisses: number;
  penaltyPerExtraMiss: number;

  /** 'up': 1..max. 'upDown': 1..max..1. */
  roundPattern: 'up' | 'upDown';
  /** A joker turned up for trump is burned and another card drawn, or leaves the round without trump. */
  jokerTurnUp: 'burn' | 'noTrump';
}

export const DEFAULT_RULES: Rules = {
  minCards: 1,
  maxCards: 10,
  screwTheDealer: true,
  madeBonus: 10,
  pointsPerTrick: 4,
  freeMisses: 1,
  penaltyPerExtraMiss: 5,
  roundPattern: 'up',
  jokerTurnUp: 'burn',
};

export function roundSizes(rules: Rules): number[] {
  const up: number[] = [];
  for (let n = rules.minCards; n <= rules.maxCards; n++) up.push(n);
  return rules.roundPattern === 'up' ? up : [...up, ...up.slice(0, -1).reverse()];
}

export function scoreRound(rules: Rules, bid: number, tricks: number): number {
  if (bid === tricks) return rules.madeBonus + rules.pointsPerTrick * tricks;
  const over = Math.abs(bid - tricks) - rules.freeMisses;
  return over > 0 ? -rules.penaltyPerExtraMiss * over : 0;
}

/** The bid the last bidder may not make, or null when every bid is open. */
export function forbiddenBid(rules: Rules, cards: number, bids: readonly (number | null)[]): number | null {
  if (!rules.screwTheDealer) return null;
  let open = 0;
  let sum = 0;
  for (const b of bids) {
    if (b === null) open++;
    else sum += b;
  }
  if (open !== 1) return null;
  const f = cards - sum;
  return f >= 0 && f <= cards ? f : null;
}

export interface Play {
  seat: number;
  card: Card;
}

/** The suit that has to be followed, or null when anything goes. A led joker asks for trump. */
export function ledSuit(trick: readonly Play[], trump: Suit | null): Suit | null {
  const lead = trick[0];
  if (!lead) return null;
  return isJoker(lead.card) ? trump : suitOf(lead.card);
}

export function legalCards(hand: readonly Card[], trick: readonly Play[], trump: Suit | null): Card[] {
  const led = ledSuit(trick, trump);
  if (led === null) return [...hand];
  const canFollow = hand.some((c) => !isJoker(c) && suitOf(c) === led);
  if (!canFollow) return [...hand];
  return hand.filter((c) => isJoker(c) || suitOf(c) === led);
}

/** Does `challenger`, played later, beat `current`? */
export function beats(challenger: Card, current: Card, trump: Suit | null): boolean {
  if (isJoker(challenger)) return true; // the later joker wins, too
  if (isJoker(current)) return false;
  const cs = suitOf(challenger);
  const ws = suitOf(current);
  if (cs === ws) return rankOf(challenger) > rankOf(current);
  return cs === trump;
}

/** Index into `trick` of the winning play. */
export function winningIndex(trick: readonly Play[], trump: Suit | null): number {
  let best = 0;
  for (let i = 1; i < trick.length; i++) {
    if (beats(trick[i]!.card, trick[best]!.card, trump)) best = i;
  }
  return best;
}
