import { isJoker, isRedSuit, SUIT_NAMES, SUIT_SYMBOLS, type Suit } from '../engine/cards';
import type { PlayerView } from '../engine/game';
import type { SeatConfig } from '../host/host';
import { h } from './dom';

interface Plate {
  root: HTMLElement;
  letter: HTMLElement;
  name: HTMLElement;
  score: HTMLElement;
  tally: HTMLElement;
  bubble: HTMLElement;
}

/** Everything drawn over the table while a game is on. */
export class Hud {
  readonly root: HTMLElement;
  private bar: HTMLElement;
  private round = h('div', { class: 'round' });
  private trump = h('div', { class: 'trump' });
  private bidsNote = h('div', { class: 'bids-note' });
  private prompt = h('div', { class: 'prompt', role: 'status', 'aria-live': 'polite' });
  private banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
  /** Middle of each plate in CSS pixels, null for the viewer's own. */
  private spots: ({ x: number; y: number } | null)[] = [];
  private bidPanel = h('div', { class: 'bid-panel', hidden: true });
  private plates: Plate[] = [];
  private bannerTimer = 0;
  private placed = false;

  constructor(parent: HTMLElement, actions: { scores: () => void; menu: () => void }) {
    this.bar = h('header', { class: 'topbar' },
      h('div', { class: 'status' }, this.round, this.trump, this.bidsNote),
      h('div', { class: 'tools' },
        h('button', { type: 'button', class: 'tool', onclick: actions.scores }, 'Scores'),
        h('button', { type: 'button', class: 'tool', onclick: actions.menu }, 'Menu'),
      ),
    );
    this.root = h('div', { class: 'hud', hidden: true }, this.bar, this.banner, this.prompt, this.bidPanel);
    parent.append(this.root);
  }

  show(seats: readonly SeatConfig[]): void {
    for (const p of this.plates) p.root.remove();
    this.plates = seats.map((_, i) => {
      const score = h('span', { class: 'plate-score' }, '0');
      const letter = h('span', {});
      const name = h('span', { class: 'plate-name' });
      const tally = h('div', { class: 'plate-tally' });
      const bubble = h('div', { class: 'bubble' });
      const root = h('div', { class: `plate seat-${i}` },
        h('div', { class: 'avatar', 'aria-hidden': 'true' }, letter),
        h('div', { class: 'plate-text' }, name, score),
        h('span', { class: 'dealer-tag' }, 'Dealer'),
        tally,
        bubble,
      );
      this.root.append(root);
      return { root, letter, name, score, tally, bubble };
    });
    this.setSeats(seats);
    this.root.hidden = false;
    this.placed = false;
  }

  /** Online, names change when a guest takes over from the AI, and people drop out and return. */
  setSeats(seats: readonly SeatConfig[]): void {
    this.plates.forEach((p, i) => {
      const { name, kind, online } = seats[i]!;
      p.letter.textContent = name.trim().charAt(0).toUpperCase() || '?';
      p.name.textContent = name;
      const away = kind === 'human' && online === false;
      p.root.classList.toggle('away', away);
      p.root.title = away ? `${name} is offline` : '';
    });
    if (this.placed) this.placePlates();
  }

  hide(): void {
    this.root.hidden = true;
    this.closeBid();
    this.say('');
  }

  /** `at` gives the middle of a plate in CSS pixels, or null for the viewer's own. */
  position(viewer: number, at: (seat: number) => { x: number; y: number }, handTop: number, lift: number): void {
    // Plates glide when seats change places, but their first position is not a move.
    this.root.classList.toggle('still', !this.placed);
    this.placed = true;
    this.spots = this.plates.map((p, seat) => {
      p.root.classList.toggle('me', seat === viewer);
      return seat === viewer ? null : at(seat);
    });
    this.placePlates();
    this.root.style.setProperty('--hand-top', `${Math.round(handTop)}px`);
    this.root.style.setProperty('--lift', `${Math.round(lift)}px`);
  }

  /** Keeps every plate inside the screen, so it has to run again when their text changes width. */
  private placePlates(): void {
    const widths = this.plates.map((p) => p.root.offsetWidth);
    this.plates.forEach((p, seat) => {
      const spot = this.spots[seat];
      const half = widths[seat]! / 2 + 6;
      p.root.style.transform = spot
        ? `translate(${Math.min(innerWidth - half, Math.max(half, spot.x)).toFixed(1)}px, ${spot.y.toFixed(1)}px) translate(-50%, -50%)`
        : '';
    });
  }

  /** `trumpKnown` is false while the cards are being dealt, before one is turned up. */
  update(view: PlayerView, trumpKnown = true): void {
    this.round.replaceChildren(
      h('b', {}, `Round ${view.round + 1}`),
      h('span', {}, ` of ${view.totalRounds}`),
    );
    this.trump.replaceChildren(h('span', { class: 'trump-label' }, 'Trump'), trumpKnown ? suitTag(view.trump) : h('span', {}, '–'));
    this.trump.title = trumpKnown && isJoker(view.turnUp) ? 'A joker was turned up, so there is no trump this round' : '';
    const made = view.bids.filter((b) => b !== null);
    const sum = made.reduce<number>((a, b) => a + b!, 0);
    const tricks = view.cards === 1 ? '1 trick' : `${view.cards} tricks`;
    const settled = made.length === view.players;
    const gap = sum - view.cards;
    this.bidsNote.textContent = settled ? (gap > 0 ? `${gap} overbid` : gap < 0 ? `${-gap} underbid` : 'Bids match') : tricks;
    this.plates.forEach((p, seat) => {
      const bid = view.bids[seat]!;
      const won = view.tricksWon[seat]!;
      p.score.textContent = String(view.scores[seat]);
      // No tricks to count until everybody has bid.
      const bidding = view.phase === 'bidding';
      p.tally.replaceChildren(
        ...(bid === null ? [h('span', { class: 'none' }, '–')]
          : bidding ? [h('span', {}, 'Bid '), h('b', {}, String(bid))]
          : [h('b', {}, String(won)), h('span', {}, `/${bid}`)]),
      );
      p.tally.setAttribute('aria-label', bid === null ? 'No bid yet' : bidding ? `Bid ${bid}` : `${won} of ${bid} tricks`);
      p.root.classList.toggle('made', bid !== null && won === bid && !bidding);
      p.root.classList.toggle('dealer', view.dealer === seat);
      p.root.classList.toggle('over', bid !== null && won > bid);
      p.root.classList.toggle('turn', view.turn === seat && (view.phase === 'bidding' || view.phase === 'playing'));
    });
    if (this.placed) this.placePlates();
  }

  bubble(seat: number, text: string): void {
    const b = this.plates[seat]!.bubble;
    b.textContent = text;
    b.classList.remove('pop');
    void b.offsetWidth; // restart the animation
    b.classList.add('pop');
  }

  say(text: string): void {
    this.prompt.textContent = text;
    this.prompt.classList.toggle('on', text !== '');
  }

  flash(title: string, note = ''): void {
    clearTimeout(this.bannerTimer);
    this.banner.replaceChildren(h('strong', {}, title), ...(note ? [h('span', {}, note)] : []));
    this.banner.classList.add('on');
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('on'), 1700);
  }

  askBid(view: PlayerView): Promise<number> {
    return new Promise((done) => {
      const sum = view.bids.reduce<number>((a, b) => a + (b ?? 0), 0);
      const first = view.bids.every((b) => b === null);
      const pick = (n: number) => {
        removeEventListener('keydown', onKey);
        this.closeBid();
        done(n);
      };
      const onKey = (e: KeyboardEvent) => {
        if (document.querySelector('.sheet') || !/^\d$/.test(e.key)) return;
        const n = Number(e.key);
        if (n <= view.cards && n !== view.forbiddenBid) pick(n);
      };
      addEventListener('keydown', onKey);
      this.cancelBid = () => removeEventListener('keydown', onKey);
      this.bidPanel.replaceChildren(
        h('h2', {}, 'Your bid'),
        h('p', {}, view.forbiddenBid !== null
          ? `You bid last. Not ${view.forbiddenBid}: bids can't total ${view.cards}.`
          : first ? `${view.cards === 1 ? '1 trick is' : `${view.cards} tricks are`} up for grabs. You bid first.`
          : `The others have bid ${sum} of ${view.cards} so far.`),
        h('div', { class: 'bid-grid' },
          ...Array.from({ length: view.cards + 1 }, (_, n) =>
            h('button', { type: 'button', class: 'bid', disabled: n === view.forbiddenBid, 'aria-label': `Bid ${n}`, onclick: () => pick(n) }, String(n)),
          ),
        ),
      );
      this.bidPanel.hidden = false;
    });
  }

  private cancelBid: () => void = () => {};

  closeBid(): void {
    this.cancelBid();
    this.cancelBid = () => {};
    this.bidPanel.hidden = true;
  }
}

export function suitTag(trump: Suit | null): HTMLElement {
  if (trump === null) return h('span', { class: 'suit none' }, 'none');
  return h('span', { class: `suit ${isRedSuit(trump) ? 'red' : 'black'}`, 'aria-label': SUIT_NAMES[trump], role: 'img' }, SUIT_SYMBOLS[trump] + '\uFE0E');
}
