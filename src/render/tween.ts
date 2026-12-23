export type Ease = (t: number) => number;

export const easeInOut: Ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut: Ease = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack: Ease = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

interface Job {
  start: number;
  duration: number;
  step: (t: number) => void;
  done: () => void;
}

/** The game clock: every animation and pause runs on it, so one factor speeds up everything. */
export class Clock {
  now = 0;
  speed = 1;
  paused = false;
  private jobs = new Set<Job>();

  update(dt: number): void {
    if (this.paused) return;
    this.now += dt * this.speed;
    for (const job of [...this.jobs]) {
      const t = job.duration <= 0 ? 1 : (this.now - job.start) / job.duration;
      if (t < 0) continue;
      job.step(Math.min(1, t));
      if (t >= 1) {
        this.jobs.delete(job);
        job.done();
      }
    }
  }

  /** Runs `step` with 0..1 over `duration` seconds. Resolves at the end, or when cancelled. */
  animate(duration: number, step: (t: number) => void, delay = 0): Promise<void> & { cancel(): void } {
    let job!: Job;
    const promise = new Promise<void>((done) => {
      job = { start: this.now + delay, duration, step, done };
      this.jobs.add(job);
    });
    return Object.assign(promise, {
      cancel: () => {
        if (this.jobs.delete(job)) job.done();
      },
    });
  }

  wait(seconds: number): Promise<void> {
    return this.animate(seconds, () => {});
  }
}
