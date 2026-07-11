import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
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
    col *= 1.0 - dot(d, d) * 0.55;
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
  // crosses the walk overhead: head sweeps in from the left mid-act,
  // the body arcs back over the path
  at(0.52);
  dragon.position.set(tmp.x - 6, 10.2, tmp.z - 12);
  dragon.rotation.y = -0.5;
  group.add(dragon);

  // the head — drawn, with an eye, horns and whiskers; Trash has a face
  {
    const sk = makeSketch(512);
    const c = sk.ctx;
    const line = '#2e6b74';
    // skull + snout profile, mouth slightly open
    roughStroke(c, [
      [150, 320], [140, 250], [170, 190], [240, 150], [330, 150], [400, 190],
      [452, 235], [470, 260], [420, 272], [458, 300], [420, 330], [340, 360], [230, 368], [150, 320],
    ], line, 8, 4, 4);
    // fill wash
    c.globalAlpha = 0.55;
    c.fillStyle = TEAL;
    c.beginPath();
    c.moveTo(150, 320);
    c.bezierCurveTo(130, 220, 220, 140, 330, 152);
    c.bezierCurveTo(410, 165, 465, 250, 455, 300);
    c.bezierCurveTo(400, 350, 240, 380, 150, 320);
    c.fill();
    c.globalAlpha = 1;
    // eye
    roughCircle(c, 300, 232, 26, line, 5, 3, 2);
    c.fillStyle = '#1d3f45';
    c.beginPath();
    c.arc(306, 236, 11, 0, Math.PI * 2);
    c.fill();
    // back-swept horns
    roughStroke(c, [[240, 158], [200, 90], [166, 52]], line, 7, 3, 3);
    roughStroke(c, [[300, 152], [280, 76], [258, 40]], line, 7, 3, 3);
    // whisker curls
    roughStroke(c, [[452, 250], [500, 238], [488, 214]], line, 4, 2, 3);
    roughStroke(c, [[440, 300], [498, 306], [486, 330]], line, 4, 2, 3);
    // cream belly line under the jaw
    roughStroke(c, [[170, 330], [280, 356], [380, 344]], CREAM, 6, 2, 3);
    // crossed planes so the face reads from any angle of the crossing
    const head = makeFlat(toTexture(sk), 2.6, 2.6, { opacity: 0.98 });
    head.rotation.y = Math.PI / 2;
    const head2 = head.clone();
    head2.rotation.y = Math.PI / 2 + 0.9;
    head.add(head2);
    dragon.add(head);
    dragon.userData.head = head;
  }

  // dorsal fins along the spine, riding the same swim wave
  const fins: THREE.Mesh[] = [];
  {
    const sk = makeSketch(256);
    const c = sk.ctx;
    roughStroke(c, [[40, 220], [128, 30], [216, 220]], '#2e6b74', 9, 3, 3);
    c.globalAlpha = 0.8;
    c.fillStyle = TEAL;
    c.beginPath();
    c.moveTo(48, 214);
    c.lineTo(128, 40);
    c.lineTo(208, 214);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
    const finTex = toTexture(sk);
    for (let i = 0; i < 5; i++) {
      const fin = makeFlat(finTex, 1.1 - i * 0.12, 1.1 - i * 0.12, { opacity: 0.95 });
      fin.rotation.y = Math.PI / 2;
      dragon.add(fin);
      fins.push(fin);
    }
  }

  // yellow flame at the mouth
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('rgba(240,216,0,1)'),
    color: '#f0d800',
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  flame.scale.setScalar(2.2);
  group.add(flame);

  ctx.rig.addPOI({ t: a + (b - a) * 0.5, span: 0.03, target: dragon.position.clone().add(new THREE.Vector3(1.5, -1.5, 1)), strength: 0.4 });

  // ---- the broadcast wall ------------------------------------------------------
  // Five televisions hang as a floating bank facing the walk at the
  // propaganda beat; two more drift deeper in the room.
  const tvBody = new THREE.MeshStandardMaterial({ color: '#efe3d0', roughness: 0.55 });
  const screenMats: THREE.ShaderMaterial[] = [];
  const tvs: THREE.Group[] = [];
  const makeTv = (w: number): THREE.Group => {
    const tv = new THREE.Group();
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
    (tv as unknown as { userData: { phase: number } }).userData.phase = Math.random() * Math.PI * 2;
    tvs.push(tv);
    group.add(tv);
    return tv;
  };
  {
    // the bank: a loose 3-over-2 arc, right of the walk, angled to face it
    at(0.3);
    const cx = tmp.x + 3.9;
    const cz = tmp.z - 10.5;
    const slots: [number, number, number, number][] = [
      // [dx, y, dz, size]
      [-1.2, 4.6, -0.4, 1.9],
      [1.15, 4.9, 0.3, 2.2],
      [3.3, 4.3, 1.2, 1.7],
      [-0.1, 2.4, 0.1, 2.4],
      [2.5, 2.1, 0.9, 1.9],
    ];
    for (const [dx, y, dz, size] of slots) {
      const tv = makeTv(size);
      tv.position.set(cx + dx, y, cz + dz);
      tv.rotation.set(randRange(-0.06, 0.06), -0.62 + randRange(-0.08, 0.08), randRange(-0.05, 0.05));
    }
    ctx.rig.addPOI({ t: a + (b - a) * 0.26, span: 0.026, target: new THREE.Vector3(cx + 0.8, 3.6, cz + 0.3), strength: 0.5 });
    // two strays deeper in
    for (let i = 0; i < 2; i++) {
      const tv = makeTv(randRange(1.6, 2.1));
      at(0.62 + i * 0.22);
      const side = i % 2 === 0 ? -1 : 1;
      tv.position.set(tmp.x + side * randRange(4.5, 6.5), randRange(1.8, 5), tmp.z + randRange(-3, 3));
      tv.rotation.set(randRange(-0.1, 0.1), side * -0.6 + randRange(-0.2, 0.2), randRange(-0.06, 0.06));
    }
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
  billboard.position.set(tmp.x - 5.2, 6.9, tmp.z - 6);
  billboard.rotation.set(0, 0.42, -0.05);
  group.add(billboard);
  const subtitle = makeTextPlane({
    text: 'A PRODUCTION OF DMA ORG',
    font: "500 64px 'IBM Plex Mono'",
    color: '#4a4442',
    worldHeight: 0.34,
    letterSpacing: 14,
    opacity: 0.8,
  });
  subtitle.position.copy(billboard.position).add(new THREE.Vector3(0.2, -1.15, 0));
  subtitle.rotation.copy(billboard.rotation);
  group.add(subtitle);

  // ---- balloons -----------------------------------------------------------------------
  const balloonGeo = new THREE.SphereGeometry(0.42, 20, 16);
  const balloonMats = [
    new THREE.MeshStandardMaterial({ color: PINK, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: TEAL, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ color: '#f0d800', roughness: 0.55 }),
  ];
  const balloons: THREE.Mesh[] = [];
  const stringPts: number[] = [];
  for (let i = 0; i < (ctx.quality.isTouch ? 10 : 16); i++) {
    const m = new THREE.Mesh(balloonGeo, balloonMats[i % 3]);
    at(randRange(0.1, 0.95));
    const bSide = Math.random() > 0.5 ? 1 : -1;
    m.position.set(tmp.x + bSide * randRange(2.5, 8), randRange(1.4, 6.2), tmp.z + randRange(-4, 4));
    m.scale.setScalar(randRange(0.7, 1.3));
    (m as unknown as { userData: { phase: number } }).userData.phase = Math.random() * Math.PI * 2;
    balloons.push(m);
    group.add(m);
    // a trailing string sells "balloon" instead of "sphere primitive"
    const r = 0.42 * m.scale.x;
    stringPts.push(m.position.x, m.position.y - r, m.position.z, m.position.x + randRange(-0.3, 0.3), m.position.y - r - randRange(1.6, 2.4), m.position.z + randRange(-0.2, 0.2));
  }
  {
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(stringPts), 3));
    group.add(new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ color: '#a08c92', transparent: true, opacity: 0.55 })));
  }

  // ---- confetti --------------------------------------------------------------------------
  at(0.5);
  const confetti = new Drift({
    count: ctx.quality.isTouch ? 200 : 320,
    box: { x: 26, y: 13, z: 85 },
    center: new THREE.Vector3(tmp.x, 4.5, tmp.z),
    color: PINK,
    color2: TEAL,
    size: [0.5, 1.1],
    velocity: new THREE.Vector3(0.2, -0.32, 0.06),
    wander: 1.3,
    opacity: 0.85,
    maxPx: 14,
  });
  group.add(confetti.points);

  // swim wave used by the tube shader — mirrored here so the head and fins
  // ride the same water
  const swimX = (z: number, t: number) => Math.sin(z * 0.32 + t * 1.4) * 0.9;
  const swimY = (z: number, t: number) => Math.cos(z * 0.32 * 0.7 + t * 1.1) * 0.55;
  const headPos = new THREE.Vector3();
  return {
    group,
    update(_local, _dt, elapsed) {
      confetti.update(elapsed);
      dragonMat.uniforms.uTime.value = elapsed;
      for (const m of screenMats) m.uniforms.uTime.value = elapsed;
      syncFog(ctx.scene, [dragonMat, ...screenMats]);
      // dragon drifts as a whole
      dragon.position.y = 8.6 + Math.sin(elapsed * 0.5) * 0.5;
      dragon.rotation.y = -0.38 + Math.sin(elapsed * 0.22) * 0.14;
      // the head rides the wave at the front of the tube
      const head = dragon.userData.head as THREE.Mesh;
      head.position.set(swimX(0.35, elapsed), swimY(0.35, elapsed) + 0.15, 0.35);
      head.rotation.z = Math.sin(elapsed * 1.1) * 0.09;
      // fins along the spine
      for (let i = 0; i < fins.length; i++) {
        const zi = -(3 + i * 3.6);
        const along = -zi / 27;
        const radius = 0.35 + Math.sin(Math.min(along, 1) * Math.PI) * 0.65;
        fins[i].position.set(swimX(zi, elapsed), swimY(zi, elapsed) + radius + 0.38, zi);
        fins[i].rotation.z = Math.cos(zi * 0.32 + elapsed * 1.4) * 0.22;
      }
      // flame puffs ahead of the snout
      headPos.set(swimX(1.7, elapsed), swimY(1.7, elapsed) - 0.1, 1.7);
      dragon.localToWorld(headPos);
      flame.position.copy(headPos);
      const flick = 0.75 + Math.sin(elapsed * 7.3) * 0.2;
      flame.material.opacity = 0.5 * flick;
      // tvs bob
      for (const tv of tvs) {
        const phase = (tv.userData as { phase: number }).phase;
        tv.position.y += Math.sin(elapsed * 0.7 + phase) * 0.0022;
        tv.rotation.z = Math.sin(elapsed * 0.4 + phase) * 0.04;
      }
      for (const bl of balloons) {
        const phase = (bl.userData as { phase: number }).phase;
        bl.position.y += Math.sin(elapsed * 0.55 + phase) * 0.0028;
      }
    },
  };
};
