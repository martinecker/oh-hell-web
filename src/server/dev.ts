import type { Server } from 'node:http';
import { chooseAction } from '../ai/ai';
import { randomSeed, Rng } from '../engine/rng';
import { serveOnline } from './online';
import { Rooms } from './rooms';

/** Online tables inside the development server, so that `npm run dev` is all it takes. */
export function attach(server: Server): void {
  const rng = new Rng(randomSeed());
  serveOnline(server, new Rooms(async (view, difficulty) => chooseAction(view, difficulty, rng)));
}
