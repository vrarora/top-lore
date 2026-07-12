import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { makeTerrain, fbm2 } from '../lib/terrain';
import { Drift, GlowPoints } from '../lib/particles';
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
    float depth = -mv.z;
    gl_PointSize = min((85.0 + aSeed * 40.0) * flick * (14.0 / depth), 84.0) * uPixelRatio;
    vSeed = aSeed;
    vDepth = depth;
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
 * The vista: an olive valley under night fog, a chain of torches lining the
 * descent ("wait for the torches"), yellow petals raining from the cliffs
 * ("Cover me!"), windblown bandito tape, the vulture, and the camp.
 */
export const trench: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- valley terrain --------------------------------------------------------
  at(0.5);
  const centerZ = tmp.z - 12; // pulled deep so no hillside leaks into Dema
  const smooth01 = (v: number, lo: number, hi: number) => {
    const k = Math.min(Math.max((v - lo) / (hi - lo), 0), 1);
    return k * k * (3 - 2 * k);
  };
  const rawHeight = (x: number, z: number) =>
    (fbm2(x * 0.045, z * 0.045) * 3.2 +
      fbm2(x * 0.012 + 7, z * 0.012) * 4.0) *
      // carve a walking hollow along the path so hills never crowd the camera
      (0.3 + 0.7 * smooth01(Math.abs(x), 2.5, 10)) +
    Math.pow(Math.min(Math.abs(x) / 26, 1), 1.8) * 20;
  const heightAt = (x: number, z: number) => {
    const zw = -z; // depth into the journey, positive
    const near = smooth01(zw, 269, 277); // rises out of the wall's shadow
    const far = 1 - smooth01(zw, 352, 382); // melts away before the pink room
    return rawHeight(x, z) * near * far;
  };
  const terrainMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, vertexColors: true });
  const terrain = makeTerrain(150, 130, ctx.quality.isTouch ? 60 : 88, (x, z) => heightAt(x, z + centerZ), terrainMat);
  terrain.position.set(0, 0, centerZ);
  // painted elevation: dark valley floor → olive slopes → pale worn crests
  {
    const pos = terrain.geometry.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const floor = new THREE.Color('#313d20');
    const slope = new THREE.Color('#59653a');
    const crest = new THREE.Color('#8d8d60');
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i);
      c.copy(floor).lerp(slope, smooth01(h, 0.4, 6.5)).lerp(crest, smooth01(h, 9, 19));
      const jitter = 1 + (fbm2(pos.getX(i) * 0.6, pos.getZ(i) * 0.6) - 0.5) * 0.16;
      colors[i * 3] = c.r * jitter;
      colors[i * 3 + 1] = c.g * jitter;
      colors[i * 3 + 2] = c.b * jitter;
    }
    terrain.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  group.add(terrain);

  // ---- the torch chain -----------------------------------------------------
  // The first torches hug the descent so the crest vista pays off, then the
  // chain strides out across the hills.
  const TORCHES = 18;
  const flamePos = new Float32Array(TORCHES * 3);
  const flameSeeds = new Float32Array(TORCHES);
  const poolPos = new Float32Array(TORCHES * 3);
  const polePts: number[] = [];
  for (let i = 0; i < TORCHES; i++) {
    const nearGroup = i < 7;
    // the first seven torches read as a chain marching down the descent
    const t = nearGroup ? 0.045 + i * 0.038 : 0.32 + ((i - 7) / 10) * 0.58;
    at(t);
    const side = i % 2 === 0 ? -1 : 1;
    const x = tmp.x + side * (nearGroup ? randRange(3.6, 5.4) : randRange(9, 24));
    const z = tmp.z + (nearGroup ? randRange(-1, 1) : randRange(-4, 4));
    const y = Math.max(heightAt(x, z), 0) + 0.2;
    flamePos[i * 3] = x;
    flamePos[i * 3 + 1] = y + 1.62;
    flamePos[i * 3 + 2] = z;
    flameSeeds[i] = Math.random();
    poolPos[i * 3] = x;
    poolPos[i * 3 + 1] = y + 0.12;
    poolPos[i * 3 + 2] = z;
    const lean = randRange(-0.12, 0.12);
    polePts.push(x, y, z, x + lean, y + 1.55, z);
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
  group.add(new THREE.LineSegments(poleGeo, new THREE.LineBasicMaterial({ color: '#57503c', transparent: true, opacity: 0.85 })));

  // firelight pooling under each torch
  group.add(new GlowPoints({
    positions: poolPos,
    size: 1.9,
    map: makeGlowTexture('rgba(255,180,94,1)'),
    color: '#ffb45e',
    opacity: 0.22,
    maxPx: 40,
  }).points);

  // valley haze — a low warm band on the horizon separates land from sky
  {
    const hazeSk = makeSketch(512);
    const hc = hazeSk.ctx;
    hc.clearRect(0, 0, 512, 512);
    const grad = hc.createLinearGradient(0, 160, 0, 512);
    grad.addColorStop(0, 'rgba(190,180,90,0)');
    grad.addColorStop(0.55, 'rgba(190,180,90,0.32)');
    grad.addColorStop(1, 'rgba(150,140,70,0.5)');
    hc.fillStyle = grad;
    hc.fillRect(0, 0, 512, 512);
    grain(hc, 512, 300, '#6b6430', 0.05);
    const hazeMat = new THREE.MeshBasicMaterial({
      map: toTexture(hazeSk),
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    // a low rim of warmth mostly hidden behind the far hills
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(120, 12), hazeMat);
    at(0.78);
    haze.position.set(tmp.x, 2.4, tmp.z - 20);
    haze.renderOrder = 1;
    group.add(haze);
  }

  // vista POI from the wall crest: look down the valley at the torch chain
  at(0.3);
  ctx.rig.addPOI({ t: a + (b - a) * 0.05, span: 0.032, target: new THREE.Vector3(tmp.x, 2.2, tmp.z), strength: 0.55 });

  // ---- yellow petals ------------------------------------------------------------
  at(0.45);
  const petals = new Drift({
    count: ctx.quality.isTouch ? 200 : 340,
    box: { x: 30, y: 14, z: 95 },
    center: new THREE.Vector3(tmp.x, 5, tmp.z),
    color: YELLOW,
    color2: '#ffb84d',
    size: [0.5, 1.1],
    velocity: new THREE.Vector3(0.35, -0.5, 0.1),
    wander: 1.1,
    opacity: 0.9,
    maxPx: 15,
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
    const geo = new THREE.PlaneGeometry(randRange(2.2, 3.8), 0.26, 24, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tapeTex, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    const tape = new THREE.Mesh(geo, mat);
    // mid-act, low to the ground so the hills always backdrop them; passed
    // at reading distance, never a bright stroke hanging in open sky
    at(0.45 + (i / 7) * 0.38);
    tape.position.set(tmp.x + randRange(-5, 5), randRange(0.9, 2.4), tmp.z + randRange(-3, 3));
    tape.rotation.set(randRange(-0.4, 0.4), randRange(0, Math.PI), randRange(-0.3, 0.3));
    (tape as unknown as { userData: { phase: number } }).userData.phase = Math.random() * Math.PI * 2;
    tapes.push(tape);
    group.add(tape);
  }

  // ---- the vulture -----------------------------------------------------------------
  // Hunched on a dead tree that actually stands on the valley floor. The
  // body hatching is clipped to the silhouette — no charcoal spilling into
  // the air around the bird.
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#d8d2c0';
    const body: [number, number][] = [
      [380, 700], [330, 570], [360, 440], [470, 380], [620, 390], [700, 470], [710, 590], [660, 700],
    ];
    // shade the mass first, clipped inside the silhouette
    c.save();
    c.beginPath();
    body.forEach(([px, py], i) => (i === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
    c.closePath();
    c.clip();
    hatchFill(c, 320, 370, 400, 340, '#141711', 9, -0.8, 5);
    c.restore();
    // hunched outline over the shading
    roughStroke(c, [...body, body[0]], ink, 9, 4, 7);
    // neck + head, hooked beak
    roughStroke(c, [[470, 400], [450, 310], [480, 240], [540, 220], [590, 245], [600, 280], [560, 290]], ink, 7, 4, 5);
    roughCircle(c, 530, 252, 8, ink, 5, 2, 2);
    // wing fold lines, kept inside the mass
    for (let i = 0; i < 5; i++) {
      roughStroke(c, [[410 + i * 22, 450 + i * 18], [610 - i * 12, 520 + i * 26]], ink, 4, 2, 4);
    }
    // the dead tree: branch under the talons, trunk down past the frame edge
    roughStroke(c, [[300, 720], [520, 706], [740, 726]], '#a89a80', 9, 3, 6);
    roughStroke(c, [[500, 710], [488, 850], [502, 1014]], '#a89a80', 12, 3, 5);
    roughStroke(c, [[492, 800], [420, 862]], '#8d8168', 6, 2, 4);
    roughStroke(c, [[498, 880], [578, 950]], '#8d8168', 6, 2, 4);
    grain(c, 1024, 1200, '#777', 0.05);
    const vulture = makeFlat(toTexture(sk), 7, 7, { opacity: 0.96 });
    at(0.62);
    const vx = tmp.x + 6;
    const vz = tmp.z - 5;
    // trunk bottom (canvas y≈1014) meets the terrain, slightly buried
    const groundY = Math.max(heightAt(vx, vz), 0);
    vulture.position.set(vx, groundY + 3.3, vz);
    vulture.rotation.y = -0.42;
    group.add(vulture);
    ctx.rig.addPOI({ t: a + (b - a) * 0.59, span: 0.022, target: vulture.position.clone(), strength: 0.55 });
  }

  // ---- the bandito camp ---------------------------------------------------------------
  // On solid valley floor at the recapture beat — past local ~0.9 the terrain
  // is already melting toward the pink room, and an ungrounded tent there
  // reads as a random triangle floating on the hillside.
  {
    const campGroup = new THREE.Group();
    at(0.84);
    const cx = tmp.x - 5;
    const cz = tmp.z - 2;
    const cy = Math.max(heightAt(cx, cz), 0);
    // tents: rough triangles, each footed on the terrain where it stands
    for (let i = 0; i < 3; i++) {
      const sk = makeSketch(256);
      const c = sk.ctx;
      roughStroke(c, [[40, 220], [128, 40], [216, 220], [40, 220]], '#cfc7ae', 7, 3, 5);
      hatchFill(c, 60, 100, 140, 116, '#3d3a2a', 10, 0.9, 4);
      const tent = makeFlat(toTexture(sk), 2.2, 2.2, { opacity: 0.95 });
      const tx = cx + Math.cos(i * 2.1) * 2.6;
      const tz = cz + Math.sin(i * 2.1) * 2.6;
      tent.position.set(tx, Math.max(heightAt(tx, tz), 0) + 0.95, tz);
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
    campGroup.add(new GlowPoints({
      positions: new Float32Array([cx, cy + 0.15, cz]),
      size: 3,
      map: makeGlowTexture('rgba(255,180,94,1)'),
      color: '#ffb45e',
      opacity: 0.34,
      maxPx: 80,
    }).points);
    group.add(campGroup);
    ctx.rig.addPOI({ t: a + (b - a) * 0.82, span: 0.022, target: new THREE.Vector3(cx, cy + 1, cz), strength: 0.5 });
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
