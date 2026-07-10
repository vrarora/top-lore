import * as THREE from 'three';

/**
 * Manual fog for custom ShaderMaterials so no room leaks into another.
 * Opaque shaders blend toward the fog color; additive/transparent shaders
 * fade their alpha out with distance instead (adding fog color would glow).
 */

export const fogUniforms = () => ({
  uFogColor: { value: new THREE.Color('#000000') },
  uFogNear: { value: 4 },
  uFogFar: { value: 60 },
});

/** GLSL: distance-based extinction factor, 1 near → 0 past the fog end. */
export const fogFadeGlsl = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  float fogVisibility(float depth) {
    return 1.0 - smoothstep(uFogNear * 1.2, uFogFar, depth);
  }
`;

/** Copy the scene's fog into every registered material once per frame. */
export function syncFog(scene: THREE.Scene, mats: THREE.ShaderMaterial[]): void {
  const fog = scene.fog as THREE.Fog | null;
  if (!fog) return;
  for (const m of mats) {
    const u = m.uniforms;
    if (!u.uFogColor) continue;
    (u.uFogColor.value as THREE.Color).copy(fog.color);
    u.uFogNear.value = fog.near;
    u.uFogFar.value = fog.far;
  }
}
