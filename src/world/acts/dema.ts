import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeGlowTexture, randRange } from '../lib/sketch';
import { makeTextPlane } from '../lib/textPlane';
import { Drift } from '../lib/particles';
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

const columnFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vDepth;
  ${fogFadeGlsl}
  void main() {
    float core = smoothstep(0.5, 0.06, abs(vUv.x - 0.5));
    float vert = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    float breathe = 0.82 + 0.18 * sin(uTime * 0.7 + uSeed * 9.0);
    gl_FragColor = vec4(uColor, core * vert * breathe * 0.85 * fogVisibility(vDepth));
  }
`;

/**
 * ACT 03 — DEMA (2017–2018). The sacred municipality.
 * A corridor of blind concrete towers, nine red bishop-columns bearing their
 * names, the field of neon gravestones, ash in the air — and at the end,
 * the wall. The path rises; you crest it. East is up.
 */
export const dema: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- concrete ground ------------------------------------------------------
  const concrete = new THREE.MeshStandardMaterial({ color: '#2e343c', roughness: 1, metalness: 0 });
  at(0.4);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 160), concrete);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, tmp.z);
  group.add(ground);

  // ---- towers ---------------------------------------------------------------
  const towerMat = new THREE.MeshStandardMaterial({ color: '#343b45', roughness: 1 });
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, 14);
  const m4 = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  for (let i = 0; i < 14; i++) {
    const t = 0.02 + (i / 14) * 0.85;
    at(t);
    const side = i % 2 === 0 ? -1 : 1;
    const w = randRange(8, 14);
    const h = randRange(30, 48);
    const d = randRange(8, 14);
    sc.set(w, h, d);
    m4.compose(
      new THREE.Vector3(tmp.x + side * randRange(12, 20), h / 2, tmp.z + randRange(-4, 4)),
      q0,
      sc,
    );
    towers.setMatrixAt(i, m4);
  }
  towers.instanceMatrix.needsUpdate = true;
  group.add(towers);

  // ---- nine bishop columns ---------------------------------------------------
  const columnMats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < 9; i++) {
    const t = 0.3 + (i / 9) * 0.62;
    at(t);
    const side = i % 2 === 0 ? -1 : 1;
    const x = tmp.x + side * randRange(5.5, 8);
    const z = tmp.z + randRange(-2, 2);

    const mat = new THREE.ShaderMaterial({
      vertexShader: columnVert,
      fragmentShader: columnFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color('#c41425') },
        uTime: { value: 0 },
        uSeed: { value: Math.random() },
        ...fogUniforms(),
      },
    });
    columnMats.push(mat);
    const col = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 16), mat);
    col.position.set(x, 8, z);
    col.renderOrder = 3;
    group.add(col);
    const col2 = col.clone();
    col2.rotation.y = Math.PI / 2;
    group.add(col2);

    const label = makeTextPlane({
      text: BISHOPS[i],
      font: "500 96px 'IBM Plex Mono'",
      color: '#aab2bd',
      worldHeight: 0.44,
      letterSpacing: 26,
      opacity: 0.9,
    });
    label.position.set(x, 2.2, z + 0.8);
    label.lookAt(x, 2.2, z + 10);
    group.add(label);
  }

  // ---- neon gravestones -------------------------------------------------------
  const STONES = ctx.quality.isTouch ? 42 : 64;
  const stoneGeo = new THREE.BoxGeometry(0.38, 0.68, 0.12);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#2b323c',
    roughness: 0.9,
    emissive: '#8fc4ea',
    emissiveIntensity: 0.32,
  });
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, STONES);
  const glowPos = new Float32Array(STONES * 3);
  const eul = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < STONES; i++) {
    at(randRange(0.42, 0.72));
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = tmp.x + side * randRange(3.2, 11);
    const z = tmp.z + randRange(-6, 6);
    eul.set(randRange(-0.06, 0.06), randRange(-0.5, 0.5), randRange(-0.08, 0.08));
    q0.setFromEuler(eul);
    m4.compose(new THREE.Vector3(x, 0.42, z), q0, one);
    stones.setMatrixAt(i, m4);
    glowPos[i * 3] = x;
    glowPos[i * 3 + 1] = 0.7;
    glowPos[i * 3 + 2] = z;
  }
  q0.identity();
  stones.instanceMatrix.needsUpdate = true;
  group.add(stones);

  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  const glowMat = new THREE.PointsMaterial({
    map: makeGlowTexture('rgba(170,220,255,1)'),
    color: '#bfe2ff',
    size: 0.95,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Points(glowGeo, glowMat));

  // gazing over the gravestone field
  at(0.57);
  ctx.rig.addPOI({ t: a + (b - a) * 0.55, span: 0.025, target: new THREE.Vector3(tmp.x + 6, 0.8, tmp.z), strength: 0.5 });

  // ---- the wall ----------------------------------------------------------------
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

  // ---- ash -----------------------------------------------------------------------
  at(0.5);
  const ash = new Drift({
    count: ctx.quality.isTouch ? 150 : 240,
    box: { x: 34, y: 14, z: 90 },
    center: new THREE.Vector3(tmp.x, 5, tmp.z),
    color: '#8d949e',
    color2: '#5d646e',
    size: [0.4, 1.0],
    velocity: new THREE.Vector3(0.2, -0.28, 0.05),
    wander: 0.5,
    opacity: 0.55,
  });
  group.add(ash.points);

  return {
    group,
    update(_local, _dt, elapsed) {
      ash.update(elapsed);
      syncFog(ctx.scene, columnMats);
      for (const m of columnMats) m.uniforms.uTime.value = elapsed;
      glowMat.opacity = 0.34 + Math.sin(elapsed * 1.3) * 0.06;
    },
  };
};
