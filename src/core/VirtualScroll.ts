import { clamp01, damp } from './math';

/**
 * Damped virtual scroll over a fixed journey length.
 * Owns wheel / touch / keyboard input and produces:
 *  - `progress`  smoothed 0..1 position along the journey
 *  - `velocity`  signed progress-units/second (drives grain, shake, audio ducking)
 */
export class VirtualScroll {
  /** Virtual length of the whole journey in "pixels" of input. */
  private readonly length: number;
  private target = 0;
  private current = 0;
  private fling = 0; // touch momentum, px/s
  private lastY = 0;
  private lastMoveTime = 0;
  private touchVel = 0;
  private touching = false;
  private lambda: number;
  velocity = 0;
  enabled = false;

  constructor(el: HTMLElement, lengthPx: number, lambda = 3.4) {
    this.length = lengthPx;
    this.lambda = lambda;

    el.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      this.addDelta(e.deltaY * scale);
    }, { passive: false });

    el.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      this.touching = true;
      this.fling = 0;
      this.touchVel = 0;
      this.lastY = e.touches[0].clientY;
      this.lastMoveTime = performance.now();
    }, { passive: true });

    el.addEventListener('touchmove', (e) => {
      if (!this.enabled || !this.touching) return;
      e.preventDefault();
      const y = e.touches[0].clientY;
      const now = performance.now();
      const dy = this.lastY - y; // drag up = forward
      const dt = Math.max(now - this.lastMoveTime, 1) / 1000;
      this.touchVel = 0.8 * this.touchVel + 0.2 * (dy / dt);
      this.lastY = y;
      this.lastMoveTime = now;
      this.addDelta(dy * 2.2); // touch travel is short; amplify
    }, { passive: false });

    const endTouch = () => {
      if (!this.touching) return;
      this.touching = false;
      this.fling = this.touchVel * 2.2;
      this.touchVel = 0;
    };
    el.addEventListener('touchend', endTouch, { passive: true });
    el.addEventListener('touchcancel', endTouch, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const page = window.innerHeight;
      const map: Record<string, number> = {
        ArrowDown: 120, ArrowRight: 120, ArrowUp: -120, ArrowLeft: -120,
        PageDown: page, PageUp: -page, ' ': page * 0.9,
      };
      if (e.key in map) {
        e.preventDefault();
        this.addDelta(map[e.key]);
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.target = 0;
      } else if (e.key === 'End') {
        e.preventDefault();
        this.target = 1;
      }
    });
  }

  private addDelta(px: number): void {
    this.target = clamp01(this.target + px / this.length);
  }

  /** Ease to an absolute progress (chapter nav). */
  jumpTo(progress: number): void {
    this.fling = 0;
    this.target = clamp01(progress);
  }

  /** Hard-set position with no glide (deep links, audits). */
  snapTo(progress: number): void {
    this.fling = 0;
    this.target = this.current = clamp01(progress);
  }

  get progress(): number {
    return this.current;
  }

  get targetProgress(): number {
    return this.target;
  }

  update(dt: number): void {
    if (Math.abs(this.fling) > 1) {
      this.addDelta(this.fling * dt);
      this.fling *= Math.exp(-3.2 * dt); // friction
    } else {
      this.fling = 0;
    }
    const prev = this.current;
    this.current = damp(this.current, this.target, this.lambda, dt);
    this.velocity = dt > 0 ? (this.current - prev) / dt : 0;
  }
}
