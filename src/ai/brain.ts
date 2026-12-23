import type { Action, PlayerView } from '../engine/game';
import { Rng, randomSeed } from '../engine/rng';
import { chooseAction, type Difficulty } from './ai';

type Reply = { id: number; action: Action };

/** Runs the AI off the main thread so thinking never drops a frame. */
export class Brain {
  private worker: Worker | null = null;
  private nextId = 0;
  private waiting = new Map<number, { view: PlayerView; difficulty: Difficulty; done: (a: Action) => void }>();
  private rng = new Rng(randomSeed());

  constructor() {
    try {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<Reply>) => {
        this.waiting.get(e.data.id)?.done(e.data.action);
        this.waiting.delete(e.data.id);
      };
      this.worker.onerror = () => this.fallBack();
    } catch {
      this.worker = null;
    }
  }

  think(view: PlayerView, difficulty: Difficulty): Promise<Action> {
    if (!this.worker) return Promise.resolve(chooseAction(view, difficulty, this.rng));
    return new Promise((done) => {
      const id = this.nextId++;
      this.waiting.set(id, { view, difficulty, done });
      this.worker!.postMessage({ id, view, difficulty });
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }

  private fallBack(): void {
    this.worker?.terminate();
    this.worker = null;
    for (const w of this.waiting.values()) w.done(chooseAction(w.view, w.difficulty, this.rng));
    this.waiting.clear();
  }
}
