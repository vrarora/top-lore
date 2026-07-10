export interface ActPalette {
  /** Scene background / fog color (hex). */
  bg: string;
  /** Fog near/far distances at this act. */
  fogNear: number;
  fogFar: number;
  /** Hemisphere/ambient light tint. */
  ambient: string;
  ambientIntensity: number;
  /** UI accent for this act (CSS var --accent, plaque rules, nav). */
  accent: string;
  /** UI ink (text) color for overlay readability against this act's bg. */
  ink: string;
  /** Post-processing grade tint (multiplied subtly into final image). */
  tint: string;
  /** Bloom intensity multiplier for this act. */
  bloom: number;
  /** Film grain amount 0..1. */
  grain: number;
}

export interface Plaque {
  /** Global progress at which the plaque is centered. */
  t: number;
  /** Small mono eyebrow, e.g. "DMAORG.INFO // UNANNOUNCED". */
  eyebrow?: string;
  /** Title line (era typography). */
  title?: string;
  /** Body copy. */
  body?: string;
  /** Verbatim quote styling (typewriter). */
  quote?: string;
  /** Quote attribution. */
  cite?: string;
  /** Visual width of the progress window this plaque stays visible for. */
  span?: number;
  /** Horizontal anchor on desktop. */
  align?: 'left' | 'right' | 'center';
}

export interface ActDef {
  id: string;
  /** Chapter numeral shown in nav, e.g. "01". */
  num: string;
  title: string;
  /** Years, e.g. "2015 — 2017". */
  era: string;
  /** Global progress range [start, end]. */
  range: [number, number];
  palette: ActPalette;
  /** iTunes track key (see data/tracks.ts) to play during this act. */
  track: string;
  plaques: Plaque[];
}
