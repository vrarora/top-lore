export interface QualityProfile {
  /** Renderer pixel ratio cap. */
  dpr: number;
  /** Coarse pointer (touch-first) device. */
  isTouch: boolean;
  /** User prefers reduced motion — tone down parallax/shake, keep scroll functional. */
  reducedMotion: boolean;
  /** Enable heavier post-processing (bloom, chromatic aberration). */
  heavyPost: boolean;
}

export function detectQuality(): QualityProfile {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 2 : 2);
  // Heuristic: small screens or low core counts get the lighter post chain.
  const cores = navigator.hardwareConcurrency ?? 4;
  const heavyPost = !isTouch || (cores >= 6 && Math.min(screen.width, screen.height) >= 390);
  return { dpr, isTouch, reducedMotion, heavyPost };
}
