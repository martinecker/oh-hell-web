/**
 * Plays a whole game in a real browser through real clicks and taps.
 *
 *   node scripts/play.mjs [desktop|phone|landscape|passplay ...]
 *
 * Needs a server (URL=http://localhost:5173 by default) and Edge or Chrome
 * (CHANNEL=msedge|chrome). Screenshots go to ./shots/runs. Extra query parameters
 * can be given in QUERY, e.g. QUERY=webgl for the fallback renderer.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.env.URL ?? 'http://localhost:5173';
const shots = new Set((process.env.SHOTS ?? '1,5,10').split(',').map(Number));
const until = Number(process.env.ROUNDS ?? 10);
const setups = {
  desktop: { viewport: { width: 1600, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  passplay: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
};
const wanted = process.argv.slice(2);
mkdirSync('shots/runs', { recursive: true });

const browser = await chromium.launch({
  channel: process.env.CHANNEL ?? 'msedge',
  args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'],
});
let failed = false;
for (const name of wanted.length ? wanted : Object.keys(setups)) {
  const context = await browser.newContext(setups[name]);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  try {
    await play(page, name);
  } catch (e) {
    problems.push(e.message);
    await page.screenshot({ path: `shots/runs/${name}-failed.png` });
  }
  console.log(problems.length ? `✗ ${name}\n  ${problems.join('\n  ')}` : `✓ ${name}`);
  failed ||= problems.length > 0;
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);

async function play(page, name) {
  const touch = !!setups[name].hasTouch;
  const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await page.goto(`${url}/?debug&speed=${process.env.SPEED ?? 6}&seed=5&${process.env.QUERY ?? ''}`);
  await page.waitForSelector('body.ready', { timeout: 60_000 });
  console.log(`${name}: ${await page.evaluate(() => window.ohHell.stage.backend)}`);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `shots/runs/${name}-title.png` });
  if (name === 'passplay') {
    await page.getByRole('button', { name: '3', exact: true }).click();
    await page.getByRole('group', { name: 'Player 2 is' }).getByText('Human').click();
  }
  await page.getByRole('button', { name: 'Deal the cards' }).click();

  const taken = new Set();
  const snap = async (key) => {
    if (taken.has(key)) return;
    taken.add(key);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `shots/runs/${name}-${key}.png` });
  };
  let idle = 0;
  for (;;) {
    const s = await page.evaluate(() => {
      const { table, view } = window.ohHell;
      const v = view();
      const choosing = table.playable && [...table.playable];
      return { round: v?.round + 1, trick: v?.trick.length, left: v?.hand.length, cards: v?.cards, forbidden: v?.forbiddenBid, at: choosing && table.pointFor(choosing[0]) };
    });
    const wantShots = shots.has(s.round);
    if (await page.getByRole('dialog', { name: 'Game over' }).isVisible()) {
      await snap('gameover');
      return;
    }
    const next = page.getByRole('dialog', { name: 'Round over' }).getByRole('button');
    const curtain = page.getByRole('button', { name: 'Show my cards' });
    const bid = page.locator('.bid:not([disabled])');
    idle++;
    if (await curtain.isVisible()) {
      if (wantShots) await snap(`${s.round}-curtain`);
      await curtain.click();
      idle = 0;
    } else if (await next.isVisible()) {
      if (wantShots) await snap(`${s.round}-over`);
      if (s.round >= until) return;
      await next.click();
      idle = 0;
    } else if (await bid.first().isVisible()) {
      if (wantShots) await snap(`${s.round}-bid`);
      await bid.nth(Math.min(Math.round(s.cards / setupsPlayers(name)), (await bid.count()) - 1)).click();
      idle = 0;
    } else if (s.at) {
      if (wantShots && s.trick >= 2) await snap(`${s.round}-play`);
      if (wantShots && s.left <= Math.ceil(s.cards / 2)) await snap(`${s.round}-later`);
      await press(s.at.x, s.at.y);
      if (touch) await press(s.at.x, s.at.y);
      idle = 0;
    }
    if (idle > 400) throw new Error(`Stuck in round ${s.round}`);
    await page.waitForTimeout(40);
  }
}

function setupsPlayers(name) {
  return name === 'passplay' ? 3 : 4;
}
