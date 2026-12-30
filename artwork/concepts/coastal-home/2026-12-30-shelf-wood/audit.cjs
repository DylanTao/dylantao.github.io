// CPU-only. Run from the site root and pass an external capture directory.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const [root, out] = process.argv.slice(2);
assert(root && out && path.resolve(root) !== path.resolve(out));
const hash = (data) => createHash("sha256").update(data).digest("hex");
const read = (key) => fs.readFileSync(path.join(root, "0-" + key + ".bin"));
const floats = (key) => new Float32Array(Uint8Array.from(read(key)).buffer);
const manifest = JSON.parse(fs.readFileSync(path.join(root, "frames.json")));
assert.deepEqual(manifest.errors, []);
const [frame] = manifest.data;
const { draws, w, h } = frame;
const one = (arr) => {
  assert.equal(arr.length, 1);
  return arr[0];
};
const indices = draws.map((d, i) => i);
const lamp = one(indices.filter((i) => draws[i].lamp));
const ash = one(indices.filter((i) => draws[i].object === "core_private_bar__honey_ash"));
const ids = floats("identity");
const tagged = Array.from({ length: 4 }, (_, i) => floats("sampleIds" + i + "Mip0"));
const dark = floats("blackOpaqueMip0"),
  lit = floats("bothOpaqueMip0");
let full = 0,
  mixed = 0,
  ashPixels = 0,
  ashOnly = 0,
  otherIDs = 0;
const samples = {},
  sets = {},
  neighbors = new Set();
const strip = [];
for (let i = 0; i < w * h; i++) {
  const keys = tagged.map((g, q) => {
    const tag = g[i * 4] * 4 - 1;
    const wg = ids[i * 4 + q] * 4 - 1;
    assert(Number.isInteger(tag) && Number.isInteger(wg));
    assert.equal(tag === lamp, wg === lamp);
    return tag;
  });
  const active = keys.includes(lamp);
  assert.equal(
    active,
    lit.subarray(i * 4, i * 4 + 4).some((x, j) => x !== dark[i * 4 + j])
  );
  const misses = keys.filter((v, q) => ids[i * 4 + q] * 4 - 1 !== v);
  if (!active) {
    otherIDs += misses.length;
    continue;
  }
  assert.equal(misses.length, 0);
  keys.forEach((j) => {
    assert(j >= 0);
    samples[j] = (samples[j] || 0) + 1;
    neighbors.add(j);
  });
  const text = keys.sort((a, b) => a - b).join(" ");
  sets[text] = (sets[text] || 0) + 1;
  strip.push(keys);
  if (keys.every((j) => j === lamp)) {
    full++;
    continue;
  }
  mixed++;
  if (keys.includes(ash)) {
    ashPixels++;
    if (keys.every((k) => k === lamp || k === ash)) ashOnly++;
  }
}
assert(full === 64 && mixed === 195 && samples[lamp] === 638);
const counts = { full, mixed, ashPixels, ashOnly, otherIDs, samples };
const labels = Object.fromEntries([...neighbors].map((i) => [i, draws[i].name]));
const histogram = [
  "draws_in_four_slots,pixels",
  ...Object.keys(sets)
    .sort()
    .map((key) => key + "," + sets[key]),
];
const reach = [
  [],
  ["honey ash"],
  ["honey ash", "dark bronze"],
  ["honey ash", "brushed brass"],
  ["honey ash", "dark bronze", "brushed brass"],
  ["honey ash", "dark bronze", "brushed brass", "linen"],
].map((names) => {
  const complete = strip.filter((row) => row.every((i) => i === lamp || names.includes(labels[i]))).length;
  return { names, complete, remaining: strip.length - complete };
});
async function recover() {
  const file = "assets/models/home/detail-stair-hall.glb",
    bytes = fs.readFileSync(file);
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  const n = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + n));
  const node = one(doc.nodes.filter((q) => q.name?.replaceAll(" ", "_") === draws[ash].object));
  const prim = one(doc.meshes[node.mesh].primitives);
  const material = doc.materials[prim.material];
  assert.equal(material.name, draws[ash].name);
  const comp = prim.extensions.KHR_draco_mesh_compression;
  const view = doc.bufferViews[comp.bufferView];
  const input = new Int8Array(bytes.buffer, bytes.byteOffset + 28 + n + (view.byteOffset || 0), view.byteLength);
  const vendor = path.resolve("assets/js/vendor/three-r164/libs/draco");
  const decode = require(path.join(vendor, "draco_wasm_wrapper.js"));
  const lib = await new Promise((resolve) =>
    decode({ wasmBinary: fs.readFileSync(path.join(vendor, "draco_decoder.wasm")), onModuleLoaded: resolve })
  );
  const decoder = new lib.Decoder(),
    mesh = new lib.Mesh();
  assert(decoder.DecodeArrayToMesh(input, input.byteLength, mesh).ok());
  const streams = {};
  const attr = (id, name, Type, size, dtype, slot) => {
    const length = size * Type.BYTES_PER_ELEMENT,
      ptr = lib._malloc(length);
    try {
      if (name === "indices") decoder.GetTrianglesUInt32Array(mesh, length, ptr);
      else decoder.GetAttributeDataArrayForAllPoints(mesh, decoder.GetAttributeByUniqueId(mesh, id), dtype, length, ptr);
      const values = new Type(lib.HEAPU8.buffer, ptr, size);
      const raw = Buffer.from(values.buffer, ptr, length);
      const data = { type: Type.name, bytes: length, hash: hash(raw), range: [Math.min(...values), Math.max(...values)] };
      if (slot) {
        data.matchesCapture = raw.equals(read(slot + draws[ash].id));
        assert(data.matchesCapture);
      }
      streams[name] = data;
    } finally {
      lib._free(ptr);
    }
  };
  try {
    attr(null, "indices", Uint32Array, mesh.num_faces() * 3, null, "idx");
    const v = mesh.num_points();
    attr(comp.attributes.POSITION, "position", Float32Array, v * 3, lib.DT_FLOAT32, "xyz");
    attr(comp.attributes.NORMAL, "normal", Float32Array, v * 3, lib.DT_FLOAT32);
    attr(comp.attributes.COLOR_0, "color0", Uint8Array, v * 4, lib.DT_UINT8);
    attr(comp.attributes.COLOR_1, "color1", Uint16Array, v * 4, lib.DT_UINT16);
    return { file, hash: hash(bytes), mesh: node.mesh, material: prim.material, source: material, vertices: v, triangles: mesh.num_faces(), streams };
  } finally {
    lib.destroy(mesh);
    lib.destroy(decoder);
  }
}
recover()
  .then((native) => {
    const evidence = { counts, labels, reach, native };
    console.log(JSON.stringify(evidence, null, 2));
    fs.writeFileSync(path.join(out, "coverage.json"), JSON.stringify(evidence, null, 2) + "\n");
    fs.writeFileSync(path.join(out, "slots.csv"), histogram.join("\n") + "\n");
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
