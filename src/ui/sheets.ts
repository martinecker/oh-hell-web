import { leaders, type RoundResult } from '../engine/game';
import type { SeatConfig } from '../host/host';
import type { Settings } from '../settings';
import { field, h, segmented } from './dom';
import { deckPicker } from './deckPicker';

/** Full-screen and modal panels. One at a time, except that `modal` may cover the title. */
export class Sheets {
  private current: HTMLElement | null = null;

  private cleanUp: (() => void) | null = null;

  /** `pause` is told when a panel the player opened covers a running game, and when it is gone. */
  constructor(private parent: HTMLElement, private pause: (on: boolean) => void) {}

  get open(): boolean {
    return this.current !== null;
  }

  close(): void {
    this.cleanUp?.();
    this.cleanUp = null;
    this.current?.remove();
    this.current = null;
  }

  private show(kind: string, label: string, ...content: (Node | string | false | null)[]): HTMLElement {
    this.close();
    const card = h('div', { class: 'sheet-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1' }, ...content);
    this.current = h('div', { class: `sheet ${kind}` }, card);
    this.parent.append(this.current);
    card.focus({ preventScroll: true });
    return this.current;
  }

  /** A modal with a close button. Resolves once it has been closed. */
  private modal(kind: string, title: string, ...content: (Node | string | false | null)[]): Promise<void> {
    return new Promise((done) => {
      const close = () => {
        this.close();
        done();
      };
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
      const sheet = this.show(kind, title,
        h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { type: 'button', class: 'tool', onclick: close }, 'Close')),
        ...content,
      );
      sheet.addEventListener('click', (e) => e.target === sheet && close());
      addEventListener('keydown', onKey);
      this.pause(true);
      this.cleanUp = () => {
        removeEventListener('keydown', onKey);
        this.pause(false);
      };
    });
  }

  // ------------------------------------------------------------ title

  title(s: Settings, on: { change: () => void; start: () => void; resume: (() => void) | null; rules: () => void; settings: () => void }): void {
    const seats = h('div', { class: 'seats' });
    const skill = field('AI skill', segmented('AI skill',
      [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] as const satisfies { value: Settings['difficulty']; label: string }[],
      s.difficulty, (v) => { s.difficulty = v; on.change(); }));
    const drawSeats = () => {
      seats.replaceChildren(
        ...Array.from({ length: s.players }, (_, i) =>
          h('div', { class: 'seat-row' },
            h('div', { class: `avatar seat-${i}`, 'aria-hidden': 'true' }, h('span', {}, String(i + 1))),
            h('input', {
              type: 'text', maxlength: 12, value: s.names[i]!, 'aria-label': `Name of player ${i + 1}`, autocomplete: 'off', spellcheck: 'false',
              oninput: (e: Event) => { s.names[i] = (e.target as HTMLInputElement).value; on.change(); },
            }),
            segmented(`Player ${i + 1} is`, [{ value: true, label: 'Human' }, { value: false, label: 'AI' }], s.humans[i]!, (v) => {
              s.humans[i] = v;
              on.change();
              refresh();
            }),
          ),
        ),
      );
    };
    const start = h('button', { type: 'button', class: on.resume ? 'secondary' : 'primary', onclick: on.start }, on.resume ? 'Start a new game' : 'Deal the cards');
    const note = h('p', { class: 'note' });
    const refresh = () => {
      const humans = s.humans.slice(0, s.players).filter(Boolean).length;
      start.disabled = humans === 0;
      skill.hidden = humans === s.players;
      note.textContent = humans === 0 ? 'At least one seat needs a human.'
        : humans > 1 ? 'Pass and play: the cards stay hidden while the device changes hands.' : '';
    };
    drawSeats();
    refresh();

    this.show('title-sheet', 'Oh Hell',
      h('div', { class: 'logo' }, h('span', { class: 'logo-horns', 'aria-hidden': 'true' }), h('h1', {}, 'Oh Hell')),
      on.resume && h('button', { type: 'button', class: 'primary resume', onclick: on.resume }, 'Continue your game'),
      field('Players', segmented('Players', [{ value: 3 as const, label: '3' }, { value: 4 as const, label: '4' }], s.players, (v) => {
        s.players = v;
        on.change();
        drawSeats();
        refresh();
      })),
      seats,
      skill,
      h('details', { class: 'house' },
        h('summary', {}, 'House rules'),
        field('Rounds', segmented('Rounds', [{ value: 'up' as const, label: '1 to 10' }, { value: 'upDown' as const, label: '1 to 10 to 1' }], s.roundPattern, (v) => { s.roundPattern = v; on.change(); })),
        field('Joker turned up', segmented('Joker turned up', [{ value: 'burn' as const, label: 'Burn it' }, { value: 'noTrump' as const, label: 'No trump' }], s.turnedJoker, (v) => { s.turnedJoker = v; on.change(); })),
      ),
      note,
      start,
      h('div', { class: 'links' },
        h('button', { type: 'button', class: 'link', onclick: on.rules }, 'How to play'),
        h('button', { type: 'button', class: 'link', onclick: on.settings }, 'Decks and settings'),
      ),
    );
  }

  // ------------------------------------------------------------ in game

  menu(on: { rules: () => void; settings: () => void; quit: () => void }): void {
    void this.modal('small', 'Menu',
      h('div', { class: 'stack' },
        h('button', { type: 'button', class: 'secondary', onclick: on.rules }, 'How to play'),
        h('button', { type: 'button', class: 'secondary', onclick: on.settings }, 'Decks and settings'),
        h('button', { type: 'button', class: 'secondary', onclick: on.quit }, 'Leave the table'),
      ),
      h('p', { class: 'note' }, 'Your game is saved. You can continue it from the title screen.'),
    );
  }

  settings(s: Settings, info: string, onChange: () => void): Promise<void> {
    const pick = <K extends keyof Settings>(key: K, label: string, choices: { value: Settings[K]; label: string }[]) =>
      field(label, segmented(label, choices, s[key], (v) => { s[key] = v; onChange(); }));
    return this.modal('small', 'Decks and settings',
      deckPicker(s.deck, (v) => { s.deck = v; onChange(); }),
      pick('sound', 'Sound', [{ value: true, label: 'On' }, { value: false, label: 'Off' }]),
      pick('speed', 'Game speed', [{ value: 'relaxed', label: 'Relaxed' }, { value: 'normal', label: 'Normal' }, { value: 'fast', label: 'Fast' }]),
      pick('felt', 'Felt', [{ value: 'emerald', label: 'Emerald' }, { value: 'crimson', label: 'Crimson' }, { value: 'midnight', label: 'Midnight' }]),
      pick('quality', 'Graphics', [{ value: 'auto', label: 'Auto' }, { value: 'high', label: 'High' }, { value: 'medium', label: 'Medium' }, { value: 'low', label: 'Low' }]),
      h('p', { class: 'note' }, info),
    );
  }

  rules(): Promise<void> {
    const item = (title: string, text: string) => h('div', { class: 'rule' }, h('h3', {}, title), h('p', {}, text));
    return this.modal('', 'How to play',
      h('div', { class: 'rules' },
        item('The goal', 'Say exactly how many tricks you will take, then take exactly that many.'),
        item('Rounds', 'The first round is one card each. Every round adds a card, up to ten. After the deal, one more card is turned up: its suit is trump. If that card is a joker, it is burned and another one is turned up.'),
        item('Bidding', 'The deck always lies to the right of the dealer. The player to the dealer’s left bids and leads first, and the dealer bids last. The bids may never add up to the number of tricks, so somebody always has to miss.'),
        item('Playing', 'Follow the suit that was led if you can. If you can’t, play anything. The highest trump takes the trick, or else the highest card of the led suit.'),
        item('Jokers', 'The two jokers beat everything, and you may play one at any time, even when you could follow suit. If both land in one trick, the second one wins. A joker that is led counts as trump, so everyone who has trump must play it.'),
        item('Scoring', 'Hit your bid for 10 points plus 4 per trick. Miss by one and you score nothing. Every trick beyond that costs 5 points.'),
        item('On a touch screen', 'Tap a card to lift it and tap it again to play it, or just flick it up onto the table.'),
      ),
    );
  }

  scores(seats: readonly SeatConfig[], results: readonly RoundResult[], scores: readonly number[]): Promise<void> {
    return this.modal('', 'Scores', results.length ? scoreTable(seats, results, scores) : h('p', { class: 'note' }, 'No rounds finished yet.'));
  }

  roundOver(seats: readonly SeatConfig[], results: readonly RoundResult[], scores: readonly number[], next: number): Promise<void> {
    const r = results.at(-1)!;
    const order = scores.map((_, i) => i).sort((a, b) => scores[b]! - scores[a]!);
    return new Promise((done) => {
      this.show('low', 'Round over',
        h('h2', {}, `Round ${results.length} is done`),
        h('div', { class: 'result-list' },
          ...order.map((i) =>
            h('div', { class: `result ${r.bids[i] === r.tricks[i] ? 'made' : ''}` },
              h('div', { class: `avatar seat-${i}`, 'aria-hidden': 'true' }, h('span', {}, seats[i]!.name.trim().charAt(0).toUpperCase() || '?')),
              h('span', { class: 'result-name' }, seats[i]!.name),
              h('span', { class: 'result-bid' }, `bid ${r.bids[i]}, took ${r.tricks[i]}`),
              h('span', { class: `result-points ${sign(r.points[i]!)}` }, signed(r.points[i]!)),
              h('b', { class: 'result-total' }, String(scores[i])),
            ),
          ),
        ),
        h('button', { type: 'button', class: 'primary', onclick: () => { this.close(); done(); } }, `Deal ${next} ${next === 1 ? 'card' : 'cards'}`),
      );
    });
  }

  gameOver(seats: readonly SeatConfig[], results: readonly RoundResult[], scores: readonly number[], localSeats: readonly number[]): Promise<'again' | 'title'> {
    const best = leaders(scores);
    const names = best.map((i) => seats[i]!.name);
    const solo = localSeats.length === 1 && best.length === 1 && best[0] === localSeats[0];
    const heading = solo ? 'You win!' : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)} tie` : `${names[0]} wins`;
    return new Promise((done) => {
      const end = (v: 'again' | 'title') => () => { this.close(); done(v); };
      this.show('', 'Game over',
        h('h2', { class: 'big' }, heading),
        h('p', { class: 'note centre' }, `with ${scores[best[0]!]} points`),
        scoreTable(seats, results, scores),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'secondary', onclick: end('title') }, 'Title screen'),
          h('button', { type: 'button', class: 'primary', onclick: end('again') }, 'Play again'),
        ),
      );
    });
  }

  /** Hides the table's secrets until the right player holds the device. */
  passTo(name: string): Promise<void> {
    return new Promise((done) => {
      this.show('curtain', `Pass to ${name}`,
        h('p', {}, 'Pass the device to'),
        h('h2', { class: 'big' }, name),
        h('button', { type: 'button', class: 'primary', onclick: () => { this.close(); done(); } }, 'Show my cards'),
      );
    });
  }
}

function scoreTable(seats: readonly SeatConfig[], results: readonly RoundResult[], scores: readonly number[]): HTMLElement {
  const best = leaders(scores);
  return h('div', { class: 'table-wrap' },
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Cards'), ...seats.map((s) => h('th', { scope: 'col' }, s.name)))),
      h('tbody', {},
        ...results.map((r) =>
          h('tr', {},
            h('th', { scope: 'row' }, String(r.cards)),
            ...seats.map((_, i) =>
              h('td', { class: r.bids[i] === r.tricks[i] ? 'made' : '' },
                h('span', { class: `points ${sign(r.points[i]!)}` }, signed(r.points[i]!)),
                h('small', {}, `${r.tricks[i]}/${r.bids[i]}`),
              ),
            ),
          ),
        ),
      ),
      h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, 'Total'), ...scores.map((s, i) => h('td', { class: best.includes(i) ? 'best' : '' }, String(s))))),
    ),
  );
}

const sign = (n: number): string => (n > 0 ? 'plus' : n < 0 ? 'minus' : 'zero');
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
