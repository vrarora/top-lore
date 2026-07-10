import * as THREE from 'three';
import type { ActDef } from '../data/types';
import { clamp01, lerp, smoothstep } from '../core/math';

interface Stop {
  t: number;
  bg: THREE.Color;
  fogNear: number;
  fogFar: number;
  ambient: THREE.Color;
  ambientIntensity: number;
  tint: THREE.Color;
  bloom: number;
  grain: number;
  accent: string;
  ink: string;
}

export interface AtmosphereState {
  bg: THREE.Color;
  fogNear: number;
  fogFar: number;
  ambient: THREE.Color;
  ambientIntensity: number;
  tint: THREE.Color;
  bloom: number;
  grain: number;
}

/**
 * Continuous color environment: samples palette stops by journey progress and
 * feeds fog, background, ambient light, post tint and the CSS accent.
 * Each act contributes two stops (entry plateau + exit plateau) so mid-act
 * is stable and boundaries blend across the fog.
 */
export class Atmosphere {
  private stops: Stop[] = [];
  readonly state: AtmosphereState = {
    bg: new THREE.Color(),
    fogNear: 4,
    fogFar: 60,
    ambient: new THREE.Color(),
    ambientIntensity: 1,
    tint: new THREE.Color(),
    bloom: 1,
    grain: 0.06,
  };
  /** Index of the act the camera is currently inside. */
  actIndex = 0;
  private lastAccent = '';
  private acts: ActDef[];

  constructor(acts: ActDef[]) {
    this.acts = acts;
    for (const act of acts) {
      const p = act.palette;
      const [a, b] = act.range;
      const inset = (b - a) * 0.22; // plateau margin
      const make = (t: number): Stop => ({
        t,
        bg: new THREE.Color(p.bg),
        fogNear: p.fogNear,
        fogFar: p.fogFar,
        ambient: new THREE.Color(p.ambient),
        ambientIntensity: p.ambientIntensity,
        tint: new THREE.Color(p.tint),
        bloom: p.bloom,
        grain: p.grain,
        accent: p.accent,
        ink: p.ink,
      });
      this.stops.push(make(a + inset), make(b - inset));
    }
    this.stops.sort((s1, s2) => s1.t - s2.t);
  }

  update(progress: number): void {
    const s = this.stops;
    const t = clamp01(progress);
    let i = 0;
    while (i < s.length - 1 && s[i + 1].t < t) i++;
    const a = s[i];
    const b = s[Math.min(i + 1, s.length - 1)];
    const span = Math.max(b.t - a.t, 1e-5);
    const k = smoothstep(0, 1, clamp01((t - a.t) / span));

    const st = this.state;
    st.bg.lerpColors(a.bg, b.bg, k);
    st.fogNear = lerp(a.fogNear, b.fogNear, k);
    st.fogFar = lerp(a.fogFar, b.fogFar, k);
    st.ambient.lerpColors(a.ambient, b.ambient, k);
    st.ambientIntensity = lerp(a.ambientIntensity, b.ambientIntensity, k);
    st.tint.lerpColors(a.tint, b.tint, k);
    st.bloom = lerp(a.bloom, b.bloom, k);
    st.grain = lerp(a.grain, b.grain, k);

    // Discrete act index + CSS accent handoff (cheap: only touch DOM on change).
    let idx = this.acts.length - 1;
    for (let j = 0; j < this.acts.length; j++) {
      if (t < this.acts[j].range[1]) { idx = j; break; }
    }
    this.actIndex = idx;
    const accent = this.acts[idx].palette.accent;
    if (accent !== this.lastAccent) {
      this.lastAccent = accent;
      const root = document.documentElement;
      root.style.setProperty('--accent', accent);
      root.style.setProperty('--ink', this.acts[idx].palette.ink);
      root.dataset.act = this.acts[idx].id;
    }
  }
}
