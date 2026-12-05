/** Fixed-cap variable-timestep loop on requestAnimationFrame. */
export class GameLoop {
  private last = 0;
  private handle = 0;
  private running = false;

  constructor(
    private readonly step: (dt: number) => void,
    private readonly maxDelta = 0.05,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(this.maxDelta, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.handle = requestAnimationFrame(tick);
    };
    this.handle = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.handle);
  }
}
