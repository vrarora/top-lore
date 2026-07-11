import { TRACKS } from '../data/tracks';

/** Top chrome: wordmark + sound toggle; bottom-left: the era's track credit. */
export class Hud {
  private hud: HTMLElement;
  private toggle: HTMLButtonElement;
  private credit: HTMLElement;
  private hint: HTMLElement;
  private lastTrack = '';
  private hintDismissed = false;

  constructor(onToggleMute: (muted: boolean) => void, startMuted: boolean) {
    this.hud = document.getElementById('hud')!;
    this.hud.hidden = false;
    this.toggle = document.getElementById('audio-toggle') as HTMLButtonElement;
    this.toggle.innerHTML = `<span class="bars" aria-hidden="true"><span></span><span></span><span></span></span>`;
    this.toggle.setAttribute('aria-pressed', String(startMuted));
    this.toggle.addEventListener('click', () => {
      const muted = this.toggle.getAttribute('aria-pressed') !== 'true';
      this.toggle.setAttribute('aria-pressed', String(muted));
      onToggleMute(muted);
    });

    this.credit = document.createElement('div');
    this.credit.id = 'track-credit';
    document.getElementById('app')!.appendChild(this.credit);

    this.hint = document.createElement('div');
    this.hint.id = 'scroll-hint';
    this.hint.innerHTML = `<div class="wheel"></div><div>SCROLL TO WALK</div>`;
    document.getElementById('app')!.appendChild(this.hint);
  }

  reveal(): void {
    this.hud.classList.add('visible');
    const nav = document.getElementById('nav');
    if (nav) nav.classList.add('visible');
    window.setTimeout(() => {
      if (!this.hintDismissed) this.hint.classList.add('visible');
    }, 1600);
  }

  dismissHint(): void {
    if (this.hintDismissed) return;
    this.hintDismissed = true;
    this.hint.classList.remove('visible');
  }

  /** The credit follows the score, not the act: it names whatever is sounding. */
  update(trackKey: string): void {
    if (trackKey === this.lastTrack) return;
    this.lastTrack = trackKey;
    const track = TRACKS[trackKey];
    if (!track) return;
    this.credit.classList.remove('visible');
    window.setTimeout(() => {
      this.credit.innerHTML = `<span class="note">♪</span>${track.title} · ${track.album}`;
      this.credit.classList.add('visible');
    }, 350);
  }
}
