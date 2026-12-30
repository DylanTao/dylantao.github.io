// Cold contexts: measure the actual JPEG bytes, then reveal a jacket from the keyboard.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const out = process.argv[2],
  deferred = process.argv.includes("--deferred");
assert(path.isAbsolute(out));
fs.mkdirSync(out);
(async () => {
  const b = await chromium.launch();
  try {
    for (const mode of deferred ? ["normal", "saving", "offline"] : ["normal", "saving"]) {
      const saving = mode === "saving";
      const page = await b.newPage({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" });
      const tag = mode;
      if (tag === "offline") await page.route(/album_covers\/.*\.jpg/, (r) => r.abort());
      const errors = [],
        requests = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (/album_covers\/.*\.jpg/.test(r.url())) requests.push(r.url());
      });
      if (saving) await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
      await page.goto("http://127.0.0.1:8080/", { waitUntil: "load" });
      const opener = page.locator("[data-home-record-open]"),
        card = page.locator("[data-home-record-card]").first();
      await opener.waitFor();
      await page.waitForTimeout(800);
      const photo = await page.locator("[data-record-covers]").getAttribute("data-record-covers");
      const files = photo.split("|").map((x) => new URL(x, page.url()).pathname);
      const check = async () =>
        page.evaluate((files) => {
          const rows = performance.getEntriesByType("resource").filter((t) => files.includes(new URL(t.name).pathname));
          return {
            network: rows.reduce((n, r) => n + r.transferSize, 0),
            n: rows.length,
            bytes: rows.reduce((n, r) => n + r.encodedBodySize, 0),
            files: rows.map((t) => new URL(t.name).pathname),
          };
        }, files);
      const visit = await check();
      await opener.focus();
      await page.waitForTimeout(380);
      const preview = await check();
      await opener.press("d");
      await card.waitFor();
      await page.waitForTimeout(600);
      const drop = await check();
      const url = await card.evaluate((el) => [...el.querySelectorAll("*")].map((n) => n.style.backgroundImage).find((s) => s.includes(".jpg")));
      assert(url);
      const cover = new URL(url.split('"')[1], page.url());
      if (tag !== "offline") assert(drop.files.includes(cover.pathname), "Missing discovered cover");
      const fallback = tag === "offline" ? new URL(url.split('"')[3], page.url()) : null;
      if (fallback)
        assert(
          await card.evaluate(async (el, u) => {
            const im = new Image();
            im.src = u;
            await im.decode();
            return im.naturalWidth > 0;
          }, fallback.href)
        );
      await page.locator(".home-hero-media").screenshot({ path: path.join(out, tag + ".png") });
      const result = { fallback: fallback?.pathname, saving, visit, preview, drop, selected: cover.pathname, requests: requests.length, errors };
      fs.writeFileSync(path.join(out, tag + ".json"), JSON.stringify(result, null, 2));
      console.log(tag, visit.n, visit.bytes, preview.n, drop.n, requests.length, errors);
      assert.deepEqual(errors, []);
      assert.equal(visit.n, deferred ? 0 : 4);
      if (tag !== "offline") assert.equal(new Set(drop.files).size, deferred ? 1 : 4);
      if (deferred) {
        assert.equal(preview.n, 0);
        assert.equal(requests.length, 1);
      }
      await page.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
