export type TickFn = (dt: number, elapsed: number) => void;

/** Single RAF loop. Delta is clamped so tab-switches don't explode simulations. */
export class Ticker {
  private fns: TickFn[] = [];
  private rafId = 0;
  private last = 0;
  private elapsed = 0;
  private running = false;

  add(fn: TickFn): void {
    this.fns.push(fn);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min((now - this.last) / 1000, 1 / 20);
      this.last = now;
      this.elapsed += dt;
      for (const fn of this.fns) fn(dt, this.elapsed);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }
}
