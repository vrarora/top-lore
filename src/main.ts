import './styles/base.css';
import * as THREE from 'three';
import { Ticker } from './core/Ticker';
import { VirtualScroll } from './core/VirtualScroll';
import { detectQuality } from './core/Quality';

// --- placeholder boot: validates renderer + scroll pipeline ---
const canvas = document.getElementById('gl') as HTMLCanvasElement;
const quality = detectQuality();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(quality.dpr);
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0b0d');
scene.fog = new THREE.Fog('#0b0b0d', 4, 30);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 1.6, 0);

const grid = new THREE.Group();
const geo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
const mat = new THREE.MeshBasicMaterial({ color: '#fce300', wireframe: true });
for (let i = 0; i < 60; i++) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set((Math.random() - 0.5) * 10, Math.random() * 3, -i * 1.5);
  grid.add(m);
}
scene.add(grid);

const scroll = new VirtualScroll(document.body, 24000);
scroll.enabled = true;

const ticker = new Ticker();
ticker.add((dt, t) => {
  scroll.update(dt);
  camera.position.z = -scroll.progress * 80;
  grid.rotation.z = t * 0.02;
  renderer.render(scene, camera);
});
ticker.start();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

console.log('[east-is-up] placeholder boot ok');
