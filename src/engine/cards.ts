/**
 * Cards are plain integers so that game states are compact, serialisable and
 * cheap to simulate: 0..51 are suit * 13 + rank (rank 0 = two, 12 = ace) and
 * 52 / 53 are the two jokers.
 */
export type Card = number;
export type Suit = 0 | 1 | 2 | 3;

export const CLUBS = 0;
export const DIAMONDS = 1;
export const SPADES = 2;
export const HEARTS = 3;

export const DECK_SIZE = 54;
export const JOKER_A: Card = 52;
export const JOKER_B: Card = 53;

export const SUIT_SYMBOLS = ['♣', '♦', '♠', '♥'] as const;
export const SUIT_NAMES = ['Clubs', 'Diamonds', 'Spades', 'Hearts'] as const;
export const RANK_LABELS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
const RANK_NAMES = [
  'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace',
];

export const isJoker = (c: Card): boolean => c >= 52;
/** Only meaningful for non-jokers. */
export const suitOf = (c: Card): Suit => ((c / 13) | 0) as Suit;
/** Only meaningful for non-jokers. 0 = two, 12 = ace. */
export const rankOf = (c: Card): number => c % 13;
export const makeCard = (suit: Suit, rank: number): Card => suit * 13 + rank;
export const isRedSuit = (s: Suit): boolean => s === DIAMONDS || s === HEARTS;

export function cardName(c: Card): string {
  return isJoker(c) ? 'Joker' : `${RANK_NAMES[rankOf(c)]} of ${SUIT_NAMES[suitOf(c)]}`;
}

export function cardLabel(c: Card): string {
  return isJoker(c) ? 'Joker' : `${RANK_LABELS[rankOf(c)]}${SUIT_SYMBOLS[suitOf(c)]}`;
}

export const fullDeck = (jokers = true): Card[] => Array.from({ length: jokers ? DECK_SIZE : JOKER_A }, (_, i) => i);

/** Hand order: suits grouped with colours alternating, trump on the right, jokers last. */
export function sortHand(hand: readonly Card[], trump: Suit | null): Card[] {
  const key = (c: Card): number => {
    if (isJoker(c)) return 1000 + c;
    const s = suitOf(c);
    // Colours alternate round the suit numbers, so rotating them keeps neighbours apart.
    return ((s + 3 - (trump ?? HEARTS)) % 4) * 20 + rankOf(c);
  };
  return [...hand].sort((a, b) => key(a) - key(b));
}
