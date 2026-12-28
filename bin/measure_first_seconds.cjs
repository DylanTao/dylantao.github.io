// node bin/measure_first_seconds.cjs [--dir=_site | --base=https://host] [--routes=home,post,blog,publications,cv,project]
//   [--runs=3] [--cpu=6] [--down=10] [--up=5] [--latency=40] [--gpu=hardware|software|none] [--mode=noon]
//   [--seconds=3] [--tail=8] [--open3d] [--no-pictures] [--swap=/path=file;/path2=file2] [--tag=name] [--out=<dir>]
//
// The first seconds of a page as pictures and numbers (docs/todo.md, step Y3). For each page it starts a
// fresh Chromium with an empty cache, slows the processor (--cpu, a factor) and the connection (--down and
// --up in megabits a second, --latency in milliseconds a request; 0 leaves it alone), loads the page as a
// visitor (navigator.webdriver hidden, as bin/lab_page.cjs --visitor), and records the screen as it changes.
//
// From the recording it lays out one frame every 100 ms for --seconds, then one a second to --tail, and marks:
//   unseen   no frame had been recorded by this sample
//   blank    the recorded frame is one flat colour
//   jump     a layout shift happened in the 100 ms before the frame (its value is shown)
//   font     a font file arrived after the first text was painted, in the 100 ms before the frame
// The numbers come from the browser's own timeline: first contentful paint, largest contentful paint, the
// sum of layout shifts, long tasks over 50 ms (their excess is "blocked"), the files that block first paint,
// the bytes that had arrived by first paint and the largest files of the whole recording. "Settled" is the
// first frame from which no more than a fiftieth of the picture differs from the last frame; a blank frame
// never counts. (A late font redraws 5 to 10 percent of a text page, so a looser limit would miss it.) A page
// that keeps moving may never settle; that is a fact about the page, not an error.
//
// --gpu=software sends every drawing call through SwiftShader, the pages' own compositing included. It is the
// harshest case, not an ordinary visitor's: read it beside a run with the machine's GPU. --gpu=none passes no
// flag: the page is composited on the processor and has no WebGL, as on a machine whose GPU the browser refuses.
//
// --open3d measures the 3D home's opening instead: it loads the home page, waits for it to rest, clicks the
// 3D button and records from the click until the scene reports ready (or 120 s).
//
// With --dir (the default) the built folder is served by bin/pages_like_server.cjs, so no visit reaches the
// live site, and --swap can answer a path with another file to time a variant. Build as the deploy does first.
// Analytics hosts are blocked in the browser in every mode.
//
// Compare only runs made on one machine in one sitting, and read the median of --runs with its range. The
// slowed processor is a factor of this machine's speed: name the machine when you record a number.
// Writes <out>/summary.md, summary.csv, summary.json, one sheet per page (<route>.webp) and overview.webp.
// The default <out> is .jekyll-cache/first-seconds/<tag>, which Jekyll does not watch.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const { startServer } = require("./pages_like_server.cjs");
const lib = require("./site_probe_lib.cjs");

const opt = lib.parseArgs(process.argv.slice(2));
const number = (name, fallback) => (opt[name] === undefined || opt[name] === true ? fallback : Number(opt[name]));
const runs = number("runs", 3);
const cpu = number("cpu", 6);
const down = number("down", 10);
const up = number("up", 5);
const latency = number("latency", 40);
const gpu = ["software", "none"].includes(opt.gpu) ? opt.gpu : "hardware";
const GPU_WORDS = {
  hardware: "the machine's GPU",
  software: "all drawing in software (SwiftShader)",
  none: "no GPU (pages composited on the processor, no WebGL)",
};
const mode = typeof opt.mode === "string" ? opt.mode : "noon";
const seconds = number("seconds", 3);
const tail = Math.max(number("tail", 8), seconds);
const open3d = Boolean(opt.open3d);
const pictures = !opt["no-pictures"];
const routeIds = open3d
  ? ["home"]
  : String(typeof opt.routes === "string" ? opt.routes : Object.keys(lib.ROUTES).join(","))
      .split(",")
      .filter(Boolean);
const tag = typeof opt.tag === "string" ? opt.tag : `${open3d ? "open3d-" : ""}cpu${cpu}-${down || "full"}mbps-${gpu}`;
const outDir = path.resolve(typeof opt.out === "string" ? opt.out : path.join(".jekyll-cache", "first-seconds", tag));
const swaps = Object.fromEntries(
  String(typeof opt.swap === "string" ? opt.swap : "")
    .split(";")
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf("=");
      return [pair.slice(0, at), path.resolve(pair.slice(at + 1))];
    })
);
const VIEWPORT = { width: 1440, height: 1000 };
const READY_CAP_MS = 120000;
const SETTLED_LIMIT = 0.02;

// Runs in the page before any of its scripts.
function installObservers(themeMode) {
  Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  if (window.top !== window) return;
  try {
    sessionStorage.setItem("theme", themeMode);
    sessionStorage.setItem("theme-manual", "true");
  } catch {}
  try {
    performance.setResourceTimingBufferSize(4000);
  } catch {}
  const d = (window.__firstSeconds = { paints: {}, lcp: [], shifts: [], longTasks: [] });
  const describe = (node) => {
    if (!node || node.nodeType !== 1) return null;
    const cls = typeof node.className === "string" ? node.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join(".") : "";
    return `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${cls ? `.${cls}` : ""}`;
  };
  const observe = (type, each) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(each)).observe({ type, buffered: true });
    } catch {}
  };
  observe("paint", (e) => {
    d.paints[e.name] = e.startTime;
  });
  observe("largest-contentful-paint", (e) => d.lcp.push({ t: e.startTime, size: e.size, node: describe(e.element), url: e.url || null }));
  observe("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    d.shifts.push({
      t: e.startTime,
      value: e.value,
      nodes: (e.sources || [])
        .slice(0, 3)
        .map((s) => describe(s.node))
        .filter(Boolean),
    });
  });
  observe("longtask", (e) => d.longTasks.push({ t: e.startTime, d: e.duration }));
}

function readTimeline() {
  const nav = performance.getEntriesByType("navigation")[0];
  return {
    timeOrigin: performance.timeOrigin,
    now: performance.now(),
    d: window.__firstSeconds,
    nav: nav
      ? {
          responseStart: nav.responseStart,
          domContentLoaded: nav.domContentLoadedEventEnd,
          load: nav.loadEventEnd,
          protocol: nav.nextHopProtocol,
          encoded: nav.encodedBodySize,
          decoded: nav.decodedBodySize,
        }
      : null,
    resources: performance.getEntriesByType("resource").map((r) => ({
      url: r.name,
      type: r.initiatorType,
      start: r.startTime,
      end: r.responseEnd,
      encoded: r.encodedBodySize,
      decoded: r.decodedBodySize,
      blocking: r.renderBlockingStatus || null,
    })),
  };
}

async function openPage(base) {
  const browser = await chromium.launch({ args: lib.launchArgs(gpu) });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
  });
  await context.addInitScript(installObservers, mode);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Page.enable");
  await cdp.send("Network.setBlockedURLs", { urls: lib.BLOCKED_URLS });
  if (down || latency)
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency,
      downloadThroughput: down ? (down * 1e6) / 8 : -1,
      uploadThroughput: up ? (up * 1e6) / 8 : -1,
    });
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const frames = [];
  cdp.on("Page.screencastFrame", (frame) => {
    frames.push({ at: frame.metadata.timestamp * 1000, data: frame.data });
    cdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  });
  // Every frame is asked for: a page that paints once and then rests would otherwise never send its last picture.
  const startPictures = () =>
    pictures ? cdp.send("Page.startScreencast", { format: "png", maxWidth: 720, maxHeight: 500, everyNthFrame: 1 }) : null;
  const stopPictures = () => (pictures ? cdp.send("Page.stopScreencast").catch(() => {}) : null);
  return { browser, page, frames, startPictures, stopPictures, base };
}

/** Lays the recorded frames on the ticks and judges each one. zero is the epoch time of tick 0. */
function layFrames(frames, zero, ticks) {
  if (!frames.length) return ticks.map((tick) => ({ tick, frame: -1, blank: null, toLast: null }));
  const rel = frames.map((f) => ({ t: f.at - zero }));
  const chosen = lib.framesAtTicks(rel, ticks);
  const cache = new Map();
  const picture = (i) => {
    if (!cache.has(i)) cache.set(i, PNG.sync.read(Buffer.from(frames[i].data, "base64")));
    return cache.get(i);
  };
  const lastIndex = chosen[chosen.length - 1];
  const last = lastIndex >= 0 ? picture(lastIndex) : null;
  const isBlank = (p) => lib.flatShare(p) >= 0.995;
  const lastBlank = last ? isBlank(last) : true;
  return ticks.map((tick, k) => {
    const i = chosen[k];
    if (i < 0) return { tick, frame: -1, blank: null, toLast: null };
    const p = picture(i);
    const blank = isBlank(p);
    return { tick, frame: i, blank, toLast: !last ? null : blank && !lastBlank ? 1 : lib.changedShare(p, last) };
  });
}

function pageTicks() {
  const ticks = [];
  for (let t = 0; t <= seconds * 1000; t += 100) ticks.push(t);
  for (let t = (seconds + 1) * 1000; t <= tail * 1000; t += 1000) ticks.push(t);
  return ticks;
}

async function loadOnce(base, route) {
  const session = await openPage(base);
  const { page, frames } = session;
  try {
    await session.startPictures();
    const wallStart = Date.now();
    await page.goto(base + route.path, { waitUntil: "commit", timeout: 120000 });
    while (Date.now() - wallStart < tail * 1000 + 400) await page.waitForTimeout(200);
    await session.stopPictures();
    const data = await page.evaluate(readTimeline);
    const cells = layFrames(frames, data.timeOrigin, pageTicks());
    const windowMs = tail * 1000;
    const fcp = data.d.paints["first-contentful-paint"] ?? null;
    const lcp = data.d.lcp.filter((e) => e.t <= windowMs).at(-1) || null;
    const shifts = data.d.shifts.filter((s) => s.t <= windowMs);
    const longTasks = data.d.longTasks.filter((t) => t.t <= windowMs);
    const fontFiles = data.resources.filter((r) => /\.(woff2?|ttf|otf)(\?|$)/i.test(r.url) && r.end <= windowMs);
    const lateFonts = fcp === null ? [] : fontFiles.filter((r) => r.end > fcp).map((r) => ({ t: r.end, file: r.url.split("/").pop().split("?")[0] }));
    const blocking = data.resources.filter((r) => r.blocking === "blocking");
    const byFcp = fcp === null ? [] : data.resources.filter((r) => r.end <= fcp);
    const settled = lib.settledIndex(
      cells.map((c) => c.toLast ?? 1),
      SETTLED_LIMIT
    );
    return {
      numbers: {
        responseStart: data.nav?.responseStart ?? null,
        firstPaint: data.d.paints["first-paint"] ?? null,
        fcp,
        lcp: lcp ? lcp.t : null,
        shift: shifts.reduce((a, s) => a + s.value, 0),
        shifts: shifts.length,
        blocked: longTasks.reduce((a, t) => a + Math.max(0, t.d - 50), 0),
        longestTask: longTasks.reduce((a, t) => Math.max(a, t.d), 0),
        ...lib.openingSamples(cells, seconds * 1000),
        settled: settled >= 0 ? cells[settled].tick : null,
        lateFonts: lateFonts.length,
        blockingFiles: blocking.length,
        blockingKb: blocking.reduce((a, r) => a + r.encoded, 0) / 1024,
        kbByFcp: (byFcp.reduce((a, r) => a + r.encoded, 0) + (data.nav?.encoded || 0)) / 1024,
        requests: data.resources.filter((r) => r.start <= windowMs).length,
        kbInWindow: (data.resources.filter((r) => r.end <= windowMs).reduce((a, r) => a + r.encoded, 0) + (data.nav?.encoded || 0)) / 1024,
        domContentLoaded: data.nav?.domContentLoaded || null,
        load: data.nav?.load || null,
      },
      protocol: data.nav?.protocol || null,
      lcpNode: lcp ? lcp.node : null,
      shiftList: shifts.map((s) => ({ t: Math.round(s.t), value: Number(s.value.toFixed(4)), nodes: s.nodes })),
      lateFontList: lateFonts.map((f) => ({ t: Math.round(f.t), file: f.file })),
      blockingList: blocking.map((r) => ({
        file: r.url.replace(base, "").split("?")[0],
        kb: Number((r.encoded / 1024).toFixed(1)),
        end: Math.round(r.end),
      })),
      largestList: data.resources
        .filter((r) => r.end <= windowMs)
        .sort((a, b) => b.encoded - a.encoded)
        .slice(0, 6)
        .map((r) => ({ file: r.url.replace(base, "").split("?")[0], kb: Number((r.encoded / 1024).toFixed(1)), end: Math.round(r.end) })),
      cells,
      frames: cells.map((c) => (c.frame >= 0 ? frames[c.frame].data : null)),
    };
  } finally {
    await session.browser.close();
  }
}

async function open3dOnce(base) {
  const session = await openPage(base);
  const { page, frames } = session;
  try {
    await page.goto(base + "/", { waitUntil: "load", timeout: 180000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2000);
    const button = page.locator('[data-home-desk-mode="3d"]');
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await session.startPictures();
    await page.waitForTimeout(300);
    const clickAt = await page.evaluate(() => performance.now());
    await button.click();
    const ready = await page
      .waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, {
        timeout: READY_CAP_MS,
        polling: 100,
      })
      .then(
        () => true,
        () => false
      );
    const readyAt = await page.evaluate(() => performance.now());
    await page.waitForTimeout(1200);
    await session.stopPictures();
    const data = await page.evaluate(readTimeline);
    const state = await page.evaluate(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState || null);
    const span = readyAt - clickAt;
    const ticks = [];
    for (let t = 0; t <= seconds * 1000; t += 100) ticks.push(t);
    const step = span > 40000 ? 5000 : span > 16000 ? 2000 : 1000;
    for (let t = seconds * 1000 + step; t < span + step; t += step) ticks.push(t);
    const cells = layFrames(frames, data.timeOrigin + clickAt, ticks);
    const first = frames.length ? PNG.sync.read(Buffer.from(frames[Math.max(0, cells[0].frame)].data, "base64")) : null;
    const firstChange = first
      ? cells.find((c) => c.frame >= 0 && lib.changedShare(PNG.sync.read(Buffer.from(frames[c.frame].data, "base64")), first) > 0.01)
      : null;
    const longTasks = data.d.longTasks.filter((t) => t.t >= clickAt && t.t <= readyAt);
    const fetched = data.resources.filter((r) => r.start >= clickAt && r.end <= readyAt + 1200);
    return {
      numbers: {
        ready: ready ? span : null,
        firstChange: firstChange ? firstChange.tick : null,
        blocked: longTasks.reduce((a, t) => a + Math.max(0, t.d - 50), 0),
        longestTask: longTasks.reduce((a, t) => Math.max(a, t.d), 0),
        longTasks: longTasks.length,
        requests: fetched.length,
        kbFetched: fetched.reduce((a, r) => a + r.encoded, 0) / 1024,
      },
      protocol: data.nav?.protocol || null,
      state,
      cells,
      frames: cells.map((c) => (c.frame >= 0 ? frames[c.frame].data : null)),
      largest: fetched
        .sort((a, b) => b.encoded - a.encoded)
        .slice(0, 12)
        .map((r) => ({ file: r.url.replace(base, "").split("?")[0], kb: Number((r.encoded / 1024).toFixed(1)) })),
    };
  } finally {
    await session.browser.close();
  }
}

const ms = (v) => (v === null || v === undefined ? "n/a" : `${(v / 1000).toFixed(2)} s`);
const range = (values, format) => {
  const v = values.filter((x) => x !== null && x !== undefined);
  if (!v.length) return "n/a";
  const mid = lib.median(v);
  return v.length > 1 ? `${format(mid)} (${format(Math.min(...v))} to ${format(Math.max(...v))})` : format(mid);
};

function sheetHtml({ title, subtitle, run, shiftList = [], lateFontList = [], labelZero = "0.0" }) {
  const cell = (c, data, width) => {
    const marks = [];
    if (c.frame < 0) marks.push('<b class="blank">unseen</b>');
    else if (c.blank) marks.push('<b class="blank">blank</b>');
    const jump = shiftList.filter((s) => s.t > c.tick - 100 && s.t <= c.tick).reduce((a, s) => a + s.value, 0);
    if (jump >= 0.001) marks.push(`<b class="jump">jump ${jump.toFixed(3)}</b>`);
    if (lateFontList.some((f) => f.t > c.tick - 100 && f.t <= c.tick)) marks.push('<b class="font">font</b>');
    const label = c.tick === 0 ? labelZero : (c.tick / 1000).toFixed(1);
    const img = data
      ? `<img src="data:image/png;base64,${data}" width="${width}">`
      : `<div class="none" style="width:${width}px;height:${Math.round((width * VIEWPORT.height) / VIEWPORT.width)}px"></div>`;
    return `<figure>${img}<figcaption><span>${label} s</span>${marks.join("")}</figcaption></figure>`;
  };
  const head = run.cells.filter((c) => c.tick <= seconds * 1000);
  const rest = run.cells.filter((c) => c.tick > seconds * 1000);
  const at = (c) => run.frames[run.cells.indexOf(c)];
  return `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;padding:18px 20px 16px;background:#fbfaf7;color:#1d1b18;font:13px/1.35 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;width:1560px}
  h1{font-size:19px;margin:0 0 2px;font-weight:650} p{margin:0 0 10px;color:#5b564e}
  .grid{display:grid;grid-template-columns:repeat(8,1fr);gap:8px 7px} .rest{margin-top:12px;padding-top:10px;border-top:1px solid #d9d4c9}
  figure{margin:0} img,.none{display:block;border:1px solid #cfc9bd;border-radius:3px;background:#fff} .none{background:repeating-linear-gradient(45deg,#eee,#eee 6px,#f7f7f7 6px,#f7f7f7 12px)}
  figcaption{display:flex;gap:5px;align-items:center;margin-top:2px;font-size:11.5px;font-variant-numeric:tabular-nums;color:#3d3a34}
  b{font-weight:600;font-size:10.5px;padding:0 5px;border-radius:8px;color:#fff} .blank{background:#8a857b} .jump{background:#c2541b} .font{background:#2f6f9f}
  </style><h1>${title}</h1><p>${subtitle}</p><div class="grid">${head.map((c) => cell(c, at(c), 187)).join("")}</div>
  ${rest.length ? `<div class="grid rest">${rest.map((c) => cell(c, at(c), 187)).join("")}</div>` : ""}`;
}

function overviewHtml(rows, subtitle) {
  const ticks = [];
  for (let t = 0; t <= seconds * 1000; t += 300) ticks.push(t);
  const width = Math.floor((1560 - 150 - ticks.length * 6) / ticks.length);
  const line = (row) =>
    `<div class="row"><div class="name"><strong>${row.label}</strong><span>${row.note}</span></div>${ticks
      .map((tick) => {
        const k = row.run.cells.findIndex((c) => c.tick === tick);
        const data = k >= 0 ? row.run.frames[k] : null;
        const blank = k >= 0 && row.run.cells[k].blank;
        return `<figure>${data ? `<img src="data:image/png;base64,${data}" width="${width}">` : `<div class="none" style="width:${width}px;height:${Math.round((width * VIEWPORT.height) / VIEWPORT.width)}px"></div>`}${!data ? "<b>unseen</b>" : blank ? "<b>blank</b>" : ""}</figure>`;
      })
      .join("")}</div>`;
  return `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;padding:18px 20px 14px;background:#fbfaf7;color:#1d1b18;font:13px/1.35 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;width:1560px}
  h1{font-size:19px;margin:0 0 2px;font-weight:650} p{margin:0 0 10px;color:#5b564e}
  .row{display:flex;gap:6px;align-items:flex-start;margin-bottom:7px} .name{width:144px;flex:none} .name strong{display:block;font-size:13px} .name span{display:block;font-size:11px;color:#5b564e;font-variant-numeric:tabular-nums}
  figure{margin:0;position:relative} img,.none{display:block;border:1px solid #cfc9bd;border-radius:3px;background:#fff}
  b{position:absolute;left:4px;bottom:4px;font-weight:600;font-size:10px;padding:0 5px;border-radius:8px;color:#fff;background:#8a857b}
  .ticks{display:flex;gap:6px;margin:0 0 4px 150px;font-size:11.5px;font-variant-numeric:tabular-nums;color:#3d3a34} .ticks span{width:${width + 2}px}
  </style><h1>The first ${seconds} seconds of each page</h1><p>${subtitle}</p>
  <div class="ticks">${ticks.map((t) => `<span>${(t / 1000).toFixed(1)} s</span>`).join("")}</div>${rows.map(line).join("")}`;
}

async function renderSheet(browser, html, file) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  const png = await page.screenshot({ fullPage: true, type: "png" });
  const webp = await page.evaluate(async (encoded) => {
    const img = new Image();
    img.src = `data:image/png;base64,${encoded}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d").drawImage(img, 0, 0);
    return canvas.toDataURL("image/webp", 0.74).split(",")[1];
  }, png.toString("base64"));
  fs.writeFileSync(file, Buffer.from(webp, "base64"));
  await page.close();
}

(async () => {
  let server = null;
  let base = typeof opt.base === "string" ? opt.base.replace(/\/$/, "") : null;
  if (!base) {
    server = await startServer({ dir: typeof opt.dir === "string" ? opt.dir : "_site", swaps });
    base = server.origin;
  } else if (Object.keys(swaps).length) throw new Error("--swap needs --dir: a path can only be swapped on the server this tool starts.");
  fs.mkdirSync(outDir, { recursive: true });
  const conditions = {
    machine: `${os.cpus()[0]?.model || "unknown processor"}, ${os.cpus().length} cores, ${os.platform()} ${os.release()}`,
    source: server ? `built folder served locally (${server.protocol}, gzip)` : base,
    cpuSlowdown: cpu,
    downMbps: down || null,
    upMbps: up || null,
    latencyMs: latency || null,
    gpu,
    viewport: VIEWPORT,
    palette: mode,
    runs,
    swaps: Object.keys(swaps),
    pictures,
    measuredAt: new Date().toISOString(),
  };
  const conditionLine = `Processor slowed ${cpu} times, ${down ? `${down} Mbit/s down, ${up} up, ${latency} ms a request` : "connection as it is"}, ${GPU_WORDS[gpu]}, ${VIEWPORT.width} by ${VIEWPORT.height}, empty cache. ${conditions.machine}.`;
  const results = [];
  try {
    for (const id of routeIds) {
      const route = lib.ROUTES[id];
      if (!route) throw new Error(`Unknown route "${id}". Known: ${Object.keys(lib.ROUTES).join(", ")}`);
      const tries = [];
      for (let run = 0; run < runs; run++) {
        const one = open3d ? await open3dOnce(base) : await loadOnce(base, route);
        tries.push(one);
        const n = one.numbers;
        console.log(
          open3d
            ? `3D home opening, run ${run + 1}: ready ${ms(n.ready)}, first change ${ms(n.firstChange)}, blocked ${Math.round(n.blocked)} ms in ${n.longTasks} long tasks, ${n.requests} requests, ${n.kbFetched.toFixed(0)} KB`
            : `${route.label}, run ${run + 1}: first content ${ms(n.fcp)}, largest paint ${ms(n.lcp)}, shift ${n.shift.toFixed(3)}, blocked ${Math.round(n.blocked)} ms, settled ${ms(n.settled)}, ${n.blankFrames ?? "n/a"} blank samples, ${n.lateFonts} late fonts`
        );
      }
      // The sheet shows the run whose key number is the median.
      const key = open3d ? "ready" : "lcp";
      const sortedRuns = [...tries].sort((a, b) => (a.numbers[key] ?? Infinity) - (b.numbers[key] ?? Infinity));
      results.push({
        id,
        label: open3d ? "3D home opening" : route.label,
        path: route.path,
        tries,
        shown: sortedRuns[Math.floor((sortedRuns.length - 1) / 2)],
      });
    }
  } finally {
    if (server) await server.close();
  }

  const numbers = (result, name) => result.tries.map((t) => t.numbers[name]);
  const md = [
    `# ${open3d ? "The 3D home's opening" : "The first seconds of each page"}`,
    "",
    conditionLine,
    "",
    `Source: ${conditions.source}. Median of ${runs} runs with the range.`,
    "",
  ];
  const csv = [];
  if (open3d) {
    const r = results[0];
    md.push(
      `| Click to ready | First change on screen | Blocked by long tasks | Longest task | Requests | Fetched |`,
      `| --- | --- | --- | --- | --- | --- |`
    );
    md.push(
      `| ${range(numbers(r, "ready"), ms)} | ${range(numbers(r, "firstChange"), ms)} | ${range(numbers(r, "blocked"), ms)} | ${range(numbers(r, "longestTask"), ms)} | ` +
        `${range(numbers(r, "requests"), (v) => String(Math.round(v)))} | ${range(numbers(r, "kbFetched"), (v) => `${Math.round(v)} KB`)} |`
    );
    md.push(
      "",
      `Scene state at the end: ${r.tries.map((t) => t.state).join(", ")}.`,
      "",
      `Largest files fetched after the click (the shown run): ${r.shown.largest.map((f) => `\`${f.file}\` ${f.kb} KB`).join(", ")}.`
    );
    csv.push("run,ready_ms,first_change_ms,blocked_ms,longest_task_ms,long_tasks,requests,kb_fetched");
    r.tries.forEach((t, i) =>
      csv.push(
        [
          i + 1,
          ...["ready", "firstChange", "blocked", "longestTask", "longTasks", "requests", "kbFetched"].map((k) =>
            t.numbers[k] === null ? "" : Math.round(t.numbers[k])
          ),
        ].join(",")
      )
    );
  } else {
    md.push(
      `| Page | First content | Largest paint | Layout shift | Blocked by long tasks | Load event | Settled | Blank samples in ${seconds} s | Late fonts | Arrived by first content | Arrived in ${tail} s |`,
      `| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |`
    );
    csv.push(
      "page,run,fcp_ms,lcp_ms,layout_shift,shifts,blocked_ms,longest_task_ms,first_picture_ms,settled_ms,blank_frames,late_fonts,blocking_files,blocking_kb,kb_by_fcp,requests,kb_in_window,dom_content_loaded_ms,load_ms,response_start_ms,first_paint_ms,unobserved_samples"
    );
    for (const r of results) {
      md.push(
        `| ${r.label} | ${range(numbers(r, "fcp"), ms)} | ${range(numbers(r, "lcp"), ms)} | ${range(numbers(r, "shift"), (v) => v.toFixed(3))} | ${range(numbers(r, "blocked"), ms)} | ` +
          `${range(numbers(r, "load"), ms)} | ${range(numbers(r, "settled"), ms)} | ${range(numbers(r, "blankFrames"), (v) => String(Math.round(v)))} | ${range(numbers(r, "lateFonts"), (v) => String(Math.round(v)))} | ` +
          `${range(numbers(r, "kbByFcp"), (v) => `${Math.round(v)} KB`)} | ${range(numbers(r, "kbInWindow"), (v) => `${Math.round(v)} KB`)} |`
      );
      r.tries.forEach((t, i) => {
        const n = t.numbers;
        const cell = (v, digits = 0) => (v === null || v === undefined ? "" : Number(v).toFixed(digits));
        csv.push(
          [
            r.id,
            i + 1,
            cell(n.fcp),
            cell(n.lcp),
            cell(n.shift, 4),
            n.shifts,
            cell(n.blocked),
            cell(n.longestTask),
            cell(n.firstPicture),
            cell(n.settled),
            n.blankFrames,
            n.lateFonts,
            n.blockingFiles,
            cell(n.blockingKb, 1),
            cell(n.kbByFcp, 1),
            n.requests,
            cell(n.kbInWindow, 1),
            cell(n.domContentLoaded),
            cell(n.load),
            cell(n.responseStart),
            cell(n.firstPaint),
            n.unobserved,
          ].join(",")
        );
      });
    }
    md.push("", "## What the marks are", "");
    for (const r of results) {
      const s = r.shown;
      md.push(`### ${r.label} (\`${r.path}\`)`, "");
      const n = s.numbers;
      md.push(`- The response began at ${ms(n.responseStart)}. First paint was at ${ms(n.firstPaint)}, first content at ${ms(n.fcp)}.`);
      if (pictures)
        md.push(`- First nonblank sample at ${ms(n.firstPicture)}. ${n.unobserved} samples in the first ${seconds} s had no recorded frame.`);
      md.push(`- Largest paint: \`${s.lcpNode || "n/a"}\`.`);
      md.push(
        `- Blocking first paint (${s.numbers.blockingFiles} files, ${s.numbers.blockingKb.toFixed(0)} KB): ${s.blockingList.map((b) => `\`${b.file}\` (${b.kb} KB, arrived ${ms(b.end)})`).join(", ") || "none"}.`
      );
      md.push(
        `- Largest files in the first ${tail} s: ${s.largestList.map((b) => `\`${b.file}\` (${b.kb} KB, arrived ${ms(b.end)})`).join(", ") || "none"}.`
      );
      md.push(
        `- Jumps: ${s.shiftList.map((x) => `${x.value} at ${ms(x.t)}${x.nodes.length ? ` (\`${x.nodes.join("`, `")}\`)` : ""}`).join("; ") || "none"}.`
      );
      md.push(`- Fonts that arrived after the first paint: ${s.lateFontList.map((f) => `\`${f.file}\` at ${ms(f.t)}`).join(", ") || "none"}.`, "");
    }
  }
  fs.writeFileSync(path.join(outDir, "summary.md"), md.join("\n") + "\n");
  fs.writeFileSync(path.join(outDir, "summary.csv"), csv.join("\n") + "\n");
  fs.writeFileSync(
    path.join(outDir, "summary.json"),
    JSON.stringify(
      { conditions, results: results.map((r) => ({ id: r.id, label: r.label, path: r.path, runs: r.tries.map(({ frames, ...keep }) => keep) })) },
      null,
      1
    )
  );

  if (pictures) {
    const browser = await chromium.launch();
    try {
      for (const r of results) {
        const n = r.shown.numbers;
        const subtitle = open3d
          ? `Ready ${ms(n.ready)} after the click, ${Math.round(n.blocked)} ms blocked by long tasks, ${Math.round(n.kbFetched)} KB fetched. ${conditionLine}`
          : `First content ${ms(n.fcp)}, largest paint ${ms(n.lcp)}, layout shift ${n.shift.toFixed(3)}, blocked ${Math.round(n.blocked)} ms, settled ${ms(n.settled)}. ${conditionLine}`;
        await renderSheet(
          browser,
          sheetHtml({
            title: open3d ? "The 3D home's opening, from the click" : `${r.label}: the first ${seconds} seconds`,
            subtitle,
            run: r.shown,
            shiftList: r.shown.shiftList,
            lateFontList: r.shown.lateFontList,
            labelZero: open3d ? "click 0.0" : "0.0",
          }),
          path.join(outDir, `${open3d ? "open3d" : r.id}.webp`)
        );
      }
      if (!open3d && results.length > 1)
        await renderSheet(
          browser,
          overviewHtml(
            results.map((r) => ({ label: r.label, note: `content ${ms(r.shown.numbers.fcp)}, largest ${ms(r.shown.numbers.lcp)}`, run: r.shown })),
            conditionLine
          ),
          path.join(outDir, "overview.webp")
        );
    } finally {
      await browser.close();
    }
  }
  console.log(`\n${md.slice(0, open3d ? 9 : 7 + results.length).join("\n")}\n\nWrote ${path.relative(process.cwd(), outDir)}/`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
