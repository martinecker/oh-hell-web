import { CLUBS, DIAMONDS, HEARTS, isJoker, isRedSuit, JOKER_A, RANK_LABELS, rankOf, SPADES, suitOf, type Card, type Suit } from '../engine/cards';

/**
 * Every card is drawn in code at 500 x 700 units: ivory art deco faces, gold
 * foil, horned court figures and black jokers. The same drawing runs a second
 * time with a mask palette to find out where the foil is.
 */
export const CARD_W = 500;
export const CARD_H = 700;
export const CARD_RADIUS = 34;

type Ctx = CanvasRenderingContext2D;

interface Palette {
  paper: string;
  paperShade: string;
  ink: string;
  inkSoft: string;
  red: string;
  redDeep: string;
  gold: string;
  goldDeep: string;
  skin: string;
  skinShade: string;
  night: string;
  nightSoft: string;
}

const COLOR: Palette = {
  paper: '#f6eddb',
  paperShade: '#ecdfc6',
  ink: '#17131a',
  inkSoft: '#39313d',
  red: '#b5121f',
  redDeep: '#74091a',
  gold: '#c9963f',
  goldDeep: '#9a6a24',
  skin: '#f7e3cb',
  skinShade: '#e3bf9e',
  night: '#120b10',
  nightSoft: '#2a1219',
};

const FOIL: Palette = Object.fromEntries(
  Object.keys(COLOR).map((k) => [k, k.startsWith('gold') ? '#ffffff' : '#000000']),
) as unknown as Palette;

export function drawCardFace(ctx: Ctx, card: Card, foil = false): void {
  const p = foil ? FOIL : COLOR;
  if (isJoker(card)) drawJoker(ctx, p, card === JOKER_A);
  else drawSuitCard(ctx, p, suitOf(card), rankOf(card));
}

export function drawCardBack(ctx: Ctx, foil = false): void {
  const p = foil ? FOIL : COLOR;
  ctx.fillStyle = p.paper;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  roundRect(ctx, 18, 18, CARD_W - 36, CARD_H - 36, 22);
  ctx.fillStyle = foil ? '#000' : gradient(ctx, 0, 0, CARD_W, CARD_H, ['#8a0f22', '#a5142a', '#7a0c1d']);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = p.gold;
  // Overlapping scallops of rays, the classic deco fan field.
  const r = 58;
  for (let row = 0; row < 16; row++) {
    for (let col = -1; col < 6; col++) {
      const x = col * r * 2 + (row % 2 ? r : 0) + 21;
      const y = row * r * 0.86 + 28;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = foil ? '#000' : row % 2 ? '#95112a' : '#7a0c1e';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI + (k / 8) * Math.PI;
        line(ctx, x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72);
      }
    }
  }
  ctx.restore();
  frame(ctx, p.gold, 26, 5, 18);
  frame(ctx, p.gold, 38, 2, 12);

  // Medallion
  ctx.save();
  ctx.translate(CARD_W / 2, CARD_H / 2);
  diamond(ctx, 128, 178);
  ctx.fillStyle = p.night;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = p.gold;
  ctx.stroke();
  diamond(ctx, 112, 156);
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(turn);
    rays(ctx, 0, 0, 34, 88, 13, -Math.PI * 0.86, -Math.PI * 0.14, p.goldDeep, 2.5);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fillStyle = p.gold;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.fillStyle = foil ? '#000' : '#7d0d1d';
  ctx.fill();
  // Point symmetric so a card looks the same either way up.
  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(turn);
    ctx.scale(0.42, 0.42);
    ctx.translate(0, 22);
    horns(ctx, p.gold, 46);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = p.gold;
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- suit cards

function drawSuitCard(ctx: Ctx, p: Palette, suit: Suit, rank: number): void {
  paper(ctx, p);
  const color = isRedSuit(suit) ? p.red : p.ink;
  frame(ctx, p.gold, 16, 2.5, 22);

  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.translate(CARD_W / 2, CARD_H / 2);
    ctx.rotate(turn);
    ctx.translate(-CARD_W / 2, -CARD_H / 2);
    index(ctx, RANK_LABELS[rank]!, suit, color);
    ctx.restore();
  }

  if (rank === 12) ace(ctx, p, suit, color);
  else if (rank >= 9) court(ctx, p, suit, rank);
  else pips(ctx, suit, rank + 2, color);
}

function index(ctx: Ctx, label: string, suit: Suit, color: string): void {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '104px Limelight';
  const ten = label === '10';
  ctx.save();
  ctx.translate(63, 116);
  if (ten) ctx.scale(0.74, 1);
  ctx.fillText(label, 0, 0);
  // Limelight's hairlines vanish at phone sizes, so thicken them a touch.
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.strokeText(label, 0, 0);
  ctx.restore();
  drawSuit(ctx, suit, 63, 165, 68, color);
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

function pips(ctx: Ctx, suit: Suit, count: number, color: string): void {
  const size = count <= 3 ? 112 : count <= 6 ? 94 : 84;
  const top = count <= 3 ? 150 : 128;
  for (const [col, row] of PIP_ROWS[count]!) {
    const x = 250 + (col - 1) * 82;
    const y = top + row * (CARD_H - top * 2);
    drawSuit(ctx, suit, x, y, size, color, row > 0.5);
  }
}

function ace(ctx: Ctx, p: Palette, suit: Suit, color: string): void {
  ctx.save();
  ctx.translate(250, 350);
  rays(ctx, 0, 0, 122, 176, 48, 0, Math.PI * 2, p.gold, 4);
  rays(ctx, 0, 0, 122, 194, 24, 0, Math.PI * 2, p.goldDeep, 5);
  for (const [r, w] of [[116, 5], [106, 2]] as const) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = w;
    ctx.strokeStyle = p.gold;
    ctx.stroke();
  }
  ctx.restore();
  drawSuit(ctx, suit, 250, 350, 156, color);
}

// ---------------------------------------------------------------- court cards

function court(ctx: Ctx, p: Palette, suit: Suit, rank: number): void {
  const x = 122;
  const y = 66;
  const w = CARD_W - 2 * x;
  const h = CARD_H - 2 * y;
  const main = isRedSuit(suit) ? p.red : p.ink;
  const deep = isRedSuit(suit) ? p.redDeep : p.inkSoft;

  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = p.paperShade;
  ctx.fill();
  ctx.clip();
  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.translate(250, 350);
    ctx.rotate(turn);
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h / 2);
    ctx.clip();
    sunburst(ctx, p.gold, p.paper);
    figure(ctx, p, suit, rank, main, deep);
    ctx.restore();
  }
  // Belt between the two halves
  ctx.fillStyle = p.night;
  ctx.fillRect(x, 337, w, 26);
  ctx.fillStyle = p.gold;
  ctx.fillRect(x, 337, w, 4);
  ctx.fillRect(x, 359, w, 4);
  for (let i = 0; i < 9; i++) {
    ctx.save();
    ctx.translate(x + ((i + 0.5) / 9) * w, 350);
    diamond(ctx, 9, 7);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  roundRect(ctx, x, y, w, h, 10);
  ctx.lineWidth = 6;
  ctx.strokeStyle = p.gold;
  ctx.stroke();
  roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 6);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = p.night;
  ctx.stroke();
}

function sunburst(ctx: Ctx, a: string, b: string): void {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI + (i / n) * Math.PI;
    const a1 = -Math.PI + ((i + 1) / n) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, -70);
    ctx.lineTo(Math.cos(a0) * 480, -70 + Math.sin(a0) * 480);
    ctx.lineTo(Math.cos(a1) * 480, -70 + Math.sin(a1) * 480);
    ctx.fillStyle = i % 2 ? a : b;
    ctx.fill();
  }
}

/** Half a figure, drawn upwards from the belt at y = 0. Faces are about 84 wide. */
function figure(ctx: Ctx, p: Palette, suit: Suit, rank: number, main: string, deep: string): void {
  const king = rank === 11;
  const queen = rank === 10;
  const outline = p.night;
  ctx.lineJoin = 'round';

  // Hair behind the head
  ctx.fillStyle = queen ? p.night : king ? deep : p.goldDeep;
  if (queen) {
    ctx.beginPath();
    ctx.moveTo(-56, -178);
    ctx.bezierCurveTo(-76, -130, -72, -96, -52, -84);
    ctx.lineTo(52, -84);
    ctx.bezierCurveTo(72, -96, 76, -130, 56, -178);
    ctx.closePath();
    ctx.fill();
  } else {
    roundRect(ctx, -50, -184, 100, king ? 86 : 74, 20);
    ctx.fill();
  }

  // Robe: shoulders, lapels, chevrons
  ctx.beginPath();
  ctx.moveTo(-130, 4);
  ctx.lineTo(-130, -34);
  ctx.quadraticCurveTo(-122, -72, -62, -84);
  ctx.lineTo(62, -84);
  ctx.quadraticCurveTo(122, -72, 130, -34);
  ctx.lineTo(130, 4);
  ctx.closePath();
  ctx.fillStyle = main;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = i % 2 ? deep : p.gold;
    for (const s of [-1, 1]) line(ctx, s * (66 + i * 13), -96, s * (24 + i * 13), 8);
  }
  ctx.restore();
  // Front panel
  ctx.beginPath();
  ctx.moveTo(-46, -86);
  ctx.lineTo(0, 10);
  ctx.lineTo(46, -86);
  ctx.closePath();
  ctx.fillStyle = queen ? p.skin : p.paper;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = p.gold;
  ctx.stroke();
  if (queen) {
    ctx.fillStyle = p.gold;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(i * 9.5, -62 + 16 * (1 - (i * i) / 9), 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    drawSuit(ctx, suit, 0, -50, 34, main);
  }

  // Neck and head
  ctx.fillStyle = p.skinShade;
  ctx.fillRect(-15, -106, 30, 26);
  ctx.beginPath();
  ctx.moveTo(-39, -172);
  ctx.lineTo(-39, -134);
  ctx.quadraticCurveTo(-36, -104, 0, -92);
  ctx.quadraticCurveTo(36, -104, 39, -134);
  ctx.lineTo(39, -172);
  ctx.closePath();
  ctx.fillStyle = p.skin;
  ctx.fill();
  // One side in shade, poster style
  ctx.beginPath();
  ctx.moveTo(5, -172);
  ctx.lineTo(5, -128);
  ctx.lineTo(0, -92);
  ctx.quadraticCurveTo(36, -104, 39, -134);
  ctx.lineTo(39, -172);
  ctx.closePath();
  ctx.fillStyle = p.skinShade;
  ctx.fill();

  // Features
  ctx.fillStyle = outline;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 31, -148);
    ctx.quadraticCurveTo(s * 18, -157, s * 8, -145);
    ctx.quadraticCurveTo(s * 19, -140, s * 31, -148);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 34, -163);
    ctx.lineTo(s * 8, king ? -155 : -159);
    ctx.lineTo(s * 9, king ? -160 : -162);
    ctx.lineTo(s * 33, -168);
    ctx.fill();
  }
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(3, -146);
  ctx.lineTo(6, -126);
  ctx.lineTo(-3, -124);
  ctx.stroke();
  if (king) {
    // Forked beard and moustache
    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.moveTo(-39, -140);
    ctx.quadraticCurveTo(-26, -118, 0, -119);
    ctx.quadraticCurveTo(26, -118, 39, -140);
    ctx.lineTo(36, -98);
    ctx.lineTo(14, -56);
    ctx.lineTo(0, -82);
    ctx.lineTo(-14, -56);
    ctx.lineTo(-36, -98);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.gold;
    ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      line(ctx, s * 12, -108, s * 12, -68);
      line(ctx, s * 24, -112, s * 22, -84);
    }
  }
  ctx.fillStyle = p.red;
  ctx.beginPath();
  ctx.moveTo(-12, -111);
  ctx.quadraticCurveTo(-5, -117, 0, -113);
  ctx.quadraticCurveTo(5, -117, 12, -111);
  ctx.quadraticCurveTo(0, -101, -12, -111);
  ctx.fill();

  if (queen) {
    // Finger waves and earrings
    ctx.fillStyle = p.night;
    ctx.beginPath();
    ctx.moveTo(-46, -182);
    ctx.lineTo(46, -182);
    ctx.quadraticCurveTo(50, -150, 38, -140);
    ctx.quadraticCurveTo(40, -166, 6, -170);
    ctx.quadraticCurveTo(-34, -168, -38, -138);
    ctx.quadraticCurveTo(-52, -150, -46, -182);
    ctx.fill();
    ctx.fillStyle = p.gold;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 47, -112);
      diamond(ctx, 6, 17);
      ctx.fill();
      ctx.restore();
    }
  }

  // Horns rise from behind the headdress
  ctx.save();
  ctx.translate(0, -186);
  horns(ctx, main, 56);
  ctx.restore();

  if (king) crown(ctx, p, main);
  else if (queen) tiara(ctx, p, main);
  else cap(ctx, p, main, deep);
}

function crown(ctx: Ctx, p: Palette, main: string): void {
  ctx.fillStyle = p.gold;
  ctx.strokeStyle = p.night;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-48, -174);
  ctx.lineTo(-54, -226);
  ctx.lineTo(-28, -202);
  ctx.lineTo(0, -246);
  ctx.lineTo(28, -202);
  ctx.lineTo(54, -226);
  ctx.lineTo(48, -174);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.night;
  ctx.fillRect(-48, -188, 96, 5);
  ctx.fillStyle = main;
  ctx.save();
  ctx.translate(0, -208);
  diamond(ctx, 9, 15);
  ctx.fill();
  ctx.restore();
}

function tiara(ctx: Ctx, p: Palette, main: string): void {
  ctx.fillStyle = p.gold;
  ctx.strokeStyle = p.night;
  ctx.lineWidth = 2.5;
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.27;
    const len = 62 - Math.abs(i) * 7;
    ctx.save();
    ctx.translate(0, -178);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-7, -len + 8);
    ctx.quadraticCurveTo(0, -len - 8, 7, -len + 8);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = p.night;
  roundRect(ctx, -48, -188, 96, 15, 5);
  ctx.fill();
  ctx.fillStyle = p.gold;
  ctx.fillRect(-46, -183, 92, 4);
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.arc(0, -192, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function cap(ctx: Ctx, p: Palette, main: string, deep: string): void {
  // Feather
  ctx.fillStyle = p.gold;
  ctx.strokeStyle = p.night;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(30, -186);
  ctx.bezierCurveTo(92, -196, 112, -232, 100, -262);
  ctx.bezierCurveTo(76, -254, 42, -228, 22, -194);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  line(ctx, 28, -190, 94, -252);
  // Cap
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-54, -174);
  ctx.quadraticCurveTo(-64, -222, -8, -218);
  ctx.quadraticCurveTo(48, -218, 54, -174);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = deep;
  for (let i = -2; i <= 2; i++) line(ctx, i * 15 - 4, -214 + Math.abs(i) * 5, i * 21, -186);
  ctx.fillStyle = p.gold;
  roundRect(ctx, -56, -186, 112, 15, 6);
  ctx.fill();
  ctx.strokeStyle = p.night;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

// ---------------------------------------------------------------- jokers

function drawJoker(ctx: Ctx, p: Palette, red: boolean): void {
  const foil = p === FOIL;
  ctx.fillStyle = foil ? '#000' : gradient(ctx, 0, 0, 0, CARD_H, red ? ['#7a0c1e', '#2a070f', '#7a0c1e'] : ['#3a3142', '#100c13', '#3a3142']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  frame(ctx, p.gold, 16, 5, 22);
  frame(ctx, p.gold, 27, 1.8, 14);

  ctx.save();
  ctx.translate(250, 350);
  rays(ctx, 0, 20, 150, 330, 60, 0, Math.PI * 2, p.goldDeep, 2);
  ctx.restore();

  const accent = red ? p.red : p.paper;
  for (const turn of [0, Math.PI]) {
    ctx.save();
    ctx.translate(250, 350);
    ctx.rotate(turn);
    ctx.translate(-250, -350);
    ctx.fillStyle = foil ? '#000' : red ? '#5c0a18' : '#292231';
    roundRect(ctx, 33, 33, 72, 300, 8);
    ctx.fill();
    ctx.fillStyle = p.gold;
    ctx.font = '58px Limelight';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [...'JOKER'].forEach((ch, i) => ctx.fillText(ch, 70, 68 + i * 54));
    ctx.restore();
  }

  // The devil himself
  ctx.save();
  ctx.translate(262, 372);
  ctx.scale(1.12, 1.12);
  // Collar
  for (let i = -3; i <= 3; i++) {
    ctx.save();
    ctx.translate(0, 74);
    ctx.rotate(-i * 0.36);
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(0, 104);
    ctx.lineTo(24, 0);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? p.gold : accent;
    ctx.fill();
    ctx.strokeStyle = p.night;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 108, 9, 0, Math.PI * 2);
    ctx.fillStyle = p.gold;
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0, -78);
  horns(ctx, p.gold, 74);
  ctx.restore();
  // Mask
  const mask = new Path2D('M-84 -84 Q0 -58 84 -84 Q94 -8 58 48 Q30 92 0 122 Q-30 92 -58 48 Q-94 -8 -84 -84Z');
  ctx.fillStyle = red ? p.red : p.paper;
  ctx.fill(mask);
  ctx.save();
  ctx.clip(mask);
  ctx.fillStyle = red ? p.redDeep : p.gold;
  ctx.fillRect(0, -110, 110, 250);
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = p.gold;
  ctx.stroke(mask);
  // Widow's peak
  ctx.fillStyle = p.night;
  ctx.beginPath();
  ctx.moveTo(-84, -84);
  ctx.quadraticCurveTo(0, -58, 84, -84);
  ctx.quadraticCurveTo(60, -40, 34, -46);
  ctx.quadraticCurveTo(14, -48, 0, -16);
  ctx.quadraticCurveTo(-14, -48, -34, -46);
  ctx.quadraticCurveTo(-60, -40, -84, -84);
  ctx.fill();
  // Eyes
  for (const s of [-1, 1]) {
    ctx.fillStyle = p.night;
    ctx.beginPath();
    ctx.moveTo(s * 66, -26);
    ctx.quadraticCurveTo(s * 32, -20, s * 12, 4);
    ctx.quadraticCurveTo(s * 44, 16, s * 66, -26);
    ctx.fill();
    ctx.fillStyle = p.gold;
    ctx.beginPath();
    ctx.arc(s * 37, -5, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Nose, grin, goatee
  ctx.strokeStyle = p.night;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, 26);
  ctx.lineTo(0, 33);
  ctx.lineTo(9, 26);
  ctx.stroke();
  ctx.fillStyle = p.night;
  ctx.beginPath();
  ctx.moveTo(-56, 34);
  ctx.quadraticCurveTo(0, 62, 56, 34);
  ctx.quadraticCurveTo(34, 86, 0, 86);
  ctx.quadraticCurveTo(-34, 86, -56, 34);
  ctx.fill();
  ctx.fillStyle = p.paper;
  ctx.beginPath();
  ctx.moveTo(-46, 44);
  ctx.quadraticCurveTo(0, 66, 46, 44);
  ctx.quadraticCurveTo(30, 72, 0, 73);
  ctx.quadraticCurveTo(-30, 72, -46, 44);
  ctx.fill();
  ctx.lineWidth = 2.4;
  for (let i = -3; i <= 3; i++) line(ctx, i * 10.5, 48, i * 9.5, 74);
  ctx.fillStyle = p.night;
  ctx.beginPath();
  ctx.moveTo(-15, 92);
  ctx.lineTo(0, 144);
  ctx.lineTo(15, 92);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- pieces

/** A pair of horns growing up from the origin, `spread` apart at the root. */
function horns(ctx: Ctx, color: string, spread: number): void {
  ctx.fillStyle = color;
  const k = spread / 60;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s * k, k);
    ctx.beginPath();
    ctx.moveTo(24, 10);
    ctx.bezierCurveTo(48, 0, 66, -16, 58, -66);
    ctx.bezierCurveTo(92, -26, 88, 16, 54, 28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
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

export function drawSuit(ctx: Ctx, suit: Suit, x: number, y: number, size: number, color: string, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.rotate(Math.PI);
  ctx.scale(size / 104, size / 104);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(SUIT_PATHS[suit]));
  ctx.restore();
}

function paper(ctx: Ctx, p: Palette): void {
  ctx.fillStyle = p.paper;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  if (p === FOIL) return;
  const g = ctx.createRadialGradient(250, 350, 120, 250, 350, 460);
  g.addColorStop(0, 'rgba(255,252,242,0.75)');
  g.addColorStop(1, 'rgba(206,178,134,0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function frame(ctx: Ctx, color: string, inset: number, width: number, radius: number): void {
  roundRect(ctx, inset, inset, CARD_W - inset * 2, CARD_H - inset * 2, radius);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function rays(ctx: Ctx, x: number, y: number, r0: number, r1: number, n: number, from: number, to: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  const full = Math.abs(to - from) >= Math.PI * 2 - 1e-6;
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * (full ? i / n : i / (n - 1));
    line(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
}

function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function diamond(ctx: Ctx, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.lineTo(rx, 0);
  ctx.lineTo(0, ry);
  ctx.lineTo(-rx, 0);
  ctx.closePath();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function gradient(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: string[]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
