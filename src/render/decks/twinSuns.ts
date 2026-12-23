import '@fontsource/saira-stencil-one/latin-400.css';
import { isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, ends, face, frame, gradient, indices, jokerText, line, pips, radial, roundRect, scatter, shape, star, suitCard, suitPath,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** A used future: dented hull plate, chipped paint, desert dust, old warriors and energy blades. */
const PLATE = '#cdc3ae';
const BONE = '#ded5c1';
const INK = '#191614';
const RUST = '#9b2d19';
const COAL = '#26282b';
const HULL = '#5d5c58';
const HULL_DARK = '#3a3a39';
const STEEL = '#8d8a82';
const ORANGE = '#c8642a';
const SAND = '#c99a5f';
const SAND_DARK = '#8d6238';
const SUN = '#ffdf9a';
const RED_BLADE = '#ff5a48';
const BLUE_BLADE = '#7cc8ff';
const SKIN = '#dcb28a';
const SHADE = '#b98a63';

export const twinSuns: Deck = {
  label: 'Twin Suns',
  font: '400 {}px "Saira Stencil One"',
  edge: '#8f8878',
  metal: [STEEL],
  glow: [SUN, RED_BLADE, BLUE_BLADE],
  face(ctx, card) {
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? RUST : COAL;
    plating(ctx, c.suit * 13 + c.rank + 3);
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else {
      let n = 0;
      pips(ctx, c.rank + 2, (size) => stencil(ctx, c, size, color, ++n * 7 + c.rank));
    }
    indices(ctx, twinSuns, c, color, { size: 98 });
  },
  back(ctx) {
    ctx.fillStyle = HULL;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    ends(ctx, () => hull(ctx));
    // A viewport on two suns
    ctx.save();
    ctx.translate(250, 350);
    const port = star(8, 172, 159, -Math.PI / 2);
    shape(ctx, star(8, 192, 178, -Math.PI / 2), STEEL, INK, 5);
    ctx.save();
    ctx.clip(new Path2D(port));
    ctx.fillStyle = radial(ctx, 0, 0, 10, 180, ['#3a2a22', '#171519', '#0b0b0e']);
    ctx.fillRect(-180, -180, 360, 360);
    stars(ctx, 4, -180, -180, 360, 360, 70);
    for (const turn of [0, Math.PI]) at(ctx, 0, 0, turn, 1, () => {
      circle(ctx, 58, -44, 100, radial(ctx, 58, -44, 30, 100, ['rgba(255,170,80,0.55)', 'rgba(255,120,40,0)']));
      circle(ctx, 58, -44, 45, radial(ctx, 50, -52, 4, 46, [SUN, '#f0a04a']));
      shape(ctx, 'M-176 40 L-64 8 L-52 14 L-64 22 L-150 50Z', HULL_DARK, INK, 2);
      shape(ctx, 'M-120 26 L-104 14 L-90 18 L-94 24Z', HULL_DARK, INK, 1.6);
    });
    ctx.restore();
    shape(ctx, port, undefined, INK, 5);
    for (let i = 0; i < 8; i++) at(ctx, 0, 0, ((i + 0.5) * Math.PI) / 4, 1, () => bolt(ctx, 0, -170));
    ctx.restore();
    wear(ctx, 21, 60, 0.5);
    frame(ctx, INK, 12, 14, 24);
    frame(ctx, STEEL, 12, 8, 24);
  },
};

function bolt(ctx: Ctx, x: number, y: number, r = 5.5): void {
  circle(ctx, x, y, r, HULL_DARK, INK, 1.8);
  line(ctx, x - r * 0.6, y + r * 0.4, x + r * 0.6, y - r * 0.4);
}

function stars(ctx: Ctx, seed: number, x: number, y: number, w: number, h: number, n: number): void {
  const r = scatter(seed);
  for (let i = 0; i < n; i++) circle(ctx, x + r() * w, y + r() * h, 0.6 + r() * 1.5, `rgba(255,244,225,${(0.35 + r() * 0.6).toFixed(2)})`);
}

/** Scratches, streaks and carbon scoring over whatever is there. */
function wear(ctx: Ctx, seed: number, n: number, dark: number): void {
  const r = scatter(seed + 100);
  for (let i = 0; i < n; i++) {
    const [x, y, l, a] = [r() * CARD_W, r() * CARD_H, 8 + r() * 46, -0.7 + r() * 0.5];
    ctx.strokeStyle = r() > dark ? 'rgba(255,248,228,0.34)' : 'rgba(30,20,12,0.26)';
    ctx.lineWidth = 0.8 + r() * 1.4;
    line(ctx, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
  }
  for (let i = 0; i < 4; i++) {
    const [x, y, s] = [r() * CARD_W, r() * CARD_H, 26 + r() * 44];
    circle(ctx, x, y, s, radial(ctx, x, y, 2, s, ['rgba(24,16,10,0.2)', 'rgba(24,16,10,0)']));
  }
}

function plating(ctx: Ctx, seed: number): void {
  ctx.fillStyle = PLATE;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = radial(ctx, 250, 330, 120, 450, ['rgba(255,250,235,0.45)', 'rgba(96,64,32,0.42)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ends(ctx, () => {
    shape(ctx, 'M108 14 L108 38 L392 38 L412 58 L486 58 M486 250 L468 268 L468 350', undefined, 'rgba(50,36,24,0.4)', 2.4);
    shape(ctx, 'M416 14 L446 14 L428 44 L398 44Z M456 14 L484 14 L470 44 L438 44Z', 'rgba(200,100,42,0.75)');
    // Rust running down from the seams
    for (const [x, l] of [[150, 46], [214, 28], [330, 58], [372, 34]] as const) {
      ctx.fillStyle = gradient(ctx, 0, 38, 0, 38 + l, ['rgba(130,66,26,0.4)', 'rgba(130,66,26,0)']);
      ctx.fillRect(x, 38, 5, l);
    }
    bolt(ctx, 30, 672);
    bolt(ctx, 470, 672);
  });
  wear(ctx, seed, 46, 0.45);
  frame(ctx, 'rgba(40,28,18,0.7)', 9, 4, 27);
}

/** Paint sprayed through a stencil long ago. */
function stencil(ctx: Ctx, c: SuitCard, size: number, color: string, seed: number): void {
  ctx.save();
  ctx.scale(size / 104, size / 104);
  shape(ctx, suitPath(c.suit), color, 'rgba(30,18,10,0.22)', 6);
  ctx.save();
  ctx.clip(new Path2D(suitPath(c.suit)));
  const r = scatter(seed + 9);
  for (let i = 0; i < 9; i++) {
    const [x, y, l] = [r() * 100 - 50, r() * 100 - 50, 8 + r() * 26];
    ctx.strokeStyle = PLATE;
    ctx.lineWidth = 0.8 + r() * 2;
    line(ctx, x, y, x + l, y - l * 0.55);
  }
  for (let i = 0; i < 7; i++) circle(ctx, r() * 100 - 50, r() * 100 - 50, 0.8 + r() * 2.6, PLATE);
  ctx.restore();
  ctx.restore();
}

function hull(ctx: Ctx): void {
  const r = scatter(12);
  const tones = [HULL, '#6c6a64', HULL_DARK, '#54524e', '#77736a'];
  for (let y = 0, row = 0; y < 350; row++) {
    const h = 34 + Math.floor(r() * 4) * 14;
    for (let x = -10; x < CARD_W; ) {
      const w = 40 + Math.floor(r() * 5) * 22;
      roundRect(ctx, x, y, w, Math.min(h, 350 - y), 3);
      ctx.fillStyle = tones[Math.floor(r() * 5)]!;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      const kind = r();
      if (kind < 0.25) for (let i = 0; i < 4; i++) {
        ctx.fillStyle = INK;
        ctx.fillRect(x + 9, y + 8 + i * 6, w - 18, 2.6);
      }
      else if (kind < 0.45) bolt(ctx, x + 10, y + 11, 4);
      else if (kind < 0.55) circle(ctx, x + w / 2, y + 17, 9, HULL_DARK, STEEL, 3);
      x += w;
    }
    y += h;
  }
  shape(ctx, 'M56 -4 L104 -4 L104 230 L56 278Z', ORANGE, INK, 3);
  shape(ctx, 'M116 -4 L128 -4 L128 206 L116 218Z', BONE, INK, 2);
  ctx.fillStyle = 'rgba(30,20,12,0.22)';
  ctx.fillRect(0, 0, CARD_W, 350);
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  ctx.save();
  ctx.translate(250, 350);
  circle(ctx, 0, 0, 164, HULL_DARK, INK, 4);
  circle(ctx, 0, 0, 157, undefined, STEEL, 7);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 150, 0, Math.PI * 2);
  ctx.clip();
  if (c.red) desert(ctx, 0, 40, 1.1);
  else {
    space(ctx, 0, 0, 5);
    warship(ctx, 34, -92, 0.9);
  }
  ctx.restore();
  circle(ctx, 0, 0, 150, undefined, INK, 4);
  for (let i = 0; i < 8; i++) at(ctx, 0, 0, ((i + 0.5) * Math.PI) / 4, 1, () => bolt(ctx, 0, -157, 5));
  ctx.scale(1.55, 1.55);
  shape(ctx, suitPath(c.suit), INK, INK, 13);
  shape(ctx, suitPath(c.suit), BONE, BONE, 7);
  ctx.restore();
  ctx.save();
  ctx.translate(250, 350);
  stencil(ctx, c, 161, color, 40 + c.suit);
  ctx.restore();
}

function desert(ctx: Ctx, x: number, y: number, k: number): void {
  at(ctx, x, y, 0, k, () => {
    ctx.fillStyle = gradient(ctx, 0, -290, 0, 0, ['#6d4a3a', '#b8683c', '#e2a45c']);
    ctx.fillRect(-200, -320, 400, 324);
    for (const [sx, sy, r] of [[62, -196, 30], [108, -150, 19]] as const) {
      circle(ctx, sx, sy, r * 2.6, radial(ctx, sx, sy, r * 0.8, r * 2.6, ['rgba(255,220,150,0.6)', 'rgba(255,180,90,0)']));
      circle(ctx, sx, sy, r, SUN);
    }
    shape(ctx, 'M-200 -70 L-150 -112 L-120 -112 L-104 -76 L-60 -64 L-60 160 L-200 160Z', '#7c4f34');
    shape(ctx, 'M-200 -52 C-120 -84 -40 -40 40 -62 C100 -78 150 -60 200 -70 L200 160 L-200 160Z', SAND);
    shape(ctx, 'M-200 -10 C-110 -50 -20 -8 60 -30 C110 -42 160 -30 200 -36 L200 160 L-200 160Z', SAND_DARK);
  });
}

function space(ctx: Ctx, x: number, y: number, seed: number): void {
  ctx.fillStyle = gradient(ctx, x, y - 290, x, y, ['#101114', '#24262b', '#3a3836']);
  ctx.fillRect(x - 200, y - 320, 400, 500);
  stars(ctx, seed, x - 160, y - 300, 320, 300, 60);
}

/** A wedge of a ship with its towers at the back. */
function warship(ctx: Ctx, x: number, y: number, k: number): void {
  at(ctx, x, y, -0.12, k, () => {
    shape(ctx, 'M-120 14 L58 -14 L84 -10 L84 18 L60 28Z', STEEL, INK, 2);
    shape(ctx, 'M-120 14 L84 6 L84 18 L60 28Z', HULL_DARK);
    shape(ctx, 'M10 -8 L22 -22 L70 -30 L74 -12Z M44 -28 L48 -46 L62 -48 L66 -31Z M40 -46 L74 -50 L74 -56 L40 -53Z', HULL, INK, 1.8);
    for (let i = 0; i < 9; i++) circle(ctx, -40 + i * 13, 11 - i * 0.5, 1.2, SUN);
  });
}

function blade(ctx: Ctx, x: number, y: number, turn: number, length: number, color: string): void {
  at(ctx, x, y, turn, 1, () => {
    ctx.lineCap = 'round';
    for (const [w, a] of [[30, 0.16], [19, 0.3]] as const) {
      ctx.strokeStyle = color === RED_BLADE ? `rgba(255,60,40,${a})` : `rgba(90,170,255,${a})`;
      ctx.lineWidth = w;
      line(ctx, 0, -6, 0, -length);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 11;
    line(ctx, 0, -6, 0, -length);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 5;
    line(ctx, 0, -8, 0, -length);
    roundRect(ctx, -9, -4, 18, 62, 4);
    ctx.fillStyle = STEEL;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = INK;
    for (let i = 0; i < 4; i++) ctx.fillRect(-9, 22 + i * 8, 18, 4);
    shape(ctx, 'M-12 -8 L12 -8 L10 4 L-10 4Z', HULL_DARK, INK, 2);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(-3, 8, 6, 7);
  });
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  court(ctx, 6, () => {
    if (c.red) desert(ctx, 0, 0, 1);
    else {
      space(ctx, 0, 0, 11 + c.rank);
      circle(ctx, 96, -214, 58, radial(ctx, 78, -234, 6, 62, ['#a59a86', '#5e564b', '#24211f']));
      shape(ctx, 'M52 -240 C74 -232 100 -236 124 -248 M40 -206 C74 -192 116 -196 150 -212', undefined, 'rgba(30,24,20,0.45)', 5);
      if (c.rank !== 11) warship(ctx, 66, -262, 0.55);
    }
    const draw = c.red ? [pilot, general, hermit] : [trooper, sorceress, warlord];
    draw[c.rank - 9]!(ctx);
    // Dust in the air
    ctx.fillStyle = gradient(ctx, 0, -110, 0, 0, ['rgba(150,100,56,0)', 'rgba(150,100,56,0.3)']);
    ctx.fillRect(-150, -110, 300, 114);
    roundRect(ctx, -138, -270, 68, 68, 6);
    ctx.fillStyle = PLATE;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.save();
    ctx.translate(-104, -236);
    stencil(ctx, c, 46, color, c.rank * 3);
    ctx.restore();
  });

  // A worn hazard stripe between the halves
  ctx.save();
  ctx.beginPath();
  ctx.rect(COURT.x, 334, COURT.w, 32);
  ctx.clip();
  ctx.fillStyle = COAL;
  ctx.fillRect(COURT.x, 334, COURT.w, 32);
  for (let i = -5; i <= 5; i++) shape(ctx, `M${250 + i * 34 - 14} 366 L${250 + i * 34 + 3} 366 L${250 + i * 34 + 14} 334 L${250 + i * 34 - 3} 334Z`, c.red ? ORANGE : BONE);
  const r = scatter(c.rank + c.suit * 5 + 1);
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = i % 2 ? 'rgba(25,20,16,0.6)' : 'rgba(205,195,174,0.5)';
    ctx.lineWidth = 0.8 + r() * 1.6;
    const [x, y] = [COURT.x + r() * COURT.w, 334 + r() * 32];
    line(ctx, x, y, x + 6 + r() * 16, y - r() * 8);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  line(ctx, COURT.x, 334, COURT.x + COURT.w, 334);
  line(ctx, COURT.x, 366, COURT.x + COURT.w, 366);
  roundRect(ctx, COURT.x, COURT.y, COURT.w, COURT.h, 6);
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = 6;
  ctx.stroke();
  for (const x of [COURT.x, COURT.x + COURT.w]) for (const y of [COURT.y, COURT.y + COURT.h]) bolt(ctx, x, y, 7);
}

const SHOULDERS = 'M-144 4 L-138 -40 C-122 -72 -84 -86 -44 -92 L44 -92 C84 -86 122 -72 138 -40 L144 4Z';

/** An old warrior in a desert robe. */
function hermit(ctx: Ctx): void {
  const [robe, deep, beard] = ['#7a5636', '#4e3520', '#cfc5b4'];
  blade(ctx, 100, -52, 0.08, 208, BLUE_BLADE);
  shape(ctx, 'M-60 -80 C-84 -190 -52 -246 0 -250 C52 -246 84 -190 60 -80Z', deep, INK, 3);
  shape(ctx, SHOULDERS, robe, INK, 3);
  shape(ctx, 'M-34 -92 L0 -18 L34 -92Z', '#d8c6a2', INK);
  shape(ctx, 'M-42 -96 L10 4 L44 4 L-6 -60Z M42 -96 L-10 4 L-44 4 L6 -60Z', '#a5814f', INK);
  face(ctx, { skin: SKIN, shade: SHADE, line: INK, lip: '#96583f', outline: 2.6, iris: '#4f7893', stern: 3, brow: beard });
  shape(ctx, 'M-41 -150 C-44 -104 -28 -56 0 -48 C28 -56 44 -104 41 -150 C36 -126 22 -122 0 -120 C-22 -122 -36 -126 -41 -150Z', beard, INK);
  both(ctx, () => shape(ctx, 'M0 -121 C14 -127 26 -118 30 -104 C18 -108 8 -106 0 -112Z', beard, INK, 2));
  shape(ctx, 'M-7 -104 C-2 -101 2 -101 7 -104 M-18 -94 C-14 -76 -8 -66 -4 -60 M18 -94 C14 -76 8 -66 4 -60', undefined, INK, 1.8);
  shape(ctx, 'M23 -170 L30 -132', undefined, '#9b5a40', 2.6);
  // Hood
  shape(ctx, 'M-66 -70 C-96 -190 -58 -258 0 -262 C58 -258 96 -190 66 -70 C62 -84 56 -90 46 -94 C54 -160 40 -200 0 -204 C-40 -200 -54 -160 -46 -94 C-56 -90 -62 -84 -66 -70Z', robe, INK, 3);
  shape(ctx, 'M-60 -170 C-52 -214 -30 -236 0 -240 M62 -150 C60 -196 40 -226 14 -236 M-110 4 C-104 -30 -92 -56 -76 -72 M110 4 C104 -30 92 -56 76 -72', undefined, 'rgba(25,14,6,0.45)', 3);
  shape(ctx, 'M84 -34 C88 -52 114 -52 116 -34 C116 -16 88 -14 84 -34Z', SKIN, INK, 2.4);
  shape(ctx, 'M88 -38 L112 -38 M87 -30 L113 -30', undefined, INK, 1.6);
}

function general(ctx: Ctx): void {
  const hair = '#4b2c1c';
  shape(ctx, 'M-44 -190 C-60 -150 -54 -110 -40 -92 L40 -92 C54 -110 60 -150 44 -190Z', hair, INK);
  shape(ctx, SHOULDERS, BONE, INK, 3);
  both(ctx, () => {
    shape(ctx, 'M60 4 L58 -86 M112 -60 L104 4', undefined, 'rgba(40,28,18,0.5)', 2.6);
    shape(ctx, 'M66 -84 C92 -82 116 -72 132 -48 L118 -38 C104 -56 86 -64 66 -66Z', ORANGE, INK, 2.2);
  });
  shape(ctx, 'M-46 -92 L-40 -62 L0 -46 L40 -62 L46 -92Z', '#8a7a62', INK);
  shape(ctx, 'M0 -46 L0 4', undefined, INK, 2.6);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < 3 ? RUST : COAL;
    ctx.fillRect(24 + (i % 3) * 9, -36 + (i > 2 ? 9 : 0), 7, 7);
  }
  face(ctx, { skin: '#e8c19b', shade: '#c69773', line: INK, lip: '#a8463a', outline: 2.6, iris: '#6a5030', stern: 3, lashes: true, brow: hair });
  shape(ctx, 'M-41 -142 C-42 -170 -18 -176 0 -186 C18 -176 42 -170 41 -142 C52 -180 34 -206 0 -206 C-34 -206 -52 -180 -41 -142Z', hair, INK);
  // A crown of braids
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (1 - i / 10);
    at(ctx, Math.cos(a) * 49, -178 - Math.sin(a) * 38, Math.PI / 2 - a + (i % 2 ? 0.5 : -0.5), 1, () => shape(ctx, 'M-13 0 C-11 -13 11 -13 13 0 C11 13 -11 13 -13 0Z', i % 2 ? '#5f3a24' : hair, INK, 2.4));
  }
  shape(ctx, 'M-31 -132 L-20 -126 M-30 -125 L-23 -121', undefined, 'rgba(90,50,30,0.7)', 3);
  both(ctx, () => {
    circle(ctx, 41, -128, 5, STEEL, INK, 1.8);
    line(ctx, 41, -122, 41, -106);
  });
  blaster(ctx, 98, -56, -1.3);
}

function blaster(ctx: Ctx, x: number, y: number, turn: number): void {
  at(ctx, x, y, turn, 1, () => {
    shape(ctx, 'M-22 -9 L66 -9 L66 -4 L92 -4 L92 4 L66 4 L60 10 L4 10 L-2 38 L-24 38 L-16 8Z', HULL_DARK, INK, 2.6);
    shape(ctx, 'M8 -20 L46 -20 L46 -12 L8 -12Z', COAL, INK, 2.2);
    shape(ctx, 'M20 -4 L56 -4 M20 2 L56 2', undefined, STEEL, 2);
    circle(ctx, 92, 0, 6, STEEL, INK, 2);
  });
}

function pilot(ctx: Ctx): void {
  shape(ctx, SHOULDERS, ORANGE, INK, 3);
  both(ctx, () => {
    shape(ctx, 'M34 -92 L58 -88 L54 4 L28 4Z', BONE, INK);
    shape(ctx, 'M112 -62 L118 4', undefined, 'rgba(40,20,8,0.5)', 3);
  });
  roundRect(ctx, -40, -50, 80, 48, 6);
  ctx.fillStyle = HULL;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  for (const [x, y, k] of [[-26, -36, RUST], [-10, -36, SUN], [6, -36, STEEL], [-26, -20, STEEL], [-10, -20, STEEL]] as const) circle(ctx, x, y, 5, k, INK, 1.8);
  for (let i = 0; i < 3; i++) shape(ctx, `M18 ${-40 + i * 9} L32 ${-40 + i * 9}`, undefined, INK, 3);
  shape(ctx, 'M34 -14 C70 0 82 -30 74 -84', undefined, INK, 13);
  shape(ctx, 'M34 -14 C70 0 82 -30 74 -84', undefined, HULL, 8);
  face(ctx, { skin: SKIN, shade: SHADE, line: INK, lip: '#a4604a', outline: 2.6, iris: '#4a6a4a', stern: 1 });
  shape(ctx, 'M-30 -108 C-14 -92 14 -92 30 -108', undefined, 'rgba(60,34,20,0.3)', 7);
  // A battered flight helmet with the visor up
  shape(ctx, 'M-42 -100 C-72 -110 -76 -160 -70 -190 C-62 -238 -34 -254 0 -254 C34 -254 62 -238 70 -190 C76 -160 72 -110 42 -100 C46 -124 44 -150 38 -168 L-38 -168 C-44 -150 -46 -124 -42 -100Z', BONE, INK, 3.2);
  shape(ctx, 'M-12 -253 L12 -253 L14 -204 L-14 -204Z', RUST, INK, 2);
  both(ctx, () => {
    shape(ctx, 'M26 -250 L38 -245 L44 -204 L32 -204Z', ORANGE);
    circle(ctx, 61, -142, 15, HULL, INK, 2.6);
    circle(ctx, 61, -142, 7, ORANGE, INK, 2);
    shape(ctx, 'M56 -190 L66 -168 M50 -224 L58 -206 M60 -118 L52 -108', undefined, 'rgba(40,26,16,0.6)', 2.4);
  });
  shape(ctx, 'M-56 -202 C-30 -214 30 -214 56 -202 L52 -172 C26 -182 -26 -182 -52 -172Z', gradient(ctx, -50, 0, 50, 0, ['#c9822c', '#f0bd62', '#a35d1c']), INK, 3);
  shape(ctx, 'M-40 -200 L-26 -184 M-30 -203 L-22 -193', undefined, 'rgba(255,250,230,0.75)', 3.4);
}

function sorceress(ctx: Ctx): void {
  const [cloth, deep] = ['#34272f', '#1c1519'];
  shape(ctx, SHOULDERS, cloth, INK, 3);
  both(ctx, () => {
    // A collar like a pair of broken wings
    shape(ctx, 'M20 -80 C60 -100 84 -150 96 -204 C116 -160 122 -100 92 -60 C70 -40 40 -40 20 -48Z', deep, INK, 3);
    shape(ctx, 'M40 -72 C70 -96 88 -132 98 -178 M50 -58 C84 -76 104 -108 106 -146', undefined, RUST, 3);
    shape(ctx, 'M70 4 L82 -44 M110 4 L112 -40', undefined, INK, 3);
  });
  shape(ctx, 'M-34 -90 L0 -30 L34 -90Z', '#d9cfc6', INK);
  shape(ctx, 'M-12 -42 L0 -22 L12 -42 L0 -58Z', RED_BLADE, INK, 2.4);
  face(ctx, { skin: '#e2dad0', shade: '#b9aea6', line: INK, lip: '#7c1f1c', outline: 2.6, iris: '#c8862a', stern: 6, lashes: true });
  shape(ctx, 'M0 -180 L0 -158 M-20 -136 L-22 -112 M20 -136 L22 -112 M-28 -136 L-29 -120 M28 -136 L29 -120 M0 -104 L0 -94', undefined, RUST, 4);
  shape(ctx, 'M-46 -84 C-58 -150 -54 -196 0 -210 C54 -196 58 -150 46 -84 C44 -120 46 -156 26 -174 L0 -160 L-26 -174 C-46 -156 -44 -120 -46 -84Z', deep, INK, 3);
  shape(ctx, 'M-52 -178 C-66 -226 -44 -266 -22 -280 C-28 -250 -18 -232 0 -226 C18 -232 28 -250 22 -280 C44 -266 66 -226 52 -178 C32 -204 -32 -204 -52 -178Z', cloth, INK, 3);
  shape(ctx, 'M-46 -186 C-24 -206 24 -206 46 -186', undefined, STEEL, 5);
  shape(ctx, 'M-9 -200 L0 -214 L9 -200 L0 -184Z', RED_BLADE, INK, 2);
}

function trooper(ctx: Ctx): void {
  shape(ctx, SHOULDERS, COAL, INK, 3);
  shape(ctx, 'M-58 4 L-66 -72 C-30 -58 30 -58 66 -72 L58 4Z', BONE, INK, 3);
  shape(ctx, 'M0 -62 L0 -30 M-56 -28 C-20 -18 20 -18 56 -28', undefined, INK, 2.6);
  both(ctx, () => {
    shape(ctx, 'M76 -28 C72 -68 104 -84 124 -66 C140 -52 144 -28 140 -8 C120 -20 98 -26 76 -28Z', BONE, INK, 3);
    shape(ctx, 'M88 -60 L104 -46 M96 -70 L104 -62', undefined, 'rgba(40,28,18,0.6)', 2.6);
  });
  shape(ctx, 'M104 -76 C118 -72 130 -60 136 -44 L126 -40 C120 -54 112 -62 98 -66Z', ORANGE);
  shape(ctx, 'M-28 -106 L-32 -66 L32 -66 L28 -106Z', COAL, INK);
  // Helmet: one long dark visor, filters, a dent and a scorch
  shape(ctx, 'M-58 -150 C-64 -226 -36 -252 0 -252 C36 -252 64 -226 58 -150 L64 -118 L40 -86 L22 -80 L-22 -80 L-40 -86 L-64 -118Z', BONE, INK, 3.4);
  shape(ctx, 'M20 -250 C48 -242 62 -214 58 -150 L64 -118 L40 -86 L22 -80 L26 -150Z', 'rgba(90,72,52,0.32)');
  shape(ctx, 'M-60 -180 L-24 -172 L0 -162 L24 -172 L60 -180 L56 -146 L14 -138 L0 -128 L-14 -138 L-56 -146Z', INK);
  shape(ctx, 'M-52 -172 L-26 -166 L-30 -158 L-52 -162Z', 'rgba(255,250,235,0.35)');
  shape(ctx, 'M-15 -122 L15 -122 L19 -92 L-19 -92Z', HULL_DARK, INK, 2.4);
  for (let i = 0; i < 3; i++) shape(ctx, `M-12 ${-115 + i * 8} L12 ${-115 + i * 8}`, undefined, STEEL, 2.4);
  both(ctx, () => {
    circle(ctx, 40, -112, 13, HULL, INK, 2.6);
    circle(ctx, 40, -112, 6, INK);
    shape(ctx, 'M42 -196 L58 -192', undefined, INK, 3);
  });
  shape(ctx, 'M-6 -252 L-6 -196 L6 -196 L6 -252Z', RUST, INK, 2);
  shape(ctx, 'M-46 -214 L-30 -198 M-40 -220 L-32 -212 M28 -226 L40 -206 L34 -200', undefined, 'rgba(40,28,18,0.7)', 2.4);
  circle(ctx, 34, -212, 20, radial(ctx, 34, -212, 2, 20, ['rgba(20,14,10,0.7)', 'rgba(20,14,10,0)']));
  blaster(ctx, 98, -22, -1.35);
}

/** A masked warlord, more machine than man. */
function warlord(ctx: Ctx): void {
  blade(ctx, 108, -52, 0.06, 208, RED_BLADE);
  shape(ctx, 'M-144 4 L-140 -56 C-116 -96 -70 -112 -40 -118 L40 -118 C70 -112 116 -96 140 -56 L144 4Z', '#1d1c1f', INK, 3);
  both(ctx, () => {
    shape(ctx, 'M56 -108 C88 -102 120 -84 136 -52 L128 -38 C104 -64 78 -76 52 -80Z', HULL_DARK, INK, 2.6);
    shape(ctx, 'M64 -96 C88 -90 108 -78 122 -58', undefined, STEEL, 2.4);
  });
  roundRect(ctx, -44, -58, 88, 50, 5);
  ctx.fillStyle = HULL_DARK;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  for (let i = 0; i < 3; i++) shape(ctx, `M-34 ${-46 + i * 12} L-4 ${-46 + i * 12}`, undefined, STEEL, 4);
  circle(ctx, 14, -40, 5, RED_BLADE, INK, 1.8);
  circle(ctx, 30, -40, 5, SUN, INK, 1.8);
  // Helmet with a crest of blades
  for (let i = -2; i <= 2; i++) at(ctx, 0, -196, i * 0.36, 1, () => shape(ctx, `M-9 -30 L0 ${-92 + Math.abs(i) * 11} L9 -30Z`, STEEL, INK, 2.6));
  shape(ctx, 'M-48 -160 C-54 -216 -30 -238 0 -240 C30 -238 54 -216 48 -160 L66 -96 L44 -84 L30 -74 L-30 -74 L-44 -84 L-66 -96Z', '#2b2a2d', INK, 3.4);
  shape(ctx, 'M12 -238 C38 -234 54 -210 48 -160 L66 -96 L44 -84 L30 -74 L24 -150Z', 'rgba(0,0,0,0.4)');
  shape(ctx, 'M-34 -212 C-28 -224 -18 -230 -6 -231 M-46 -146 L-56 -104', undefined, 'rgba(255,245,225,0.45)', 4);
  shape(ctx, 'M-50 -172 L0 -158 L50 -172 L46 -156 L8 -140 L-8 -140 L-46 -156Z', INK);
  both(ctx, () => shape(ctx, 'M12 -152 L42 -164 L38 -154 L14 -145Z', RED_BLADE));
  shape(ctx, 'M-8 -138 L8 -138 L28 -80 L-28 -80Z', HULL, INK, 2.6);
  for (let i = -2; i <= 2; i++) shape(ctx, `M${i * 3.4} -130 L${i * 9.4} -84`, undefined, INK, 3.4);
  both(ctx, () => shape(ctx, 'M24 -130 L48 -108 L40 -92 L30 -96Z', HULL_DARK, STEEL, 2));
  shape(ctx, 'M26 -206 L40 -178 L34 -174 L44 -158', undefined, STEEL, 2);
}

/** Nobody knows whose side it is on. */
function joker(ctx: Ctx, red: boolean): void {
  const glow = red ? RED_BLADE : BLUE_BLADE;
  const cloth = red ? RUST : '#3d4a56';
  const other = red ? '#3a3230' : '#8c7a5c';
  ctx.fillStyle = HULL_DARK;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ends(ctx, () => hull(ctx));
  ctx.fillStyle = radial(ctx, 250, 350, 70, 420, ['rgba(16,13,12,0.66)', 'rgba(16,13,12,0.9)']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  circle(ctx, 250, 330, 230, radial(ctx, 250, 330, 20, 230, [red ? 'rgba(255,80,50,0.32)' : 'rgba(90,170,255,0.28)', 'rgba(0,0,0,0)']));
  wear(ctx, red ? 3 : 8, 40, 0.4);
  frame(ctx, INK, 12, 14, 24);
  frame(ctx, red ? RUST : STEEL, 12, 7, 24);

  ctx.save();
  ctx.translate(250, 356);
  ctx.lineJoin = 'round';
  // Ragged cloak
  shape(ctx, 'M-150 216 L-128 96 C-104 56 -60 40 0 40 C60 40 104 56 128 96 L150 216 L118 194 L96 226 L66 198 L38 232 L8 200 L-26 230 L-54 198 L-86 226 L-112 196Z', cloth, INK, 4);
  shape(ctx, 'M0 40 C60 40 104 56 128 96 L150 216 L118 194 L96 226 L66 198 L38 232 L8 200Z', other, INK, 4);
  shape(ctx, 'M-84 196 L-70 110 M-40 196 L-36 100 M52 196 L40 100 M100 190 L84 104', undefined, 'rgba(10,8,6,0.5)', 4);
  // The hood splits into a fool's horns with bells of scrap
  both(ctx, (s) => {
    shape(ctx, 'M0 -116 C30 -170 104 -190 146 -128 C164 -100 160 -66 146 -46 C142 -84 118 -104 76 -90 L70 40 L0 60Z', s > 0 ? cloth : other, INK, 4.5);
    shape(ctx, 'M30 -136 C70 -160 116 -148 136 -108 M84 -84 C96 -40 92 10 82 40', undefined, 'rgba(10,8,6,0.45)', 4);
    shape(ctx, 'M133 -44 L145 -56 L159 -44 L159 -26 L146 -14 L133 -26Z', STEEL, INK, 3);
    line(ctx, 138, -30, 154, -30);
  });
  shape(ctx, 'M0 -112 C56 -108 80 -50 70 14 C58 58 30 78 0 84 C-30 78 -58 58 -70 14 C-80 -50 -56 -108 0 -112Z', INK, STEEL, 5);
  circle(ctx, 0, -16, 62, radial(ctx, 0, -16, 6, 62, [red ? 'rgba(255,70,40,0.3)' : 'rgba(90,170,255,0.28)', 'rgba(0,0,0,0)']));
  both(ctx, () => shape(ctx, 'M12 -20 C22 -40 46 -48 56 -44 C54 -26 34 -12 12 -20Z', glow));
  shape(ctx, 'M-44 14 C-20 34 20 34 44 14 C38 52 18 60 0 60 C-18 60 -38 52 -44 14Z', glow);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  for (let i = -3; i <= 3; i++) line(ctx, i * 11, 18, i * 9, 60);
  shape(ctx, 'M-42 33 C-20 46 20 46 42 33', undefined, INK, 4);
  // Two blades, crossed
  both(ctx, () => {
    blade(ctx, 106, 186, -0.95, 285, glow);
    shape(ctx, 'M104 196 C112 178 138 182 140 200 C140 220 112 224 104 210Z', HULL_DARK, INK, 3);
  });
  ctx.restore();
  jokerText(ctx, twinSuns, red ? ORANGE : BONE, 54, 52);
}
