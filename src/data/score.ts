/**
 * The score: which song carries each stretch of the walk. Cues are global
 * journey progress; each track holds until the next cue. Every cue is placed
 * against a story beat, not an act boundary — the music turns when the story
 * turns.
 *
 * The frame: the walk opens on "Truce" era promises and closes on
 * "Intentions" — which is "Truce" reversed. You hear the cycle close.
 */

export interface ScoreCue {
  /** Global progress at which this track takes over. */
  t: number;
  track: string;
}

export const SCORE: ScoreCue[] = [
  // ---- 01 VESSEL — the basement
  { t: 0.0, track: 'holding-on-to-you' }, // songs about staying alive
  { t: 0.062, track: 'truce' }, // the first era's promise (returns, reversed, at the end)
  // ---- 02 BLURRYFACE — the character
  { t: 0.13, track: 'stressed-out' }, // "my name's Blurryface"
  { t: 0.205, track: 'heavydirtysoul' }, // the burning car; the first escape
  // ---- 03 DEMA — the walled city
  { t: 0.27, track: 'nico-and-the-niners' }, // the gate; the niners
  { t: 0.332, track: 'morph' }, // the journals; Nico named
  { t: 0.383, track: 'bandito' }, // "go lower, and wait for the torches"
  // ---- 04 TRENCH — over the wall
  { t: 0.42, track: 'jumpsuit' }, // the crest; cover me
  { t: 0.505, track: 'leave-the-city' }, // the vultures; the recapture
  // ---- 05 SCALED AND ICY — the broadcast
  { t: 0.57, track: 'good-day' }, // impossible cheerfulness
  { t: 0.632, track: 'saturday' }, // Trash attacks the submarine
  // ---- 06 CLANCY — the return
  { t: 0.7, track: 'overcompensate' }, // "welcome back to Trench"
  { t: 0.768, track: 'paladin-strait' }, // the crossing; "Hello, Clancy."
  // ---- 07 BREACH — the finale
  { t: 0.85, track: 'city-walls' }, // the assault on the tower
  { t: 0.9, track: 'drum-show' }, // the merge; the Torchbearer's drums
  { t: 0.948, track: 'intentions' }, // "Truce" in reverse; the cycle closes
];

/** The track that should be sounding at this point of the walk. */
export function trackAt(progress: number): string {
  let key = SCORE[0].track;
  for (const cue of SCORE) {
    if (progress >= cue.t) key = cue.track;
    else break;
  }
  return key;
}

/** Cue order index for a track key (for prefetch lookahead). */
export function scoreIndexAt(progress: number): number {
  let idx = 0;
  for (let i = 0; i < SCORE.length; i++) {
    if (progress >= SCORE[i].t) idx = i;
    else break;
  }
  return idx;
}
