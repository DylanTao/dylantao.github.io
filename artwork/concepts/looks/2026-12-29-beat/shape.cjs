const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const out = process.env.OUT || ".jekyll-cache/visual-qa/day-1229",
  key = process.argv[2] || "current";
const root = path.resolve("assets/js/companion");
(async () => {
  const b = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const page = await b.newPage({ deviceScaleFactor: 1, viewport: { width: 1152, height: 474 } });
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== "http://drawing.test") return route.abort();
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: "<!DOCTYPE html><style>body{margin:0}</style><canvas id=board width=1152 height=474></canvas>",
        });
      const file = path.resolve(root, url.pathname.slice(1));
      assert(file.startsWith(root + path.sep));
      return route.fulfill({ contentType: "text/javascript", path: file });
    });
    await page.goto("http://drawing.test/");
    const results = await page.evaluate(async () => {
      const { createDuhPortrait, idleDuhForm } = await import("/duh-portrait.mjs");
      const { duhLook } = await import("/duh-looks.mjs");
      const c = document.querySelector("canvas"),
        pen = c.getContext("2d");
      const looks = {
        realistic: "Photoreal",
        cosmic: "Cosmic cel",
        "field-guide": "Field notes",
        pencil: "Graphite noir",
        paint: "Brushwork",
        thermal: "Thermal print",
        silkscreen: "Silkscreen",
      };
      const records = [];
      for (const night of [false, true]) {
        const y = night ? 251 : 0,
          theme = night ? "evening" : "noon";
        pen.fillStyle = night ? "#141e23" : "#fcfaf5";
        pen.fillRect(0, y, 1152, 251);
        for (const [i, id] of Object.keys(looks).entries()) {
          const x = 102 + i * 158;
          const form = idleDuhForm ? idleDuhForm(id, 0) : "apple";
          const face = document.createElement("canvas"),
            portrait = createDuhPortrait(face, { scale: 2 });
          const look = duhLook(id, theme);
          portrait.change(form, true);
          portrait.draw({ look, theme, still: true });
          const pixels = face.getContext("2d").getImageData(0, 0, face.width, face.height).data;
          let count = 0,
            span = [256, 256, 0, 0],
            chroma = 0;
          for (let j = 0; j < pixels.length; j += 4) {
            if (pixels[j + 3] < 140) continue;
            count++;
            const a = (j / 4) % face.width,
              b = Math.floor(j / 4 / face.width);
            span = [Math.min(span[0], a), Math.min(span[1], b), Math.max(span[2], a), Math.max(span[3], b)];
            chroma = Math.max(chroma, Math.max(pixels[j], pixels[j + 1], pixels[j + 2]) - Math.min(pixels[j], pixels[j + 1], pixels[j + 2]));
          }
          if (count < 5000 || span[0] < 38 || span[1] < 38 || span[2] > 218 || span[3] > 218 || (id === "pencil" && chroma > 2))
            throw Error([id, count, span, chroma].join());
          records.push([id, theme, form, count, ...span]);
          pen.drawImage(face, x - 128, y - 15);
          pen.textAlign = "center";
          pen.font = "bold 16px Arial";
          pen.fillStyle = night ? "#eff2ee" : "#25373f";
          pen.fillText(looks[id], x, y + 203);
        }
      }
      return records;
    });
    console.log(JSON.stringify(results));
    await page.screenshot({ path: path.join(out, key + ".png") });
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
