/**
 * Haptic cues for the walk. Touch devices only; desktop is a silent no-op.
 *
 * Two drivers:
 *  - navigator.vibrate (Android Chrome). Requires sticky user activation
 *    (granted by the ENTER tap) and segments of ~20ms or longer — most
 *    vibration motors cannot articulate less, which reads as "no haptics".
 *  - iOS Safari 17.4+: no vibrate API at all. Toggling a native switch
 *    control emits one light system tick; we click a label wrapping a hidden
 *    switch and approximate patterns as spaced ticks. Apple has tightened
 *    this loophole across releases, so it is best-effort by nature.
 *
 * Every cue is a named beat of the story, not decoration. SAI deliberately
 * has none: the propaganda era is numb by design.
 *
 * Debug on device: `window.__eiu.haptics.test()` fires every pattern in
 * sequence and reports the active driver.
 */

export type HapticCueName =
  | 'enter' // the file opens / TRY AGAIN: the cycle closes with the same touch
  | 'turn' // an era boundary passes
  | 'heartbeat' // Blurryface: it is standing right behind you
  | 'ignition' // the car catches fire; the first escape
  | 'crest' // the boot finds the top of the wall
  | 'torch' // the first torch of Trench
  | 'knock' // "Hello, Clancy."
  | 'snap' // Nico snaps the antlers
  | 'seizing' // the final seizing builds
  | 'release'; // the breach opens; let go

const PATTERNS: Record<HapticCueName, number[]> = {
  enter: [60],
  turn: [35],
  heartbeat: [55, 110, 80], // lub… dub
  ignition: [30, 55, 60],
  crest: [40, 75, 70],
  torch: [35],
  knock: [55, 95, 55],
  snap: [85, 70, 45],
  seizing: [30, 45, 38, 45, 48, 45, 60, 45, 85],
  release: [30, 260, 30],
};

export interface JourneyCue {
  /** Global progress at which the cue fires (forward crossings only). */
  t: number;
  cue: HapticCueName;
}

/** The score: where the story touches you. */
export const JOURNEY_CUES: JourneyCue[] = [
  { t: 0.13, cue: 'turn' }, // into the void room
  { t: 0.19, cue: 'heartbeat' }, // "My name's Blurryface"
  { t: 0.252, cue: 'ignition' }, // the burning car
  { t: 0.27, cue: 'turn' }, // into Dema
  { t: 0.417, cue: 'crest' }, // over the wall; east is up
  { t: 0.447, cue: 'torch' }, // the first torch answers
  { t: 0.57, cue: 'turn' }, // into the studio (then: nothing; SAI is numb)
  { t: 0.7, cue: 'turn' }, // onto the water
  { t: 0.828, cue: 'knock' }, // "Hello, Clancy."
  { t: 0.85, cue: 'turn' }, // into the tower
  { t: 0.878, cue: 'snap' }, // the antlers break
  { t: 0.897, cue: 'seizing' }, // the final seizing
  { t: 0.985, cue: 'release' }, // the breach opens
];

export class Haptics {
  private enabled: boolean;
  private canVibrate: boolean;
  private switchLabel: HTMLLabelElement | null = null;
  private lastFired = new Map<HapticCueName, number>();
  private lastProgress = 0;
  /** A pattern the browser refused outside a gesture — retried inside the next real touch. */
  private pendingPattern: number[] | null = null;
  /** On-device debug surface (#hdebug): shows driver + every play attempt. */
  debugEl: HTMLElement | null = null;
  private plays = 0;
  /** Which driver is live: 'vibrate' | 'switch' | 'none' (for debugging). */
  readonly driver: 'vibrate' | 'switch' | 'none';

  constructor(isTouch: boolean) {
    this.enabled = isTouch && typeof window !== 'undefined';
    this.canVibrate = this.enabled && 'vibrate' in navigator;
    if (this.canVibrate) {
      // Some Android browsers (Samsung Internet and friends) only honor
      // vibrate() while a touch is physically down. If a call is refused,
      // park the pattern and replay it inside the next real touch event.
      const flush = () => {
        if (!this.pendingPattern) return;
        const p = this.pendingPattern;
        this.pendingPattern = null;
        try { navigator.vibrate(p); } catch { /* not critical */ }
      };
      window.addEventListener('touchstart', flush, { passive: true });
      window.addEventListener('touchend', flush, { passive: true });
    }
    if (this.enabled && !this.canVibrate) {
      // iOS: a hidden native switch wrapped in a label; clicking the label
      // toggles the switch, which emits a system haptic tick (Safari 17.4+)
      try {
        const label = document.createElement('label');
        label.setAttribute('aria-hidden', 'true');
        label.style.cssText = 'position:fixed;left:-120px;top:-120px;width:1px;height:1px;overflow:hidden;opacity:0;';
        const el = document.createElement('input');
        el.type = 'checkbox';
        el.setAttribute('switch', '');
        el.tabIndex = -1;
        label.appendChild(el);
        document.body.appendChild(label);
        this.switchLabel = label;
      } catch {
        this.switchLabel = null;
      }
    }
    this.driver = !this.enabled ? 'none' : this.canVibrate ? 'vibrate' : this.switchLabel ? 'switch' : 'none';
  }

  /**
   * Call synchronously inside the first real tap (ENTER). Android requires
   * sticky user activation before vibrate calls are honored; firing the first
   * pulse inside the gesture guarantees the score is armed.
   */
  prime(): void {
    if (!this.enabled) return;
    if (this.canVibrate) {
      try { navigator.vibrate(PATTERNS.enter); } catch { /* not critical */ }
      this.lastFired.set('enter', performance.now());
    } else {
      this.cue('enter');
    }
  }

  /** Fire a named cue immediately (buttons, toggles). */
  cue(name: HapticCueName): void {
    if (!this.enabled) return;
    const now = performance.now();
    const last = this.lastFired.get(name) ?? -1e9;
    if (now - last < 1500) return; // never machine-gun a beat
    this.lastFired.set(name, now);
    this.play(PATTERNS[name]);
  }

  /**
   * Walk the score: fires every cue whose mark was crossed moving forward.
   * Rewinds (TRY AGAIN) re-arm the score silently.
   */
  update(progress: number): void {
    if (!this.enabled) return;
    const prev = this.lastProgress;
    this.lastProgress = progress;
    if (progress <= prev) return;
    // teleports and fast travel (nav dots, deep links) cross many marks in a
    // frame — swallow them silently instead of playing the whole drum solo
    if (progress - prev > 0.02) return;
    for (const c of JOURNEY_CUES) {
      if (c.t > prev && c.t <= progress) this.cue(c.cue);
    }
  }

  /** On-device debug: report the driver and run every pattern in sequence. */
  test(): string {
    let t = 0;
    for (const name of Object.keys(PATTERNS) as HapticCueName[]) {
      window.setTimeout(() => this.play(PATTERNS[name]), t);
      t += PATTERNS[name].reduce((s, v) => s + v, 0) + 700;
    }
    return `haptics driver: ${this.driver}`;
  }

  private play(pattern: number[]): void {
    if (this.canVibrate) {
      let ok = false;
      try { ok = navigator.vibrate(pattern); } catch { /* not critical */ }
      if (!ok) this.pendingPattern = pattern; // replay inside the next touch
      this.report(`vibrate [${pattern.join(',')}] -> ${ok}`);
      return;
    }
    if (!this.switchLabel) {
      this.report('no driver');
      return;
    }
    // approximate: one tick at the start of each "on" segment
    let t = 0;
    for (let i = 0; i < pattern.length; i += 2) {
      window.setTimeout(() => { try { this.switchLabel!.click(); } catch { /* ignore */ } }, t);
      t += pattern[i] + (pattern[i + 1] ?? 0);
    }
    this.report(`switch ticks x${Math.ceil(pattern.length / 2)}`);
  }

  private report(line: string): void {
    if (!this.debugEl) return;
    this.plays += 1;
    this.debugEl.textContent = `haptics: ${this.driver}\n#${this.plays} ${line}`;
  }
}
