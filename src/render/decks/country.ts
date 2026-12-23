import '@fontsource/rye/latin-400.css';
import { isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, cardPath, circle, court, COURT, drawSuit, ends, face, gradient, indices, jokerText, line, pips, radial, roundRect, scatter, shape, suitCard, suitPath,
  type Ctx, type Cut, type Deck, type SuitCard,
} from './kit';

/** The front porch of an old country store: oak barrels, iron hoops, gingham, a game of checkers. */
const CREAM = '#f5e6c4';
const INK = '#2b1a10';
const RED = '#a8281c';
const RED_DEEP = '#74170f';
const DENIM = '#3d5877';
const DENIM_DEEP = '#263a52';
const OAK = '#b9793c';
const OAK_LIGHT = '#d09a58';
const OAK_DARK = '#8a5426';
const WALNUT = '#4a2b17';
const IRON = '#4c4a4b';
const MUSTARD = '#e0a52e';
const STRAW = '#e8c56c';
const FLAME = '#ffc65a';
const SKIN = '#f1c9a2';
const SHADE = '#dba67b';

const CUT: Cut = { side: 34, end: 9 };

export const country: Deck = {
  label: 'Country Store',
  font: '400 {}px Rye',
  edge: '#c99a5e',
  cut: CUT,
  metal: [IRON],
  glow: [FLAME],
  face(ctx, card) {
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? RED : INK;
    sacking(ctx);
    cardPath(ctx, CUT, 9, 27);
    ctx.lineWidth = 10;
    ctx.strokeStyle = OAK;
    ctx.stroke();
    cardPath(ctx, CUT, 17, 21);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = WALNUT;
    ctx.stroke();
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else pips(ctx, c.rank + 2, (size) => stamp(ctx, c, size, color));
    indices(ctx, country, c, color, { size: 84, width: 72, indent: 14 });
  },
  back(ctx) {
    barrel(ctx);
    // A checkerboard on the lid, with the game under way
    ctx.save();
    ctx.translate(250, 350);
    circle(ctx, 4, 8, 150, 'rgba(20,8,2,0.45)');
    circle(ctx, 0, 0, 148, IRON, INK, 3);
    circle(ctx, 0, 0, 132, CREAM, INK, 3);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 131, 0, Math.PI * 2);
    ctx.clip();
    for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) if ((i + j) % 2) {
      ctx.fillStyle = RED;
      ctx.fillRect(i * 44, j * 44, 44, 44);
    }
    ctx.restore();
    for (const [i, j] of [[-2, -2], [0, -2], [-1, -3], [1, -1]] as const) for (const s of [1, -1]) checker(ctx, s * (i * 44 + 22), s * (j * 44 + 22), 18, s > 0);
    for (let i = 0; i < 12; i++) at(ctx, 0, 0, (i * Math.PI) / 6, 1, () => circle(ctx, 0, -140, 4, OAK_LIGHT, INK, 1.4));
    ctx.restore();
  },
};

function sacking(ctx: Ctx): void {
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = radial(ctx, 250, 350, 160, 450, ['rgba(255,250,232,0.6)', 'rgba(176,116,48,0.28)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = 'rgba(130,86,36,0.06)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 100; i++) line(ctx, i * 5, 0, i * 5, CARD_H);
  for (let i = 0; i < 140; i++) line(ctx, 0, i * 5, CARD_W, i * 5);
}

/** Printed on sacking with a wooden block. */
function stamp(ctx: Ctx, c: SuitCard, size: number, color: string): void {
  drawSuit(ctx, c.suit, 0, 0, size, color);
  at(ctx, 0, c.red ? -2 : 4, 0, (size / 104) * 0.72, () => shape(ctx, suitPath(c.suit), undefined, 'rgba(255,240,205,0.6)', 3.4));
}

function grain(ctx: Ctx, seed: number, x: number, y: number, w: number, h: number): void {
  const r = scatter(seed);
  for (let i = 0; i < (w * h) / 900; i++) {
    const [gx, gy, l] = [x + r() * w, y + r() * h, 30 + r() * 90];
    shape(ctx, `M${gx} ${gy} q${r() * 6 - 3} ${l / 2} 0 ${l}`, undefined, i % 3 ? 'rgba(60,28,8,0.2)' : 'rgba(255,220,160,0.16)', 1.6);
  }
}

/** Staves and hoops over the whole card, which is cut to the same curve. */
function barrel(ctx: Ctx): void {
  ctx.save();
  ctx.translate(250, 350);
  const tones = [OAK_DARK, OAK, OAK_LIGHT, OAK, OAK_LIGHT, OAK, OAK_LIGHT, OAK, OAK_DARK];
  const pinch = 1 - CUT.side / 250;
  // Staves look narrower towards the sides, as they do on something round.
  const edge = (i: number) => Math.sin((i / 9 - 0.5) * Math.PI) * 252;
  tones.forEach((tone, i) => {
    const [a, b] = [edge(i), edge(i + 1)];
    const bend = (x: number) => 2 * x - x * pinch;
    shape(ctx, `M${a * pinch} -352 Q${bend(a)} 0 ${a * pinch} 352 L${b * pinch} 352 Q${bend(b)} 0 ${b * pinch} -352Z`, tone, WALNUT, 4);
  });
  grain(ctx, 31, -250, -350, 500, 640);
  ctx.fillStyle = gradient(ctx, -250, 0, 250, 0, ['rgba(30,10,0,0.6)', 'rgba(30,10,0,0.05)', 'rgba(255,230,170,0.16)', 'rgba(30,10,0,0.05)', 'rgba(30,10,0,0.6)']);
  ctx.fillRect(-250, -350, 500, 700);
  ctx.restore();
  ends(ctx, () => {
    for (const [y, h] of [[26, 38], [124, 32]] as const) {
      shape(ctx, `M-4 ${y + 10} Q250 ${y - 12} 504 ${y + 10} L504 ${y + 10 + h} Q250 ${y - 12 + h} -4 ${y + 10 + h}Z`, IRON, INK, 3.5);
      shape(ctx, `M-4 ${y + 17} Q250 ${y - 5} 504 ${y + 17}`, undefined, 'rgba(255,250,240,0.3)', 3);
      for (const x of [70, 96, 404, 430]) circle(ctx, x, y + 2 + h / 2 + Math.abs(x - 250) * 0.022, 5, IRON, INK, 2);
    }
  });
}

function checker(ctx: Ctx, x: number, y: number, r: number, red: boolean): void {
  circle(ctx, x + 2, y + 3, r, 'rgba(20,8,2,0.4)');
  circle(ctx, x, y, r, red ? MUSTARD : WALNUT, INK, 2.4);
  circle(ctx, x, y, r * 0.68, undefined, red ? OAK_DARK : OAK, 2);
  circle(ctx, x, y, r * 0.34, undefined, red ? OAK_DARK : OAK, 2);
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  // The lid of a barrel, with the suit burned or painted on
  ctx.save();
  ctx.translate(250, 350);
  circle(ctx, 4, 7, 160, 'rgba(60,30,8,0.3)');
  circle(ctx, 0, 0, 158, IRON, INK, 3.5);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 141, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? OAK_LIGHT : '#dcab6c';
    ctx.fillRect(-144 + i * 48, -144, 48, 288);
  }
  grain(ctx, 8, -144, -150, 288, 240);
  ctx.strokeStyle = WALNUT;
  ctx.lineWidth = 3;
  for (let i = 1; i < 6; i++) line(ctx, -144 + i * 48, -144, -144 + i * 48, 144);
  ctx.restore();
  circle(ctx, 0, 0, 141, undefined, INK, 3);
  circle(ctx, 0, 0, 120, undefined, WALNUT, 2.4);
  for (let i = 0; i < 12; i++) at(ctx, 0, 0, ((i + 0.5) * Math.PI) / 6, 1, () => circle(ctx, 0, -149.5, 4.2, OAK_LIGHT, INK, 1.6));
  ctx.scale(1.55, 1.55);
  shape(ctx, suitPath(c.suit), 'rgba(50,20,4,0.4)', 'rgba(50,20,4,0.3)', 11);
  shape(ctx, suitPath(c.suit), color, c.red ? RED_DEEP : '#120a05', 3);
  ctx.scale(0.74, 0.74);
  shape(ctx, suitPath(c.suit), undefined, 'rgba(255,225,170,0.55)', 2.6);
  ctx.restore();
  // Ears of wheat
  ends(ctx, () => both2(ctx, () => {
    shape(ctx, 'M0 132 C40 128 78 128 112 150', undefined, OAK_DARK, 3);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) at(ctx, 34 + i * 14, 129 + i * i * 0.62, 0.2 + i * 0.07 + s * 0.55, 1, () => shape(ctx, 'M0 0 C6 -6 16 -6 22 0 C16 6 6 6 0 0Z', STRAW, OAK_DARK, 1.6));
  }));
}

/** Mirrored about the middle of the card. */
function both2(ctx: Ctx, draw: () => void): void {
  ctx.save();
  ctx.translate(250, 0);
  both(ctx, draw);
  ctx.restore();
}

function gingham(ctx: Ctx, path: string, dye: string, size = 16): void {
  ctx.save();
  shape(ctx, path, '#fbf3e0');
  ctx.clip(new Path2D(path));
  ctx.fillStyle = dye;
  ctx.globalAlpha = 0.5;
  for (let i = -12; i < 12; i++) {
    ctx.fillRect(i * size, -300, size / 2, 320);
    ctx.fillRect(-160, i * size - 130, 320, size / 2);
  }
  ctx.restore();
  shape(ctx, path, undefined, INK, 2.8);
}

function lantern(ctx: Ctx, x: number, y: number): void {
  circle(ctx, x, y, 62, radial(ctx, x, y, 6, 62, ['rgba(255,205,110,0.75)', 'rgba(255,170,60,0)']));
  at(ctx, x, y, 0, 1, () => {
    shape(ctx, 'M-14 -26 C-14 -46 14 -46 14 -26', undefined, INK, 3);
    shape(ctx, 'M-15 -20 C-26 -6 -22 14 -13 20 L13 20 C22 14 26 -6 15 -20Z', '#fff0c4', INK, 2.4);
    shape(ctx, 'M0 -13 C10 0 9 14 0 15 C-9 14 -10 0 0 -13Z', FLAME);
    shape(ctx, 'M-16 -20 L-10 -30 L10 -30 L16 -20Z M-17 20 L17 20 L20 32 L-20 32Z', IRON, INK, 2.4);
  });
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  const king = c.rank === 11;
  const queen = c.rank === 10;
  const cloth = c.red ? RED : DENIM;
  const hair = king ? '#e9e2d6' : queen ? (c.red ? '#9a4a20' : '#c9c2ba') : c.red ? '#c9702c' : '#5b3a20';

  court(ctx, 10, () => {
    // The wall of the porch
    ctx.fillStyle = c.red ? '#8c9a7c' : '#b4543a';
    ctx.fillRect(-150, -300, 300, 304);
    ctx.strokeStyle = 'rgba(30,14,6,0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) line(ctx, -150, -290 + i * 34, 150, -290 + i * 34);
    ctx.fillStyle = radial(ctx, 60, -200, 40, 250, ['rgba(255,226,160,0.4)', 'rgba(40,16,6,0.4)']);
    ctx.fillRect(-150, -300, 300, 304);
    lantern(ctx, 106, -232);

    if (queen) shape(ctx, 'M-44 -180 C-66 -150 -56 -104 -44 -92 L44 -92 C56 -104 66 -150 44 -180Z', hair, INK);
    else shape(ctx, 'M-45 -188 L45 -188 C53 -160 49 -136 43 -124 L-43 -124 C-49 -136 -53 -160 -45 -188Z', hair, INK);

    const body = 'M-144 4 L-138 -44 C-120 -74 -86 -84 -44 -92 L44 -92 C86 -84 120 -74 138 -44 L144 4Z';
    if (queen) {
      gingham(ctx, body, cloth, 20);
      // Apron and a lace collar
      shape(ctx, 'M-62 4 L-44 -46 L44 -46 L62 4Z', '#fdf6e6', INK);
      both(ctx, () => shape(ctx, 'M40 -48 L62 -86 M44 -46 L74 -82', undefined, INK, 2));
      both(ctx, () => shape(ctx, 'M0 -58 C10 -46 22 -48 26 -56 C36 -50 48 -58 48 -68 C60 -68 62 -82 54 -90 L20 -92Z', '#fdf6e6', INK, 2.2));
      circle(ctx, 0, -64, 9, c.red ? MUSTARD : RED, INK, 2.2);
      for (const x of [-26, 0, 26]) at(ctx, x, -22, 0, 0.16, () => shape(ctx, suitPath(c.suit), cloth));
    } else {
      gingham(ctx, body, king ? (c.red ? DENIM : RED) : c.red ? MUSTARD : RED, 24);
      // Bib overalls
      const bib = king && c.red ? RED_DEEP : c.red ? '#7a4a28' : DENIM;
      shape(ctx, 'M-62 4 L-54 -52 L54 -52 L62 4Z', bib, INK, 3);
      both(ctx, () => {
        shape(ctx, 'M34 -50 L58 -88 L78 -84 L54 -44Z', bib, INK);
        circle(ctx, 46, -46, 6.5, MUSTARD, INK, 2);
      });
      shape(ctx, 'M-56 -46 L56 -46', undefined, STRAW, 1.6);
      roundRect(ctx, -24, -36, 48, 40, 5);
      ctx.strokeStyle = STRAW;
      ctx.stroke();
    }
    face(ctx, { skin: SKIN, shade: SHADE, line: INK, lip: queen ? RED : '#b86a4c', outline: 2.6, iris: c.red ? '#5a7a3c' : '#40688c', stern: king ? 1 : -2, lashes: queen, brow: king ? '#cfc6b8' : hair });
    both(ctx, () => circle(ctx, 25, -128, 8, 'rgba(214,84,58,0.32)'));

    if (king) {
      // Old-timer: a big white beard, straw hat and corncob pipe
      shape(ctx, 'M-41 -146 C-46 -96 -36 -46 0 -34 C36 -46 46 -96 41 -146 C36 -124 24 -122 0 -122 C-24 -122 -36 -124 -41 -146Z', hair, INK, 2.8);
      shape(ctx, 'M-24 -100 C-22 -78 -14 -62 -8 -52 M24 -100 C22 -78 14 -62 8 -52 M0 -92 L0 -50', undefined, 'rgba(60,40,20,0.4)', 2.2);
      both(ctx, () => shape(ctx, 'M0 -122 C14 -128 30 -118 34 -102 C22 -106 8 -106 0 -114Z', hair, INK, 2.2));
      shape(ctx, 'M-8 -105 C-3 -102 3 -102 8 -105', undefined, INK, 3);
      shape(ctx, 'M10 -106 L58 -94 L58 -88 L10 -101Z', WALNUT, INK, 1.8);
      shape(ctx, 'M52 -118 L76 -118 L72 -88 L56 -88Z', STRAW, INK, 2.2);
      shape(ctx, 'M62 -124 C54 -138 72 -146 64 -162 C58 -174 72 -180 70 -192', undefined, 'rgba(255,250,240,0.6)', 5);
      strawHat(ctx, cloth, 0, 1);
    } else if (queen) {
      // A ruffled bonnet tied under the chin
      for (let i = 0; i < 13; i++) {
        const a = Math.PI * (1.12 - (i / 12) * 1.24);
        circle(ctx, Math.cos(a) * 58, -148 - Math.sin(a) * 60, 14, '#fdf6e6', INK, 2.2);
      }
      gingham(ctx, 'M-54 -140 C-66 -236 66 -236 54 -140 C48 -188 24 -192 0 -190 C-24 -192 -48 -188 -54 -140Z', cloth, 18);
      shape(ctx, 'M-41 -140 C-42 -172 -14 -178 0 -184 C14 -178 42 -172 41 -140 C48 -176 30 -192 0 -191 C-30 -192 -48 -176 -41 -140Z', hair, INK, 2.2);
      both(ctx, () => {
        shape(ctx, 'M50 -136 C48 -112 26 -90 4 -82', undefined, INK, 7);
        shape(ctx, 'M50 -136 C48 -112 26 -90 4 -82', undefined, cloth, 4);
        shape(ctx, 'M0 -82 C16 -98 32 -90 28 -80 C24 -70 10 -74 0 -82 L20 -56Z', cloth, INK, 2);
      });
    } else {
      // Farm boy: freckles, a stalk of wheat and a hat at an angle
      both(ctx, () => { for (const [x, y] of [[18, -131], [25, -127], [30, -133]] as const) circle(ctx, x, y, 1.7, '#b5653a'); });
      shape(ctx, 'M8 -108 C32 -100 54 -104 78 -122', undefined, OAK_DARK, 3);
      for (let i = 0; i < 4; i++) for (const s of [1, -1]) at(ctx, 58 + i * 8, -110 - i * 5, -0.55 + s * 0.5, 0.75, () => shape(ctx, 'M0 0 C6 -6 16 -6 22 0 C16 6 6 6 0 0Z', STRAW, OAK_DARK, 1.6));
      shape(ctx, 'M-42 -94 C-16 -78 16 -78 42 -94 L48 -74 L8 -58 L16 -34 L-2 -52 L-18 -38 L-10 -60 L-48 -74Z', c.red ? DENIM : MUSTARD, INK, 2.4);
      shape(ctx, 'M-38 -176 C-30 -160 -18 -164 -12 -174 C-4 -160 10 -162 16 -174 C24 -164 34 -164 38 -176Z', hair, INK, 2.2);
      strawHat(ctx, cloth, 0.13, 0.94);
    }
    circle(ctx, -104, -236, 33, IRON, INK, 3);
    circle(ctx, -104, -236, 27, CREAM, INK, 2);
    drawSuit(ctx, c.suit, -104, -236, 38, color);
  });

  // An iron hoop with a checker in the middle
  ctx.fillStyle = INK;
  ctx.fillRect(COURT.x, 332, COURT.w, 36);
  ctx.fillStyle = IRON;
  ctx.fillRect(COURT.x, 335, COURT.w, 30);
  ctx.fillStyle = 'rgba(255,250,240,0.25)';
  ctx.fillRect(COURT.x, 338, COURT.w, 5);
  for (const x of [128, 154, 180, 320, 346, 372]) circle(ctx, x, 350, 5, OAK_LIGHT, INK, 1.8);
  checker(ctx, 250, 350, 27, c.red);
  roundRect(ctx, COURT.x, COURT.y, COURT.w, COURT.h, 10);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = OAK;
  ctx.lineWidth = 7;
  ctx.stroke();
}

function strawHat(ctx: Ctx, band: string, turn: number, scale: number): void {
  at(ctx, 0, -182, turn, scale, () => {
    shape(ctx, 'M-46 0 C-50 -58 -34 -74 -12 -66 C-4 -62 4 -62 12 -66 C34 -74 50 -58 46 0Z', STRAW, INK, 3);
    shape(ctx, 'M-47 -6 L-48 -24 C-20 -16 20 -16 48 -24 L47 -6Z', band, INK, 2.2);
    shape(ctx, 'M-92 -10 C-60 8 -40 -8 0 -8 C40 -8 60 8 92 -10 C84 18 40 14 0 14 C-40 14 -84 18 -92 -10Z', STRAW, INK, 3);
    for (const d of ['M-78 2 C-40 12 40 12 78 2', 'M-38 -40 C-20 -34 20 -34 38 -40', 'M-34 -54 C-20 -48 20 -48 34 -54']) shape(ctx, d, undefined, 'rgba(130,80,20,0.55)', 2);
  });
}

/** A raccoon caught in the cracker barrel. */
function joker(ctx: Ctx, red: boolean): void {
  const cloth = red ? RED : DENIM;
  const deep = red ? RED_DEEP : DENIM_DEEP;
  const fur = red ? '#a08672' : '#8b8d92';
  const dark = '#2a2424';
  ctx.fillStyle = deep;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = cloth;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 10; i++) ctx.fillRect(i * 56 - 14, 0, 28, CARD_H);
  for (let i = 0; i < 13; i++) ctx.fillRect(0, i * 56, CARD_W, 28);
  ctx.globalAlpha = 1;
  ctx.fillStyle = radial(ctx, 250, 330, 60, 430, ['rgba(255,226,160,0.4)', 'rgba(20,8,4,0.55)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  cardPath(ctx, CUT, 10, 26);
  ctx.lineWidth = 11;
  ctx.strokeStyle = OAK;
  ctx.stroke();
  cardPath(ctx, CUT, 18, 20);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.save();
  ctx.translate(250, 330);
  ctx.lineJoin = 'round';
  // Tail over the rim
  shape(ctx, 'M96 130 C168 120 176 30 140 -10 C128 40 118 60 76 84Z', fur, INK, 4);
  shape(ctx, 'M150 86 C132 82 118 78 104 70 L92 80 C108 96 126 104 140 108Z M160 46 C146 42 134 36 128 32 L122 48 C136 58 146 62 158 66Z', dark);
  // Ears, then the fool's cap between them
  both(ctx, () => {
    shape(ctx, 'M52 -62 C62 -112 104 -116 108 -96 C112 -72 100 -44 84 -30Z', fur, INK, 4);
    shape(ctx, 'M66 -62 C72 -92 94 -98 96 -86 C98 -70 90 -54 80 -44Z', dark);
  });
  both(ctx, (s) => {
    shape(ctx, 'M0 -58 L0 -140 C40 -200 120 -186 142 -126 C114 -144 88 -132 72 -60Z', s > 0 ? cloth : MUSTARD, INK, 4);
    circle(ctx, 144, -116, 14, s > 0 ? MUSTARD : cloth, INK, 3);
  });
  shape(ctx, 'M-34 -62 C-30 -130 -12 -166 0 -204 C12 -166 30 -130 34 -62Z', CREAM, INK, 4);
  circle(ctx, 0, -206, 14, MUSTARD, INK, 3);
  // Head
  shape(ctx, 'M-74 -58 C-40 -80 40 -80 74 -58 C104 -30 122 10 112 28 C84 44 60 82 0 88 C-60 82 -84 44 -112 28 C-122 10 -104 -30 -74 -58Z', fur, INK, 4.5);
  both(ctx, () => {
    shape(ctx, 'M6 -44 C40 -56 74 -44 88 -22 C60 -26 34 -26 10 -14Z', CREAM);
    shape(ctx, 'M8 -12 C40 -30 84 -22 104 18 C80 34 48 34 14 16Z', dark);
    shape(ctx, 'M12 18 C40 36 78 36 98 28 C78 46 52 74 12 80Z', CREAM);
    circle(ctx, 45, 3, 17, FLAME, INK, 3);
    circle(ctx, 41, 5, 8, INK);
    circle(ctx, 47, -2, 4, '#ffffff');
    shape(ctx, 'M24 -12 C36 -20 54 -20 66 -10', undefined, INK, 5);
    shape(ctx, 'M34 44 L82 40 M34 52 L80 58', undefined, 'rgba(30,16,8,0.6)', 1.8);
  });
  shape(ctx, 'M-14 16 C-34 34 -30 62 0 66 C30 62 34 34 14 16Z', CREAM);
  shape(ctx, 'M-15 22 C-8 14 8 14 15 22 C12 34 4 38 0 40 C-4 38 -12 34 -15 22Z', INK);
  shape(ctx, 'M0 40 L0 48 M-40 46 C-24 66 -8 60 0 48 C8 60 24 66 40 46 C32 78 -32 78 -40 46Z', '#7a2016', INK, 3);
  shape(ctx, 'M-24 57 L-17 66 L-12 58Z M24 57 L17 66 L12 58Z', '#fffaf0');
  // The barrel
  shape(ctx, 'M-104 104 C-118 160 -118 220 -100 268 L100 268 C118 220 118 160 104 104Z', OAK, INK, 4.5);
  for (const x of [-66, -24, 24, 66]) shape(ctx, `M${x} 104 Q${x * 1.16} 186 ${x * 0.96} 268`, undefined, WALNUT, 3);
  grain(ctx, 14, -96, 110, 192, 80);
  for (const y of [128, 226]) shape(ctx, `M-111 ${y} Q0 ${y + 14} 111 ${y} L112 ${y + 19} Q0 ${y + 33} -112 ${y + 19}Z`, IRON, INK, 3);
  shape(ctx, 'M-112 92 Q0 112 112 92 L110 112 Q0 132 -110 112Z', OAK_LIGHT, INK, 4);
  // Paws, one of them on a cracker
  both(ctx, (s) => {
    if (s > 0) {
      circle(ctx, 62, 84, 29, STRAW, INK, 3.4);
      for (const [x, y] of [[52, 74], [70, 72], [62, 62], [76, 86]] as const) circle(ctx, x, y, 2.6, OAK_DARK);
    }
    shape(ctx, 'M44 120 C40 94 54 88 60 98 C64 86 76 88 76 98 C84 90 94 98 88 120 C80 132 52 132 44 120Z', dark, INK, 3);
    shape(ctx, 'M60 100 L61 112 M76 100 L74 112', undefined, 'rgba(255,240,220,0.45)', 2.4);
  });
  ctx.restore();
  jokerText(ctx, country, red ? MUSTARD : CREAM, 50, 52);
}
