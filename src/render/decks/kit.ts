import { CLUBS, DIAMONDS, HEARTS, isJoker, isRedSuit, RANK_LABELS, rankOf, SPADES, suitOf, type Card, type Suit } from '../../engine/cards';

/** Every card is drawn in code at 500 x 700 units. */
export const CARD_W = 500;
export const CARD_H = 700;
export const CARD_RADIUS = 34;

export type Ctx = CanvasRenderingContext2D;

/** A barrel shaped card: how far its corners come in from the sides and from the ends, in card units. */
export interface Cut {
  side: number;
  end: number;
}

export interface Deck {
  label: string;
  /** CSS font shorthand without the size, such as `700 {}px Cinzel` with `{}` for the size. */
  font: string;
  /** The colour of the paper seen from the side. */
  edge: string;
  /** Left out for the usual rectangle. */
  cut?: Cut;
  /** Colours that are printed in metal foil. */
  metal: readonly string[];
  /** Colours that give off light. */
  glow: readonly string[];
  face(ctx: Ctx, card: Card): void;
  back(ctx: Ctx): void;
}

// ---------------------------------------------------------------- the shape of a card

/**
 * The outline of a card around the origin, anticlockwise with y up. It has the
 * same number of points for every cut, so that one mesh can take on any of them.
 */
export function outline(cut: Cut | undefined, inset = 0, radius = CARD_RADIUS): [number, number][] {
  const [w, h] = [CARD_W / 2 - inset, CARD_H / 2 - inset];
  const points: [number, number][] = [];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;
  corners.forEach(([sx, sy], q) => {
    for (let i = 0; i <= 7; i++) {
      const a = ((q + i / 7) * Math.PI) / 2;
      points.push([sx * (w - radius) + Math.cos(a) * radius, sy * (h - radius) + Math.sin(a) * radius]);
    }
    // On to the next corner, in small steps because the edge may be curved.
    const [nx, ny] = corners[(q + 1) % 4]!;
    const [x0, y0] = q % 2 ? [sx * w, sy * (h - radius)] : [sx * (w - radius), sy * h];
    const [x1, y1] = q % 2 ? [nx * w, ny * (h - radius)] : [nx * (w - radius), ny * h];
    for (let i = 1; i < 14; i++) points.push([x0 + ((x1 - x0) * i) / 14, y0 + ((y1 - y0) * i) / 14]);
  });
  if (!cut) return points;
  return points.map(([x, y]) => [
    x - Math.sign(x) * cut.side * (Math.abs(x) / 250) * (y / 350) ** 2,
    y - Math.sign(y) * cut.end * (Math.abs(y) / 350) * (x / 250) ** 2,
  ]);
}

/** The same outline as the current path, for clipping or a border. */
export function cardPath(ctx: Ctx, cut: Cut | undefined, inset = 0, radius = CARD_RADIUS): void {
  ctx.beginPath();
  for (const [x, y] of outline(cut, inset, radius)) ctx.lineTo(CARD_W / 2 + x, CARD_H / 2 - y);
  ctx.closePath();
}

// ---------------------------------------------------------------- foil and glow

const MASKS = new WeakMap<object, (color: string) => string>();

/**
 * A stand-in for a canvas that records what a colour is made of rather than
 * the colour: red for foil, green for light, black for ink. Drawing code runs
 * against it unchanged. Translucent colours are shading and leave no trace.
 */
export function maskContext(ctx: Ctx, deck: Pick<Deck, 'metal' | 'glow'>): Ctx {
  const resolve = (color: string): string =>
    deck.metal.includes(color) ? '#f00' : deck.glow.includes(color) ? '#0f0' : color.startsWith('rgba') ? 'transparent' : '#000';
  const bound = new Map<PropertyKey, unknown>();
  const proxy = new Proxy(ctx, {
    get(target, key) {
      if (bound.has(key)) return bound.get(key);
      const value = Reflect.get(target, key, target) as unknown;
      if (typeof value !== 'function') return value;
      const f = (value as (...a: unknown[]) => unknown).bind(target);
      bound.set(key, f);
      return f;
    },
    set(target, key, value) {
      const paint = key === 'fillStyle' || key === 'strokeStyle';
      return Reflect.set(target, key, paint ? (typeof value === 'string' ? resolve(value) : 'transparent') : value, target);
    },
  });
  MASKS.set(proxy, resolve);
  return proxy;
}

/** What a gradient is made of is decided by its first colour. */
export function gradient(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: string[]): CanvasGradient | string {
  if (MASKS.has(ctx)) return stops[0]!;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

export function radial(ctx: Ctx, x: number, y: number, r0: number, r1: number, stops: string[]): CanvasGradient | string {
  if (MASKS.has(ctx)) return stops[0]!;
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

/** A hex colour made translucent. */
export function fade(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

// ---------------------------------------------------------------- the usual card layout

type Style = string | CanvasGradient;

export interface SuitCard {
  suit: Suit;
  /** 0 = two, 12 = ace. */
  rank: number;
  red: boolean;
}

export const suitCard = (card: Card): SuitCard | null =>
  isJoker(card) ? null : { suit: suitOf(card), rank: rankOf(card), red: isRedSuit(suitOf(card)) };

/** Draws the same thing at the top and, turned round, at the bottom. */
export function ends(ctx: Ctx, draw: () => void): void {
  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.translate(CARD_W / 2, CARD_H / 2);
    ctx.rotate(turn);
    ctx.translate(-CARD_W / 2, -CARD_H / 2);
    draw();
    ctx.restore();
  }
}

/**
 * Rank and suit in both corners, in the same spot in every deck so that a
 * fanned hand always reads. `indent` moves them in from a curved edge.
 */
export function indices(ctx: Ctx, deck: Pick<Deck, 'font'>, c: SuitCard, color: string, { size = 100, width = 92, weight = 0, indent = 0 } = {}): void {
  const label = RANK_LABELS[c.rank]!;
  ends(ctx, () => {
    ctx.save();
    ctx.translate(63 + indent, 116);
    ctx.font = deck.font.replace('{}', String(size));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.scale(Math.min(1, (width - 12) / ctx.measureText(label).width), 1);
    ctx.fillStyle = color;
    // Letters with a tail, such as Q, move up to stay clear of the suit.
    ctx.translate(0, -Math.min(20, Math.max(0, ctx.measureText(label).actualBoundingBoxDescent - 3)));
    ctx.fillText(label, 0, 0);
    if (weight) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = color;
      ctx.strokeText(label, 0, 0);
    }
    ctx.restore();
    drawSuit(ctx, c.suit, 63 + indent * 0.55, 165, 68, color);
  });
}

const PIP_ROWS: Record<number, [number, number][]> = {
  2: [[1, 0], [1, 1]],
  3: [[1, 0], [1, 0.5], [1, 1]],
  4: [[0, 0], [2, 0], [0, 1], [2, 1]],
  5: [[0, 0], [2, 0], [1, 0.5], [0, 1], [2, 1]],
  6: [[0, 0], [2, 0], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  7: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  8: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [1, 0.75], [0, 1], [2, 1]],
  9: [[0, 0], [2, 0], [0, 1 / 3], [2, 1 / 3], [1, 0.5], [0, 2 / 3], [2, 2 / 3], [0, 1], [2, 1]],
  10: [[0, 0], [2, 0], [1, 1 / 6], [0, 1 / 3], [2, 1 / 3], [0, 2 / 3], [2, 2 / 3], [1, 5 / 6], [0, 1], [2, 1]],
};

/** Calls `pip` with the origin moved to each pip, upside down in the lower half. */
export function pips(ctx: Ctx, count: number, pip: (size: number) => void): void {
  const size = count <= 3 ? 112 : count <= 6 ? 94 : 84;
  const top = count <= 3 ? 150 : 128;
  for (const [col, row] of PIP_ROWS[count]!) {
    ctx.save();
    ctx.translate(250 + (col - 1) * 82, top + row * (CARD_H - top * 2));
    if (row > 0.5) ctx.rotate(Math.PI);
    pip(size);
    ctx.restore();
  }
}

/** The picture panel of a court card. */
export const COURT = { x: 110, y: 60, w: 280, h: 580 } as const;

/**
 * Two half figures head to head. `draw` has the origin in the middle of the
 * card with the figure growing upwards, and must fill its own background.
 */
export function court(ctx: Ctx, radius: number, draw: () => void): void {
  const { x, y, w, h } = COURT;
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.translate(250, 350);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h / 2);
    ctx.clip();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    draw();
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- faces

export interface FaceStyle {
  skin: string;
  shade: string;
  line: string;
  lip: string;
  /** Outline width, 0 for none. */
  outline?: number;
  iris?: string;
  brow?: string;
  /** Downward tilt of the inner brows. */
  stern?: number;
  closed?: boolean;
  lashes?: boolean;
}

/** A face from the front, 78 wide, chin at y = -92 and hairline at -178. */
export function face(ctx: Ctx, s: FaceStyle): void {
  const head = 'M-39 -180 L-39 -138 C-38 -112 -16 -94 0 -92 C16 -94 38 -112 39 -138 L39 -180Z';
  shape(ctx, 'M-15 -112 L-17 -76 L17 -76 L15 -112Z', s.shade, s.outline ? s.line : undefined, s.outline);
  shape(ctx, head, s.skin);
  shape(ctx, 'M8 -180 C14 -150 16 -122 4 -92 C18 -94 38 -112 39 -138 L39 -180Z', s.shade);
  if (s.outline) shape(ctx, head, undefined, s.line, s.outline);
  both(ctx, () => {
    const inner = -160 + (s.stern ?? 0);
    shape(ctx, `M9 ${inner} C18 -167 28 -166 34 -159 C27 -162 18 -162 9 ${inner + 4}Z`, s.brow ?? s.line);
    if (s.closed) {
      shape(ctx, 'M9 -146 C15 -139 26 -139 32 -146', undefined, s.line, 2.6);
      for (const x of [14, 20, 26]) line(ctx, x, -142, x + (x - 20) * 0.35, -136);
      return;
    }
    shape(ctx, 'M8 -146 C15 -155 26 -155 33 -147 C26 -141 15 -140 8 -146Z', '#fffdf6');
    circle(ctx, 20.5, -147.5, 5.2, s.iris ?? s.line);
    circle(ctx, 20.5, -147.5, 2.6, s.line);
    shape(ctx, `M7 -145 C15 -156 26 -156 ${s.lashes ? '37 -150' : '34 -147'}`, undefined, s.line, s.lashes ? 3.2 : 2.4);
  });
  shape(ctx, 'M3 -147 C5 -136 8 -130 7 -126 C4 -123 0 -123 -4 -125', undefined, s.line, 2);
  shape(ctx, 'M-12 -111 C-6 -116 -3 -115 0 -113 C3 -115 6 -116 12 -111 C6 -104 -6 -104 -12 -111Z', s.lip);
  shape(ctx, 'M-12 -111 C-5 -109 5 -109 12 -111', undefined, s.line, 1.6);
}

// ---------------------------------------------------------------- pieces

export function shape(ctx: Ctx, path: string, fill?: Style, stroke?: Style, width = 2.5): void {
  const p = new Path2D(path);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(p);
  }
}

/** Draws something and its mirror image. `side` is 1 on the right and -1 on the left. */
export function both(ctx: Ctx, draw: (side: number) => void): void {
  for (const s of [1, -1]) {
    ctx.save();
    ctx.scale(s, 1);
    draw(s);
    ctx.restore();
  }
}

export function at(ctx: Ctx, x: number, y: number, turn: number, scale: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  draw();
  ctx.restore();
}

export function circle(ctx: Ctx, x: number, y: number, r: number, fill?: Style, stroke?: Style, width = 2.5): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** A cog wheel around the origin as a path, ready to fill. */
export function gear(r: number, teeth: number, depth: number, hole = 0): string {
  let d = '';
  const step = (Math.PI * 2) / teeth;
  const p = (a: number, q: number) => `${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += `${i ? 'L' : 'M'}${p(a, r - depth)} L${p(a + step * 0.14, r)} L${p(a + step * 0.46, r)} L${p(a + step * 0.6, r - depth)} A${r - depth} ${r - depth} 0 0 1 ${p(a + step, r - depth)} `;
  }
  if (hole) d += `Z M${hole} 0 A${hole} ${hole} 0 1 0 ${-hole} 0 A${hole} ${hole} 0 1 0 ${hole} 0 `;
  return `${d}Z`;
}

/** A star or, with `inner` close to `outer`, a rosette. */
export function star(points: number, outer: number, inner: number, turn = -Math.PI / 2): string {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points;
    const r = i % 2 ? inner : outer;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)} `;
  }
  return `${d}Z`;
}

/** The same scatter every time. */
export function scatter(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const SUIT_PATHS: Record<Suit, string> = {
  [CLUBS]:
    'M0 -50 C15 -50 26 -39 26 -25 C26 -18 23 -12 18 -7 C21 -9 25 -10 29 -10 C42 -10 52 1 52 14 C52 28 41 38 28 38 C18 38 10 33 5 24 C6 37 11 45 20 50 L-20 50 C-11 45 -6 37 -5 24 C-10 33 -18 38 -28 38 C-41 38 -52 28 -52 14 C-52 1 -42 -10 -29 -10 C-25 -10 -21 -9 -18 -7 C-23 -12 -26 -18 -26 -25 C-26 -39 -15 -50 0 -50Z',
  [DIAMONDS]: 'M0 -54 C11 -33 25 -15 42 0 C25 15 11 33 0 54 C-11 33 -25 15 -42 0 C-25 -15 -11 -33 0 -54Z',
  [SPADES]:
    'M0 -52 C10 -30 50 -12 50 16 C50 30 39 39 27 39 C17 39 9 33 5 24 C6 37 11 46 20 51 L-20 51 C-11 46 -6 37 -5 24 C-9 33 -17 39 -27 39 C-39 39 -50 30 -50 16 C-50 -12 -10 -30 0 -52Z',
  [HEARTS]:
    'M0 50 C-10 28 -50 8 -50 -20 C-50 -37 -38 -48 -24 -48 C-13 -48 -4 -41 0 -29 C4 -41 13 -48 24 -48 C38 -48 50 -37 50 -20 C50 8 10 28 0 50Z',
};

/** The suit outlines as SVG path data in a box of about 100 x 100 around the origin. */
export const suitPath = (suit: Suit): string => SUIT_PATHS[suit];

export function drawSuit(ctx: Ctx, suit: Suit, x: number, y: number, size: number, fill: Style, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.rotate(Math.PI);
  ctx.scale(size / 104, size / 104);
  ctx.fillStyle = fill;
  ctx.fill(new Path2D(SUIT_PATHS[suit]));
  ctx.restore();
}

export function frame(ctx: Ctx, color: string, inset: number, width: number, radius: number): void {
  roundRect(ctx, inset, inset, CARD_W - inset * 2, CARD_H - inset * 2, radius);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function rays(ctx: Ctx, x: number, y: number, r0: number, r1: number, n: number, from: number, to: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  const full = Math.abs(to - from) >= Math.PI * 2 - 1e-6;
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * (full ? i / n : i / (n - 1));
    line(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
}

export function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export function diamond(ctx: Ctx, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.lineTo(rx, 0);
  ctx.lineTo(0, ry);
  ctx.lineTo(-rx, 0);
  ctx.closePath();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}


/** Text down the side of a joker. */
export function jokerText(ctx: Ctx, deck: Pick<Deck, 'font'>, color: Style, size = 54, step = 54): void {
  ends(ctx, () => {
    ctx.fillStyle = color;
    ctx.font = deck.font.replace('{}', String(size));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [...'JOKER'].forEach((ch, i) => ctx.fillText(ch, 66, 70 + i * step));
  });
}
