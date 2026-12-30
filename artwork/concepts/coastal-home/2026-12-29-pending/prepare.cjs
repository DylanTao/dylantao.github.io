// Replay the original camera and walk with the current local scene. No change to queue order or polling.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const input = "artwork/concepts/coastal-home/2026-12-28-gate-links/compare.cjs";
let code = fs.readFileSync(input, "utf8").replaceAll("\r\n", "\n");
const once = (old, next) => {
  assert.equal(code.split(old).length, 2, old);
  code = code.replace(old, () => next);
};
once("6bd2e02c6:assets", "3311047ad9:assets");
once("const port = 4139", "const port = 4148");
once("/^(current|budget)\\d+$/", "/^(current|outside)\\d+$/");
once(
  "async function run() {",
  `
if (name.startsWith("outside")) patch(scene, "lightWell?.bindMaterial(material);", "if (material.name !== 'Entry garden · sandstone') lightWell?.bindMaterial(material);");
patch(driver,"for (const program of properties.programs?.values() || []) programs.add(program);",\`
for (const program of properties.programs?.values() || []) {
 programs.add(program);
 if (!window.gate) continue;
 const rec=window.gate.programs[program.id] ??= {id:program.id,name:program.name, materials:{},first:performance.now()-window.gate.t0, key: program.cacheKey};
 const label=material.type+':'+(material.name || "(unnamed)");
 rec.materials[label]=1;
}
\`);
patch(driver,"const search=performance.now();", "const pending = window.gate ? [...compiling].map(p=>p.id):[]; $&");
patch(driver,"window.gate?.turns.push(event);", "event.pending=pending;event.resolved=ready?.id ?? null;$&");
async function run() {`
);
once("window.gate = { events:", "window.gate = { programs: {}, events:");
const dest = path.join(process.env.OUT, "trace.cjs");
fs.mkdirSync(process.env.OUT, { recursive: true });
fs.writeFileSync(dest, code);
