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
}

const vert = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBox;
  uniform vec3 uVelocity;
  uniform float uWander;
  uniform float uPixelRatio;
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
    gl_PointSize = aSize * uPixelRatio * (120.0 / -mv.z);
    // fade near box edges so wrapping never pops
    vec3 edge = abs(p) / (uBox * 0.5);
    float e = max(edge.x, max(edge.y, edge.z));
    vFade = smoothstep(1.0, 0.82, e);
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
}
