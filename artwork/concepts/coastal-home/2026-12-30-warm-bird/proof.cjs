// Run in a fresh scratch directory. Each run makes its own isolated browser profile there.
// node proof.cjs REPOSITORY [control|current] [http://127.0.0.1:8080/ or rendered index.html] [chromium|webkit]
// This CPU-only fixture never launches the app. It imports the actual scene modules
// and decodes all eight actual GLBs in Chromium / WebKit using their normal loaders.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { createRequire } = require("node:module");
const [dir, mode = "current", rendered = "http://127.0.0.1:8080/", engine = "chromium"] = process.argv.slice(2);
const repo = path.resolve(dir);
const playwright = createRequire(path.join(repo, "package.json"))("playwright");
// One controlled old snapshot. Use the preceding bird, with the earlier planting
// to exercise its update too. All other dependencies stay fixed across visits.
const priorPlanting = "a5d36325b7c2e64b53dbddb8cb32a4b7f27893e7",
  previous = "86389c67c8",
  control = "b02f05d7f06fe4294baf40143aa61b8665a845ec";
const js = "/assets/js/home-scene/",
  models = "/assets/models/home/";
const wing = models + "BrandtsCormorant.glb",
  pelican = models + "BrownPelican.glb",
  coast = js + "hinterland.mjs";
const names = ["BrushRabbit", "CaliforniaSeaLion", "HarborSeal", "Raccoon", "WesternGull", "Sandpiper", "BrownPelican", "BrandtsCormorant"];
const tracked = names.map((n) => models + n + ".glb").concat(coast);
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const read = (p) => fs.readFileSync(path.join(repo, p));
const at = (commit, p) => (commit ? execFileSync("git", ["-C", repo, "show", commit + ":" + p.slice(1)], { maxBuffer: 4e6 }) : read(p));
const environment = js + "environment.mjs",
  wildlife = js + "wildlife.mjs";
const assets = (commit) => {
  const files = new Map(
    [wing, pelican, coast, wildlife, environment].map((p) => [p, at(commit === previous && p === coast ? priorPlanting : commit, p)])
  );
  const main = String(at(commit, js + "controller.mjs"));
  const environmentRef = main.match(/from ["']\.\/(environment\.mjs[^"']*)["']/)[1];
  const ref = String(at(commit, js + "environment.mjs")).match(/import\(["']\.\/(wildlife\.mjs[^"']*)["']\)/)[1];
  return { files, ref: js + ref, environmentRef: js + environmentRef };
};
async function importMap() {
  let page;
  if (rendered.startsWith("http:")) {
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(rendered).hostname));
    page = await (await fetch(rendered, { redirect: "error" })).text();
  } else page = fs.readFileSync(rendered, "utf8");
  const match = page.match(/<script\b[^>]*type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(match, "No native import map in rendered landing page");
  const map = JSON.parse(match[1]);
  assert.ok(map.imports[js + "realism.mjs"], "Use a root-baseurl homepage");
  for (const value of Object.values(map.imports)) assert.match(value, /^\/assets\//);
  return map;
}
// Record fetch response bytes, leaving request creation, options, Draco workers
// and installation to the production code. The page never creates a renderer.
async function visit({ wildlife, coast, models, environment }) {
  const captured = {};
  const pending = [];
  const digest = async (b) =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)))
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
  const fetchOriginal = window.fetch;
  window.fetch = async (...args) => {
    const response = await fetchOriginal(...args);
    const { pathname, search } = new URL(response.url);
    if (pathname.endsWith(".glb")) {
      const copy = response.clone();
      pending.push(
        copy.arrayBuffer().then(async (bytes) => {
          captured[pathname] = { query: search, bytes: bytes.byteLength, sha256: await digest(bytes) };
        })
      );
    }
    return response;
  };
  const [THREE, { createWildlife }, hill, manifest, env] = await Promise.all([
    import("/assets/js/three.module.min.js"),
    import(wildlife),
    import(coast),
    fetch(models + "manifest.json").then((r) => r.json()),
    import(environment),
  ]);
  if (typeof env.createPacific !== "function") throw Error("Environment did not load");
  const flock = createWildlife(new THREE.Group(), manifest, { deferModels: true });
  await flock.load();
  await Promise.all(pending);
  const ready = flock.ready,
    targets = flock.targets().length;
  flock.dispose();
  // Exercise the exact changed branch on one fixed eligible canopy triangle.
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([5, 6, 18, 5, 6, 20, 7, 6, 18], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Array(12).fill(1), 4));
  g.setIndex(new THREE.Uint32BufferAttribute([0, 1, 2], 1));
  const fixture = new THREE.Mesh(g);
  fixture.name = "hinterland_flora_09_09_1";
  fixture.material.name = "hinterland scrub canopy";
  const sprays = hill.growCoastalScrub(fixture);
  const growth = { sprays, vertices: g.attributes.position.count, triangles: g.index.count / 3 };
  g.dispose();
  fixture.material.dispose();
  const timing = performance.getEntriesByType("resource").filter((e) => new URL(e.name).pathname === coast);
  return {
    ready,
    targets,
    captured,
    growth,
    moduleURLs: timing.map((e) => e.name.split(location.origin).at(-1)),
    moduleHash: await digest(new TextEncoder().encode(String(hill.growCoastalScrub))),
  };
}
async function main() {
  assert.ok(["control", "current"].includes(mode));
  assert.ok(["chromium", "webkit"].includes(engine));
  const before = assets(previous),
    after = assets(mode === "control" ? control : null);
  const map = await importMap();
  const oldMap = structuredClone(map);
  for (const key of [coast, wing, environment, wildlife]) {
    delete oldMap.imports[key];
    if (mode === "current") assert.ok(map.imports[key]?.startsWith(key + "?v="), "Missing rendered map entry " + key);
  }
  before.map = oldMap;
  after.map = mode === "control" ? oldMap : map;
  assert.notEqual(hash(before.files.get(wing)), hash(after.files.get(wing)));
  assert.equal(hash(before.files.get(pelican)), hash(after.files.get(pelican)));
  const logs = [],
    results = [];
  let build, phase;
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, "http://127.0.0.1/");
      const p = u.pathname;
      if (req.method !== "GET" || !req.headers.host?.startsWith("127.0.0.1:")) {
        res.writeHead(403).end();
        return;
      }
      if (p === "/") {
        const config = JSON.stringify({ wildlife: build.ref, coast, models, environment: build.environmentRef });
        const html =
          '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="importmap">' +
          JSON.stringify(build.map) +
          '</script><script type="module">window.result=(' +
          visit.toString() +
          ")(" +
          config +
          ");</script>";
        res
          .writeHead(200, {
            "content-type": "text/html;charset=utf-8",
            "cache-control": "no-store",
            "content-security-policy":
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; img-src 'self' data:; worker-src 'self'",
          })
          .end(html);
        return;
      }
      const media = {
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
        ".glb": "model/gltf-binary",
        ".json": "application/json",
      }[path.extname(p)];
      if (
        !media ||
        !(p.startsWith("/assets/js/") || tracked.includes(p) || [models + "manifest.json", models + "wildlife-perch-support.json"].includes(p)) ||
        !/^\/assets\/[A-Za-z0-9_./-]+$/.test(p) ||
        p.includes("..")
      ) {
        res.writeHead(404).end();
        return;
      }
      const body = build.files.get(p) || read(p);
      if (tracked.includes(p) || p === wildlife || p === environment)
        logs.push({ phase, path: p, query: u.search, bytes: body.length, sha256: hash(body) });
      res.writeHead(200, { "content-type": media, "content-length": body.length, "cache-control": "public,max-age=600" }).end(body);
    } catch (e) {
      console.error(e.message);
      res.writeHead(500).end();
    }
  });
  await new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", ok));
  const url = "http://127.0.0.1:" + server.address().port;
  let browser;
  try {
    const prefix = fs.mkdtempSync(path.join(process.cwd(), "profile-" + engine + "-"));
    browser = await playwright[engine].launchPersistentContext(prefix, {
      serviceWorkers: "block",
      ...(engine === "chromium" ? { args: ["--disable-gpu", "--disable-webgl"] } : {}),
    });
    const ctx = browser,
      page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    for (const [name, version] of [
      ["cold", before],
      ["warm", before],
      ["update", after],
      ["repeat", after],
    ]) {
      phase = name;
      build = version;
      await page.goto(url + "/?visit=" + name);
      await page.waitForFunction(() => !!window.result, null, { timeout: 12000 });
      const out = await page.evaluate(() => window.result);
      const gets = logs.filter((r) => r.phase === phase);
      results.push({ phase, wildlife: build.ref, gets, ...out });
      console.log(
        name,
        out.ready,
        out.targets,
        gets.map((o) => o.path.split("/").at(-1)).join(","),
        out.growth,
        out.captured[wing]?.sha256.slice(0, 10),
        out.moduleURLs
      );
      assert.equal(out.ready, true, JSON.stringify(errors));
      assert.equal(out.targets, 28);
      assert.equal(Object.keys(out.captured).length, 8);
    }
    const file = mode + "-" + engine + "-warm.json";
    const report = {
      engine,
      browser: await page.evaluate(() => navigator.userAgent),
      mode,
      previous,
      priorPlanting,
      control,
      cacheSeconds: 600,
      current: {
        modelSha256: hash(after.files.get(wing)),
        hinterlandSha256: hash(after.files.get(coast)),
        birdMap: after.map.imports[wing],
        hinterlandMap: after.map.imports[coast],
      },
      results,
      errors,
    };
    fs.writeFileSync(file, JSON.stringify(report, null, 2) + "\n");
    assert.deepEqual(errors, []);
    const [cold, warm, update, repeat] = results;
    const requested = (o) =>
      o.gets
        .filter((r) => tracked.includes(r.path))
        .map((r) => r.path)
        .sort();
    assert.deepEqual(requested(cold), [...tracked].sort());
    assert.deepEqual(requested(warm), []);
    assert.deepEqual(requested(update), mode === "control" ? [] : [wing, coast].sort());
    assert.deepEqual(requested(repeat), []);
    if (mode === "current") {
      for (const key of [coast, wing, environment, wildlife]) {
        const versions = update.gets.filter((r) => r.path === key);
        assert.equal(versions.length, 1, "exactly one GET " + key);
        assert.equal(versions[0].path + versions[0].query, map.imports[key]);
        assert.equal(versions[0].sha256, hash(after.files.get(key)));
      }
    }
    assert.deepEqual(cold.captured, warm.captured);
    assert.deepEqual(update.captured, repeat.captured);
    for (const p of Object.keys(cold.captured)) if (p !== wing) assert.deepEqual(cold.captured[p], update.captured[p]);
    assert.equal(cold.captured[wing].sha256, hash(before.files.get(wing)));
    assert.equal(update.captured[wing].sha256, hash((mode === "control" ? before : after).files.get(wing)));
    assert.equal(cold.moduleHash, warm.moduleHash);
    assert.equal(update.moduleHash, repeat.moduleHash);
    assert.equal(cold.moduleHash === update.moduleHash, mode === "control");
    assert.equal(update.growth.vertices > cold.growth.vertices, mode === "current");
    console.log("PASS", file);
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections();
    server.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
