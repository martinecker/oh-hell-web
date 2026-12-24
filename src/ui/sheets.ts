import { leaders, type RoundResult } from '../engine/game';
import { DEFAULT_RULES, describeChanges, describeRounds, FEWEST_CARDS, isHouseRules, MOST_CARDS, type Rules } from '../engine/rules';
import { describeScoring, presetName, scoreRound, SCORING_LIMITS, SCORING_PRESETS, type Scoring } from '../engine/scoring';
import type { SeatConfig } from '../host/host';
import { NAME_LENGTH, type RoomInfo } from '../net/protocol';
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

  title(s: Settings, on: { change: () => void; start: () => void; resume: (() => void) | null; rules: () => void; settings: () => void; online: () => void; rejoin: (() => void) | null }): void {
    const seats = h('div', { class: 'seats' });
    const skill = skillField(s, on.change);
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
      on.rejoin && h('button', { type: 'button', class: 'primary resume', onclick: on.rejoin }, 'Return to your online game'),
      on.resume && h('button', { type: 'button', class: 'primary resume', onclick: on.resume }, 'Continue your game'),
      field('Players', segmented('Players', [{ value: 3 as const, label: '3' }, { value: 4 as const, label: '4' }], s.players, (v) => {
        s.players = v;
        on.change();
        drawSeats();
        refresh();
      })),
      seats,
      skill,
      houseRules(s, on.change),
      scoringRules(s, on.change),
      note,
      h('div', { class: 'stack' }, start, h('button', { type: 'button', class: 'secondary', onclick: on.online }, 'Play online')),
      h('div', { class: 'links' },
        h('button', { type: 'button', class: 'link', onclick: on.rules }, 'How to play'),
        h('button', { type: 'button', class: 'link', onclick: on.settings }, 'Decks and settings'),
      ),
    );
  }

  // ------------------------------------------------------------ online

  /** Opening a table for others to join. */
  openTable(s: Settings, on: { change: () => void; open: () => void; back: () => void }): void {
    const open = h('button', { type: 'button', class: 'primary', onclick: on.open }, 'Get the link');
    const name = nameField(s, on.change, open);
    this.show('title-sheet', 'Play online',
      h('h2', {}, 'Play online'),
      h('p', { class: 'note' }, 'You get a link to send to the others. They open it, type a name and sit down. The AI fills the empty seats.'),
      name,
      field('Players', segmented('Players', [{ value: 3 as const, label: '3' }, { value: 4 as const, label: '4' }], s.players, (v) => { s.players = v; on.change(); })),
      skillField(s, on.change),
      houseRules(s, on.change),
      scoringRules(s, on.change),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'secondary', onclick: on.back }, 'Back'), open),
    );
  }

  /** What somebody sees who opened an invitation. Returns a function that keeps it up to date. */
  invited(s: Settings, on: { change: () => void; join: () => void; back: () => void }): (room: RoomInfo) => void {
    const join = h('button', { type: 'button', class: 'primary', onclick: on.join }, 'Take a seat');
    const name = nameField(s, on.change, join);
    const heading = h('h2', {});
    const seats = h('div', { class: 'seats' });
    const note = h('p', { class: 'note' });
    const scoring = h('p', { class: 'note' });
    this.show('title-sheet', 'Invitation', heading, seats, scoring, name, note,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'secondary', onclick: on.back }, 'No, thanks'), join));
    return (room) => {
      heading.textContent = `${room.seats[room.host]!.name || 'Somebody'} invites you to play`;
      seats.replaceChildren(...room.seats.map((seat, i) => seatRow(room, i, null, seat.kind === 'open' ? 'Open seat' : '')));
      const full = room.seats.every((seat) => seat.kind === 'human');
      scoring.textContent = rulesNote(room);
      name.hidden = join.hidden = full;
      note.textContent = full ? 'All seats are taken.' : room.playing ? 'The game is on. You take over for one of the AI players.' : '';
    };
  }

  /** The table before the first deal. Returns a function that keeps it up to date. */
  lobby(link: string, on: { start: () => void; remove: (seat: number) => void; leave: () => void }): (room: RoomInfo, me: number) => void {
    const seats = h('div', { class: 'seats' });
    const note = h('p', { class: 'note' });
    const scoring = h('p', { class: 'note' });
    const start = h('button', { type: 'button', class: 'primary', onclick: on.start }, 'Deal the cards');
    const address = h('input', { type: 'text', class: 'invite-link', readonly: true, value: link, 'aria-label': 'Invitation link', onclick: () => address.select() });
    const copy = h('button', { type: 'button', class: 'secondary', onclick: async () => {
      copy.textContent = (await copyText(address)) ? 'Copied' : 'Select and copy it above';
      setTimeout(() => (copy.textContent = 'Copy link'), 2500);
    } }, 'Copy link');
    const share = 'share' in navigator && matchMedia('(pointer: coarse)').matches
      && h('button', { type: 'button', class: 'secondary', onclick: () => void navigator.share({ title: 'Oh Hell', url: link }).catch(() => {}) }, 'Send link');
    this.show('title-sheet', 'Your table',
      h('h2', {}, 'Your table'),
      h('p', { class: 'note' }, 'Send this link to the people you want to play with:'),
      address,
      h('div', { class: 'row tight' }, copy, share),
      seats,
      scoring,
      note,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'secondary', onclick: on.leave }, 'Leave'), start),
    );
    return (room, me) => {
      const host = room.host === me;
      scoring.textContent = rulesNote(room);
      seats.replaceChildren(...room.seats.map((seat, i) =>
        seatRow(room, i, me, seat.kind === 'open' ? 'Open seat' : '', host && i !== me && seat.kind === 'human' ? () => on.remove(i) : undefined)));
      const open = room.seats.filter((seat) => seat.kind === 'open').length;
      start.hidden = !host;
      note.textContent = !host ? `Waiting for ${room.seats[room.host]!.name} to deal.`
        : open ? `${open === 1 ? 'The open seat goes' : 'Open seats go'} to the AI when you deal.` : 'Everybody is here.';
    };
  }

  /** Something that has to be read before going on. */
  notice(title: string, text: string, button: string): Promise<void> {
    return new Promise((done) => {
      this.show('curtain', title,
        h('h2', {}, title),
        h('p', { class: 'notice' }, text),
        h('button', { type: 'button', class: 'primary', onclick: () => { this.close(); done(); } }, button));
    });
  }

  // ------------------------------------------------------------ in game

  menu(online: boolean, on: { rules: () => void; settings: () => void; quit: () => void }): void {
    void this.modal('small', 'Menu',
      h('div', { class: 'stack' },
        h('button', { type: 'button', class: 'secondary', onclick: on.rules }, 'How to play'),
        h('button', { type: 'button', class: 'secondary', onclick: on.settings }, 'Decks and settings'),
        h('button', { type: 'button', class: 'secondary', onclick: on.quit }, 'Leave the table'),
      ),
      h('p', { class: 'note' }, online
        ? 'If you leave, the AI plays for you. Your seat stays yours, and you can return to it from the title screen.'
        : 'Your game is saved. You can continue it from the title screen.'),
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

  rules(r: Rules): Promise<void> {
    const plural = (n: number) => (n === 1 ? 'one card' : `${n} cards`);
    const [low, high] = [plural(r.minCards), plural(r.maxCards)];
    const rounds = {
      up: `The first round is ${low} each. Every round adds a card, up to ${r.maxCards}.`,
      down: `The first round is ${high} each. Every round has a card less, down to ${low}.`,
      upDown: `The first round is ${low} each. Every round adds a card, up to ${r.maxCards}, and then it goes back down to ${low}.`,
      downUp: `The first round is ${high} each. Every round has a card less, down to ${low}, and then it goes back up to ${r.maxCards}.`,
    }[r.roundPattern];
    const turnedJoker = !r.jokers ? '' : r.jokerTurnUp === 'burn' ? ' If that card is a joker, it is burned and another one is turned up.' : ' If that card is a joker, there is no trump this round.';
    const item = (title: string, text: string) => h('div', { class: 'rule' }, h('h3', {}, title), h('p', {}, text));
    return this.modal('', 'How to play',
      h('div', { class: 'rules' },
        item('The goal', 'Say exactly how many tricks you will take, then take exactly that many.'),
        item('Rounds', `${rounds} After the deal, one more card is turned up: its suit is trump.${turnedJoker}`),
        item('Bidding', 'The deck always lies to the left of the dealer. The player on that side bids and leads first, and the dealer bids last.' + (r.screwTheDealer ? ' The bids may never add up to the number of tricks, so somebody always has to miss.' : '')),
        item('Playing', 'Follow the suit that was led if you can. If you can’t, play anything. The highest trump takes the trick, or else the highest card of the led suit.'),
        r.jokers && item('Jokers', 'The two jokers beat everything, and you may play one at any time, even when you could follow suit. '
          + `If both land in one trick, the ${r.jokerDuel === 'second' ? 'second' : 'first'} one wins. `
          + (r.jokerLead === 'trump' ? 'A joker that is led counts as trump, so everyone who has trump must play it.' : 'After a joker is led, everyone may play anything.')),
        item('Scoring', describeScoring(r)),
        item('On a touch screen', 'Tap a card to lift it and tap it again to play it, or just flick it up onto the table. Pinch with two fingers to bring the played cards closer or to see the whole table.'),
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

function nameField(s: Settings, change: () => void, go: HTMLButtonElement): HTMLElement {
  const input = h('input', {
    type: 'text', class: 'name-input', maxlength: NAME_LENGTH, value: s.onlineName, 'aria-label': 'Your name', placeholder: 'Your name', autocomplete: 'nickname', spellcheck: 'false',
    oninput: () => { s.onlineName = input.value; go.disabled = !input.value.trim(); change(); },
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && !go.disabled) go.click(); },
  });
  go.disabled = !s.onlineName.trim();
  return h('div', { class: 'name-field' }, input);
}

function seatRow(room: RoomInfo, i: number, me: number | null, empty: string, remove?: () => void): HTMLElement {
  const { name, kind, online } = room.seats[i]!;
  const what = kind === 'ai' ? 'AI' : kind === 'human' && !online ? 'Offline' : i === me ? 'You' : '';
  return h('div', { class: `seat-row ${kind}` },
    h('div', { class: `avatar seat-${i}`, 'aria-hidden': 'true' }, h('span', {}, kind === 'open' ? '' : name.charAt(0).toUpperCase())),
    h('span', { class: 'seat-name' }, empty || name),
    what && h('span', { class: 'seat-what' }, what),
    remove && h('button', { type: 'button', class: 'link', 'aria-label': `Remove ${name}`, onclick: remove }, 'Remove'),
  );
}

/** Plain http pages, such as a game on the home network, have no clipboard interface. */
async function copyText(from: HTMLInputElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(from.value);
    return true;
  } catch {
    from.select();
    return document.execCommand('copy');
  }
}

function skillField(s: Settings, change: () => void): HTMLElement {
  return field('AI skill', segmented('AI skill',
    [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] as const satisfies { value: Settings['difficulty']; label: string }[],
    s.difficulty, (v) => { s.difficulty = v; change(); }));
}

/** A number between two buttons. Can be typed as well. */
function stepper(label: string, [min, max]: readonly [number, number], get: () => number, set: (n: number) => void): { row: HTMLElement; update: () => void } {
  const by = (d: number) => () => set(Math.min(max, Math.max(min, get() + d)));
  const less = h('button', { type: 'button', class: 'seg', 'aria-label': `${label}: less`, onclick: by(-1) }, '−');
  const more = h('button', { type: 'button', class: 'seg', 'aria-label': `${label}: more`, onclick: by(1) }, '+');
  const update = () => {
    const value = get();
    if (document.activeElement !== input || Number(input.value) !== value) input.value = String(value);
    less.disabled = value === min;
    more.disabled = value === max;
  };
  const input = h('input', {
    type: 'text', inputmode: 'numeric', maxlength: 3, 'aria-label': label, autocomplete: 'off',
    onfocus: () => input.select(),
    // Half typed numbers are left alone. What does not fit is put right on leaving the field.
    oninput: () => {
      const n = Number(input.value);
      if (/^\d+$/.test(input.value) && n >= min && n <= max) set(n);
    },
    onblur: update,
  });
  return { row: field(label, h('div', { class: 'segmented stepper' }, less, input, more)), update };
}

/** Buttons that wrap onto more lines, for choices too long for one row. */
function chips<T>(label: string, choices: { value: T; label: string }[], value: T | null, onChange: (v: T) => void): HTMLElement {
  return h('div', { class: 'presets', role: 'group', 'aria-label': label }, ...choices.map((c) =>
    h('button', { type: 'button', class: 'preset', 'aria-pressed': String(c.value === value), onclick: () => onChange(c.value) }, c.label)));
}

/** Everything about the rules but the scoring. */
function houseRules(s: Settings, change: () => void): HTMLElement {
  const name = h('span', {});
  const body = h('div', {});
  const set = (part: Partial<Rules>) => {
    s.rules = { ...s.rules, ...part };
    change();
    refresh();
  };
  const most = stepper('Most cards', [FEWEST_CARDS, MOST_CARDS], () => s.rules.maxCards, (maxCards) => set({ maxCards }));
  const order = h('div', {});
  const pick = <K extends keyof Rules>(key: K, label: string, choices: { value: Rules[K]; label: string }[]) =>
    field(label, segmented(label, choices, s.rules[key], (v) => set({ [key]: v } as Partial<Rules>)));
  const jokers = h('div', {});
  const reset = h('button', { type: 'button', class: 'link', onclick: () => {
    const { roundPattern, maxCards, screwTheDealer, jokers, jokerTurnUp, jokerDuel, jokerLead } = DEFAULT_RULES;
    set({ roundPattern, maxCards, screwTheDealer, jokers, jokerTurnUp, jokerDuel, jokerLead });
    build();
  } }, 'Back to our house rules');

  const refresh = () => {
    const house = isHouseRules(s.rules);
    name.textContent = `Rules: ${house ? 'Our house' : 'your own'}`;
    reset.hidden = house;
    jokers.hidden = !s.rules.jokers;
    most.update();
    order.replaceChildren(chips('Cards per round',
      (['up', 'down', 'upDown', 'downUp'] as const).map((value) => ({ value, label: describeRounds({ ...s.rules, roundPattern: value }) })),
      s.rules.roundPattern, (roundPattern) => set({ roundPattern })));
  };
  const build = () => {
    jokers.replaceChildren(
      pick('jokerTurnUp', 'Joker turned up', [{ value: 'burn', label: 'Burn it' }, { value: 'noTrump', label: 'No trump' }]),
      pick('jokerDuel', 'Two jokers in a trick', [{ value: 'second', label: '2nd wins' }, { value: 'first', label: '1st wins' }]),
      pick('jokerLead', 'A led joker asks for', [{ value: 'trump', label: 'Trump' }, { value: 'anything', label: 'Anything' }]),
    );
    body.replaceChildren(
      most.row,
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Cards per round')),
      order,
      pick('screwTheDealer', 'Bids may match the tricks', [{ value: false, label: 'Yes' }, { value: true, label: 'No' }]),
      pick('jokers', 'Jokers', [{ value: true, label: 'Two' }, { value: false, label: 'None' }]),
      jokers,
      reset,
    );
  };
  build();
  refresh();
  return h('details', { class: 'house' }, h('summary', {}, name), body);
}

/** What guests should know about the game before they sit down. */
const rulesNote = ({ options: { rules } }: RoomInfo): string =>
  [`Cards per round: ${describeRounds(rules)}.`, ...describeChanges(rules), describeScoring(rules)].join(' ');

/** Presets for how a round is scored, and every number to change by hand. */
function scoringRules(s: Settings, change: () => void): HTMLElement {
  const name = h('span', {});
  const presets = h('div', {});
  const example = h('p', { class: 'note' });
  const numbers: (() => void)[] = [];
  const set = (part: Partial<Scoring>) => {
    s.rules = { ...s.rules, ...part };
    change();
    refresh();
  };

  const number = (key: keyof typeof SCORING_LIMITS, label: string) => {
    const { row, update } = stepper(label, [0, SCORING_LIMITS[key]], () => s.rules[key], (n) => set({ [key]: n }));
    numbers.push(() => {
      update();
      if (key === 'freeMisses') row.hidden = s.rules.penaltyPerExtraMiss === 0;
    });
    return row;
  };
  const always = h('div', {});

  const refresh = () => {
    const current = presetName(s.rules);
    name.textContent = `Scoring: ${current ?? 'your own'}`;
    presets.replaceChildren(chips('Scoring presets', SCORING_PRESETS.map((p) => ({ value: p.name, label: p.name })), current,
      (v) => set(SCORING_PRESETS.find((p) => p.name === v)!.scoring)));
    always.replaceChildren(field('Tricks count after a miss', segmented('Tricks count after a miss',
      [{ value: true, label: 'Yes' }, { value: false, label: 'No' }], s.rules.tricksAlwaysCount, (v) => set({ tricksAlwaysCount: v }))));
    numbers.forEach((update) => update());
    const worth = [2, 1, 0].map((took) => `take ${took}: ${signed(scoreRound(s.rules, 2, took))}`);
    example.textContent = `For a bid of 2, ${worth.join(', ')}.`;
  };

  const rows = [
    number('madeBonus', 'Making your bid'),
    number('pointsPerTrick', 'Per trick taken'),
    always,
    number('penaltyPerExtraMiss', 'Lost per trick off'),
    number('freeMisses', 'Tricks off for free'),
  ];
  refresh();
  return h('details', { class: 'house' }, h('summary', {}, name), presets, example, ...rows);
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
