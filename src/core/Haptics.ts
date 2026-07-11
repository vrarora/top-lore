/**
 * Haptic cues for the walk. Touch devices only; desktop is a silent no-op.
 *
 * Two drivers:
 *  - navigator.vibrate (Android Chrome), which honors full on/off patterns.
 *  - the iOS Safari 17.4+ native switch control, which emits one light
 *    system tick per toggle; patterns are approximated as spaced ticks.
 *
 * Every cue is a named beat of the story, not decoration. SAI deliberately
 * has none: the propaganda era is numb by design.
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
  enter: [16],
  turn: [12],
  heartbeat: [24, 110, 42],
  ignition: [10, 40, 18],
  crest: [10, 60, 34],
  torch: [8],
  knock: [26, 90, 26],
  snap: [44, 70, 16],
  seizing: [10, 34, 14, 34, 20, 34, 28, 34, 38],
  release: [8, 240, 8],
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
  { t: 0.905, cue: 'seizing' }, // the final seizing
  { t: 0.985, cue: 'release' }, // the breach opens
];

export class Haptics {
  private enabled: boolean;
  private canVibrate: boolean;
  private switchEl: HTMLInputElement | null = null;
  private lastFired = new Map<HapticCueName, number>();
  private lastProgress = 0;

  constructor(isTouch: boolean) {
    this.enabled = isTouch && typeof window !== 'undefined';
    this.canVibrate = this.enabled && 'vibrate' in navigator;
    if (this.enabled && !this.canVibrate) {
      // iOS: a hidden native switch; toggling it emits a system haptic tick
      try {
        const el = document.createElement('input');
        el.type = 'checkbox';
        el.setAttribute('switch', '');
        el.tabIndex = -1;
        el.setAttribute('aria-hidden', 'true');
        el.style.cssText = 'position:fixed;left:-120px;top:-120px;width:1px;height:1px;opacity:0;pointer-events:none;';
        document.body.appendChild(el);
        this.switchEl = el;
      } catch {
        this.switchEl = null;
      }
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
    for (const c of JOURNEY_CUES) {
      if (c.t > prev && c.t <= progress) this.cue(c.cue);
    }
  }

  private play(pattern: number[]): void {
    if (this.canVibrate) {
      try { navigator.vibrate(pattern); } catch { /* not critical */ }
      return;
    }
    if (!this.switchEl) return;
    // approximate: one tick at the start of each "on" segment
    let t = 0;
    for (let i = 0; i < pattern.length; i += 2) {
      window.setTimeout(() => { try { this.switchEl!.click(); } catch { /* ignore */ } }, t);
      t += pattern[i] + (pattern[i + 1] ?? 0);
    }
  }
}
