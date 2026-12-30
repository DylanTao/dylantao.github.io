// Extend captured draw inputs only when both decoded geometry streams match exactly.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  assert = require("node:assert/strict");
const [repo, prior] = process.argv.slice(2);
const base = path.join(prior, "opal/captures");
const f = JSON.parse(fs.readFileSync(path.join(base, "frames.json"))).data[0];
const js = path.resolve(repo, "assets/js");
const w = path.join(js, "vendor/three-r164/libs");
const source = f.draws.slice(-3).map((d) => ["detail-stair-hall", d.id, d.object]);
const sha = (x) => crypto.createHash("sha256").update(x).digest("hex");
(async () => {
  const draco = await new Promise((resolve) =>
    require(path.join(w, "draco/draco_wasm_wrapper.js"))({
      wasmBinary: fs.readFileSync(path.join(w, "draco/draco_decoder.wasm")),
      onModuleLoaded: resolve,
    })
  );
  const more = [];
  for (const [stem, group, name, part = 0] of source) {
    const file = stem + ".glb",
      asset = fs.readFileSync(path.join(repo, "assets/models/home", file));
    const size = asset.readUInt32LE(12),
      doc = JSON.parse(asset.subarray(20, 20 + size)),
      bin = asset.subarray(28 + size);
    const index = doc.nodes.find((n) => n.name.replaceAll(" ", "_") === name).mesh;
    const primitive = doc.meshes[index].primitives[part],
      material = doc.materials[primitive.material];
    const compressed = primitive.extensions.KHR_draco_mesh_compression,
      bv = doc.bufferViews[compressed.bufferView];
    const stream = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const decoder = new draco.Decoder(),
      mesh = new draco.Mesh();
    const status = decoder.DecodeArrayToMesh(stream, stream.length, mesh);
    assert(status.ok(), name);
    const coords = mesh.num_points(),
      faces = mesh.num_faces();
    const bytes = 4 * Math.max(coords * 4, faces * 3);
    const address = draco._malloc(bytes);
    const get = (k, m = 3, byte = false) => {
      const attr = decoder.GetAttributeByUniqueId(mesh, compressed.attributes[k]);
      const len = coords * m;
      const ok = decoder.GetAttributeDataArrayForAllPoints(mesh, attr, byte ? draco.DT_UINT8 : draco.DT_FLOAT32, len * (byte ? 1 : 4), address);
      assert(ok);
      return byte ? new Uint8Array(draco.HEAPU8.buffer, address, len).slice() : new Float32Array(draco.HEAPF32.buffer, address, len).slice();
    };
    const matches = f.draws.filter((d) => d.object === name);
    assert.equal(matches.length, 1, name);
    const draw = matches[0];
    assert.equal(draw.name, material.name);
    assert.equal(draw.count, faces * 3);
    const xyz = Buffer.from(get("POSITION").buffer);
    decoder.GetTrianglesUInt32Array(mesh, faces * 12, address);
    const idx = Buffer.from(new Uint32Array(draco.HEAPF32.buffer, address, faces * 3).slice().buffer);
    for (const [key, v] of Object.entries({ xyz, idx })) {
      const native = fs.readFileSync(path.join(base, "0-" + key + draw.id + ".bin"));
      assert(v.equals(native), name + " " + key);
    }
    const normal = get("NORMAL");
    const color = get("COLOR_0", 4, true);
    assert.equal(doc.accessors[primitive.attributes.COLOR_0].type, "VEC4");
    assert(color.every((v) => v === 255));
    assert(Buffer.from(normal.buffer).equals(fs.readFileSync(path.join(base, "0-normal" + draw.id + ".bin"))));
    more.push({ file, hash: sha(asset), index, name, id: group, xyz: sha(xyz), idx: sha(idx), normal: sha(normal), color: sha(color), faces });
    draco._free(address);
    draco.destroy(mesh);
    draco.destroy(decoder);
  }
  console.log(JSON.stringify(more, null, 2));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
