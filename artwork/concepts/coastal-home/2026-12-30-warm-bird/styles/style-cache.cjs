// Run from scratch with a rendered root-baseurl blog page and an installed browser.
// node style-cache.cjs REPO chromium http://127.0.0.1:8080/blog/ [baseline]
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createRequire } = require("node:module");
const { createHash } = require("node:crypto");
const [dir, engine = "chromium", pageURL = "http://127.0.0.1:8080/blog/", scope = "all"] = process.argv.slice(2);
const repo = path.resolve(dir);
const runner = createRequire(path.join(repo, "package.json"))("playwright")[engine];
const fullPath = "/assets/js/site-media.mjs";
const prefix = "/assets/img/media-controls/looks/";
const read = (p, rev) => (rev ? execFileSync("git", ["-C", repo, "show", rev + ":" + p.slice(1)]) : fs.readFileSync(path.join(repo, p)));
const looks = [...String(read("/assets/js/theme.js")).matchAll(/\{ id: "([^"]+)", name: "([^"]+)"/g)].map(([, id, name]) => ({ id, name }));
const names = looks.map((x) => x.id);
assert.equal(names.length, 7);
const md5 = (bytes) => createHash("md5").update(bytes).digest("hex");
const original = "18c76a049ba412be3dc053324877ed13e6b9f248";
const unversioned = "b02f05d7f06fe4294baf40143aa61b8665a845ec";
function assets(rev, tag) {
  const main = read(fullPath, rev === original ? unversioned : rev);
  const files = new Map([[fullPath, main], ...names.map((id) => [prefix + id + ".webp", read(prefix + id + ".webp", rev)])]);
  return { files, tag: tag || '<script type="module" src="' + fullPath + "?v=" + md5(main) + '"></script>' };
}
async function renderedTag() {
  let html;
  if (pageURL.startsWith("http:")) {
    assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(pageURL).hostname));
    html = await (await fetch(pageURL, { redirect: "error" })).text();
  } else html = fs.readFileSync(pageURL, "utf8");
  const tag = html.match(/<script\b[^>]*src=["']\/assets\/js\/site-media\.mjs[^"']*["'][^>]*>[\s\S]*?<\/script>/i);
  assert.ok(tag, "Missing shared site-media module tag");
  return tag[0];
}
// The actual slider creates its own <img>s and decides when to prefetch each picture.
// Compare the decoded pixels in one browser, since the decoder may differ between engines.
async function open() {
  const controller = window.slider;
  controller.show("thermal");
  controller.setOpen(true);
  const canvas = document.createElement("canvas");
  canvas.width = 736;
  canvas.height = 216;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const samples = {};
  for (const id of ["thermal", ...window.siteArt.worlds.map((w) => w.id).filter((k) => k !== "thermal")]) {
    controller.show(id);
    const image = document.querySelector(".coastal-look-window").lastElementChild;
    await image.decode();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (!image.hasAttribute("data-shown") || image.naturalWidth !== 736 || image.naturalHeight !== 216) throw Error("Incomplete image " + id);
    ctx.clearRect(0, 0, 736, 216);
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, 736, 216).data;
    const digest = await crypto.subtle.digest("SHA-256", data);
    const hash = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
    const url = new URL(image.src);
    samples[id] = { src: url.pathname + url.search, hash };
  }
  controller.setOpen(false);
  controller.dispose();
  return samples;
}
async function run() {
  // Isolate the previous public URLs. Only the original photographs
  // come from the older snapshot. Both controls use the b02f slider.
  const old = assets(original),
    changed = assets(unversioned);
  for (const id of names) assert.notEqual(md5(old.files.get(prefix + id + ".webp")), md5(changed.files.get(prefix + id + ".webp")));
  const phases = [
    ["cold", old],
    ["return", old],
    ["unversioned", changed],
  ];
  if (scope !== "baseline") {
    const now = assets(null, await renderedTag());
    // Use one historical picture and its real digest to simulate a later one-image edit.
    // Reopen the normal version last. The current picture should already be cached.
    const single = { files: new Map(now.files), tag: now.tag };
    const thermal = prefix + "thermal.webp";
    const prior = old.files.get(thermal);
    single.files.set(thermal, prior);
    single.tag = single.tag.replace(md5(now.files.get(thermal)), md5(prior));
    assert.notEqual(single.tag, now.tag, "Missing rendered Thermal digest");
    phases.push(["versioned", now], ["repeat", now], ["thermalOnly", single], ["restore", now]);
  }
  let build, visit, log;
  const results = [],
    errors = [];
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, "http://127.0.0.1/").pathname;
    if (req.method !== "GET" || !req.headers.host?.startsWith("127.0.0.1:")) return res.writeHead(403).end();
    if (p === "/") {
      const html =
        '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><div id="panel"><div data-look-picker></div></div>' +
        "<script>window.siteArt={worlds:" +
        JSON.stringify(looks) +
        ',look:"thermal"};window.siteMotion={paused:true}</script>' +
        build.tag +
        '<script type="module">const mod=await import(document.querySelector("script[src]").src);window.slider=mod.mountStyleSlider(document.getElementById("panel"));</script>';
      return res
        .writeHead(200, {
          "content-type": "text/html;charset=utf-8",
          "cache-control": "no-store",
          "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
        })
        .end(html);
    }
    const file = build.files.get(p) || (/^\/assets\/js\/[a-z-]+\.mjs$/.test(p) && fs.existsSync(path.join(repo, p)) ? read(p) : null);
    if (!file) return res.writeHead(404).end();
    if (p.endsWith(".webp")) log.push({ url: req.url, md5: md5(file), bytes: file.length });
    res
      .writeHead(200, {
        "content-type": p.endsWith(".webp") ? "image/webp" : "text/javascript",
        "content-length": file.length,
        "cache-control": "public,max-age=600",
      })
      .end(file);
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  let ctx;
  try {
    const profile = fs.mkdtempSync(path.join(process.cwd(), "style-" + engine + "-"));
    ctx = await runner.launchPersistentContext(profile, {
      serviceWorkers: "block",
      reducedMotion: "reduce",
      ...(engine === "chromium" ? { args: ["--disable-gpu", "--disable-webgl"] } : {}),
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    for ([visit, build] of phases) {
      log = [];
      await page.goto("http://127.0.0.1:" + server.address().port + "/?visit=" + visit);
      await page.waitForFunction(() => !!window.slider, null, { timeout: 8000 });
      assert.equal(log.length, 0, "A preview loaded while the slider was still closed");
      const samples = await page.evaluate(open);
      const diff = names.filter((id) => results.length && results[0].samples[id].hash !== samples[id].hash);
      results.push({ visit, gets: log, samples, changedImages: diff.length, bytes: log.reduce((total, row) => total + row.bytes, 0) });
      console.log(visit, log.length, diff.length, results.at(-1).bytes, samples.thermal.src);
    }
    const report = { engine, original, unversioned, cacheSeconds: 600, results, errors };
    fs.writeFileSync("style-" + engine + "-" + scope + ".json", JSON.stringify(report, null, 2) + "\n");
    assert.deepEqual(errors, []);
    for (const row of results) {
      const single = row.visit === "thermalOnly";
      const revised = ["versioned", "repeat", "restore"].includes(row.visit) || single;
      assert.equal(row.changedImages, single ? 6 : revised ? 7 : 0);
      assert.equal(row.gets.length, single ? 1 : ["cold", "versioned"].includes(row.visit) ? 7 : 0);
      if (row.gets.length) assert.equal(new URL(row.gets[0].url, "http://127.0.0.1").pathname, prefix + "thermal.webp");
      for (const id of names) {
        const src = row.samples[id].src;
        const p = prefix + id + ".webp";
        assert.equal(src.split("?")[0], p);
        const content = single && id === "thermal" ? old : changed;
        if (revised) assert.equal(src, p + "?v=" + md5(content.files.get(p)), src);
      }
    }
    if (scope !== "baseline") {
      assert.deepEqual(results[3].samples, results[4].samples);
      assert.deepEqual(results[3].samples, results[6].samples);
      for (const id of names) assert.equal(results[5].samples[id].hash, results[id === "thermal" ? 0 : 3].samples[id].hash);
    }
    console.log("PASS", engine);
  } finally {
    if (ctx) await ctx.close();
    server.closeAllConnections();
    server.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
