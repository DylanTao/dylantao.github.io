import * as THREE from "../../three.module.min.js";

// In the study, 66 rounded keys cost 12,408 faces for indirect light alone.
// Preserve the gaps and space bar by fitting one box per connected cap. This
// runs only on collection, after a cache miss. Never modify the drawn mesh.
export function keycapLightProxy(mesh) {
  if (mesh.name !== "study__oatmeal_keycap" || Array.isArray(mesh.material)) return null;
  const {
    index,
    attributes: { position },
    drawRange,
  } = mesh.geometry;
  if (position?.count !== 6336 || index?.count !== 37224 || drawRange.start || drawRange.count < index.count) return null;
  const points = [],
    weld = new Map(),
    parent = new Uint32Array(position.count);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < position.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(position, i),
      key = v.toArray().join(",");
    if (!weld.has(key)) weld.set(key, i);
    parent[i] = weld.get(key);
    points.push(v);
  }
  for (let i = 0; i < index.count; i += 3) {
    const root = find(index.getX(i));
    parent[find(index.getX(i + 1))] = root;
    parent[find(index.getX(i + 2))] = root;
  }
  const caps = new Map();
  points.forEach((v, i) => {
    const id = find(i);
    if (!caps.has(id)) caps.set(id, new THREE.Box3());
    caps.get(id).expandByPoint(v);
  });
  if (caps.size !== 66) return null;
  const size = new THREE.Vector3(),
    center = new THREE.Vector3(),
    v = new THREE.Vector3();
  let bars = 0;
  for (const b of caps.values()) {
    b.getSize(size);
    const span = size.z > 0.1 ? 0.155 : 0.019;
    if (Math.abs(size.x - 0.019) > 0.001 || Math.abs(size.y - 0.009) > 0.001 || Math.abs(size.z - span) > 0.001) return null;
    if (span > 0.1) bars++;
  }
  if (bars !== 1) return null;
  const box = new THREE.BoxGeometry(),
    q = box.attributes.position;
  const positions = new Float32Array(caps.size * box.index.count * 3);
  let offset = 0;
  for (const b of caps.values()) {
    b.getSize(size);
    b.getCenter(center);
    for (let i = 0; i < box.index.count; i++) {
      v.fromBufferAttribute(q, box.index.getX(i)).multiply(size).add(center).toArray(positions, offset);
      offset += 3;
    }
  }
  box.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return { geometry, material: mesh.material };
}
