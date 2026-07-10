import * as THREE from 'three';

/** Cheap value-noise for terrain displacement (build-time, JS side). */
export function noise2(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const h = (a: number, b: number) => {
    const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  return (
    h(ix, iy) * (1 - sx) * (1 - sy) +
    h(ix + 1, iy) * sx * (1 - sy) +
    h(ix, iy + 1) * (1 - sx) * sy +
    h(ix + 1, iy + 1) * sx * sy
  );
}

export function fbm2(x: number, y: number, octaves = 4): number {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2(x * f, y * f);
    amp *= 0.5;
    f *= 2.1;
  }
  return v;
}

/** Displaced ground plane (XZ) with a height function. */
export function makeTerrain(
  width: number,
  depth: number,
  segments: number,
  heightFn: (x: number, z: number) => number,
  material: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightFn(x, z));
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = false;
  return mesh;
}
