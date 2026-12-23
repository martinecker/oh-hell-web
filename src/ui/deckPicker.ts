import { JOKER_A } from '../engine/cards';
import { CARD_H, CARD_RADIUS, CARD_W, DECK_NAMES, DECKS, drawCard, loadLettering, type DeckName } from '../render/decks';
import { h } from './dom';

const QUEEN_OF_HEARTS = 49;
const W = 132;
const H = 99;

/** All the decks as small fans of cards, one of which is chosen. */
export function deckPicker(value: DeckName, onChange: (v: DeckName) => void): HTMLElement {
  const tiles = DECK_NAMES.map((name) => {
    const canvas = h('canvas', { 'aria-hidden': 'true' });
    void loadLettering(DECKS[name]).then(() => requestAnimationFrame(() => fan(canvas, name)));
    return h('button', {
      type: 'button',
      class: 'deck',
      'aria-pressed': String(name === value),
      onclick: () => {
        tiles.forEach((t, i) => t.setAttribute('aria-pressed', String(DECK_NAMES[i] === name)));
        onChange(name);
      },
    }, canvas, DECKS[name].label);
  });
  return h('div', { class: 'decks', role: 'group', 'aria-label': 'Card deck' }, ...tiles);
}

function fan(canvas: HTMLCanvasElement, name: DeckName): void {
  const scale = Math.max(2, devicePixelRatio);
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const k = 56 / CARD_W;
  for (const [card, x, turn] of [[null, 37, -0.24], [QUEEN_OF_HEARTS, 66, 0], [JOKER_A, 95, 0.24]] as const) {
    ctx.save();
    ctx.translate(x, 52 + Math.abs(turn) * 14);
    ctx.rotate(turn);
    ctx.scale(k, k);
    ctx.translate(-CARD_W / 2, -CARD_H / 2);
    ctx.beginPath();
    ctx.roundRect(0, 0, CARD_W, CARD_H, CARD_RADIUS);
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8 * scale;
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    drawCard(ctx, DECKS[name], card);
    ctx.restore();
  }
}
