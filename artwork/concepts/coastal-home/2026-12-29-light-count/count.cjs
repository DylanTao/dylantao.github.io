// Stop the static field collector after its counting pass in a private lab page.
// The scene, threshold, source materials and cache on disk stay intact.
const { chromium } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs/promises"),
  assert = require("node:assert/strict");
const root = process.cwd();
const { coastalLightInputs, digest } = require(path.join(root, "bin/coastal_static_light_inputs.cjs"));
const base = new URL(process.env.COASTAL_BASE_URL || "http://127.0.0.1:8080/");
const out = path.resolve(process.env.OUT);
const edits = new Map([
  [
    "assets/js/home-scene/controller.mjs",
    [
      ["rooms.set(id, root);", "rooms.set(id, root); root.auditRoom=id;"],
      [
        "if (labEnabled) await loadAllDetail();",
        "if (labEnabled) await loadAllDetail(); window.lightAudit=await staticLightField.countOnly();return;",
      ],
    ],
  ],
  [
    "assets/js/home-scene/static-light-field.mjs",
    [
      ["    addRoot,\n    bake,", "    addRoot,\n    countOnly:()=>collect(()=>new Promise(resolve=>setTimeout(resolve,0)),()=>{}),\n    bake,"],
      ["const meshes = [];", "const meshes = [], owner = new Map(), rows=[];"],
      [
        "meshes.push({ mesh, position, geometry, materials, groups: accepted });",
        "owner.set(mesh,entry.id); meshes.push({ mesh, position, geometry, materials, groups: accepted });",
      ],
      [
        "const world = new Float32Array(position.count * 3);",
        "const before=retained, oldSkipped=skipped;const world = new Float32Array(position.count * 3);",
      ],
      [
        "      }\n      return { retained, skipped };",
        "let region=owner.get(mesh);for(let p=mesh;p;p=p.parent) if(p.auditRoom) region=p.auditRoom;rows.push({region, name:mesh.name || materials[0].name || '(unnamed)', kept:retained-before, skipped:skipped-oldSkipped});\n      }\n      return { retained, skipped };",
      ],
      [
        "capacity = (await scan(null, null, maxTriangles)).retained;",
        "const counts=await scan(null,null,maxTriangles);return {potential,maxTriangles,rows,...counts};",
      ],
    ],
  ],
]);
async function audit(browser, { inputs, manifest, signature }) {
  const seen = new Set(),
    errors = [];
  const page = await browser.newPage({
    viewport: { width: 960, height: 600 },
    deviceScaleFactor: 1,
    timezoneId: "America/Los_Angeles",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(90000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message.slice(0, 150));
  });
  await page.clock.setFixedTime(new Date("2026-10-23T13:20:00-07:00"));
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
  await page.route("**/assets/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return route.continue();
    const file = decodeURIComponent(url.pathname.slice(base.pathname.length));
    if (file === "assets/models/home/manifest.json") return route.fulfill({ json: manifest });
    if (!Object.hasOwn(inputs.dependencies, file) && !file.startsWith("assets/js/home-scene/")) return route.continue();
    const filename = path.resolve(root, file);
    assert(filename.startsWith(path.join(root, "assets") + path.sep));
    if (edits.has(file)) {
      let body = (await fs.readFile(filename, "utf8")).replace(/\r\n/g, "\n");
      for (const [needle, patch] of edits.get(file)) {
        assert.equal(body.split(needle).length, 2, needle);
        body = body.replace(needle, patch);
      }
      seen.add(file);
      return route.fulfill({ contentType: "text/javascript", body });
    }
    return route.fulfill({ path: filename, ...(/\.m?js$/.test(file) ? { contentType: "text/javascript" } : {}) });
  });
  await page.goto(new URL("?scene-lab=1&look=realistic&sound=0&quality=standard", base).href, { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  await page.locator("[data-home-desk-scene]").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.lightAudit || document.querySelector("[data-home-desk-scene]").dataset.sceneState === "failed");
  const result = await page.evaluate(() => window.lightAudit);
  assert(result);
  assert.equal(seen.size, 2);
  assert.deepEqual(errors, []);
  await page.close();
  const home = path.join(root, "assets/models/home");
  const cache = JSON.parse(await fs.readFile(path.join(home, "manifest.json"), "utf8")).staticLightFieldCache;
  const bytes = await fs.readFile(path.join(home, cache.url));
  const data = JSON.parse(bytes),
    s = data.statistics;
  assert.equal(digest(bytes), cache.sha256);
  assert.equal(signature, cache.signature);
  assert.equal(signature, data.signature);
  assert.equal(result.maxTriangles, JSON.parse(data.configuration).maxTriangles);
  assert.deepEqual(
    [result.potential, result.retained, result.skipped, result.rows.length],
    [s.sourceTriangles, s.triangles, s.skippedTriangles, s.meshes]
  );
  assert.equal(
    result.rows.reduce((sum, r) => sum + r.kept, 0),
    s.triangles
  );
  assert.equal(
    result.rows.reduce((sum, r) => sum + r.skipped, 0),
    s.skippedTriangles
  );
  const totals = new Map();
  for (const { region, kept, skipped } of result.rows) {
    if (!totals.has(region)) totals.set(region, { region, meshes: 0, kept: 0, skipped: 0 });
    const sum = totals.get(region);
    sum.meshes++;
    sum.kept += kept;
    sum.skipped += skipped;
  }
  const sortRows = (rows) => rows.sort((a, b) => b.kept - a.kept || a.region.localeCompare(b.region) || (a.name || "").localeCompare(b.name || ""));
  function csv(rows) {
    const quote = (x) => (typeof x === "string" ? '"' + x.replaceAll('"', '""') + '"' : x);
    return [Object.keys(rows[0]).join(","), ...rows.map((r) => Object.values(r).map(quote).join(","))].join("\n") + "\n";
  }
  const regions = sortRows([...totals.values()]);
  await fs.mkdir(out, { recursive: true });
  await fs.writeFile(path.join(out, "regions.csv"), csv(regions));
  await fs.writeFile(path.join(out, "meshes.csv"), csv(sortRows(result.rows)));
  console.log(signature, bytes.length, result.retained, "retained", regions.length, "regions");
}
(async () => {
  const inputs = await coastalLightInputs(root);
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    await audit(b, inputs);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
