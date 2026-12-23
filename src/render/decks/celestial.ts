import '@fontsource/cinzel/latin-700.css';
import { isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, drawSuit, ends, frame, gradient, indices, jokerText, line, pips, radial, rays, scatter, shape, star, suitCard, suitPath,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** An astronomer's tarot: the sun is king, the moon is queen, and the jack is a falling star. */
const MOONSTONE = '#eeebe2';
const NIGHT = '#131a42';
const NIGHT_DEEP = '#0a0d26';
const NIGHT_SOFT = '#2b3a78';
const WINE = '#a51d45';
const WINE_DEEP = '#5d1030';
const GOLD = '#d3a64e';
const GOLD_DARK = '#94682a';
const SILVER = '#c3cbdc';
const STARLIGHT = '#fff3c9';

export const celestial: Deck = {
  label: 'Celestial',
  font: '700 {}px Cinzel',
  edge: '#d9d5c8',
  metal: [GOLD, GOLD_DARK, SILVER],
  glow: [STARLIGHT],
  face(ctx, card) {
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? WINE : NIGHT;
    ctx.fillStyle = MOONSTONE;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ctx.fillStyle = radial(ctx, 250, 350, 120, 460, ['rgba(255,255,255,0.7)', 'rgba(120,130,190,0.24)']);
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    frame(ctx, GOLD, 15, 3, 22);
    frame(ctx, GOLD, 22, 1.2, 16);
    // Under the picture, because the tail of the Q runs on below it.
    indices(ctx, celestial, c, color, { size: 96, weight: 2 });
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else {
      orbits(ctx, c.rank);
      pips(ctx, c.rank + 2, (size) => {
        drawSuit(ctx, c.suit, 0, 0, size, color);
        at(ctx, 0, c.red ? -2 : 8, 0, size / 100, () => shape(ctx, star(4, 15, 4), GOLD));
      });
    }
  },
  back(ctx) {
    night(ctx, 3, 170);
    frame(ctx, GOLD, 18, 6, 22);
    frame(ctx, GOLD, 29, 2, 14);
    ctx.save();
    ctx.translate(250, 350);
    // The zodiac wheel
    for (const [r, w] of [[196, 5], [186, 1.6], [150, 1.6], [143, 4]] as const) circle(ctx, 0, 0, r, undefined, GOLD, w);
    for (let i = 0; i < 12; i++) at(ctx, 0, 0, (i * Math.PI) / 6, 1, () => {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      line(ctx, 0, -186, 0, -150);
      at(ctx, 0, 0, Math.PI / 12, 1, () => phase(ctx, 0, -168, 12, i / 12));
    });
    for (let i = 0; i < 72; i++) at(ctx, 0, 0, (i * Math.PI) / 36, 1, () => line(ctx, 0, -196, 0, -191));
    sunRays(ctx, 134, 70, 16);
    circle(ctx, 0, 0, 70, NIGHT_DEEP, GOLD, 4);
    // Sun and moon in one disc, the same from either side
    for (const turn of [0, Math.PI]) at(ctx, 0, 0, turn, 1, () => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 60, Math.PI / 2, -Math.PI / 2);
      ctx.clip();
      circle(ctx, -14, 0, 44, GOLD);
      circle(ctx, 8, 0, 38, NIGHT_DEEP);
      ctx.restore();
    });
    shape(ctx, star(8, 26, 8), STARLIGHT);
    ctx.restore();
    ends(ctx, () => {
      at(ctx, 250, 92, 0, 1, () => {
        for (let i = -2; i <= 2; i++) phase(ctx, i * 46, Math.abs(i) * 7, 17 - Math.abs(i) * 2, 0.5 + i * 0.2);
      });
      for (const x of [68, 432]) at(ctx, x, 68, 0, 1, () => shape(ctx, star(8, 25, 7), GOLD));
    });
  },
};

function night(ctx: Ctx, seed: number, stars: number): void {
  ctx.fillStyle = radial(ctx, 250, 350, 30, 460, [NIGHT_SOFT, NIGHT, NIGHT_DEEP]);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  sky(ctx, seed, stars, 0, 0, CARD_W, CARD_H);
}

function sky(ctx: Ctx, seed: number, stars: number, x: number, y: number, w: number, h: number): void {
  const r = scatter(seed);
  for (let i = 0; i < stars; i++) {
    const [sx, sy, big] = [x + r() * w, y + r() * h, r()];
    if (big > 0.9) at(ctx, sx, sy, 0, 1, () => shape(ctx, star(4, 8, 1.8), STARLIGHT));
    else circle(ctx, sx, sy, 0.7 + big * 1.5, big > 0.6 ? STARLIGHT : 'rgba(210,220,255,0.7)');
  }
}

/** The moon at a point of its cycle, 0.5 being full. */
function phase(ctx: Ctx, x: number, y: number, r: number, t: number): void {
  circle(ctx, x, y, r, NIGHT_DEEP, GOLD, 1.6);
  const k = Math.cos(t * Math.PI * 2);
  const side = t < 0.5 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(x, y, r - 1.5, -Math.PI / 2, Math.PI / 2, side < 0);
  ctx.ellipse(x, y, Math.abs(k) * (r - 1.5), r - 1.5, 0, Math.PI / 2, -Math.PI / 2, side > 0 ? k > 0 : k <= 0);
  ctx.fillStyle = GOLD;
  ctx.fill();
}

function sunRays(ctx: Ctx, outer: number, inner: number, n: number): void {
  for (let i = 0; i < n; i++) at(ctx, 0, 0, (i * Math.PI * 2) / n, 1, () => {
    const w = (inner * Math.PI) / n;
    if (i % 2) shape(ctx, `M${-w} ${-inner} L0 ${-outer} L${w} ${-inner}Z`, GOLD, NIGHT_DEEP, 1.6);
    else shape(ctx, `M${-w * 0.8} ${-inner} C${-w * 1.3} ${-inner - (outer - inner) * 0.4} ${w * 0.9} ${-inner - (outer - inner) * 0.55} 0 ${-outer * 0.97} C${w * 1.9} ${-inner - (outer - inner) * 0.5} ${-w * 0.1} ${-inner - (outer - inner) * 0.35} ${w * 0.8} ${-inner}Z`, GOLD_DARK, NIGHT_DEEP, 1.6);
  });
}

function orbits(ctx: Ctx, seed: number): void {
  ctx.save();
  ctx.translate(250, 350);
  const r = scatter(seed + 40);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 60 + i * 52, 150 + i * 60, 0.5 + r() * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148,104,42,0.28)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.restore();
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  ctx.save();
  ctx.translate(250, 350);
  sunRays(ctx, 190, 118, 24);
  circle(ctx, 0, 0, 120, gradient(ctx, 0, -120, 0, 120, c.red ? [WINE_DEEP, WINE] : [NIGHT_DEEP, NIGHT_SOFT]), GOLD, 6);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 112, 0, Math.PI * 2);
  ctx.clip();
  sky(ctx, 11 + c.suit, 60, -112, -112, 224, 224);
  ctx.restore();
  circle(ctx, 0, 0, 108, undefined, GOLD, 1.6);
  at(ctx, 0, 0, 0, 1.5, () => {
    shape(ctx, suitPath(c.suit), MOONSTONE, GOLD, 5);
    at(ctx, 0, 0, 0, 0.8, () => shape(ctx, suitPath(c.suit), color));
    at(ctx, 0, c.red ? -3 : 8, 0, 1, () => shape(ctx, star(8, 17, 5), GOLD));
  });
  ctx.restore();
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  const king = c.rank === 11;
  const queen = c.rank === 10;
  const robe = c.red ? WINE : NIGHT_SOFT;
  const deep = c.red ? WINE_DEEP : NIGHT;
  court(ctx, 12, () => {
    ctx.fillStyle = gradient(ctx, 0, -290, 0, 0, [NIGHT_DEEP, NIGHT, c.red ? WINE_DEEP : NIGHT_SOFT]);
    ctx.fillRect(-150, -300, 300, 304);
    sky(ctx, c.rank * 5 + c.suit * 17 + 1, 70, -140, -290, 280, 290);
    if (king) at(ctx, 0, -146, 0, 1, () => sunRays(ctx, 130, 60, 24));
    else if (queen) {
      circle(ctx, 0, -146, 104, undefined, SILVER, 2);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.5 + (i - 3) * 0.17);
        at(ctx, Math.cos(a) * 104, -146 + Math.sin(a) * 104, 0, 1, () => shape(ctx, star(5, 13, 5.4), i === 3 ? STARLIGHT : SILVER));
      }
    } else {
      // Its tail
      for (const [i, w] of [[0, 1], [1, 0.62], [2, 0.3]] as const) {
        shape(ctx, `M${-38 * w} ${-176 - 10 * i} C-10 -240 60 -286 146 ${-300 + i * 6} C110 -240 80 -180 ${40 * w} ${-120 - 18 * i}Z`, [GOLD_DARK, GOLD, STARLIGHT][i]!);
      }
    }
    // Mantle
    shape(ctx, 'M-146 4 C-142 -48 -108 -78 -40 -92 L40 -92 C108 -78 142 -48 146 4Z', robe, GOLD, 3);
    both(ctx, () => {
      shape(ctx, 'M40 -92 C64 -60 60 -24 44 4 M66 -84 C92 -54 92 -22 82 4 M96 -68 C118 -44 120 -20 114 4', undefined, deep, 5);
      for (const [x, y, s] of [[66, -44, 1], [94, -30, 0.8], [118, -20, 0.7], [70, -14, 0.7]] as const) at(ctx, x, y, 0, s, () => shape(ctx, star(4, 11, 3), GOLD));
      shape(ctx, 'M0 -36 C22 -48 44 -70 48 -96 L30 -96 C26 -78 14 -66 0 -58Z', GOLD, NIGHT_DEEP, 2);
    });
    circle(ctx, 0, -40, 17, MOONSTONE, GOLD, 4);
    drawSuit(ctx, c.suit, 0, -40, 22, color);

    if (king) sun(ctx);
    else if (queen) moon(ctx, robe);
    else fallingStar(ctx);

    circle(ctx, -104, -246, 31, MOONSTONE, GOLD, 4);
    drawSuit(ctx, c.suit, -104, -246, 40, color);
  });
  ctx.fillStyle = NIGHT_DEEP;
  ctx.fillRect(COURT.x, 334, COURT.w, 32);
  ctx.fillStyle = GOLD;
  ctx.fillRect(COURT.x, 333, COURT.w, 3);
  ctx.fillRect(COURT.x, 364, COURT.w, 3);
  for (let i = 0; i < 9; i++) phase(ctx, 126 + i * 31, 350, 9.5, (i + 0.5) / 9);
  ctx.beginPath();
  ctx.roundRect(COURT.x, COURT.y, COURT.w, COURT.h, 12);
  ctx.lineWidth = 6;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
}

/** Calm engraved features, shared by everything in the sky. */
function features(ctx: Ctx, ink: string, lip: string): void {
  both(ctx, () => {
    shape(ctx, 'M10 -164 C18 -172 32 -172 40 -162', undefined, ink, 3.4);
    shape(ctx, 'M12 -148 C18 -141 32 -141 38 -149', undefined, ink, 3);
    shape(ctx, 'M12 -148 C18 -156 32 -156 38 -149', undefined, ink, 1.8);
    for (const x of [18, 25, 32]) line(ctx, x, -143, x + (x - 24) * 0.4, -136);
    shape(ctx, 'M30 -126 C38 -126 42 -120 40 -114', undefined, ink, 1.6);
  });
  shape(ctx, 'M-4 -160 C-5 -144 -11 -134 -9 -127 C-6 -122 6 -122 9 -127 C11 -134 6 -142 5 -152', undefined, ink, 2.4);
  shape(ctx, 'M-14 -109 C-7 -115 -3 -114 0 -112 C3 -114 7 -115 14 -109 C7 -101 -7 -101 -14 -109Z', lip, ink, 1.8);
}

function sun(ctx: Ctx): void {
  circle(ctx, 0, -140, 60, GOLD, NIGHT_DEEP, 3);
  circle(ctx, 0, -140, 53, radial(ctx, -14, -156, 8, 66, ['#ffe9ae', '#f0c264', '#c98b35']), GOLD_DARK, 2);
  features(ctx, '#5b3410', '#b4402c');
  shape(ctx, 'M-10 -98 C-4 -94 4 -94 10 -98', undefined, '#5b3410', 2);
  // Crown
  shape(ctx, 'M-46 -186 L-58 -238 L-30 -216 L-20 -254 L0 -222 L20 -254 L30 -216 L58 -238 L46 -186 C20 -200 -20 -200 -46 -186Z', GOLD, NIGHT_DEEP, 3);
  for (const [x, y] of [[-58, -240], [-20, -257], [20, -257], [58, -240]] as const) circle(ctx, x, y, 5.5, STARLIGHT, NIGHT_DEEP, 1.8);
  for (const x of [-26, 0, 26]) circle(ctx, x, -203 - (x ? 0 : 3), 5, x ? NIGHT_SOFT : WINE, NIGHT_DEEP, 1.6);
}

function moon(ctx: Ctx, veil: string): void {
  shape(ctx, 'M0 -224 C-66 -222 -76 -150 -66 -112 C-60 -86 -66 -66 -82 -48 L-34 -76 L34 -76 L82 -48 C66 -66 60 -86 66 -112 C76 -150 66 -222 0 -224Z', veil, SILVER, 3);
  shape(ctx, 'M-14 -104 L-16 -80 L16 -80 L14 -104Z', '#aeb7cf', NIGHT_DEEP, 2);
  circle(ctx, 0, -142, 50, radial(ctx, -12, -158, 6, 62, ['#ffffff', '#dfe5f2', '#9ba6c6']), SILVER, 3);
  features(ctx, '#2b3566', WINE);
  shape(ctx, 'M-50 -150 C-44 -184 -24 -192 0 -178 C24 -192 44 -184 50 -150 C54 -190 30 -204 0 -204 C-30 -204 -54 -190 -50 -150Z', NIGHT_DEEP, SILVER, 2);
  // Horned moon on her brow
  shape(ctx, 'M-34 -248 C-32 -212 32 -212 34 -248 C44 -204 22 -186 0 -186 C-22 -186 -44 -204 -34 -248Z', SILVER, NIGHT_DEEP, 2.6);
  at(ctx, 0, -230, 0, 1, () => shape(ctx, star(8, 15, 5), STARLIGHT));
  both(ctx, () => {
    ctx.strokeStyle = SILVER;
    ctx.lineWidth = 2;
    line(ctx, 52, -132, 52, -116);
    phase(ctx, 52, -108, 7, 0.2);
  });
}

function fallingStar(ctx: Ctx): void {
  shape(ctx, 'M-14 -104 L-16 -80 L16 -80 L14 -104Z', '#d9b67e', NIGHT_DEEP, 2);
  at(ctx, 0, -144, 0, 1, () => {
    shape(ctx, star(8, 92, 48), GOLD_DARK, NIGHT_DEEP, 2.5);
    shape(ctx, star(8, 82, 46, -Math.PI / 2 + Math.PI / 8), GOLD, NIGHT_DEEP, 2.5);
  });
  circle(ctx, 0, -142, 49, radial(ctx, -12, -158, 6, 60, ['#fffdf0', '#f8e2b0', '#d9a95c']), GOLD_DARK, 2.5);
  features(ctx, '#5b3410', '#b85a3c');
  shape(ctx, 'M-44 -164 C-40 -190 -20 -192 -12 -182 C-4 -194 14 -194 18 -182 C30 -190 42 -180 44 -164 C52 -190 28 -206 0 -206 C-28 -206 -52 -190 -44 -164Z', GOLD, NIGHT_DEEP, 2.2);
}

function joker(ctx: Ctx, red: boolean): void {
  night(ctx, red ? 8 : 15, 190);
  if (red) {
    ctx.fillStyle = radial(ctx, 262, 350, 60, 330, ['rgba(210,40,80,0.6)', 'rgba(60,8,40,0.35)']);
    ctx.fillRect(0, 0, CARD_W, CARD_H);
  }
  const metal = red ? GOLD : SILVER;
  frame(ctx, metal, 18, 5, 22);
  frame(ctx, metal, 28, 1.8, 14);
  jokerText(ctx, celestial, metal, 52, 54);
  ctx.save();
  ctx.translate(258, 356);
  if (red) sunRays(ctx, 192, 116, 32);
  else {
    rays(ctx, 0, 0, 122, 186, 72, 0, Math.PI * 2, SILVER, 1.8);
    rays(ctx, 0, 0, 122, 206, 8, 0, Math.PI * 2, STARLIGHT, 4);
  }
  // An eclipse with a grin
  circle(ctx, 0, 0, 120, metal);
  circle(ctx, 0, 0, 112, red ? radial(ctx, -30, -30, 10, 150, ['#7c1536', '#3a0820', '#1c0414']) : radial(ctx, -30, -30, 10, 150, ['#27315f', '#10142f', '#05060f']));
  circle(ctx, 0, 0, 112, undefined, NIGHT_DEEP, 4);
  shape(ctx, 'M-94 -62 A112 112 0 0 0 -94 62 A150 150 0 0 1 -94 -62Z', STARLIGHT);
  both(ctx, () => {
    shape(ctx, 'M16 -8 C28 -46 66 -52 88 -34 C76 -8 42 8 16 -8Z', STARLIGHT);
    shape(ctx, 'M46 -40 C54 -26 52 -12 44 -4 C38 -14 38 -28 46 -40Z', NIGHT_DEEP);
    shape(ctx, 'M14 -34 C32 -64 62 -72 92 -58', undefined, metal, 6);
  });
  shape(ctx, 'M-8 6 L0 22 L8 6', undefined, metal, 4);
  shape(ctx, 'M-74 28 C-34 56 34 56 74 28 C62 78 30 92 0 92 C-30 92 -62 78 -74 28Z', STARLIGHT);
  ctx.strokeStyle = NIGHT_DEEP;
  ctx.lineWidth = 3.5;
  for (let i = -4; i <= 4; i++) line(ctx, i * 15, 38, i * 12.5, 92);
  shape(ctx, 'M-68 50 C-34 76 34 76 68 50', undefined, NIGHT_DEEP, 3.5);
  // Moons on the points of the cap
  both(ctx, () => {
    shape(ctx, 'M6 -112 C30 -190 108 -196 140 -138 C112 -146 96 -122 84 -86 C62 -106 34 -114 6 -112Z', red ? WINE : NIGHT_SOFT, metal, 4);
    phase(ctx, 146, -128, 15, 0.22);
    at(ctx, 74, -134, 0, 1, () => shape(ctx, star(5, 13, 5.5), metal));
  });
  shape(ctx, 'M-32 -108 C-26 -168 -14 -196 0 -222 C14 -196 26 -168 32 -108 C12 -118 -12 -118 -32 -108Z', metal, NIGHT_DEEP, 3);
  at(ctx, 0, -232, 0, 1, () => shape(ctx, star(8, 26, 9), STARLIGHT));
  ctx.restore();
}
