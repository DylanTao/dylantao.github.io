// Render the geometry and light fixture used by the browser regression in both shader revisions.
const fs = require("node:fs"),
  path = require("node:path"),
  cp = require("node:child_process"),
  assert = require("node:assert/strict");
const library = (n) => require(require.resolve(n, { paths: [process.cwd()] }));
const { chromium } = library("playwright"),
  { PNG } = library("pngjs");
const root = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
assert(["localhost", "127.0.0.1"].includes(new URL(root).hostname));
const file = "assets/js/home-scene/sheer-fabric.mjs";
const src = fs.readFileSync("test/coastal-contact-rendering.test.mjs", "utf8").replaceAll("\r\n", "\n");
const start = src.lastIndexOf("async () => {\n      const T = await import"),
  end = src.indexOf("\n    });\n    assert.deepEqual(errors, []);", start);
assert(start > 0 && end > start);
const render = "(" + src.slice(start, end).replace("center: count(center),", "masks:[center,shifted,lamp],center: count(center),") + "})()";
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const chart = new PNG({ width: 3 * 128 + 2 * 5, height: 2 * 128 + 5 });
    chart.data.fill(255);
    const result = [];
    for (const [row, body] of [cp.execFileSync("git", ["show", "3928b91a77:" + file]), fs.readFileSync(file)].entries()) {
      const page = await browser.newPage();
      await page.route("**/__sun-lab", (r) => r.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="icon" href="data:,">' }));
      await page.route("**/sheer-fabric.mjs", (r) => r.fulfill({ contentType: "text/javascript", body }));
      await page.goto(root + "/__sun-lab");
      const { masks, ...stats } = await page.evaluate(render);
      await page.close();
      assert.equal(stats.status, 0);
      result.push(stats);
      for (const [col, mask] of masks.entries())
        for (const [i, clear] of mask.entries()) {
          const at = ((row * 133 + 127 - (i >> 7)) * chart.width + col * 133 + (i % 128)) * 4;
          chart.data.fill(clear ? 255 : 34, at, at + 3);
        }
    }
    console.log(result);
    assert(result[0].changed > 0 && !result[1].changed);
    for (const key of ["beam", "edge", "center"]) assert.equal(result[0][key], result[1][key]);
    fs.writeFileSync(process.argv[2], PNG.sync.write(chart), { flag: "wx" });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
