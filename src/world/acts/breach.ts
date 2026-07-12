import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift, GlowPoints } from '../lib/particles';
import { smoothstep } from '../../core/math';
import { fogFadeGlsl, fogUniforms, syncFog } from '../lib/shaderFog';

const RED = '#dc2422';
/** The eye wall's color when the final seizing flares through it. */
const EYE_FLARE = new THREE.Color('#ff8a70');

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
      // corridor walls running ALONG the climb, never across it — a plane
      // crossing the walk veils the story panels staged behind it (the merge
      // was rendering through a strip's dark texture)
      const t = 0.14 + i * 0.28;
      at(t);
      strip.position.set(tmp.x + side * (13 + i * 3), tmp.y + 22, tmp.z - 14);
      strip.rotation.y = side * -1.22;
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
      // none near the summit, and never close enough to park in front of
      // the lens or the story panels
      t: randRange(0.28, 0.86),
      radius: randRange(5.5, 11),
      ang: Math.random() * Math.PI * 2,
      speed: randRange(0.08, 0.3),
      y: randRange(-3, 5),
      scale: randRange(0.5, 1.8),
    });
  }
  group.add(debris);

  // ---- the finale: the snap and the final seizing ---------------------------------
  // "Nico snaps Clancy's antlers. Dying, Clancy performs one final seizing."
  // A confrontation tableau at the plaque beat: Nico towering over a kneeling
  // Clancy, the antlers in his grip. The snap is driven by progress (scrub-
  // safe), then a red stream pours out of Clancy and into the hood.
  // staged right of the walk — the plaque at this beat reads on the left.
  // Kept tight to the path: portrait windows have a much narrower horizontal
  // FOV than the 16:9 audit frame, and the climax must never sit off-screen.
  const tableau = new THREE.Group();
  at(0.19);
  tableau.position.set(tmp.x + 5.2, tmp.y + 2.4, tmp.z - 12);
  tableau.rotation.y = -0.5;
  group.add(tableau);
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#f0e7dc';
    // Nico — a massed wall of robe filling the right half, bent over his prize
    const robe: [number, number][] = [
      [590, 960], [588, 500], [628, 290], [716, 190], [806, 232], [856, 440], [880, 960],
    ];
    c.save();
    c.beginPath();
    robe.forEach(([px, py], i) => (i === 0 ? c.moveTo(px, py) : c.lineTo(px, py)));
    c.closePath();
    c.clip();
    hatchFill(c, 560, 180, 350, 800, '#191014', 5, 0.2, 5);
    hatchFill(c, 560, 180, 350, 800, '#120a0d', 8, -0.5, 4);
    c.restore();
    roughStroke(c, [...robe], ink, 10, 4, 7);
    // the hood hollow, rimmed with the faintest red
    c.fillStyle = '#050304';
    c.beginPath();
    c.ellipse(730, 272, 46, 52, -0.15, 0, 7);
    c.fill();
    roughStroke(c, [[688, 240], [730, 218], [774, 246]], '#7e1815', 6, 2, 4);
    // his arm reaching down into the center — the grip on the antlers
    roughStroke(c, [[606, 420], [520, 462], [458, 458]], ink, 10, 4, 5);
    // Clancy — collapsed onto his knees, head hanging, arms spent
    roughCircle(c, 308, 592, 36, ink, 6, 3, 5);
    roughStroke(c, [[316, 628], [348, 682], [342, 742]], ink, 17, 4, 6); // hunched spine
    roughStroke(c, [[342, 742], [272, 782], [290, 836]], ink, 12, 3, 5); // folded leg
    roughStroke(c, [[348, 748], [326, 838]], ink, 10, 3, 4); // trailing shin
    roughStroke(c, [[326, 662], [262, 752]], ink, 8, 3, 4); // propping arm
    roughStroke(c, [[350, 668], [396, 766]], ink, 8, 3, 4); // hanging arm
    hatchFill(c, 300, 640, 62, 110, '#0d0708', 7, 0.4, 4);
    // self-composite: jittered strokes draw at low alpha and the finale sits
    // in the darkest room of the walk — double the ink so the beat reads
    c.drawImage(sk.canvas, 0, 0);
    grain(c, 1024, 1300, '#866', 0.06);
    // emissive: the climax must read against the dark strips, not sink into them
    tableau.add(makeFlat(toTexture(sk), 9.5, 9.5, { opacity: 0.97, emissive: true }));
    // a low blood-red wash behind the pair — stage light, not bokeh
    tableau.add(new GlowPoints({
      positions: new Float32Array([0.9, 1.1, -1.4, -1.5, -0.5, -1.4]),
      size: 4.2,
      map: makeGlowTexture('rgba(190,32,30,1)'),
      color: '#be201e',
      opacity: 0.3,
      maxPx: 130,
    }).points);
  }
  // the antlers — two halves in Nico's grip, whole until the beat
  const antlerHalf = (dir: 1 | -1): THREE.Mesh => {
    const sk = makeSketch(256);
    const c = sk.ctx;
    const ink = '#e6dbc4';
    const x0 = 128;
    // main beam curving up and outward, with two tines
    roughStroke(c, [[x0, 210], [x0 + dir * 26, 150], [x0 + dir * 58, 96], [x0 + dir * 96, 58]], ink, 7, 3, 3);
    roughStroke(c, [[x0 + dir * 26, 150], [x0 + dir * 62, 140]], ink, 5, 2, 3);
    roughStroke(c, [[x0 + dir * 58, 96], [x0 + dir * 30, 62]], ink, 5, 2, 3);
    c.drawImage(sk.canvas, 0, 0); // double the ink; see the tableau note
    grain(c, 256, 160, '#877', 0.05);
    return makeFlat(toTexture(sk), 1.9, 1.9, { opacity: 0.97, emissive: true });
  };
  const antlerL = antlerHalf(-1);
  const antlerR = antlerHalf(1);
  // the grip point, in tableau space (canvas 458,458 on the 9.5-unit flat)
  const gripX = ((458 / 1024) - 0.5) * 9.5;
  const gripY = (0.5 - (458 / 1024)) * 9.5;
  antlerL.position.set(gripX - 0.08, gripY, 0.06);
  antlerR.position.set(gripX + 0.08, gripY, 0.06);
  tableau.add(antlerL, antlerR);
  // Clancy's eyes — they go red when he seizes (canvas 311,600, head bowed)
  const eyeX = ((311 / 1024) - 0.5) * 9.5;
  const eyeY = (0.5 - (600 / 1024)) * 9.5;
  const clancyEyes = new GlowPoints({
    positions: new Float32Array([eyeX - 0.14, eyeY, 0.1, eyeX + 0.14, eyeY, 0.1]),
    size: 0.7,
    map: makeGlowTexture('rgba(255,64,50,1)'),
    color: '#ff4032',
    opacity: 0,
    maxPx: 26,
  });
  tableau.add(clancyEyes.points);
  // the seizing — everything he has left, poured up into the hood
  const seizeStream = new Drift({
    count: ctx.quality.isTouch ? 60 : 90,
    box: { x: 3.2, y: 3.6, z: 0.9 },
    center: new THREE.Vector3(0.1, 0.7, 0.3),
    color: '#ff4032',
    color2: '#ffb066',
    size: [0.18, 0.5],
    velocity: new THREE.Vector3(1.8, 1.3, 0),
    wander: 0.35,
    opacity: 0,
    additive: true,
    maxPx: 9,
  });
  tableau.add(seizeStream.points);
  // the window stretches past the walk-by: you leave, but you cannot look away
  ctx.rig.addPOI({ t: 0.878, span: 0.034, target: tableau.position.clone(), strength: 0.72 });

  // ---- the merge ---------------------------------------------------------------------------
  {
    const sk = makeSketch(1024);
    const c = sk.ctx;
    const ink = '#f0e7dc';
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
    // composite twice: this panel sits deepest in the dark and reads farthest
    c.drawImage(sk.canvas, 0, 0);
    c.drawImage(sk.canvas, 0, 0);
    grain(c, 1024, 1400, '#866', 0.06);
    const merge = makeFlat(toTexture(sk), 10, 10, { opacity: 0.97, emissive: true });
    at(0.46);
    merge.position.set(tmp.x - 4.4, tmp.y + 2.8, tmp.z - 11);
    merge.rotation.y = 0.42;
    group.add(merge);
    // the same blood-red stage wash as the confrontation — one visual system
    const mergeWash = new GlowPoints({
      positions: new Float32Array([
        merge.position.x + 0.6, merge.position.y + 0.6, merge.position.z - 1.4,
        merge.position.x - 1.4, merge.position.y - 0.6, merge.position.z - 1.4,
      ]),
      size: 5.2,
      map: makeGlowTexture('rgba(190,32,30,1)'),
      color: '#be201e',
      opacity: 0.3,
      maxPx: 140,
    });
    group.add(mergeWash.points);
    // and a hot ember where the reaching hands meet — the merge is the one
    // luminous event in this room; it should burn (canvas 472,360 → local
    // (-0.27, +1.37) on the 10-unit flat)
    const weaveGlow = new GlowPoints({
      positions: new Float32Array([
        merge.position.x - 0.2, merge.position.y + 1.35, merge.position.z + 0.15,
      ]),
      size: 1.6,
      map: makeGlowTexture('rgba(255,72,52,1)'),
      color: '#ff4834',
      opacity: 0.55,
      maxPx: 60,
    });
    group.add(weaveGlow.points);
    group.userData.weaveGlow = weaveGlow;
    ctx.rig.addPOI({ t: a + (b - a) * 0.42, span: 0.028, target: merge.position.clone(), strength: 0.68 });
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
    coin.position.set(tmp.x + 4.6, tmp.y + 2.8, tmp.z - 8);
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
  ctx.rig.addPOI({ t: 0.958, span: 0.022, target: gatePos.clone(), strength: 0.7 });

  // ---- the torch in the dark -------------------------------------------------------
  // After the breach's flash the world goes out. What's left, ahead of the
  // last step of the walk: the Torchbearer, already walking back down into
  // Trench, torch raised. The refusal, made visible. Try again.
  const end = new THREE.Vector3();
  ctx.pathAt(0.9999, end);
  const beforeEnd = new THREE.Vector3();
  ctx.pathAt(0.985, beforeEnd);
  const outDir = end.clone().sub(beforeEnd).normalize();
  // offset right and below the gaze line: the epilogue card owns the center
  // of the final frame — the Torchbearer must never hide behind its type
  const bearerPos = end.clone().add(outDir.multiplyScalar(16));
  bearerPos.x += 4.4;
  bearerPos.y = end.y - 2.6;
  let bearerMat: THREE.MeshBasicMaterial;
  let torchFlame: THREE.Sprite;
  let torchPool: GlowPoints;
  {
    const sk = makeSketch(512);
    const c = sk.ctx;
    const ink = '#e8ddcc';
    // a small figure from behind, mid-stride into the dark
    roughCircle(c, 250, 148, 28, ink, 5, 3, 4);
    roughStroke(c, [[250, 176], [246, 236], [242, 306]], ink, 24, 4, 5);
    hatchFill(c, 216, 190, 66, 118, '#0c0809', 7, 0.5, 3);
    roughStroke(c, [[238, 306], [220, 428]], ink, 9, 3, 4);
    roughStroke(c, [[252, 306], [266, 424]], ink, 9, 3, 4);
    // the raised arm, the shaft, the wrapped head
    roughStroke(c, [[260, 212], [328, 152]], ink, 8, 3, 4);
    roughStroke(c, [[328, 152], [342, 62]], '#c8b294', 7, 3, 3);
    hatchFill(c, 326, 44, 32, 28, '#e8a24c', 4, 0.2, 3);
    c.drawImage(sk.canvas, 0, 0); // double the ink; the night is total out here
    grain(c, 512, 400, '#777', 0.05);
    const bearer = makeFlat(toTexture(sk), 3.2, 3.2, { opacity: 0 });
    bearer.position.copy(bearerPos);
    bearer.rotation.y = 0.12;
    bearerMat = bearer.material as THREE.MeshBasicMaterial;
    group.add(bearer);

    // the flame: one warm point the night cannot put out. Offset maps the
    // drawn torch head (canvas 342,62 on the 512-px, 3.2-unit flat):
    // ((342/512)-0.5)*3.2 = +0.54, (0.5-62/512)*3.2 = +1.41
    const flamePos = bearerPos.clone().add(new THREE.Vector3(0.54, 1.41, 0.02));
    torchFlame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture('rgba(255,186,96,1)'),
      color: '#ffc06a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }));
    torchFlame.position.copy(flamePos);
    torchFlame.scale.set(1.5, 2.1, 1);
    group.add(torchFlame);
    // firelight catching the bearer's shoulders and the ground
    torchPool = new GlowPoints({
      positions: new Float32Array([
        bearerPos.x + 0.2, bearerPos.y + 0.3, bearerPos.z + 0.2,
        bearerPos.x, bearerPos.y - 1.5, bearerPos.z,
      ]),
      size: 1.9,
      map: makeGlowTexture('rgba(255,168,88,1)'),
      color: '#ffa858',
      opacity: 0,
      maxPx: 42,
    });
    group.add(torchPool.points);
    // a nod, not a pull: a strong POI would re-center him behind the card
    ctx.rig.addPOI({ t: 0.992, span: 0.03, target: flamePos.clone(), strength: 0.2 });
  }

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
    update(local, _dt, elapsed, global) {
      sparks.update(elapsed);
      eyeMat.uniforms.uTime.value = elapsed;
      syncFog(ctx.scene, [eyeMat]);

      // -- the finale beats, all driven by global progress (scrub-safe) --
      // the snap: the halves shear apart and drop
      const snap = smoothstep(0.876, 0.89, global);
      antlerL.rotation.z = -0.15 - snap * 1.0;
      antlerL.position.y = gripY - snap * 1.7;
      antlerL.position.x = gripX - 0.08 - snap * 0.55;
      antlerR.rotation.z = 0.15 + snap * 1.25;
      antlerR.position.y = gripY - snap * 2.1;
      antlerR.position.x = gripX + 0.08 + snap * 0.4;
      // the final seizing: his eyes light, and he pours himself into Nico —
      // timed while the gaze POI still holds the tableau on the way out
      const seize = smoothstep(0.886, 0.895, global) * (1 - smoothstep(0.918, 0.932, global));
      clancyEyes.opacity = seize * 0.9;
      seizeStream.opacity = seize * 0.85;
      seizeStream.update(elapsed);
      // the room feels it: a hard flinch at the snap, a long shudder after
      ctx.post.glitch +=
        smoothstep(0.874, 0.878, global) * (1 - smoothstep(0.883, 0.896, global)) * 0.7 +
        seize * 0.4;
      // every failed escape flares with him
      (eyeMat.uniforms.uColor.value as THREE.Color).setHex(0xff3c32)
        .lerp(EYE_FLARE, seize * 0.85);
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
      // the coin breathes; the merge point smolders
      const coin = group.userData.coin as THREE.Mesh;
      coin.scale.setScalar(1 + Math.sin(elapsed * 0.9) * 0.04);
      (group.userData.weaveGlow as GlowPoints).opacity =
        0.45 + Math.sin(elapsed * 2.3) * 0.12 + Math.sin(elapsed * 5.1) * 0.05;
      // the breach opens near the summit — then the light itself goes out
      // as the night takes the world (Experience's nightfall, 0.972+)
      const open = smoothstep(0.5, 0.78, local) * (1 - smoothstep(0.972, 0.99, global));
      (gateGroup.userData.shaftMat as THREE.MeshBasicMaterial).opacity = open * 0.85;
      gate.material.opacity = open * 0.75;
      // summit columns fade in, then die with the gate
      const colFade = 1 - smoothstep(0.974, 0.992, global);
      for (const col of summitCols) {
        (col.material as THREE.MeshBasicMaterial).opacity = (0.15 + smoothstep(0.5, 0.9, local) * 0.5) * colFade;
      }
      // and in the darkness, the torch: the Torchbearer walking out
      const show = smoothstep(0.977, 0.993, global);
      const flick = 0.82 + 0.13 * Math.sin(elapsed * 7.3) * Math.sin(elapsed * 2.1 + 1.7);
      bearerMat.opacity = show * 0.96;
      torchFlame.material.opacity = show * (0.62 + flick * 0.3);
      torchFlame.scale.set(1.4 + flick * 0.25, 2.0 + flick * 0.35, 1);
      torchPool.opacity = show * (0.2 + flick * 0.1);
    },
  };
};
