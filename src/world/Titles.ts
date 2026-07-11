import * as THREE from 'three';
import { ACTS } from '../data/acts';
import { makeTextPlane } from './lib/textPlane';
import type { CameraRig } from './CameraRig';

interface TitleStyle {
  font: string;
  color: string;
  letterSpacing: number;
  stretchX?: number;
  strike?: boolean;
  shadow?: { color: string; x: number; y: number };
  jitter?: number;
  height: number;
}

/** Each era's monumental title, set in that era's typographic voice. */
const STYLES: Record<string, TitleStyle> = {
  vessel: {
    font: "300 220px 'Archivo'",
    color: '#33383f',
    letterSpacing: 68,
    height: 2.2,
  },
  blurryface: {
    font: "200 220px 'Archivo'",
    color: '#df2a2a',
    letterSpacing: 84,
    strike: true,
    height: 2.0,
  },
  dema: {
    font: "500 220px 'IBM Plex Mono'",
    color: '#c3ccd8',
    letterSpacing: 120,
    height: 2.4,
  },
  trench: {
    font: "400 220px 'Saira Stencil One'",
    color: '#fce300',
    letterSpacing: 40,
    height: 2.6,
  },
  sai: {
    font: "800 220px 'Archivo'",
    color: '#e26a9d',
    letterSpacing: 18,
    shadow: { color: '#fdf5e6', x: 10, y: 10 },
    height: 1.9,
  },
  clancy: {
    font: "400 220px 'Special Elite'",
    color: '#e3242b',
    letterSpacing: 30,
    height: 2.3,
  },
  breach: {
    font: "900 220px 'Archivo'",
    color: '#dc2422',
    letterSpacing: 26,
    jitter: 9,
    height: 2.6,
  },
};

/**
 * Hangs a monumental era title + a small dateline in the fog near the start
 * of each act, off-axis so the camera drifts past it like signage in a
 * museum atrium.
 */
export function buildTitles(scene: THREE.Scene, rig: CameraRig): void {
  const tmp = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  for (const act of ACTS) {
    const style = STYLES[act.id];
    if (!style) continue;
    const [a, b] = act.range;
    // Trench's title hangs deeper in the valley — the crest belongs to the
    // "EAST IS UP" margin note and the torch vista.
    const inset = act.id === 'trench' ? 0.22 : 0.09;
    const t = a + (b - a) * inset;
    rig.getPointAt(t, tmp);
    rig.getPointAt(Math.min(t + 0.02, 1), ahead);

    const title = makeTextPlane({
      text: act.title,
      font: style.font,
      color: style.color,
      worldHeight: style.height,
      letterSpacing: style.letterSpacing,
      stretchX: style.stretchX,
      strike: style.strike,
      shadow: style.shadow,
      jitter: style.jitter,
      opacity: 0.98,
    });
    const side = ACTS.indexOf(act) % 2 === 0 ? 1 : -1;
    if (act.id === 'breach') {
      // the last title burns above the city itself: the name of the act is
      // the verdict over Dema, read from the whole crossing
      rig.getPointAt(a + (b - a) * 0.3, tmp);
      title.position.set(tmp.x, 27, tmp.z - 16);
      title.lookAt(tmp.x, 2, tmp.z + 60);
      scene.add(title);
      continue;
    }
    title.position.set(tmp.x + side * 3.6, tmp.y + 1.9, tmp.z - 9);
    title.lookAt(tmp.x, tmp.y + 1.2, tmp.z + 4);
    scene.add(title);

    const dateline = makeTextPlane({
      text: `ACT ${act.num} · ${act.era}`,
      font: "500 96px 'IBM Plex Mono'",
      color: style.color,
      worldHeight: 0.28,
      letterSpacing: 30,
      opacity: 0.75,
    });
    dateline.position.copy(title.position).add(new THREE.Vector3(0, -style.height * 0.72 - 0.35, 0));
    dateline.rotation.copy(title.rotation);
    scene.add(dateline);

    rig.addPOI({
      t: t - 0.006,
      span: 0.014,
      target: title.position.clone(),
      strength: 0.45,
    });
  }
}
