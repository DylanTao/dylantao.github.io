// Run from the repository root. Read the same positions and UV weights
// that plant-motion.mjs uses. No change to the mesh or the renderer.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const moduleURL = (name) => pathToFileURL(path.resolve("assets/js/home-scene/" + name + ".mjs")).href;
async function audit() {
  const { createCoastWind } = await import(moduleURL("wind-field"));
  const { sampleFloraSway, floraSwayProfile } = await import(moduleURL("plant-motion"));
  const b = fs.readFileSync("assets/models/home/flora.glb");
  const jsonLength = b.readUInt32LE(12);
  const g = JSON.parse(b.toString("utf8", 20, 20 + jsonLength)),
    bin = b.subarray(28 + jsonLength);
  assert.ok(
    g.nodes.every((n) => !n.matrix && !n.rotation && !n.scale && !n.translation),
    "this check assumes the authored identity transforms"
  );
  const dir = path.resolve("assets/js/vendor/three-r164/libs/draco");
  const draco = await require(path.join(dir, "draco_wasm_wrapper.js"))({ wasmBinary: fs.readFileSync(path.join(dir, "draco_decoder.wasm")) });
  const decoder = new draco.Decoder();
  function read(mesh, id, count) {
    const attr = decoder.GetAttributeByUniqueId(mesh, id);
    const values = new draco.DracoFloat32Array();
    assert.ok(decoder.GetAttributeFloatForAllPoints(mesh, attr, values));
    assert.equal(values.size(), count);
    const result = Float32Array.from({ length: count }, (_, i) => values.GetValue(i));
    draco.destroy(values);
    return result;
  }
  let vertices = 0,
    weighted = 0,
    leaves = 0;
  const records = [];
  for (const node of g.nodes) {
    for (const p of g.meshes[node.mesh].primitives) {
      const profile = floraSwayProfile(g.materials[p.material].name);
      if (!profile) continue;
      const { bufferView, attributes } = p.extensions.KHR_draco_mesh_compression;
      const { byteOffset = 0, byteLength } = g.bufferViews[bufferView];
      const buffer = new draco.DecoderBuffer(),
        mesh = new draco.Mesh();
      buffer.Init(new Int8Array(bin.buffer, bin.byteOffset + byteOffset, byteLength), byteLength);
      const status = decoder.DecodeBufferToMesh(buffer, mesh);
      assert.ok(status.ok());
      const n = mesh.num_points();
      assert.equal(n, g.accessors[p.attributes.POSITION].count);
      const pos = read(mesh, attributes.POSITION, n * 3),
        uv = read(mesh, attributes.TEXCOORD_0, n * 2);
      leaves++;
      vertices += n;
      // Sample up to 128 evenly spaced vertices with nonzero weight in each primitive.
      const active = [];
      for (let j = 0; j < n; j++) if (uv[j * 2] !== 0) active.push(j);
      weighted += active.length;
      const size = Math.min(128, active.length);
      for (let j = 0; j < size; j++) {
        const index = active[Math.floor((j * active.length) / size)];
        records.push({ profile, point: pos.slice(index * 3, index * 3 + 3), weight: uv[index * 2] ** 2 });
      }
      draco.destroy(mesh);
      draco.destroy(buffer);
    }
  }
  draco.destroy(decoder);
  const noon = createCoastWind({ minute: 900 }),
    night = createCoastWind({ minute: 0 });
  const errors = [],
    seams = [];
  for (const { point, profile, weight } of records) {
    const displacement = (wind, seconds) => sampleFloraSway(point, profile, { wind, seconds });
    const distance = (a, b) => 1000 * weight * Math.hypot(...a.map((v, i) => v - b[i]));
    for (let j = 0; j < 8; j++) errors.push(distance(displacement(noon, j), displacement(night, j)));
    seams.push(distance(displacement(noon, 8), displacement(noon, 0)));
  }
  const stats = (a) => {
    a.sort((x, y) => x - y);
    return { median: a[Math.floor(a.length / 2)], p95: a[Math.floor(a.length * 0.95)], max: a.at(-1) };
  };
  console.log(
    JSON.stringify(
      {
        sourceBytes: b.length,
        leaves,
        vertices,
        weighted,
        samples: records.length,
        bytesAtTwoInt16PerActiveVertexForEightSeconds30Hz: weighted * 4 * 8 * 30,
        differentWindMM: stats(errors),
        loopSeamMM: stats(seams),
      },
      null,
      2
    )
  );
}
audit().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
