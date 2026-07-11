import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift, GlowPoints } from '../lib/particles';
import { window01 } from '../../core/math';
import { fogFadeGlsl, fogUniforms, syncFog } from '../lib/shaderFog';

const staticVert = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const staticFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  varying float vDepth;
  ${fogFadeGlsl}

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    float t = floor(uTime * 18.0);
    float n = hash(floor(vUv * vec2(210.0, 140.0)) + t);
    float sparks = step(0.972, n);
    // drifting horizontal interference band
    float band = smoothstep(0.045, 0.0, abs(fract(vUv.y + uTime * 0.07) - 0.5) - 0.42);
    float scan = step(0.994, hash(vec2(floor(vUv.y * 220.0), t)));
    float a = (sparks * 0.7 + band * 0.05 + scan * 0.4) * uIntensity;
    // fade plane edges
    float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x)
               * smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
    gl_FragColor = vec4(uColor, a * edge * fogVisibility(vDepth));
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

  // ---- the nine circles (the album cover grid; two red, seven pale) ---------
  const nine = makeSketch(1024);
  {
    const c = nine.ctx;
    const pale = '#cfcbc4';
    const cell = 1024 / 3;
    let idx = 0;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const cx = col * cell + cell / 2;
        const cy = row * cell + cell / 2;
        const r = cell * 0.36;
        const color = idx === 2 || idx === 7 ? RED : pale;
        roughCircle(c, cx, cy, r, color, 7, 4, 5);
        c.save();
        c.beginPath();
        c.arc(cx, cy, r - 8, 0, Math.PI * 2);
        c.clip();
        switch (idx) {
          case 0: // diagonal stripes
            for (let s = -r; s < r; s += 22) roughStroke(c, [[cx + s - r * 0.7, cy + r], [cx + s + r * 0.7, cy - r]], color, 6, 2, 3);
            break;
          case 1: // branching veins
            for (let s = 0; s < 5; s++) {
              const ang = (s / 5) * Math.PI * 2 + 0.4;
              roughStroke(c, [[cx, cy], [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]], color, 5, 2, 6);
              roughStroke(c, [[cx + Math.cos(ang) * r * 0.5, cy + Math.sin(ang) * r * 0.5], [cx + Math.cos(ang + 0.5) * r, cy + Math.sin(ang + 0.5) * r]], color, 4, 1, 5);
            }
            break;
          case 2: // fingerprint arcs (red)
            for (let rr = 14; rr < r; rr += 16) roughCircle(c, cx + randRange(-6, 6), cy + randRange(-6, 6), rr, color, 4, 1, 3);
            break;
          case 3: // weave
            for (let s = -r; s < r; s += 20) {
              roughStroke(c, [[cx + s, cy - r], [cx + s, cy + r]], color, 5, 1, 3);
              roughStroke(c, [[cx - r, cy + s], [cx + r, cy + s]], color, 5, 1, 3);
            }
            break;
          case 4: // shards
            for (let s = 0; s < 8; s++) {
              const a1 = randRange(0, Math.PI * 2);
              roughStroke(c, [[cx + Math.cos(a1) * r * 0.2, cy + Math.sin(a1) * r * 0.2], [cx + Math.cos(a1 + randRange(-0.4, 0.4)) * r, cy + Math.sin(a1 + randRange(-0.4, 0.4)) * r]], color, 5, 2, 4);
            }
            break;
          case 5: // chevron zigzag
            for (let y = cy - r; y < cy + r; y += 26) {
              const pts: [number, number][] = [];
              for (let x = cx - r, k = 0; x <= cx + r; x += 18, k++) pts.push([x, y + (k % 2 ? 10 : -10)]);
              roughStroke(c, pts, color, 5, 1, 2);
            }
            break;
          case 6: // static dots
            for (let s = 0; s < 260; s++) {
              c.globalAlpha = randRange(0.2, 0.8);
              c.fillStyle = color;
              c.fillRect(cx + randRange(-r, r), cy + randRange(-r, r), 4, 4);
            }
            c.globalAlpha = 1;
            break;
          case 7: // red grass strokes
            for (let s = -r; s < r; s += 12) roughStroke(c, [[cx + s, cy + r], [cx + s + randRange(-10, 10), cy - randRange(0, r)]], color, 4, 1, 4);
            break;
          case 8: // scattered birds
            for (let s = 0; s < 12; s++) {
              const bx = cx + randRange(-r * 0.8, r * 0.8);
              const by = cy + randRange(-r * 0.8, r * 0.8);
              roughStroke(c, [[bx - 12, by], [bx, by - 8], [bx + 12, by]], color, 4, 1, 2);
            }
            break;
        }
        c.restore();
        idx++;
      }
    }
    grain(c, 1024, 900, '#555', 0.05);
  }
  // Framed dead-on at the "My name's Blurryface" beat: the camera walks up
  // to the album grid instead of glimpsing it at the screen edge.
  const nineFlat = makeFlat(toTexture(nine), 7.5, 7.5, { opacity: 0.97 });
  at(0.43);
  nineFlat.position.set(tmp.x - 4.4, 4.1, tmp.z - 9);
  nineFlat.rotation.y = 0.3;
  group.add(nineFlat);
  ctx.rig.addPOI({ t: a + (b - a) * 0.41, span: 0.03, target: nineFlat.position.clone(), strength: 0.6 });

  // one lone monumental red circle deeper in the void
  const lone = makeSketch(512);
  roughCircle(lone.ctx, 256, 256, 172, RED, 16, 6, 7);
  grain(lone.ctx, 512, 500, RED, 0.05);
  const loneFlat = makeFlat(toTexture(lone), 11, 11, { emissive: true });
  at(0.58);
  loneFlat.position.set(tmp.x + 5.8, 5.2, tmp.z - 8);
  group.add(loneFlat);
  const circleMeshes = [nineFlat, loneFlat];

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
    const fig = makeFlat(toTexture(sk), 10, 10, { opacity: 0.96 });
    at(0.78);
    fig.position.set(tmp.x + 5.2, 4.6, tmp.z - 8);
    fig.rotation.y = -0.35;
    group.add(fig);
    ctx.rig.addPOI({ t: a + (b - a) * 0.74, span: 0.026, target: fig.position.clone(), strength: 0.6 });
  }

  // ---- red static walls -----------------------------------------------------
  const staticMats: THREE.ShaderMaterial[] = [];
  const WALLS = 4;
  for (let i = 0; i < WALLS; i++) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: staticVert,
      fragmentShader: staticFrag,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: Math.random() * 10 },
        uColor: { value: new THREE.Color(RED) },
        uIntensity: { value: 0.6 },
        ...fogUniforms(),
      },
    });
    staticMats.push(mat);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), mat);
    at(0.16 + i * 0.2);
    const side = i % 2 === 0 ? -1 : 1;
    // pushed wide and angled toward the path so they read as walls of
    // interference in the distance, never as bright slivers at the frame edge
    wall.position.set(tmp.x + side * randRange(9.5, 12), randRange(2.6, 4.2), tmp.z - 2);
    wall.rotation.y = side * -0.7 + randRange(-0.15, 0.15);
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
    car.position.set(tmp.x - 4.6, 3.4, tmp.z - 6);
    car.rotation.y = 0.42;
    group.add(car);
    ctx.rig.addPOI({ t: a + (b - a) * 0.9, span: 0.024, target: car.position.clone(), strength: 0.55 });

    // firelight pooled beneath the burning car
    const fireGlow = new GlowPoints({
      positions: new Float32Array([car.position.x, car.position.y - 2.2, car.position.z + 0.3]),
      size: 5.5,
      map: makeGlowTexture('rgba(255,122,26,1)'),
      color: '#ff7a1a',
      opacity: 0.5,
      maxPx: 130,
    });
    group.add(fireGlow.points);
    group.userData.fireGlow = fireGlow;
  }

  // ---- embers ----------------------------------------------------------------
  at(0.6);
  const embers = new Drift({
    count: ctx.quality.isTouch ? 120 : 200,
    box: { x: 24, y: 10, z: 80 },
    center: new THREE.Vector3(tmp.x, 4, tmp.z),
    color: RED,
    color2: '#ff7a1a',
    size: [0.4, 1.0],
    velocity: new THREE.Vector3(0.1, 0.55, 0),
    wander: 0.7,
    opacity: 0.75,
    additive: true,
    maxPx: 14,
  });
  group.add(embers.points);

  return {
    group,
    update(local, _dt, elapsed) {
      embers.update(elapsed);
      syncFog(ctx.scene, staticMats);
      for (const m of staticMats) m.uniforms.uTime.value = elapsed;
      // circles slowly breathe
      for (let i = 0; i < circleMeshes.length; i++) {
        const s = 1 + Math.sin(elapsed * 0.6 + i * 2.1) * 0.03;
        circleMeshes[i].scale.setScalar(s);
        circleMeshes[i].rotation.z = Math.sin(elapsed * 0.15 + i) * 0.08;
      }
      // car firelight flickers
      const fireGlow = group.userData.fireGlow as GlowPoints;
      fireGlow.opacity = (0.42 + Math.sin(elapsed * 9.7) * 0.07 + Math.sin(elapsed * 23.3) * 0.04) * window01(local, 0.72, 1.1, 0.2);
      // strongest interference at the deepest point of the act
      ctx.post.glitch += window01(local, 0.15, 0.95, 0.25) * 0.28;
    },
  };
};
