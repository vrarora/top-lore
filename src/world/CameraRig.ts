import * as THREE from 'three';
import { clamp01, damp, window01 } from '../core/math';

export interface PointOfInterest {
  /** Progress at which the gaze is fully drawn. */
  t: number;
  /** Progress half-width of the attraction window. */
  span: number;
  target: THREE.Vector3;
  /** 0..1 how strongly the gaze locks on. */
  strength: number;
}

/**
 * Camera on an arc-length parameterized spline with a look-ahead gaze,
 * point-of-interest magnetism, pointer parallax and a walking breath.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private curve: THREE.CatmullRomCurve3;
  private pois: PointOfInterest[] = [];
  private pointer = new THREE.Vector2();
  private pointerSmooth = new THREE.Vector2();
  private lookTarget = new THREE.Vector3();
  private gaze = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private reducedMotion: boolean;
  private gazeInit = false;

  private endTangent = new THREE.Vector3();
  private curveLength: number;

  constructor(points: THREE.Vector3[], reducedMotion: boolean) {
    this.reducedMotion = reducedMotion;
    this.camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 400);
    this.curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
    this.curveLength = this.curve.getLength();
    this.curve.getTangentAt(1, this.endTangent);

    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    });
  }

  addPOI(poi: PointOfInterest): void {
    this.pois.push(poi);
  }

  /** Hard cut: re-seat the damped gaze on the next frame (teleports, deep links). */
  resetGaze(): void {
    this.gazeInit = false;
  }

  getPointAt(t: number, out: THREE.Vector3): THREE.Vector3 {
    return this.curve.getPointAt(clamp01(t), out);
  }

  resize(): void {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  update(progress: number, dt: number, elapsed: number, velocity: number): void {
    const cam = this.camera;
    this.curve.getPointAt(clamp01(progress), cam.position);

    // Walking breath — a faint vertical bob scaled by motion, never under reduced motion.
    if (!this.reducedMotion) {
      const stride = Math.min(Math.abs(velocity) * 14, 1);
      cam.position.y += Math.sin(elapsed * 1.7) * 0.02 + Math.sin(elapsed * 2.9) * 0.012 * stride;
    }

    // Base gaze: look ahead along the path. Past the end the look target is
    // extrapolated along the final tangent — clamping it onto the endpoint
    // collapses lookAt into the camera and the gaze snaps backward.
    const ahead = progress + 0.012;
    this.curve.getPointAt(clamp01(ahead), this.lookTarget);
    if (ahead > 1) {
      this.lookTarget.addScaledVector(this.endTangent, (ahead - 1) * this.curveLength);
    }

    // POI magnetism.
    for (const poi of this.pois) {
      const w = window01(progress, poi.t - poi.span, poi.t + poi.span, poi.span * 0.6) * poi.strength;
      if (w > 0) this.lookTarget.lerp(poi.target, w);
    }

    // Smooth the gaze itself so POI handoffs never snap.
    if (!this.gazeInit) {
      this.gaze.copy(this.lookTarget);
      this.gazeInit = true;
    }
    this.gaze.x = damp(this.gaze.x, this.lookTarget.x, 4.5, dt);
    this.gaze.y = damp(this.gaze.y, this.lookTarget.y, 4.5, dt);
    this.gaze.z = damp(this.gaze.z, this.lookTarget.z, 4.5, dt);

    // Pointer parallax (desktop): the room leans with your attention.
    this.pointerSmooth.x = damp(this.pointerSmooth.x, this.pointer.x, 3.2, dt);
    this.pointerSmooth.y = damp(this.pointerSmooth.y, this.pointer.y, 3.2, dt);

    cam.up.copy(this.up);
    this.tmp.copy(this.gaze);
    cam.lookAt(this.tmp);

    if (!this.reducedMotion) {
      cam.rotateY(-this.pointerSmooth.x * 0.045);
      cam.rotateX(-this.pointerSmooth.y * 0.03);
    }
  }
}
