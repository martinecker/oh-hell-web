import '@fontsource/kaisei-tokumin/latin-800.css';
import { isJoker, JOKER_A } from '../../engine/cards';
import {
  at, both, CARD_H, CARD_W, circle, court, COURT, drawSuit, ends, face, frame, gradient, indices, jokerText, pips, radial, roundRect, scatter, shape, star, suitCard, suitPath,
  type Ctx, type Deck, type SuitCard,
} from './kit';

/** Woodblock prints of old Edo: washi paper, flat indigo and vermilion, waves, a red sun and fox masks. */
const WASHI = '#f4ecd9';
const SUMI = '#1c1a1f';
const INDIGO = '#1f3f68';
const INDIGO_DEEP = '#122743';
const WAVE = '#5f8fae';
const FOAM = '#f8f3e6';
const VERMILION = '#c8321c';
const VERMILION_DEEP = '#8c1f12';
const OCHRE = '#dca640';
const GOLD = '#cda04c';
const BLOSSOM = '#f0b3b4';
const SKIN = '#fbeedd';
const SHADE = '#efd5bb';

const PLUM = (() => {
  let d = '';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const [x, y] = [Math.cos(a) * 9, Math.sin(a) * 9];
    d += `M${(x - 8).toFixed(1)} ${y.toFixed(1)} a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0Z `;
  }
  return d;
})();

export const edo: Deck = {
  label: 'Edo Woodblock',
  font: '800 {}px "Kaisei Tokumin"',
  edge: '#e6dcc3',
  metal: [GOLD],
  glow: [],
  face(ctx, card) {
    washi(ctx);
    if (isJoker(card)) return joker(ctx, card === JOKER_A);
    const c = suitCard(card)!;
    const color = c.red ? VERMILION : SUMI;
    frame(ctx, SUMI, 17, 2.4, 20);
    if (c.rank === 12) ace(ctx, c, color);
    else if (c.rank >= 9) courtCard(ctx, c, color);
    else {
      if (c.rank < 7) branch(ctx);
      pips(ctx, c.rank + 2, (size) => {
        drawSuit(ctx, c.suit, 0, 0, size * 1.04, color);
        // Where the block has not quite taken the ink
        at(ctx, 0, 0, 0, size / 100, () => shape(ctx, c.red ? 'M-24 -22 C-16 -28 -8 -28 -2 -22' : 'M-26 12 C-22 4 -14 0 -6 2', undefined, 'rgba(255,248,230,0.35)', 3));
      });
    }
    indices(ctx, edo, c, color, { size: 100, weight: 1 });
  },
  back(ctx) {
    washi(ctx);
    ctx.save();
    roundRect(ctx, 22, 22, 456, 656, 18);
    ctx.fillStyle = INDIGO_DEEP;
    ctx.fill();
    ctx.clip();
    for (const turn of [0, Math.PI]) {
      ctx.save();
      ctx.translate(250, 350);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.rect(-250, -350, 500, 350);
      ctx.clip();
      ctx.translate(0, -350);
      waves(ctx, -250, 40, 500, 330, 46);
      ctx.restore();
    }
    ctx.restore();
    // Sun with cranes chasing each other round it
    circle(ctx, 250, 350, 142, WASHI, SUMI, 3);
    circle(ctx, 250, 350, 128, VERMILION);
    for (const turn of [0, Math.PI]) at(ctx, 250, 350, turn, 1.12, () => crane(ctx));
    circle(ctx, 250, 350, 142, undefined, GOLD, 5);
    roundRect(ctx, 22, 22, 456, 656, 18);
    ctx.lineWidth = 5;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
  },
};

function washi(ctx: Ctx): void {
  ctx.fillStyle = WASHI;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // Long fibres in the paper
  const r = scatter(42);
  for (let i = 0; i < 90; i++) {
    const [x, y, a] = [r() * CARD_W, r() * CARD_H, r() * 6.3];
    const [dx, dy] = [Math.cos(a) * 26, Math.sin(a) * 26];
    shape(ctx, `M${x} ${y} q${dx * 0.5 + dy * 0.3} ${dy * 0.5 - dx * 0.3} ${dx} ${dy}`, undefined, 'rgba(150,115,60,0.13)', 1.4);
  }
}

/** Seigaiha: fans of concentric arcs, from the top row down so that each overlaps the one behind. */
function waves(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  for (let row = 0; row * r * 0.5 < h + r; row++) {
    for (let col = -1; col <= w / r / 2 + 1; col++) {
      const cx = x + col * r * 2 + (row % 2 ? r : 0);
      const cy = y + row * r * 0.5;
      for (const [k, color] of [[1, FOAM], [0.94, INDIGO], [0.68, WAVE], [0.58, INDIGO], [0.32, FOAM], [0.26, INDIGO_DEEP]] as const) circle(ctx, cx, cy, r * k, color);
    }
  }
}

function crane(ctx: Ctx): void {
  shape(ctx, 'M-8 -20 C-44 -40 -84 -36 -104 -2 C-84 -14 -70 -14 -60 -10 C-74 -2 -80 8 -82 22 C-68 8 -52 2 -40 2 C-46 10 -48 18 -46 28 C-34 10 -18 0 2 -6Z', FOAM, SUMI, 2.4);
  shape(ctx, 'M-104 -2 C-92 -10 -84 -13 -76 -13 M-82 22 C-76 14 -70 9 -62 6 M-46 28 C-42 20 -38 15 -32 11', undefined, SUMI, 5);
  shape(ctx, 'M-14 -14 C6 -34 34 -40 44 -60 C50 -74 42 -86 30 -86 L14 -80 L30 -79 C38 -76 36 -68 30 -62 C16 -50 -8 -44 -22 -26 C-30 -14 -22 -6 -14 -14Z', FOAM, SUMI, 2.4);
  circle(ctx, 32, -83, 4.4, GOLD);
  shape(ctx, 'M-52 -30 C-40 -26 -28 -20 -20 -14 M-70 -26 C-56 -22 -44 -16 -34 -10', undefined, SUMI, 1.6);
}

function branch(ctx: Ctx): void {
  ends(ctx, () => {
    shape(ctx, 'M488 150 C456 160 440 190 446 232 M462 170 C440 164 428 148 424 130 M446 214 C458 222 466 236 466 254', undefined, 'rgba(74,48,36,0.55)', 4.5);
    for (const [x, y, s] of [[424, 126, 0.95], [450, 184, 0.75], [445, 238, 1], [468, 258, 0.7]] as const) at(ctx, x, y, x, s, () => {
      shape(ctx, PLUM, 'rgba(240,160,165,0.75)');
      circle(ctx, 0, 0, 4, 'rgba(200,60,60,0.8)');
    });
  });
}

function ace(ctx: Ctx, c: SuitCard, color: string): void {
  ctx.save();
  ctx.translate(250, 350);
  circle(ctx, 0, 0, 160, c.red ? INDIGO_DEEP : VERMILION);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 160, 0, Math.PI * 2);
  ctx.clip();
  // Fuji, clouds and the sea
  shape(ctx, 'M-190 90 C-110 60 -60 -30 -26 -86 C-10 -94 10 -94 26 -86 C60 -30 110 60 190 90Z', c.red ? WAVE : INDIGO, SUMI, 3);
  shape(ctx, 'M-46 -52 C-38 -66 -32 -76 -26 -86 C-10 -94 10 -94 26 -86 C32 -76 38 -66 46 -52 L30 -62 L18 -42 L4 -60 L-10 -38 L-24 -58Z', FOAM, SUMI, 2.4);
  waves(ctx, -170, 116, 340, 80, 26);
  for (const [x, y, w] of [[-150, -92, 86], [70, -70, 90], [-160, 20, 70], [92, 24, 80]] as const) shape(ctx, `M${x} ${y} h${w} a7 7 0 0 1 0 14 h${-w * 0.7} a7 7 0 0 0 0 14 h${w * 0.4}`, undefined, FOAM, 6);
  ctx.restore();
  circle(ctx, 0, 0, 160, undefined, SUMI, 4);
  circle(ctx, 0, 0, 169, undefined, GOLD, 5);
  at(ctx, 0, 6, 0, 1.6, () => {
    shape(ctx, suitPath(c.suit), color, WASHI, 9);
    shape(ctx, suitPath(c.suit), color);
  });
  ctx.restore();
}

function courtCard(ctx: Ctx, c: SuitCard, color: string): void {
  const king = c.rank === 11;
  const queen = c.rank === 10;
  const cloth = c.red ? VERMILION : INDIGO;
  const deep = c.red ? VERMILION_DEEP : INDIGO_DEEP;
  const other = c.red ? INDIGO : VERMILION;

  court(ctx, 0, () => {
    // Graded sky, as the printers wiped it
    ctx.fillStyle = gradient(ctx, 0, -290, 0, 0, king ? ['#d9b56a', '#efdcae', '#f4ecd9'] : queen ? ['#8fb0bd', '#d5dfd6', '#f4ecd9'] : ['#c98a6a', '#eccfae', '#f4ecd9']);
    ctx.fillRect(-150, -300, 300, 304);
    circle(ctx, king ? 0 : 58, king ? -160 : -204, king ? 108 : 58, c.red && king ? '#d9553a' : VERMILION);
    if (!king) for (const [x, y, w] of [[-140, -178, 60], [66, -164, 90]] as const) shape(ctx, `M${x} ${y} h${w} a6 6 0 0 1 0 12 h${-w * 0.6} a6 6 0 0 0 0 12 h${w * 0.5}`, undefined, FOAM, 6);

    if (queen) shape(ctx, 'M-52 -170 C-66 -120 -58 -92 -40 -78 L40 -78 C58 -92 66 -120 52 -170Z', SUMI);
    // Kimono, left over right
    shape(ctx, 'M-146 4 L-146 -30 C-128 -66 -82 -80 -40 -92 L40 -92 C82 -80 128 -66 146 -30 L146 4Z', cloth, SUMI, 3);
    ctx.save();
    ctx.clip(new Path2D('M-146 4 L-146 -30 C-128 -66 -82 -80 -40 -92 L40 -92 C82 -80 128 -66 146 -30 L146 4Z'));
    if (queen) {
      for (const [x, y, s, t] of [[-108, -34, 1.35, 0.2], [-74, -58, 0.9, 1], [-84, -10, 1, 2], [104, -40, 1.35, 0.5], [74, -14, 1, 1.4], [78, -62, 0.85, 0], [128, -10, 0.9, 1]] as const) at(ctx, x, y, t, s, () => {
        shape(ctx, PLUM, BLOSSOM);
        circle(ctx, 0, 0, 4.5, OCHRE);
      });
    } else if (!king) {
      for (let i = -9; i <= 9; i++) shape(ctx, `M${i * 17} 10 L${i * 13} -100`, undefined, deep, 5);
    }
    ctx.restore();
    if (king) armour(ctx, cloth, other);
    shape(ctx, 'M-40 -94 L6 4 L-26 4 L-68 -84Z', queen ? OCHRE : FOAM, SUMI, 2.4);
    shape(ctx, 'M40 -94 L-22 4 L18 4 L68 -84Z', queen ? OCHRE : FOAM, SUMI, 2.4);
    shape(ctx, 'M-24 -96 L0 -46 L24 -96Z', SKIN, SUMI, 2);
    shape(ctx, 'M52 -88 L-6 4', undefined, other, 5);

    face(ctx, { skin: SKIN, shade: king ? SHADE : '#f6e2cd', line: SUMI, lip: VERMILION, outline: 2.6, stern: king ? 6 : 1, lashes: queen });
    if (king) kabuto(ctx, cloth, deep);
    else if (queen) ornaments(ctx, other);
    else ronin(ctx, other);

    // A seal in the corner carries the suit
    roundRect(ctx, -134, -280, 58, 66, 5);
    ctx.fillStyle = WASHI;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    drawSuit(ctx, c.suit, -105, -247, 44, color);
  });
  // Obi
  ctx.fillStyle = SUMI;
  ctx.fillRect(COURT.x, 331, COURT.w, 38);
  ctx.fillStyle = GOLD;
  ctx.fillRect(COURT.x, 334, COURT.w, 32);
  ctx.fillStyle = deep;
  ctx.fillRect(COURT.x, 339, COURT.w, 22);
  for (let i = -5; i <= 5; i++) at(ctx, 250 + i * 25, 350, 0, 1, () => {
    circle(ctx, 0, 0, 8, undefined, GOLD, 2);
    shape(ctx, star(4, 7, 3), GOLD);
  });
  ctx.strokeStyle = SUMI;
  ctx.lineWidth = 4;
  ctx.strokeRect(COURT.x, COURT.y, COURT.w, COURT.h);
}

function armour(ctx: Ctx, cloth: string, lace: string): void {
  both(ctx, () => {
    // Laced shoulder plates
    shape(ctx, 'M74 -84 L136 -66 L150 4 L84 4Z', SUMI, SUMI, 2);
    for (let i = 0; i < 4; i++) {
      shape(ctx, `M${76 + i * 2} ${-78 + i * 21} L${138 + i * 3} ${-61 + i * 21} L${140 + i * 3} ${-48 + i * 21} L${77 + i * 2} ${-65 + i * 21}Z`, cloth === VERMILION ? '#5a2018' : INDIGO_DEEP, GOLD, 2.4);
      for (let k = 0; k < 6; k++) shape(ctx, `M${83 + i * 2 + k * 10} ${-74 + i * 21 + k * 2.8} v11`, undefined, lace, 4);
    }
  });
}

function kabuto(ctx: Ctx, cloth: string, deep: string): void {
  both(ctx, () => {
    // Neck guard, turned back at the front
    shape(ctx, 'M38 -190 C62 -180 78 -150 84 -112 L52 -100 C54 -130 50 -156 38 -172Z', deep, SUMI, 3);
    shape(ctx, 'M52 -170 C66 -156 74 -136 77 -114 M46 -160 C56 -146 62 -126 63 -106', undefined, GOLD, 2.4);
    shape(ctx, 'M44 -194 C66 -204 78 -196 80 -180 C68 -186 56 -184 46 -178Z', cloth, SUMI, 2.6);
    // Horns
    shape(ctx, 'M10 -204 C38 -212 66 -238 62 -288 C88 -240 66 -192 14 -188Z', GOLD, SUMI, 2.8);
  });
  shape(ctx, 'M-50 -174 C-54 -222 -26 -244 0 -244 C26 -244 54 -222 50 -174 C24 -188 -24 -188 -50 -174Z', cloth, SUMI, 3);
  for (let i = -2; i <= 2; i++) shape(ctx, `M${i * 20} ${-181 + Math.abs(i) * 2} C${i * 19} -210 ${i * 10} -232 ${i * 3} -243`, undefined, deep, 3);
  shape(ctx, 'M-56 -170 C-28 -190 28 -190 56 -170 L50 -160 C26 -176 -26 -176 -50 -160Z', SUMI, GOLD, 2.4);
  both(ctx, () => shape(ctx, 'M8 -202 C38 -210 64 -236 62 -284 C86 -240 64 -192 10 -188Z', GOLD, SUMI, 2.6));
  circle(ctx, 0, -200, 17, GOLD, SUMI, 2.8);
  circle(ctx, 0, -200, 9, VERMILION, SUMI, 1.8);
  // Moustache, chin tuft and cord
  both(ctx, () => {
    shape(ctx, 'M1 -118 C12 -124 26 -118 32 -104 C22 -110 10 -112 1 -114Z', SUMI);
    shape(ctx, 'M44 -112 C36 -92 16 -84 0 -84', undefined, VERMILION, 6);
  });
  shape(ctx, 'M-8 -98 C-4 -92 -4 -80 0 -70 C4 -80 4 -92 8 -98Z', SUMI);
  shape(ctx, 'M-14 -88 L0 -80 L14 -88 L12 -72 L0 -80 L-12 -72Z', VERMILION, SUMI, 1.8);
}

function ornaments(ctx: Ctx, accent: string): void {
  // Pins behind, then the great wings of hair
  for (const a of [-1.05, -0.75, 0.75, 1.05]) at(ctx, 0, -196, a, 1, () => {
    shape(ctx, 'M-3 0 L-3 -84 L3 -84 L3 0Z', GOLD, SUMI, 1.8);
    circle(ctx, 0, -86, 7, a < 0 ? VERMILION : OCHRE, SUMI, 1.8);
  });
  shape(ctx, 'M-36 -210 C-46 -262 46 -262 36 -210Z', SUMI);
  both(ctx, () => shape(ctx, 'M0 -178 C14 -176 32 -172 39 -146 C44 -128 62 -124 70 -146 C80 -188 46 -214 0 -214Z', SUMI));
  shape(ctx, 'M-39 -148 C-34 -172 -12 -180 0 -186 C12 -180 34 -172 39 -148 C40 -178 30 -196 0 -198 C-30 -196 -40 -178 -39 -148Z', SUMI);
  shape(ctx, 'M-54 -178 C-46 -194 -30 -204 -14 -206 M54 -178 C46 -194 30 -204 14 -206 M-22 -236 C-14 -246 8 -248 20 -238', undefined, 'rgba(160,175,205,0.6)', 2.6);
  // Comb
  shape(ctx, 'M-32 -208 C-30 -230 30 -230 32 -208 C14 -214 -14 -214 -32 -208Z', accent, GOLD, 3);
  at(ctx, -44, -206, 0.2, 1.15, () => {
    shape(ctx, PLUM, BLOSSOM, SUMI, 1.4);
    circle(ctx, 0, 0, 4.5, OCHRE);
  });
  at(ctx, 50, -200, 0.6, 0.95, () => {
    shape(ctx, PLUM, FOAM, SUMI, 1.4);
    circle(ctx, 0, 0, 4.5, VERMILION);
  });
  for (let i = 0; i < 4; i++) circle(ctx, 60 + (i % 2) * 3, -176 + i * 13, 4.4, i % 2 ? OCHRE : VERMILION, SUMI, 1.2);
}

function ronin(ctx: Ctx, accent: string): void {
  // Two swords over the shoulder
  for (const [x, w] of [[96, 1], [120, 0.85]] as const) at(ctx, x, -64, 0.42, w, () => {
    shape(ctx, 'M-6 0 L-6 -92 L6 -92 L6 0Z', SUMI, undefined);
    for (let i = 0; i < 6; i++) shape(ctx, `M0 ${-22 - i * 13} l5 6 l-5 6 l-5 -6Z`, FOAM);
    shape(ctx, 'M-15 -8 L15 -8 L15 0 L-15 0Z', GOLD, SUMI, 2);
  });
  shape(ctx, 'M-43 -138 C-50 -176 -40 -206 0 -208 C40 -206 50 -176 43 -138 C38 -150 38 -164 34 -172 C16 -180 -16 -180 -34 -172 C-38 -164 -38 -150 -43 -138Z', SUMI);
  // Topknot
  shape(ctx, 'M-12 -204 C-18 -226 -34 -246 -26 -262 C-8 -262 14 -258 26 -244 C16 -240 10 -226 12 -204Z', SUMI);
  shape(ctx, 'M-14 -212 L14 -212 L12 -222 L-14 -224Z', accent, SUMI, 2);
  shape(ctx, 'M-22 -254 C-8 -252 6 -248 16 -240', undefined, 'rgba(160,175,205,0.6)', 2.4);
  // Headband with loose ends
  shape(ctx, 'M42 -186 C62 -188 72 -176 90 -182 L86 -170 C72 -164 60 -172 42 -176Z M42 -180 C56 -170 62 -156 78 -152 L70 -144 C56 -148 50 -164 40 -172Z', FOAM, SUMI, 2.2);
  shape(ctx, 'M-44 -190 C-20 -198 20 -198 44 -190 L43 -174 C20 -182 -20 -182 -43 -174Z', FOAM, SUMI, 2.4);
  circle(ctx, 0, -187, 6.5, VERMILION);
  shape(ctx, 'M-30 -132 L-20 -120', undefined, 'rgba(150,60,40,0.7)', 2.4);
}

function joker(ctx: Ctx, red: boolean): void {
  const a = red ? VERMILION : SUMI;
  ctx.fillStyle = red ? gradient(ctx, 0, 0, 0, CARD_H, ['#d9a05a', '#f1dcae', '#d9a05a']) : gradient(ctx, 0, 0, 0, CARD_H, ['#152a49', '#48759a', '#152a49']);
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.save();
  roundRect(ctx, 17, 17, 466, 666, 20);
  ctx.clip();
  circle(ctx, 262, 330, 188, red ? VERMILION : '#f1e3b4');
  for (const turn of [0, Math.PI]) at(ctx, 250, 350, turn, 1, () => waves(ctx, -250, 262, 500, 80, 36));
  ctx.restore();
  roundRect(ctx, 32, 34, 68, 302, 6);
  ctx.fillStyle = WASHI;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = SUMI;
  ctx.stroke();
  roundRect(ctx, 400, 364, 68, 302, 6);
  ctx.fill();
  ctx.stroke();
  jokerText(ctx, edo, a, 52, 56);
  frame(ctx, SUMI, 17, 4, 20);
  frame(ctx, GOLD, 23, 4, 16);

  // Kitsune
  const fur = red ? FOAM : '#24222a';
  const line = red ? SUMI : GOLD;
  const mark = red ? VERMILION : GOLD;
  ctx.save();
  ctx.translate(258, 366);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Cords and bells
  both(ctx, () => {
    shape(ctx, 'M104 -6 C138 24 128 70 140 118', undefined, SUMI, 9);
    shape(ctx, 'M104 -6 C138 24 128 70 140 118', undefined, VERMILION, 5.5);
    circle(ctx, 140, 128, 15, GOLD, SUMI, 3);
    shape(ctx, 'M130 130 h20 M140 131 v10', undefined, SUMI, 2.6);
    shape(ctx, 'M34 -92 C52 -150 84 -196 116 -214 C130 -160 128 -100 104 -44Z', fur, line, 5);
    shape(ctx, 'M58 -98 C70 -138 90 -168 106 -182 C112 -146 110 -106 96 -72Z', mark);
  });
  shape(ctx, 'M0 -104 C44 -112 92 -88 108 -40 C116 0 84 34 56 62 C38 82 24 122 0 134 C-24 122 -38 82 -56 62 C-84 34 -116 0 -108 -40 C-92 -88 -44 -112 0 -104Z', fur, line, 5);
  ctx.fillStyle = radial(ctx, 0, 0, 20, 130, ['rgba(255,255,255,0.12)', 'rgba(60,30,10,0.18)']);
  ctx.fill(new Path2D('M0 -104 C44 -112 92 -88 108 -40 C116 0 84 34 56 62 C38 82 24 122 0 134 C-24 122 -38 82 -56 62 C-84 34 -116 0 -108 -40 C-92 -88 -44 -112 0 -104Z'));
  both(ctx, () => {
    // Slanted eyes with a red sweep
    shape(ctx, 'M18 -2 C36 -40 72 -50 98 -48 C88 -18 54 8 18 -2Z', mark);
    shape(ctx, 'M24 -6 C40 -32 66 -40 86 -40 C74 -18 50 -2 24 -6Z', red ? SUMI : FOAM);
    circle(ctx, 56, -22, 8, red ? GOLD : VERMILION);
    circle(ctx, 56, -22, 3.4, SUMI);
    // Whisker marks and brow flames
    shape(ctx, 'M50 34 C66 32 82 22 92 8 M44 48 C58 48 70 40 78 30', undefined, mark, 5);
    shape(ctx, 'M14 -62 C24 -76 40 -80 52 -74 C40 -70 28 -62 22 -52Z', mark);
    shape(ctx, 'M4 96 C20 94 32 84 38 72', undefined, line, 4);
  });
  shape(ctx, 'M0 -92 C10 -76 10 -62 0 -46 C-10 -62 -10 -76 0 -92Z', mark);
  shape(ctx, 'M-15 72 C-8 64 8 64 15 72 C12 84 4 90 0 94 C-4 90 -12 84 -15 72Z', SUMI, line, 2);
  at(ctx, 0, -26, 0, 0.9, () => shape(ctx, PLUM, mark));
  ctx.restore();
}
