import { describe, expect, it } from 'vitest';
import { CLUBS, DIAMONDS, HEARTS, JOKER_A, JOKER_B, makeCard, SPADES, type Suit } from '../src/engine/cards';
import { DEFAULT_RULES as R, forbiddenBid, legalCards, roundSizes, scoreRound, winningIndex } from '../src/engine/rules';

const c = (s: Suit, label: string) =>
  makeCard(s, ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].indexOf(label));
const trick = (...cards: number[]) => cards.map((card, seat) => ({ seat, card }));

describe('scoring', () => {
  it('pays 10 plus 4 a trick for a made bid', () => {
    expect(scoreRound(R, 0, 0)).toBe(10);
    expect(scoreRound(R, 3, 3)).toBe(22);
  });
  it('gives nothing when off by one, either way', () => {
    expect(scoreRound(R, 3, 2)).toBe(0);
    expect(scoreRound(R, 3, 4)).toBe(0);
  });
  it('takes 5 for every trick off beyond the first', () => {
    expect(scoreRound(R, 3, 1)).toBe(-5);
    expect(scoreRound(R, 0, 4)).toBe(-15);
  });
});

describe('bidding', () => {
  it('only restricts the last bidder', () => {
    expect(forbiddenBid(R, 5, [2, null, null, 1])).toBeNull();
    expect(forbiddenBid(R, 5, [2, 1, null, 1])).toBe(1);
  });
  it('leaves everything open once the others have overbid', () => {
    expect(forbiddenBid(R, 2, [2, 1, null])).toBeNull();
  });
});

describe('rounds', () => {
  it('goes from 1 to 10 cards, and back down only if asked', () => {
    expect(roundSizes(R)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(roundSizes({ ...R, roundPattern: 'upDown' })).toHaveLength(19);
  });
});

describe('following suit', () => {
  const hand = [c(CLUBS, '4'), c(HEARTS, '9'), JOKER_A];
  it('forces the led suit but always allows a joker', () => {
    expect(legalCards(hand, trick(c(HEARTS, '2')), SPADES)).toEqual([c(HEARTS, '9'), JOKER_A]);
  });
  it('allows anything when void', () => {
    expect(legalCards(hand, trick(c(DIAMONDS, '2')), HEARTS)).toEqual(hand);
  });
  it('asks for trump when a joker is led', () => {
    expect(legalCards(hand, trick(JOKER_B), CLUBS)).toEqual([c(CLUBS, '4'), JOKER_A]);
    expect(legalCards(hand, trick(JOKER_B), SPADES)).toEqual(hand);
  });
  it('does not make a joker holder follow a trump lead with it', () => {
    const h = [c(CLUBS, '4'), JOKER_A];
    expect(legalCards(h, trick(c(SPADES, '2')), SPADES)).toEqual(h);
  });
  it('asks for nothing when a joker is led without trump', () => {
    expect(legalCards(hand, trick(JOKER_B), null)).toEqual(hand);
  });
});

describe('winning a trick', () => {
  it('goes to the highest card of the led suit', () => {
    expect(winningIndex(trick(c(CLUBS, '9'), c(DIAMONDS, 'A'), c(CLUBS, 'K')), SPADES)).toBe(2);
  });
  it('goes to the highest trump', () => {
    expect(winningIndex(trick(c(CLUBS, 'A'), c(SPADES, '2'), c(SPADES, '3')), SPADES)).toBe(2);
  });
  it('goes to a joker over the ace of trump, before or after it', () => {
    expect(winningIndex(trick(c(SPADES, 'A'), JOKER_A, c(SPADES, 'K')), SPADES)).toBe(1);
    expect(winningIndex(trick(JOKER_A, c(SPADES, 'A'), c(SPADES, 'K')), SPADES)).toBe(0);
  });
  it('goes to the second joker, whichever one it is', () => {
    expect(winningIndex(trick(JOKER_A, c(SPADES, 'A'), JOKER_B), SPADES)).toBe(2);
    expect(winningIndex(trick(JOKER_B, JOKER_A, c(SPADES, 'A')), SPADES)).toBe(1);
  });
});
