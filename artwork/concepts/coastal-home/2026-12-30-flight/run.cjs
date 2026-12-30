const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const { prepare, validate } = require("./prepare.cjs");
const { start, views } = require("./camera.cjs");
const browserHost = require("./browser.cjs");
const [stem, root, number, out] = process.argv.slice(2),
  n = Number(number);
assert([2, 3].includes(n) && path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
fs.mkdirSync(out);
const save = (k, b) => fs.writeFileSync(path.join(out, k), b, { flag: "wx" });
const sha = (b) => createHash("sha256").update(b).digest("hex");
async function run() {
  const dir = path.join(root, "native" + n);
  const args = [stem, stem + "-stone-set", dir, n];
  const data = await prepare(...args);
  const proof = await validate(...args, data);
  const files = new Map([
    [
      "",
      [
        "text/html",
        Buffer.from(
          '<!doctype html><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><style>body{margin:0;overflow:hidden}canvas{display:block;width:100vw;touch-action:none;outline-offset:-4px}</style><canvas tabindex="0" aria-label="Coastal orbit"></canvas><script type="module" src="fly.js"></script>'
        ),
      ],
    ],
    [
      "fly.js",
      ["text/javascript", Buffer.from('import * as THREE from "./three.js";\n' + data.source + "\nwindow.go=" + browserHost.toString() + ";")],
    ],
    ["three.js", ["text/javascript", fs.readFileSync("assets/js/three.module.min.js")]],
    ["config", ["application/json", Buffer.from(JSON.stringify(data.config))]],
    ["mesh", ["application/octet-stream", data.data]],
  ]);
  const prefix = "/" + randomUUID() + "/";
  const { w, h } = data.config.main;
  let host;
  const server = http.createServer(async (req, res) => {
    try {
      assert(req.url.startsWith(prefix) && req.headers.host === host);
      const name = req.url.slice(prefix.length);
      res.setHeader("Cache-Control", "no-store");
      if (req.method === "GET" && files.has(name)) {
        const [kind, buf] = files.get(name);
        res.setHeader("Content-Type", kind);
        res.end(buf);
        return;
      }
      const m = /^check\/([1-6])\/(lit|depth|rgba|albedo|normals)$/.exec(name);
      assert(req.method === "POST" && m && req.headers.origin === "http://" + host);
      const size = w * h * (m[2] === "lit" ? 16 : ["albedo", "normals"].includes(m[2]) ? 8 : 4);
      assert.equal(Number(req.headers["content-length"]), size);
      const buf = Buffer.allocUnsafe(size);
      let index = 0;
      for await (const p of req) {
        assert(index + p.length <= size);
        p.copy(buf, index);
        index += p.length;
      }
      assert.equal(index, size);
      save(m[1] + "-gpu-" + m[2], buf);
      res.end(sha(buf));
    } catch (e) {
      console.error(e.message);
      res.writeHead(400);
      res.end("failed");
    }
  });
  await new Promise((ok, no) => server.once("error", no).listen(0, "127.0.0.1", ok));
  host = "127.0.0.1:" + server.address().port;
  let b;
  try {
    b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
    assert.equal(b.version(), data.browser);
    const errors = [],
      page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.log(m.text());
      }
    });
    await page.goto("http://" + host + prefix);
    const info = await page.evaluate((start) => window.go(start), start);
    const shots = {};
    async function shot(name) {
      const view = await page.evaluate(() => lab.settle());
      const png = await page.screenshot({ path: path.join(out, name + ".png") });
      shots[name] = { ...view, sha: sha(png) };
    }
    await shot("home");
    await page.mouse.move(w * 0.54, h * 0.53);
    await page.mouse.down();
    await page.mouse.move(w * 0.33, h * 0.67, { steps: 12 });
    await page.mouse.up();
    await shot("drag");
    await page.mouse.wheel(0, -300);
    await page.waitForFunction(() => lab.settle().then((s) => s.pose[3] < 37), null, { timeout: 2000 });
    await shot("zoom");
    await page.keyboard.press("ArrowDown");
    await shot("key");
    await page.keyboard.press("Home");
    await shot("focused");
    await page.locator("canvas").blur();
    await shot("reset");
    const motion = await page.evaluate(() => lab.fly());
    const hashes = [];
    for (const [i, params] of views.entries()) {
      hashes.push(await page.evaluate(([id, cmd]) => lab.capture(id, cmd), [i + 1, params]));
      await shot("pose" + (i + 1));
    }
    await page.evaluate(() => lab.close());
    const report = { info, proof, shots, hashes, motion, errors, inputDigest: sha(data.data), browser: b.version() };
    save("run.json", JSON.stringify(report, null, 2) + "\n");
    console.log(info, hashes.length);
    assert.deepEqual(errors, []);
    assert.deepEqual(hashes[0], hashes.at(-1));
    assert.equal(new Set(["home", "drag", "zoom", "key"].map((k) => shots[k].sha)).size, 4);
    assert.equal(shots.reset.sha, shots.home.sha);
  } finally {
    await b?.close();
    server.close();
    server.closeAllConnections();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
