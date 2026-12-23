import '@fontsource/playfair-display/latin-700.css';
import { CLUBS, HEARTS, isJoker, JOKER_A, SPADES, type Suit } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, diamond, drawSuit, face, frame, indices, jokerText, line, pips, roundRect, shape, suitCard, suitPath,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** Paris, about 1850: stencilled court figures with their traditional names, white margins, a blue lattice back. */
const PAPER = '#fbf7ec';
const INK = '#191820';
const RED = '#c21f2c';
const BLUE = '#24478f';
const YELLOW = '#edbd42';
const GILT = '#c9a045';
const SKIN = '#f8e2cd';
const SHADE = '#eac5aa';
const GREY = '#c9c6c0';

const NAMES: Record<number, Partial<Record<Suit, string>>> = {
  11: { [SPADES]: 'DAVID', [HEARTS]: 'CHARLES', [CLUBS]: 'ALEXANDRE' },
  10: { [SPADES]: 'PALLAS', [HEARTS]: 'JUDITH', [CLUBS]: 'ARGINE' },
  9: { [SPADES]: 'HOGIER', [HEARTS]: 'LA HIRE', [CLUBS]: 'LANCELOT' },
};
const DIAMOND_NAMES: Record<number, string> = { 11: 'CÉSAR', 10: 'RACHEL', 9: 'HECTOR' };

const FLEUR = 'M0 -30 C9 -18 10 -8 4 2 C10 -10 24 -14 25 -2 C25 6 17 8 14 3 C15 10 10 12 5 11 L6 22 L-6 22 L-5 11 C-10 12 -15 10 -14 3 C-17 8 -25 6 -25 -2 C-24 -14 -10 -10 -4 2 C-10 -8 -9 -18 0 -30Z';

export const french: Deck = {
  label: 'Belle Époque',
  font: '700 {}px "Playfair Display"',
  edge: '#f4eedd',
  metal: [GILT],
  glow: [],
  face(ctx, card) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? RED : INK;
    indices(ctx, french, c, color, { size: 104, weight: 1.5 });
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else pips(ctx, c.rank + 2, (size) => drawSuit(ctx, c.suit, 0, 0, size * 1.06, color));
  },
  back(ctx) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    frame(ctx, BLUE, 27, 3, 16);
    ctx.save();
    roundRect(ctx, 36, 36, CARD_W - 72, CARD_H - 72, 10);
    ctx.fillStyle = BLUE;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = PAPER;
    const step = 61.2;
    for (let i = -14; i < 26; i++) {
      for (const [offset, w] of [[-5, 1.6], [5, 1.6]] as const) {
        ctx.lineWidth = w;
        line(ctx, 250 + (i - 6) * step + offset, 350 - 700, 250 + (i - 6) * step + offset + 1000, 350 + 700 - 0);
        line(ctx, 250 - (i - 6) * step + offset, 350 - 700, 250 - (i - 6) * step + offset - 1000, 350 + 700);
      }
    }
    ctx.restore();
    for (let row = -7; row <= 7; row++) {
      for (let col = -7; col <= 7; col++) {
        const x = 250 + col * step + (row % 2 ? step / 2 : 0);
        const y = 350 + row * step * 0.7;
        if (x < 66 || x > 434 || y < 66 || y > 634) continue;
        circle(ctx, x, y, 3.4, RED);
        for (const [dx, dy] of [[0, -7], [7, 0], [0, 7], [-7, 0]] as const) circle(ctx, x + dx, y + dy, 2.6, PAPER);
      }
    }
    // An oval cartouche with a crowned monogram that reads both ways up.
    ctx.save();
    ctx.translate(250, 350);
    ctx.beginPath();
    ctx.ellipse(0, 0, 104, 136, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = GILT;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 93, 124, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = BLUE;
    ctx.stroke();
    for (const turn of [0, Math.PI]) {
      at(ctx, 0, 0, turn, 1, () => {
        at(ctx, 0, -62, 0, 1.75, () => shape(ctx, FLEUR, BLUE));
        both(ctx, () => {
          shape(ctx, 'M10 -8 C42 -14 62 -40 52 -66 C48 -78 32 -74 36 -62 C39 -54 48 -58 46 -64', undefined, BLUE, 3);
          for (const [x, y, a] of [[30, -18, 0.9], [46, -32, 0.5], [55, -50, 0.1]] as const) at(ctx, x, y, a, 1, () => shape(ctx, 'M0 0 C10 -6 14 -14 12 -22 C4 -18 -2 -10 0 0Z', RED));
        });
      });
    }
    diamond(ctx, 11, 11);
    ctx.fillStyle = GILT;
    ctx.fill();
    ctx.restore();
  },
};

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  // A wreath of laurel tied with a ribbon, as on the old tax stamps.
  ctx.save();
  ctx.translate(250, 350);
  both(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 142, -1.2, 1.35);
    ctx.strokeStyle = GILT;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = 1.3 - i * 0.215;
      for (const side of [-1, 1]) {
        at(ctx, Math.cos(a) * 142, Math.sin(a) * 142, a - side * 0.55 - 0.2, 1, () =>
          shape(ctx, side > 0 ? 'M0 0 C6 -14 16 -26 30 -32 C30 -16 18 -2 0 0Z' : 'M0 0 C-14 -4 -26 -14 -30 -28 C-14 -26 -2 -14 0 0Z', GILT, PAPER, 1.4));
      }
      if (i % 3 === 1) circle(ctx, Math.cos(a) * 142, Math.sin(a) * 142, 5, RED);
    }
    shape(ctx, 'M0 142 C18 124 44 128 40 144 C36 158 14 154 0 142 C16 160 26 176 44 186 L30 190 L26 202 C12 184 4 166 0 142Z', BLUE, INK, 2);
  });
  circle(ctx, 0, 142, 8, BLUE, INK, 2);
  drawSuit(ctx, c.suit, 0, 0, 176, color);
  ctx.restore();
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  const king = c.rank === 11;
  const queen = c.rank === 10;
  // The stencils swap colours from suit to suit.
  const swap = c.suit === SPADES || c.suit === HEARTS;
  const a = swap ? BLUE : RED;
  const b = swap ? RED : BLUE;
  const hair = king ? GREY : c.red ? YELLOW : '#8a5a2c';

  court(ctx, 0, () => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(-150, -300, 300, 300);
    if (!queen) weapon(ctx, king, b);
    if (queen) shape(ctx, 'M-46 -196 C-92 -150 -86 -88 -96 -40 L96 -40 C86 -88 92 -150 46 -196Z', b, INK);
    // Hair
    both(ctx, () => {
      shape(ctx, king ? 'M20 -196 C58 -196 66 -164 58 -146 C76 -138 72 -112 56 -110 C62 -96 44 -88 36 -100 L30 -180Z' : 'M16 -198 C56 -196 60 -166 54 -148 C68 -136 66 -108 50 -104 C44 -98 36 -104 36 -112 L30 -180Z', hair, INK);
      shape(ctx, 'M42 -178 C52 -166 46 -152 42 -144 C56 -136 58 -122 46 -114', undefined, INK, 1.6);
    });
    // Robe, in two colours down the middle
    both(ctx, (s) => {
      shape(ctx, 'M0 4 L0 -62 L46 -92 C96 -86 130 -70 144 -40 L144 4Z', s > 0 ? a : b, INK);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(52, 4);
      ctx.lineTo(70, -84);
      ctx.lineTo(144, -40);
      ctx.lineTo(144, 4);
      ctx.clip();
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) at(ctx, 74 + i * 24 + (j % 2) * 12, -8 - j * 20, 0, 0.42, () => shape(ctx, queen ? suitPath(c.suit) : FLEUR, YELLOW));
      ctx.restore();
      shape(ctx, 'M46 4 L64 -90', undefined, INK, 2);
      shape(ctx, 'M56 4 L74 -88', undefined, INK, 2);
    });
    // Front panel
    shape(ctx, 'M-46 4 L-34 -50 L34 -50 L46 4Z', YELLOW, INK);
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) at(ctx, i * 17 + (j % 2) * 8, -8 - j * 15, 0, 1, () => {
      diamond(ctx, 6, 6);
      ctx.fillStyle = (i + j) % 2 ? RED : BLUE;
      ctx.fill();
    });
    if (king) {
      // Ermine
      shape(ctx, 'M0 -30 C-34 -34 -62 -34 -92 -14 L-122 -46 C-104 -74 -70 -92 -34 -94 L0 -74 L34 -94 C70 -92 104 -74 122 -46 L92 -14 C62 -34 34 -34 0 -30Z', '#fffdf6', INK);
      for (const [x, y] of [[-98, -42], [-78, -62], [-70, -38], [-46, -76], [-42, -48], [-14, -48], [14, -48], [42, -48], [46, -76], [70, -38], [78, -62], [98, -42]] as const) {
        shape(ctx, `M${x} ${y - 7} L${x + 4} ${y + 6} L${x} ${y + 3} L${x - 4} ${y + 6}Z`, INK);
      }
    } else if (queen) {
      // Lace collar and pearls
      both(ctx, () => {
        shape(ctx, 'M0 -56 L26 -90 C54 -92 82 -84 98 -64 C90 -52 80 -52 74 -58 C68 -46 56 -46 50 -54 C44 -42 32 -42 28 -50 C20 -40 8 -44 0 -56Z', '#fffdf6', INK);
        for (const [x, y] of [[80, -68], [58, -68], [36, -66]] as const) circle(ctx, x, y, 4, undefined, INK, 1.4);
      });
      for (let i = -3; i <= 3; i++) circle(ctx, i * 9, -74 + 10 * (1 - (i * i) / 9), 4.4, YELLOW, INK, 1.4);
    } else {
      both(ctx, () => shape(ctx, 'M0 -52 L18 -92 L62 -88 L44 -56Z', '#fffdf6', INK));
      circle(ctx, 0, -48, 7, YELLOW, INK, 2);
    }

    face(ctx, { skin: SKIN, shade: SHADE, line: INK, lip: RED, outline: 2.4, iris: c.red ? '#6b4a2a' : '#3d5d8f', stern: king ? 3 : 0, lashes: queen });
    if (!king) both(ctx, () => circle(ctx, 25, -128, 6, 'rgba(214,70,60,0.28)'));
    if (king) beard(ctx, hair);
    // Fringe
    if (!king) shape(ctx, queen ? 'M-40 -148 C-40 -176 -14 -178 0 -186 C14 -178 40 -176 40 -148 C48 -170 44 -196 0 -198 C-44 -196 -48 -170 -40 -148Z' : 'M-41 -146 C-34 -160 -30 -166 -22 -164 C-10 -160 0 -170 10 -164 C22 -160 32 -168 41 -146 C48 -170 44 -194 0 -196 C-44 -194 -48 -170 -41 -146Z', hair, INK);

    if (king) crown(ctx, a, 1);
    else if (queen) at(ctx, 0, -16, 0, 0.84, () => crown(ctx, a, 0.7));
    else beret(ctx, a, b);
    if (queen) flower(ctx, b === RED ? RED : YELLOW, a);

    drawSuit(ctx, c.suit, -104, -242, 58, color);
    ctx.fillStyle = INK;
    ctx.font = '700 17px "Playfair Display"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    at(ctx, -121, -146, -Math.PI / 2, 1, () => ctx.fillText([...(NAMES[c.rank]![c.suit] ?? DIAMOND_NAMES[c.rank]!)].join('\u200a'), 0, 0));
  });

  // The sash where the halves meet
  ctx.save();
  ctx.beginPath();
  ctx.rect(COURT.x, 330, COURT.w, 40);
  ctx.clip();
  ctx.translate(250, 350);
  shape(ctx, 'M-150 -16 L150 -16 L150 16 L-150 16Z', YELLOW, INK, 2.5);
  for (let i = -5; i <= 5; i++) {
    at(ctx, i * 28, 0, 0, 1, () => {
      diamond(ctx, 12, 12);
      ctx.fillStyle = i % 2 ? RED : BLUE;
      ctx.fill();
      circle(ctx, 0, 0, 3, PAPER);
    });
    if (i < 5) circle(ctx, i * 28 + 14, 0, 2.6, INK);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(COURT.x, COURT.y, COURT.w, COURT.h);
  ctx.strokeStyle = BLUE;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(COURT.x + 6, COURT.y + 6, COURT.w - 12, COURT.h - 12);
}

function weapon(ctx: Ctx, king: boolean, color: string): void {
  if (king) {
    // Sceptre
    shape(ctx, 'M102 0 L102 -214 L110 -214 L110 0Z', YELLOW, INK, 2.2);
    circle(ctx, 106, -218, 9, color, INK, 2.2);
    at(ctx, 106, -244, 0, 0.95, () => shape(ctx, FLEUR, YELLOW, INK, 2.4));
    return;
  }
  // Halberd
  shape(ctx, 'M103 0 L103 -210 L110 -210 L110 0Z', '#a8743c', INK, 2.2);
  shape(ctx, 'M106 -284 C114 -256 114 -240 110 -210 L102 -210 C98 -240 98 -256 106 -284Z', GREY, INK, 2.2);
  shape(ctx, 'M110 -234 C122 -240 130 -250 134 -262 C140 -238 138 -214 130 -196 C126 -208 120 -214 110 -218Z', GREY, INK, 2.2);
  shape(ctx, 'M103 -232 L82 -240 L88 -226 L80 -214 L103 -220Z', GREY, INK, 2.2);
  shape(ctx, 'M100 -206 L113 -206 L118 -184 L111 -190 L107 -180 L102 -190 L95 -184Z', color, INK, 2);
}

function beard(ctx: Ctx, hair: string): void {
  shape(ctx, 'M-39 -142 C-34 -122 -20 -120 0 -121 C20 -120 34 -122 39 -142 C44 -112 38 -84 24 -70 C20 -60 10 -56 0 -50 C-10 -56 -20 -60 -24 -70 C-38 -84 -44 -112 -39 -142Z', hair, INK);
  both(ctx, () => {
    shape(ctx, 'M0 -119 C10 -125 26 -122 34 -112 C24 -108 10 -110 0 -116Z', hair, INK, 2);
    shape(ctx, 'M10 -98 C18 -88 14 -76 8 -68 M22 -104 C30 -94 26 -82 20 -76', undefined, INK, 1.6);
  });
  shape(ctx, 'M-9 -109 C-3 -105 3 -105 9 -109 C4 -101 -4 -101 -9 -109Z', RED);
}

function crown(ctx: Ctx, color: string, height: number): void {
  const h = 52 * height;
  shape(ctx, `M-44 -196 C-52 ${-206 - h} -20 ${-214 - h} 0 ${-204 - h} C20 ${-214 - h} 52 ${-206 - h} 44 -196Z`, color, INK);
  both(ctx, () => shape(ctx, `M44 -190 C58 ${-206 - h} 24 ${-222 - h} 0 ${-206 - h} C16 ${-206 - h} 34 ${-200 - h} 32 -192Z`, YELLOW, INK, 2.2));
  for (const x of [-38, 0, 38]) at(ctx, x, -212, (x / 38) * 0.18, 0.72, () => shape(ctx, FLEUR, YELLOW, INK, 3));
  shape(ctx, 'M-48 -200 C-20 -192 20 -192 48 -200 L45 -178 C20 -170 -20 -170 -45 -178Z', YELLOW, INK);
  for (let i = -2; i <= 2; i++) circle(ctx, i * 17, -184 - Math.abs(i) * 0.8, 4.6, i % 2 ? BLUE : RED, INK, 1.4);
  circle(ctx, 0, -210 - h, 7, YELLOW, INK, 2);
}

function beret(ctx: Ctx, a: string, b: string): void {
  shape(ctx, 'M26 -206 C50 -262 96 -272 88 -236 C100 -226 76 -204 40 -196Z', '#fffdf6', INK);
  shape(ctx, 'M34 -204 C54 -226 68 -240 82 -250 M52 -218 L74 -220 M62 -232 L84 -236', undefined, INK, 1.6);
  shape(ctx, 'M-46 -184 C-76 -196 -66 -232 -30 -234 C0 -246 56 -236 60 -206 C62 -194 54 -188 46 -184Z', a, INK);
  shape(ctx, 'M-30 -232 C-34 -216 -28 -202 -22 -194 M2 -238 C0 -220 2 -206 6 -196 M34 -232 C28 -218 28 -206 30 -196', undefined, INK, 1.8);
  shape(ctx, 'M-46 -196 C-16 -204 16 -204 46 -196 L44 -180 C16 -188 -16 -188 -44 -180Z', b, INK);
  circle(ctx, 32, -200, 8, YELLOW, INK, 2);
}

function flower(ctx: Ctx, petal: string, leaf: string): void {
  shape(ctx, 'M106 -40 C112 -90 104 -130 108 -176', undefined, INK, 5);
  shape(ctx, 'M106 -40 C112 -90 104 -130 108 -176', undefined, '#4c7a46', 2.6);
  shape(ctx, 'M108 -110 C124 -112 130 -126 130 -138 C116 -136 108 -126 108 -110Z M107 -92 C92 -94 86 -106 86 -118 C100 -116 107 -108 107 -92Z', '#4c7a46', INK, 2);
  for (let i = 0; i < 6; i++) at(ctx, 108, -196, (i * Math.PI) / 3, 1, () => shape(ctx, 'M0 0 C-16 -8 -14 -28 0 -28 C14 -28 16 -8 0 0Z', petal, INK, 2));
  circle(ctx, 108, -196, 8, leaf, INK, 2);
  // Her hand
  shape(ctx, 'M88 -44 C92 -58 112 -62 122 -50 C124 -40 116 -30 104 -30 C94 -30 88 -36 88 -44Z', SKIN, INK, 2.2);
  shape(ctx, 'M100 -52 L116 -50 M98 -44 L117 -42', undefined, INK, 1.4);
}

function joker(ctx: Ctx, red: boolean): void {
  const a = red ? RED : INK;
  const b = red ? BLUE : '#7c7a80';
  const c = red ? YELLOW : '#e4e0d6';
  jokerText(ctx, french, a, 60, 58);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(COURT.x, COURT.y, COURT.w, COURT.h);
  ctx.strokeStyle = GILT;
  ctx.strokeRect(COURT.x + 7, COURT.y + 7, COURT.w - 14, COURT.h - 14);
  court(ctx, 0, () => {
    // A checked floor of lozenges
    for (let i = -6; i <= 6; i++) for (let j = -12; j <= 1; j++) {
      if ((i + j) % 2) continue;
      at(ctx, i * 26, j * 26, 0, 1, () => {
        diamond(ctx, 26, 26);
        ctx.fillStyle = 'rgba(201,160,69,0.16)';
        ctx.fill();
      });
    }
    // Motley
    both(ctx, (s) => {
      shape(ctx, 'M0 4 L0 -70 L40 -92 C92 -88 122 -66 128 -34 L128 4Z', s > 0 ? a : b, INK);
      for (const [x, y] of [[62, -58], [96, -44], [44, -24], [80, -16], [112, -8]] as const) at(ctx, x, y, 0, 1, () => {
        diamond(ctx, 10, 14);
        ctx.fillStyle = c;
        ctx.fill();
      });
    });
    for (let i = -3; i <= 3; i++) {
      at(ctx, 0, -98, -i * 0.38, 1, () => {
        shape(ctx, 'M-19 22 L0 84 L19 22Z', i % 2 ? c : '#fffdf6', INK);
        circle(ctx, 0, 88, 6, GILT, INK, 1.8);
      });
    }
    face(ctx, { skin: SKIN, shade: SHADE, line: INK, lip: RED, outline: 2.4, iris: '#3f7a4a' });
    both(ctx, () => circle(ctx, 25, -126, 8, 'rgba(214,50,50,0.5)'));
    shape(ctx, 'M-24 -116 C-10 -104 10 -104 24 -116 C16 -94 -16 -94 -24 -116Z', '#fffdf6', INK, 2.4);
    // Cap and bells
    both(ctx, (s) => {
      const fill = s > 0 ? b : a;
      shape(ctx, 'M0 -178 L0 -236 C32 -252 84 -240 104 -196 C108 -184 112 -176 118 -168 C96 -166 82 -180 70 -190 C58 -198 48 -192 43 -174Z', fill, INK);
      circle(ctx, 120, -160, 10, GILT, INK, 2);
      line(ctx, 114, -158, 126, -158);
    });
    shape(ctx, 'M-22 -226 C-16 -262 -6 -272 0 -284 C6 -272 16 -262 22 -226 C10 -214 -10 -214 -22 -226Z', c, INK);
    shape(ctx, 'M-45 -190 C-16 -200 16 -200 45 -190 L43 -172 C16 -184 -16 -184 -43 -172Z', c, INK);
    circle(ctx, 0, -276, 9, GILT, INK, 2);
  });
  shape(ctx, 'M110 338 L390 338 L390 362 L110 362Z', c, INK, 2.5);
  for (let i = 0; i < 11; i++) at(ctx, 123 + i * 25.4, 350, 0, 1, () => {
    diamond(ctx, 9, 9);
    ctx.fillStyle = i % 2 ? a : b;
    ctx.fill();
  });
}
