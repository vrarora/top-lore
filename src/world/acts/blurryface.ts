import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, randRange } from '../lib/sketch';
import { Drift } from '../lib/particles';
import { window01 } from '../../core/math';

const staticVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const staticFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float t = floor(uTime * 18.0);
    float n = hash(floor(vUv * vec2(140.0, 90.0)) + t);
    float sparks = step(0.965, n);
    // drifting horizontal interference band
    float band = smoothstep(0.045, 0.0, abs(fract(vUv.y + uTime * 0.07) - 0.5) - 0.42);
    float scan = step(0.994, hash(vec2(floor(vUv.y * 220.0), t)));
    float a = (sparks * 0.85 + band * 0.12 + scan * 0.5) * uIntensity;
    // fade plane edges
    float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x)
               * smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    gl_FragColor = vec4(uColor, a * edge);
  }
`;

/**
 * ACT 02 — BLURRYFACE (2015–2017). The void room.
 * Three monumental hand-drawn red circles, a smeared figure (black across the
 * throat, black on the hands), walls of red static, and — at the exit — the
 * burning car of the first escape. "My name's Blurryface and I care what you
 * think."
 */
export const blurryface: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);
  const RED = '#ec2027';

  // ---- the three circles ---------------------------------------------------
  const circleMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sk = makeSketch(512);
    roughCircle(sk.ctx, 256, 256, 168 + randRange(-14, 10), RED, 14 + i * 3, 6, 7);
    grain(sk.ctx, 512, 500, RED, 0.05);
    const size = 7 + i * 3.5;
    const flat = makeFlat(toTexture(sk), size, size, { emissive: true });
    circleMeshes.push(flat);
    group.add(flat);
  }
  at(0.3);
  circleMeshes[0].position.set(tmp.x - 4.6, 2.6, tmp.z - 4);
  at(0.42);
  circleMeshes[1].position.set(tmp.x + 5.8, 3.8, tmp.z - 6);
  at(0.55);
  circleMeshes[2].position.set(tmp.x - 6.2, 5.2, tmp.z - 9);
  at(0.42);
  ctx.rig.addPOI({ t: a + (b - a) * 0.38, span: 0.022, target: new THREE.Vector3(tmp.x + 4, 3.5, tmp.z - 6), strength: 0.45 });

  // ---- the smeared figure ---------------------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#cfcbc4';
    // head
    roughCircle(c, 512, 300, 150, ink, 9, 5, 8);
    // shoulders
    roughStroke(c, [[220, 880], [280, 640], [400, 520], [512, 490], [624, 520], [744, 640], [804, 880]], ink, 9, 4, 7);
    // the smear — black band hatched across the throat
    hatchFill(c, 380, 430, 270, 110, '#000000', 7, -0.25, 8);
    hatchFill(c, 390, 445, 250, 80, '#000000', 6, 0.35, 7);
    // blacked hands, held up at chest height
    for (const hx of [330, 694]) {
      hatchFill(c, hx - 52, 700, 104, 150, '#000000', 6, hx < 512 ? -0.5 : 0.5, 7);
      roughStroke(c, [[hx - 50, 850], [hx - 40, 700], [hx, 668], [hx + 40, 700], [hx + 50, 850]], ink, 6, 3, 5);
    }
    // faint red ring behind the head
    roughCircle(c, 512, 330, 260, RED, 6, 3, 10);
    grain(c, 1024, 1600, '#777', 0.05);
    const fig = makeFlat(toTexture(sk), 9, 9, { opacity: 0.96 });
    at(0.72);
    fig.position.set(tmp.x + 6.8, 4.4, tmp.z - 3);
    fig.rotation.y = -0.5;
    group.add(fig);
    ctx.rig.addPOI({ t: a + (b - a) * 0.7, span: 0.022, target: fig.position.clone(), strength: 0.55 });
  }

  // ---- red static walls -----------------------------------------------------
  const staticMats: THREE.ShaderMaterial[] = [];
  const WALLS = 5;
  for (let i = 0; i < WALLS; i++) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: staticVert,
      fragmentShader: staticFrag,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: Math.random() * 10 },
        uColor: { value: new THREE.Color(RED) },
        uIntensity: { value: 0.75 },
      },
    });
    staticMats.push(mat);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), mat);
    at(0.12 + i * 0.18);
    const side = i % 2 === 0 ? -1 : 1;
    wall.position.set(tmp.x + side * randRange(7, 10), randRange(2.4, 4.4), tmp.z);
    wall.rotation.y = side * -0.9 + randRange(-0.2, 0.2);
    wall.renderOrder = 3;
    group.add(wall);
  }

  // ---- the burning car (first escape) ---------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#b9b4ac';
    // body
    roughStroke(c, [[140, 700], [180, 620], [300, 600], [370, 520], [630, 520], [720, 600], [880, 620], [900, 700], [140, 700]], ink, 8, 4, 6);
    // windows
    roughStroke(c, [[390, 535], [420, 600], [590, 600], [612, 535]], ink, 5, 3, 4);
    // wheels
    roughCircle(c, 300, 706, 56, ink, 8, 4, 5);
    roughCircle(c, 730, 706, 56, ink, 8, 4, 5);
    hatchFill(c, 150, 610, 740, 90, '#3a3632', 12, -0.15, 3);
    // flames
    for (let i = 0; i < 9; i++) {
      const fx = randRange(320, 700);
      const fh = randRange(120, 300);
      roughStroke(
        c,
        [[fx, 520], [fx + randRange(-30, 30), 520 - fh * 0.5], [fx + randRange(-16, 16), 520 - fh]],
        i % 2 ? RED : '#ff7a1a',
        10,
        3,
        9,
      );
    }
    grain(c, 1024, 1200, '#666', 0.05);
    const car = makeFlat(toTexture(sk), 10, 10, { opacity: 0.97 });
    at(0.94);
    car.position.set(tmp.x - 5.4, 3.4, tmp.z - 4);
    car.rotation.y = 0.55;
    group.add(car);
    ctx.rig.addPOI({ t: a + (b - a) * 0.92, span: 0.02, target: car.position.clone(), strength: 0.5 });
  }

  // ---- embers ----------------------------------------------------------------
  at(0.6);
  const embers = new Drift({
    count: ctx.quality.isTouch ? 130 : 220,
    box: { x: 24, y: 10, z: 80 },
    center: new THREE.Vector3(tmp.x, 4, tmp.z),
    color: RED,
    color2: '#ff7a1a',
    size: [0.5, 1.4],
    velocity: new THREE.Vector3(0.1, 0.55, 0),
    wander: 0.7,
    opacity: 0.8,
    additive: true,
  });
  group.add(embers.points);

  return {
    group,
    update(local, _dt, elapsed) {
      embers.update(elapsed);
      for (const m of staticMats) m.uniforms.uTime.value = elapsed;
      // circles slowly breathe
      for (let i = 0; i < circleMeshes.length; i++) {
        const s = 1 + Math.sin(elapsed * 0.6 + i * 2.1) * 0.03;
        circleMeshes[i].scale.setScalar(s);
        circleMeshes[i].rotation.z = Math.sin(elapsed * 0.15 + i) * 0.08;
      }
      // strongest interference at the deepest point of the act
      ctx.post.glitch += window01(local, 0.15, 0.95, 0.25) * 0.35;
    },
  };
};
