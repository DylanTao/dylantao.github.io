// Extend captured draw inputs only when both decoded geometry streams match exactly.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  assert = require("node:assert/strict");
const [repo, prior, out] = process.argv.slice(2);
const base = path.join(prior, "trial/measurement/captures");
const f = JSON.parse(fs.readFileSync(path.join(base, "frames.json"))).data[0];
const js = path.join(repo, "assets/js");
const w = path.join(js, "vendor/three-r164/libs");
const source = [
  ["detail-stair-hall", 27, "oak", "core_private_bar__bar_smoked_oak"],
  ["room-lounge", 28, "flue", "lounge__blackened_steel_flue"],
  ["room-lounge", 29, "lounge", "lounge__dark_bronze"],
  ["room-library-upper", 0, "library", "library-upper__honey_ash"],
  ["home-shell", 1, "handrail", "core_stair_handrail"],
  ["home-shell", 39, "deck", "core_estate_terrace__brushed_brass002"],
];
const sha = (x) => crypto.createHash("sha256").update(x).digest("hex");
(async () => {
  const T = await import(require("node:url").pathToFileURL(path.join(js, "three.module.min.js")).href);
  const draco = await new Promise((resolve) =>
    require(path.join(w, "draco/draco_wasm_wrapper.js"))({
      wasmBinary: fs.readFileSync(path.join(w, "draco/draco_decoder.wasm")),
      onModuleLoaded: resolve,
    })
  );
  const more = {};
  for (const [stem, index, group, name] of source) {
    const file = stem + ".glb",
      asset = fs.readFileSync(path.join(repo, "assets/models/home", file));
    const size = asset.readUInt32LE(12),
      doc = JSON.parse(asset.subarray(20, 20 + size)),
      bin = asset.subarray(28 + size);
    const primitive = doc.meshes[index].primitives[0],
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
    assert(
      color.every((x) => x === 255),
      name
    );
    const modelView = new T.Matrix4().fromArray(draw.view);
    const model = new T.Matrix4().fromArray(f.matrix).invert().multiply(modelView);
    const n = new T.Matrix3().getNormalMatrix(modelView);
    const pbr = material.pbrMetallicRoughness;
    const kind = /wood|oak|\bash\b|walnut/i.test(material.name) ? 2 : 0;
    const round = (arr) => Array.from(new Float32Array(arr));
    const values = {
      modelMatrix: round(model.elements),
      normalMatrix: round(n.elements),
      diffuse: pbr.baseColorFactor.slice(0, 3),
      roughness: kind === 2 ? f.wood.values.roughness : pbr.roughnessFactor,
      metalness: pbr.metallicFactor,
      envMapIntensity: f.wood.values.envMapIntensity,
    };
    const attrs = { normal: Array.from({ length: coords }, (_, i) => Array.from(normal.subarray(i * 3, i * 3 + 3))) };
    const proof = {
      file,
      hash: sha(asset),
      index,
      group,
      name,
      kind,
      id: draw.id,
      xyz: sha(xyz),
      idx: sha(idx),
      normal: sha(normal),
      color: sha(color),
    };
    more[group] = { values, attrs, proof };
    draco._free(address);
    draco.destroy(mesh);
    draco.destroy(decoder);
    console.log(group, proof.id, kind, coords, faces);
  }
  fs.writeFileSync(path.join(out, "assets.json"), JSON.stringify(more));
  fs.writeFileSync(
    path.join(out, "sources.json"),
    JSON.stringify(
      Object.values(more).map((m) => m.proof),
      null,
      2
    ) + "\n"
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
