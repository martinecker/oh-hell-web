import '@fontsource/smythe/latin-400.css';
import { isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, drawSuit, face, frame, gear, gradient, indices, jokerText, line, pips, radial, roundRect, scatter, shape, star, suitCard, suitPath,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** Brass plate, oxblood enamel, gauges and furnace light on oil-stained parchment. */
const PARCHMENT = '#e3cda0';
const INK = '#20140e';
const RED = '#a32012';
const RED_DEEP = '#66110a';
const IRON = '#2c2a2d';
const STEEL = '#6f6a66';
const BRASS = '#d0a04a';
const BRASS_DARK = '#8b6124';
const COPPER = '#c0703a';
const LEATHER = '#4b2a18';
const LEATHER_DARK = '#2a170e';
const LAMP = '#ffb743';
const EMBER = '#ff6a1f';
const SKIN = '#ecc9a2';
const SHADE = '#cf9f76';

export const steampunk: Deck = {
  label: 'Brass & Steam',
  font: '400 {}px Smythe',
  edge: '#d3b982',
  metal: [BRASS, BRASS_DARK, COPPER],
  glow: [LAMP, EMBER],
  face(ctx, card) {
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? RED : IRON;
    parchment(ctx);
    plate(ctx);
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else pips(ctx, c.rank + 2, (size) => pip(ctx, c, size, color));
    indices(ctx, steampunk, c, color, { size: 118, weight: 3 });
  },
  back(ctx) {
    leather(ctx);
    ctx.save();
    roundRect(ctx, 34, 34, 432, 632, 14);
    ctx.clip();
    // A clockwork that fills the case, point symmetric about the middle.
    for (const turn of [0, Math.PI]) {
      at(ctx, 250, 350, turn, 1, () => {
        cog(ctx, -116, -196, 128, 22, STEEL, IRON, 0.05);
        cog(ctx, 118, -238, 92, 16, COPPER, LEATHER_DARK, 0.1);
        cog(ctx, 176, -88, 82, 14, BRASS_DARK, LEATHER_DARK, 0.2);
        cog(ctx, 32, -154, 46, 10, BRASS, LEATHER_DARK, 0);
        cog(ctx, -206, -46, 62, 12, COPPER, LEATHER_DARK, 0.2);
      });
    }
    ctx.restore();
    ctx.save();
    ctx.translate(250, 350);
    shape(ctx, gear(136, 28, 14), BRASS, INK, 3);
    circle(ctx, 0, 0, 108, INK);
    circle(ctx, 0, 0, 100, radial(ctx, 0, 0, 8, 100, ['#3b2216', '#1a0e09']), COPPER, 5);
    for (let i = 0; i < 24; i++) at(ctx, 0, 0, (i * Math.PI) / 12, 1, () => {
      ctx.fillStyle = BRASS;
      ctx.fillRect(-1.6, -92, 3.2, i % 6 ? 9 : 18);
    });
    shape(ctx, star(4, 84, 17), BRASS, INK, 2);
    shape(ctx, star(4, 56, 14, 0.785 - Math.PI / 2), COPPER, INK, 2);
    for (let i = 0; i < 4; i++) at(ctx, 0, 0, (i * Math.PI) / 2, 1, () => shape(ctx, 'M0 0 L0 -84 L-12 -12Z', BRASS_DARK));
    circle(ctx, 0, 0, 20, BRASS, INK, 2.5);
    circle(ctx, 0, 0, 12, radial(ctx, 0, 0, 1, 12, [LAMP, EMBER]));
    ctx.restore();
    casing(ctx);
  },
};

function parchment(ctx: Ctx): void {
  ctx.fillStyle = PARCHMENT;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = radial(ctx, 250, 350, 130, 450, ['rgba(255,244,214,0.55)', 'rgba(110,62,20,0.34)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // Oil and age
  const r = scatter(77);
  for (let i = 0; i < 26; i++) circle(ctx, r() * CARD_W, r() * CARD_H, 2 + r() * 20, 'rgba(98,54,18,0.045)');
  circle(ctx, 386, 560, 62, undefined, 'rgba(98,54,18,0.12)', 5);
}

function leather(ctx: Ctx): void {
  ctx.fillStyle = gradient(ctx, 0, 0, CARD_W, CARD_H, [LEATHER, LEATHER_DARK, LEATHER]);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const r = scatter(5);
  for (let i = 0; i < 240; i++) circle(ctx, r() * CARD_W, r() * CARD_H, 1 + r() * 5, 'rgba(0,0,0,0.12)');
}

function rivet(ctx: Ctx, x: number, y: number, r = 6): void {
  circle(ctx, x, y, r, BRASS, INK, 1.8);
  circle(ctx, x - r * 0.25, y - r * 0.3, r * 0.36, 'rgba(255,240,200,0.75)');
  line(ctx, x - r * 0.5, y + r * 0.4, x + r * 0.5, y - r * 0.1);
}

function plate(ctx: Ctx): void {
  frame(ctx, INK, 15, 9, 22);
  frame(ctx, BRASS, 15, 6, 22);
  for (const [x, y] of [[250, 15], [250, 685], [15, 350], [485, 350]] as const) rivet(ctx, x, y, 7);
}

function casing(ctx: Ctx): void {
  frame(ctx, INK, 23, 27, 20);
  frame(ctx, BRASS, 23, 21, 20);
  frame(ctx, BRASS_DARK, 32, 3, 12);
  for (let i = 0; i < 5; i++) for (const x of [23, 477]) rivet(ctx, x, 90 + i * 130);
  for (let i = 0; i < 3; i++) for (const y of [23, 677]) rivet(ctx, 115 + i * 135, y);
}

function cog(ctx: Ctx, x: number, y: number, r: number, teeth: number, color: string, hole: string, turn: number): void {
  at(ctx, x, y, turn, 1, () => {
    ctx.save();
    ctx.translate(4, 6);
    shape(ctx, gear(r, teeth, r * 0.13), 'rgba(0,0,0,0.4)');
    ctx.restore();
    shape(ctx, gear(r, teeth, r * 0.13), color, INK, 2.5);
    circle(ctx, 0, 0, r * 0.74, undefined, INK, 2);
    for (let i = 0; i < 5; i++) at(ctx, 0, 0, (i * Math.PI * 2) / 5, 1, () => {
      const [a, b] = [r * 0.3, r * 0.66];
      shape(ctx, `M${-a * 0.5} ${-a} L${-b * 0.42} ${-b * 0.9} A${b} ${b} 0 0 1 ${b * 0.42} ${-b * 0.9} L${a * 0.5} ${-a}Z`, hole, INK, 1.6);
    });
    circle(ctx, 0, 0, r * 0.2, color, INK, 2);
    circle(ctx, 0, 0, r * 0.08, INK);
    circle(ctx, -r * 0.1, -r * 0.14, r * 0.86, undefined, 'rgba(255,240,205,0.16)', r * 0.05);
  });
}

/** An enamelled badge: a brass rim, the colour, a shine and a screw. */
function pip(ctx: Ctx, c: SuitCard, size: number, color: string): void {
  ctx.save();
  ctx.scale(size / 100, size / 100);
  shape(ctx, suitPath(c.suit), color, INK, 9);
  shape(ctx, suitPath(c.suit), color, BRASS, 5);
  at(ctx, 0, c.red ? -2 : 4, 0, 0.62, () => shape(ctx, suitPath(c.suit), undefined, c.red ? 'rgba(255,190,150,0.35)' : 'rgba(230,225,220,0.28)', 3.4));
  circle(ctx, 0, 6, 6.5, BRASS, INK, 1.6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  line(ctx, -4, 9, 4, 3);
  ctx.restore();
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  cog(ctx, 146, 218, 58, 13, COPPER, PARCHMENT, 0.1);
  cog(ctx, 354, 482, 58, 13, COPPER, PARCHMENT, 0.1);
  cog(ctx, 366, 226, 42, 10, STEEL, PARCHMENT, 0.2);
  cog(ctx, 134, 474, 42, 10, STEEL, PARCHMENT, 0.2);
  ctx.save();
  ctx.translate(250, 350);
  shape(ctx, gear(158, 32, 15), BRASS, INK, 3.5);
  circle(ctx, 0, 0, 130, INK);
  circle(ctx, 0, 0, 125, radial(ctx, 0, 0, 20, 125, ['#fbeecb', '#dcc18a']), COPPER, 6);
  for (let i = 0; i < 48; i++) at(ctx, 0, 0, (i * Math.PI) / 24, 1, () => {
    ctx.fillStyle = INK;
    ctx.fillRect(-1.2, -119, 2.4, i % 4 ? 7 : 14);
  });
  for (let i = 0; i < 8; i++) at(ctx, 0, 0, ((i + 0.5) * Math.PI) / 4, 1, () => rivet(ctx, 0, -137, 5));
  ctx.restore();
  ctx.save();
  ctx.translate(250, 350);
  pip(ctx, c, 158, color);
  ctx.restore();
}

function pipe(ctx: Ctx, d: string, w: number, color: string): void {
  shape(ctx, d, undefined, INK, w + 5);
  shape(ctx, d, undefined, color, w);
  ctx.save();
  ctx.translate(-w * 0.2, -w * 0.2);
  shape(ctx, d, undefined, 'rgba(255,238,200,0.35)', w * 0.18);
  ctx.restore();
}

function lamp(ctx: Ctx, x: number, y: number, r: number): void {
  circle(ctx, x, y, r * 2.4, radial(ctx, x, y, r * 0.6, r * 2.4, ['rgba(255,170,60,0.55)', 'rgba(255,120,30,0)']));
  circle(ctx, x, y, r, radial(ctx, x, y, r * 0.1, r, [LAMP, EMBER]), INK, 2);
  circle(ctx, x, y, r + 3, undefined, BRASS, 4);
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  const king = c.rank === 11;
  const queen = c.rank === 10;
  const cloth = c.red ? RED : IRON;
  const deep = c.red ? RED_DEEP : '#161518';
  const hair = king ? '#8d8078' : queen ? (c.red ? '#8c3414' : '#2b1a12') : '#6b431f';

  court(ctx, 8, () => {
    // The engine room
    ctx.fillStyle = radial(ctx, 0, -150, 20, 260, ['#8a5a2e', '#3c2313', '#1b100a']);
    ctx.fillRect(-150, -300, 300, 304);
    cog(ctx, -96, -236, 70, 15, BRASS_DARK, '#2a170d', 0.1);
    cog(ctx, 104, -170, 60, 13, COPPER, '#2a170d', 0);
    cog(ctx, 60, -262, 44, 11, STEEL, '#2a170d', 0.2);
    pipe(ctx, 'M-128 0 L-128 -120 C-128 -142 -118 -148 -100 -148 L-60 -148', 13, COPPER);
    pipe(ctx, 'M128 0 L128 -96', 13, BRASS_DARK);
    lamp(ctx, 112, -254, 12);

    if (queen) both(ctx, () => shape(ctx, 'M10 -214 C66 -216 72 -160 60 -132 C70 -108 58 -86 44 -84 L30 -120Z', hair, INK));
    else shape(ctx, 'M-46 -190 L46 -190 C54 -160 50 -130 44 -118 L-44 -118 C-50 -130 -54 -160 -46 -190Z', hair, INK);

    // Coat
    shape(ctx, 'M-144 4 L-140 -40 C-126 -70 -92 -84 -46 -92 L46 -92 C92 -84 126 -70 140 -40 L144 4Z', cloth, INK, 3);
    both(ctx, () => {
      shape(ctx, 'M54 4 L86 -80 M104 4 L112 -66', undefined, deep, 4);
      // Pauldron with rivets
      shape(ctx, 'M78 -46 C80 -76 104 -86 124 -72 C142 -58 146 -38 144 -22 C122 -36 100 -42 78 -46Z', BRASS, INK, 2.6);
      shape(ctx, 'M88 -54 C104 -52 124 -46 138 -36', undefined, INK, 1.8);
      for (const [x, y] of [[96, -62], [114, -58], [130, -48]] as const) circle(ctx, x, y, 3, BRASS_DARK, INK, 1.2);
    });
    if (queen) {
      shape(ctx, 'M-44 -92 L-52 -30 C-24 -14 24 -14 52 -30 L44 -92Z', SKIN, INK);
      shape(ctx, 'M-66 4 L-56 -36 C-30 -22 -14 -30 0 -44 C14 -30 30 -22 56 -36 L66 4Z', LEATHER, INK);
      ctx.strokeStyle = BRASS;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        line(ctx, -13, -26 + i * 10, 13, -20 + i * 10);
        line(ctx, 13, -26 + i * 10, -13, -20 + i * 10);
      }
    } else {
      shape(ctx, 'M-42 -92 L-30 4 L30 4 L42 -92Z', king ? '#efe0bd' : LEATHER, INK);
      both(ctx, () => shape(ctx, 'M24 -94 L54 -90 L62 -44 L36 -48 L16 4 L2 4Z', deep, INK));
      if (king) shape(ctx, 'M-28 -84 C-18 -70 -8 -68 0 -72 C8 -68 18 -70 28 -84 L24 -52 L0 -66 L-24 -52Z', RED_DEEP, INK);
      for (const y of [-36, -16]) circle(ctx, 0, y, 4.5, BRASS, INK, 1.6);
    }
    face(ctx, { skin: SKIN, shade: SHADE, line: INK, lip: queen ? RED : '#a4553c', outline: 2.6, iris: '#5b7a3a', stern: king ? 4 : 1, lashes: queen, brow: king ? '#6d6059' : INK });

    if (queen) {
      // Choker with a cog, and hair pinned up
      shape(ctx, 'M-18 -88 L18 -88 L17 -76 L-17 -76Z', INK);
      shape(ctx, 'M-41 -138 C-42 -166 -20 -172 2 -188 C20 -174 42 -168 41 -138 C52 -160 50 -196 0 -200 C-50 -196 -52 -160 -41 -138Z', hair, INK);
      at(ctx, 0, -70, 0, 1, () => shape(ctx, gear(15, 9, 3.5, 5), BRASS, INK, 1.8));
      shape(ctx, 'M-46 -196 C-44 -250 44 -250 46 -196 C20 -206 -20 -206 -46 -196Z', hair, INK);
      shape(ctx, 'M-30 -204 C-26 -232 -10 -238 4 -238 M-8 -206 C-4 -226 10 -230 22 -228', undefined, 'rgba(255,220,170,0.4)', 3);
      goggles(ctx, -198, 0.86);
      both(ctx, () => {
        line(ctx, 41, -132, 41, -122);
        circle(ctx, 41, -115, 6, LAMP, INK, 1.6);
      });
      shape(ctx, 'M30 -236 L58 -276 M20 -240 L34 -284', undefined, BRASS, 5);
      at(ctx, 58, -272, 0, 1, () => shape(ctx, gear(13, 8, 3.5, 4), BRASS, INK, 1.6));
      circle(ctx, 34, -280, 6, RED, INK, 1.6);
    } else if (king) {
      whiskers(ctx, hair);
      topHat(ctx, cloth, deep);
      // Monocle
      circle(ctx, 20.5, -147, 16, 'rgba(255,225,160,0.25)', BRASS, 4.5);
      shape(ctx, 'M36 -142 C48 -120 44 -96 56 -84', undefined, BRASS, 2.4);
    } else {
      aviator(ctx, cloth);
    }
    circle(ctx, -104, -236, 34, PARCHMENT, INK, 3);
    circle(ctx, -104, -236, 34, undefined, BRASS, 5);
    drawSuit(ctx, c.suit, -104, -236, 42, color);
  });

  // A brass girder where the halves meet
  ctx.fillStyle = INK;
  ctx.fillRect(COURT.x, 333, COURT.w, 34);
  ctx.fillStyle = BRASS;
  ctx.fillRect(COURT.x, 336, COURT.w, 28);
  ctx.fillStyle = 'rgba(255,240,205,0.3)';
  ctx.fillRect(COURT.x, 338, COURT.w, 5);
  for (let i = 0; i < 9; i++) if (i !== 4) rivet(ctx, 126 + i * 31, 350, 6);
  circle(ctx, 250, 350, 27, BRASS, INK, 3);
  circle(ctx, 250, 350, 19, radial(ctx, 250, 350, 2, 19, [LAMP, EMBER]), INK, 2);
  for (let i = 0; i < 3; i++) at(ctx, 250, 350, (i * Math.PI) / 3, 1, () => line(ctx, -19, 0, 19, 0));
  roundRect(ctx, COURT.x, COURT.y, COURT.w, COURT.h, 8);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 7;
  ctx.stroke();
  for (const x of [COURT.x, COURT.x + COURT.w]) for (const y of [COURT.y, COURT.y + COURT.h]) rivet(ctx, x, y, 8);
}

function goggles(ctx: Ctx, y: number, scale: number): void {
  at(ctx, 0, y, 0, scale, () => {
    shape(ctx, 'M-56 -8 C-20 -16 20 -16 56 -8 L54 10 C20 2 -20 2 -54 10Z', LEATHER, INK);
    both(ctx, () => {
      circle(ctx, 25, 0, 23, BRASS, INK, 2.6);
      circle(ctx, 25, 0, 16, radial(ctx, 20, -5, 1, 17, [LAMP, EMBER]), INK, 2.2);
      shape(ctx, 'M15 -4 C17 -10 22 -12 27 -12', undefined, 'rgba(255,255,235,0.9)', 3);
      for (let i = 0; i < 4; i++) at(ctx, 25, 0, i * 1.57 + 0.78, 1, () => circle(ctx, 19.5, 0, 1.8, INK));
    });
    ctx.fillStyle = COPPER;
    ctx.fillRect(-5, -4, 10, 8);
  });
}

function whiskers(ctx: Ctx, hair: string): void {
  both(ctx, () => {
    shape(ctx, 'M39 -156 C52 -130 50 -100 34 -84 C26 -80 22 -88 28 -98 C34 -110 36 -124 34 -138Z', hair, INK);
    shape(ctx, 'M0 -120 C12 -128 30 -120 40 -110 C50 -102 60 -108 58 -118 C68 -106 56 -92 42 -96 C24 -98 8 -106 0 -114Z', hair, INK);
    shape(ctx, 'M10 -116 C22 -114 32 -106 42 -102', undefined, INK, 1.4);
  });
  shape(ctx, 'M-9 -98 L0 -74 L9 -98Z', hair, INK, 2);
}

function topHat(ctx: Ctx, cloth: string, deep: string): void {
  shape(ctx, 'M-42 -190 L-50 -270 C-20 -280 20 -280 50 -270 L42 -190Z', cloth, INK, 3);
  shape(ctx, 'M20 -192 L26 -274 L50 -270 L42 -190Z', deep);
  shape(ctx, 'M-43 -204 L-45 -222 L45 -222 L43 -204Z', LEATHER, INK);
  shape(ctx, 'M-74 -186 C-40 -204 40 -204 74 -186 C84 -196 82 -204 74 -204 C40 -180 -40 -180 -74 -204 C-82 -204 -84 -196 -74 -186Z', cloth, INK, 3);
  // The crown is bolted on
  shape(ctx, 'M-46 -222 L-52 -248 L-30 -234 L-16 -254 L0 -236 L16 -254 L30 -234 L52 -248 L46 -222Z', BRASS, INK);
  at(ctx, 0, -214, 0.2, 1, () => {
    shape(ctx, gear(19, 11, 4), COPPER, INK, 2);
    circle(ctx, 0, 0, 8, LAMP, INK, 1.8);
  });
}

function aviator(ctx: Ctx, scarf: string): void {
  shape(ctx, 'M-47 -122 C-60 -176 -54 -226 0 -232 C54 -226 60 -176 47 -122 L38 -112 C42 -140 40 -160 38 -172 C20 -182 -20 -182 -38 -172 C-40 -160 -42 -140 -38 -112Z', LEATHER, INK, 3);
  shape(ctx, 'M0 -232 L0 -180 M-30 -222 C-38 -206 -40 -190 -40 -176 M30 -222 C38 -206 40 -190 40 -176', undefined, 'rgba(230,180,120,0.5)', 2.2);
  both(ctx, () => {
    circle(ctx, 47, -138, 13, BRASS, INK, 2.4);
    circle(ctx, 47, -138, 6, LEATHER_DARK, INK, 1.4);
  });
  goggles(ctx, -194, 1);
  // Scarf in the wind
  shape(ctx, 'M-40 -96 C-14 -78 14 -78 40 -96 L46 -72 C16 -54 -16 -54 -46 -72Z', scarf === RED ? '#e0c48a' : RED, INK);
  shape(ctx, 'M34 -84 C70 -84 92 -112 134 -104 C124 -92 128 -84 136 -78 C100 -84 76 -56 40 -66Z', scarf === RED ? '#e0c48a' : RED, INK);
  shape(ctx, 'M52 -78 C76 -82 96 -100 122 -96', undefined, INK, 1.6);
}

function joker(ctx: Ctx, red: boolean): void {
  leather(ctx);
  frame(ctx, INK, 15, 11, 22);
  frame(ctx, red ? COPPER : BRASS, 15, 8, 22);
  const metal = red ? COPPER : BRASS;
  const enamel = red ? RED : IRON;
  ctx.fillStyle = radial(ctx, 250, 350, 30, 330, ['rgba(255,140,50,0.45)', 'rgba(20,8,4,0.35)']);
  ctx.fillRect(20, 20, 460, 660);
  cog(ctx, 392, 118, 82, 16, BRASS_DARK, LEATHER_DARK, 0);
  cog(ctx, 110, 584, 82, 16, BRASS_DARK, LEATHER_DARK, 0);
  cog(ctx, 408, 560, 64, 13, STEEL, LEATHER_DARK, 0.1);
  cog(ctx, 304, 634, 52, 12, COPPER, LEATHER_DARK, 0.1);
  jokerText(ctx, steampunk, metal, 66, 56);

  // The automaton
  ctx.save();
  ctx.translate(256, 372);
  ctx.lineJoin = 'round';
  for (let i = -3; i <= 3; i++) at(ctx, 0, 84, -i * 0.38, 1, () => {
    shape(ctx, 'M-30 0 L0 118 L30 0Z', i % 2 ? metal : enamel, INK, 3.5);
    circle(ctx, 0, 122, 11, BRASS, INK, 2.5);
  });
  // Cap of enamelled plates with bells
  both(ctx, (s) => {
    shape(ctx, 'M0 -80 L0 -168 C62 -214 148 -170 158 -84 C140 -108 118 -112 104 -98 C96 -90 90 -84 88 -70Z', s > 0 ? enamel : metal, INK, 4);
    shape(ctx, 'M20 -150 C70 -176 118 -150 136 -118', undefined, 'rgba(255,240,205,0.3)', 5);
    for (const [x, y] of [[26, -108], [62, -112], [100, -130]] as const) rivet(ctx, x, y, 5);
    circle(ctx, 158, -70, 17, BRASS, INK, 3);
    line(ctx, 148, -66, 168, -66);
  });
  shape(ctx, 'M-26 -158 C-22 -208 -8 -226 0 -244 C8 -226 22 -208 26 -158Z', red ? BRASS : COPPER, INK, 4);
  circle(ctx, 0, -246, 15, LAMP, INK, 3);
  // Face plate
  shape(ctx, 'M-88 -76 C-40 -92 40 -92 88 -76 C98 -10 80 50 46 92 L-46 92 C-80 50 -98 -10 -88 -76Z', metal, INK, 4.5);
  shape(ctx, 'M10 -87 C44 -88 74 -82 88 -76 C98 -10 80 50 46 92 L10 92Z', 'rgba(40,14,4,0.3)');
  shape(ctx, 'M0 -88 L0 -30 M-88 -50 C-60 -58 -50 -58 -40 -56 M88 -50 C60 -58 50 -58 40 -56', undefined, INK, 2.4);
  both(ctx, (s) => {
    if (s > 0) {
      // One eye is a gauge
      circle(ctx, 40, -16, 31, BRASS, INK, 3.5);
      circle(ctx, 40, -16, 23, '#f6e6bf', INK, 2);
      for (let i = 0; i < 9; i++) at(ctx, 40, -16, -2.1 + i * 0.52, 1, () => line(ctx, 0, -21, 0, -15));
      at(ctx, 40, -16, 0.9, 1, () => shape(ctx, 'M-3 5 L0 -19 L3 5Z', RED));
      circle(ctx, 40, -16, 4, INK);
    } else {
      circle(ctx, 40, -16, 27, INK);
      circle(ctx, 40, -16, 20, radial(ctx, 40, -16, 2, 20, [LAMP, EMBER]));
      circle(ctx, 40, -16, 27, undefined, BRASS, 6);
      shape(ctx, 'M10 -46 L70 -34', undefined, INK, 9);
    }
    circle(ctx, 66, 26, 5, BRASS, INK, 1.6);
  });
  shape(ctx, 'M-9 6 L0 -14 L9 6 L0 14Z', COPPER, INK, 2.6);
  // A furnace for a grin
  shape(ctx, 'M-60 28 C-26 48 26 48 60 28 C54 66 30 82 0 82 C-30 82 -54 66 -60 28Z', gradient(ctx, 0, 30, 0, 82, [LAMP, EMBER]), INK, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  for (let i = -3; i <= 3; i++) line(ctx, i * 15, 36, i * 13, 82);
  ctx.restore();
}
