import './styles/base.css';
import * as THREE from 'three';
import { Ticker } from './core/Ticker';
import { VirtualScroll } from './core/VirtualScroll';
import { detectQuality } from './core/Quality';
import { Experience } from './world/Experience';
import type { ActBuilder } from './world/acts/Act';

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const quality = detectQuality();
const experience = new Experience(canvas, quality);

// Placeholder act builders: a lit marker ring per act to validate the
// atmosphere blending and camera path. Replaced by real environments.
const placeholder: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const [a, b] = ctx.def.range;
  const mat = new THREE.MeshStandardMaterial({ color: ctx.def.palette.accent, roughness: 0.6 });
  const tmp = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    const t = a + ((b - a) * i) / 8;
    ctx.pathAt(t, tmp);
    const m = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.06, 8, 48), mat);
    m.position.copy(tmp);
    m.position.y += 0.6;
    group.add(m);
  }
  return { group };
};

experience.buildActs(Object.fromEntries(
  ['vessel', 'blurryface', 'dema', 'trench', 'sai', 'clancy', 'breach'].map((id) => [id, placeholder]),
));

const scroll = new VirtualScroll(document.body, 30000);
scroll.enabled = true;

const ticker = new Ticker();
ticker.add((dt, t) => {
  scroll.update(dt);
  experience.update(scroll.progress, dt, t, scroll.velocity);
});
ticker.start();

addEventListener('resize', () => experience.resize());

console.log('[east-is-up] world boot ok');
// @ts-expect-error debug handle
window.__eiu = { experience, scroll, ticker };
