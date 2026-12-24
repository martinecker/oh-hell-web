import type { Difficulty } from '../ai/ai';
import type { Action, GameEvent, PlayerView } from '../engine/game';

export interface SeatConfig {
  name: string;
  kind: 'human' | 'ai';
  difficulty: Difficulty;
  /** Only online: whether this person is connected right now. */
  online?: boolean;
}

/** One public event plus what each seat on this device may see right after it. */
export interface Update {
  event: GameEvent;
  views: Map<number, PlayerView>;
}

/**
 * The only thing the table and the interface talk to. `LocalHost` runs the
 * rules in this tab, `NetHost` passes on what a game server sends.
 */
export interface GameHost {
  readonly seats: readonly SeatConfig[];
  readonly localSeats: readonly number[];
  subscribe(listener: (update: Update) => void): () => void;
  submit(action: Action): void;
  /** Only online: people come and go, and the others have to be waited for. */
  onSeats?(listener: () => void): () => void;
  waitingFor?(): number[];
  dispose(): void;
}
