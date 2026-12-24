import { describe, expect, it } from 'vitest';
import { CLUBS, DIAMONDS, HEARTS, JOKER_A, JOKER_B, makeCard, SPADES, type Suit } from '../src/engine/cards';
import { DEFAULT_RULES as R, forbiddenBid, cleanRules, describeChanges, isHouseRules, legalCards, roundSizes, winningIndex } from '../src/engine/rules';
import { cleanScoring, describeScoring, HOUSE_SCORING, presetName, SCORING_PRESETS, scoreRound } from '../src/engine/scoring';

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
    expect(roundSizes({ ...R, roundPattern: 'down', maxCards: 4 })).toEqual([4, 3, 2, 1]);
    expect(roundSizes({ ...R, roundPattern: 'downUp', maxCards: 3 })).toEqual([3, 2, 1, 2, 3]);
  });
});

describe('following suit', () => {
  const hand = [c(CLUBS, '4'), c(HEARTS, '9'), JOKER_A];
  it('forces the led suit but always allows a joker', () => {
    expect(legalCards(hand, trick(c(HEARTS, '2')), SPADES, R)).toEqual([c(HEARTS, '9'), JOKER_A]);
  });
  it('allows anything when void', () => {
    expect(legalCards(hand, trick(c(DIAMONDS, '2')), HEARTS, R)).toEqual(hand);
  });
  it('asks for trump when a joker is led', () => {
    expect(legalCards(hand, trick(JOKER_B), CLUBS, R)).toEqual([c(CLUBS, '4'), JOKER_A]);
    expect(legalCards(hand, trick(JOKER_B), SPADES, R)).toEqual(hand);
  });
  it('does not make a joker holder follow a trump lead with it', () => {
    const h = [c(CLUBS, '4'), JOKER_A];
    expect(legalCards(h, trick(c(SPADES, '2')), SPADES, R)).toEqual(h);
  });
  it('asks for nothing when a joker is led without trump', () => {
    expect(legalCards(hand, trick(JOKER_B), null, R)).toEqual(hand);
  });
});

describe('winning a trick', () => {
  it('goes to the highest card of the led suit', () => {
    expect(winningIndex(trick(c(CLUBS, '9'), c(DIAMONDS, 'A'), c(CLUBS, 'K')), SPADES, R)).toBe(2);
  });
  it('goes to the highest trump', () => {
    expect(winningIndex(trick(c(CLUBS, 'A'), c(SPADES, '2'), c(SPADES, '3')), SPADES, R)).toBe(2);
  });
  it('goes to a joker over the ace of trump, before or after it', () => {
    expect(winningIndex(trick(c(SPADES, 'A'), JOKER_A, c(SPADES, 'K')), SPADES, R)).toBe(1);
    expect(winningIndex(trick(JOKER_A, c(SPADES, 'A'), c(SPADES, 'K')), SPADES, R)).toBe(0);
  });
  it('goes to the second joker, whichever one it is', () => {
    expect(winningIndex(trick(JOKER_A, c(SPADES, 'A'), JOKER_B), SPADES, R)).toBe(2);
    expect(winningIndex(trick(JOKER_B, JOKER_A, c(SPADES, 'A')), SPADES, R)).toBe(1);
  });
});

describe('scoring variants', () => {
  const by = (name: string) => SCORING_PRESETS.find((p) => p.name === name)!.scoring;
  const table = (name: string) => [[2, 2], [0, 0], [2, 1], [2, 3], [2, 0], [0, 4]].map(([bid, took]) => scoreRound(by(name), bid!, took!));
  it('match their rules', () => {
    expect(table('Our house')).toEqual([18, 10, 0, 0, -5, -15]);
    expect(table('Simple')).toEqual([12, 10, 0, 0, 0, 0]);
    expect(table('Every trick counts')).toEqual([12, 10, 1, 3, 0, 4]);
    expect(table('Wizard')).toEqual([40, 20, -10, -10, -20, -40]);
  });
  it('are recognised by their numbers', () => {
    for (const p of SCORING_PRESETS) expect(presetName({ ...p.scoring })).toBe(p.name);
    expect(presetName({ ...by('Simple'), freeMisses: 3 })).toBe('Simple');
    expect(presetName({ ...HOUSE_SCORING, madeBonus: 11 })).toBeNull();
  });
  it('are described correctly', () => {
    expect(describeScoring(HOUSE_SCORING)).toBe('Make your bid for 10 points plus 4 per trick. Miss by one and you score nothing. Every trick beyond that costs 5 points.');
    expect(describeScoring(by('Simple'))).toBe('Make your bid for 10 points plus 1 per trick. Miss it and you score nothing.');
    expect(describeScoring(by('Every trick counts'))).toBe('Every trick you take scores 1 point, and making your bid adds 10.');
    expect(describeScoring(by('Wizard'))).toBe('Make your bid for 20 points plus 10 per trick. Every trick you are off by costs 10 points.');
  });
  it('survive storage only when they make sense', () => {
    expect(cleanScoring({ ...HOUSE_SCORING, extra: 1 })).toEqual(HOUSE_SCORING);
    for (const bad of [null, 5, {}, { ...HOUSE_SCORING, madeBonus: '10' }, { ...HOUSE_SCORING, madeBonus: 101 }]) expect(cleanScoring(bad)).toBeNull();
  });
});

describe('joker variants', () => {
  it('let the first joker win', () => {
    const rules = { ...R, jokerDuel: 'first' as const };
    expect(winningIndex(trick(JOKER_A, c(SPADES, 'A'), JOKER_B), SPADES, rules)).toBe(0);
    expect(winningIndex(trick(c(SPADES, 'A'), JOKER_B, JOKER_A), SPADES, rules)).toBe(1);
  });
  it('let anything follow a led joker', () => {
    const hand = [c(CLUBS, '4'), c(HEARTS, '9')];
    expect(legalCards(hand, trick(JOKER_B), CLUBS, { ...R, jokerLead: 'anything' })).toEqual(hand);
    expect(legalCards(hand, trick(c(CLUBS, '2')), CLUBS, { ...R, jokerLead: 'anything' })).toEqual([c(CLUBS, '4')]);
  });
});

describe('checking rules', () => {
  it('accepts the house rules and refuses nonsense', () => {
    expect(cleanRules(JSON.parse(JSON.stringify(R)))).toEqual(R);
    for (const bad of [{ maxCards: 11 }, { maxCards: 2 }, { maxCards: 5.5 }, { roundPattern: 'x' }, { jokers: 1 }, { jokerDuel: null }, { jokerLead: 'all' }, { screwTheDealer: 'no' }, { madeBonus: -1 }]) {
      expect(cleanRules({ ...R, ...bad })).toBeNull();
    }
    expect(cleanRules({ ...R, minCards: 99 })!.minCards).toBe(1);
  });
  it('knows what differs from the house rules', () => {
    expect(isHouseRules({ ...R, madeBonus: 20 })).toBe(true);
    for (const own of [{ maxCards: 7 }, { roundPattern: 'down' as const }, { screwTheDealer: false }, { jokers: false }, { jokerDuel: 'first' as const }]) expect(isHouseRules({ ...R, ...own })).toBe(false);
    expect(describeChanges({ ...R, jokers: false, jokerDuel: 'first' })).toEqual(['No jokers.']);
  });
});
