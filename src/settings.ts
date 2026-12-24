import type { Difficulty } from './ai/ai';
import type { Rules } from './engine/rules';
import type { DeckName } from './render/decks';
import type { Felt } from './render/room';
import type { Quality } from './render/stage';

export interface Settings {
  sound: boolean;
  speed: 'relaxed' | 'normal' | 'fast';
  deck: DeckName;
  felt: Felt;
  quality: Quality | 'auto';
  players: 3 | 4;
  names: string[];
  humans: boolean[];
  difficulty: Difficulty;
  /** The name others see at an online table. */
  onlineName: string;
  roundPattern: Rules['roundPattern'];
  /** Was `jokerTurnUp`, renamed so that the old default is not carried over from storage. */
  turnedJoker: Rules['jokerTurnUp'];
}

export const SPEEDS: Record<Settings['speed'], number> = { relaxed: 0.75, normal: 1.05, fast: 1.8 };

const DEFAULTS: Settings = {
  sound: true,
  speed: 'normal',
  deck: 'deco',
  felt: 'emerald',
  quality: 'auto',
  players: 4,
  names: ['You', 'Lilith', 'Mephisto', 'Azazel'],
  humans: [true, false, false, false],
  difficulty: 'normal',
  onlineName: '',
  roundPattern: 'up',
  turnedJoker: 'burn',
};

const KEY = 'oh-hell.settings';

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Not being able to remember settings is no reason to stop.
  }
}
