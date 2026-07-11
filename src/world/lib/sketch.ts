import * as THREE from 'three';

/**
 * Hand-drawn texture toolkit. Everything monumental in the archive is flat
 * art — charcoal/ink strokes with jitter and grain, drawn to canvas at build
 * time and hung in the fog like the Kid A Mnesia flats. No image assets;
 * every mark is made here.
 */

export interface Sketch {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  size: number;
}

let seed = 7;
/** Deterministic PRNG so rebuilds look identical between sessions. */
export const rand = (): number => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
export const randRange = (a: number, b: number): number => a + rand() * (b - a);

export function makeSketch(size = 1024, alpha = true): Sketch {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { alpha })!;
  return { canvas, ctx, size };
}

/** Multi-pass jittered stroke — reads as charcoal, not vector. */
export function roughStroke(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  color: string,
  width: number,
  passes = 3,
  jitter = 3,
): void {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let p = 0; p < passes; p++) {
    ctx.lineWidth = width * randRange(0.55, 1.0);
    ctx.globalAlpha = randRange(0.25, 0.6);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      const jx = x + randRange(-jitter, jitter);
      const jy = y + randRange(-jitter, jitter);
      if (i === 0) ctx.moveTo(jx, jy);
      else ctx.lineTo(jx, jy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function roughCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  width: number,
  passes = 4,
  jitter = 4,
): void {
  const pts: [number, number][] = [];
  const n = 48;
  const phase = rand() * Math.PI * 2;
  for (let i = 0; i <= n; i++) {
    const a = phase + (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  roughStroke(ctx, pts, color, width, passes, jitter);
}

/** Scribble-fill a polygonal region with directional hatching. */
export function hatchFill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  gap = 9,
  angle = -0.6,
  lineWidth = 3,
): void {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  const d = Math.hypot(w, h);
  for (let yy = -d / 2; yy < d / 2; yy += gap * randRange(0.7, 1.3)) {
    roughStroke(
      ctx,
      [
        [-d / 2 + randRange(-8, 8), yy],
        [d / 2 + randRange(-8, 8), yy + randRange(-4, 4)],
      ],
      color,
      lineWidth,
      1,
      2,
    );
  }
  ctx.restore();
}

/** Speckle grain over the whole canvas (paper/charcoal dust). */
export function grain(ctx: CanvasRenderingContext2D, size: number, amount = 900, color = '#000', maxAlpha = 0.08): void {
  for (let i = 0; i < amount; i++) {
    ctx.globalAlpha = rand() * maxAlpha;
    ctx.fillStyle = color;
    const s = randRange(0.5, 2.2);
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }
  ctx.globalAlpha = 1;
}

export function toTexture(sk: Sketch): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(sk.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Radial glow sprite: hot core, fast falloff, long faint skirt. The falloff
 * curve is what separates "light source" from "bokeh blob" — the old fat
 * gradient read as out-of-focus slop.
 */
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', _outer = 'rgba(255,255,255,0)', size = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const rgb = inner.match(/rgba?\(([^)]+)\)/)?.[1].split(',').slice(0, 3).join(',') ?? '255,255,255';
  const stop = (a: number) => `rgba(${rgb},${a})`;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, stop(1));
  g.addColorStop(0.08, stop(0.9));
  g.addColorStop(0.2, stop(0.42));
  g.addColorStop(0.4, stop(0.13));
  g.addColorStop(0.7, stop(0.03));
  g.addColorStop(1.0, stop(0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A monumental flat: double-sided, fog-respecting, unlit plane carrying a
 * sketch texture. The core Kid A Mnesia move.
 */
export function makeFlat(
  tex: THREE.Texture,
  width: number,
  height: number,
  opts: { opacity?: number; emissive?: boolean } = {},
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: opts.opacity ?? 1,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: true,
    toneMapped: !opts.emissive,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.renderOrder = 2;
  return mesh;
}
