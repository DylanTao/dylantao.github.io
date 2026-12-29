// Run under Node from any folder in the checkout. All requests terminate inside Playwright.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const root = path.resolve(__dirname, "../../../..");
const label = process.argv[2] || Date.now().toString();
if (!/^[a-zA-Z0-9_-]+$/.test(label)) throw Error("Use an unused run name");
const out = path.join(root, ".jekyll-cache/visual-qa/adaptive", label);
if (fs.existsSync(out)) throw Error("Choose a fresh directory");
fs.mkdirSync(out, { recursive: true });
console.log(out);
async function run() {
  const b = await chromium.launch({ args: process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : [] });
  try {
    const p = await b.newPage({ viewport: { width: 768, height: 432 }, deviceScaleFactor: 1 });
    const errors = [];
    p.on("console", (m) => {
      console.log(m.text());
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", async (r) => {
      const u = new URL(r.request().url());
      if (u.hostname !== "127.0.0.1") return r.abort();
      if (u.pathname === "/") return r.fulfill({ contentType: "text/html", body: "<!doctype html><style>body{margin:0}</style>" });
      const file = u.pathname === "/trial.mjs" ? path.join(__dirname, "trial.mjs") : path.join(root, u.pathname);
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return r.abort();
      await r.fulfill({ path: file, contentType: /\.m?js$/.test(file) ? "text/javascript" : undefined });
    });
    await p.goto("http://127.0.0.1/");
    const result = await p.evaluate(async () => {
      const trial = await import("/trial.mjs");
      return trial.run();
    });
    if (errors.length) throw Error(errors.join("\n"));
    for (const [key, val] of Object.entries(result.images)) fs.writeFileSync(path.join(out, key + ".png"), Buffer.from(val.split(",")[1], "base64"));
    delete result.images;
    result.browser = b.version();
    result.sourceSHA256 = createHash("sha256")
      .update(fs.readFileSync(path.join(root, "assets/models/home/coast.glb")))
      .digest("hex");
    fs.writeFileSync(path.join(out, "results.json"), JSON.stringify(result, null, 2) + "\n");
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
