import type { Card } from '../../engine/cards';
import { aviary } from './aviary';
import { celestial } from './celestial';
import { country } from './country';
import { deco } from './deco';
import { edo } from './edo';
import { french } from './french';
import { maskContext, type Ctx, type Deck } from './kit';
import { scifi } from './scifi';
import { steampunk } from './steampunk';
import { twinSuns } from './twinSuns';

export { CARD_H, CARD_W, cardPath, outline, type Cut, type Deck } from './kit';

export const DECKS = { deco, french, steampunk, scifi, celestial, edo, country, twinSuns, aviary } satisfies Record<string, Deck>;
export type DeckName = keyof typeof DECKS;
export const DECK_NAMES = Object.keys(DECKS) as DeckName[];

/** Draws a card, its back for `null`, or with `mask` only where its foil (red) and light (green) are. */
export function drawCard(ctx: Ctx, deck: Deck, card: Card | null, mask = false): void {
  const c = mask ? maskContext(ctx, deck) : ctx;
  if (card === null) deck.back(c);
  else deck.face(c, card);
}

const loaded = new Map<Deck, Promise<unknown>>();

/** Canvas text falls back silently, so the lettering has to be there before anything is drawn. */
export function loadLettering(deck: Deck): Promise<unknown> {
  let p = loaded.get(deck);
  if (!p) loaded.set(deck, (p = document.fonts.load(deck.font.replace('{}', '100'), 'JQKA0123456789OER')));
  return p;
}
