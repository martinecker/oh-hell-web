import '@fontsource/chakra-petch/latin-700.css';
import { CLUBS, isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, drawSuit, ends, fade, gradient, indices, jokerText, line, pips, radial, scatter, shape, star, suitCard, suitPath,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** Neon on black glass. Everything in CYAN, PINK and the like really gives off light on the table. */
const VOID = '#070a16';
const HULL = '#131c33';
const HULL_LIGHT = '#2c3d62';
const HULL_EDGE = '#4e6696';
const CYAN = '#38e8ff';
const PINK = '#ff3d8b';
const VIOLET = '#9a6bff';
const LIME = '#a4ff4f';
const WHITE = '#e8fbff';

const BEVEL = 'M46 14 L300 14 L322 30 L454 30 L486 62 L486 654 L454 686 L200 686 L178 670 L46 670 L14 638 L14 46Z';

export const scifi: Deck = {
  label: 'Neon Orbit',
  font: '700 {}px "Chakra Petch"',
  edge: '#16203a',
  metal: [HULL_LIGHT, HULL_EDGE],
  glow: [CYAN, PINK, VIOLET, LIME, WHITE],
  face(ctx, card) {
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? PINK : CYAN;
    glass(ctx, color);
    circuits(ctx, color);
    neon(ctx, BEVEL, color, 2.6);
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else pips(ctx, c.rank + 2, (size) => pip(ctx, c, size, color));
    indices(ctx, scifi, c, color, { size: 112, weight: 3 });
  },
  back(ctx) {
    ctx.fillStyle = radial(ctx, 250, 350, 20, 440, ['#2a1a5e', '#10122e', VOID]);
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    hexes(ctx, 'rgba(120,150,255,0.13)');
    // A tunnel of hexagons, twisting as it goes down
    for (let i = 13; i > 0; i--) {
      const r = 20 + i * i * 2.4;
      const d = star(3, r, r, -Math.PI / 2 + i * 0.09);
      at(ctx, 250, 350, 0, 1, () => neon(ctx, d, i % 3 === 0 ? PINK : i % 3 === 1 ? CYAN : VIOLET, 1.4 + i * 0.14));
    }
    for (const turn of [0, Math.PI]) at(ctx, 250, 350, turn, 1, () => {
      for (const [x, len, color] of [[-176, 90, CYAN], [-150, 60, VIOLET], [-124, 34, PINK]] as const) {
        neon(ctx, `M${x} -318 L${x} ${-318 + len} L${x + 24} ${-294 + len}`, color, 2.4);
        circle(ctx, x + 24, -294 + len, 4.5, color);
      }
    });
    circle(ctx, 250, 350, 44, radial(ctx, 250, 350, 2, 44, ['rgba(255,255,255,0.95)', 'rgba(120,220,255,0.5)', 'rgba(90,60,255,0)']));
    circle(ctx, 250, 350, 12, WHITE);
    neon(ctx, BEVEL, CYAN, 4);
  },
};

/** A tube of light: a wide haze under a bright core. */
function neon(ctx: Ctx, d: string, color: string, width: number, haze = 1): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  shape(ctx, d, undefined, fade(color, 0.1 * haze), width * 6);
  shape(ctx, d, undefined, fade(color, 0.22 * haze), width * 3);
  shape(ctx, d, undefined, color, width);
  ctx.restore();
}

function glass(ctx: Ctx, color: string): void {
  ctx.fillStyle = gradient(ctx, 0, 0, CARD_W, CARD_H, ['#0d1430', VOID, '#0d1430']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = radial(ctx, 250, 350, 20, 380, [fade(color, 0.16), fade(color, 0)]);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  hexes(ctx, 'rgba(140,175,255,0.07)');
}

function hexes(ctx: Ctx, color: string): void {
  const r = 27;
  let d = '';
  for (let row = -1; row < 19; row++) for (let col = -1; col < 11; col++) {
    const x = col * r * Math.sqrt(3) + (row % 2 ? (r * Math.sqrt(3)) / 2 : 0) + 16;
    const y = row * r * 1.5 + 12;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)} `;
    }
  }
  shape(ctx, d, undefined, color, 1.6);
}

function circuits(ctx: Ctx, color: string): void {
  ends(ctx, () => {
    for (const [d, x, y] of [
      ['M486 120 L462 144 L462 230', 462, 236], ['M486 160 L474 172 L474 280', 474, 286], ['M400 30 L400 48 L424 72 L424 96', 424, 102],
    ] as const) {
      shape(ctx, d, undefined, fade(color, 0.5), 2);
      circle(ctx, x, y, 4.5, undefined, fade(color, 0.7), 2);
    }
    ctx.fillStyle = fade(color, 0.6);
    for (let i = 0; i < 7; i++) ctx.fillRect(330 + i * 9, 19, 5, 5);
  });
}

function pip(ctx: Ctx, c: SuitCard, size: number, color: string): void {
  at(ctx, 0, 0, 0, size / 100, () => {
    const d = suitPath(c.suit);
    shape(ctx, d, undefined, fade(color, 0.12), 22);
    shape(ctx, d, fade(color, 0.3), fade(color, 0.3), 11);
    shape(ctx, d, undefined, color, 4.6);
    at(ctx, 0, c.red ? -1 : c.suit === CLUBS ? 3 : 5, 0, 0.56, () => shape(ctx, d, color));
  });
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  ctx.save();
  ctx.translate(250, 350);
  for (const [r, from, to, w] of [[176, -0.5, 1.2, 3], [176, 1.6, 2.4, 3], [176, 2.64, 4.34, 3], [176, 4.74, 5.54, 3], [156, 0.4, 2.4, 9], [156, 3.54, 5.54, 9]] as const) {
    for (const [k, a] of [[3, 0.14], [1, 1]] as const) {
      ctx.beginPath();
      ctx.arc(0, 0, r, from, to);
      ctx.strokeStyle = a === 1 ? (w > 5 ? VIOLET : color) : fade(color, a);
      ctx.lineWidth = w * k * (w > 5 && a === 1 ? 0.5 : 1);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 72; i++) at(ctx, 0, 0, (i * Math.PI) / 36, 1, () => {
    ctx.fillStyle = i % 6 ? fade(color, 0.6) : WHITE;
    ctx.fillRect(-1.2, -141, 2.4, i % 6 ? 6 : 12);
  });
  for (let i = 0; i < 4; i++) at(ctx, 0, 0, (i * Math.PI) / 2, 1, () => neon(ctx, 'M-9 -204 L0 -192 L9 -204', WHITE, 2.4));
  circle(ctx, 0, 0, 122, radial(ctx, 0, 0, 10, 122, [fade(color, 0.3), fade(color, 0)]));
  pip(ctx, c, 160, color);
  ctx.restore();
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  const king = c.rank === 11;
  const queen = c.rank === 10;
  const second = c.red ? VIOLET : LIME;

  court(ctx, 0, () => {
    // A sun going down over the grid
    ctx.fillStyle = gradient(ctx, 0, -290, 0, 0, ['#0a0d24', c.red ? '#3a1150' : '#0c2c55', c.red ? '#7a1a5a' : '#0f5570']);
    ctx.fillRect(-150, -300, 300, 304);
    const r = scatter(c.rank * 31 + c.suit * 7 + 3);
    for (let i = 0; i < 46; i++) circle(ctx, r() * 280 - 140, -290 + r() * 200, 0.6 + r() * 1.5, 'rgba(225,240,255,0.85)');
    circle(ctx, 0, -150, 112, gradient(ctx, 0, -262, 0, -38, c.red ? ['#ffc46b', '#ff3f86', '#7b2cff'] : ['#d5ff8a', '#25d6e8', '#1f4dff']));
    ctx.fillStyle = c.red ? '#4a1452' : '#0d3c60';
    for (let i = 0; i < 7; i++) ctx.fillRect(-150, -128 + i * 15, 300, 2 + i * 1.4);

    if (queen) mane(ctx, color, second);
    // Armour
    shape(ctx, 'M-144 4 L-144 -34 L-112 -72 L-48 -90 L48 -90 L112 -72 L144 -34 L144 4Z', gradient(ctx, -144, 0, 144, 0, [HULL, HULL_LIGHT, HULL]), VOID, 4);
    both(ctx, () => {
      shape(ctx, 'M66 -84 L118 -92 L146 -58 L146 -18 L104 -38 L74 -44Z', HULL_LIGHT, VOID, 3.5);
      shape(ctx, 'M78 -76 L114 -82 L138 -56', undefined, HULL_EDGE, 3);
      neon(ctx, 'M76 -50 L106 -44 L146 -26', color, 2.4);
      shape(ctx, 'M58 -86 L42 -36 L58 4', undefined, VOID, 3.5);
      shape(ctx, 'M90 -30 L84 4 M116 -20 L114 4', undefined, HULL_EDGE, 2.4);
    });
    shape(ctx, 'M-38 -90 L-22 -76 L22 -76 L38 -90 L30 -100 L-30 -100Z', HULL_EDGE, VOID, 3);
    // Reactor
    circle(ctx, 0, -40, 33, VOID, HULL_EDGE, 4);
    circle(ctx, 0, -40, 26, fade(color, 0.22));
    drawSuit(ctx, c.suit, 0, -40, 36, color);

    if (king) kingHelm(ctx, color, second);
    else if (queen) android(ctx, color, second);
    else pilot(ctx, color, second);

    shape(ctx, 'M-140 -290 L-66 -290 L-66 -226 L-84 -208 L-140 -208Z', 'rgba(7,10,22,0.82)');
    neon(ctx, 'M-66 -292 L-66 -226 L-84 -208 L-142 -208', color, 2);
    drawSuit(ctx, c.suit, -104, -248, 50, color);
  });

  ctx.fillStyle = VOID;
  ctx.fillRect(COURT.x, 334, COURT.w, 32);
  neon(ctx, `M${COURT.x} 336 L${COURT.x + COURT.w} 336 M${COURT.x} 364 L${COURT.x + COURT.w} 364`, color, 2.4);
  for (let i = 0; i < 17; i++) {
    ctx.fillStyle = Math.abs(i - 8) % 3 === 0 ? second : HULL_EDGE;
    ctx.fillRect(COURT.x + 8 + i * 16, 344, 9, 12);
  }
  neon(ctx, `M${COURT.x + 16} ${COURT.y} L${COURT.x + COURT.w} ${COURT.y} L${COURT.x + COURT.w} ${COURT.y + COURT.h - 16} L${COURT.x + COURT.w - 16} ${COURT.y + COURT.h} L${COURT.x} ${COURT.y + COURT.h} L${COURT.x} ${COURT.y + 16}Z`, color, 3);
}

function kingHelm(ctx: Ctx, color: string, second: string): void {
  // A crown of light standing off the helmet
  for (let i = -3; i <= 3; i++) at(ctx, 0, -176, i * 0.3, 1, () => {
    const h = 92 - Math.abs(i) * 9;
    shape(ctx, `M-8 -50 L0 ${-h} L8 -50Z`, fade(second, 0.35));
    neon(ctx, `M-8 -50 L0 ${-h} L8 -50`, second, 2.6);
  });
  shape(ctx, 'M-46 -196 L-24 -226 L24 -226 L46 -196 L50 -140 L34 -104 L14 -84 L-14 -84 L-34 -104 L-50 -140Z', gradient(ctx, -50, 0, 50, 0, [HULL_EDGE, HULL_LIGHT, HULL]), VOID, 4);
  shape(ctx, 'M-9 -226 L-6 -176 L6 -176 L9 -226Z', HULL_EDGE, VOID, 2.5);
  both(ctx, () => {
    shape(ctx, 'M50 -178 L64 -194 L64 -132 L48 -122Z', HULL_LIGHT, VOID, 3);
    shape(ctx, 'M10 -112 L32 -120 L28 -102 L12 -92Z', HULL, VOID, 2);
    shape(ctx, 'M14 -104 L28 -110 M14 -98 L25 -103', undefined, HULL_EDGE, 2);
  });
  shape(ctx, 'M-42 -172 L0 -160 L42 -172 L40 -146 L12 -134 L0 -142 L-12 -134 L-40 -146Z', VOID);
  shape(ctx, 'M-37 -163 L0 -151 L37 -163 L35 -150 L10 -142 L0 -149 L-10 -142 L-35 -150Z', color);
  shape(ctx, 'M-30 -158 L-8 -150', undefined, WHITE, 2.4);
  shape(ctx, 'M0 -132 L0 -90', undefined, VOID, 3);
}

function mane(ctx: Ctx, color: string, second: string): void {
  // Hair of glass fibre
  both(ctx, () => {
    shape(ctx, 'M0 -226 C64 -226 78 -160 72 -110 C70 -70 84 -40 92 0 L30 0 L0 -80Z', HULL);
    for (let i = 0; i < 7; i++) {
      const k = i * 8;
      const tip = `${36 + k * 0.95} ${-46 + k * 0.7}`;
      shape(ctx, `M${2 + i * 2} ${-224 + i * 2} C${34 + k * 0.7} ${-222 + i * 3} ${44 + k * 0.7} -150 ${40 + k * 0.6} -112 C${38 + k * 0.6} -88 ${34 + k * 0.8} -70 ${tip}`, undefined, i % 2 ? color : second, 2.4);
      circle(ctx, 36 + k * 0.95, -46 + k * 0.7, 3.4, WHITE);
    }
  });
}

function android(ctx: Ctx, color: string, second: string): void {
  const head = 'M-38 -184 L-38 -138 C-36 -112 -14 -95 0 -92 C14 -95 36 -112 38 -138 L38 -184Z';
  shape(ctx, 'M-13 -104 L-15 -84 L15 -84 L13 -104Z', HULL_EDGE, VOID, 2.5);
  shape(ctx, head, gradient(ctx, -38, 0, 38, 0, ['#e6f0ff', '#b9cbe9', '#7f95c4']), VOID, 3);
  // Seams
  shape(ctx, 'M-38 -142 L-26 -128 L-22 -104 M38 -142 L26 -128 L22 -104 M0 -184 L0 -168', undefined, '#5d72a0', 2);
  both(ctx, () => {
    shape(ctx, 'M8 -147 C15 -157 27 -157 35 -150 C27 -140 15 -139 8 -147Z', VOID);
    circle(ctx, 21, -148, 5.4, color);
    circle(ctx, 21, -148, 2, WHITE);
    shape(ctx, 'M8 -162 C18 -170 28 -168 36 -162', undefined, VOID, 3);
    neon(ctx, 'M30 -132 L30 -120', second, 2);
    shape(ctx, 'M38 -164 L52 -168 L54 -132 L40 -134Z', HULL_LIGHT, VOID, 3);
    circle(ctx, 47, -150, 4.6, second);
  });
  shape(ctx, 'M3 -146 C6 -134 8 -129 6 -126 L-3 -125', undefined, '#5d72a0', 2);
  shape(ctx, 'M-12 -111 C-6 -117 -3 -116 0 -114 C3 -116 6 -117 12 -111 C6 -103 -6 -103 -12 -111Z', color === PINK ? PINK : '#2456c9');
  // Diadem and halo
  shape(ctx, 'M-42 -172 C-30 -206 -14 -212 0 -216 C14 -212 30 -206 42 -172 C22 -190 10 -186 0 -168 C-10 -186 -22 -190 -42 -172Z', HULL_LIGHT, VOID, 3);
  shape(ctx, 'M0 -206 L8 -192 L0 -176 L-8 -192Z', second);
  ctx.save();
  ctx.translate(0, -236);
  ctx.scale(1, 0.3);
  for (const [w, a] of [[20, 0.18], [6, 1]] as const) circle(ctx, 0, 0, 58, undefined, a === 1 ? second : fade(second, a), w);
  ctx.restore();
}

function pilot(ctx: Ctx, color: string, second: string): void {
  shape(ctx, 'M-60 -156 C-62 -216 -34 -238 0 -238 C34 -238 62 -216 60 -156 C58 -116 36 -88 0 -86 C-36 -88 -58 -116 -60 -156Z', gradient(ctx, -60, 0, 60, 0, ['#d6e2f7', '#92a5cc', '#45567f']), VOID, 4);
  shape(ctx, 'M-9 -238 L-12 -198 L12 -198 L9 -238Z', color, VOID, 2.4);
  shape(ctx, 'M-46 -166 C-44 -194 -22 -200 0 -200 C22 -200 44 -194 46 -166 C48 -130 26 -112 0 -112 C-26 -112 -48 -130 -46 -166Z', VOID, HULL_EDGE, 5);
  shape(ctx, 'M-38 -164 C-36 -186 -18 -191 0 -191 C18 -191 36 -186 38 -164 C38 -136 20 -121 0 -121 C-20 -121 -38 -136 -38 -164Z', gradient(ctx, -30, -190, 30, -120, color === PINK ? ['#ffb04f', '#e02f7f', '#3a1a80'] : ['#c4ff6a', '#1fa9d6', '#12306f']));
  // What the visor sees
  shape(ctx, 'M-30 -172 C-26 -183 -12 -186 -2 -186 L-14 -160 L-33 -154Z', 'rgba(255,255,255,0.55)');
  shape(ctx, 'M4 -186 L12 -184 L-4 -150 L-10 -154Z', 'rgba(255,255,255,0.32)');
  circle(ctx, 18, -146, 7, 'rgba(255,255,255,0.8)');
  shape(ctx, 'M6 -143 C14 -153 28 -153 31 -147 C24 -142 14 -138 6 -143', undefined, 'rgba(255,255,255,0.7)', 1.8);
  both(ctx, () => {
    circle(ctx, 60, -152, 15, HULL_LIGHT, VOID, 3);
    circle(ctx, 60, -152, 7, second);
    shape(ctx, 'M22 -96 L34 -80 M12 -90 L18 -76', undefined, HULL_EDGE, 5);
  });
  shape(ctx, 'M60 -166 L74 -214', undefined, HULL_EDGE, 4);
  circle(ctx, 75, -218, 6, second);
}

function joker(ctx: Ctx, red: boolean): void {
  const a = red ? PINK : CYAN;
  const b = red ? VIOLET : LIME;
  ctx.fillStyle = radial(ctx, 250, 350, 10, 430, [red ? '#4a0f4a' : '#0b3a52', '#0b0d22', VOID]);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  hexes(ctx, fade(a, 0.12));
  // Data rain
  const r = scatter(red ? 9 : 21);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = fade(r() > 0.5 ? a : b, 0.1 + r() * 0.3);
    ctx.fillRect(110 + Math.floor(r() * 24) * 12, 50 + r() * 560, 4, 8 + r() * 44);
  }
  neon(ctx, BEVEL, a, 4);
  jokerText(ctx, scifi, a, 60, 54);

  const mask = (main: string, dark: boolean) => {
    // Three-tailed cap of light
    both(ctx, () => {
      shape(ctx, 'M12 -96 L20 -176 L96 -206 L150 -150 L128 -104 L98 -134 L84 -84Z', dark ? HULL : undefined, dark ? undefined : main, 5);
      circle(ctx, 128, -90, 13, dark ? VOID : undefined, main, 5);
    });
    shape(ctx, 'M-22 -108 L-16 -190 L0 -232 L16 -190 L22 -108Z', dark ? HULL : undefined, dark ? undefined : main, 5);
    circle(ctx, 0, -246, 13, dark ? VOID : undefined, main, 5);
    shape(ctx, 'M-92 -86 L-40 -104 L40 -104 L92 -86 L88 10 L52 88 L22 112 L-22 112 L-52 88 L-88 10Z', dark ? HULL : undefined, dark ? undefined : main, 6);
    for (let i = -2; i <= 2; i++) at(ctx, i * 40, 126 - Math.abs(i) * 12, -i * 0.3, 1, () => shape(ctx, 'M-18 0 L0 56 L18 0Z', dark ? HULL : undefined, dark ? undefined : main, 4.5));
  };
  ctx.save();
  ctx.translate(256, 366);
  ctx.lineJoin = 'round';
  mask(a, true);
  shape(ctx, 'M0 -104 L40 -104 L92 -86 L88 10 L52 88 L22 112 L0 112Z', HULL_LIGHT);
  // The picture has come apart into its colours
  ctx.save();
  ctx.translate(-7, 0);
  ctx.globalAlpha = 0.65;
  mask(b, false);
  ctx.restore();
  mask(a, false);
  both(ctx, (s) => {
    shape(ctx, 'M14 -30 L74 -56 L66 -14 L26 -6Z', VOID);
    neon(ctx, 'M14 -30 L74 -56 L66 -14 L26 -6Z', a, 3);
    if (s > 0) circle(ctx, 46, -26, 9, WHITE);
    else {
      neon(ctx, 'M36 -36 L56 -18 M56 -36 L36 -18', WHITE, 4);
    }
    neon(ctx, 'M52 14 L78 4', b, 3);
  });
  neon(ctx, 'M0 -4 L-9 16 L9 16Z', b, 2.6);
  shape(ctx, 'M-64 32 L-36 44 L36 44 L64 32 L42 80 L-42 80Z', VOID);
  // An equaliser for a grin
  for (let i = -5; i <= 5; i++) {
    const h = 9 + ((i * i * 7 + 5) % 13);
    ctx.fillStyle = Math.abs(i) % 2 ? a : WHITE;
    ctx.fillRect(i * 8.6 - 3, 62 - h, 6, h * 1.75);
  }
  neon(ctx, 'M-64 32 L-36 44 L36 44 L64 32 L42 80 L-42 80Z', a, 3.4);
  ctx.restore();
  // Glitched scan lines
  for (const [y, h, w] of [[214, 7, 210], [388, 5, 260], [470, 9, 170]] as const) {
    ctx.fillStyle = fade(b, 0.5);
    ctx.fillRect(140 + (y % 40), y, w, h);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let y = 20; y < 690; y += 7) line(ctx, 16, y, 484, y);
}
