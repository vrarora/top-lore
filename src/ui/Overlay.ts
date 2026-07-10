import { PLAQUES, EPILOGUE } from '../data/lore';
import type { Plaque } from '../data/types';
import { window01 } from '../core/math';

interface Mounted {
  def: Plaque;
  el: HTMLElement;
  lastOpacity: number;
}

/**
 * Scroll-synced museum captions and the epilogue card.
 * DOM writes only happen when a plaque's visibility actually changes.
 */
export class Overlay {
  private plaques: Mounted[] = [];
  private epilogue: HTMLElement;
  private epilogueVisible = false;

  constructor(root: HTMLElement, onRestart: () => void) {
    for (const def of PLAQUES) {
      const el = document.createElement('div');
      el.className = 'plaque';
      el.dataset.align = def.align ?? 'left';
      let html = '';
      if (def.eyebrow) html += `<div class="plaque-eyebrow">${def.eyebrow}</div>`;
      if (def.title) html += `<div class="plaque-title">${def.title}</div>`;
      if (def.quote) html += `<div class="plaque-quote">${def.quote}</div>`;
      if (def.body) html += `<div class="plaque-body">${def.body}</div>`;
      if (def.cite) html += `<div class="plaque-cite">${def.cite}</div>`;
      el.innerHTML = html;
      el.style.visibility = 'hidden';
      root.appendChild(el);
      this.plaques.push({ def, el, lastOpacity: 0 });
    }

    this.epilogue = document.createElement('div');
    this.epilogue.id = 'epilogue';
    this.epilogue.innerHTML = `
      <div class="epilogue-inner">
        <div class="epilogue-title">${EPILOGUE.title}</div>
        <div class="epilogue-line">${EPILOGUE.line}</div>
        <button class="epilogue-btn" type="button">${EPILOGUE.action}</button>
        <div class="epilogue-credit">
          A FAN-MADE ARCHIVE — LORE BY TWENTY ONE PILOTS / DMAORG.INFO<br/>
          30-SECOND PREVIEWS COURTESY OF THE ITUNES SEARCH API
        </div>
      </div>
    `;
    root.appendChild(this.epilogue);
    this.epilogue.querySelector('.epilogue-btn')!.addEventListener('click', onRestart);
  }

  update(progress: number): void {
    for (const p of this.plaques) {
      const span = p.def.span ?? 0.016;
      const w = window01(progress, p.def.t - span, p.def.t + span, span * 0.55);
      if (Math.abs(w - p.lastOpacity) < 0.008) continue;
      p.lastOpacity = w;
      if (w <= 0.001) {
        p.el.style.visibility = 'hidden';
        p.el.style.opacity = '0';
      } else {
        p.el.style.visibility = 'visible';
        p.el.style.opacity = String(w);
        p.el.style.transform = `translateY(${(1 - w) * 16}px)`;
      }
    }

    const showEpilogue = progress > 0.988;
    if (showEpilogue !== this.epilogueVisible) {
      this.epilogueVisible = showEpilogue;
      this.epilogue.classList.toggle('visible', showEpilogue);
    }
  }
}
