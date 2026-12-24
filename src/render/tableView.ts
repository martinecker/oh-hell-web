import * as THREE from 'three/webgpu';
import { isJoker, suitOf, type Card } from '../engine/cards';
import type { PlayerView } from '../engine/game';
import type { Play } from '../engine/rules';
import { Card3D, type CardArt, type MoveOptions, type Pose } from './cards3d';
import { Layout, MAX_ZOOM, type Insets } from './layout';
import type { Room } from './room';
import { Sparks } from './sparks';
import type { Stage } from './stage';
import { easeOut } from './tween';

const TRUMP_GLOW = '#ffb64a';
const JOKER_GLOW = '#ff3a12';
/** The scale of a burned card: too small to see, but not zero, which normals can't handle. */
const ASHES = 0.001;

export interface TableSounds {
  deal(): void;
  place(): void;
  sweep(): void;
  win(): void;
  joker(): void;
  hover(): void;
}

/**
 * The 54 physical cards and where they are. Knows nothing about whose turn it
 * is or how scoring works: the director tells it what happened.
 */
export class TableView {
  readonly layout: Layout;
  private cards: Card3D[];
  private sparks = new Sparks();
  private button: THREE.Mesh;
  private buttonMotion: { cancel(): void } | null = null;

  private stock: Card3D[] = [];
  private trump: Card3D | null = null;
  private burned: Card3D[] = [];
  private hands: Card3D[][] = [];
  private trick: { seat: number; card: Card3D }[] = [];
  private piles: Card3D[][][] = [];

  private players = 4;
  private viewer = 0;
  private revealed = false;
  private dealer = 0;
  private jitter = new Map<Card3D, number>();

  private playable: Set<Card> | null = null;
  private onPlay: ((card: Card) => void) | null = null;
  private hovered: Card3D | null = null;
  private armed: Card3D | null = null;
  private drag: { card: Card3D; x: number; y: number; moved: boolean } | null = null;
  private flash = 0;
  private touches = new Map<number, { x: number; y: number }>();
  /** While two fingers are down: how far apart they were, and the zoom they started from. */
  private pinch: { span: number; zoom: number } | null = null;

  /** The camera moved, so whatever is drawn over the table has to follow. */
  onCamera: () => void = () => {};
  /** The player zoomed the table. */
  onZoom: (zoom: number) => void = () => {};

  constructor(private stage: Stage, private room: Room, art: CardArt, private sounds: TableSounds) {
    this.layout = new Layout(stage);
    this.cards = Array.from({ length: 54 }, () => new Card3D(art, stage.clock));
    for (const c of this.cards) {
      this.jitter.set(c, Math.random() * 2 - 1);
      stage.scene.add(c.mesh);
    }
    this.button = dealerButton();
    stage.scene.add(this.sparks.object, this.button);
    this.stock = [...this.cards];
    stage.onTick((dt) => this.tick(dt));
    this.listen();
  }

  // -------------------------------------------------------------- setup

  /** Draws every kind of effect once, so that none has to be compiled in the middle of a game. */
  warmUp(): void {
    for (const c of this.cards.slice(-2)) c.glow = 0.05;
    this.cards.at(-1)!.setFace(0);
  }

  /** Clears the table for a game with this many players. */
  reset(players: number, viewer: number): void {
    this.players = players;
    this.viewer = viewer;
    this.revealed = false;
    this.stock = [...this.cards];
    this.trump = null;
    this.burned = [];
    this.trick = [];
    this.hands = Array.from({ length: players }, () => []);
    this.piles = Array.from({ length: players }, () => []);
    for (const c of this.cards) {
      c.setFace(null);
      this.calm(c);
    }
    this.stopChoosing();
  }

  relayout(insets: Insets, players = this.players): void {
    this.layout.hand = Math.max(1, this.hands[this.viewer]?.length ?? 10);
    this.layout.update(players, insets);
    this.room.resize(this.layout.rx, this.layout.rz);
    this.settle({ duration: 0.35 });
    this.placeButton(0);
  }

  plate(seat: number): { x: number; y: number } {
    return this.layout.plate(this.rel(seat));
  }

  /** Puts a round in progress on the table without animating how it got there. */
  restore(view: PlayerView, revealed: boolean): void {
    this.reset(view.players, view.seat);
    this.revealed = revealed;
    this.dealer = view.dealer;
    this.layout.bidding = view.phase === 'bidding';
    const take = (face: Card | null) => {
      const c = this.stock.pop()!;
      c.setFace(face);
      return c;
    };
    this.hands = view.handCounts.map((n, seat) =>
      Array.from({ length: n }, (_, i) => take(seat === view.seat && revealed ? view.hand[i]! : null)),
    );
    view.history.forEach((t, i) => {
      // Whoever leads the next trick won this one.
      const winner = view.history[i + 1]?.[0]?.seat ?? view.trick[0]?.seat ?? view.turn;
      this.piles[winner]!.push(t.map(() => take(null)));
    });
    this.trick = view.trick.map((p) => ({ seat: p.seat, card: take(p.card) }));
    this.burned = view.burned.map((c) => take(c));
    for (const c of this.burned) c.pose.scale = ASHES;
    this.trump = take(view.turnUp);
    this.layout.aim();
    this.settle({ duration: 0.6 });
    this.placeButton(0.4);
  }

  // -------------------------------------------------------------- what happens in a game

  async deal(view: PlayerView, revealed: boolean): Promise<void> {
    await this.gather();
    this.players = view.players;
    this.viewer = view.seat;
    this.revealed = revealed;
    this.dealer = view.dealer;
    this.layout.bidding = true;
    this.layout.hand = view.cards;
    this.layout.aim();
    // The deck travels round the table with the deal.
    this.liftButton();
    await Promise.all(
      this.stock.map((c, i) => c.moveTo(this.layout.stockPose(this.rel(this.dealer), i, this.jitter.get(c)!), { duration: 0.6, delay: i * 0.003 })),
    );
    this.hands = Array.from({ length: this.players }, () => []);
    this.piles = Array.from({ length: this.players }, () => []);

    const total = this.players * view.cards;
    const gap = Math.min(0.1, 2.1 / total);
    let last: Promise<void> = Promise.resolve();
    for (let i = 0; i < total; i++) {
      const seat = (view.dealer + 1 + i) % this.players;
      const card = this.stock.pop()!;
      const hand = this.hands[seat]!;
      const slot = hand.length;
      hand.push(card);
      if (seat === this.viewer && revealed) card.setFace(view.hand[slot]!);
      const pose =
        seat === this.viewer
          ? this.layout.handPose(this.layout.handSlots(view.cards)[slot]!, slot, revealed)
          : this.layout.opponentPose(this.rel(seat), slot, view.cards);
      this.inHand(card, seat === this.viewer);
      last = card.moveTo(pose, { duration: 0.55, delay: i * gap, arc: 0.5, ease: easeOut });
      if (i % 2 === 0 || total < 12) void this.stage.clock.wait(i * gap).then(() => this.sounds.deal());
    }
    await last;

    for (const face of view.burned) await this.burn(face);
    this.trump = this.stock.pop()!;
    this.trump.setFace(view.turnUp);
    this.sounds.place();
    await this.trump.moveTo(this.layout.trumpPose(this.rel(this.dealer)), { duration: 0.6, arc: 1 });
    this.placeButton(0.35);
    this.sparks.burst(this.trump.pose.position, isJoker(view.turnUp) ? JOKER_GLOW : TRUMP_GLOW, 22, { speed: 1.7, up: 1.5 });
  }

  /** Turns up a joker and sends it up in flames. */
  private async burn(face: Card): Promise<void> {
    const { clock } = this.stage;
    const card = this.stock.pop()!;
    this.burned.push(card);
    card.setFace(face);
    this.sounds.place();
    const pose = this.layout.trumpPose(this.rel(this.dealer));
    await card.moveTo(pose, { duration: 0.6, arc: 1 });
    await clock.wait(0.55);
    this.sounds.joker();
    this.flash = 0.8;
    card.glowColor.set(JOKER_GLOW);
    card.glowTarget = 1.6;
    for (let i = 0; i < 4; i++) {
      void clock.wait(i * 0.16).then(() => this.sparks.burst(pose.position, i % 2 ? '#ff8a20' : '#ff4a10', 40, { speed: 1.5, up: 5, size: 0.2, life: 1.3 }));
    }
    await clock.wait(0.25);
    card.dimTarget = 0.05;
    await card.moveTo({ ...pose, scale: ASHES }, { duration: 0.75 });
    card.glowTarget = 0;
  }

  /** Sweeps every card back into the stock. */
  private async gather(): Promise<void> {
    const out = this.cards.filter((c) => !this.stock.includes(c));
    this.stopChoosing();
    this.trump = null;
    // Burned jokers rise from the ashes inside the deck.
    for (const c of this.burned) c.snap(this.layout.stockPose(this.rel(this.dealer), 0, 0));
    this.burned = [];
    this.trick = [];
    this.hands = this.hands.map(() => []);
    this.piles = this.piles.map(() => []);
    this.stock = [...this.stock, ...out];
    for (const c of this.cards) this.calm(c);
    if (!out.length) {
      this.settle({ duration: 0 });
      return;
    }
    this.sounds.sweep();
    await Promise.all(
      this.stock.map((c, i) => c.moveTo(this.layout.stockPose(this.rel(this.dealer), i, this.jitter.get(c)!), { duration: 0.5, delay: Math.random() * 0.2, arc: 0.4 })),
    );
    for (const c of this.cards) c.setFace(null);
  }

  async play(seat: number, face: Card, trump: number | null): Promise<void> {
    if (this.layout.bidding) {
      this.layout.bidding = false;
      this.layout.aim();
      this.settleDeck({ duration: 0.4 });
      this.placeButton(0.4);
    }
    const hand = this.hands[seat]!;
    const mine = seat === this.viewer && this.revealed;
    const at = mine ? hand.findIndex((c) => c.face === face) : Math.floor(Math.random() * hand.length);
    const card = hand.splice(at, 1)[0]!;
    this.stopChoosing();
    card.setFace(face);
    this.inHand(card, false);
    card.nudgeTarget.set(0, 0, 0);
    card.zoomTarget = 1;
    this.jitter.set(card, Math.random() * 2 - 1);
    const order = this.trick.length;
    this.trick.push({ seat, card });
    this.settleHand(seat, { duration: 0.35 });

    const joker = isJoker(face);
    const pose = this.layout.trickPose(this.rel(seat), order, this.jitter.get(card)!);
    this.sounds.deal();
    await card.moveTo(pose, { duration: joker ? 0.62 : 0.42, arc: joker ? 1.7 : 0.55, ease: easeOut });
    if (joker) {
      this.sounds.joker();
      this.flash = 1;
      card.glowColor.set(JOKER_GLOW);
      card.glowTarget = 1.5;
      this.sparks.burst(pose.position, '#ff4a10', 130, { speed: 4.6, up: 4.5, size: 0.2, life: 1.5 });
      await this.stage.clock.wait(0.45);
    } else {
      this.sounds.place();
      if (trump !== null && suitOf(face) === trump) {
        this.sparks.burst(pose.position, TRUMP_GLOW, 16, { speed: 1.9, up: 1.2, size: 0.1, life: 0.7 });
      }
    }
  }

  async winTrick(seat: number, trick: readonly Play[], winning: number): Promise<void> {
    const card = this.trick[winning]!.card;
    await this.stage.clock.wait(0.35);
    for (const t of this.trick) if (t.card !== card) t.card.dimTarget = 0.5;
    card.glowColor.set(isJoker(trick[winning]!.card) ? JOKER_GLOW : TRUMP_GLOW);
    card.glowTarget = 1.7;
    this.sounds.win();
    this.sparks.burst(card.pose.position, TRUMP_GLOW, 34, { speed: 2.4, up: 2 });
    await this.stage.clock.wait(1.05);
    const cards = this.trick.map((t) => t.card);
    this.trick = [];
    const pile = this.piles[seat]!;
    pile.push(cards);
    for (const c of cards) this.calm(c);
    this.sounds.sweep();
    await Promise.all(
      cards.map((c, i) => c.moveTo(this.layout.pilePose(this.rel(seat), this.rel(this.dealer), pile.length - 1, i), { duration: 0.5, delay: i * 0.03, arc: 0.5 })),
    );
    for (const c of cards) c.setFace(null);
  }

  celebrate(): void {
    for (let i = 0; i < 7; i++) {
      void this.stage.clock.wait(i * 0.28).then(() => {
        const at = new THREE.Vector3((Math.random() - 0.5) * this.layout.rx, 0.6, (Math.random() - 0.5) * 3);
        this.sparks.burst(at, i % 2 ? '#ff5a18' : '#ffc04a', 58, { speed: 3.6, up: 6, size: 0.17, life: 1.8 });
        this.flash = Math.max(this.flash, 0.5);
      });
    }
  }

  // -------------------------------------------------------------- whose eyes

  /** Turns the viewer's cards face down so that the device can change hands. */
  async conceal(): Promise<void> {
    if (!this.revealed) return;
    this.revealed = false;
    this.stopChoosing();
    const hand = this.hands[this.viewer]!;
    await this.settleHand(this.viewer, { duration: 0.35 });
    for (const c of hand) c.setFace(null);
  }

  /** Seats another player at the front of the table, cards still face down. */
  async seatViewer(seat: number): Promise<void> {
    if (seat === this.viewer) return;
    this.viewer = seat;
    this.placeButton(0.6);
    await this.settle({ duration: 0.7, arc: 0.3 });
  }

  async reveal(hand: readonly Card[]): Promise<void> {
    this.revealed = true;
    this.hands[this.viewer]!.forEach((c, i) => c.setFace(hand[i]!));
    await this.settleHand(this.viewer, { duration: 0.45 });
  }

  // -------------------------------------------------------------- choosing a card

  /** Lets the viewer pick one of `legal`. The rest of the hand is dimmed. */
  choose(legal: readonly Card[], done: (card: Card) => void): void {
    this.playable = new Set(legal);
    this.onPlay = done;
    this.shade();
  }

  stopChoosing(): void {
    this.playable = null;
    this.onPlay = null;
    this.hovered = null;
    this.armed = null;
    this.drag = null;
    this.stage.canvas.style.cursor = '';
    this.shade();
  }

  private shade(): void {
    const hand = this.hands[this.viewer] ?? [];
    const slots = this.layout.handSlots(Math.max(1, hand.length));
    const someBarred = !!this.playable && hand.some((c) => !this.playable!.has(c.face!));
    hand.forEach((c, i) => {
      const can = this.playable?.has(c.face!) ?? false;
      const up = c === this.armed || c === this.hovered;
      const h = slots[i]?.h ?? 150;
      c.dimTarget = this.playable && !can ? 0.34 : 1;
      c.glowColor.set(c.face !== null && isJoker(c.face) ? JOKER_GLOW : TRUMP_GLOW);
      c.glowTarget = can && up ? 0.45 : 0;
      if (this.drag?.card === c && this.drag.moved) return;
      c.nudgeTarget.copy(this.layout.handLift(!can ? 0 : up ? h * 0.2 : someBarred ? h * 0.07 : 0, can && up));
      c.zoomTarget = up && can ? 1.07 : 1;
    });
  }

  private pick(x: number, y: number): Card3D | null {
    const hand = this.hands[this.viewer] ?? [];
    if (!this.revealed) return null;
    const slots = this.layout.handSlots(Math.max(1, hand.length));
    const order = hand.map((_, i) => i).reverse();
    // A card lifted by touch lies on top of the others, so it gets the first say.
    if (this.armed) order.unshift(hand.indexOf(this.armed));
    for (const i of order) {
      const s = slots[i]!;
      const card = hand[i]!;
      const cos = Math.cos(s.angle);
      const sin = Math.sin(s.angle);
      const dx = x - s.x;
      const dy = y - s.y;
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const raised = card === this.hovered || card === this.armed ? s.h * 0.2 : 0;
      if (Math.abs(lx) <= s.w / 2 && ly >= -s.h / 2 - raised && ly <= s.h / 2) return card;
    }
    return null;
  }

  /**
   * Mouse: hover lifts a card, a click plays it. Touch: the first tap lifts a
   * card, tapping it again or flicking it up plays it, so a slip costs nothing.
   */
  private listen(): void {
    const el = this.stage.canvas;
    const at = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      return [e.clientX - box.left, e.clientY - box.top] as const;
    };
    const legal = (c: Card3D | null): c is Card3D => !!c && c.face !== null && !!this.playable?.has(c.face);

    const span = () => {
      const [a, b] = [...this.touches.values()];
      return Math.hypot(a!.x - b!.x, a!.y - b!.y);
    };
    const zoomTo = (zoom: number) => {
      this.layout.zoom = Math.min(MAX_ZOOM, Math.max(1, zoom));
      this.layout.aim();
    };
    const release = (e: PointerEvent) => {
      this.touches.delete(e.pointerId);
      if (!this.pinch || this.touches.size > 1) return;
      this.pinch = null;
      this.onZoom(this.layout.zoom!);
    };
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.layout.bidding) return;
      // A trackpad reports pinching as small steps with ctrl held.
      zoomTo(this.layout.zoomNow * Math.exp(-Math.sign(e.deltaY) * Math.min(0.12, Math.abs(e.deltaY) * (e.ctrlKey ? 0.01 : 0.0012))));
      this.onZoom(this.layout.zoom!);
    }, { passive: false });

    el.addEventListener('pointermove', (e) => {
      const touch = this.touches.get(e.pointerId);
      if (touch) [touch.x, touch.y] = at(e);
      if (this.pinch) {
        if (touch && this.touches.size === 2) zoomTo(this.pinch.zoom * (span() / this.pinch.span));
        return;
      }
      if (!this.playable) return;
      const [x, y] = at(e);
      if (this.drag) {
        const dy = y - this.drag.y;
        const dx = x - this.drag.x;
        if (Math.hypot(dx, dy) > 12) this.drag.moved = true;
        if (this.drag.moved) {
          const u = this.stage.unitsPerPixel(3.2);
          this.drag.card.nudgeTarget.set(dx * u, -dy * u, 0.2);
        }
        return;
      }
      if (e.pointerType === 'touch') return;
      const over = this.pick(x, y);
      const next = legal(over) ? over : null;
      if (next === this.hovered) return;
      if (next) this.sounds.hover();
      this.hovered = next;
      el.style.cursor = next ? 'pointer' : '';
      this.shade();
    });
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        const [x, y] = at(e);
        this.touches.set(e.pointerId, { x, y });
        el.setPointerCapture(e.pointerId);
      }
      if (this.touches.size === 2 && !this.layout.bidding) {
        // The first finger may have picked up a card already.
        this.drag = null;
        this.armed = null;
        this.shade();
        this.pinch = { span: Math.max(20, span()), zoom: this.layout.zoomNow };
        return;
      }
      if (this.pinch || !this.playable || !e.isPrimary) return;
      const [x, y] = at(e);
      const card = this.pick(x, y);
      if (!legal(card)) {
        this.armed = null;
        this.shade();
        return;
      }
      el.setPointerCapture(e.pointerId);
      this.drag = { card, x, y, moved: false };
    });
    const finish = (e: PointerEvent, cancelled: boolean) => {
      const drag = this.drag;
      this.drag = null;
      if (!drag || !this.playable) return;
      const [, y] = at(e);
      const flicked = drag.moved && drag.y - y > 55;
      const tapped = !drag.moved && (e.pointerType !== 'touch' || this.armed === drag.card);
      if (!cancelled && (flicked || tapped)) {
        const done = this.onPlay;
        const face = drag.card.face!;
        this.stopChoosing();
        done?.(face);
        return;
      }
      if (!drag.moved && !cancelled) {
        this.armed = drag.card;
        this.sounds.hover();
      }
      this.shade();
    };
    el.addEventListener('pointerup', (e) => {
      release(e);
      finish(e, false);
    });
    el.addEventListener('pointercancel', (e) => {
      release(e);
      finish(e, true);
    });
    el.addEventListener('pointerleave', () => {
      if (this.drag || !this.hovered) return;
      this.hovered = null;
      this.shade();
    });
  }

  /** Where to press to play a card, in CSS pixels. Used by the automated browser check. */
  pointFor(face: Card): { x: number; y: number } | null {
    const hand = this.hands[this.viewer] ?? [];
    const i = hand.findIndex((c) => c.face === face);
    if (i < 0) return null;
    const s = this.layout.handSlots(hand.length)[i]!;
    return { x: s.x - s.w * 0.38, y: s.y - s.h * 0.36 };
  }

  // -------------------------------------------------------------- keeping cards in place

  private rel(seat: number): number {
    return (seat - this.viewer + this.players) % this.players;
  }

  private calm(c: Card3D): void {
    c.dimTarget = 1;
    c.glowTarget = 0;
    c.zoomTarget = 1;
    c.nudgeTarget.set(0, 0, 0);
    this.inHand(c, false);
  }

  /** Cards up in the hand must not throw shadows on the table, and stay readable in any light. */
  private inHand(c: Card3D, yes: boolean): void {
    c.holdTo(yes ? this.stage.camera : null);
    c.mesh.castShadow = !yes;
    c.litTarget = yes ? 0.52 : 0;
  }

  private settleHand(seat: number, options: MoveOptions): Promise<unknown> {
    const hand = this.hands[seat]!;
    const mine = seat === this.viewer;
    // An empty hand is about to be dealt again, no reason to move.
    if (mine && hand.length && hand.length !== this.layout.hand) {
      this.layout.hand = hand.length;
      this.layout.aim();
    }
    const slots = mine ? this.layout.handSlots(Math.max(1, hand.length)) : [];
    return Promise.all(
      hand.map((c, i) => {
        this.inHand(c, mine);
        return c.moveTo(
          mine ? this.layout.handPose(slots[i]!, i, this.revealed) : this.layout.opponentPose(this.rel(seat), i, hand.length),
          options,
        );
      }),
    );
  }

  private settle(options: MoveOptions): Promise<unknown> {
    const go = (c: Card3D, pose: Pose) => {
      if (options.duration === 0) c.snap(pose);
      else moves.push(c.moveTo(pose, options));
    };
    const moves: Promise<unknown>[] = [];
    moves.push(this.settleDeck(options));
    this.trick.forEach((t, i) => go(t.card, this.layout.trickPose(this.rel(t.seat), i, this.jitter.get(t.card)!)));
    this.piles.forEach((pile, seat) =>
      pile.forEach((cards, k) => cards.forEach((c, i) => go(c, this.layout.pilePose(this.rel(seat), this.rel(this.dealer), k, i)))),
    );
    this.hands.forEach((_, seat) => moves.push(this.settleHand(seat, options)));
    return Promise.all(moves);
  }

  private settleDeck(options: MoveOptions): Promise<unknown> {
    const dealer = this.rel(this.dealer);
    const moves: Promise<unknown>[] = [];
    const go = (c: Card3D, pose: Pose) => {
      if (options.duration === 0) c.snap(pose);
      else moves.push(c.moveTo(pose, options));
    };
    this.stock.forEach((c, i) => go(c, this.layout.stockPose(dealer, i, this.jitter.get(c)!)));
    if (this.trump) go(this.trump, this.layout.trumpPose(dealer));
    return Promise.all(moves);
  }

  /** Lays the dealer button on top of the deck. */
  private placeButton(duration: number): void {
    const { position } = this.layout.stockPose(this.rel(this.dealer), this.stock.length, 0);
    this.moveButton(position.setY(position.y + 0.035), duration);
  }

  /** Holds the button above the deck while cards are dealt from it. */
  private liftButton(): void {
    const { position } = this.layout.stockPose(this.rel(this.dealer), 0, 0);
    this.moveButton(position.setY(1.5), 0.7);
  }

  private moveButton(to: THREE.Vector3, duration: number): void {
    this.buttonMotion?.cancel();
    const from = this.button.position.clone();
    this.buttonMotion = this.stage.clock.animate(duration, (t) => this.button.position.lerpVectors(from, to, easeOut(t)));
  }

  private tick(dt: number): void {
    if (this.layout.glide(dt)) this.onCamera();
    for (const c of this.cards) c.update(dt);
    this.sparks.update(dt * Math.min(2, this.stage.clock.speed));
    this.flash = Math.max(0, this.flash - dt * 1.5);
    this.room.setFlash(this.flash * this.flash);
  }
}

function dealerButton(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d9a550';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#3a0a10';
  ctx.lineWidth = 7;
  for (const r of [112, 96]) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a0a10';
  ctx.font = '150px Limelight';
  ctx.textAlign = 'center';
  ctx.fillText('D', 128, 181);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const side = new THREE.MeshStandardMaterial({ color: '#d9a550', metalness: 1, roughness: 0.25 });
  const face = new THREE.MeshStandardMaterial({ map, metalness: 0.7, roughness: 0.3 });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 48), [side, face, side]);
  mesh.rotation.y = Math.PI / 2; // cylinder caps have their texture turned a quarter
  mesh.position.set(0, 0.05, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

