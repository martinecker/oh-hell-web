import type { Difficulty } from './ai/ai';
import { cleanRules, DEFAULT_RULES, type Rules } from './engine/rules';
import type { DeckName } from './render/decks';
import type { Felt } from './render/room';
import type { Quality } from './render/stage';

export interface Settings {
  sound: boolean;
  speed: 'relaxed' | 'normal' | 'fast';
  deck: DeckName;
  felt: Felt;
  quality: Quality | 'auto';
  /** How close the table was pinched, null for what suits the screen. */
  zoom: number | null;
  players: 3 | 4;
  names: string[];
  humans: boolean[];
  difficulty: Difficulty;
  /** The name others see at an online table. */
  onlineName: string;
  rules: Rules;
}

export const SPEEDS: Record<Settings['speed'], number> = { relaxed: 0.75, normal: 1.05, fast: 1.8 };

const DEFAULTS: Settings = {
  sound: true,
  speed: 'normal',
  deck: 'deco',
  felt: 'emerald',
  quality: 'auto',
  zoom: null,
  players: 4,
  names: ['You', 'Lilith', 'Mephisto', 'Azazel'],
  humans: [true, false, false, false],
  difficulty: 'normal',
  onlineName: '',
  rules: DEFAULT_RULES,
};

const KEY = 'oh-hell.settings';

/** Rules used to be stored one by one. */
interface Earlier {
  roundPattern?: Rules['roundPattern'];
  turnedJoker?: Rules['jokerTurnUp'];
  scoring?: Partial<Rules>;
}

export function loadSettings(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> & Earlier;
    const { roundPattern = 'up', turnedJoker = 'burn', scoring, ...rest } = stored;
    const rules = cleanRules({ ...DEFAULT_RULES, roundPattern, jokerTurnUp: turnedJoker, ...scoring, ...stored.rules }) ?? DEFAULT_RULES;
    return { ...DEFAULTS, ...rest, rules };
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
