import * as THREE from 'three';
import {
  BlendFunction,
  BloomEffect,
  ChromaticAberrationEffect,
  Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
} from 'postprocessing';
import type { QualityProfile } from '../core/Quality';
import type { AtmosphereState } from './Atmosphere';
import { clamp, damp } from '../core/math';

const gradeFrag = /* glsl */ `
  uniform float uGrain;
  uniform float uTime;
  uniform vec3 uTint;
  uniform float uGlitch;
  uniform float uVignette;

  float gHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void mainUv(inout vec2 uv) {
    if (uGlitch > 0.002) {
      float row = floor(uv.y * 28.0);
      float tick = floor(uTime * 16.0);
      float band = step(0.94 - uGlitch * 0.35, gHash(vec2(row, tick)));
      float shift = (gHash(vec2(row + 7.0, tick)) - 0.5) * 0.09 * uGlitch * band;
      uv.x = clamp(uv.x + shift, 0.0, 1.0);
    }
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb * uTint;
    float d = distance(uv, vec2(0.5));
    c *= 1.0 - uVignette * smoothstep(0.30, 0.92, d);
    // film grain: ~2-device-px cells, luminance-shaped — it lives in the
    // midtones and spares deep shadow, so voids stay velvet instead of static
    vec2 cell = floor(uv * resolution * 0.5);
    float g = gHash(cell + floor(fract(uTime) * 24.0) * vec2(17.13, 23.71)) - 0.5;
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    float shape = smoothstep(0.015, 0.16, lum) * (1.0 - 0.6 * smoothstep(0.45, 1.0, lum));
    c += g * uGrain * shape;
    outputColor = vec4(c, inputColor.a);
  }
`;

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', gradeFrag, {
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform>([
        ['uGrain', new THREE.Uniform(0.06)],
        ['uTime', new THREE.Uniform(0)],
        ['uTint', new THREE.Uniform(new THREE.Color(1, 1, 1))],
        ['uGlitch', new THREE.Uniform(0)],
        ['uVignette', new THREE.Uniform(0.44)],
      ]),
    });
  }
}

/**
 * Single merged post chain: render → (bloom) → grade(grain/vignette/tint/glitch) + CA.
 * Grain/vignette live in one fullscreen pass; bloom is skipped on light devices.
 */
export class PostFX {
  private composer: EffectComposer;
  private grade: GradeEffect;
  private bloom?: BloomEffect;
  private ca?: ChromaticAberrationEffect;
  private caOffset = 0;
  /** Extra glitch amount requested by acts (0..1), on top of velocity kick. */
  glitch = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    quality: QualityProfile,
  ) {
    this.composer = new EffectComposer(renderer, {
      frameBufferType: quality.heavyPost ? THREE.HalfFloatType : THREE.UnsignedByteType,
      multisampling: 0,
    });
    this.composer.addPass(new RenderPass(scene, camera));

    this.grade = new GradeEffect();

    // Bloom is a convolution effect and cannot share a pass with the
    // UV-transforming grade, so heavier devices get two merged passes.
    if (quality.heavyPost) {
      this.bloom = new BloomEffect({
        mipmapBlur: true,
        intensity: 0.75,
        luminanceThreshold: 0.72,
        luminanceSmoothing: 0.2,
        radius: 0.72,
      });
      this.ca = new ChromaticAberrationEffect({
        offset: new THREE.Vector2(0, 0),
        radialModulation: true,
        modulationOffset: 0.32,
      });
      this.composer.addPass(new EffectPass(camera, this.bloom, this.ca));
    }
    this.composer.addPass(new EffectPass(camera, this.grade));
  }

  setSize(w: number, h: number): void {
    this.composer.setSize(w, h);
  }

  update(dt: number, elapsed: number, state: AtmosphereState, velocity: number): void {
    const u = this.grade.uniforms;
    u.get('uTime')!.value = elapsed;
    u.get('uGrain')!.value = state.grain;
    (u.get('uTint')!.value as THREE.Color).copy(state.tint);
    u.get('uGlitch')!.value = clamp(this.glitch, 0, 1);
    if (this.bloom) this.bloom.intensity = 0.75 * state.bloom;
    if (this.ca) {
      const target = clamp(Math.abs(velocity) * 1.6, 0, 1) * 0.0022 + this.glitch * 0.003;
      this.caOffset = damp(this.caOffset, target, 4, dt);
      this.ca.offset.set(this.caOffset, this.caOffset * 0.6);
    }
  }

  render(dt: number): void {
    this.composer.render(dt);
  }
}
