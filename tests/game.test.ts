import { describe, expect, it } from 'vitest';
import { chooseAction, sampleHands, type Difficulty } from '../src/ai/ai';
import { isJoker, JOKER_A } from '../src/engine/cards';
import { applyAction, createGame, IllegalAction, viewFor, type GameState } from '../src/engine/game';
import { Rng } from '../src/engine/rng';
import { DEFAULT_RULES, legalCards, roundSizes, type Rules } from '../src/engine/rules';

function playOut(players: number, seed: number, levels: Difficulty[], rules = DEFAULT_RULES): GameState {
  const rng = new Rng(seed ^ 0x5bd1e995);
  let { state } = createGame(rules, players, seed);
  while (state.phase !== 'gameOver') {
    if (state.phase === 'roundOver') {
      const { bids, tricks, cards } = state.results.at(-1)!;
      if (rules.screwTheDealer) expect(bids.reduce((a, b) => a + b)).not.toBe(cards);
      expect(tricks.reduce((a, b) => a + b)).toBe(cards);
      state = applyAction(state, { type: 'nextRound' }).state;
    } else {
      state = applyAction(state, chooseAction(viewFor(state, state.turn), levels[state.turn]!, rng)).state;
    }
  }
  return state;
}

describe('a full game', () => {
  it.each([3, 4])('runs to the end with %i players and stays legal', (players) => {
    for (let seed = 1; seed <= 30; seed++) {
      const end = playOut(players, seed, Array(players).fill('easy'));
      expect(end.results).toHaveLength(10);
      const sums = end.scores.map((_, i) => end.results.reduce((t, r) => t + r.points[i]!, 0));
      expect(sums).toEqual(end.scores);
    }
  });

  it('works with every combination of rules', () => {
    let seed = 100;
    for (const players of [3, 4])
      for (const roundPattern of ['up', 'down', 'upDown', 'downUp'] as const)
        for (const screwTheDealer of [true, false])
          for (const jokers of [true, false])
            for (const jokerTurnUp of ['burn', 'noTrump'] as const)
              for (const jokerDuel of ['second', 'first'] as const)
                for (const jokerLead of ['trump', 'anything'] as const) {
                  const rules: Rules = { ...DEFAULT_RULES, maxCards: 3 + (seed % 8), roundPattern, screwTheDealer, jokers, jokerTurnUp, jokerDuel, jokerLead };
                  const end = playOut(players, seed++, Array(players).fill('easy'), rules);
                  expect(end.results.map((r) => r.cards)).toEqual(roundSizes(rules));
                }
    // The better AI guesses hidden cards, so it has to know the deck too.
    for (const own of [{ jokers: false }, { jokerDuel: 'first' as const, jokerLead: 'anything' as const }, { screwTheDealer: false, roundPattern: 'down' as const }]) {
      expect(playOut(4, seed++, Array(4).fill('normal'), { ...DEFAULT_RULES, ...own, maxCards: 8 }).results).toHaveLength(8);
    }
  });

  it('deals no jokers when there are none', () => {
    for (let seed = 0; seed < 50; seed++) {
      const { state } = createGame({ ...DEFAULT_RULES, jokers: false, roundPattern: 'down' }, 4, seed);
      expect([...state.hands.flat(), state.turnUp].some(isJoker)).toBe(false);
      expect(sampleHands(viewFor(state, 0), new Rng(seed)).flat().some(isJoker)).toBe(false);
    }
  });

  it('is reproducible from its seed', () => {
    expect(playOut(4, 7, Array(4).fill('easy'))).toEqual(playOut(4, 7, Array(4).fill('easy')));
  });

  it('survives a trip through JSON', () => {
    const { state } = createGame(DEFAULT_RULES, 4, 3);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('dealing', () => {
  it('burns a turned up joker and draws again, or plays without trump when set to', () => {
    let seen = 0;
    for (let seed = 0; seed < 400; seed++) {
      const a = createGame({ ...DEFAULT_RULES, jokerTurnUp: 'noTrump' }, 4, seed).state;
      const b = createGame(DEFAULT_RULES, 4, seed).state;
      expect(b.burned.every(isJoker)).toBe(true);
      expect(b.burned.length > 0).toBe(isJoker(a.turnUp));
      for (const c of b.burned) {
        expect(b.hands.flat()).not.toContain(c);
        expect(sampleHands(viewFor(b, 0), new Rng(seed)).flat()).not.toContain(c);
      }
      expect(isJoker(a.turnUp)).toBe(a.trump === null);
      expect(b.trump).not.toBeNull();
      if (isJoker(a.turnUp)) seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('illegal moves', () => {
  const { state } = createGame(DEFAULT_RULES, 3, 11);
  it('rejects bids out of turn, out of range and barred by the dealer rule', () => {
    expect(() => applyAction(state, { type: 'bid', seat: (state.turn + 1) % 3, bid: 0 })).toThrow(IllegalAction);
    expect(() => applyAction(state, { type: 'bid', seat: state.turn, bid: 2 })).toThrow(IllegalAction);
    let s = applyAction(state, { type: 'bid', seat: state.turn, bid: 0 }).state;
    s = applyAction(s, { type: 'bid', seat: s.turn, bid: 0 }).state;
    expect(() => applyAction(s, { type: 'bid', seat: s.turn, bid: 1 })).toThrow(IllegalAction);
    expect(applyAction(s, { type: 'bid', seat: s.turn, bid: 0 }).state.phase).toBe('playing');
  });
  it('rejects cards the seat does not hold', () => {
    let s = state;
    while (s.phase === 'bidding') s = applyAction(s, { type: 'bid', seat: s.turn, bid: 0 }).state;
    const other = s.hands[(s.turn + 1) % 3]![0]!;
    expect(() => applyAction(s, { type: 'play', seat: s.turn, card: other })).toThrow(IllegalAction);
  });
});

describe('what a seat can see', () => {
  it('never includes other hands or the generator', () => {
    const { state } = createGame(DEFAULT_RULES, 4, 5);
    const view = viewFor(state, 1) as unknown as Record<string, unknown>;
    expect(view.hands).toBeUndefined();
    expect(view.rng).toBeUndefined();
    expect(view.hand).toEqual(state.hands[1]);
  });

  it('guesses hidden hands consistently with the table', () => {
    const rng = new Rng(9);
    let { state } = createGame({ ...DEFAULT_RULES, minCards: 8 }, 4, 21);
    while (state.phase === 'bidding' || (state.phase === 'playing' && state.history.length < 5)) {
      const view = viewFor(state, state.turn);
      const hands = sampleHands(view, rng);
      expect(hands.map((h) => h.length)).toEqual(view.handCounts);
      expect(new Set(hands.flat()).size).toBe(hands.flat().length);
      expect(hands.flat()).not.toContain(view.turnUp);
      state = applyAction(state, chooseAction(view, 'easy', rng)).state;
    }
  });
});

describe('the AI', () => {
  it('gets better with difficulty', () => {
    const totals = [0, 0, 0];
    for (let seed = 1; seed <= 24; seed++) {
      const shift = seed % 3;
      const levels = (['easy', 'normal', 'hard'] as const).map((_, i) => (['easy', 'normal', 'hard'] as const)[(i + shift) % 3]!);
      const end = playOut(3, seed, [...levels]);
      end.scores.forEach((s, i) => (totals[(i + shift) % 3]! += s));
    }
    console.log('average final score, easy / normal / hard:', totals.map((t) => (t / 24).toFixed(1)).join(' / '));
    expect(totals[1]).toBeGreaterThan(totals[0]!);
    expect(totals[2]).toBeGreaterThan(totals[0]!);
  }, 120_000);

  it('only ever offers legal cards, joker included', () => {
    expect(legalCards([JOKER_A], [{ seat: 0, card: 0 }], null, DEFAULT_RULES)).toEqual([JOKER_A]);
  });
});
