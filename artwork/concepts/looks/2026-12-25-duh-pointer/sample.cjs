// From the site root with Docker's 8080 preview. Only companion source is swapped.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const out = path.resolve(".jekyll-cache/visual-qa/duh-pointer");
fs.mkdirSync(out, { recursive: true });
async function measure(browser, tag) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  const errors = collectRuntimeErrors(p);
  await preparePage(p, "light");
  await p.route("**/assets/js/companion/*.mjs*", (r) => {
    const file = new URL(r.request().url()).pathname.slice(1);
    const body = tag === "Before" ? execFileSync("git", ["show", "0a4a323b0:" + file]) : fs.readFileSync(file);
    return r.fulfill({ body, contentType: "application/javascript" });
  });
  await p.clock.install({ time: new Date("2026-12-25T00:00:00Z") });
  await p.clock.pauseAt(new Date("2026-12-25T00:00:10Z"));
  await p.goto("http://127.0.0.1:8080/projects/p/", { waitUntil: "load" });
  const host = p.locator(".duh-companion");
  const get = () => host.evaluate((h) => h.getDuhEvidence());
  for (let i = 0; i < 80; i++) {
    await p.clock.runFor(100);
    const e = await get();
    if (e.arrived && !e.journey) break;
  }
  await p.clock.runFor(1500);
  const { x, y } = await get(),
    eyes = [],
    pictures = [];
  for (const [label, px, py] of [["Rest"], ["Left", x - 22, y], ["Right", x + 22, y], ["Head", x, y - 20], ["Exit", -1, -1]]) {
    if (px !== undefined) await p.mouse.move(px, py);
    await p.clock.runFor(label === "Exit" ? 620 : 350);
    const point = await host.locator("canvas").evaluate((c) => {
      // Find the two bright eyes in the charcoal face, above the mouth.
      const ctx = c.getContext("2d"),
        k = c.width / 128;
      const pixels = ctx.getImageData(46 * k, 52 * k, 36 * k, 16 * k).data;
      let sx = 0,
        sy = 0,
        n = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] > 210 && pixels[i + 1] > 200 && pixels[i + 2] > 190 && pixels[i + 3] > 180) {
          sx += (((i / 4) % (36 * k)) + 0.5) / k - 18;
          sy += (Math.floor(i / (4 * 36 * k)) + 0.5) / k - 8;
          n++;
        }
      if (!n) throw new Error("Eyes missing");
      return { x: +(sx / n).toFixed(2), y: +(sy / n).toFixed(2) };
    });
    const e = await get();
    eyes.push({ label, ...point, drawn: e.drawn, form: e.form, frames: e.frames, scans: e.layoutScans, active: e.running });
    const png = await p.screenshot({ clip: { x: Math.round(x) - 44, y: Math.round(y) - 44, width: 88, height: 88 } });
    fs.writeFileSync(path.join(out, tag + "-" + label + ".png"), png);
    pictures.push(png.toString("base64"));
  }
  const before = await get();
  for (let i = 0; i < 10; i++) {
    await p.mouse.move(x > 720 ? 8 : 1432, 120 + i);
    await p.clock.runFor(16);
  }
  const end = await get();
  const result = { eyes, farFrames: end.frames - before.frames, errors };
  console.log(tag, JSON.stringify(result));
  fs.writeFileSync(path.join(out, tag + "-measure.json"), JSON.stringify(result, null, 2));
  await p.close();
  return "<tr><th>" + tag + "</th>" + pictures.map((src) => '<td><img src="data:image/png;base64,' + src + '"></td>').join("") + "</tr>";
}
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const rows = (await measure(browser, "Before")) + (await measure(browser, "After"));
    const sheet = await browser.newPage({ viewport: { width: 640, height: 320 }, deviceScaleFactor: 2 });
    await sheet.setContent(
      "<style>body{margin:0;background:#fffdf9;color:#28323a}table{border-spacing:12px 8px}th{font:600 13px sans-serif}img{display:block;width:88px}</style><table><tr><th></th><th>Rest</th><th>Left</th><th>Right</th><th>Head</th><th>Exit</th></tr>" +
        rows +
        "</table>"
    );
    await sheet.locator("table").screenshot({ path: path.join(__dirname, "eyes.png") });
  } finally {
    await browser.close();
  }
})();
