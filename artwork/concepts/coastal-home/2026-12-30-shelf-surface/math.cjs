const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, EMISSION } = process.env,
  root = process.argv[2];
const s = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0].surface;
const u = s.values;
const index = u["installLineA[0]"].findIndex((v) => Math.abs(v[1] - 4.205) < 0.001 && Math.abs(v[2] - 15.38) < 0.001);
assert(index >= 0);
const a = u["installLineA[0]"][index],
  b = u["installLineB[0]"][index],
  color = u["installLineColor[0]"][index],
  scale = color.map((v, i) => (v * u.diffuse[i]) / Math.PI);
console.log({ a, b, color, scale });
const vec = (a) => "vec3f(" + a.join(",") + ")";
for (const stable of [false, true])
  for (const channel of [0, 1, 2]) {
    const prefix =
      "const stable=" +
      stable +
      ";const channel=" +
      channel +
      "u;const origin=" +
      vec(a) +
      ";const endPoint=" +
      vec(b) +
      ";const normals=array<vec3f,24>(" +
      s.attrs.normal.map(vec).join(",") +
      ");\n";
    let src = fs.readFileSync(path.join(EMISSION, "draw.cjs"), "utf8").replaceAll("\r\n", "\n");
    function patch(a, b) {
      assert.equal(src.split(a).length, 2, a);
      src = src.replace(a, () => b);
    }
    patch('const native = rear || process.argv.includes("--texture");', "const native=true;");
    patch(
      'let code = read(__dirname, "radiance.wgsl");',
      "let code=" + JSON.stringify(prefix + fs.readFileSync(path.join(__dirname, "surface.wgsl"), "utf8")) + ";"
    );
    src = src
      .replaceAll('file("energy" + mode)', 'file("line' + (stable ? "Stable" : "Direct") + channel + '")')
      .replace('["alone", "opaque", "whole"]', '["opaque"]');
    patch("const keys =", "for(const d of draws)if(d.lamp)d.lamp.radiance=" + JSON.stringify(scale) + "; const keys =");
    src =
      src.slice(0, src.indexOf("    const blank = fs.readFileSync")) +
      src.slice(src.indexOf("    for (const [variant, raw]"), src.indexOf("      const data = fs.readFileSync(file(")) +
      src.slice(src.indexOf("\n    }\n  } finally {"));
    assert(!src.includes("blackMip0"));
    const run = path.join(WORK, "line.cjs");
    fs.writeFileSync(run, src);
    require("child_process").execFileSync(process.execPath, [run, root], { stdio: "inherit" });
  }
