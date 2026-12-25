/**
 * Two browsers play each other online through real clicks and taps: one opens
 * a table, the other follows the link, and reloads in the middle of the game.
 *
 *   node scripts/online.mjs
 *
 * Takes URL, CHANNEL, ROUNDS, SPEED and QUERY from the environment like play.mjs.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = (process.env.URL ?? 'http://localhost:5173').replace(/\/$/, '');
const until = Number(process.env.ROUNDS ?? 10);
const query = `debug&speed=${process.env.SPEED ?? 6}&${process.env.QUERY ?? ''}`;
mkdirSync('shots/runs', { recursive: true });

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'msedge', args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] });
const problems = [];
const open = async (name, options) => {
  const page = await (await browser.newContext(options)).newPage();
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
  return { name, page, touch: !!options.hasTouch };
};
const snap = (p, key) => p.page.screenshot({ path: `shots/runs/online-${p.name}-${key}.png` });
const button = (p, name) => p.page.getByRole('button', { name, exact: true });
const ready = (p) => p.page.waitForSelector('body.ready', { state: 'attached', timeout: 60_000 });

try {
  const host = await open('host', { viewport: { width: 1280, height: 800 } });
  const guest = await open('guest', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await Promise.all([host.page.goto(`${url}/?${query}`), guest.page.goto(`${url}/?${query}`)]);
  await Promise.all([ready(host), ready(guest)]);
  await snap(guest, 'title');

  await button(host, 'Play online').click();
  await host.page.getByLabel('Your name').fill('Martha');
  await snap(host, 'open');
  await button(host, 'Get the link').click();
  const code = (await host.page.getByLabel('Invitation link').inputValue()).split('#')[1];
  await guest.page.goto(`${url}/?${query}#${code}`);
  await guest.page.getByLabel('Your name').fill('Joe');
  await snap(guest, 'invited');
  await button(guest, 'Take a seat').click();
  await guest.page.getByText('Waiting for Martha to deal').waitFor();
  await host.page.locator('.seat-name', { hasText: 'Joe' }).waitFor();
  await host.page.waitForTimeout(400);
  await Promise.all([snap(host, 'lobby'), snap(guest, 'lobby')]);
  await button(host, 'Deal the cards').click();

  const results = await Promise.all([play(host), play(guest)]);
  if (JSON.stringify(results[0]) !== JSON.stringify(results[1])) problems.push(`The scores differ: ${JSON.stringify(results)}`);
  console.log(`Played ${results[0].length} rounds`);
} catch (e) {
  problems.push(e.message);
}
await browser.close();
console.log(problems.length ? `✗ online\n  ${problems.join('\n  ')}` : '✓ online');
process.exit(problems.length ? 1 : 0);

async function play(p) {
  const { page, touch } = p;
  const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  let last = Date.now();
  let reloaded = false;
  const taken = new Set();
  for (;;) {
    const s = await page.evaluate(() => {
      const v = window.ohHell?.view();
      const choosing = v && window.ohHell.table.playable && [...window.ohHell.table.playable];
      return v && { round: v.round + 1, phase: v.phase, trick: v.trick.length, cards: v.cards, results: v.results, at: choosing && window.ohHell.table.pointFor(choosing[0]) };
    });
    const over = page.getByRole('dialog', { name: 'Game over' });
    const next = page.getByRole('dialog', { name: 'Round over' }).getByRole('button');
    const bid = page.locator('.bid:not([disabled])');
    if (await over.isVisible()) return await snap(p, 'gameover'), s.results;
    if (s?.phase === 'roundOver' && s.round >= until && (await next.isVisible())) return s.results;
    if (touch && !reloaded && s?.round === 2 && s.phase === 'playing') {
      reloaded = true;
      await page.reload();
      await ready(p);
      last = Date.now();
      continue;
    }
    const act = async (what) => {
      last = Date.now();
      await what().catch((e) => { if (!/detached|Timeout/.test(e.message)) throw e; });
    };
    if (await next.isVisible()) await act(() => next.click({ timeout: 1000 }));
    else if (await bid.first().isVisible()) await act(async () => bid.nth(Math.min(Math.round(s.cards / 4), (await bid.count()) - 1)).click({ timeout: 1000 }));
    else if (s?.at) {
      if (s.round >= 3 && s.trick && !taken.has('play')) await snap(p, 'play'), taken.add('play');
      await act(async () => {
        await press(s.at.x, s.at.y);
        if (touch) await press(s.at.x, s.at.y);
      });
    } else if (Date.now() - last > 45_000) {
      await snap(p, 'stuck');
      throw new Error(`${p.name} is stuck in round ${s?.round}`);
    }
    await page.waitForTimeout(50);
  }
}
