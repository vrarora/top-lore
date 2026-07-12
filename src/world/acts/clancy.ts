import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift, GlowPoints } from '../lib/particles';
import { smoothstep } from '../../core/math';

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
  uniform float uFarEdge;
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
    // squared response: dark troughs, readable crests. The response is
    // gentler near the camera so close water reads as night sea, not gloss.
    float depthN = smoothstep(6.0, 46.0, length(vView));
    vec3 col = uDeep * mix(0.5 + n * 0.35, 0.32 + n * n * 0.75, depthN);
    // sparse moving glints, finer and farther out
    float g = noise(vWorld.xz * vec2(3.2, 1.5) + vec2(uTime * 0.4, -uTime * 0.25));
    float glint = smoothstep(0.9, 0.985, g) * (0.3 + 0.7 * sin(uTime * 2.0 + g * 40.0));
    col += uGlint * glint * (0.12 + 0.25 * depthN);
    // the city's red reflection lane, rippling toward the horizon
    vec2 toCity = uCityPos.xz - vWorld.xz;
    float lane = exp(-abs(toCity.x) * 0.16) * smoothstep(85.0, 6.0, abs(toCity.y));
    col += uCityGlow * lane * (0.16 + 0.12 * n);
    float depth = length(vView);
    col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, depth));
    // the sea materializes out of the previous room instead of cutting in,
    // and dissolves again before the tower of the Breach
    float edge = smoothstep(uNearEdge, uNearEdge - 26.0, vWorld.z)
               * smoothstep(uFarEdge, uFarEdge + 24.0, vWorld.z);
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
      uFarEdge: { value: -1000 },
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color('#301c28') },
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
  // the leading edge of the sea sits just inside this act's own doorway,
  // and the sea dissolves again before the Breach begins its climb
  const doorway = new THREE.Vector3();
  // deep enough inside the act that no pale band shows from the pink room
  ctx.pathAt(a + 0.022, doorway);
  waterMat.uniforms.uNearEdge.value = doorway.z;
  ctx.pathAt(b + 0.012, doorway);
  waterMat.uniforms.uFarEdge.value = doorway.z;
  group.add(water);

  // a smoldering band where the sky meets the strait — horizon, not void
  {
    const sk = makeSketch(512);
    const c = sk.ctx;
    c.clearRect(0, 0, 512, 512);
    const grad = c.createLinearGradient(0, 140, 0, 512);
    grad.addColorStop(0, 'rgba(224,56,48,0)');
    grad.addColorStop(0.6, 'rgba(224,56,48,0.28)');
    grad.addColorStop(1, 'rgba(140,24,20,0.5)');
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 512);
    grain(c, 512, 800, '#7e1815', 0.12);
    // narrower than the skyline and tucked behind it, so the city's
    // silhouette always masks its lower edge
    const band = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 9),
      new THREE.MeshBasicMaterial({
        map: toTexture(sk),
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    );
    band.position.copy(cityPos).setY(6.5);
    band.position.z -= 4;
    band.renderOrder = 1;
    group.add(band);
  }

  // ---- Voldsøy: the headland --------------------------------------------------------
  // The island you leave: a sea cliff behind Ned that tapers to the water at
  // its seaward end, so the shore reads as a headland dissolving into the
  // strait — never a slab with a canvas edge.
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const crest: [number, number][] = [[0, 330]];
    // high plateau descending in broken steps to the waterline
    let x = 0;
    let y = 330;
    while (x < 850) {
      x += randRange(70, 130);
      const fall = (x / 850) * 260; // the profile leans seaward
      y = Math.min(Math.max(330 + fall + randRange(-70, 50), 240), 900);
      crest.push([Math.min(x, 850), y]);
    }
    crest.push([930, 960]);
    c.fillStyle = '#151013';
    c.beginPath();
    c.moveTo(0, 1024);
    for (const [px, py] of crest) c.lineTo(px, py);
    c.lineTo(930, 1024);
    c.closePath();
    c.fill();
    // pale worn rim along the crest, fault lines down the face
    roughStroke(c, crest, '#8d8176', 5, 3, 8);
    for (let i = 0; i < 4; i++) {
      const fx = randRange(80, 620);
      roughStroke(c, [[fx, randRange(380, 480)], [fx + randRange(-40, 40), randRange(760, 990)]], '#3a3034', 4, 2, 6);
    }
    grain(c, 1024, 1100, '#665', 0.06);
    const cliff = makeFlat(toTexture(sk), 42, 28, { opacity: 0.97 });
    at(0.05);
    // far enough off the walk that Ned reads against it, not on it, and the
    // bottom edge stays drowned below the waterline
    cliff.position.set(tmp.x - 26, 5.5, tmp.z - 16);
    cliff.rotation.y = 0.45;
    group.add(cliff);
  }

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
    const ned = makeFlat(toTexture(sk), 2.1, 2.1, { opacity: 0.97 });
    at(0.07);
    ned.position.set(tmp.x - 4.4, 2.1, tmp.z - 3);
    ned.rotation.y = 0.42;
    group.add(ned);
    // pale moonlight behind the watcher of Voldsøy
    group.add(new GlowPoints({
      positions: new Float32Array([ned.position.x - 0.4, ned.position.y + 0.5, ned.position.z - 1.2]),
      size: 3.2,
      map: makeGlowTexture('rgba(200,214,232,1)'),
      color: '#c8d6e8',
      opacity: 0.22,
      maxPx: 90,
    }).points);
    ctx.rig.addPOI({ t: a + (b - a) * 0.075, span: 0.022, target: ned.position.clone(), strength: 0.6 });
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
    boat.position.set(tmp.x + 3.4, 1.5, tmp.z - 7);
    boat.rotation.y = -0.35;
    (boat as unknown as { userData: { baseY: number } }).userData.baseY = 1.5;
    group.add(boat);
    group.userData.boat = boat;
    // a lantern hung at the bow — one warm point in the cold crossing
    const lantern = new GlowPoints({
      positions: new Float32Array([boat.position.x - 1.5, boat.position.y + 0.35, boat.position.z + 0.05]),
      size: 1.1,
      map: makeGlowTexture('rgba(255,190,110,1)'),
      color: '#ffbe6e',
      opacity: 0.65,
      maxPx: 34,
    });
    group.add(lantern.points);
    group.userData.lantern = lantern;
  }

  // ---- the bandito fleet -----------------------------------------------------------
  // You do not cross alone. Small dark boats ride the same swell at a
  // distance, each with one lantern — the few, heading for the walls.
  const fleetBoats: THREE.Mesh[] = [];
  {
    const sk = makeSketch(512);
    const c = sk.ctx;
    const ink = '#b5aaa0';
    const hull = '#a3968a';
    // low hull, two hunched figures, no faces — silhouettes at distance
    roughStroke(c, [[60, 330], [140, 380], [330, 396], [452, 372], [480, 322]], hull, 7, 3, 4);
    hatchFill(c, 90, 330, 360, 60, '#17120f', 8, -0.05, 3);
    roughCircle(c, 210, 292, 22, ink, 4, 2, 4);
    roughStroke(c, [[210, 314], [206, 350]], ink, 10, 2, 3);
    roughCircle(c, 320, 286, 24, ink, 4, 2, 4);
    roughStroke(c, [[320, 310], [318, 352]], ink, 11, 2, 3);
    // a raised oar
    roughStroke(c, [[380, 350], [452, 250]], hull, 4, 2, 3);
    grain(c, 512, 300, '#776', 0.05);
    const tex = toTexture(sk);
    const lanternTex = makeGlowTexture('rgba(255,190,110,1)');
    for (const [t, dx, dz, s] of [
      [0.34, -10, -8, 4.4],
      [0.55, 8.5, -11, 3.8],
      [0.66, -13, -16, 3.2],
    ] as const) {
      const boat = makeFlat(tex, s, s, { opacity: 0.95 });
      at(t);
      // hull line (canvas ~0.72 height) sits right at the waterline
      boat.position.set(tmp.x + dx, 0.42 + s * 0.24, tmp.z + dz);
      boat.rotation.y = dx > 0 ? -0.5 : 0.5;
      (boat.userData as { phase: number }).phase = Math.random() * Math.PI * 2;
      fleetBoats.push(boat);
      group.add(boat);
      group.add(new GlowPoints({
        positions: new Float32Array([boat.position.x + s * 0.28, boat.position.y + s * 0.06, boat.position.z + 0.1]),
        size: 1.2,
        map: lanternTex,
        color: '#ffbe6e',
        opacity: 0.75,
        maxPx: 26,
      }).points);
    }
    ctx.rig.addPOI({ t: a + (b - a) * 0.53, span: 0.024, target: fleetBoats[1].position.clone(), strength: 0.45 });
  }

  // ---- Nico over the strait ----------------------------------------------------------
  // "So few. So proud. So emotional. Hello, Clancy." — at the plaque beat a
  // hooded head and shoulders stand in the fog above the water, far too tall,
  // there and then not.
  let nicoMat: THREE.MeshBasicMaterial;
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#4a3037';
    // shoulders spanning the frame, hood a black hollow
    roughStroke(c, [[80, 1000], [150, 620], [330, 470], [430, 300], [512, 260], [600, 306], [690, 480], [880, 640], [950, 1000]], ink, 12, 5, 9);
    hatchFill(c, 200, 470, 640, 520, '#120a0d', 9, 0.18, 6);
    roughCircle(c, 512, 350, 64, '#050304', 10, 4, 5);
    // the faintest red rim where the city light catches the hood
    roughStroke(c, [[440, 292], [512, 262], [592, 300]], '#7e1815', 6, 2, 5);
    grain(c, 1024, 900, '#534', 0.07);
    const nico = makeFlat(toTexture(sk), 30, 30, { opacity: 0 });
    at(0.87);
    nico.position.set(tmp.x - 6, 11, tmp.z - 26);
    nico.rotation.y = 0.16;
    nicoMat = nico.material as THREE.MeshBasicMaterial;
    group.add(nico);
    ctx.rig.addPOI({ t: 0.828, span: 0.02, target: nico.position.clone().setY(8), strength: 0.55 });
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
  const envGeo = new THREE.PlaneGeometry(0.3, 0.21);
  const envMat = new THREE.MeshBasicMaterial({ map: toTexture(envSk), side: THREE.DoubleSide, transparent: true });
  const envelopes = new THREE.InstancedMesh(envGeo, envMat, ENVS);
  const envSeeds: { base: THREE.Vector3; phase: number; spin: number }[] = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < ENVS; i++) {
    at(randRange(0.15, 0.98));
    // kept clear of the camera line so none ever smears across the lens
    const side = Math.random() > 0.5 ? 1 : -1;
    envSeeds.push({
      base: new THREE.Vector3(tmp.x + side * randRange(1.8, 6), randRange(0.9, 4.2), tmp.z + randRange(-3, 3)),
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

    // the city's glow burns through the sea fog — the destination is
    // visible for the whole crossing
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(224,56,48,1)'),
      color: RED,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }));
    halo.scale.set(60, 26, 1);
    halo.position.copy(cityPos).setY(12);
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
    maxPx: 10,
  });
  group.add(spray.points);

  return {
    group,
    update(_local, _dt, elapsed, global) {
      spray.update(elapsed);
      waterMat.uniforms.uTime.value = elapsed;
      // Nico surfaces in the fog only around "Hello, Clancy." — a presence
      // you register, then lose again
      nicoMat.opacity =
        smoothstep(0.812, 0.828, global) * (1 - smoothstep(0.838, 0.852, global)) * 0.85;
      // the fleet rides the same swell as your boat
      for (const fb of fleetBoats) {
        const phase = (fb.userData as { phase: number }).phase;
        fb.position.y += Math.sin(elapsed * 0.7 + phase) * 0.0012;
        fb.rotation.z = Math.sin(elapsed * 0.55 + phase) * 0.035;
      }
      const fog = ctx.scene.fog as THREE.Fog;
      (waterMat.uniforms.uFogColor.value as THREE.Color).copy(fog.color);
      waterMat.uniforms.uFogNear.value = fog.near;
      waterMat.uniforms.uFogFar.value = fog.far;
      // boat bobs, lantern flickers with it
      const boat = group.userData.boat as THREE.Mesh;
      const baseY = (boat.userData as { baseY: number }).baseY;
      boat.position.y = baseY + Math.sin(elapsed * 0.8) * 0.08;
      boat.rotation.z = Math.sin(elapsed * 0.6) * 0.03;
      (group.userData.lantern as GlowPoints).opacity = 0.6 + Math.sin(elapsed * 6.1) * 0.08;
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
