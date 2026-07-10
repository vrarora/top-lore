import type * as THREE from 'three';
import type { ActDef } from '../../data/types';
import type { QualityProfile } from '../../core/Quality';
import type { CameraRig } from '../CameraRig';
import type { PostFX } from '../PostFX';

export interface ActContext {
  scene: THREE.Scene;
  quality: QualityProfile;
  rig: CameraRig;
  post: PostFX;
  def: ActDef;
  /** Sample the camera path at global progress t (world position). */
  pathAt(t: number, out: THREE.Vector3): THREE.Vector3;
}

export interface ActInstance {
  /**
   * Called every frame while the act is within its active window
   * (its own range padded by one neighbouring act on each side).
   * `local` is 0..1 within the act's range (may exceed slightly at edges).
   */
  update?(local: number, dt: number, elapsed: number, global: number): void;
  /** Group to toggle visibility on when act leaves the active window. */
  group: THREE.Group;
}

export type ActBuilder = (ctx: ActContext) => ActInstance;
