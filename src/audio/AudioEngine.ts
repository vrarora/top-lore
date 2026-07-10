import { TRACKS } from '../data/tracks';

/**
 * Era soundtrack: one looping 30s preview per act, equal-power crossfaded as
 * the act changes, over a faint procedural wind bed. Unlocks synchronously
 * inside the Enter gesture (iOS requirement).
 */

/** Loops a buffer with an internal equal-power self-crossfade (previews end abruptly). */
class LoopingTrack {
  readonly gain: GainNode;
  private stopped = false;
  private timer: number | null = null;

  constructor(private ctx: AudioContext, private buffer: AudioBuffer, destination: AudioNode) {
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(destination);
    this.spawn();
  }

  private spawn(): void {
    if (this.stopped) return;
    const FADE = 1.6;
    const dur = this.buffer.duration;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    const env = this.ctx.createGain();
    const t0 = this.ctx.currentTime;
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(1, t0 + FADE);
    env.gain.setValueAtTime(1, t0 + dur - FADE);
    env.gain.linearRampToValueAtTime(0, t0 + dur - 0.05);
    src.connect(env).connect(this.gain);
    src.start(t0);
    src.stop(t0 + dur);
    // schedule the next instance to overlap by the fade width
    this.timer = window.setTimeout(() => this.spawn(), (dur - FADE) * 1000);
  }

  setLevel(v: number, smooth = 0.4): void {
    this.gain.gain.setTargetAtTime(v, this.ctx.currentTime, smooth);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== null) clearTimeout(this.timer);
  }
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private tracks = new Map<string, LoopingTrack>();
  private currentKey: string | null = null;
  private loading = new Set<string>();
  muted = false;
  unlocked = false;

  /** Must be called synchronously inside a user gesture. */
  unlock(): void {
    if (this.unlocked) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctor();
    void this.ctx.resume();
    this.master = this.ctx.createGain();
    this.master.gain.value = 1;
    this.master.connect(this.ctx.destination);
    this.unlocked = true;
    this.startWind();
  }

  /** Faint wind bed so the room is never silent while a track loads. */
  private startWind(): void {
    const ctx = this.ctx!;
    const seconds = 4;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish noise
      data[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    src.connect(filter).connect(g).connect(this.master!);
    src.start();
  }

  private async load(key: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(key)) return this.buffers.get(key)!;
    if (this.loading.has(key) || !this.ctx) return null;
    this.loading.add(key);
    try {
      const def = TRACKS[key];
      const res = await fetch(def.previewUrl);
      if (!res.ok) throw new Error(`preview fetch ${res.status}`);
      const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
      this.buffers.set(key, buf);
      return buf;
    } catch (err) {
      console.warn(`[audio] failed to load "${key}"`, err);
      return null;
    } finally {
      this.loading.delete(key);
    }
  }

  /** Preload everything quietly in the background. */
  prefetchAll(): void {
    if (!this.ctx) return;
    for (const key of Object.keys(TRACKS)) void this.load(key);
  }

  /** Crossfade to the act's track. Safe to call every frame. */
  setEra(key: string): void {
    if (!this.ctx || !this.unlocked || key === this.currentKey) return;
    this.currentKey = key;
    void this.play(key);
  }

  private async play(key: string): Promise<void> {
    const buffer = await this.load(key);
    // the era may have changed while decoding
    if (this.currentKey !== key || !buffer || !this.ctx || !this.master) return;
    if (!this.tracks.has(key)) {
      this.tracks.set(key, new LoopingTrack(this.ctx, buffer, this.master));
    }
    for (const [k, t] of this.tracks) {
      t.setLevel(k === key ? 0.85 : 0, k === key ? 0.7 : 0.5);
    }
    // retire fully-faded tracks after the fade completes
    window.setTimeout(() => {
      for (const [k, t] of [...this.tracks]) {
        if (k !== this.currentKey) {
          t.stop();
          this.tracks.delete(k);
        }
      }
    }, 4000);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.15);
    }
  }
}
