import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { makeTerrain, fbm2 } from '../lib/terrain';
import { Drift } from '../lib/particles';
import { fogFadeGlsl, fogUniforms, syncFog } from '../lib/shaderFog';

const YELLOW = '#fce300';

const flameVert = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  varying float vSeed;
  varying float vDepth;
  void main() {
    vec3 p = position;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float flick = 0.82 + 0.35 * sin(uTime * (6.0 + aSeed * 3.0) + aSeed * 80.0)
                        * sin(uTime * (2.3 + aSeed) + aSeed * 13.0);
    gl_PointSize = (85.0 + aSeed * 40.0) * flick * uPixelRatio * (14.0 / -mv.z);
    vSeed = aSeed;
    vDepth = -mv.z;
  }
`;

const flameFrag = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  varying float vSeed;
  varying float vDepth;
  ${fogFadeGlsl}
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float warm = 0.5 + 0.5 * sin(uTime * 3.0 + vSeed * 40.0);
    vec3 col = mix(vec3(1.0, 0.62, 0.15), vec3(1.0, 0.85, 0.4), warm);
    // torches burn through a little more fog than solid objects do
    float vis = mix(fogVisibility(vDepth), 1.0, 0.45);
    gl_FragColor = vec4(col, tex.a * 0.9 * vis);
  }
`;

/**
 * ACT 04 — TRENCH (2018–2020). Over the wall.
 * The vista: an olive valley under night fog, torches on the hilltops
 * ("wait for the torches"), yellow petals raining from the cliffs
 * ("Cover me!"), windblown bandito tape, the vulture, and the camp.
 */
export const trench: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- valley terrain --------------------------------------------------------
  at(0.5);
  const centerZ = tmp.z;
  const heightAt = (x: number, z: number) =>
    fbm2(x * 0.045, z * 0.045) * 3.2 +
    fbm2(x * 0.012 + 7, z * 0.012) * 4.0 +
    Math.pow(Math.min(Math.abs(x) / 26, 1), 1.8) * 20;
  const terrainMat = new THREE.MeshStandardMaterial({ color: '#4a5430', roughness: 1 });
  const terrain = makeTerrain(150, 150, ctx.quality.isTouch ? 56 : 80, (x, z) => heightAt(x, z + centerZ), terrainMat);
  terrain.position.set(0, 0, centerZ);
  group.add(terrain);

  // ---- torches on the hilltops -------------------------------------------------
  const TORCHES = 16;
  const flamePos = new Float32Array(TORCHES * 3);
  const flameSeeds = new Float32Array(TORCHES);
  const polePts: number[] = [];
  for (let i = 0; i < TORCHES; i++) {
    const t = 0.05 + (i / TORCHES) * 0.9;
    at(t);
    const side = i % 2 === 0 ? -1 : 1;
    const x = tmp.x + side * randRange(8, 26);
    const z = tmp.z + randRange(-6, 6);
    const y = heightAt(x, z) + 0.2;
    flamePos[i * 3] = x;
    flamePos[i * 3 + 1] = y + 1.55;
    flamePos[i * 3 + 2] = z;
    flameSeeds[i] = Math.random();
    polePts.push(x, y, z, x, y + 1.5, z);
  }
  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.BufferAttribute(flamePos, 3));
  flameGeo.setAttribute('aSeed', new THREE.BufferAttribute(flameSeeds, 1));
  const flameMat = new THREE.ShaderMaterial({
    vertexShader: flameVert,
    fragmentShader: flameFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: makeGlowTexture('rgba(255,190,90,1)') },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
      ...fogUniforms(),
    },
  });
  const flames = new THREE.Points(flameGeo, flameMat);
  flames.frustumCulled = false;
  group.add(flames);

  const poleGeo = new THREE.BufferGeometry();
  poleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(polePts), 3));
  group.add(new THREE.LineSegments(poleGeo, new THREE.LineBasicMaterial({ color: '#4a4436', transparent: true, opacity: 0.8 })));

  // vista POI from the wall crest: look down the valley at the torches
  at(0.35);
  ctx.rig.addPOI({ t: a + (b - a) * 0.06, span: 0.03, target: new THREE.Vector3(tmp.x, 1.5, tmp.z), strength: 0.6 });

  // ---- yellow petals ------------------------------------------------------------
  at(0.45);
  const petals = new Drift({
    count: ctx.quality.isTouch ? 200 : 340,
    box: { x: 30, y: 14, z: 95 },
    center: new THREE.Vector3(tmp.x, 5, tmp.z),
    color: YELLOW,
    color2: '#ffb84d',
    size: [0.6, 1.5],
    velocity: new THREE.Vector3(0.35, -0.5, 0.1),
    wander: 1.1,
    opacity: 0.9,
  });
  group.add(petals.points);

  // ---- windblown tape ------------------------------------------------------------
  const tapeSk = makeSketch(256);
  const tc = tapeSk.ctx;
  tc.fillStyle = YELLOW;
  tc.fillRect(0, 96, 256, 64);
  tc.clearRect(0, 96, 8, 12);
  tc.clearRect(244, 148, 12, 12);
  grain(tc, 256, 260, '#8a7a00', 0.15);
  const tapeTex = toTexture(tapeSk);
  const tapes: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const geo = new THREE.PlaneGeometry(randRange(3, 6), 0.28, 24, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tapeTex, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const tape = new THREE.Mesh(geo, mat);
    at(randRange(0.15, 0.95));
    tape.position.set(tmp.x + randRange(-7, 7), randRange(1.2, 4.5), tmp.z + randRange(-4, 4));
    tape.rotation.set(randRange(-0.4, 0.4), randRange(0, Math.PI), randRange(-0.3, 0.3));
    (tape as unknown as { userData: { phase: number } }).userData.phase = Math.random() * Math.PI * 2;
    tapes.push(tape);
    group.add(tape);
  }

  // ---- the vulture -----------------------------------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#d8d2c0';
    // hunched body
    roughStroke(c, [[380, 760], [330, 620], [360, 470], [470, 400], [620, 410], [700, 500], [710, 640], [660, 760]], ink, 9, 4, 7);
    hatchFill(c, 360, 430, 330, 320, '#141711', 9, -0.8, 5);
    // neck + head, hooked beak
    roughStroke(c, [[470, 420], [450, 330], [480, 260], [540, 240], [590, 265], [600, 300], [560, 310]], ink, 7, 4, 5);
    roughCircle(c, 530, 272, 8, ink, 5, 2, 2);
    // wing fold lines
    for (let i = 0; i < 5; i++) {
      roughStroke(c, [[400 + i * 24, 480 + i * 18], [620 - i * 10, 560 + i * 26]], ink, 4, 2, 4);
    }
    // perch
    roughStroke(c, [[280, 780], [760, 780]], ink, 10, 3, 6);
    grain(c, 1024, 1200, '#777', 0.05);
    const vulture = makeFlat(toTexture(sk), 7.5, 7.5, { opacity: 0.96 });
    at(0.62);
    vulture.position.set(tmp.x + 7.6, 4.6, tmp.z - 3);
    vulture.rotation.y = -0.5;
    group.add(vulture);
    ctx.rig.addPOI({ t: a + (b - a) * 0.6, span: 0.02, target: vulture.position.clone(), strength: 0.55 });
  }

  // ---- the bandito camp ---------------------------------------------------------------
  {
    const campGroup = new THREE.Group();
    at(0.93);
    const cx = tmp.x - 6;
    const cz = tmp.z - 2;
    const cy = 0.2;
    // tents: rough triangles
    for (let i = 0; i < 3; i++) {
      const sk = makeSketch(256);
      const c = sk.ctx;
      roughStroke(c, [[40, 220], [128, 40], [216, 220], [40, 220]], '#cfc7ae', 7, 3, 5);
      hatchFill(c, 60, 100, 140, 116, '#3d3a2a', 10, 0.9, 4);
      const tent = makeFlat(toTexture(sk), 2.2, 2.2, { opacity: 0.95 });
      tent.position.set(cx + Math.cos(i * 2.1) * 3, cy + 1.1, cz + Math.sin(i * 2.1) * 3);
      tent.rotation.y = randRange(-0.4, 0.4);
      campGroup.add(tent);
    }
    // campfire glow
    const fireGeo = new THREE.BufferGeometry();
    fireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([cx, cy + 0.5, cz]), 3));
    fireGeo.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array([0.5]), 1));
    const fire = new THREE.Points(fireGeo, flameMat);
    fire.frustumCulled = false;
    campGroup.add(fire);
    group.add(campGroup);
    ctx.rig.addPOI({ t: a + (b - a) * 0.9, span: 0.022, target: new THREE.Vector3(cx, cy + 1, cz), strength: 0.5 });
  }

  return {
    group,
    update(_local, _dt, elapsed) {
      petals.update(elapsed);
      flameMat.uniforms.uTime.value = elapsed;
      syncFog(ctx.scene, [flameMat]);
      // tape ripples in the wind
      for (const tape of tapes) {
        const phase = (tape.userData as { phase: number }).phase;
        tape.rotation.z = Math.sin(elapsed * 0.8 + phase) * 0.18;
        tape.position.y += Math.sin(elapsed * 1.1 + phase * 2) * 0.0016;
      }
    },
  };
};
