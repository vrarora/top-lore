/**
 * The entry gate: a Dema violation-file that resolves into the title.
 * The ENTER press doubles as the audio unlock gesture (iOS requirement),
 * so consent, preloading and the title card are one beat.
 */
export class Preloader {
  private el: HTMLElement;
  private fill!: HTMLElement;
  private status!: HTMLElement;
  private enterBtn!: HTMLButtonElement;
  private muteLink!: HTMLButtonElement;
  private displayed = 0;
  private target = 0;
  private raf = 0;

  constructor() {
    this.el = document.getElementById('preloader')!;
    this.el.innerHTML = `
      <div class="pre-inner">
        <div class="pre-file">SACRED MUNICIPALITY OF DEMA · FILE 15398642_14</div>
        <h1 class="pre-title" aria-label="EAST IS UP"></h1>
        <p class="pre-sub">A walk through the complete Twenty One Pilots lore:<br/>Blurryface to Breach, 2015–2025.</p>
        <p class="pre-violation">you are in violation. th<span class="cap">E</span>y mustn’t know you were here.</p>
        <div class="pre-progress"><div class="fill"></div></div>
        <div class="pre-status">LOCATING BREACH…</div>
        <button class="pre-enter" type="button">ENTER THE ARCHIVE</button>
        <button class="pre-mute-link" type="button">enter in silence</button>
      </div>
      <div class="pre-foot">HEADPHONES RECOMMENDED · SCROLL TO WALK</div>
    `;
    // per-glyph title reveal
    const title = this.el.querySelector('.pre-title')!;
    const words: Array<[string, boolean]> = [['EAST', false], ['IS', false], ['UP', true]];
    let delay = 0.25;
    words.forEach(([word, isUp], wi) => {
      const w = document.createElement('span');
      w.className = 'word' + (isUp ? ' up' : '');
      for (const ch of word) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = ch;
        s.style.animationDelay = `${delay}s`;
        delay += 0.055;
        w.appendChild(s);
      }
      title.appendChild(w);
      if (wi < words.length - 1) title.appendChild(document.createTextNode(' '));
    });

    this.fill = this.el.querySelector('.fill')!;
    this.status = this.el.querySelector('.pre-status')!;
    this.enterBtn = this.el.querySelector('.pre-enter')!;
    this.muteLink = this.el.querySelector('.pre-mute-link')!;

    const tick = () => {
      this.displayed += (this.target - this.displayed) * 0.08;
      this.fill.style.transform = `scaleX(${Math.min(this.displayed, 1)})`;
      if (this.displayed < 0.999) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  setProgress(p: number, label: string): void {
    this.target = p;
    this.status.textContent = label;
  }

  /**
   * Resolves with `muted` choice once the visitor enters. `onGesture` runs
   * synchronously inside the click itself — audio unlock and the haptic
   * prime must happen there, not after the promise settles.
   */
  ready(onGesture?: () => void): Promise<{ muted: boolean }> {
    this.target = 1;
    this.status.textContent = 'BREACH LOCATED · EAST IS UP';
    this.enterBtn.classList.add('ready');
    this.muteLink.classList.add('ready');
    return new Promise((resolve) => {
      this.enterBtn.addEventListener('click', () => { onGesture?.(); resolve({ muted: false }); }, { once: true });
      this.muteLink.addEventListener('click', () => { onGesture?.(); resolve({ muted: true }); }, { once: true });
    });
  }

  hide(): void {
    cancelAnimationFrame(this.raf);
    this.el.classList.add('hidden');
    window.setTimeout(() => this.el.remove(), 1400);
  }
}
