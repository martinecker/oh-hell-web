import type { Difficulty } from '../ai/ai';
import type { Action, GameEvent, PlayerView } from '../engine/game';

export interface SeatConfig {
  name: string;
  kind: 'human' | 'ai';
  difficulty: Difficulty;
}

/** One public event plus what each seat on this device may see right after it. */
export interface Update {
  event: GameEvent;
  views: Map<number, PlayerView>;
}

/**
 * The only thing the table and the interface talk to. `LocalHost` runs the
 * rules in this tab; an online host would receive the same updates from a
 * server, with `localSeats` narrowed to the seats on this device.
 */
export interface GameHost {
  readonly seats: readonly SeatConfig[];
  readonly localSeats: readonly number[];
  subscribe(listener: (update: Update) => void): () => void;
  submit(action: Action): void;
  dispose(): void;
}
