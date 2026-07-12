import * as THREE from 'three';
import { ACTS } from '../data/acts';
import { lerp, smoothstep } from '../core/math';
import type { QualityProfile } from '../core/Quality';
import { Atmosphere } from './Atmosphere';
import { CameraRig } from './CameraRig';
import { PostFX } from './PostFX';
import type { ActBuilder, ActInstance } from './acts/Act';

/** The color of the world after the breach: near-black, faintly warm. */
const NIGHT = new THREE.Color('#080506');

/**
 * The world: one continuous camera path through seven rooms.
 * Owns renderer, scene, rig, atmosphere, post chain and act lifecycles.
 */
export class Experience {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly rig: CameraRig;
  readonly atmosphere: Atmosphere;
  readonly post: PostFX;
  private acts: ActInstance[] = [];
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fog: THREE.Fog;

  constructor(canvas: HTMLCanvasElement, private quality: QualityProfile) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(quality.dpr);
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog('#000000', 4, 60);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color('#000000');

    this.rig = new CameraRig(buildPath(), quality.reducedMotion);
    this.atmosphere = new Atmosphere(ACTS);
    this.post = new PostFX(this.renderer, this.scene, this.rig.camera, quality);

    this.ambientLight = new THREE.HemisphereLight('#ffffff', '#101014', 1);
    this.scene.add(this.ambientLight);

    // A soft key light that travels with the camera: gives terrain, towers
    // and props their form. Color/intensity follow the atmosphere.
    this.keyLight = new THREE.DirectionalLight('#ffffff', 0.9);
    this.scene.add(this.keyLight, this.keyLight.target);
  }

  buildActs(builders: Record<string, ActBuilder>): void {
    const tmp = new THREE.Vector3();
    for (const def of ACTS) {
      const builder = builders[def.id];
      if (!builder) continue;
      const inst = builder({
        scene: this.scene,
        quality: this.quality,
        rig: this.rig,
        post: this.post,
        def,
        pathAt: (t, out) => this.rig.getPointAt(t, out ?? tmp),
      });
      this.scene.add(inst.group);
      this.acts.push(inst);
    }
  }

  async precompile(): Promise<void> {
    await this.renderer.compileAsync(this.scene, this.rig.camera);
  }

  resize(): void {
    // never collapse to a 0×0 canvas (embedded panes and background tabs can
    // report a zero window mid-boot; a real size always follows)
    if (innerWidth < 2 || innerHeight < 2) return;
    this.rig.resize();
    this.renderer.setSize(innerWidth, innerHeight);
    this.post.setSize(innerWidth, innerHeight);
  }

  update(progress: number, dt: number, elapsed: number, velocity: number): void {
    this.atmosphere.update(progress);
    const st = this.atmosphere.state;
    // the finale: after the breach's flash the world goes out. Everything
    // sinks into a near-black night — and in that darkness, one torch is lit.
    // "Intentions" (Truce, reversed) plays the room out.
    const night = smoothstep(0.972, 0.996, progress);
    if (night > 0) {
      st.bg.lerp(NIGHT, night);
      st.ambient.lerp(NIGHT, night * 0.85);
      st.fogNear = lerp(st.fogNear, 4, night);
      st.fogFar = lerp(st.fogFar, 30, night);
      st.ambientIntensity = lerp(st.ambientIntensity, 0.4, night);
      st.grain = lerp(st.grain, 0.055, night);
      st.bloom = lerp(st.bloom, 1.3, night); // the flame must carry the frame
    }
    this.fog.color.copy(st.bg);
    this.fog.near = st.fogNear;
    this.fog.far = st.fogFar;
    (this.scene.background as THREE.Color).copy(st.bg);
    this.ambientLight.color.copy(st.ambient);
    this.ambientLight.intensity = 2.6 * st.ambientIntensity;
    this.ambientLight.groundColor.copy(st.bg);

    const cam = this.rig.camera;
    this.keyLight.color.copy(st.ambient);
    this.keyLight.intensity = 1.9 * st.ambientIntensity;
    this.keyLight.position.set(cam.position.x + 18, cam.position.y + 26, cam.position.z + 8);
    this.keyLight.target.position.set(cam.position.x, 0, cam.position.z - 30);

    this.rig.update(progress, dt, elapsed, velocity);

    this.post.glitch = 0; // acts accumulate into it below
    for (let i = 0; i < this.acts.length; i++) {
      const def = ACTS[i];
      const [a, b] = def.range;
      // Active window: own range padded by a neighbour's width on each side.
      const pad = (b - a) * 1.1;
      const active = progress > a - pad && progress < b + pad;
      this.acts[i].group.visible = active;
      if (active && this.acts[i].update) {
        const local = (progress - a) / (b - a);
        this.acts[i].update!(local, dt, elapsed, progress);
      }
    }

    this.post.update(dt, elapsed, st, velocity);
    this.post.render(dt);
  }
}

/**
 * The journey's spine. One continuous meandering line, ~640 units:
 * drifts through Vessel, sinks into Blurryface, walks the concrete of Dema,
 * crests the wall into Trench, floats through Scaled and Icy,
 * crosses the Paladin Strait at night, and climbs at the Breach.
 */
function buildPath(): THREE.Vector3[] {
  const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  return [
    // vessel — daylight drift
    P(0, 1.8, 4),
    P(1.6, 1.8, -22),
    P(-2.2, 2.0, -48),
    P(1.2, 1.7, -72),
    // blurryface — sink lower, tighter
    P(-1.8, 1.45, -100),
    P(1.6, 1.35, -126),
    P(-1.2, 1.5, -150),
    // dema — wide, formal, straight down the axis
    P(0, 2.4, -178),
    P(0, 2.8, -210),
    P(0, 3.4, -242),
    // the wall — climb and crest
    P(0, 11.5, -266),
    // trench — descend into the valley
    P(-3.2, 5.2, -292),
    P(2.6, 2.4, -320),
    P(-1.4, 2.1, -348),
    // sai — buoyant, higher, swaying
    P(1.8, 3.2, -378),
    P(-2.4, 3.8, -406),
    P(1.2, 3.0, -432),
    // clancy — down to the water, dead level
    P(0, 2.0, -462),
    P(-1.6, 1.7, -492),
    P(1.4, 1.8, -520),
    // breach — the ascent
    P(0, 2.6, -552),
    P(0, 4.2, -582),
    P(0, 8.5, -612),
    P(0, 13.0, -640),
  ];
}
