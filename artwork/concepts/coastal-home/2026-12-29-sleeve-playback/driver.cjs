const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = process.env.OUT,
  origin = "http://127.0.0.1:38519";
(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 720, height: 540 },
    });
    const bad = [];
    page.on("pageerror", (err) => bad.push(String(err)));
    page.on("console", (m) => {
      if (m.type() === "error") bad.push(m.text());
      console.log(m.type(), m.text().slice(0, 190));
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url()),
        p = url.pathname.slice(1);
      if (url.origin !== origin || p.includes("..")) return route.abort();
      if (!p)
        return route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><title>Two sleeves</title>",
        });
      const file =
        p.startsWith("assets/js/") || p === "assets/models/home/sirui-lizard.glb"
          ? path.resolve(p)
          : ["study.mjs", "player.mjs"].includes(p)
            ? path.resolve(__dirname, p)
            : /^lizard(?:-typing-[LR]\.ref|\.dat)$/.test(p)
              ? path.resolve(out, p)
              : "";
      if (!file) {
        bad.push(p);
        return route.abort();
      }
      return route.fulfill({
        path: file,
        contentType: p.endsWith(".wasm") ? "application/wasm" : p.endsWith("js") ? "application/javascript" : "application/octet-stream",
      });
    });
    await page.goto(origin + "/");
    const result = await page.evaluate(async () => (await import("/study.mjs")).trial());
    assert.deepEqual(bad, []);
    for (const [name, url] of Object.entries(result.images))
      fs.writeFileSync(path.join(out, name + ".png"), Buffer.from(url.split(",")[1], "base64"));
    delete result.images;
    result.browser = browser.version();
    console.log(JSON.stringify(result).slice(0, 1400));
    fs.writeFileSync(path.join(out, "trial.json"), JSON.stringify(result, null, 2) + "\n");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
