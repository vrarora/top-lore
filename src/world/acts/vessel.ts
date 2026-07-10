import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift } from '../lib/particles';

/**
 * ACT 01 — VESSEL (2009–2015). The basement years.
 * A pale, bright room: a constellation of hanging lightbulbs, a monumental
 * charcoal upright piano, and pages of the first songs drifting like the
 * Paper Chamber. The journey begins in daylight.
 */
export const vessel: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);

  // ---- hanging lightbulbs -------------------------------------------------
  const BULBS = ctx.quality.isTouch ? 46 : 72;
  const bulbGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, BULBS);
  const wirePts: number[] = [];
  const glowPos = new Float32Array(BULBS * 3);
  const m4 = new THREE.Matrix4();

  for (let i = 0; i < BULBS; i++) {
    const t = i / BULBS;
    at(t * 1.05 - 0.02);
    const x = tmp.x + randRange(-7, 7);
    const y = randRange(1.0, 4.6);
    const z = tmp.z + randRange(-4, 4);
    m4.setPosition(x, y, z);
    bulbs.setMatrixAt(i, m4);
    wirePts.push(x, y + 0.05, z, x, y + 9, z);
    glowPos[i * 3] = x;
    glowPos[i * 3 + 1] = y;
    glowPos[i * 3 + 2] = z;
  }
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePts), 3));
  const wires = new THREE.LineSegments(
    wireGeo,
    new THREE.LineBasicMaterial({ color: '#6f6a5e', transparent: true, opacity: 0.35 }),
  );
  group.add(wires);

  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  const glowMat = new THREE.PointsMaterial({
    map: makeGlowTexture('rgba(255,214,150,1)'),
    color: '#ffca7d',
    size: 1.1,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const glows = new THREE.Points(glowGeo, glowMat);
  group.add(glows);

  // ---- the monumental piano ----------------------------------------------
  const sk = makeSketch(1024);
  const { ctx: c } = sk;
  const ink = '#26221c';
  // body
  roughStroke(c, [[150, 180], [880, 180], [880, 800], [150, 800], [150, 180]], ink, 10, 4, 5);
  hatchFill(c, 170, 200, 690, 380, ink, 14, -0.5, 2.5);
  // keyboard shelf
  roughStroke(c, [[110, 620], [920, 620]], ink, 9, 3, 4);
  roughStroke(c, [[110, 700], [920, 700]], ink, 9, 3, 4);
  roughStroke(c, [[110, 620], [110, 700]], ink, 8, 3, 4);
  roughStroke(c, [[920, 620], [920, 700]], ink, 8, 3, 4);
  // white key separations
  for (let x = 130; x < 910; x += 26) {
    roughStroke(c, [[x, 624], [x, 696]], ink, 2.4, 1, 1.6);
  }
  // black keys
  for (let x = 130, i = 0; x < 884; x += 26, i++) {
    if (i % 7 === 2 || i % 7 === 6) continue;
    c.globalAlpha = 0.85;
    c.fillStyle = ink;
    c.fillRect(x + 18, 622, 14, 44);
  }
  c.globalAlpha = 1;
  // legs
  roughStroke(c, [[190, 800], [190, 930]], ink, 12, 3, 4);
  roughStroke(c, [[840, 800], [840, 930]], ink, 12, 3, 4);
  grain(c, sk.size, 1400, '#3a332a', 0.05);
  const piano = makeFlat(toTexture(sk), 12, 12, { opacity: 0.94 });
  at(0.42);
  piano.position.set(tmp.x - 10.5, 5.6, tmp.z - 6);
  piano.rotation.y = 0.5;
  group.add(piano);
  ctx.rig.addPOI({ t: a + (b - a) * 0.4, span: 0.02, target: piano.position.clone(), strength: 0.55 });

  // ---- drifting pages ------------------------------------------------------
  const pageSk = makeSketch(256);
  const pc = pageSk.ctx;
  pc.fillStyle = '#f7f2e6';
  pc.fillRect(0, 0, 256, 256);
  for (let y = 46; y < 240; y += 22) {
    roughStroke(pc, [[24, y], [232, y]], '#b9b2a2', 1.6, 1, 1);
  }
  // scrawled lines of writing
  for (let y = 48; y < 200; y += 44) {
    const pts: [number, number][] = [];
    for (let x = 30; x < randRange(140, 225); x += 12) {
      pts.push([x, y - 6 + randRange(-3, 3)]);
    }
    roughStroke(pc, pts, '#4a4238', 2.2, 2, 2);
  }
  grain(pc, 256, 300, '#8a8272', 0.06);
  const pageTex = toTexture(pageSk);
  const PAGES = ctx.quality.isTouch ? 28 : 44;
  const pageGeo = new THREE.PlaneGeometry(0.42, 0.56);
  const pageMat = new THREE.MeshBasicMaterial({ map: pageTex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const pages = new THREE.InstancedMesh(pageGeo, pageMat, PAGES);
  const pageSeeds: { base: THREE.Vector3; rot: THREE.Euler; spin: number }[] = [];
  const q = new THREE.Quaternion();
  for (let i = 0; i < PAGES; i++) {
    at(randRange(0.62, 1.06));
    const base = new THREE.Vector3(tmp.x + randRange(-5, 5), randRange(0.8, 4.2), tmp.z + randRange(-3, 3));
    const rot = new THREE.Euler(randRange(-0.8, 0.8), randRange(0, Math.PI * 2), randRange(-0.5, 0.5));
    pageSeeds.push({ base, rot, spin: randRange(0.08, 0.3) * (Math.random() > 0.5 ? 1 : -1) });
    q.setFromEuler(rot);
    m4.compose(base, q, new THREE.Vector3(1, 1, 1));
    pages.setMatrixAt(i, m4);
  }
  pages.instanceMatrix.needsUpdate = true;
  group.add(pages);

  // ---- dust ---------------------------------------------------------------
  at(0.5);
  const dust = new Drift({
    count: ctx.quality.isTouch ? 160 : 260,
    box: { x: 26, y: 9, z: 90 },
    center: new THREE.Vector3(tmp.x, 3, tmp.z),
    color: '#fff3dc',
    size: [0.4, 1.1],
    velocity: new THREE.Vector3(0.06, 0.02, 0.04),
    wander: 0.5,
    opacity: 0.5,
  });
  group.add(dust.points);

  const scale = new THREE.Vector3(1, 1, 1);
  return {
    group,
    update(_local, _dt, elapsed) {
      dust.update(elapsed);
      // pages breathe/rotate slowly
      for (let i = 0; i < PAGES; i++) {
        const s = pageSeeds[i];
        const e = new THREE.Euler(s.rot.x, s.rot.y + elapsed * s.spin, s.rot.z + Math.sin(elapsed * 0.6 + i) * 0.08);
        q.setFromEuler(e);
        tmp.copy(s.base);
        tmp.y += Math.sin(elapsed * 0.5 + i * 1.7) * 0.14;
        m4.compose(tmp, q, scale);
        pages.setMatrixAt(i, m4);
      }
      pages.instanceMatrix.needsUpdate = true;
      // bulbs shimmer
      glowMat.opacity = 0.78 + Math.sin(elapsed * 2.3) * 0.06;
    },
  };
};
