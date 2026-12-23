import type { PlayerView } from '../engine/game';
import { Rng, randomSeed } from '../engine/rng';
import { chooseAction, type Difficulty } from './ai';

const rng = new Rng(randomSeed());

self.onmessage = (e: MessageEvent<{ id: number; view: PlayerView; difficulty: Difficulty }>) => {
  const { id, view, difficulty } = e.data;
  self.postMessage({ id, action: chooseAction(view, difficulty, rng) });
};
