import { ACTS } from '../data/acts';

/** Chapter dots — vertical on desktop, horizontal on touch. */
export class Nav {
  private dots: HTMLButtonElement[] = [];
  private lastActive = -1;

  constructor(onJump: (progress: number) => void) {
    const nav = document.getElementById('nav')!;
    nav.hidden = false;
    ACTS.forEach((act) => {
      const b = document.createElement('button');
      b.className = 'nav-dot';
      b.setAttribute('aria-label', `Act ${act.num}: ${act.title}`);
      const label = document.createElement('span');
      label.className = 'nav-label';
      label.textContent = `${act.num} ${act.title}`;
      b.appendChild(label);
      b.addEventListener('click', () => onJump(act.range[0] + 0.012));
      nav.appendChild(b);
      this.dots.push(b);
    });
  }

  update(actIndex: number): void {
    if (actIndex === this.lastActive) return;
    this.lastActive = actIndex;
    this.dots.forEach((d, i) => d.classList.toggle('active', i === actIndex));
  }
}
