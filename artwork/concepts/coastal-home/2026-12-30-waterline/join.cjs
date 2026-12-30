// Independent depth check for the 11 cliff draws plus displaced ocean.
// Use the flight camera and lighting without adding any reference depth or color.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const sha = (b) => require("node:crypto").createHash("sha256").update(b).digest("hex");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const flight = path.resolve("artwork/concepts/coastal-home/2026-12-30-flight");
const { prepare, validate } = require(flight + "/prepare.cjs"),
  { views } = require(flight + "/camera.cjs");
const { createOcean, oceanWGSL } = require("./ocean.cjs");
const [stem, dir, size, out] = process.argv.slice(2),
  n = Number(size);
assert([2, 3].includes(n) && path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
const get = (k) => fs.readFileSync(path.join(dir, k));
const save = (k, data) => fs.writeFileSync(path.join(out, k), data, { flag: "wx" });

async function draw(poses) {
  const [cfg, dat, adapter] = await Promise.all([
    fetch("/inputs").then((r) => r.json()),
    fetch("/data").then((r) => r.arrayBuffer()),
    navigator.gpu.requestAdapter({ powerPreference: "high-performance" }),
  ]);
  const { main, sunConfig, ocean, ranges, near, far } = cfg,
    { w, h } = main;
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware required");
  const device = await adapter.requestDevice(),
    q = device.queue;
  device.addEventListener("uncapturederror", (e) => console.error(e.error.message));
  device.lost.then((e) => {
    if (e.reason !== "destroyed") console.error(e.message);
  });
  const load = async (k) => new Uint8Array(dat, ...ranges[k]);
  const building = createSun(device, sunConfig, load);
  const [sun, rock] = await Promise.all([building, createRock(device, main, load, building)]);
  const sea = await createOcean(device, ocean, load, rock.lit, rock.depth);
  const sand = cfg.sand ? await createSand(device, load, rock) : null;
  const camera = new THREE.PerspectiveCamera(38, w / h, near, far);
  const first = device.createCommandEncoder();
  sun.encode(first, 0);
  q.submit([first.finish()]);
  const depth = device.createBuffer({ size: w * h * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const lit = device.createBuffer({ size: w * h * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  async function run(key, pose, flags) {
    moveCamera(THREE, camera, pose);
    const enc = device.createCommandEncoder();
    if (cfg.oceanLast) {
      rock.encode(enc, camera);
      sea.encode(enc, camera, flags);
    } else rock.encode(enc, camera, () => sea.encode(enc, camera, flags));
    sand?.encode(enc, camera);
    enc.copyTextureToBuffer({ texture: rock.lit }, { buffer: lit, bytesPerRow: w * 16 }, [w, h]);
    enc.copyTextureToBuffer({ texture: rock.depth, aspect: "depth-only" }, { buffer: depth, bytesPerRow: w * 4 }, [w, h]);
    q.submit([enc.finish()]);
    await Promise.all([lit.mapAsync(GPUMapMode.READ), depth.mapAsync(GPUMapMode.READ)]);
    const raw = new Float32Array(lit.getMappedRange()),
      ids = new Uint8Array(w * h);
    for (let j = 0; j < ids.length; j++) {
      const x = raw[4 * j + 3];
      if (!Number.isInteger(x) || x < 0 || x > (sand ? 14 : 12)) throw Error("Unexpected surface id");
      ids[j] = x;
    }
    const put = async (name, b) => {
      const r = await fetch("/read/" + key + "-" + name, { method: "POST", body: b });
      if (!r.ok) throw Error("Readback failed");
    };
    await put("id", ids);
    await put("depth", new Uint8Array(depth.getMappedRange()));
    lit.unmap();
    depth.unmap();
  }
  for (const [i, pose] of poses.entries()) await run(i + 1, pose);
  await run("bare", poses[3], { surf: false });
  await run("later", poses[3], { time: ocean.pacificTime + 0.25 });
  const info = { gpu: adapter.info.architecture, bytes: sea.bytes, sand: sand?.bytes };
  depth.destroy();
  lit.destroy();
  sand?.destroy();
  sea.destroy();
  rock.destroy();
  sun.destroy();
  device.destroy();
  return info;
}

async function main() {
  fs.mkdirSync(out);
  const args = [stem, stem + "-stone-set", stem + "-flight/native" + n, n];
  const data = await prepare(...args);
  await validate(...args, data);
  data.config.oceanLast = process.argv.includes("--ocean-last");
  if (!data.config.oceanLast) data.source = require("./interleave.cjs").interleave(data.source);
  const ocean = JSON.parse(get("ocean.json"));
  const { w, h } = data.config.main;
  const resources = [data.data],
    hashes = {};
  let offset = data.data.length;
  for (const name of ["vertices", "indices", "line", "atlas"]) {
    const k = "ocean-" + name,
      b = get(k);
    data.config.ranges[k] = [offset, b.length];
    offset += b.length;
    hashes[k] = sha(b);
    resources.push(b);
  }
  data.config.sand = process.argv.includes("--sand");
  if (data.config.sand) {
    const { appendSand, createSand } = require("./sand.cjs");
    appendSand(
      get,
      (k, b) => {
        data.config.ranges[k] = [offset, b.length];
        offset += b.length;
        hashes[k] = sha(b);
        resources.push(b);
      },
      views
    );
    data.source += "\n" + createSand.toString() + "\n";
  }
  let code = process.argv.includes("--separate") ? oceanWGSL : require("./phase.cjs").phase(oceanWGSL);
  if (!process.argv.includes("--separate") && !process.argv.includes("--phase-only")) code = require("./sum.cjs").sum(code);
  const script = 'import * as THREE from "/three.js";\n' + data.source + "\n" + createOcean.toString() + "\nwindow.go=" + draw.toString() + ";";
  const files = new Map([
    ["/", ["text/html", '<link rel="icon" href="data:,"><script type="module" src="/draw.js"></script>']],
    ["/three.js", ["text/javascript", fs.readFileSync("assets/js/three.module.min.js")]],
    ["/draw.js", ["text/javascript", script]],
    ["/inputs", ["application/json", JSON.stringify({ ...data.config, ocean: { ...ocean, code: code } })]],
    ["/data", ["application/octet-stream", Buffer.concat(resources)]],
  ]);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    assert.equal(browser.version(), data.browser);
    const errors = [],
      page = await browser.newPage();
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
    // Playwright intercepts the origin. No listening socket or write-through path.
    const origin = "http://127.0.0.1:34189";
    await page.route("**/*", (r) => {
      const req = r.request(),
        url = new URL(req.url());
      if (url.origin !== origin) return r.abort();
      if (files.has(url.pathname)) {
        const [contentType, body] = files.get(url.pathname);
        return r.fulfill({ body, contentType });
      }
      const m = /^\/read\/([1-6]|bare|later)-(depth|id)$/.exec(url.pathname);
      if (!m || req.method() !== "POST") return r.abort();
      const b = req.postDataBuffer();
      assert.equal(b.length, w * h * (m[2] === "depth" ? 4 : 1));
      const k = m[1] + "-gpu-" + m[2];
      save(k, b);
      hashes[k] = sha(b);
      return r.fulfill({ body: "ok" });
    });
    await page.goto(origin + "/");
    const info = await page.evaluate((poses) => window.go(poses), views);
    assert.deepEqual(errors, []);
    for (const k of ["depth", "id"]) assert.equal(hashes["1-gpu-" + k], hashes["6-gpu-" + k]);
    save(
      "run.json",
      JSON.stringify(
        { w, h, info, hashes, oceanLast: data.config.oceanLast, inputs: sha(get("ocean.json")), shader: sha(code), browser: browser.version() },
        null,
        2
      ) + "\n"
    );
    console.log(w, h, info);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
