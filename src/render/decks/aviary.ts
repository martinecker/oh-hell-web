import '@fontsource/cormorant/latin-700.css';
import { isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, drawSuit, ends, frame, gradient, indices, jokerText, line, pips, radial, roundRect, shape, suitCard,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** Plates from a naturalist's folio, whose birds have come to court. */
const PAPER = '#f6f0df';
const INK = '#20252b';
const RED = '#b5282d';
const RED_DEEP = '#7c161f';
const TEAL = '#1d5c63';
const TEAL_DEEP = '#0f3a42';
const LEAF = '#6f8a52';
const LEAF_DARK = '#48613a';
const TWIG = '#7a5a40';
const GOLD = '#cfa04a';
const CREAM = '#fbf4e2';
const BLUE = '#3f79b5';
const BLUE_DEEP = '#234a80';
const PINK = '#f08f8d';

export const aviary: Deck = {
  label: 'Aviary',
  font: '700 {}px Cormorant',
  edge: '#e4dcc6',
  metal: [GOLD],
  glow: [],
  face(ctx, card) {
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? RED : INK;
    paper(ctx);
    frame(ctx, GOLD, 15, 3, 22);
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else {
      if (c.rank < 5) ends(ctx, () => songbird(ctx, c));
      pips(ctx, c.rank + 2, (size) => drawSuit(ctx, c.suit, 0, 0, size, color));
    }
    indices(ctx, aviary, c, color, { size: 106, weight: 4 });
  },
  back(ctx) {
    ctx.fillStyle = TEAL_DEEP;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    // Plumage, laid from the ends towards the middle
    for (const turn of [0, Math.PI]) {
      ctx.save();
      ctx.translate(250, 350);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.rect(-250, -350, 500, 350);
      ctx.clip();
      for (let row = 11; row >= 0; row--) for (let i = -5; i <= 5; i++) at(ctx, i * 54 + (row % 2 ? 27 : 0), -356 + row * 33, 0, 1, () => eyeFeather(ctx));
      ctx.restore();
    }
    oval(ctx, 158, 202, GOLD);
    oval(ctx, 150, 194, CREAM);
    oval(ctx, 143, 187, undefined, GOLD);
    for (const turn of [0, Math.PI]) at(ctx, 250, 350, turn, 1, () => {
      shape(ctx, 'M0 0 C34 -8 60 12 84 -4 C96 -12 100 -26 96 -40', undefined, LEAF_DARK, 4);
      for (const [x, y, a] of [[34, -4, -0.9], [58, 4, 0.7], [84, -4, 0.9]] as const) at(ctx, x, y, a, 1, () => leaf(ctx, 26));
      flower(ctx, 96, -50);
      at(ctx, -14, -92, 0.12, 0.92, () => hummingbird(ctx));
    });
    circle(ctx, 250, 350, 9, GOLD, INK, 2);
    frame(ctx, CREAM, 11, 22, 24);
    frame(ctx, GOLD, 24, 4, 14);
  },
};

function paper(ctx: Ctx): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = radial(ctx, 250, 350, 170, 450, ['rgba(255,255,248,0.6)', 'rgba(176,142,84,0.2)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function oval(ctx: Ctx, rx: number, ry: number, fill?: string, stroke?: string): void {
  ctx.beginPath();
  ctx.ellipse(250, 350, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function eyeFeather(ctx: Ctx): void {
  shape(ctx, 'M-28 -20 C-30 18 -16 40 0 50 C16 40 30 18 28 -20Z', TEAL, TEAL_DEEP, 2.4);
  shape(ctx, 'M-18 -6 C-18 18 -10 32 0 40 C10 32 18 18 18 -6Z', '#2f8a7c');
  shape(ctx, 'M0 -10 C13 0 12 24 0 32 C-12 24 -13 0 0 -10Z', GOLD);
  shape(ctx, 'M0 2 C8 8 7 22 0 27 C-7 22 -8 8 0 2Z', BLUE_DEEP);
}

function leaf(ctx: Ctx, l: number, color = LEAF): void {
  shape(ctx, `M0 0 C${-l * 0.42} ${-l * 0.35} ${-l * 0.3} ${-l * 0.85} 0 ${-l} C${l * 0.3} ${-l * 0.85} ${l * 0.42} ${-l * 0.35} 0 0Z`, color, LEAF_DARK, 1.8);
  shape(ctx, `M0 0 L0 ${-l * 0.8}`, undefined, LEAF_DARK, 1.4);
}

function flower(ctx: Ctx, x: number, y: number): void {
  for (let i = 0; i < 5; i++) at(ctx, x, y, (i * Math.PI * 2) / 5, 1, () => shape(ctx, 'M0 0 C-11 -8 -10 -20 0 -23 C10 -20 11 -8 0 0Z', RED, RED_DEEP, 1.8));
  circle(ctx, x, y, 5, GOLD, INK, 1.4);
}

function eye(ctx: Ctx, x: number, y: number, r: number, iris: string): void {
  circle(ctx, x, y, r, iris, INK, 2.6);
  circle(ctx, x, y, r * 0.6, INK);
  circle(ctx, x - r * 0.25, y - r * 0.3, r * 0.24, '#ffffff');
}

function hummingbird(ctx: Ctx): void {
  shape(ctx, 'M12 -6 C44 -50 84 -66 116 -62 C98 -34 66 -4 26 10Z', '#8fc0b4', INK, 2.4);
  shape(ctx, 'M30 -10 C54 -34 82 -48 104 -52 M34 0 C58 -14 78 -28 92 -40', undefined, TEAL, 2);
  shape(ctx, 'M40 28 L92 62 L74 64 L78 80 L30 44Z', TEAL_DEEP, INK, 2.4);
  shape(ctx, 'M-50 -22 C-40 -42 -14 -40 -4 -22 C14 -12 40 10 52 36 C30 46 4 42 -14 26 C-26 14 -28 2 -34 -6 C-42 -6 -50 -12 -50 -22Z', '#2f8a7c', INK, 2.6);
  shape(ctx, 'M-46 -14 C-34 -2 -26 -4 -16 -12 C-8 2 2 24 34 40 C10 42 -8 34 -16 24 C-26 12 -28 2 -34 -6Z', CREAM);
  shape(ctx, 'M-46 -14 C-38 -4 -26 -4 -16 -14 C-22 6 -32 6 -46 -14Z', RED);
  shape(ctx, 'M-49 -24 C-70 -28 -90 -26 -112 -16', undefined, INK, 4);
  circle(ctx, -34, -26, 4.4, INK);
  circle(ctx, -35.4, -27.4, 1.4, '#ffffff');
  shape(ctx, 'M2 -14 C-14 -58 -8 -92 8 -112 C28 -84 34 -40 22 0Z', TEAL, INK, 2.4);
  shape(ctx, 'M8 -96 C8 -66 10 -40 14 -12 M18 -80 C20 -56 20 -36 18 -14', undefined, '#8fc0b4', 2);
}

/** Small birds on the lower cards: robin, finch, chickadee or bluebird by suit. */
function songbird(ctx: Ctx, c: SuitCard): void {
  const [back, breast, cap] = ([['#6d6f6a', '#e6d6b4', INK], ['#d9a62e', '#f3d468', INK], [BLUE, '#d9824a', BLUE_DEEP], ['#6b5747', '#d1572c', '#54453a']] as const)[c.suit]!;
  ctx.save();
  ctx.translate(428, 236);
  ctx.scale(0.84, 0.84);
  shape(ctx, 'M66 44 C40 34 6 42 -34 34 M20 38 C30 54 32 66 28 80', undefined, TWIG, 5);
  at(ctx, 28, 80, 2.9, 1, () => leaf(ctx, 24));
  at(ctx, -34, 34, -1.9, 1, () => leaf(ctx, 24));
  at(ctx, 48, 38, 2.5, 1, () => leaf(ctx, 20));
  shape(ctx, 'M22 14 L58 40 L46 46 L12 28Z', cap, INK, 2);
  shape(ctx, 'M-30 -18 C-26 -40 4 -42 10 -22 C26 -12 36 8 30 24 C10 40 -18 34 -24 12 C-28 0 -28 -8 -30 -18Z', back, INK, 2.4);
  shape(ctx, 'M-29 -14 C-18 -10 -12 -8 -6 -2 C4 12 6 26 0 33 C-14 32 -22 22 -24 12 C-28 2 -28 -6 -29 -14Z', breast);
  shape(ctx, 'M-30 -20 C-26 -40 4 -42 10 -22 C-2 -26 -18 -26 -30 -20Z', cap);
  shape(ctx, 'M4 -8 C24 -4 34 14 34 30 C18 30 4 16 4 -8Z', cap, INK, 2);
  shape(ctx, 'M-30 -22 L-44 -15 L-29 -12Z', GOLD, INK, 1.8);
  circle(ctx, -17, -21, 3.6, INK);
  circle(ctx, -18, -22, 1.2, '#ffffff');
  shape(ctx, 'M-6 33 L-8 42 M4 34 L4 43', undefined, INK, 2.4);
  ctx.restore();
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  // A ring of feathers
  const tones = c.red ? [RED, '#e07a4a', GOLD] : [TEAL, BLUE, '#2f8a7c'];
  for (let i = 0; i < 18; i++) at(ctx, 250, 350, (i * Math.PI) / 9, 1, () => {
    ctx.translate(0, -110);
    ctx.rotate(0.62);
    feather(ctx, i % 2 ? 78 : 92, tones[i % 3]!);
  });
  circle(ctx, 250, 350, 108, CREAM, GOLD, 4);
  circle(ctx, 250, 350, 98, undefined, GOLD, 1.8);
  drawSuit(ctx, c.suit, 250, 350, 136, color);
}

function feather(ctx: Ctx, l: number, color: string): void {
  shape(ctx, `M0 8 C${-l * 0.3} ${-l * 0.2} ${-l * 0.26} ${-l * 0.75} 0 ${-l} C${l * 0.26} ${-l * 0.75} ${l * 0.24} ${-l * 0.2} 0 8Z`, color, INK, 2);
  shape(ctx, `M0 12 L0 ${-l * 0.9} M0 ${-l * 0.2} L${-l * 0.16} ${-l * 0.42} M0 ${-l * 0.45} L${-l * 0.15} ${-l * 0.65} M0 ${-l * 0.3} L${l * 0.15} ${-l * 0.52} M0 ${-l * 0.55} L${l * 0.12} ${-l * 0.74}`, undefined, 'rgba(255,248,225,0.7)', 1.8);
}

/** Rows of small feathers inside an outline. */
function plumage(ctx: Ctx, path: string, base: string, tip: string, size = 17): void {
  shape(ctx, path, base);
  ctx.save();
  ctx.clip(new Path2D(path));
  for (let row = 0; row * size * 0.75 < 500; row++) for (let i = -10; i <= 10; i++) {
    const [x, y] = [i * size + (row % 2 ? size / 2 : 0), -280 + row * size * 0.75];
    shape(ctx, `M${x - size / 2} ${y} C${x - size / 2} ${y + size * 0.8} ${x + size / 2} ${y + size * 0.8} ${x + size / 2} ${y}`, undefined, tip, 2);
  }
  ctx.restore();
  shape(ctx, path, undefined, INK, 3);
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  court(ctx, 12, () => {
    ctx.fillStyle = gradient(ctx, 0, -290, 0, 0, c.red ? ['#cfdcc8', '#eadfb8'] : ['#b9d0d6', '#efe2c4']);
    ctx.fillRect(-150, -300, 300, 304);
    (c.red ? [hoopoe, flamingo, cardinal] : [jay, peacock, owl])[c.rank - 9]!(ctx);
    circle(ctx, -104, -236, 32, CREAM, INK, 2.6);
    circle(ctx, -104, -236, 27, undefined, GOLD, 3);
    drawSuit(ctx, c.suit, -104, -236, 38, color);
  });
  // A perch with leaves between the halves
  ctx.fillStyle = INK;
  ctx.fillRect(COURT.x, 337, COURT.w, 26);
  ctx.fillStyle = TWIG;
  ctx.fillRect(COURT.x, 340, COURT.w, 20);
  ctx.fillStyle = 'rgba(255,230,190,0.3)';
  ctx.fillRect(COURT.x, 343, COURT.w, 4);
  for (const turn of [0, Math.PI]) at(ctx, 250, 350, turn, 1, () => {
    for (const [x, a] of [[44, 0.9], [66, 2.2], [106, 1], [124, 2.1]] as const) at(ctx, x, 0, a, 1, () => leaf(ctx, 25));
  });
  circle(ctx, 250, 350, 19, GOLD, INK, 2.6);
  drawSuit(ctx, c.suit, 250, 350, 20, color);
  roundRect(ctx, COURT.x, COURT.y, COURT.w, COURT.h, 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.stroke();
}

const BUST = 'M-142 4 C-136 -50 -92 -78 -52 -104 L52 -104 C92 -78 136 -50 142 4Z';

function crown(ctx: Ctx, x: number, y: number, k: number, gem: string, turn = 0): void {
  at(ctx, x, y, turn, k, () => {
    shape(ctx, 'M-40 0 L-48 -44 L-24 -22 L0 -56 L24 -22 L48 -44 L40 0 C16 8 -16 8 -40 0Z', GOLD, INK, 3);
    shape(ctx, 'M-39 -8 C-16 0 16 0 39 -8', undefined, INK, 2);
    for (const [px, py] of [[-48, -47], [0, -60], [48, -47]] as const) circle(ctx, px, py, 5.5, gem, INK, 2);
    circle(ctx, 0, -14, 6, gem, INK, 2);
  });
}

function mantle(ctx: Ctx, cloth: string): void {
  both(ctx, () => {
    shape(ctx, 'M144 6 L138 -34 C122 -62 96 -80 66 -94 L40 -84 C62 -56 70 -26 72 6Z', cloth, INK, 3);
    shape(ctx, 'M66 -94 L40 -84 C62 -56 70 -26 72 6 L86 6 C84 -32 78 -66 58 -90', GOLD, INK, 2);
  });
}

function owl(ctx: Ctx): void {
  const [brown, dark, pale] = ['#a07a4e', '#5f4429', '#ecd9b2'];
  plumage(ctx, BUST, pale, dark, 26);
  mantle(ctx, TEAL_DEEP);
  both(ctx, () => shape(ctx, 'M22 -206 C34 -232 58 -246 78 -246 C80 -220 78 -196 66 -176Z', dark, INK, 3));
  plumage(ctx, 'M0 -222 C54 -224 80 -186 76 -144 C72 -104 36 -84 0 -78 C-36 -84 -72 -104 -76 -144 C-80 -186 -54 -224 0 -222Z', brown, dark, 18);
  both(ctx, () => {
    circle(ctx, 34, -150, 37, pale, dark, 4);
    for (let i = 0; i < 14; i++) at(ctx, 34, -150, (i * Math.PI) / 7, 1, () => line(ctx, 0, -26, 0, -34));
    eye(ctx, 31, -152, 20, '#f2a52a');
    shape(ctx, 'M2 -160 C16 -190 44 -202 74 -200 C62 -186 48 -178 34 -176 C20 -174 10 -168 2 -160Z', dark, INK, 2.4);
  });
  shape(ctx, 'M0 -160 C12 -150 13 -130 0 -112 C-13 -130 -12 -150 0 -160Z', '#3a3532', INK, 2.4);
  shape(ctx, 'M-4 -150 C-7 -142 -7 -134 -4 -128', undefined, 'rgba(255,255,255,0.5)', 2.4);
  crown(ctx, 0, -214, 0.82, RED);
}

function cardinal(ctx: Ctx): void {
  plumage(ctx, BUST, '#c8332f', RED_DEEP, 26);
  mantle(ctx, '#3b2a4a');
  shape(ctx, 'M-52 -104 C-70 -150 -60 -196 -26 -214 C-20 -244 -6 -262 14 -284 C16 -262 22 -240 28 -214 C60 -196 70 -150 52 -104 C24 -84 -24 -84 -52 -104Z', '#d03a33', INK, 3);
  shape(ctx, 'M-4 -262 C-6 -240 -8 -226 -6 -208 M10 -258 C12 -240 14 -226 14 -210', undefined, RED_DEEP, 3);
  shape(ctx, 'M-46 -160 C-30 -174 -16 -166 0 -166 C16 -166 30 -174 46 -160 C44 -124 26 -98 0 -94 C-26 -98 -44 -124 -46 -160Z', INK);
  both(ctx, () => {
    eye(ctx, 36, -168, 11, '#7a4a28');
    shape(ctx, 'M16 -178 C28 -188 42 -188 54 -180', undefined, INK, 4);
  });
  shape(ctx, 'M0 -166 C20 -164 32 -148 28 -132 C18 -122 8 -112 0 -108 C-8 -112 -18 -122 -28 -132 C-32 -148 -20 -164 0 -166Z', '#ee8434', INK, 3);
  shape(ctx, 'M-28 -134 C-12 -142 12 -142 28 -134', undefined, INK, 2.6);
  shape(ctx, 'M-12 -156 C-6 -160 -2 -160 2 -160', undefined, 'rgba(255,245,220,0.75)', 4);
  crown(ctx, 0, -200, 0.84, BLUE);
}

function peacock(ctx: Ctx): void {
  // The train, spread
  for (const [r, n, k] of [[214, 13, 1], [160, 10, 0.86]] as const) for (let i = 0; i < n; i++) at(ctx, 0, -66, -1.75 + (i * 3.5) / (n - 1), 1, () => {
    shape(ctx, `M-3 0 L-20 ${-r + 34} C-24 ${-r} 24 ${-r} 20 ${-r + 34} L3 0Z`, k === 1 ? LEAF_DARK : LEAF, TEAL_DEEP, 1.8);
    at(ctx, 0, -r + 30, 0, k, () => {
      circle(ctx, 0, 0, 16, GOLD, INK, 1.6);
      circle(ctx, 0, 1, 11, '#2f8a7c');
      circle(ctx, 0, 3, 6.5, BLUE_DEEP);
    });
  });
  plumage(ctx, 'M-120 4 C-104 -46 -56 -58 -36 -96 L36 -96 C56 -58 104 -46 120 4Z', '#1f7f8a', TEAL_DEEP, 22);
  shape(ctx, 'M-40 -92 C-34 -110 -40 -140 -38 -164 C-34 -198 34 -198 38 -164 C40 -140 34 -110 40 -92 C20 -78 -20 -78 -40 -92Z', BLUE, INK, 3);
  both(ctx, () => {
    shape(ctx, 'M6 -168 C20 -178 34 -172 36 -158 C28 -164 18 -162 8 -158Z M10 -146 C22 -138 32 -142 36 -150 C36 -132 20 -128 10 -136Z', CREAM);
    eye(ctx, 21, -154, 7.5, '#6b4424');
    shape(ctx, 'M12 -158 C20 -166 30 -164 36 -156', undefined, INK, 3.4);
  });
  shape(ctx, 'M0 -160 C10 -152 9 -136 0 -124 C-9 -136 -10 -152 0 -160Z', '#d8c9a4', INK, 2.4);
  for (let i = -2; i <= 2; i++) at(ctx, 0, -186, i * 0.26, 1, () => {
    line(ctx, 0, 0, 0, -42);
    circle(ctx, 0, -46, 7, '#2f9a9a', INK, 2);
  });
  at(ctx, 0, -184, 0, 0.62, () => shape(ctx, 'M-56 4 C-30 -14 30 -14 56 4 L50 -14 L30 -26 L14 -20 L0 -40 L-14 -20 L-30 -26 L-50 -14Z', GOLD, INK, 3.4));
  // Pearls
  for (let i = 0; i < 9; i++) circle(ctx, -40 + i * 10, -84 + Math.sin((i / 8) * Math.PI) * 24, 6, CREAM, INK, 1.8);
  shape(ctx, 'M0 -56 L10 -42 L0 -24 L-10 -42Z', RED, INK, 2);
}

function flamingo(ctx: Ctx): void {
  circle(ctx, 24, -170, 96, '#f6c98a');
  for (const [x, a, l] of [[118, 0.1, 190], [96, -0.1, 130], [-116, -0.08, 128]] as const) at(ctx, x, 4, a, 1, () => {
    shape(ctx, `M0 0 L0 ${-l}`, undefined, LEAF_DARK, 5);
    roundRect(ctx, -7, -l - 40, 14, 48, 7);
    ctx.fillStyle = TWIG;
    ctx.fill();
  });
  plumage(ctx, 'M-142 4 C-132 -44 -88 -66 -40 -66 C10 -70 96 -72 142 4Z', PINK, '#d3595e', 26);
  // One long curve for the neck
  const neck = 'M34 -46 C92 -86 66 -136 24 -150 C-16 -164 -30 -210 4 -226';
  shape(ctx, neck, undefined, INK, 41);
  shape(ctx, neck, undefined, PINK, 35);
  shape(ctx, 'M52 -62 C84 -92 60 -128 26 -140', undefined, 'rgba(255,240,230,0.5)', 6);
  shape(ctx, 'M-24 -216 C-26 -246 8 -258 28 -240 C46 -224 40 -196 18 -192 C-4 -190 -22 -198 -24 -216Z', PINK, INK, 3);
  shape(ctx, 'M30 -238 C58 -238 72 -214 66 -184 C62 -170 52 -168 50 -178 C50 -194 40 -202 22 -196 C32 -208 34 -224 30 -238Z', CREAM, INK, 3);
  shape(ctx, 'M69 -204 C68 -194 68 -188 66 -184 C62 -170 52 -168 50 -178 C50 -186 48 -192 44 -196 C52 -204 60 -206 69 -204Z', INK);
  eye(ctx, 14, -224, 7.5, '#f0c23a');
  shape(ctx, 'M4 -231 C10 -238 18 -238 25 -232 M4 -230 L-3 -235 M9 -235 L4 -241', undefined, INK, 2.6);
  crown(ctx, 0, -248, 0.5, TEAL, -0.22);
  for (let i = 0; i < 7; i++) circle(ctx, 33 + i * 8.6, -76 - i * 5 + Math.sin((i / 6) * Math.PI) * 14, 5.4, CREAM, INK, 1.8);
}

function cap(ctx: Ctx, x: number, y: number, turn: number, cloth: string, plume: string): void {
  at(ctx, x, y, turn, 1, () => {
    at(ctx, 26, -14, 0.9, 1, () => feather(ctx, 74, plume));
    shape(ctx, 'M-46 0 C-56 -30 -20 -44 8 -38 C36 -36 50 -18 44 0Z', cloth, INK, 3);
    shape(ctx, 'M-50 0 C-20 -8 20 -8 50 0 L48 10 C20 2 -20 2 -48 10Z', GOLD, INK, 2.4);
  });
}

/** The jack of the black suits had to be a jay. */
function jay(ctx: Ctx): void {
  plumage(ctx, BUST, '#dfe3e0', '#a4aeb4', 26);
  mantle(ctx, RED_DEEP);
  shape(ctx, 'M-54 -100 C-70 -140 -66 -184 -44 -204 C-62 -224 -84 -232 -106 -228 C-84 -258 -36 -262 -4 -234 C38 -230 58 -194 50 -150 C48 -124 46 -110 52 -96 C22 -80 -28 -80 -54 -100Z', BLUE, INK, 3);
  shape(ctx, 'M-92 -232 C-70 -242 -44 -240 -24 -228 M-76 -222 C-60 -230 -46 -228 -34 -218', undefined, BLUE_DEEP, 3);
  shape(ctx, 'M-8 -186 C16 -196 44 -184 50 -160 C50 -134 46 -116 48 -104 C24 -92 -2 -98 -18 -114 C-28 -140 -26 -172 -8 -186Z', CREAM);
  shape(ctx, 'M-30 -196 C-50 -160 -46 -118 -24 -102 C2 -88 30 -90 52 -98', undefined, INK, 9);
  shape(ctx, 'M44 -172 L112 -146 L46 -134 C38 -146 38 -160 44 -172Z', '#33383d', INK, 3);
  shape(ctx, 'M46 -152 L110 -146', undefined, '#8d969c', 2.4);
  shape(ctx, 'M24 -166 C34 -170 42 -168 48 -164', undefined, INK, 4);
  eye(ctx, 18, -164, 10, '#5b3b22');
  cap(ctx, -6, -222, -0.12, RED, GOLD);
}

function hoopoe(ctx: Ctx): void {
  const [apricot, dark] = ['#e59a56', '#b8683a'];
  plumage(ctx, BUST, apricot, dark, 26);
  both(ctx, () => {
    shape(ctx, 'M144 6 L138 -34 C122 -62 96 -80 66 -94 L40 -84 C62 -56 70 -26 72 6Z', INK, INK, 3);
    shape(ctx, 'M82 6 C80 -24 72 -52 60 -74 M106 6 C104 -20 94 -48 80 -70 M130 4 C126 -20 116 -40 104 -56', undefined, CREAM, 8);
  });
  // The crest is the hat
  for (let i = 0; i < 9; i++) at(ctx, -14, -178, -1.5 + i * 0.27, 1, () => {
    shape(ctx, 'M-7 0 C-17 -44 -14 -78 0 -98 C14 -78 17 -44 7 0Z', apricot, INK, 2.4);
    shape(ctx, 'M-11.5 -72 C-8 -86 -4 -93 0 -98 C4 -93 8 -86 11.5 -72 C4 -66 -4 -66 -11.5 -72Z', INK);
  });
  shape(ctx, 'M-52 -100 C-62 -140 -60 -180 -30 -194 C4 -206 40 -190 42 -158 C42 -132 42 -114 52 -98 C22 -82 -26 -82 -52 -100Z', apricot, INK, 3);
  shape(ctx, 'M36 -172 C74 -166 106 -148 128 -118 C98 -136 66 -146 38 -146Z', '#4a443f', INK, 2.6);
  shape(ctx, 'M14 -164 L42 -160', undefined, INK, 4);
  eye(ctx, 10, -166, 9.5, '#6b3b20');
  shape(ctx, 'M-52 -100 C-26 -82 22 -82 52 -98 L54 -82 C20 -66 -26 -66 -56 -84Z', TEAL, INK, 2.6);
  circle(ctx, 0, -76, 9, GOLD, INK, 2.4);
}

function joker(ctx: Ctx, red: boolean): void {
  const ground = red ? '#7d1c22' : '#16343d';
  ctx.fillStyle = gradient(ctx, 0, 0, 0, CARD_H, [ground, red ? '#4c1018' : '#0b1d25']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = radial(ctx, 250, 330, 20, 300, [red ? 'rgba(255,190,90,0.4)' : 'rgba(150,215,215,0.32)', 'rgba(0,0,0,0)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ends(ctx, () => {
    for (const [x, y, a, l] of [[486, 40, -2.2, 86], [486, 40, -1.7, 78], [430, 20, -2.7, 70], [486, 130, -2, 72], [486, 190, -1.6, 62]] as const) at(ctx, x, y, a, 1, () => leaf(ctx, l, red ? '#8a5a34' : '#2f6b60'));
  });
  frame(ctx, GOLD, 15, 7, 22);
  jokerText(ctx, aviary, GOLD, 54, 56);

  const [body, tip, wing] = red ? ['#d4342c', '#9c1c1e', '#e9b53a'] : ['#39404d', '#1a1e27', '#2f6f88'];
  ctx.save();
  ctx.translate(250, 390);
  ctx.lineJoin = 'round';
  // Body and folded wings
  plumage(ctx, 'M-104 196 C-124 100 -84 30 0 26 C84 30 124 100 104 196Z', body, tip, 26);
  both(ctx, () => {
    shape(ctx, 'M54 48 C112 66 132 130 122 202 L82 202 C92 142 78 88 54 48Z', wing, INK, 3.5);
    shape(ctx, 'M88 80 C108 110 112 150 108 198', undefined, red ? BLUE : body, 9);
  });
  shape(ctx, 'M-150 206 C-60 192 60 212 150 198', undefined, INK, 19);
  shape(ctx, 'M-150 206 C-60 192 60 212 150 198', undefined, TWIG, 14);
  for (const x of [-34, -20, 20, 34]) shape(ctx, `M${x} 186 C${x - 7} 200 ${x - 5} 214 ${x} 216 C${x + 5} 214 ${x + 7} 200 ${x} 186Z`, GOLD, INK, 2.4);
  // Ruff
  for (let i = -3; i <= 3; i++) at(ctx, 0, 6, -i * 0.42, 1, () => {
    shape(ctx, 'M-26 0 L0 88 L26 0Z', i % 2 ? GOLD : red ? BLUE : RED, INK, 3);
    circle(ctx, 0, 91, 8.5, CREAM, INK, 2.4);
  });
  // Cap of three points
  both(ctx, (s) => {
    shape(ctx, 'M0 -96 L0 -186 C50 -240 130 -218 150 -146 C120 -168 92 -150 76 -76Z', s > 0 ? (red ? BLUE : RED) : GOLD, INK, 4);
    circle(ctx, 152, -134, 14, CREAM, INK, 3);
  });
  shape(ctx, 'M-36 -96 C-32 -170 -12 -206 0 -248 C12 -206 32 -170 36 -96Z', CREAM, INK, 4);
  circle(ctx, 0, -252, 14, GOLD, INK, 3);
  // Head
  shape(ctx, 'M0 -122 C58 -122 92 -82 88 -30 C84 14 46 44 0 48 C-46 44 -84 14 -88 -30 C-92 -82 -58 -122 0 -122Z', body, INK, 4);
  both(ctx, () => {
    if (red) {
      shape(ctx, 'M20 -78 C54 -92 84 -62 80 -26 C76 6 50 18 28 10 C22 -20 18 -50 20 -78Z', CREAM, INK, 2.4);
      for (let i = 0; i < 4; i++) shape(ctx, `M34 ${-22 + i * 9} C48 ${-16 + i * 9} 60 ${-16 + i * 9} ${74 - i * 5} ${-22 + i * 9}`, undefined, RED, 2.4);
    } else shape(ctx, 'M24 -92 C60 -92 80 -60 76 -30 M34 24 C56 14 70 0 76 -16', undefined, wing, 5);
    eye(ctx, 49, -50, 17, red ? '#f6d65a' : '#e8e3cf');
    shape(ctx, 'M26 -70 C40 -84 62 -82 76 -66', undefined, INK, 6);
  });
  if (red) {
    shape(ctx, 'M0 -78 C36 -76 44 -36 30 -6 C22 12 10 24 0 40 C-10 24 -22 12 -30 -6 C-44 -36 -36 -76 0 -78Z', '#f0e4c8', INK, 4);
    shape(ctx, 'M-19 12 C-8 22 8 22 19 12 C16 30 8 44 0 50 C-8 44 -16 30 -19 12Z', INK);
    shape(ctx, 'M-15 -60 C-24 -44 -26 -28 -22 -12', undefined, 'rgba(255,255,255,0.85)', 5);
  } else {
    shape(ctx, 'M0 -76 C24 -66 30 -30 22 0 C16 26 8 46 0 66 C-8 46 -16 26 -22 0 C-30 -30 -24 -66 0 -76Z', '#5a6270', INK, 4);
    shape(ctx, 'M-22 -4 C-8 10 8 10 22 -4 M0 8 L0 60', undefined, INK, 3.4);
    shape(ctx, 'M-10 -56 C-16 -42 -17 -28 -14 -14', undefined, 'rgba(255,255,255,0.55)', 4);
  }
  ctx.restore();
}
