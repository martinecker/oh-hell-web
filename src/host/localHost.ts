import { Brain } from '../ai/brain';
import { applyAction, createGame, viewFor, type Action, type GameState, type Step } from '../engine/game';
import { randomSeed } from '../engine/rng';
import { DEFAULT_RULES, type Rules } from '../engine/rules';
import type { GameHost, SeatConfig, Update } from './host';

export interface SavedGame {
  version: 1;
  seats: SeatConfig[];
  state: GameState;
}

const SAVE_KEY = 'oh-hell.game';

/** Hosts a game in this tab: authoritative state, AI seats and autosave. */
export class LocalHost implements GameHost {
  readonly localSeats: readonly number[];
  private state: GameState;
  private listeners = new Set<(u: Update) => void>();
  private brain = new Brain();
  private disposed = false;
  private opening: Step['events'];

  private constructor(readonly seats: readonly SeatConfig[], first: Step) {
    this.state = first.state;
    this.opening = first.events;
    this.localSeats = seats.flatMap((s, i) => (s.kind === 'human' ? [i] : []));
  }

  static create(seats: SeatConfig[], rules: Rules, seed = randomSeed()): LocalHost {
    return new LocalHost(seats, createGame(rules, seats.length, seed));
  }

  /** Picks a saved game back up. The table replays the current round's opening from the view. */
  static resume(saved: SavedGame): LocalHost {
    const { state } = saved;
    return new LocalHost(saved.seats, {
      state,
      events: [{ type: 'roundStarted', cards: state.cards, dealer: state.dealer, burned: state.burned, turnUp: state.turnUp, trump: state.trump }],
    });
  }

  /** Call once the listeners are attached. */
  start(): void {
    this.publish({ state: this.state, events: this.opening });
  }

  subscribe(listener: (u: Update) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  submit(action: Action): void {
    if (this.disposed) return;
    this.publish(applyAction(this.state, action));
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    this.brain.dispose();
  }

  private publish(step: Step): void {
    this.state = step.state;
    this.save();
    const views = new Map(this.localSeats.map((s) => [s, viewFor(this.state, s)]));
    for (const event of step.events) for (const l of this.listeners) l({ event, views });
    void this.runAi();
  }

  private async runAi(): Promise<void> {
    const { state } = this;
    if (state.phase !== 'bidding' && state.phase !== 'playing') return;
    const seat = this.seats[state.turn]!;
    if (seat.kind !== 'ai') return;
    const action = await this.brain.think(viewFor(state, state.turn), seat.difficulty);
    if (!this.disposed && this.state === state) this.submit(action);
  }

  private save(): void {
    try {
      if (this.state.phase === 'gameOver') localStorage.removeItem(SAVE_KEY);
      else {
        const saved: SavedGame = { version: 1, seats: [...this.seats], state: this.state };
        localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
      }
    } catch {
      // Private browsing or a full disk: the game just isn't resumable.
    }
  }
}

export function loadSavedGame(): SavedGame | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as SavedGame | null;
    if (saved?.version !== 1) return null;
    // Games saved before a rule became a choice were played by the default.
    saved.state.burned ??= [];
    saved.state.rules = { ...DEFAULT_RULES, ...saved.state.rules };
    return saved;
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing stored, nothing to clear.
  }
}
