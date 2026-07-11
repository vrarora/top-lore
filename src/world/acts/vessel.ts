import * as THREE from 'three';
import type { ActBuilder } from './Act';
import { makeSketch, roughStroke, roughCircle, hatchFill, grain, toTexture, makeFlat, makeGlowTexture, randRange } from '../lib/sketch';
import { Drift, GlowPoints } from '../lib/particles';

/**
 * ACT 01 — VESSEL (2009–2015). The basement years.
 * A pale, bright room: a constellation of hanging lightbulbs, a monumental
 * charcoal upright piano facing a drum kit — the two instruments that started
 * it — and pages of the first songs drifting like the Paper Chamber.
 */
export const vessel: ActBuilder = (ctx) => {
  const group = new THREE.Group();
  const tmp = new THREE.Vector3();
  const [a, b] = ctx.def.range;
  const at = (t: number) => ctx.pathAt(a + (b - a) * t, tmp);
  const ink = '#26221c';

  // ---- hanging lightbulbs -------------------------------------------------
  // Clustered in loose canopies above eye level; every wire ends in a bulb.
  const BULBS = ctx.quality.isTouch ? 40 : 60;
  const bulbGeo = new THREE.SphereGeometry(0.05, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffdca6', toneMapped: false });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, BULBS);
  const wirePts: number[] = [];
  const glowPos = new Float32Array(BULBS * 3);
  const glowSize = new Float32Array(BULBS);
  const m4 = new THREE.Matrix4();

  for (let i = 0; i < BULBS; i++) {
    const t = i / BULBS;
    at(t * 0.98);
    // two loose rows flanking the walk, denser near the piano beat
    const side = i % 2 === 0 ? -1 : 1;
    const x = tmp.x + side * randRange(1.6, 6.5);
    const y = randRange(2.3, 4.8);
    const z = tmp.z + randRange(-3, 3);
    m4.setPosition(x, y, z);
    bulbs.setMatrixAt(i, m4);
    wirePts.push(x, y + 0.04, z, x, y + 11, z);
    glowPos[i * 3] = x;
    glowPos[i * 3 + 1] = y;
    glowPos[i * 3 + 2] = z;
    glowSize[i] = randRange(0.5, 0.85);
  }
  bulbs.instanceMatrix.needsUpdate = true;
  group.add(bulbs);

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wirePts), 3));
  const wires = new THREE.LineSegments(
    wireGeo,
    new THREE.LineBasicMaterial({ color: '#6f6a5e', transparent: true, opacity: 0.3 }),
  );
  group.add(wires);

  const glows = new GlowPoints({
    positions: glowPos,
    size: glowSize,
    map: makeGlowTexture('rgba(255,214,150,1)'),
    color: '#ffca7d',
    opacity: 0.85,
    maxPx: 30,
  });
  group.add(glows.points);

  // ---- the monumental piano ----------------------------------------------
  const sk = makeSketch(1024);
  {
    const c = sk.ctx;
    // body
    roughStroke(c, [[150, 250], [880, 250], [880, 820], [150, 820], [150, 250]], ink, 10, 4, 4);
    // top lid, slightly proud
    roughStroke(c, [[128, 248], [900, 248]], ink, 12, 3, 3);
    // upper panel hatched — clipped inside the body so nothing leaks
    c.save();
    c.beginPath();
    c.rect(168, 270, 694, 320);
    c.clip();
    hatchFill(c, 160, 260, 710, 340, ink, 13, -0.5, 2.5);
    c.restore();
    // sheet music on the stand
    c.globalAlpha = 0.92;
    c.fillStyle = '#e7e1d2';
    c.fillRect(438, 320, 168, 120);
    c.globalAlpha = 1;
    for (let y = 340; y < 425; y += 16) {
      roughStroke(c, [[450, y], [594 - randRange(0, 30), y + randRange(-2, 2)]], '#5a5347', 2, 1, 1.4);
    }
    // keyboard shelf
    roughStroke(c, [[118, 612], [906, 612]], ink, 9, 3, 3);
    roughStroke(c, [[118, 700], [906, 700]], ink, 9, 3, 3);
    roughStroke(c, [[118, 612], [118, 700]], ink, 8, 3, 3);
    roughStroke(c, [[906, 612], [906, 700]], ink, 8, 3, 3);
    for (let x = 136; x < 896; x += 26) {
      roughStroke(c, [[x, 617], [x, 695]], ink, 2.2, 1, 1.4);
    }
    for (let x = 136, i = 0; x < 870; x += 26, i++) {
      if (i % 7 === 2 || i % 7 === 6) continue;
      c.globalAlpha = 0.85;
      c.fillStyle = ink;
      c.fillRect(x + 17, 615, 14, 46);
    }
    c.globalAlpha = 1;
    // legs + pedals
    roughStroke(c, [[190, 820], [190, 930]], ink, 12, 3, 3);
    roughStroke(c, [[840, 820], [840, 930]], ink, 12, 3, 3);
    roughStroke(c, [[480, 820], [474, 900]], ink, 6, 2, 2);
    roughStroke(c, [[540, 820], [546, 900]], ink, 6, 2, 2);
    grain(c, sk.size, 1200, '#3a332a', 0.05);
  }
  const piano = makeFlat(toTexture(sk), 9.5, 9.5, { opacity: 0.94 });
  at(0.42);
  piano.position.set(tmp.x - 7.2, 4.2, tmp.z - 7);
  piano.rotation.y = 0.42;
  group.add(piano);
  ctx.rig.addPOI({ t: a + (b - a) * 0.4, span: 0.022, target: piano.position.clone(), strength: 0.55 });

  // ---- the drum kit, across the aisle --------------------------------------
  {
    const dk = makeSketch(1024);
    const c = dk.ctx;
    // floor line
    roughStroke(c, [[100, 930], [940, 930]], ink, 6, 2, 4);
    // kick drum
    roughCircle(c, 500, 690, 220, ink, 10, 4, 5);
    roughCircle(c, 500, 690, 200, ink, 5, 2, 4);
    c.save();
    c.beginPath();
    c.arc(500, 690, 196, 0, Math.PI * 2);
    c.clip();
    hatchFill(c, 290, 480, 200, 420, ink, 15, -0.7, 2.2);
    c.restore();
    roughCircle(c, 500, 690, 52, ink, 5, 3, 4);
    // snare, stage right
    roughStroke(c, [[706, 520], [850, 520]], ink, 7, 3, 3);
    roughStroke(c, [[700, 560], [856, 560]], ink, 7, 3, 3);
    roughStroke(c, [[706, 520], [700, 560]], ink, 6, 2, 2);
    roughStroke(c, [[850, 520], [856, 560]], ink, 6, 2, 2);
    roughStroke(c, [[778, 560], [778, 930]], ink, 5, 2, 3);
    // hi-hat, stage left
    roughStroke(c, [[160, 420], [380, 408]], ink, 6, 3, 3);
    roughStroke(c, [[168, 442], [372, 434]], ink, 5, 2, 3);
    roughStroke(c, [[270, 442], [270, 930]], ink, 5, 2, 3);
    // crash cymbal, high
    roughStroke(c, [[700, 250], [930, 236]], ink, 6, 3, 3);
    roughStroke(c, [[816, 250], [816, 510]], ink, 4, 2, 3);
    grain(c, 1024, 900, '#3a332a', 0.05);
    // across the aisle from the piano — the basement rehearsal pair
    const drums = makeFlat(toTexture(dk), 5, 5, { opacity: 0.94 });
    at(0.44);
    drums.position.set(tmp.x + 6.6, 2.4, tmp.z - 5);
    drums.rotation.y = -0.48;
    group.add(drums);
  }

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
  const PAGES = ctx.quality.isTouch ? 26 : 40;
  const pageGeo = new THREE.PlaneGeometry(0.42, 0.56);
  const pageMat = new THREE.MeshBasicMaterial({ map: pageTex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const pages = new THREE.InstancedMesh(pageGeo, pageMat, PAGES);
  const pageSeeds: { base: THREE.Vector3; rot: THREE.Euler; spin: number }[] = [];
  const q = new THREE.Quaternion();
  for (let i = 0; i < PAGES; i++) {
    // second half of the room only — they must not litter the next act
    at(randRange(0.55, 0.92));
    const side = Math.random() > 0.5 ? 1 : -1;
    const base = new THREE.Vector3(tmp.x + side * randRange(1.4, 5.5), randRange(1.0, 4.2), tmp.z + randRange(-3, 3));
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
    size: [0.3, 0.8],
    velocity: new THREE.Vector3(0.06, 0.02, 0.04),
    wander: 0.5,
    opacity: 0.45,
    maxPx: 10,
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
      glows.opacity = 0.8 + Math.sin(elapsed * 2.3) * 0.06;
    },
  };
};
