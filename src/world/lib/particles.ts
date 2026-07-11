import * as THREE from 'three';

export interface DriftOptions {
  count: number;
  /** Axis-aligned box the particles live in (they wrap around it). */
  box: { x: number; y: number; z: number };
  center: THREE.Vector3;
  color: string;
  /** Secondary color; particles pick a mix of the two. */
  color2?: string;
  size: [number, number];
  /** Base drift velocity, units/s. */
  velocity: THREE.Vector3;
  /** Turbulence amount (sinusoidal wander). */
  wander?: number;
  opacity?: number;
  /** If true, particles render additively (embers, sparks). */
  additive?: boolean;
  /** On-screen size ceiling in CSS px — keeps near particles from ballooning
   * into bokeh blobs. */
  maxPx?: number;
}

const vert = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBox;
  uniform vec3 uVelocity;
  uniform float uWander;
  uniform float uPixelRatio;
  uniform float uMaxPx;
  attribute float aSeed;
  attribute float aSize;
  attribute vec3 aMix;
  varying float vFade;
  varying vec3 vMix;

  void main() {
    vec3 p = position;
    float t = uTime;
    // advect + wrap inside the box (centered on origin, group is positioned)
    p += uVelocity * t;
    p.x += sin(t * (0.3 + aSeed * 0.4) + aSeed * 40.0) * uWander;
    p.y += cos(t * (0.23 + aSeed * 0.3) + aSeed * 17.0) * uWander * 0.6;
    p.z += sin(t * (0.17 + aSeed * 0.2) + aSeed * 71.0) * uWander;
    p = mod(p + uBox * 0.5, uBox) - uBox * 0.5;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;
    // clamped: distant particles attenuate normally, near ones never balloon
    gl_PointSize = min(aSize * (120.0 / depth), uMaxPx) * uPixelRatio;
    // fade near box edges so wrapping never pops, and fade out as a particle
    // crosses the camera so nothing smears across the lens
    vec3 edge = abs(p) / (uBox * 0.5);
    float e = max(edge.x, max(edge.y, edge.z));
    vFade = smoothstep(1.0, 0.82, e) * smoothstep(0.8, 2.4, depth);
    vMix = aMix;
  }
`;

const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uOpacity;
  varying float vFade;
  varying vec3 vMix;

  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    float alpha = smoothstep(0.5, 0.12, r) * uOpacity * vFade;
    if (alpha < 0.003) discard;
    vec3 col = mix(uColor, uColor2, vMix.x);
    gl_FragColor = vec4(col, alpha);
  }
`;

/** Wrapping drift particles (dust, embers, ash, snow, spray) in one draw call. */
export class Drift {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;

  constructor(opts: DriftOptions) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(opts.count * 3);
    const seeds = new Float32Array(opts.count);
    const sizes = new Float32Array(opts.count);
    const mixes = new Float32Array(opts.count * 3);
    for (let i = 0; i < opts.count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * opts.box.x;
      pos[i * 3 + 1] = (Math.random() - 0.5) * opts.box.y;
      pos[i * 3 + 2] = (Math.random() - 0.5) * opts.box.z;
      seeds[i] = Math.random();
      sizes[i] = opts.size[0] + Math.random() * (opts.size[1] - opts.size[0]);
      mixes[i * 3] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aMix', new THREE.BufferAttribute(mixes, 3));

    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uBox: { value: new THREE.Vector3(opts.box.x, opts.box.y, opts.box.z) },
        uVelocity: { value: opts.velocity },
        uWander: { value: opts.wander ?? 0.4 },
        uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
        uMaxPx: { value: opts.maxPx ?? 20 },
        uColor: { value: new THREE.Color(opts.color) },
        uColor2: { value: new THREE.Color(opts.color2 ?? opts.color) },
        uOpacity: { value: opts.opacity ?? 0.8 },
      },
    });

    this.points = new THREE.Points(geo, this.mat);
    this.points.position.copy(opts.center);
    this.points.frustumCulled = false;
  }

  update(elapsed: number): void {
    this.mat.uniforms.uTime.value = elapsed;
  }

  /** Drive visibility from a story beat (e.g. the seizing stream). */
  set opacity(v: number) {
    this.mat.uniforms.uOpacity.value = v;
  }
}

export interface GlowPointsOptions {
  /** World positions, xyz-interleaved. */
  positions: Float32Array;
  /** Per-point world sizes; scalar applies to all. */
  size: number | Float32Array;
  map: THREE.Texture;
  color: string;
  opacity?: number;
  /** On-screen ceiling in CSS px (default 34). */
  maxPx?: number;
}

const glowVert = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uMaxPx;
  attribute float aSize;
  varying float vFade;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = -mv.z;
    gl_PointSize = min(aSize * (120.0 / depth), uMaxPx) * uPixelRatio;
    vFade = smoothstep(0.8, 2.6, depth);
  }
`;

const glowFrag = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vFade;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * uOpacity * vFade;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

/**
 * Static additive glow sprites (bulb halos, neon pools) with a hard on-screen
 * size ceiling — the fix for near-camera bokeh blobs.
 */
export class GlowPoints {
  readonly points: THREE.Points;
  readonly material: THREE.ShaderMaterial;

  constructor(opts: GlowPointsOptions) {
    const count = opts.positions.length / 3;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(opts.positions, 3));
    const sizes = typeof opts.size === 'number' ? new Float32Array(count).fill(opts.size) : opts.size;
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.material = new THREE.ShaderMaterial({
      vertexShader: glowVert,
      fragmentShader: glowFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
        uMaxPx: { value: opts.maxPx ?? 34 },
        uMap: { value: opts.map },
        uColor: { value: new THREE.Color(opts.color) },
        uOpacity: { value: opts.opacity ?? 0.8 },
      },
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
  }

  set opacity(v: number) {
    this.material.uniforms.uOpacity.value = v;
  }
}
