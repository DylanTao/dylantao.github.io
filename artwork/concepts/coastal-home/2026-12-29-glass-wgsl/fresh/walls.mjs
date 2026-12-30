// Run from the site root. Read both the native geometry and the original
// Dracodecoded smooth normals for the two outer skirts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const uri = (s) => pathToFileURL(resolve(s));
const { nativeGeometry } = await import(uri("test/helpers/coastal-native-geometry.mjs"));
const { seatTidePools } = await import(uri("assets/js/home-scene/north-cap.mjs"));
const T = await import(uri("assets/js/three.module.min.js"));
const file = readFileSync("assets/models/home/coast.glb"),
  len = file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, 20 + len));
const rock = doc.meshes.flatMap((m) => m.primitives).find((p) => doc.materials[p.material].name === "golden coastal sandstone");
const source = rock.extensions.KHR_draco_mesh_compression;
const view = doc.bufferViews[source.bufferView],
  block = new Int8Array(file.buffer, file.byteOffset + 28 + len + (view.byteOffset || 0), view.byteLength);
const vendor = "assets/js/vendor/three-r164/libs/draco/";
const mod = createRequire(import.meta.url)(resolve(vendor + "draco_wasm_wrapper.js"));
const D = await new Promise((done) => mod({ wasmBinary: readFileSync(vendor + "draco_decoder.wasm"), onModuleLoaded: done }));
const d = new D.Decoder(),
  mesh = new D.Mesh();
assert(d.DecodeArrayToMesh(block, block.byteLength, mesh).ok());
const n = mesh.num_points() * 3,
  b = D._malloc(n * 4);
const attr = (k) => {
  const field = d.GetAttributeByUniqueId(mesh, source.attributes[k]);
  d.GetAttributeDataArrayForAllPoints(mesh, field, D.DT_FLOAT32, n * 4, b);
  return new T.BufferAttribute(new Float32Array(D.HEAPF32.buffer, b, n).slice(), 3);
};
const normal = attr("NORMAL"),
  before = attr("POSITION");
D._free(b);
D.destroy(mesh);
D.destroy(d);
const coast = await nativeGeometry("coast.glb");
let g;
coast.traverse((o) => {
  if (o.material?.name === "golden coastal sandstone") g = o.geometry;
});
const p = g.attributes.position,
  ids = g.index.array;
assert.deepEqual(before.array, p.array);
assert.equal(seatTidePools(coast), 128);
const point = (p, i) => new T.Vector3().fromBufferAttribute(p, i);
const angle = (u, v) => (u.angleTo(v) * 180) / Math.PI;
const face = (buf, [a, b, c]) => new T.Triangle(point(buf, a), point(buf, b), point(buf, c)).getNormal(new T.Vector3());
for (const start of [688, 13183]) {
  const sides = [],
    old = [],
    updated = [],
    rotations = [],
    flip = [],
    edgeUse = new Map();
  for (let k = 0; k < ids.length; k += 3) {
    const tri = ids.slice(k, k + 3),
      changed = (i) => i >= start && i < start + 64;
    const moved = tri.filter(changed).length;
    if (!moved) continue;
    for (let j = 0; j < 3; j++) {
      const a = tri[j],
        b = tri[(j + 1) % 3];
      if (!changed(a) && !changed(b)) continue;
      const key = Math.min(a, b) * p.count + Math.max(a, b);
      edgeUse.set(key, (edgeUse.get(key) || 0) + 1);
    }
    if (moved === 3) continue;
    const N0 = face(before, tri),
      N1 = face(p, tri);
    sides.push(k / 3);
    rotations.push(angle(N0, N1));
    const smooth = new T.Vector3();
    for (const i of tri) smooth.add(point(normal, i));
    old.push(angle(N0, smooth));
    updated.push(angle(N1, smooth));
    if (smooth.dot(N1) <= 0) flip.push(k / 3);
  }
  assert.equal(sides.length, 128);
  assert([...edgeUse.values()].every((x) => x === 2));
  const stats = (a) => {
    a.sort((x, y) => x - y);
    return [a[Math.floor(a.length * 0.5)], a[Math.floor(a.length * 0.95)], a.at(-1)].map((x) => +x.toFixed(2));
  };
  console.log(
    JSON.stringify({
      start,
      sideFaces: sides.length,
      pairedFootEdges: edgeUse.size,
      faceRotationDegrees: stats(rotations),
      smoothErrorBefore: stats(old),
      smoothErrorAfter: stats(updated),
      reversed: flip.length,
    })
  );
}
