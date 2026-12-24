import { parentPort } from 'node:worker_threads';
import { chooseAction, type Difficulty } from '../ai/ai';
import type { PlayerView } from '../engine/game';
import { randomSeed, Rng } from '../engine/rng';

const rng = new Rng(randomSeed());

parentPort!.on('message', ({ id, view, difficulty }: { id: number; view: PlayerView; difficulty: Difficulty }) => {
  parentPort!.postMessage({ id, action: chooseAction(view, difficulty, rng) });
});
