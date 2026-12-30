// Reuse the two measured passes. Preserve their original controls and diagnostics.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = "artwork/concepts/coastal-home/2026-12-30-";
const dest = process.argv[2];
assert(path.isAbsolute(dest) && !dest.toLowerCase().startsWith(process.cwd().toLowerCase()));
fs.mkdirSync(dest);
fs.copyFileSync(path.join(__dirname, "more-stone.cjs"), path.join(dest, "more-stone.cjs"), fs.constants.COPYFILE_EXCL);
for (const lit of [false, true]) {
  const parent = lit ? "lit-cliff/lit-shadow.cjs" : "main-cliff/main-cliff.cjs";
  let source = fs.readFileSync(root + parent, "utf8").replaceAll("\r\n", "\n");
  function patch(a, b) {
    assert.equal(source.split(a).length, 2, a);
    source = source.replace(a, () => b);
  }
  patch("if (!/sandstone|sediment/i.test(m.name))", "if (!/sandstone|sediment|^chalk limestone(?:\\.001)?$|^warm cut stone$/i.test(m.name))");
  patch(
    'code.includes("float sandHeight = -.012*iron")',
    '(code.includes("float sandHeight = -.012*iron") || code.includes("uniform float trowelStrength;") || code.includes("uniform bool listeningPaving, formwork;"))'
  );
  patch(
    'assert(get("surfaceOctaves") === 3 && get("metalness") === 0, "lighting " + key);',
    `const chalk = m.name.startsWith("chalk limestone");
 const cut = m.name === "warm cut stone";
 assert((cut ? !loc("surfaceOctaves") : get("surfaceOctaves") === 3) && get("metalness") === 0, "lighting " + key);
 if(chalk)assert(get("trowelStrength")===1,"plaster "+key);
 if(cut)assert(get("listeningPaving")===false && get("formwork")===false,"stone "+key);`
  );
  patch(
    'flags: ["coastalSoil", "shellCover", "galleryWall"].map(get),',
    'flags: chalk ? [-1,0,0] : cut ? [-2,0,0] : ["coastalSoil", "shellCover", "galleryWall"].map(get),'
  );
  const length = "assert.equal(new Set(record.draws.map((d) => d.id)).size, record.draws.length);";
  patch(
    lit ? length + "\n    assert.equal(record.draws.length, 8);" : length,
    length +
      `
 assert.equal(record.draws.length,11);
 assert.equal(record.omitted.length,0);
 for(const [value,expected] of [[-1,2],[-2,1]]) assert.equal(record.draws.filter(d=>d.flags[0]===value).length,expected);`
  );
  patch(
    lit ? "const shader = materialCode();" : "const code = materialCode();",
    (lit ? "const shader" : "const code") + ' = process.argv.includes("--capture") ? "" : require("./more-stone.cjs")(materialCode());'
  );
  if (lit) {
    patch("map(({ id, ccw, uniforms, count })", "map(({ id, ccw, uniforms, count, flags })");
    patch("return { id, ccw, uniforms, count, position:", "return { id, ccw, uniforms, count, flags, position:");
    patch("u.coastalSoil,\n      u.shellCover,\n      u.galleryWall,", "...d.flags,");
    patch("u.surfaceOctaves !== 3", "(d.flags[0]===-2 ? u.surfaceOctaves!==undefined : u.surfaceOctaves!==3)");
  } else {
    patch("if (!replayOnly) await capture(browser);", 'if (!replayOnly) await capture(browser); if(process.argv.includes("--capture"))return;');
  }

  // The little chalk edge occupies only a few pixels offshore. A dedicated view
  // tests this detail with live lighting and the same color and source-ID limits.
  if (lit) {
    const start = source.indexOf("assert.equal(record.draws.length,11);");
    const stop = source.indexOf("const samples = await collectFrame();", start);
    assert(start > 0 && stop > start);
    let detail =
      source.slice(0, start) +
      `
   assert.equal(record.omitted.length,0);
   assert(record.draws.some(d=>d.material==="chalk limestone.001"));
 ` +
      source.slice(stop);
    detail = detail
      .replace(
        "[-11.8569 + 0.2 * k, 17.15754, -44.6136]",
        process.argv.includes("--occluded") ? "[-6.35 + 0.025 * k, 2.95, -9.85]" : "[-12 + 0.025 * k, 7.5, -16]"
      )
      .replace("[3, -0.2, -2.4]", "[-8.46, -0.27, -7.1]");
    assert(detail.includes("-8.46"));
    fs.writeFileSync(path.join(dest, "detail.cjs"), detail);
  }
  fs.writeFileSync(path.join(dest, lit ? "light.cjs" : "fields.cjs"), source);
}
// Keep the same postprocessing. Authorize the three new material IDs.
const { pathToFileURL } = require("node:url");
function derive(name, module) {
  const code = fs.readFileSync(root + name + "/" + module, "utf8").replaceAll("\r\n", "\n");
  assert.equal(code.split("id <= 8").length, 2);
  const base = pathToFileURL(path.resolve(root + "air-analytic")).href;
  const result = code
    .replace("id <= 8", "id <= 11")
    .replaceAll("../2026-12-30-air-analytic", () => base)
    .replaceAll("__dirname", () => JSON.stringify(path.resolve(root + "rock-display")));
  fs.writeFileSync(path.join(dest, module), result);
}
derive("air-cliff", "air-cliff.mjs");
derive("rock-display", "display.cjs");
