// Seven looks, same camera, at page scale. Run with "before" against the Docker baseline.
const { chromium } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const out = path.resolve(".jekyll-cache/visual-qa/duh/drawings");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    const errors = collectRuntimeErrors(p);
    await preparePage(p, "light");
    const tag = process.argv[2] || "after";
    if (tag !== "before")
      await p.route("**/assets/js/companion/*.mjs*", (r) =>
        r.fulfill({ path: path.resolve("." + new URL(r.request().url()).pathname), contentType: "application/javascript" })
      );
    await p.goto("http://127.0.0.1:8080/", { waitUntil: "load" });
    const image = await p.evaluate(async () => {
      const { createDuhPortrait } = await import("/assets/js/companion/duh-portrait.mjs");
      const { duhLook } = await import("/assets/js/companion/duh-looks.mjs");
      const ids = ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal", "silkscreen"];
      const labels = ["Photoreal", "Cosmic cel", "Field notes", "Graphite noir", "Brushwork", "Thermal print", "Silkscreen"];
      const day = ["#faf9f6", "#fff6d8", "#f0dfd4", "#f3f3f3", "#eee4d3", "#e9e4f1", "#f3eee3"];
      const dark = ["#242433", "#1f1744", "#292736", "#202020", "#192438", "#221838", "#181727"];
      const sheet = document.createElement("canvas");
      sheet.width = 128 * 7;
      sheet.height = 345;
      const ctx = sheet.getContext("2d");
      for (const [i, id] of ids.entries()) {
        const x = i * 128;
        ctx.fillStyle = day[i];
        ctx.fillRect(x, 0, 128, 345);
        ctx.fillStyle = dark[i];
        ctx.fillRect(x, 127, 128, 110);
        ctx.fillStyle = dark[i];
        ctx.font = "600 13px Arial";
        ctx.textAlign = "center";
        ctx.fillText(labels[i], x + 64, 24);
        for (const [j, theme] of ["noon", "evening", "noon"].entries()) {
          const look = duhLook(id, theme);
          const canvas = document.createElement("canvas");
          const portrait = createDuhPortrait(canvas);
          if (j === 1) portrait.change("apple", true);
          portrait.draw({ look, theme, still: true });
          if (j === 2)
            for (let t = 0; t < 6; t++)
              portrait.draw({ theme, look, dt: 1 / 60, velocity: [450, 0], turn: 0.82, mood: "happy", grounded: false, rolling: true });
          ctx.drawImage(canvas, x, j === 0 ? 12 : j === 1 ? 118 : 228);
        }
      }
      return sheet.toDataURL("image/webp", 0.97);
    });
    fs.writeFileSync(path.join(out, tag + ".webp"), Buffer.from(image.split(",")[1], "base64"));
    if (errors.length) throw Error(errors.join("\n"));
  } finally {
    await browser.close();
  }
})();
