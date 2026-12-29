// Summarise the lossless frames captured by living.cjs.
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const path = require("node:path");
const file = (n) => path.join(process.env.OUT, n);
const report = JSON.parse(fs.readFileSync(file("living.json")));
const records = Object.entries(report.results);
(async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const p = await browser.newPage();
    await p.evaluate((rows) => {
      window.canvas = document.createElement("canvas");
      canvas.width = 1440;
      canvas.height = 64 + rows * 276;
      const g = canvas.getContext("2d");
      g.fillStyle = "#0d1c25";
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = "#ffffef";
      g.font = "bold 20px Arial";
      ["Original GLSL", "Same-cell interpolation", "Strongest stable change"].forEach((v, i) => g.fillText(v, 16 + i * 480, 37));
    }, records.length);
    for (const [j, [name, row]] of records.entries()) {
      const { width: w, height: h, stats } = row;
      const pics = stats.map((s, i) => fs.readFileSync(file(name + "-" + i + "-" + s.mode + ".png")));
      const pixels = pics.map((bytes) => PNG.sync.read(bytes).data);
      const [a0, a, b, b2, band, a2] = pixels;
      const RGB = (s, i) => [...s.subarray(i, i + 3)];
      function delta(a, b, i) {
        return Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      }
      let changed = 0,
        excluded = 0,
        peak = 0,
        over2 = 0,
        inBand = 0,
        mark = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (delta(a, a0, i) || delta(a, a2, i) || delta(b, b2, i)) {
          excluded++;
          continue;
        }
        const d = delta(a, b, i);
        if (!d) continue;
        changed++;
        if (d > 2) {
          over2++;
          if (delta(a, band, i)) inBand++;
        }
        if (d > peak) {
          peak = d;
          mark = i;
        }
      }
      const x = (mark / 4) % w,
        y = Math.floor(mark / (4 * w));
      row.stable = { excluded, changed, over2, inBand, peak, at: [x, y], original: RGB(a, mark), coherent: RGB(b, mark), boundary: RGB(band, mark) };
      console.log(name, row.stable);
      for (const s of stats) {
        assert.equal(s.submerged, name === "reef");
        assert.deepEqual(s.eye, stats[0].eye);
        assert(s.calls[(name === "reef" ? "reef-" : "waves-") + s.mode] > 0);
        assert.match(s.backend, /NVIDIA/);
      }
      await p.evaluate(
        async ({ j, urls, x, y, peak, name }) => {
          const g = canvas.getContext("2d");
          for (const [i, url] of urls.entries()) {
            const img = new Image();
            img.src = url;
            await img.decode();
            const top = 60 + 276 * j,
              at = 480 * i;
            g.imageSmoothingEnabled = true;
            g.imageSmoothingQuality = "high";
            g.drawImage(img, at, top, 480, 270);
            g.imageSmoothingEnabled = false;
            g.drawImage(img, x - 7, y - 7, 15, 15, 980 + i * 224, top + 32, 210, 210);
            g.lineWidth = 1;
            g.strokeStyle = "#ffb782";
            g.strokeRect(980 + i * 224 + 97.5, top + 32 + 97.5, 15, 15);
            g.font = "15px Arial";
            g.fillStyle = "#faf6e8";
            g.fillText(i ? "Candidate" : "Original", 980 + i * 224, top + 265);
          }
          g.fillText(name + "   (" + x + ", " + y + ")     Peak RGB change " + peak, 980, 80 + 276 * j);
        },
        { j, urls: [pics[1], pics[2]].map((p) => "data:image/png;base64," + p.toString("base64")), x, y, peak, name }
      );
    }
    assert.deepEqual(report.errors, []);
    assert(report.results.reef && report.results.offshore);
    fs.writeFileSync(file("site-proof.json"), JSON.stringify(report, null, 2) + "\n");
    const bytes = await p.evaluate(() => canvas.toDataURL("image/webp", 0.96).split(",")[1]);
    fs.writeFileSync(file("site-proof.webp"), Buffer.from(bytes, "base64"));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
