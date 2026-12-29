// Reconstruct the wind inputs absent from the original draw packets. Bind a
// species and its UV weights only on an exact match to the decoded vertices.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");

module.exports = async function windInputs(root) {
  const scene = (file) => import(pathToFileURL(join(root, "assets/js/home-scene", file)));
  const { floraSwayProfile, floraSwayVector, floraSwayGLSL, FLORA_DRAG_EXPONENT } = await scene("plant-motion.mjs");
  const { coastWind, COAST_GUSTS: g, COAST_GUST_BASE, windGLSLFloat } = await scene("wind-field.mjs");
  // The original reduced-motion frames hold the house at 4:15 pm, elapsed=0.
  // Only the water surface advances with the diagnostic surf clock.
  coastWind.update({ seconds: 0, minute: 975, doors: 0 });
  const state = Array.from(coastWind.uniforms.coastWindState.value);
  const clock = coastWind.uniforms.coastWindClock.value;
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const vendor = join(root, "assets/js/vendor/three-r164/libs/draco");
  const draco = await new Promise((resolve) =>
    require(join(vendor, "draco_wasm_wrapper.js"))({
      wasmBinary: fs.readFileSync(join(vendor, "draco_decoder.wasm")),
      onModuleLoaded: resolve,
    })
  );
  const bytes = fs.readFileSync(join(root, "assets/models/home/flora.glb"));
  const size = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + size));
  const bin = bytes.subarray(28 + size);
  const plants = new Map();
  for (const item of doc.meshes)
    for (const primitive of item.primitives) {
      const material = doc.materials[primitive.material].name;
      const profile = floraSwayProfile(material);
      if (!profile) continue;
      const ext = primitive.extensions.KHR_draco_mesh_compression;
      const view = doc.bufferViews[ext.bufferView];
      const encoded = new Int8Array(bin.buffer, bin.byteOffset + (view.byteOffset || 0), view.byteLength);
      const decoder = new draco.Decoder();
      const mesh = new draco.Mesh();
      try {
        assert(decoder.DecodeArrayToMesh(encoded, encoded.byteLength, mesh).ok());
        const count = mesh.num_points();
        const ptr = draco._malloc(count * 12);
        try {
          function read(attr, width) {
            const attribute = decoder.GetAttributeByUniqueId(mesh, ext.attributes[attr]);
            assert(decoder.GetAttributeDataArrayForAllPoints(mesh, attribute, draco.DT_FLOAT32, count * width * 4, ptr));
            return new Float32Array(draco.HEAPF32.buffer, ptr, count * width).slice();
          }
          const key = hash(read("POSITION", 3));
          const uv = read("TEXCOORD_0", 2);
          const weights = Float32Array.from({ length: count }, (_, i) => uv[2 * i]);
          assert(weights.every(Number.isFinite));
          assert(!plants.has(key), "Ambiguous plant match");
          plants.set(key, {
            name: item.name,
            material,
            profile: Array.from(floraSwayVector(profile)),
            weight: Buffer.from(weights.buffer).toString("base64"),
          });
        } finally {
          draco._free(ptr);
        }
      } finally {
        draco.destroy(mesh);
        draco.destroy(decoder);
      }
    }
  assert.equal(plants.size, 27);
  const tau = 2 * Math.PI;
  const fields = {
    CELL: g.cell,
    RISE: g.rise,
    DECAY: g.decay,
    CUT0: g.cell * 0.9,
    CUT1: g.cell * 1.2,
    PRESENCE: g.presence,
    FREQ: tau / g.width,
    TAU: tau,
    BASE: COAST_GUST_BASE,
    AMP: g.amplitude,
    VEER: g.veer,
    ROCK37: tau / 37,
    ROCK13: tau / 13,
    DRAG: FLORA_DRAG_EXPONENT,
  };
  const constants = Object.entries(fields)
    .map(([name, v]) => "const " + name + ": f32 = " + windGLSLFloat(v) + ";")
    .join("\n");
  const wgsl = constants + "\n" + fs.readFileSync(join(__dirname, "sway.wgsl"), "utf8");
  const glsl = floraSwayGLSL.slice(0, floraSwayGLSL.indexOf("vec3 floraSwayObject"));
  assert(glsl.includes("vec3 floraSwayWorld("));
  return {
    shader: { state, clock, wgsl, glsl },
    hash,
    annotate(frame, expected) {
      let count = 0;
      for (const geom of frame.arrays) {
        const entry = plants.get(hash(Buffer.from(geom.positions, "base64")));
        if (entry) {
          geom.flora = entry;
          count++;
        }
      }
      assert.equal(count, expected, "Wrong vegetation set");
    },
  };
};
