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
    float depth = -mv.z;
    vDepth = depth;
    gl_PointSize = min(2.2 * (120.0 / depth), 30.0) * uPixelRatio * blink;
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
    // the stare must carry through the tower's fog
    float vis = mix(fogVisibility(vDepth), 1.0, 0.35);
    gl_FragColor = vec4(uColor, min(tex.a * 1.5, 1.0) * vBlink * vis);
  }
`;

/** One sprite carries a PAIR of eyes — gap and scale stay pixel-true. */
function makeEyePairTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  for (const cx of [40, 88]) {
    // wide hot plateau: the pair must survive small point sizes and fog
    const g = ctx.createRadialGradient(cx, 64, 0, cx, 64, 26);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.96)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 27, 37, 54, 54);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * ACT 07 — BREACH (2025– ). The ascent.
 * Up the bishops' tower through the dark: red eyes of every failed Clancy
 * watching from the canyon walls, debris lifted by the final seizing, the
 * merge — two silhouettes becoming one — the logo formed by dying hands,
 * and then: light. The Torchbearer refuses the robe. The cycle turns.
 */
export const breach: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- the canyon of the tower, drawn -------------------------------------------
  // Tall dark strips with ember-red rim lines and rare lit slits, tilted
  // slightly inward so the climb feels overlooked.
  const makeCanyonStrip = (): THREE.CanvasTexture => {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    let x = 10;
    while (x < 1010) {
      const w = randRange(220, 420);
      const h = randRange(700, 1000);
      const top = 1024 - h;
      c.fillStyle = '#180c0f';
      c.globalAlpha = 0.97;
      c.fillRect(x, top, w, h);
      c.globalAlpha = 1;
      roughStroke(c, [[x, 1024], [x, top], [x + w, top], [x + w, 1024]], '#7e2a26', 5, 2, 3);
      // rare red slit windows — the tower is watching
      if (Math.random() > 0.4) {
        c.fillStyle = '#ff3c32';
        for (let k = 0; k < 2; k++) {
          c.globalAlpha = randRange(0.35, 0.8);
          c.fillRect(x + randRange(30, w - 40), top + randRange(60, h * 0.6), 6, 18);
        }
        c.globalAlpha = 1;
      }
      x += w + randRange(10, 50);
    }
    grain(c, 1024, 1400, '#5a2320', 0.06);
    return toTexture(sk);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const strip = makeFlat(makeCanyonStrip(), 60, 60, { opacity: 0.98 });
      // the climb enters between them; far enough that the crossing only
      // ever catches their darkness, never their edges
      const t = 0.14 + i * 0.28;
      at(t);
      strip.position.set(tmp.x + side * (12 + i * 4), tmp.y + 22, tmp.z - 4);
      strip.rotation.y = side * -0.22;
      strip.rotation.z = side * 0.03;
      group.add(strip);
    }
  }

  // nine thin red columns circling the summit — the bishops, one last time
  const summitCols: THREE.Mesh[] = [];
  at(0.92);
  const summit = tmp.clone();
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    const colGeo = new THREE.CylinderGeometry(0.07, 0.07, 26, 6);
    const colMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.55, toneMapped: false });
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(summit.x + Math.cos(ang) * 13, summit.y + 2, summit.z + Math.sin(ang) * 13);
    summitCols.push(col);
    group.add(col);
  }

  // ---- the watching eyes --------------------------------------------------------------
  const PAIRS = ctx.quality.isTouch ? 38 : 56;
  const eyePos = new Float32Array(PAIRS * 3);
  const eyeSeed = new Float32Array(PAIRS);
  for (let i = 0; i < PAIRS; i++) {
    at(randRange(0.04, 0.65));
    const side = Math.random() > 0.5 ? 1 : -1;
    // close enough to the walk that every pair is felt, not inferred
    eyePos[i * 3] = tmp.x + side * randRange(3.2, 7.5);
    eyePos[i * 3 + 1] = tmp.y + randRange(-1.6, 3.8);
    eyePos[i * 3 + 2] = tmp.z + randRange(-6, 6);
    eyeSeed[i] = Math.random();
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
      uMap: { value: makeEyePairTexture() },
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
  const debrisMat = new THREE.MeshStandardMaterial({ color: '#4a3033', roughness: 1, flatShading: true, transparent: true });
  const debris = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS);
  const dSeeds: { t: number; radius: number; ang: number; speed: number; y: number; scale: number }[] = [];
  for (let i = 0; i < DEBRIS; i++) {
    dSeeds.push({
      // none near the summit: the dawn arrives through clean air
      t: randRange(0.28, 0.86),
      radius: randRange(4.5, 10),
      ang: Math.random() * Math.PI * 2,
      speed: randRange(0.08, 0.3),
      y: randRange(-3, 5),
      scale: randRange(0.5, 1.8),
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
    const merge = makeFlat(toTexture(sk), 10, 10, { opacity: 0.97 });
    at(0.46);
    merge.position.set(tmp.x - 5.4, tmp.y + 2.8, tmp.z - 9);
    merge.rotation.y = 0.38;
    group.add(merge);
    ctx.rig.addPOI({ t: a + (b - a) * 0.42, span: 0.028, target: merge.position.clone(), strength: 0.6 });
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
    const coin = makeFlat(toTexture(sk), 5.5, 5.5, { emissive: true });
    at(0.68);
    coin.position.set(tmp.x + 5.6, tmp.y + 2.8, tmp.z - 6);
    coin.rotation.y = -0.4;
    group.add(coin);
    group.userData.coin = coin;
    ctx.rig.addPOI({ t: a + (b - a) * 0.65, span: 0.024, target: coin.position.clone(), strength: 0.6 });
  }

  // ---- the light -----------------------------------------------------------------------------------
  // A vertical shaft you climb toward, flaring open at the summit — the
  // breach itself, not a lens blob.
  const gateGroup = new THREE.Group();
  at(1.12);
  const gatePos = new THREE.Vector3(tmp.x, tmp.y + 6, tmp.z - 12);
  {
    const sk = makeSketch(512);
    const c = sk.ctx;
    c.clearRect(0, 0, 512, 512);
    // narrow at the base, flaring toward the top
    const grad = c.createLinearGradient(0, 512, 0, 0);
    grad.addColorStop(0, 'rgba(255,244,214,0)');
    grad.addColorStop(0.35, 'rgba(255,244,214,0.35)');
    grad.addColorStop(0.8, 'rgba(255,244,214,0.9)');
    grad.addColorStop(1, 'rgba(255,244,214,1)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(226, 512);
    c.lineTo(286, 512);
    c.lineTo(400, 0);
    c.lineTo(112, 0);
    c.closePath();
    c.fill();
    grain(c, 512, 700, '#c9b78e', 0.08);
    const shaftMat = new THREE.MeshBasicMaterial({
      map: toTexture(sk),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(14, 34), shaftMat);
    shaft.position.copy(gatePos).add(new THREE.Vector3(0, 10, 0));
    gateGroup.add(shaft);
    const shaft2 = shaft.clone();
    shaft2.rotation.y = Math.PI / 2;
    gateGroup.add(shaft2);
    gateGroup.userData.shaftMat = shaftMat;
  }
  const gate = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(255,244,214,1)'),
    color: '#fff2cf',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  gate.position.copy(gatePos);
  gate.scale.set(26, 26, 1);
  gateGroup.add(gate);
  group.add(gateGroup);
  ctx.rig.addPOI({ t: b - 0.012, span: 0.03, target: gatePos.clone(), strength: 0.7 });

  // ---- rising sparks ----------------------------------------------------------------------------------
  at(0.6);
  const sparks = new Drift({
    count: ctx.quality.isTouch ? 160 : 260,
    box: { x: 26, y: 18, z: 80 },
    center: new THREE.Vector3(tmp.x, tmp.y + 4, tmp.z),
    color: RED,
    color2: '#ffca7d',
    size: [0.35, 1.0],
    velocity: new THREE.Vector3(0, 1.1, 0),
    wander: 0.6,
    opacity: 0.85,
    additive: true,
    maxPx: 14,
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
      // the lifted world settles as the light takes over
      debrisMat.opacity = 1 - smoothstep(0.82, 0.95, local);
      // the coin breathes
      const coin = group.userData.coin as THREE.Mesh;
      coin.scale.setScalar(1 + Math.sin(elapsed * 0.9) * 0.04);
      // the breach opens near the summit
      const open = smoothstep(0.55, 0.97, local);
      (gateGroup.userData.shaftMat as THREE.MeshBasicMaterial).opacity = open * 0.85;
      gate.material.opacity = open * 0.75;
      // summit columns fade in
      for (const col of summitCols) {
        (col.material as THREE.MeshBasicMaterial).opacity = 0.15 + smoothstep(0.5, 0.9, local) * 0.5;
      }
    },
  };
};
