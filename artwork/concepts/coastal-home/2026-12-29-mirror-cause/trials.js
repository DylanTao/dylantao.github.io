// Inserted into main() in the private browser runner. Separate pages supply
// every buffer. Keep all lighting groups exact while replacing one at a time.
const crypto = require("node:crypto");
const hash = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
const checks = [
  "camera,load,frame,phase,seconds,pose_set,age_ms,extent,normal_bias,triangles,solid,lighting,projection_extent,projected_normal_bias,depth_bias,projected_depth_bias",
];
// A light-space [0,1] matrix maps a span to one unit. The live
// coast camera uses near 0.1 and a symmetric orthographic fit.
function align(u) {
  const m = u["directionalShadowMatrix[0]"];
  const width = 1 / Math.hypot(m[0], m[4], m[8]);
  const far = 0.1 + 1 / Math.hypot(m[2], m[6], m[10]);
  return [width / 2, Math.fround((2.5 * width) / u["directionalLightShadows[0].shadowMapSize"][0] + 0.03), Math.fround(-0.004 / far)];
}
const manifest = ["camera,category,first_sha256,second_sha256"];
function family(k) {
  if (k === "directionalShadowMatrix[0]") return "projection";
  if (k.startsWith("directionalLightShadows")) return "bias";
  if (k.startsWith("slf")) return "probes";
  if (k.startsWith("well")) return "well";
  if (k.startsWith("envMap")) return "environment";
  if (/^(point|spot|directional|hemisphere|ambient|install)/.test(k)) return "lighting";
  if (/(Matrix|isOrthographic|cameraPosition)/.test(k)) return "transform";
  return "surface";
}
for (const [idx, i] of [0, 2, 7].entries()) {
  const layers = [];
  for (const key of process.argv.slice(3, 5)) {
    assert(/^[a-z0-9-]+$/.test(key));
    const dir = path.join(root, key, "captures");
    const r = JSON.parse(fs.readFileSync(path.join(dir, i + ".json"), "utf8"));
    const meta = JSON.parse(fs.readFileSync(path.join(dir, "frames.json"), "utf8")).data[idx];
    const { images, fit, ...raw } = r;
    assert(images[0] === images.at(-1) && raw.draws.length === 8 && raw.triangles === 207766);
    assert(meta.frame === [48, 62, 76][idx]);
    const set = {
      camera: [meta.eye, meta.clip, meta.back, meta.proj],
      geometry: [],
      atlas: raw.maps["directionalShadowMap[0]"],
      sky: raw.maps.envMap,
      field: [raw.maps.slfPositions, raw.maps.slfMoments, raw.maps.slfCoefficients],
    };
    for (const d of raw.draws) {
      delete d.uniforms.labGroup;
      delete d.uniforms.labPass;
      const { uniforms, ...geom } = d;
      set.geometry.push(geom);
      for (const k of Object.keys(uniforms).sort()) (set[family(k)] ??= []).push([k, uniforms[k]]);
    }
    const hashes = Object.fromEntries(Object.entries(set).map(([k, v]) => [k, hash(v)]));
    layers.push({ raw, hashes });
    checks.push(
      [
        i,
        key,
        meta.frame,
        meta.phase,
        meta.seconds,
        fit.frameSet,
        Math.round(fit.elapsed),
        fit.extent,
        fit.normalBias,
        raw.triangles,
        meta.solid,
        raw.draws[0].uniforms.wellEnabled,
        ...align(raw.draws[0].uniforms).slice(0, 2),
        raw.draws[0].uniforms["directionalLightShadows[0].shadowBias"],
        align(raw.draws[0].uniforms)[2],
      ].join(",")
    );
  }
  const [a, b] = layers;
  const changed = [];
  for (const k of Object.keys(a.hashes)) {
    manifest.push([i, k, a.hashes[k], b.hashes[k]].join(","));
    if (a.hashes[k] !== b.hashes[k]) changed.push(k);
  }
  console.log(i, "changed", changed);
  assert(!changed.some((k) => !["sky", "atlas", "projection", "bias"].includes(k)), "Another input changed. Extend controls first.");
  for (const ops of [
    "none",
    "sky",
    "atlas",
    "projection",
    "bias",
    "projection+bias",
    "atlas+projection+bias",
    "sky+atlas+projection+bias",
    "second",
    "normal",
    "depth",
    "aligned",
  ]) {
    const ids = ops.split("+");
    const sample = {
      ...a.raw,
      maps: { ...a.raw.maps },
      draws: a.raw.draws.map((d, j) => {
        const u = { ...d.uniforms };
        for (const k of Object.keys(u)) if (ids.includes(family(k))) u[k] = b.raw.draws[j].uniforms[k];
        const depth = "directionalLightShadows[0].shadowBias",
          normal = "directionalLightShadows[0].shadowNormalBias";
        if (ops === "normal") u[normal] = b.raw.draws[j].uniforms[normal];
        if (ops === "depth") u[depth] = b.raw.draws[j].uniforms[depth];
        if (ops === "aligned") {
          const late = { ...b.raw.draws[j].uniforms };
          const [, n, z] = align(late);
          late[normal] = n;
          late[depth] = z;
          return { ...b.raw.draws[j], uniforms: late };
        }
        return { ...d, uniforms: u };
      }),
    };
    if (ids.includes("sky")) sample.maps.envMap = b.raw.maps.envMap;
    if (ids.includes("atlas")) sample.maps["directionalShadowMap[0]"] = b.raw.maps["directionalShadowMap[0]"];
    if (ops === "aligned") sample.maps = b.raw.maps;
    data = JSON.stringify(ops === "second" ? b.raw : sample);
    const result = await page.evaluate(render, shader);
    assert(/nvidia/i.test(result.gpu) && result.count === 207766);
    assert(result.actual.every((s, k) => s === result.repeat[k]));
    fs.writeFileSync(path.join(out, i + "-" + ops + ".bin"), Buffer.from(result.actual[0], "base64"));
    if (ops === "none") fs.writeFileSync(path.join(out, i + "-control.bin"), Buffer.from(result.control[0], "base64"));
  }
}
fs.writeFileSync(path.join(out, "hashes.csv"), manifest.join("\n") + "\n");
fs.writeFileSync(path.join(out, "poses.csv"), checks.join("\n") + "\n");
