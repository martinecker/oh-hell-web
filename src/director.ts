import type { Sound } from './audio/sound';
import { isJoker, SUIT_NAMES } from './engine/cards';
import type { GameEvent, PlayerView } from './engine/game';
import { ledSuit, roundSizes } from './engine/rules';
import type { GameHost, Update } from './host/host';
import type { Stage } from './render/stage';
import type { TableView } from './render/tableView';
import type { Hud } from './ui/hud';
import type { Sheets } from './ui/sheets';

/**
 * Plays a host's updates out one after the other: animates each event, keeps
 * the interface in step, and asks the people at this device for their moves.
 * The host may be far ahead of what is on screen; nothing here minds.
 */
export class Director {
  /** What the person looking at the screen knows, as of the last update shown. */
  view: PlayerView | null = null;
  private queue: Update[] = [];
  private busy = false;
  private stopped = false;
  private viewer: number;
  private revealed: boolean;
  private readonly shared: boolean;
  private unsubscribe: () => void;
  private unwatch: (() => void) | undefined;
  /** Rewrites the line that says what everybody is waiting for, while there is one. */
  private waiting: (() => string) | null = null;

  constructor(
    private host: GameHost,
    private stage: Stage,
    private table: TableView,
    private hud: Hud,
    private sheets: Sheets,
    private sound: Sound,
    private onEnd: (choice: 'again' | 'title') => void,
  ) {
    this.viewer = host.localSeats[0]!;
    this.shared = host.localSeats.length > 1;
    this.revealed = !this.shared;
    table.reset(host.seats.length, this.viewer);
    hud.show(host.seats);
    this.unwatch = host.onSeats?.(() => {
      hud.setSeats(host.seats);
      if (this.waiting) hud.say(this.waiting());
    });
    this.unsubscribe = host.subscribe((u) => {
      this.queue.push(u);
      void this.pump();
    });
  }

  stop(): void {
    this.stopped = true;
    this.unsubscribe();
    this.unwatch?.();
    this.waiting = null;
    this.host.dispose();
    this.table.stopChoosing();
    this.hud.hide();
  }

  /** Puts the name plates where the table currently is. */
  reposition(moving = false): void {
    const { layout } = this.table;
    this.hud.position(this.viewer, (s) => this.table.plate(s), layout.handTop, layout.handSlots(1)[0]!.h * 0.2, moving);
  }

  private async pump(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    while (this.queue.length && !this.stopped) {
      const { event, views } = this.queue.shift()!;
      const before = this.view;
      if (this.waiting) this.wait(null);
      this.view = views.get(this.viewer)!;
      await this.present(event, this.view, before);
      if (this.stopped) return;
      if (!this.queue.length) await this.prompt(views);
    }
    this.busy = false;
  }

  /** Shows `text` until something happens, keeping it right as people come and go. */
  private wait(text: (() => string) | null): void {
    this.waiting = text;
    this.hud.say(text?.() ?? '');
  }

  /** Online, after the scores: everybody has to be done before the table goes on. */
  waitForOthers(): void {
    this.wait(() => {
      const names = this.host.waitingFor!().filter((s) => s !== this.viewer).map((s) => this.name(s));
      return names.length ? `Waiting for ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}` : '';
    });
  }

  private name(seat: number): string {
    return this.host.seats[seat]!.name;
  }

  /** Is this seat the one person who is at the device for the whole game? */
  private isMe(seat: number): boolean {
    return !this.shared && seat === this.viewer;
  }

  private async present(event: GameEvent, view: PlayerView, before: PlayerView | null): Promise<void> {
    const { clock } = this.stage;
    switch (event.type) {
      case 'roundStarted': {
        this.revealed = !this.shared;
        const underWay = view.phase !== 'bidding' || view.bids.some((b) => b !== null);
        const restored = !before && underWay;
        this.hud.update(view, restored);
        this.reposition();
        if (restored) {
          this.table.restore(view, this.revealed);
          await clock.wait(0.7);
          return;
        }
        this.hud.flash(`Round ${view.round + 1}`, `${view.cards === 1 ? '1 card' : `${view.cards} cards`} each, ${this.isMe(view.dealer) ? 'you deal' : `${this.name(view.dealer)} deals`}`);
        await this.table.deal(view, this.revealed);
        this.hud.update(view);
        this.hud.flash(
          event.trump === null ? 'No trump' : `${SUIT_NAMES[event.trump]} are trump`,
          isJoker(event.turnUp) ? 'A joker was turned up' : event.burned.length > 1 ? 'Both jokers were burned' : event.burned.length ? 'A joker was burned' : '',
        );
        // The bid panel takes the place of the message, so give whoever bids first time to read it.
        await clock.wait(this.host.localSeats.includes(view.turn) ? 1.3 : 0.5);
        return;
      }
      case 'bid':
        if (!this.isMe(event.seat)) await clock.wait(0.35);
        if (this.stopped) return;
        this.sound.chip();
        this.hud.update(view);
        this.hud.bubble(event.seat, `Bids ${event.bid}`);
        await clock.wait(0.45);
        return;
      case 'played':
        if (!this.host.localSeats.includes(event.seat)) await clock.wait(0.28);
        if (this.stopped) return;
        // A finished trick already counts in the view; hold that back until it is shown.
        this.hud.update(before && view.history.length > before.history.length ? { ...before, turn: -1 } : view);
        await this.table.play(event.seat, event.card, view.trump);
        return;
      case 'trickWon':
        this.hud.update({ ...view, phase: 'playing' });
        this.hud.bubble(event.seat, 'Takes it');
        await this.table.winTrick(event.seat, event.trick, event.winning);
        return;
      case 'roundScored': {
        const mine = this.shared ? null : event.result.bids[this.viewer] === event.result.tricks[this.viewer];
        if (mine !== null) this.sound[mine ? 'made' : 'missed']();
        this.hud.update(view);
        if (mine) this.hud.flash('Made it!', event.result.points[this.viewer] ? `+${event.result.points[this.viewer]} points` : '');
        await clock.wait(mine ? 1.2 : 0.7);
        return;
      }
      case 'gameOver':
        this.sound.made();
        this.table.celebrate();
        await clock.wait(0.8);
        return;
    }
  }

  /** Nothing left to show: does the game wait for somebody here? */
  private async prompt(views: Map<number, PlayerView>): Promise<void> {
    const view = this.view!;
    const { seats, localSeats } = this.host;

    if (view.phase === 'gameOver') {
      const choice = await this.sheets.gameOver(seats, view.results, view.scores, localSeats);
      if (!this.stopped) this.onEnd(choice);
      return;
    }
    if (view.phase === 'roundOver') {
      await this.sheets.roundOver(seats, view.results, view.scores, roundSizes(view.rules)[view.round + 1]!);
      if (this.stopped) return;
      this.host.submit({ type: 'nextRound' });
      if (this.host.waitingFor) this.waitForOthers();
      return;
    }

    const seat = view.turn;
    if (!localSeats.includes(seat)) {
      this.wait(() => {
        const { kind, online } = this.host.seats[seat]!;
        if (online === false && kind === 'human') return `${this.name(seat)} is offline, the AI plays for them soon`;
        return online ? `Waiting for ${this.name(seat)}` : `${this.name(seat)} is thinking`;
      });
      return;
    }
    if (this.shared) await this.handOver(seat, views.get(seat)!);
    if (this.stopped) return;
    const mine = this.view!;
    this.sound.yourTurn();
    if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(12);

    if (mine.phase === 'bidding') {
      this.hud.say('');
      const bid = await this.hud.askBid(mine);
      if (!this.stopped) this.host.submit({ type: 'bid', seat, bid });
      return;
    }
    const led = ledSuit(mine.trick, mine.trump, mine.rules);
    const mustFollow = mine.legal.length < mine.hand.length;
    this.hud.say(!mine.trick.length ? 'Your lead' : mustFollow && led !== null ? `Your turn, follow ${SUIT_NAMES[led].toLowerCase()}` : 'Your turn, play any card');
    this.table.choose(mine.legal, (card) => {
      this.hud.say('');
      this.host.submit({ type: 'play', seat, card });
    });
  }

  /** Pass and play: make sure `seat` holds the device before showing their cards. */
  private async handOver(seat: number, view: PlayerView): Promise<void> {
    if (seat === this.viewer && this.revealed) return;
    this.hud.say('');
    if (this.revealed) {
      this.revealed = false;
      await this.table.conceal();
    }
    this.viewer = seat;
    this.view = view;
    const seated = this.table.seatViewer(seat);
    this.reposition();
    await this.sheets.passTo(this.name(seat));
    await seated;
    if (this.stopped) return;
    this.revealed = true;
    await this.table.reveal(view.hand);
  }
}
