const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const checkout = process.cwd();
const rev = "b8775edd364713a491e57c6096bb1b6e83513781";
const read = (rel) =>
  require("node:child_process")
    .execFileSync("git", ["show", rev + ":" + rel], { maxBuffer: 4e6, encoding: "utf8" })
    .replaceAll("\r\n", "\n");
const save = (rel, s) => fs.writeFileSync(path.join(__dirname, rel), s, { flag: "wx" });
function change(s, a, b) {
  assert(typeof s === "string" && s.indexOf(a) >= 0 && s.indexOf(a) === s.lastIndexOf(a), a);
  return s.replace(a, () => b);
}
const p = "artwork/concepts/coastal-home/2026-12-29-one-fade/";
for (const dir of ["current", "overlap"]) fs.mkdirSync(path.join(__dirname, dir));
for (const file of ["controller.mjs", "program-warmup.mjs", "scene-dissolve.mjs", "colliders.mjs", "walk-entry.mjs", "walk-controls.mjs"]) {
  let s = read("assets/js/home-scene/" + file);
  save("current/" + file, s);
  if (file === "controller.mjs") {
    s = change(
      s,
      "function compilePrograms(onProgress, { wait = true, roots = null, lift = null } = {}) {",
      "function compilePrograms(onProgress, { wait = true, roots = null, lift = null, furniturePass = false } = {}) {"
    );
    s = change(
      s,
      `    programPending++;
    programQueue = programQueue`,
      `    programPending++;
    // The next submission can start when a full-screen furniture batch finishes
    // submitting. Its owner and the quality governor still wait for all links.
    let release;
    const submitted = furniturePass && fullscreen.mode && compositionReady && !labEnabled
      ? new Promise((resolve) => (release = resolve))
      : null;
    const completed = programQueue`
    );
    s = change(
      s,
      "          collectArrivals: !compositionReady && !wait && !roots,",
      "          collectArrivals: !compositionReady && !wait && !roots,\n          onSubmitted: release,"
    );
    s = change(
      s,
      `      .finally(() => programPending--);
    return programQueue;`,
      `      .finally(() => {
        release?.();
        programPending--;
      });
    programQueue = submitted || completed;
    return completed;`
    );
    s = change(
      s,
      "compile: (roots) => compilePrograms(null, { roots }),",
      "compile: (roots) => compilePrograms(null, { roots, furniturePass: true }),"
    );
    s = change(
      s,
      `      batch.promise = programQueue
        .then(() => new Promise((resolve) => setTimeout(resolve, 180)))
        .then(() => {
          if (arrivalBatch === batch) arrivalBatch = null;
          return compilePrograms(null, { roots: batch.roots });
        });`,
      `      const gather = fullscreen.mode && !labEnabled
        ? Promise.all([programQueue, new Promise((resolve) => setTimeout(resolve, 220))])
        : programQueue.then(() => new Promise((resolve) => setTimeout(resolve, 180)));
      batch.promise = gather.then(() => {
        if (arrivalBatch === batch) arrivalBatch = null;
        return compilePrograms(null, { roots: batch.roots });
      });`
    );
  }
  if (file === "program-warmup.mjs") {
    s = change(s, "    collectArrivals = false,\n    shouldContinue,", "    collectArrivals = false,\n    onSubmitted,\n    shouldContinue,");
    s = change(s, "  queue.add(extra);\n  if (!wait) return false;", "  queue.add(extra);\n  onSubmitted?.();\n  if (!wait) return false;");
  }
  save("overlap/" + file, s);
}
const original = read(p + "compare.cjs").split("function applyGather(patch)")[0];
let c = original
  .replace(
    'const git = require("node:child_process").execFileSync;',
    'const localRequire = require("node:module").createRequire(path.resolve("package.json"));'
  )
  .replace('require("playwright")', 'localRequire("playwright")')
  .replace("gather", "overlap")
  .replace("current|gather", "current|overlap")
  .replace('const output = process.env.OUT || ".jekyll-cache/visual-qa/one-fade";', 'const output = path.join(__dirname, "runs");')
  .replace("const port = 4167,", "const port = 4189,")
  .replace(
    "// Both visits use the same scene. Only the handoff from texture preparation to a shared fade changes.",
    "// Current and trial modules captured from " + rev + ". Launch from the site root."
  )
  .replace("if (trial) applyGather(patch);", "");
c = change(
  c,
  'git("git", ["show", "f7dc072d2:assets/js/home-scene/" + file], { encoding: "utf8", maxBuffer: 3000000 })',
  'fs.readFileSync(path.join(__dirname,trial ? "overlap" : "current",file),"utf8")'
);
c = change(
  c,
  "async function run() {",
  `patch(scene, "const batch = compileArrival(root);", 'window.mark?.("root:"+entry.file);$&');
patch(scene, "const ready = await prepareFramePrograms(renderer, scene, camera, {", 'window.mark?.("names:"+(roots?.map(o=>o.name || o.type).join(",") ?? "all"));$&');
patch(scene, "compile: (roots) => compilePrograms(null, { roots", 'compile: (roots) => (window.mark?.("furniture:"+roots.length),compilePrograms(null, { roots');
patch(scene,trial ? "furniturePass: true })," : "compilePrograms(null, { roots }),",trial ? 'furniturePass: true })),' : 'compilePrograms(null, { roots })),');
patch(driver,"  queue.add(extra);", '$& window.mark?.("submitted:"+(roots?.length??"all"));');
patch(scene, "const completed = programQueue".replace("const completed", trial?"const completed":"programQueue"),"PLACEHOLDER");
async function run() {`.replace(/patch\(scene, "const completed = programQueue".*\n/, "")
);
c = change(
  c,
  "  if (process.env.CHECK) return;",
  `  if (process.env.CHECK) {
    const parse = require("node:child_process").execFileSync;
    for(const [file, source] of scripts)parse(process.execPath, ["--check","--input-type=module"], {input:source});
    console.log(name, "OK",scripts.size,"instrumented modules parsed");
    return;
  }`
);
c = change(c, "  const browser = await chromium.launch", "  const browser = await chromium.launch");
save("compare.cjs", c);
let report = read(p + "summarize.cjs")
  .replaceAll("gather", "overlap")
  .replace('require("pngjs")', 'require("node:module").createRequire(path.resolve("package.json"))("pngjs")')
  .replace('const root = process.env.OUT || ".jekyll-cache/visual-qa/one-fade";', 'const root = path.join(__dirname,"runs");');
report = change(
  report,
  "    visit: name,",
  `    visit: name,
    ready_ms: data.ready,
    root_gap_ms: t("programs:11") - Math.max(...data.events.filter(([,tag])=>tag.startsWith("root:")).map(([ms])=>ms)),
    furniture_ms: t("done:1")-t("programs:1"),
    overlap_ms: Math.max(0,t("done:1")-t("programs:11")),
    walk_p95_ms: quantile(data.frames.filter(([ms])=>ms>t("walking")&&ms<=t("rest")).map(([,d])=>d),.95),`
);
save("summarize.cjs", report);
