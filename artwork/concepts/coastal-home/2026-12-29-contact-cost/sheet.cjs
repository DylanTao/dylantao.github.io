const fs = require("node:fs"),
  { join } = require("node:path");
const { chromium } = require("playwright");
const input = (n) => fs.readFileSync(join(process.env.OUT, n));
(async () => {
  const report = JSON.parse(input("cost.json"));
  const names = Object.keys(report.views).filter((n) => n !== "bay-return");
  const b = await chromium.launch({ channel: "chromium" });
  try {
    const p = await b.newPage();
    await p.evaluate((count) => {
      const c = (window.canvas = document.createElement("canvas"));
      c.width = 3 * 384;
      c.height = 44 + count * 242;
      const g = c.getContext("2d");
      g.fillStyle = "#10212c";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#eee9db";
      g.font = "bold 17px Arial";
      ["Original", "Opaque draw reused", "Absolute RGB difference × 16"].forEach((v, i) => g.fillText(v, 12 + i * 384, 29));
    }, names.length);
    for (const [i, n] of names.entries()) {
      const urls = [0, 1].map((j) => "data:image/png;base64," + input(n + "-" + j + ".png").toString("base64"));
      await p.evaluate(
        async ({ urls, i, n }) => {
          const g = canvas.getContext("2d");
          g.imageSmoothingQuality = "high";
          const pairs = [];
          const src = document.createElement("canvas");
          src.width = 960;
          src.height = 600;
          const s = src.getContext("2d");
          const y = 44 + i * 242;
          for (const [j, url] of urls.entries()) {
            const image = new Image();
            image.src = url;
            await image.decode();
            g.drawImage(image, j * 384, y, 384, 240);
            s.drawImage(image, 0, 0);
            pairs.push(s.getImageData(0, 0, 960, 600));
          }
          const a = pairs[0].data,
            b = pairs[1].data;
          for (let k = 0; k < a.length; k++) a[k] = k % 4 === 3 ? 255 : Math.abs(a[k] - b[k]) * 16;
          s.putImageData(pairs[0], 0, 0);
          g.drawImage(src, 768, y, 384, 240);
          g.fillStyle = "#10212c";
          g.fillRect(0, y, 84, 25);
          g.fillStyle = "#eee9db";
          g.font = "bold 14px Arial";
          g.fillText(n, 10, y + 17);
        },
        { urls, i, n }
      );
    }
    const bytes = await p.evaluate(() => canvas.toDataURL("image/webp", 0.93).split(",")[1]);
    fs.writeFileSync(join(process.env.OUT, "pairs.webp"), Buffer.from(bytes, "base64"));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
