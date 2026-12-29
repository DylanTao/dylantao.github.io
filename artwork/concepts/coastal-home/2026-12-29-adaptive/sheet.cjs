// Generate a contact sheet from untouched renderer captures.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const out = path.resolve(__dirname, "../../../../.jekyll-cache/visual-qa/adaptive", process.argv[2]);
const result = JSON.parse(fs.readFileSync(path.join(out, "results.json"), "utf8"));
async function make() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1100 } });
    const cards = [
      ["near-full", "Original coastline"],
      ["near-dense", "Uniform refinement"],
      ["near-detail", "Near refinement only"],
      ["middle-full", "Original coastline"],
      ["middle-hybrid", "Raw hybrid"],
      ["middle-guarded", "Large facets kept solid"],
      ["far-full", "Original coastline"],
      ["far-conservative", "Adaptive mesh · 2.5 px"],
      ["far-splats", "Raw Gaussian proxy"],
    ];
    const html = cards
      .map(([key, label]) => {
        const cost = result.rows[key];
        const data = fs.readFileSync(path.join(out, key + ".png")).toString("base64");
        const position = key.startsWith("near") ? "left bottom" : key.startsWith("middle") ? "right center" : "center center";
        return `<figure><div><img style="object-position:${position}" src="data:image/png;base64,${data}"></div><figcaption>${label}</figcaption><small>${cost.submitted.toLocaleString("en-US")} triangles · ${cost.p50Ms.toFixed(1)} ms · ${cost.mae.toFixed(2)} error</small></figure>`;
      })
      .join("");
    await page.setContent(
      `<!doctype html><style>*{box-sizing:border-box}body{background:#fcfaf6;color:#1c292c;margin:0;font:17px "Segoe UI",sans-serif}main{padding:38px 44px}header{display:flex;justify-content:space-between;align-items:baseline}h1{margin:0;font-weight:540;font-size:36px;letter-spacing:-.02em}header span{font-size:13px;letter-spacing:.12em;text-transform:uppercase}section{display:grid;grid-template-columns:repeat(3,1fr);gap:26px 20px;margin:28px 0}figure{margin:0}img{display:block;width:100%;height:200px;object-fit:none;border-radius:7px}figcaption{font-size:18px;font-weight:600;margin:9px 0 1px}small{font-size:15px;font-variant-numeric:tabular-nums;color:#405459}footer{border-top:1px solid #c3c2be;padding-top:14px;font-size:16px;color:#405459}</style><main><header><h1>Where does the cliff lose its edge?</h1><span>La Jolla · geometry study · 29 Dec 2026</span></header><section>${html}</section><footer>Near, middle and far views at one pixel per source pixel. Each column uses the same crop within a row.<br>Full-frame counts include splat quads. Median draw and readback time in ms. Mean foreground error on a 0–255 scale.</footer></main>`
    );
    await page.locator("main").screenshot({ path: path.join(out, "comparison.png") });
  } finally {
    await browser.close();
  }
}
make().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
