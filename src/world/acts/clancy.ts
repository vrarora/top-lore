import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift } from '../lib/particles';

const RED = '#e03830';

const waterVert = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vView;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vec4 mv = viewMatrix * w;
    vView = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const waterFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uGlint;
  uniform vec3 uCityGlow;
  uniform vec3 uCityPos;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uNearEdge;
  varying vec3 vWorld;
  varying vec3 vView;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }

  void main() {
    // stretched noise reads as long low swells, not droplets
    vec2 p = vWorld.xz * vec2(0.55, 0.16);
    float n = noise(p + vec2(uTime * 0.05, uTime * 0.045))
            + noise(p * 3.1 - vec2(uTime * 0.08, 0.0)) * 0.5;
    vec3 col = uDeep * (0.7 + n * 0.35);
    // sparse moving glints
    float g = noise(vWorld.xz * vec2(2.4, 1.1) + vec2(uTime * 0.4, -uTime * 0.25));
    float glint = smoothstep(0.88, 0.985, g) * (0.3 + 0.7 * sin(uTime * 2.0 + g * 40.0));
    col += uGlint * glint * 0.25;
    // the city's red reflection lane — narrow and distant
    vec2 toCity = uCityPos.xz - vWorld.xz;
    float lane = exp(-abs(toCity.x) * 0.28) * smoothstep(70.0, 8.0, abs(toCity.y));
    col += uCityGlow * lane * (0.1 + 0.06 * n);
    float depth = length(vView);
    col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, depth));
    // the sea materializes out of the previous room instead of cutting in
    float edge = smoothstep(uNearEdge, uNearEdge - 26.0, vWorld.z);
    gl_FragColor = vec4(col, edge);
  }
`;

/**
 * ACT 06 — CLANCY (2024–2025). Paladin Strait.
 * A night crossing: black water, Ned watching from the rocks of Voldsøy,
 * red envelopes adrift on the wind, and — far ahead — the silhouette of
 * Dema glowing red. "I'm not as scared as I used to be."
 */
export const clancy: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- the strait ---------------------------------------------------------------
  at(0.95);
  const cityPos = new THREE.Vector3(tmp.x, 0, tmp.z - 26);
  at(0.5);
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: waterVert,
    fragmentShader: waterFrag,
    transparent: true,
    uniforms: {
      uNearEdge: { value: 0 },
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#2a171d') },
      uGlint: { value: new THREE.Color('#cfa5a5') },
      uCityGlow: { value: new THREE.Color(RED) },
      uCityPos: { value: cityPos },
      uFogColor: { value: new THREE.Color('#190d11') },
      uFogNear: { value: 6 },
      uFogFar: { value: 65 },
    },
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(220, 170), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.42, tmp.z);
  water.renderOrder = 1;
  // the leading edge of the sea sits just inside this act's own doorway
  const doorway = new THREE.Vector3();
  ctx.pathAt(a + 0.004, doorway);
  waterMat.uniforms.uNearEdge.value = doorway.z;
  group.add(water);

  // ---- Voldsøy: the rocks and Ned --------------------------------------------------
  {
    const rockMat = new THREE.MeshStandardMaterial({ color: '#241a1c', roughness: 1, flatShading: true });
    const rockGeo = new THREE.DodecahedronGeometry(1, 1);
    at(0.06);
    const rocks = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(rockGeo, rockMat);
      r.position.set(tmp.x - 5.5 + randRange(-2, 2), randRange(0.2, 1.2), tmp.z - 2 + randRange(-2, 2));
      r.scale.set(randRange(0.8, 2.2), randRange(0.5, 1.4), randRange(0.8, 1.8));
      r.rotation.set(randRange(0, 3), randRange(0, 3), randRange(0, 3));
      rocks.add(r);
    }
    group.add(rocks);

    // Ned — small antlered silhouette, watching you leave
    const sk = makeSketch(512);
    const c = sk.ctx;
    const ink = '#d9cfc4';
    // fuzzy round body: many overlapping scribble circles
    for (let i = 0; i < 9; i++) {
      roughCircle(c, 256 + randRange(-10, 10), 330 + randRange(-8, 8), 95 + randRange(-12, 12), ink, 3, 1, 6);
    }
    hatchFill(c, 180, 250, 150, 160, '#14100e', 8, 0.4, 4);
    // eyes
    c.globalAlpha = 0.95;
    c.fillStyle = ink;
    c.beginPath(); c.arc(225, 305, 9, 0, 7); c.fill();
    c.beginPath(); c.arc(285, 305, 9, 0, 7); c.fill();
    c.globalAlpha = 1;
    // antlers — branching strokes
    roughStroke(c, [[215, 245], [195, 175], [175, 130]], ink, 5, 3, 3);
    roughStroke(c, [[195, 175], [225, 150]], ink, 4, 2, 3);
    roughStroke(c, [[295, 245], [320, 170], [345, 125]], ink, 5, 3, 3);
    roughStroke(c, [[320, 170], [290, 145]], ink, 4, 2, 3);
    // little legs
    roughStroke(c, [[225, 420], [222, 455]], ink, 5, 2, 2);
    roughStroke(c, [[285, 420], [290, 455]], ink, 5, 2, 2);
    grain(c, 512, 500, '#888', 0.05);
    const ned = makeFlat(toTexture(sk), 1.7, 1.7, { opacity: 0.97 });
    at(0.06);
    ned.position.set(tmp.x - 5.4, 1.95, tmp.z - 2);
    ned.rotation.y = 0.5;
    group.add(ned);
    ctx.rig.addPOI({ t: a + (b - a) * 0.07, span: 0.02, target: ned.position.clone(), strength: 0.55 });
  }

  // ---- the rowboat -----------------------------------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#cbbfae';
    // hull
    roughStroke(c, [[120, 560], [220, 640], [480, 680], [760, 640], [880, 550]], ink, 9, 4, 6);
    roughStroke(c, [[120, 560], [200, 560], [480, 590], [780, 555], [880, 550]], ink, 7, 3, 5);
    hatchFill(c, 170, 560, 640, 100, '#241b14', 10, -0.1, 4);
    // plank lines
    roughStroke(c, [[190, 600], [800, 598]], ink, 3, 2, 3);
    roughStroke(c, [[220, 632], [760, 628]], ink, 3, 2, 3);
    // oars
    roughStroke(c, [[330, 585], [180, 420]], ink, 5, 3, 4);
    roughStroke(c, [[660, 585], [820, 430]], ink, 5, 3, 4);
    grain(c, 1024, 800, '#777', 0.05);
    const boat = makeFlat(toTexture(sk), 4.6, 4.6, { opacity: 0.97 });
    at(0.4);
    boat.position.set(tmp.x + 4.6, 1.5, tmp.z - 6);
    boat.rotation.y = -0.35;
    (boat as unknown as { userData: { baseY: number } }).userData.baseY = 1.5;
    group.add(boat);
    group.userData.boat = boat;
  }

  // ---- red envelopes ------------------------------------------------------------------
  const envSk = makeSketch(256);
  {
    const c = envSk.ctx;
    c.fillStyle = RED;
    c.fillRect(0, 40, 256, 176);
    // flap
    roughStroke(c, [[4, 46], [128, 130], [252, 46]], '#8f1c18', 4, 2, 2);
    // address lines
    for (let i = 0; i < 3; i++) {
      roughStroke(c, [[70, 150 + i * 18], [200 - i * 24, 150 + i * 18]], '#ffd9cf', 3, 1, 1.4);
    }
    // stamp
    c.strokeStyle = '#ffd9cf';
    c.globalAlpha = 0.8;
    c.strokeRect(206, 58, 34, 40);
    c.globalAlpha = 1;
  }
  const ENVS = ctx.quality.isTouch ? 26 : 42;
  const envGeo = new THREE.PlaneGeometry(0.36, 0.25);
  const envMat = new THREE.MeshBasicMaterial({ map: toTexture(envSk), side: THREE.DoubleSide, transparent: true });
  const envelopes = new THREE.InstancedMesh(envGeo, envMat, ENVS);
  const envSeeds: { base: THREE.Vector3; phase: number; spin: number }[] = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < ENVS; i++) {
    at(randRange(0.15, 0.98));
    envSeeds.push({
      base: new THREE.Vector3(tmp.x + randRange(-6, 6), randRange(0.9, 4.2), tmp.z + randRange(-3, 3)),
      phase: Math.random() * Math.PI * 2,
      spin: randRange(0.2, 0.7),
    });
  }
  group.add(envelopes);

  // ---- Dema on the horizon ---------------------------------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    // skyline of blind towers
    c.fillStyle = '#0c0709';
    let x = 0;
    while (x < 1024) {
      const w = randRange(46, 110);
      const h = randRange(180, 420);
      c.fillRect(x, 512 - h, w, h + 40);
      // sparse red windows
      for (let i = 0; i < w * h * 0.0006; i++) {
        c.fillStyle = Math.random() > 0.4 ? RED : '#7e1815';
        c.globalAlpha = randRange(0.5, 1);
        c.fillRect(x + randRange(6, w - 10), 512 - h + randRange(10, h - 20), 3.5, 5);
        c.globalAlpha = 1;
        c.fillStyle = '#0c0709';
      }
      x += w + randRange(2, 14);
    }
    const skyline = makeFlat(toTexture(sk), 90, 45, { opacity: 1 });
    skyline.position.copy(cityPos).setY(10);
    group.add(skyline);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(224,56,48,1)'),
      color: RED,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.scale.set(70, 34, 1);
    halo.position.copy(cityPos).setY(14);
    group.add(halo);
    ctx.rig.addPOI({ t: a + (b - a) * 0.82, span: 0.05, target: cityPos.clone().setY(6), strength: 0.5 });
  }

  // ---- spray ---------------------------------------------------------------------------------
  at(0.5);
  const spray = new Drift({
    count: ctx.quality.isTouch ? 120 : 200,
    box: { x: 30, y: 7, z: 90 },
    center: new THREE.Vector3(tmp.x, 2.5, tmp.z),
    color: '#c9a8a8',
    size: [0.25, 0.55],
    velocity: new THREE.Vector3(0.5, 0.06, 0.1),
    wander: 0.8,
    opacity: 0.28,
  });
  group.add(spray.points);

  return {
    group,
    update(_local, _dt, elapsed) {
      spray.update(elapsed);
      waterMat.uniforms.uTime.value = elapsed;
      const fog = ctx.scene.fog as THREE.Fog;
      (waterMat.uniforms.uFogColor.value as THREE.Color).copy(fog.color);
      waterMat.uniforms.uFogNear.value = fog.near;
      waterMat.uniforms.uFogFar.value = fog.far;
      // boat bobs
      const boat = group.userData.boat as THREE.Mesh;
      const baseY = (boat.userData as { baseY: number }).baseY;
      boat.position.y = baseY + Math.sin(elapsed * 0.8) * 0.08;
      boat.rotation.z = Math.sin(elapsed * 0.6) * 0.03;
      // envelopes tumble on the wind
      for (let i = 0; i < ENVS; i++) {
        const s = envSeeds[i];
        e.set(Math.sin(elapsed * s.spin + s.phase) * 0.6, elapsed * s.spin + s.phase, Math.cos(elapsed * s.spin * 0.7 + s.phase) * 0.4);
        q.setFromEuler(e);
        tmp.copy(s.base);
        tmp.y += Math.sin(elapsed * 0.5 + s.phase) * 0.25;
        tmp.x += Math.cos(elapsed * 0.3 + s.phase) * 0.3;
        m4.compose(tmp, q, one);
        envelopes.setMatrixAt(i, m4);
      }
      envelopes.instanceMatrix.needsUpdate = true;
    },
  };
};
