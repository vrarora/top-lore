import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeGlowTexture, randRange } from '../lib/sketch';
import { makeTextPlane } from '../lib/textPlane';
import { Drift } from '../lib/particles';
import { fogFadeGlsl, fogUniforms, syncFog } from '../lib/shaderFog';

const PINK = '#f088b0';
const TEAL = '#78c0c8';
const CREAM = '#fdf5e6';

const screenVert = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

// Pastel colour bars with rolling interference — the Good Day Dema broadcast.
const screenFrag = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vDepth;
  ${fogFadeGlsl}

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec2 uv = vUv;
    // occasional horizontal jitter
    float t = floor(uTime * 12.0 + uSeed * 40.0);
    float rowN = hash(vec2(floor(uv.y * 30.0), t));
    uv.x += (step(0.96, rowN) - 0.5) * 0.04 * step(0.96, rowN);
    // pastel bars
    float band = floor(uv.x * 7.0);
    vec3 bars[7];
    bars[0] = vec3(0.99, 0.96, 0.90);
    bars[1] = vec3(0.94, 0.53, 0.69);
    bars[2] = vec3(0.47, 0.75, 0.78);
    bars[3] = vec3(0.94, 0.85, 0.20);
    bars[4] = vec3(0.94, 0.53, 0.69);
    bars[5] = vec3(0.47, 0.75, 0.78);
    bars[6] = vec3(0.16, 0.14, 0.16);
    vec3 col = bars[int(mod(band, 7.0))];
    // rolling scanline shadow
    float roll = fract(uv.y + uTime * 0.11);
    col *= 0.92 + 0.08 * sin(roll * 40.0);
    col *= 0.85 + 0.15 * hash(uv * 300.0 + t);
    // vignette of the tube
    vec2 d = uv - 0.5;
    col *= 1.0 - dot(d, d) * 0.9;
    col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, vDepth));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const dragonVert = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vec3 p = position;
    // serpentine swim along the tube's local Z
    float w = p.z * 0.32;
    p.x += sin(w + uTime * 1.4) * 0.9;
    p.y += cos(w * 0.7 + uTime * 1.1) * 0.55;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vPos = mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const dragonFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uBelly;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    float up = vNormal.y * 0.5 + 0.5;
    vec3 col = mix(uColor, uBelly, up * 0.55);
    // woodcut-ish banding along the light
    float light = dot(vNormal, normalize(vec3(0.4, 0.8, 0.3))) * 0.5 + 0.5;
    col *= 0.72 + 0.28 * smoothstep(0.3, 0.8, light);
    float depth = length(vPos);
    float f = smoothstep(uFogNear, uFogFar, depth);
    col = mix(col, uFogColor, f);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * ACT 05 — SCALED AND ICY (2021–2023). The commercial break.
 * Blinding pastel cheer after the dark: pink fog, floating televisions
 * running the Good Day Dema broadcast, glossy balloons, confetti — and
 * Trash the Dragon swimming through the air. It is all propaganda:
 * "Scaled and Icy" is an anagram of "Clancy is dead".
 */
export const sai: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- Trash the Dragon -------------------------------------------------------
  const segments = ctx.quality.isTouch ? 90 : 140;
  const spine: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) spine.push(new THREE.Vector3(0, 0, -i * 1.35));
  const curve = new THREE.CatmullRomCurve3(spine);
  const dragonGeo = new THREE.TubeGeometry(curve, segments, 0.5, ctx.quality.isTouch ? 8 : 12, false);
  // taper the tail and neck by scaling radius via position (bake into geometry)
  {
    const pos = dragonGeo.attributes.position;
    const c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      c.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      const along = -c.z / (20 * 1.35); // 0 head → 1 tail
      const radius = 0.35 + Math.sin(Math.min(along, 1) * Math.PI) * 0.65;
      const t0 = curve.getPointAt(Math.min(Math.max(along, 0), 1));
      c.sub(t0).multiplyScalar(radius).add(t0);
      pos.setXYZ(i, c.x, c.y, c.z);
    }
    dragonGeo.computeVertexNormals();
  }
  const dragonMat = new THREE.ShaderMaterial({
    vertexShader: dragonVert,
    fragmentShader: dragonFrag,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(TEAL) },
      uBelly: { value: new THREE.Color(CREAM) },
      uFogColor: { value: new THREE.Color('#eee7dc') },
      uFogNear: { value: 8 },
      uFogFar: { value: 85 },
    },
  });
  const dragon = new THREE.Mesh(dragonGeo, dragonMat);
  at(0.45);
  dragon.position.set(tmp.x - 15, 11.5, tmp.z + 10);
  dragon.rotation.y = 0.12;
  group.add(dragon);

  // yellow flame at the mouth
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(240,216,0,1)'),
    color: '#f0d800',
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  flame.scale.setScalar(2.6);
  group.add(flame);

  ctx.rig.addPOI({ t: a + (b - a) * 0.42, span: 0.028, target: dragon.position.clone().add(new THREE.Vector3(2, -2.5, -8)), strength: 0.35 });

  // ---- floating televisions ------------------------------------------------------
  const tvBody = new THREE.MeshStandardMaterial({ color: '#efe3d0', roughness: 0.55 });
  const screenMats: THREE.ShaderMaterial[] = [];
  const tvs: THREE.Group[] = [];
  const TV_COUNT = 7;
  for (let i = 0; i < TV_COUNT; i++) {
    const tv = new THREE.Group();
    const w = randRange(1.6, 2.6);
    const h = w * 0.78;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.7), tvBody);
    tv.add(body);
    const mat = new THREE.ShaderMaterial({
      vertexShader: screenVert,
      fragmentShader: screenFrag,
      uniforms: { uTime: { value: 0 }, uSeed: { value: Math.random() }, ...fogUniforms() },
    });
    screenMats.push(mat);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.74), mat);
    screen.position.z = w * 0.36;
    tv.add(screen);
    at(0.24 + (i / TV_COUNT) * 0.68);
    const side = i % 2 === 0 ? -1 : 1;
    tv.position.set(tmp.x + side * randRange(4, 8.5), randRange(1.6, 5.4), tmp.z + randRange(-3, 3));
    tv.rotation.set(randRange(-0.12, 0.12), side * -0.7 + randRange(-0.25, 0.25), randRange(-0.08, 0.08));
    (tv as unknown as { userData: { phase: number } }).userData.phase = Math.random() * Math.PI * 2;
    tvs.push(tv);
    group.add(tv);
  }

  // ---- GOOD DAY DEMA billboard ------------------------------------------------------
  const billboard = makeTextPlane({
    text: 'GOOD DAY DEMA',
    font: "700 180px 'Archivo'",
    color: PINK,
    worldHeight: 1.5,
    letterSpacing: 22,
    opacity: 0.98,
  });
  at(0.3);
  billboard.position.set(tmp.x + 5.5, 6.8, tmp.z - 4);
  billboard.rotation.set(0, -0.5, -0.06);
  group.add(billboard);
  const subtitle = makeTextPlane({
    text: 'A PRODUCTION OF DMA ORG',
    font: "500 64px 'IBM Plex Mono'",
    color: '#4a4442',
    worldHeight: 0.34,
    letterSpacing: 14,
    opacity: 0.8,
  });
  subtitle.position.copy(billboard.position).add(new THREE.Vector3(-0.2, -1.15, 0));
  subtitle.rotation.copy(billboard.rotation);
  group.add(subtitle);

  // ---- balloons -----------------------------------------------------------------------
  const balloonGeo = new THREE.SphereGeometry(0.42, 20, 16);
  const balloonMats = [
    new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.18, metalness: 0.1 }),
    new THREE.MeshStandardMaterial({ color: TEAL, roughness: 0.18, metalness: 0.1 }),
    new THREE.MeshStandardMaterial({ color: '#f0d800', roughness: 0.18, metalness: 0.1 }),
  ];
  const balloons: THREE.Mesh[] = [];
  for (let i = 0; i < (ctx.quality.isTouch ? 12 : 20); i++) {
    const m = new THREE.Mesh(balloonGeo, balloonMats[i % 3]);
    at(randRange(0.1, 0.95));
    m.position.set(tmp.x + randRange(-9, 9), randRange(1, 6.5), tmp.z + randRange(-4, 4));
    m.scale.setScalar(randRange(0.7, 1.4));
    (m as unknown as { userData: { phase: number } }).userData.phase = Math.random() * Math.PI * 2;
    balloons.push(m);
    group.add(m);
  }

  // ---- confetti --------------------------------------------------------------------------
  at(0.5);
  const confetti = new Drift({
    count: ctx.quality.isTouch ? 200 : 320,
    box: { x: 26, y: 13, z: 85 },
    center: new THREE.Vector3(tmp.x, 4.5, tmp.z),
    color: PINK,
    color2: TEAL,
    size: [0.5, 1.2],
    velocity: new THREE.Vector3(0.2, -0.32, 0.06),
    wander: 1.3,
    opacity: 0.85,
  });
  group.add(confetti.points);

  const headPos = new THREE.Vector3();
  return {
    group,
    update(_local, _dt, elapsed) {
      confetti.update(elapsed);
      dragonMat.uniforms.uTime.value = elapsed;
      for (const m of screenMats) m.uniforms.uTime.value = elapsed;
      syncFog(ctx.scene, [dragonMat, ...screenMats]);
      // dragon drifts as a whole
      dragon.position.y = 11.5 + Math.sin(elapsed * 0.5) * 0.5;
      dragon.rotation.y = 0.12 + Math.sin(elapsed * 0.22) * 0.16;
      // flame follows the head (z=0 end of the tube, swim offset applied)
      headPos.set(Math.sin(elapsed * 1.4) * 0.9, Math.cos(elapsed * 1.1) * 0.55, 0.9);
      dragon.localToWorld(headPos);
      flame.position.copy(headPos);
      const flick = 0.75 + Math.sin(elapsed * 7.3) * 0.2;
      flame.material.opacity = 0.55 * flick;
      // tvs bob
      for (const tv of tvs) {
        const phase = (tv.userData as { phase: number }).phase;
        tv.position.y += Math.sin(elapsed * 0.7 + phase) * 0.0022;
        tv.rotation.z = Math.sin(elapsed * 0.4 + phase) * 0.05;
      }
      for (const bl of balloons) {
        const phase = (bl.userData as { phase: number }).phase;
        bl.position.y += Math.sin(elapsed * 0.55 + phase) * 0.0028;
      }
    },
  };
};
