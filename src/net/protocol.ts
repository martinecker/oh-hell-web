import type { Difficulty } from '../ai/ai';
import type { GameEvent, PlayerView } from '../engine/game';
import type { Rules } from '../engine/rules';
import type { Scoring } from '../engine/scoring';

/** What the person who opens a table decides about it. */
export interface TableOptions {
  players: 3 | 4;
  difficulty: Difficulty;
  roundPattern: Rules['roundPattern'];
  jokerTurnUp: Rules['jokerTurnUp'];
  scoring: Scoring;
}

export interface SeatInfo {
  name: string;
  /** 'open' seats go to the AI when the cards are dealt. 'ai' seats can still be taken by a late guest. */
  kind: 'human' | 'ai' | 'open';
  online: boolean;
}

export interface RoomInfo {
  options: TableOptions;
  playing: boolean;
  seats: SeatInfo[];
  /** The seat that may deal and clear seats before the game. */
  host: number;
  /** Seats that are done looking at the scores. */
  ready: number[];
}

export type ClientMessage =
  | { t: 'create'; name: string; options: TableOptions }
  /** Look at an invitation without sitting down. */
  | { t: 'peek'; code: string }
  /** With the `token` of an earlier visit this returns to the same seat. */
  | { t: 'join'; code: string; name: string; token?: string }
  | { t: 'start' }
  | { t: 'remove'; seat: number }
  | { t: 'bid'; bid: number }
  | { t: 'play'; card: number }
  | { t: 'ready' }
  | { t: 'leave' }
  | { t: 'ping' };

export type Refusal = 'gone' | 'full' | 'busy' | 'removed' | 'replaced' | 'bad';

export type ServerMessage =
  /** `base` is the address to invite people to, when the server knows a better one than the page does. */
  | { t: 'seated'; code: string; token: string; seat: number; base: string | null }
  | { t: 'room'; room: RoomInfo }
  /** Everything this seat may know, for setting the table up from nothing. */
  | { t: 'sync'; view: PlayerView }
  | { t: 'update'; events: GameEvent[]; view: PlayerView }
  | { t: 'refused'; why: Refusal }
  | { t: 'pong' };

export const ONLINE_PATH = 'online';
export const NAME_LENGTH = 12;
