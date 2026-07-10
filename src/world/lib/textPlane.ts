import * as THREE from 'three';
import { makeFlat } from './sketch';

export interface TextPlaneOptions {
  text: string;
  /** CSS font string, e.g. `900 220px 'Archivo'`. Font must be loaded. */
  font: string;
  color: string;
  /** World height of the resulting plane. */
  worldHeight: number;
  letterSpacing?: number;
  opacity?: number;
  /** Stretch applied via canvas transform (Archivo variable width isn't
   * available to canvas, so wide titles are scaled). */
  stretchX?: number;
  emissive?: boolean;
}

/**
 * Monumental text drawn to canvas and hung as a flat. Used for era titles
 * floating in the fog — crisp, fog-faded, part of the world.
 */
export function makeTextPlane(opts: TextPlaneOptions): THREE.Mesh {
  const pad = 64;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = opts.font;
  const ls = opts.letterSpacing ?? 0;
  let width = 0;
  for (const ch of opts.text) width += probe.measureText(ch).width + ls;
  width = Math.max(width - ls, 10);
  const metrics = probe.measureText(opts.text);
  const ascent = metrics.actualBoundingBoxAscent || 160;
  const descent = metrics.actualBoundingBoxDescent || 40;
  const height = ascent + descent;

  const stretch = opts.stretchX ?? 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((width + pad * 2) * stretch);
  canvas.height = Math.ceil(height + pad * 2);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(stretch, 1);
  ctx.font = opts.font;
  ctx.fillStyle = opts.color;
  ctx.textBaseline = 'alphabetic';
  let x = pad;
  for (const ch of opts.text) {
    ctx.fillText(ch, x, pad + ascent);
    x += probe.measureText(ch).width + ls;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const aspect = canvas.width / canvas.height;
  const h = opts.worldHeight;
  return makeFlat(tex, h * aspect, h, { opacity: opts.opacity ?? 1, emissive: opts.emissive });
}

/** Await the fonts the world text needs before building. */
export async function loadWorldFonts(): Promise<void> {
  const probes = [
    "900 100px 'Archivo'",
    "400 100px 'Saira Stencil One'",
    "400 100px 'Special Elite'",
    "400 100px 'IBM Plex Mono'",
  ];
  await Promise.all(probes.map((f) => document.fonts.load(f)));
}
