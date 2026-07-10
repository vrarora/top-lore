import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift } from '../lib/particles';
import { smoothstep } from '../../core/math';
import { fogFadeGlsl, fogUniforms, syncFog } from '../lib/shaderFog';

const RED = '#dc2422';

const eyesVert = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  varying float vBlink;
  varying float vDepth;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // slow stare with occasional blinks
    float blink = smoothstep(0.08, 0.2, abs(sin(uTime * (0.22 + aSeed * 0.2) + aSeed * 31.0)));
    vBlink = blink;
    vDepth = -mv.z;
    gl_PointSize = 46.0 * uPixelRatio * blink * (10.0 / -mv.z);
  }
`;

const eyesFrag = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying float vBlink;
  varying float vDepth;
  ${fogFadeGlsl}
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(uColor, tex.a * vBlink * 0.95 * fogVisibility(vDepth));
  }
`;

/**
 * ACT 07 — BREACH (2025– ). The ascent.
 * Up the bishops' tower through the dark: red eyes of every failed Clancy
 * watching, debris lifted by the final seizing, the merge — two silhouettes
 * becoming one — the logo formed by dying hands, and then: light.
 * The Torchbearer refuses the robe. The cycle turns. Try again.
 */
export const breach: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- the canyon of the tower -----------------------------------------------------
  const slabMat = new THREE.MeshStandardMaterial({ color: '#221317', roughness: 1 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = 0.05 + i * 0.24;
      at(t);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(randRange(6, 10), 60, randRange(14, 22)), slabMat);
      slab.position.set(tmp.x + side * randRange(10, 15), 24 + i * 3, tmp.z);
      slab.rotation.y = side * randRange(-0.12, 0.12);
      group.add(slab);
    }
  }

  // nine thin red columns circling the summit — the bishops, one last time
  const summitCols: THREE.Mesh[] = [];
  at(0.92);
  const summit = tmp.clone();
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    const colGeo = new THREE.CylinderGeometry(0.09, 0.09, 26, 6);
    const colMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.55, toneMapped: false });
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(summit.x + Math.cos(ang) * 13, summit.y + 2, summit.z + Math.sin(ang) * 13);
    summitCols.push(col);
    group.add(col);
  }

  // ---- the watching eyes --------------------------------------------------------------
  const PAIRS = ctx.quality.isTouch ? 26 : 40;
  const eyePos = new Float32Array(PAIRS * 2 * 3);
  const eyeSeed = new Float32Array(PAIRS * 2);
  for (let i = 0; i < PAIRS; i++) {
    at(randRange(0.05, 0.6));
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = tmp.x + side * randRange(5, 11);
    const y = tmp.y + randRange(-2.5, 4);
    const z = tmp.z + randRange(-6, 6);
    const gap = 0.17;
    const seed = Math.random();
    for (let k = 0; k < 2; k++) {
      const idx = (i * 2 + k) * 3;
      eyePos[idx] = x + (k === 0 ? -gap : gap);
      eyePos[idx + 1] = y;
      eyePos[idx + 2] = z;
      eyeSeed[i * 2 + k] = seed;
    }
  }
  const eyeGeo = new THREE.BufferGeometry();
  eyeGeo.setAttribute('position', new THREE.BufferAttribute(eyePos, 3));
  eyeGeo.setAttribute('aSeed', new THREE.BufferAttribute(eyeSeed, 1));
  const eyeMat = new THREE.ShaderMaterial({
    vertexShader: eyesVert,
    fragmentShader: eyesFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMap: { value: makeGlowTexture('rgba(255,60,50,1)') },
      uColor: { value: new THREE.Color('#ff3c32') },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
      ...fogUniforms(),
    },
  });
  const eyes = new THREE.Points(eyeGeo, eyeMat);
  eyes.frustumCulled = false;
  group.add(eyes);

  // ---- levitating debris ----------------------------------------------------------------
  const DEBRIS = ctx.quality.isTouch ? 70 : 120;
  const debrisGeo = new THREE.TetrahedronGeometry(0.22);
  const debrisMat = new THREE.MeshStandardMaterial({ color: '#4a3033', roughness: 1, flatShading: true });
  const debris = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS);
  const dSeeds: { t: number; radius: number; ang: number; speed: number; y: number; scale: number }[] = [];
  for (let i = 0; i < DEBRIS; i++) {
    dSeeds.push({
      t: randRange(0.3, 1.0),
      radius: randRange(3, 9),
      ang: Math.random() * Math.PI * 2,
      speed: randRange(0.08, 0.3),
      y: randRange(-3, 5),
      scale: randRange(0.5, 2.4),
    });
  }
  group.add(debris);

  // ---- the merge ---------------------------------------------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#d8cfc8';
    // Clancy — left, standing, one hand reaching toward Nico
    roughCircle(c, 300, 270, 56, ink, 7, 4, 6);
    roughStroke(c, [[300, 326], [296, 630]], ink, 10, 4, 6);
    roughStroke(c, [[298, 410], [214, 500]], ink, 7, 3, 5);
    roughStroke(c, [[298, 400], [420, 350]], ink, 7, 3, 5); // reaching arm
    roughStroke(c, [[296, 630], [252, 840]], ink, 8, 3, 5);
    roughStroke(c, [[296, 630], [338, 840]], ink, 8, 3, 5);
    // Nico — right, towering hooded robe, leaning over Clancy
    roughStroke(c, [[600, 840], [612, 430], [660, 260], [730, 238], [790, 290], [816, 520], [828, 840]], ink, 9, 4, 7);
    roughStroke(c, [[612, 430], [500, 360]], ink, 8, 3, 6); // Nico's arm reaching back
    hatchFill(c, 615, 320, 200, 500, '#0d0708', 7, 0.25, 6);
    // hood hollow
    roughCircle(c, 726, 296, 38, '#000000', 8, 3, 4);
    // the merge — a tight red weave only where the reaching hands meet
    hatchFill(c, 420, 310, 110, 110, RED, 7, -0.6, 5);
    hatchFill(c, 428, 322, 94, 86, RED, 9, 0.7, 4);
    roughCircle(c, 472, 360, 88, RED, 6, 3, 9);
    grain(c, 1024, 1400, '#866', 0.06);
    const merge = makeFlat(toTexture(sk), 12, 12, { opacity: 0.97 });
    at(0.55);
    merge.position.set(tmp.x - 9.6, tmp.y + 3.2, tmp.z - 4);
    merge.rotation.y = 0.55;
    group.add(merge);
    ctx.rig.addPOI({ t: a + (b - a) * 0.5, span: 0.03, target: merge.position.clone(), strength: 0.5 });
  }

  // ---- the logo coin --------------------------------------------------------------------------
  {
    const sk = makeSketch(512);
    const c = sk.ctx;
    const COIN = '#ff4038';
    roughCircle(c, 256, 256, 190, COIN, 13, 6, 5);
    // |  (two lens cutouts stacked → drawn as a bold bar)
    roughStroke(c, [[196, 150], [196, 362]], COIN, 15, 4, 4);
    // -
    roughStroke(c, [[240, 256], [292, 256]], COIN, 14, 4, 3);
    // / shaped like a 7
    roughStroke(c, [[306, 158], [368, 158]], COIN, 14, 4, 3);
    roughStroke(c, [[368, 158], [318, 360]], COIN, 15, 4, 4);
    grain(c, 512, 400, COIN, 0.06);
    const coin = makeFlat(toTexture(sk), 6, 6, { emissive: true });
    at(0.8);
    coin.position.set(tmp.x + 6.4, tmp.y + 3, tmp.z - 2);
    coin.rotation.y = -0.45;
    group.add(coin);
    group.userData.coin = coin;
    ctx.rig.addPOI({ t: a + (b - a) * 0.78, span: 0.022, target: coin.position.clone(), strength: 0.6 });
  }

  // ---- the light -----------------------------------------------------------------------------------
  const gate = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(255,244,214,1)'),
    color: '#fff2cf',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  at(1.12);
  gate.position.set(tmp.x, tmp.y + 4, tmp.z - 14);
  gate.scale.set(46, 46, 1);
  group.add(gate);
  ctx.rig.addPOI({ t: b - 0.01, span: 0.03, target: gate.position.clone(), strength: 0.7 });

  // ---- rising sparks ----------------------------------------------------------------------------------
  at(0.6);
  const sparks = new Drift({
    count: ctx.quality.isTouch ? 160 : 260,
    box: { x: 26, y: 18, z: 80 },
    center: new THREE.Vector3(tmp.x, tmp.y + 4, tmp.z),
    color: RED,
    color2: '#ffca7d',
    size: [0.4, 1.2],
    velocity: new THREE.Vector3(0, 1.1, 0),
    wander: 0.6,
    opacity: 0.85,
    additive: true,
  });
  group.add(sparks.points);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  return {
    group,
    update(local, _dt, elapsed) {
      sparks.update(elapsed);
      eyeMat.uniforms.uTime.value = elapsed;
      syncFog(ctx.scene, [eyeMat]);
      // debris orbits the path, rising slowly
      for (let i = 0; i < DEBRIS; i++) {
        const s = dSeeds[i];
        at(s.t);
        const ang = s.ang + elapsed * s.speed;
        const y = tmp.y + s.y + Math.sin(elapsed * 0.4 + i) * 0.4;
        e.set(elapsed * s.speed * 2, ang, 0);
        q.setFromEuler(e);
        sc.setScalar(s.scale);
        m4.compose(new THREE.Vector3(tmp.x + Math.cos(ang) * s.radius, y, tmp.z + Math.sin(ang) * s.radius), q, sc);
        debris.setMatrixAt(i, m4);
      }
      debris.instanceMatrix.needsUpdate = true;
      // the coin breathes
      const coin = group.userData.coin as THREE.Mesh;
      coin.scale.setScalar(1 + Math.sin(elapsed * 0.9) * 0.04);
      // the gate blooms open near the summit
      gate.material.opacity = smoothstep(0.62, 0.98, local) * 0.9;
      // summit columns fade in
      for (const col of summitCols) {
        (col.material as THREE.MeshBasicMaterial).opacity = 0.15 + smoothstep(0.5, 0.9, local) * 0.5;
      }
    },
  };
};
