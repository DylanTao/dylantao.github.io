// The live shader now uses the integer shift. Replay the old shader for controls.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createRequire } = require("node:module");
function continuous(name, input, legacy = false, step = "ripple") {
  let src = input.replaceAll("\r\n", "\n");
  function edit(a, b) {
    if (legacy) [a, b] = [b, a];
    if (src.split(a).length !== 2) throw Error("Expected one " + a + " in " + name);
    src = src.replace(a, () => b);
  }
  if (name === "sea-optics.mjs" && step !== "ripple") edit("seaNoise(p * .37 + 41.)", "seaNoiseCell(p * .37, uvec2(41u))");
  if (step === "caustics") return src;
  if (name === "ocean-spectrum.mjs") {
    edit("float seaNoise(vec2 p);", "float seaNoiseCell(vec2 p, uvec2 cellShift);\nfloat seaNoise(vec2 p);");
    edit("seaNoise(rotated*bendScale.y+41.)", "seaNoiseCell(rotated*bendScale.y, uvec2(41u))");
  } else if (name === "sea-optics.mjs") {
    edit("float seaNoise(vec2 p) {", "float seaNoiseCell(vec2 p, uvec2 cellShift) {");
    edit("uvec2 c = uvec2(ivec2(i) + 65536);", "uvec2 c = uvec2(ivec2(i) + 65536) + cellShift;");
    edit("}\nuniform vec4 seaCausticWave[", "}\nfloat seaNoise(vec2 p) { return seaNoiseCell(p, uvec2(0u)); }\nuniform vec4 seaCausticWave[");
  } else throw Error(name);
  return src;
}
module.exports = { continuous };
if (require.main === module) {
  const file = path.resolve(process.env.OCEAN_NATIVE_FILE || path.join(__dirname, "native-ocean.cjs"));
  let src = fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const hook = "function register() {";
  assert.equal(src.split(hook).length, 2);
  const names = ["ocean-spectrum.mjs", "sea-optics.mjs"];
  const step = process.argv.includes("--ripple-only") ? "caustics" : "both";
  src = src.replace(
    hook,
    () => `async function register() {
    ${continuous.toString()}
    for(const name of ${JSON.stringify(names)}){
      const body=continuous(name,read("assets/js/home-scene/"+name),true,"${step}");
      await page.route(url=>url.pathname.endsWith("/assets/js/home-scene/"+name), r=>r.fulfill({contentType:"text/javascript",body}));
    }
  `
  );
  const run = new Function("require", "__dirname", "__filename", src);
  if (process.argv[2] === "--check-only") {
    for (const name of names) {
      const now = fs.readFileSync("assets/js/home-scene/" + name, "utf8").replaceAll("\r\n", "\n");
      assert.equal(continuous(name, continuous(name, now, true, "both"), false, "both"), now);
    }
    const test = process.argv[3];
    if (test) {
      const frag = fs.readFileSync(test, "utf8");
      const out = names.reduce((p, k) => continuous(k, p), frag);
      if (process.argv[4]) assert.equal(out, fs.readFileSync(process.argv[4], "utf8").replaceAll("\r\n", "\n"));
    }
    console.log("Validated GLSL changes.");
  } else run(createRequire(file), path.dirname(file), file);
}
