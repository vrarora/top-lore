import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { makeTextPlane } from '../lib/textPlane';
import { Drift, GlowPoints } from '../lib/particles';
import { fogFadeGlsl, fogUniforms, syncFog } from '../lib/shaderFog';

const BISHOPS = ['NICO', 'KEONS', 'ANDRE', 'LISDEN', 'REISDRO', 'SACARVER', 'NILLS', 'VETOMO', 'LISTO'];

const columnVert = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

// A thin hard core inside a soft sheath, dissolving mid-air — a searchlight
// standing on the ground, not a smear across the frame.
const columnFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vDepth;
  ${fogFadeGlsl}
  void main() {
    float dx = abs(vUv.x - 0.5);
    float sheath = smoothstep(0.5, 0.1, dx) * 0.32;
    float core = smoothstep(0.1, 0.015, dx);
    float vert = smoothstep(0.0, 0.14, vUv.y) * smoothstep(0.95, 0.5, vUv.y);
    float breathe = 0.9 + 0.1 * sin(uTime * 0.6 + uSeed * 9.0);
    float a = (sheath + core * 0.9) * vert * breathe * fogVisibility(vDepth);
    gl_FragColor = vec4(uColor, a);
  }
`;

/**
 * ACT 03 — DEMA (2017–2018). The sacred municipality.
 * A corridor of blind drawn towers over a concrete plaza, nine red bishop
 * beams bearing their names, the field of neon gravestones, ash in the air —
 * and at the end, the wall. The path rises; you crest it. East is up.
 */
export const dema: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- concrete plaza ---------------------------------------------------------
  const concrete = new THREE.MeshStandardMaterial({ color: '#3d4653', roughness: 1, metalness: 0 });
  at(0.4);
  const plazaZ = tmp.z;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 170), concrete);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, plazaZ);
  group.add(ground);

  // slab seams — the plaza reads as poured concrete, not a void floor
  {
    const seamPts: number[] = [];
    for (let z = -80; z <= 80; z += 9) seamPts.push(-46, 0.02, plazaZ + z, 46, 0.02, plazaZ + z);
    for (let x = -45; x <= 45; x += 9) seamPts.push(x, 0.02, plazaZ - 80, x, 0.02, plazaZ + 80);
    const seamGeo = new THREE.BufferGeometry();
    seamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seamPts), 3));
    const seams = new THREE.LineSegments(
      seamGeo,
      new THREE.LineBasicMaterial({ color: '#1a1f27', transparent: true, opacity: 0.55 }),
    );
    group.add(seams);
  }

  // ---- the blind towers, drawn ---------------------------------------------------
  // Stage-flat skylines either side of the corridor, staggered for parallax.
  const makeTowerStrip = (seedShift: number): THREE.CanvasTexture => {
    const sk = makeSketch(2048);
    const c = sk.ctx;
    const edge = '#77828f';
    let x = 20 + seedShift;
    while (x < 2028) {
      const w = randRange(180, 360);
      const h = randRange(420, 860);
      const top = 1024 - h;
      // silhouette
      c.fillStyle = '#151a21';
      c.globalAlpha = 0.96;
      c.fillRect(x, top, w, h);
      c.globalAlpha = 1;
      // rough edge lines
      roughStroke(c, [[x, 1024], [x, top], [x + w, top], [x + w, 1024]], edge, 5, 2, 3);
      // faint floor seams
      for (let y = top + 60; y < 1000; y += randRange(64, 96)) {
        roughStroke(c, [[x + 10, y], [x + w - 10, y + randRange(-3, 3)]], '#2a323d', 2.4, 1, 1.6);
      }
      // one or two dim window slits — the city is blind, not dead
      if (Math.random() > 0.45) {
        c.fillStyle = '#b8ccdd';
        for (let k = 0; k < (Math.random() > 0.7 ? 2 : 1); k++) {
          c.globalAlpha = randRange(0.25, 0.5);
          c.fillRect(x + randRange(24, w - 34), top + randRange(40, h * 0.5), 7, 16);
        }
        c.globalAlpha = 1;
      }
      x += w + randRange(26, 90);
    }
    grain(c, 2048, 1600, '#4a5560', 0.05);
    return toTexture(sk);
  };
  for (const side of [-1, 1]) {
    const near = makeFlat(makeTowerStrip(side > 0 ? 40 : 0), 92, 46, { opacity: 0.98 });
    at(0.42);
    near.position.set(tmp.x + side * 19, 20.5, tmp.z + 6);
    near.rotation.y = side * -0.14;
    group.add(near);
    const far = makeFlat(makeTowerStrip(side > 0 ? 120 : 80), 110, 55, { opacity: 0.95 });
    at(0.5);
    far.position.set(tmp.x + side * 30, 24, tmp.z - 2);
    far.rotation.y = side * -0.1;
    group.add(far);
  }

  // ---- nine bishop beams -----------------------------------------------------
  const columnMats: THREE.ShaderMaterial[] = [];
  const basePool = new Float32Array(9 * 3);
  for (let i = 0; i < 9; i++) {
    const t = 0.28 + (i / 8) * 0.62;
    at(t);
    const side = i % 2 === 0 ? -1 : 1;
    const x = tmp.x + side * randRange(5.8, 7.2);
    const z = tmp.z + randRange(-1.5, 1.5);

    const mat = new THREE.ShaderMaterial({
      vertexShader: columnVert,
      fragmentShader: columnFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#d01528') },
        uTime: { value: 0 },
        uSeed: { value: Math.random() },
        ...fogUniforms(),
      },
    });
    columnMats.push(mat);
    const col = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 13), mat);
    col.position.set(x, 6.5, z);
    col.renderOrder = 3;
    group.add(col);
    const col2 = col.clone();
    col2.rotation.y = Math.PI / 2;
    group.add(col2);

    const label = makeTextPlane({
      text: BISHOPS[i],
      font: "500 96px 'IBM Plex Mono'",
      color: '#c2ccd9',
      worldHeight: 0.34,
      letterSpacing: 26,
      opacity: 0.9,
    });
    label.position.set(x, 1.2, z + 0.9);
    label.lookAt(x, 1.2, z + 10);
    group.add(label);

    basePool[i * 3] = x;
    basePool[i * 3 + 1] = 0.14;
    basePool[i * 3 + 2] = z;
  }
  // red light pooled where each beam meets the plaza
  group.add(new GlowPoints({
    positions: basePool,
    size: 2.8,
    map: makeGlowTexture('rgba(208,21,40,1)'),
    color: '#d01528',
    opacity: 0.3,
    maxPx: 80,
  }).points);

  // ---- neon gravestones ---------------------------------------------------------
  // "A lifeless light surrounds us each night." — glowing tube outlines,
  // standing in rows off the walk. Drawn, not boxed.
  const stoneTex = (() => {
    const sk = makeSketch(256);
    const c = sk.ctx;
    c.clearRect(0, 0, 256, 256);
    const rr = (x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    };
    // faint interior wash
    rr(84, 34, 88, 196, 20);
    c.fillStyle = 'rgba(150,208,255,0.10)';
    c.fill();
    // the tube, two passes with neon halo
    c.shadowColor = 'rgba(150,208,255,0.9)';
    c.shadowBlur = 26;
    c.strokeStyle = '#eaf6ff';
    c.lineWidth = 9;
    rr(84, 34, 88, 196, 20);
    c.stroke();
    c.shadowBlur = 12;
    c.lineWidth = 4.5;
    rr(84, 34, 88, 196, 20);
    c.stroke();
    c.shadowBlur = 0;
    return toTexture(sk);
  })();
  const STONES = ctx.quality.isTouch ? 40 : 60;
  const stoneGeo = new THREE.PlaneGeometry(1.1, 1.1);
  const stoneMat = new THREE.MeshBasicMaterial({
    map: stoneTex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.92,
  });
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, STONES);
  stones.renderOrder = 2;
  const stonePool = new Float32Array(STONES * 3);
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  let sIdx = 0;
  for (let i = 0; i < STONES; i++) {
    // ordered rows with worn drift — a graveyard, not scatter
    const row = Math.floor(i / 10);
    const colI = i % 10;
    at(0.4 + row * 0.062);
    const side = row % 2 === 0 ? 1 : -1;
    const x = tmp.x + side * (3.6 + colI * 1.15 + randRange(-0.25, 0.25));
    const z = tmp.z + randRange(-1.2, 1.2);
    eul.set(0, randRange(-0.22, 0.22), randRange(-0.05, 0.05));
    q0.setFromEuler(eul);
    m4.compose(new THREE.Vector3(x, 0.56, z), q0, one);
    stones.setMatrixAt(i, m4);
    stonePool[sIdx * 3] = x;
    stonePool[sIdx * 3 + 1] = 0.1;
    stonePool[sIdx * 3 + 2] = z;
    sIdx++;
  }
  q0.identity();
  stones.instanceMatrix.needsUpdate = true;
  group.add(stones);

  // cold light pooled beneath each stone
  const stoneGlow = new GlowPoints({
    positions: stonePool,
    size: 1.7,
    map: makeGlowTexture('rgba(150,208,255,1)'),
    color: '#a9d6f5',
    opacity: 0.17,
    maxPx: 44,
  });
  group.add(stoneGlow.points);

  // gazing over the gravestone field
  at(0.57);
  ctx.rig.addPOI({ t: a + (b - a) * 0.55, span: 0.025, target: new THREE.Vector3(tmp.x + 6, 0.8, tmp.z), strength: 0.5 });

  // ---- the wall ----------------------------------------------------------------
  const towerMat = new THREE.MeshStandardMaterial({ color: '#39414c', roughness: 1 });
  at(1.0);
  const wallZ = tmp.z + 2;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(160, 10.2, 4), towerMat);
  wall.position.set(0, 5.1, wallZ);
  group.add(wall);
  // parapet rhythm
  const merlons = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.8, 4.2), towerMat, 30);
  for (let i = 0; i < 30; i++) {
    m4.compose(new THREE.Vector3(-58 + i * 4, 10.5, wallZ), q0, one);
    merlons.setMatrixAt(i, m4);
  }
  merlons.instanceMatrix.needsUpdate = true;
  group.add(merlons);

  // the parapet walk: a drawn deck under the crossing, lanterns either side
  {
    const deckSk = makeSketch(1024);
    const dc = deckSk.ctx;
    dc.fillStyle = '#39414c';
    dc.fillRect(0, 0, 1024, 1024);
    // deck edge rails
    roughStroke(dc, [[30, 40], [994, 40]], '#20262e', 10, 3, 4);
    roughStroke(dc, [[30, 984], [994, 984]], '#20262e', 10, 3, 4);
    // worn plank seams across the walk
    for (let x = 60; x < 1000; x += randRange(48, 84)) {
      roughStroke(dc, [[x, 56], [x + randRange(-6, 6), 968]], '#262d36', 4, 2, 3);
    }
    grain(dc, 1024, 1500, '#20262e', 0.07);
    const deck = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 9),
      new THREE.MeshBasicMaterial({ map: toTexture(deckSk), fog: true }),
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 10.32, wallZ);
    group.add(deck);

    const N = 8;
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pts[i * 3] = -10.5 + i * 3;
      pts[i * 3 + 1] = 10.62;
      pts[i * 3 + 2] = wallZ + (i % 2 === 0 ? -2.6 : 2.6);
    }
    group.add(new GlowPoints({
      positions: pts,
      size: 0.7,
      map: makeGlowTexture('rgba(255,180,94,1)'),
      color: '#ffb45e',
      opacity: 0.65,
      maxPx: 26,
    }).points);
  }

  // ---- ash -----------------------------------------------------------------------
  at(0.5);
  const ash = new Drift({
    count: ctx.quality.isTouch ? 150 : 240,
    box: { x: 34, y: 14, z: 90 },
    center: new THREE.Vector3(tmp.x, 5, tmp.z),
    color: '#8d949e',
    color2: '#5d646e',
    size: [0.3, 0.8],
    velocity: new THREE.Vector3(0.2, -0.28, 0.05),
    wander: 0.5,
    opacity: 0.5,
    maxPx: 11,
  });
  group.add(ash.points);

  return {
    group,
    update(_local, _dt, elapsed) {
      ash.update(elapsed);
      syncFog(ctx.scene, columnMats);
      for (const m of columnMats) m.uniforms.uTime.value = elapsed;
      stoneGlow.opacity = 0.15 + Math.sin(elapsed * 1.3) * 0.035;
    },
  };
};
