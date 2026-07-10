import { damp } from '../core/math';

/** Accent dot + lagging ring; grows over interactive elements. Desktop only. */
export class Cursor {
  private dot: HTMLElement | null = null;
  private ring: HTMLElement | null = null;
  private x = innerWidth / 2;
  private y = innerHeight / 2;
  private rx = this.x;
  private ry = this.y;
  private seen = false;

  constructor() {
    if (!matchMedia('(pointer: fine)').matches) return;
    this.dot = document.createElement('div');
    this.dot.id = 'cursor-dot';
    this.ring = document.createElement('div');
    this.ring.id = 'cursor-ring';
    this.dot.style.opacity = '0';
    this.ring.style.opacity = '0';
    document.body.append(this.dot, this.ring);

    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.x = e.clientX;
      this.y = e.clientY;
      if (!this.seen) {
        this.seen = true;
        this.dot!.style.opacity = '1';
        this.ring!.style.opacity = '1';
      }
      const hovering = !!(e.target as HTMLElement).closest('button, a');
      document.body.classList.toggle('cursor-hover', hovering);
    });
  }

  update(dt: number): void {
    if (!this.dot || !this.ring) return;
    this.rx = damp(this.rx, this.x, 14, dt);
    this.ry = damp(this.ry, this.y, 14, dt);
    this.dot.style.transform = `translate(${this.x}px, ${this.y}px)`;
    this.ring.style.transform = `translate(${this.rx}px, ${this.ry}px)`;
  }
}
