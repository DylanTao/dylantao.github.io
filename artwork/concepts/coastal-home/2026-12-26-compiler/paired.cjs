// From the checkout root. Save the compiled control before editing,
// then repeat the same room on the same browser backend in each condition.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pinArrivalAvatar } = require(path.resolve("bin/coastal_probe_avatar.cjs"));
const folder = path.resolve(".jekyll-cache/visual-qa/compiler");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const desktop = { width: 1440, height: 900 },
  phone = { width: 390, height: 1000 };
fs.mkdirSync(folder, { recursive: true });
function once(s, pattern, fn) {
  const result = s.replace(pattern, fn);
  assert.notEqual(result, s, pattern.toString());
  return result;
}
async function run(name) {
  const which = name.split("-")[0],
    mobile = name.includes("phone"),
    plain = name.includes("plain"),
    low = name.includes("low");
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({
      viewport: mobile ? phone : desktop,
      timezoneId: "America/Los_Angeles",
      reducedMotion: plain ? "reduce" : "no-preference",
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", {
      urls: ["*://*:35729/livereload.js*", "*://www.google-analytics.com/*", "*://www.googletagmanager.com/*", "*://plausible.io/*"],
    });
    if (low) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.clock.setFixedTime(new Date(name.includes("bath") ? "2026-10-02T20:10:00-07:00" : "2026-10-23T13:00:00-07:00"));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error" && /shader|webgl|uncaught/.test(e.text().toLowerCase())) errors.push(e.text().slice(0, 140));
    });
    await page.addInitScript(() => {
      localStorage.setItem("coastal-home-visited", "1");
      performance.setResourceTimingBufferSize(1500);
      window.busy = [];
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) busy.push([Math.round(e.startTime), Math.round(e.duration)]);
      }).observe({ type: "longtask", buffered: true });
    });
    await page.route("**/home-scene/routine.mjs*", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: pinArrivalAvatar(await res.text(), "lizard") });
    });
    await page.route("**/home-scene/program-warmup.mjs*", async (r) => {
      const res = await r.fetch();
      let body = which === "before" ? fs.readFileSync(path.join(folder, "before.mjs"), "utf8") : await res.text();
      assert.equal(body.includes("collectArrivals"), which !== "before");
      body = once(body, "async function compileSceneInBatches(", "async function unobservedBatches(");
      body += `\n
// Measure submissions at the public boundary of the beauty queue. Do not
// count depth, transmission or screen passes as six-material batches.
async function compileSceneInBatches(...args) {
 const queue=args[4],seen=new Set(), record={slots:args[5],start:performance.now()-globalThis.press,submitted:0,unique:0,largest:0,batches:0,drain:0,linked:false};
 (globalThis.passes??=[]).push(record);
 const add=queue.add,drain=queue.drain;
 queue.add=function(materials){
   const batch=[...materials];
   for(const m of batch)seen.add(m);
   record.batches++;
   record.submitted+=batch.length;
   record.largest=Math.max(record.largest,batch.length);
   return add.call(queue,materials);
 };
 queue.drain=async function(...params){
   const t=performance.now();
   const ok=await drain.call(queue,...params);
   const elapsed=performance.now()-t;
   if(!params[0]){record.tail=elapsed;record.linked=ok;record.programs=queue.seen;}
   else record.drain+=elapsed;
   return ok;
 };
 try {return await unobservedBatches(...args);}
 finally {
 if(!globalThis.firstMaterials)globalThis.firstMaterials=seen;
 else record.firstOnly=[...globalThis.firstMaterials].filter(m=>!seen.has(m)).map(m=>m.name);
 queue.add=add;record.unique=seen.size;record.end=performance.now()-globalThis.press;}
}`;
      await r.fulfill({ response: res, body });
    });
    await page.route("**/home-scene/controller.mjs*", async (r) => {
      const res = await r.fetch();
      let source = await res.text();
      assert.ok(source.includes("room-batches-20261226"));
      // Mark actual boundaries on the browser clock, separately from progress labels.
      source = once(source, /function prepareSteam\([^)]*\)\{/, "$&globalThis.warmBegin=performance.now();");
      source = once(source, /(\w+)\.sync\(\);updateLight\(\);requestFrame\(\)\}\)/, "globalThis.warmEnd=performance.now();$&");
      source = once(source, /await (\w+)\.prepare\(\{camera:(\w+),lightRoom:/, "globalThis.beforeMirror=performance.now();$&");
      await r.fulfill({ response: res, body: source });
    });
    await page.goto(base + "/?sound=0" + (name.includes("draw") ? "&look=pencil" : ""), { waitUntil: "load" });
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) console.log("document changed", name);
    });
    const scene = page.locator("[data-home-desk-scene]"),
      button = page.locator('[data-home-desk-mode="3d"]');
    await button.scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      const el = document.querySelector("[data-home-desk-scene]"),
        btn = document.querySelector('[data-home-desk-mode="3d"]');
      const ob = new MutationObserver(() => {
        if (el.dataset.sceneState === "ready" && !window.opened) {
          window.opened = performance.now();
          ob.disconnect();
          const ev = el.getSceneEvidence();
          window.boot = {
            steam: ev.simulation.steam,
            frames: ev.frames,
            mirror: ev.simulation.interiorReflections?.prepared,
            lighting: ev.simulation.lightField?.ready,
          };
        }
      });
      ob.observe(el, { attributes: true, attributeFilter: ["data-scene-state"] });
      btn.addEventListener("click", () => (window.press = performance.now()), { once: true, capture: true });
    });
    await button.click();
    await scene.scrollIntoViewIfNeeded();
    await page
      .waitForFunction(() => !!window.boot, null, { timeout: 70000 })
      .catch(async (err) => {
        console.log(errors.slice(0, 3), await scene.getAttribute("data-scene-state"));
        throw err;
      });
    const stats = await scene.evaluate((e) => {
      const s = e.getSceneEvidence(),
        load = s.loading,
        mark = (n) => Math.round(n - press);
      const gl = e.querySelector("canvas").getContext("webgl2"),
        gpu = gl.getExtension("WEBGL_debug_renderer_info");
      const tasks = busy.filter(([t]) => t >= press && t < opened).map(([t, d]) => d);
      return {
        wall: mark(opened),
        total: Math.round(load.firstFrameMilliseconds),
        stages: Object.fromEntries(load.stages.map((x) => [x.stage, Math.round(x.milliseconds)])),
        warm: [mark(window.warmBegin), mark(window.warmEnd)],
        mirror: mark(window.beforeMirror),
        longest: Math.max(0, ...tasks),
        tasks: tasks.length,
        cache: load.lightCache?.state,
        rooms: s.roomCount,
        avatar: s.avatarId,
        view: s.roomId ?? e.dataset.room,
        canvas: [s.canvasWidth, s.canvasHeight],
        draws: s.drawCalls,
        passes: window.passes,
        logical: navigator.hardwareConcurrency,
        gl: gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : null,
        boot,
      };
    });
    const result = { name, ...stats, errors };
    fs.writeFileSync(path.join(folder, name + ".json"), JSON.stringify(result, null, 2));
    console.log(
      name,
      stats.wall,
      stats.total,
      stats.stages["first-frame"],
      stats.warm,
      stats.mirror,
      stats.longest,
      stats.boot.steam?.scalar?.ticks,
      stats.cache,
      errors.length
    );
    await scene.locator("canvas.home-desk-corner-canvas").screenshot({ path: path.join(folder, name + ".png") });
    assert.deepEqual(errors, []);
    if (name.includes("bath")) assert.equal(stats.view, "onsen");
    assert.equal(stats.cache, "restored");
    assert.equal(stats.avatar, "lizard");
    assert.ok(stats.boot.steam.ready && stats.boot.mirror && stats.boot.lighting && stats.draws > 0);
    assert.ok(stats.warm[1] <= stats.mirror);
    const [first, last] = stats.passes;
    assert.ok(last.linked);
    assert.equal(last.unique, name.includes("bath") ? 906 : 910);
    assert.equal(last.submitted, last.unique);
    assert.ok(last.largest <= 6);
    if (last.firstOnly.length) console.log("Replaced before the final pass:", last.firstOnly.slice(0, 6));
    assert.ok(stats.boot.steam.scalar.ticks === 180);
    if (which !== "before") {
      assert.ok(first.largest <= 6);
      assert.equal(first.submitted, first.unique);
    }
    console.log(first.slots, first.submitted, first.unique, first.largest, last.unique, last.programs);
  } finally {
    await browser.close();
  }
}
(async () => {
  const names = process.argv.slice(2).filter((name) => name !== "--compare");
  if (!process.argv.includes("--compare")) for (const name of names) await run(name);
  for (const after of names.filter((name) => name.startsWith("after-"))) {
    const before = after.replace(/^after-/, "before-");
    if (!names.includes(before)) continue;
    const [a, b] = [before, after].map((name) => JSON.parse(fs.readFileSync(path.join(folder, name + ".json"), "utf8")));
    assert.equal(b.passes.at(-1).programs, a.passes.at(-1).programs);
    assert.equal(b.passes.at(-1).unique, a.passes.at(-1).unique);
    assert.deepEqual(b.boot.steam.scalar, a.boot.steam.scalar);
    if (after.includes("plain")) {
      const [oldImage, newImage] = [before, after].map((name) => fs.readFileSync(path.join(folder, name + ".png")));
      assert.ok(oldImage.equals(newImage), "Still image changed in " + after);
    }
    console.log(after, "ms saved", a.wall - b.wall);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
