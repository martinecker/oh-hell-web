import { isJoker, rankOf, suitOf, type Card, type Suit } from './cards';
import { cleanScoring, HOUSE_SCORING, type Scoring } from './scoring';

/** Everything a house may want to play its own way. */
export interface Rules extends Scoring {
  minCards: number;
  /** The most cards anybody is dealt, up to MOST_CARDS. */
  maxCards: number;
  /** The bids of a round may not add up to the number of tricks. */
  screwTheDealer: boolean;

  /** 'up' is 1..max, 'down' is max..1, and the other two go both ways. */
  roundPattern: 'up' | 'down' | 'upDown' | 'downUp';
  /** Whether the two jokers are in the deck at all. */
  jokers: boolean;
  /** A joker turned up for trump is burned and another card drawn, or leaves the round without trump. */
  jokerTurnUp: 'burn' | 'noTrump';
  /** Which joker takes a trick with both of them in it. */
  jokerDuel: 'second' | 'first';
  /** A led joker asks for trump, or lets everybody play what they like. */
  jokerLead: 'trump' | 'anything';
}

export const FEWEST_CARDS = 3;
export const MOST_CARDS = 10;

export const DEFAULT_RULES: Rules = {
  minCards: 1,
  maxCards: 10,
  screwTheDealer: true,
  ...HOUSE_SCORING,
  roundPattern: 'up',
  jokers: true,
  jokerTurnUp: 'burn',
  jokerDuel: 'second',
  jokerLead: 'trump',
};

export function roundSizes(rules: Rules): number[] {
  const up: number[] = [];
  for (let n = rules.minCards; n <= rules.maxCards; n++) up.push(n);
  const down = [...up].reverse();
  switch (rules.roundPattern) {
    case 'up': return up;
    case 'down': return down;
    case 'upDown': return [...up, ...down.slice(1)];
    case 'downUp': return [...down, ...up.slice(1)];
  }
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

/** The suit that has to be followed, or null when anything goes. */
export function ledSuit(trick: readonly Play[], trump: Suit | null, rules: Rules): Suit | null {
  const lead = trick[0];
  if (!lead) return null;
  if (isJoker(lead.card)) return rules.jokerLead === 'trump' ? trump : null;
  return suitOf(lead.card);
}

export function legalCards(hand: readonly Card[], trick: readonly Play[], trump: Suit | null, rules: Rules): Card[] {
  const led = ledSuit(trick, trump, rules);
  if (led === null) return [...hand];
  const canFollow = hand.some((c) => !isJoker(c) && suitOf(c) === led);
  if (!canFollow) return [...hand];
  return hand.filter((c) => isJoker(c) || suitOf(c) === led);
}

/** Does `challenger`, played later, beat `current`? */
export function beats(challenger: Card, current: Card, trump: Suit | null, rules: Rules): boolean {
  if (isJoker(challenger)) return !isJoker(current) || rules.jokerDuel === 'second';
  if (isJoker(current)) return false;
  const cs = suitOf(challenger);
  const ws = suitOf(current);
  if (cs === ws) return rankOf(challenger) > rankOf(current);
  return cs === trump;
}

/** Index into `trick` of the winning play. */
export function winningIndex(trick: readonly Play[], trump: Suit | null, rules: Rules): number {
  let best = 0;
  for (let i = 1; i < trick.length; i++) {
    if (beats(trick[i]!.card, trick[best]!.card, trump, rules)) best = i;
  }
  return best;
}

/** "1 to 10 to 1" */
export function describeRounds(r: Rules): string {
  const [a, b] = [r.minCards, r.maxCards];
  return { up: [a, b], down: [b, a], upDown: [a, b, a], downUp: [b, a, b] }[r.roundPattern].join(' to ');
}

/** Whether everything but the scoring is as in `DEFAULT_RULES`. */
export function isHouseRules(r: Rules): boolean {
  return describeChanges(r).length === 0 && describeRounds(r) === describeRounds(DEFAULT_RULES);
}

/** Where a table departs from the house rules, apart from the rounds and the scoring. */
export function describeChanges(r: Rules): string[] {
  const changes: string[] = [];
  if (!r.screwTheDealer) changes.push('The bids may add up to the number of tricks.');
  if (!r.jokers) changes.push('No jokers.');
  else {
    if (r.jokerTurnUp === 'noTrump') changes.push('A turned up joker means no trump.');
    if (r.jokerDuel === 'first') changes.push('The first joker beats the second.');
    if (r.jokerLead === 'anything') changes.push('Anything goes after a led joker.');
  }
  return changes;
}

/** Checks rules that come from storage or the network. Null when they make no sense. */
export function cleanRules(o: unknown): Rules | null {
  const scoring = cleanScoring(o);
  if (!scoring) return null;
  const { maxCards, screwTheDealer, roundPattern, jokers, jokerTurnUp, jokerDuel, jokerLead } = o as Rules;
  const ok =
    Number.isInteger(maxCards) && maxCards >= FEWEST_CARDS && maxCards <= MOST_CARDS &&
    typeof screwTheDealer === 'boolean' && typeof jokers === 'boolean' &&
    ['up', 'down', 'upDown', 'downUp'].includes(roundPattern) &&
    ['burn', 'noTrump'].includes(jokerTurnUp) &&
    ['second', 'first'].includes(jokerDuel) &&
    ['trump', 'anything'].includes(jokerLead);
  return ok ? { ...DEFAULT_RULES, ...scoring, maxCards, screwTheDealer, roundPattern, jokers, jokerTurnUp, jokerDuel, jokerLead } : null;
}
