import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import type { Action } from '../engine/game';
import { serveFiles } from './files';
import { serveOnline } from './online';
import { Rooms, type Think } from './rooms';

/*
 * The game server: hands out the built game and runs the online tables.
 *   PORT        where to listen, 8080 by default
 *   PUBLIC_URL  the address for invitations, if it differs from the one in the browser
 *   DATA_DIR    where running games are kept, so that they survive a restart. Unset: nowhere
 */
const port = Number(process.env.PORT ?? 8080);
const publicUrl = process.env.PUBLIC_URL?.trim() || null;
const dataDir = process.env.DATA_DIR?.trim();
const store = dataDir ? join(dataDir, 'rooms.json') : null;

let saveTimer: NodeJS.Timeout | undefined;
const save = () => {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (!store) return;
  try {
    // Written next to the real file first: a crash half way must not cost the games.
    writeFileSync(`${store}.new`, JSON.stringify(rooms.save()), { mode: 0o600 });
    renameSync(`${store}.new`, store);
  } catch (e) {
    console.error('Could not save the running games:', (e as Error).message);
  }
};

const rooms = new Rooms(thinkElsewhere(), () => {
  if (store) saveTimer ??= setTimeout(save, 1000);
});

if (store) {
  mkdirSync(dataDir!, { recursive: true });
  try {
    rooms.load(JSON.parse(readFileSync(store, 'utf8')));
    console.log(`Picked up ${rooms.size} running games`);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') console.error('Could not read the saved games:', (e as Error).message);
  }
}

const server = createServer(serveFiles(fileURLToPath(new URL('../dist', import.meta.url))));
const stop = serveOnline(server, rooms, publicUrl);
server.listen(port, () => console.log(`Oh Hell is on http://localhost:${port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    save();
    stop();
    server.close();
    process.exit(0);
  });
}

/** Runs the AI in a thread of its own, so that one table's thinking does not hold up the others. */
function thinkElsewhere(): Think {
  type Job = { done: (a: Action) => void; failed: (e: Error) => void };
  const jobs = new Map<number, Job>();
  let nextId = 0;
  let worker: Worker | null = null;
  const start = () => {
    const w = new Worker(new URL('./aiThread.js', import.meta.url));
    w.on('message', ({ id, action }: { id: number; action: Action }) => {
      jobs.get(id)?.done(action);
      jobs.delete(id);
    });
    w.on('error', (e: Error) => {
      console.error('The AI thread failed:', e.message);
      worker = null;
      for (const job of jobs.values()) job.failed(e);
      jobs.clear();
    });
    return w;
  };
  return (view, difficulty) =>
    new Promise((done, failed) => {
      const id = nextId++;
      jobs.set(id, { done, failed });
      (worker ??= start()).postMessage({ id, view, difficulty });
    });
}
