// Scripted captures of the 3D coastal home, for judging a view the way a visitor meets it.
//
// node bin/lab_scene.cjs <outPrefix> [--look=realistic] [--clock=ISO] [--w=1600] [--h=900] [--dpr=1]
//   [--quality=auto|low|standard|high] [--query=a=1&b=2] [--live] [--visitor] [--public] [--first] [--reduced]
//   [--base=http://127.0.0.1:4101/al-folio/] --actions='[...]' (or --actions=@list.json)
//
// --throttle=4 emulates a slower CPU starting at the first frame measurement.
// --live-paths=assets/js/home-scene,assets/models serves only those folders from the checkout, when the built
// site is older than it and the page's own scripts must match the built markup.
//
// --patch=<file.json> (with --live) edits served modules in flight: [{ "file": "assets/js/home-scene/x.mjs",
// "find": "text", "replace": "text" }], for instance to expose a function to {"eval"} in a public page. A
// find that does not match stops the run.
//
// --storage=key=value[,key=value] seeds local storage (for instance an older build's own keys).
//
// --public opens the home without ?scene-lab=1, as a visitor's page (the lab panel and its room list are then
// absent: set the hour with --clock). --first starts with empty local storage (a first visit). --reduced asks
// for reduced motion.
//
// SITE_ROOT=<checkout> with --live serves that checkout's assets/js and assets/models over the built site,
// so scene modules and models can be seen without a four-minute Jekyll build.
//
// actions (JSON list, run in order):
//   {"room":"library-upper"}                      a room from the lab's room list
//   {"dest":"entrance"}                           a "Find your way" destination
//   {"fullscreen":true}                           enter the immersive view
//   {"walk":true}                                 press Walk and wait until walking
//   {"stand":{"position":[x,foot,z],"yaw":0,"pitch":0}}   put the walker somewhere (lab)
//   {"camera":{"target":[x,y,z],"yaw":0,"pitch":0.2,"radius":30,"fov":50}}   free camera (lab)
//   {"minute":945}                                the lab's clock, minutes after midnight
//   {"look":"paint"}                              the Drawn-as buttons
//   {"key":"KeyW","ms":800}                       hold a key
//   {"turn":[dx,dy]}                              drag the view by pixels
//   {"wait":ms} {"eval":"js"} {"log":"js"}
//   {"shot":"name"}                               viewport, interface hidden ({"ui":true} keeps it)
//   {"burst":{"name":"move","count":8,"every":150}}  screenshots one after another (interface hidden), as fast as asked
//   {"click":"css selector"}                      click an element (a closed details menu is opened first)
//   {"evidence":["frameTiming","drawCalls"]}      print fields of getSceneEvidence()
//   {"frames":{"ms":4000}}                        measure frame intervals for a while and print the summary
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

(async () => {
  const [out, ...rest] = process.argv.slice(2);
  const opt = Object.fromEntries(
    rest.map((a) => {
      const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
      return [m[1], m[2] ?? true];
    })
  );
  const root = process.env.SITE_ROOT || path.resolve(__dirname, "..");
  const base = opt.base || "http://127.0.0.1:4101/al-folio/";
  const width = Number(opt.w || 1600),
    height = Number(opt.h || 900);
  // --actions=@file.json reads the list from a file (a long list overflows a Windows command line).
  const actions = JSON.parse(
    typeof opt.actions === "string" && opt.actions.startsWith("@") ? fs.readFileSync(opt.actions.slice(1), "utf8") : opt.actions || "[]"
  );
  const browser = await chromium.launch({
    headless: opt.headed ? false : true,
    args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--autoplay-policy=no-user-gesture-required"],
  });
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: Number(opt.dpr || 1),
    ...(opt.reduced ? { reducedMotion: "reduce" } : {}),
  });
  if (opt.visitor)
    await ctx.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    });
  // A returning visitor carries local storage from an earlier visit (a chosen look and the like);
  // --first starts empty. The house opens on Sirui either way.
  if (!opt.first)
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("coastal-home-visited", "1");
      } catch (e) {}
    });
  const livePaths = typeof opt["live-paths"] === "string" ? opt["live-paths"].split(",") : null;
  const patches = opt.patch ? JSON.parse(fs.readFileSync(opt.patch, "utf8")) : [];
  // --storage=key=value[,key=value] puts entries in local storage before the page loads.
  if (typeof opt.storage === "string")
    await ctx.addInitScript((pairs) => {
      for (const pair of pairs) {
        const at = pair.indexOf("=");
        try {
          localStorage.setItem(pair.slice(0, at), pair.slice(at + 1));
        } catch (e) {}
      }
    }, opt.storage.split(","));
  if (opt.live) {
    const types = {
      js: "text/javascript",
      mjs: "text/javascript",
      json: "application/json",
      glb: "model/gltf-binary",
      webp: "image/webp",
      png: "image/png",
      jpg: "image/jpeg",
      svg: "image/svg+xml",
      ktx2: "image/ktx2",
      bin: "application/octet-stream",
    };
    const site = new URL(base);
    const prefix = site.pathname.replace(/\/?$/, "/");
    await ctx.route(/\/assets\/(js|models|img)\/.*\.(js|mjs|json|glb|webp|png|jpg|svg|ktx2|bin)(\?.*)?$/, (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== site.origin || !url.pathname.startsWith(prefix + "assets/")) return route.continue();
      const file = path.resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)));
      if (!file.startsWith(path.resolve(root, "assets") + path.sep)) return route.continue();
      if (!fs.existsSync(file)) return route.continue();
      if (livePaths && !livePaths.some((prefix) => path.relative(root, file).split(path.sep).join("/").startsWith(prefix))) return route.continue();
      const ext = file.split(".").pop().toLowerCase();
      if (ext === "js" || ext === "mjs") {
        const head = Buffer.alloc(3);
        const fd = fs.openSync(file, "r");
        fs.readSync(fd, head, 0, 3, 0);
        fs.closeSync(fd);
        if (head.toString() === "---") return route.continue();
      }
      const rel = path.relative(root, file).split(path.sep).join("/");
      const edits = patches.filter((p) => p.file === rel);
      if (edits.length) {
        let body = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
        for (const { find, replace } of edits) {
          if (!body.includes(find)) {
            console.log("PATCH NOT FOUND", rel, find.slice(0, 80));
            process.exit(2);
          }
          body = body.replace(find, replace);
        }
        return route.fulfill({ body, contentType: types[ext] });
      }
      return route.fulfill({ path: file, contentType: types[ext] });
    });
  }
  if (opt.css) await ctx.route(/\/assets\/css\/main\.css/, (route) => route.fulfill({ path: opt.css, contentType: "text/css; charset=utf-8" }));
  // A Docker rebuild must not restart the scene in the middle of a measurement.
  await ctx.route(/\/livereload\.js(?:\?|$)/, (route) => route.fulfill({ contentType: "application/javascript", body: "" }));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push("pageerror: " + e.message);
    // Said at once too: an error during loading otherwise only shows after the ready wait times out.
    console.log("PAGEERROR", e.message.slice(0, 300));
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200));
  });
  if (opt.clock) await page.clock.setFixedTime(new Date(opt.clock));
  const query = [...(opt.public ? [] : ["scene-lab=1"]), "sound=0", `look=${opt.look || "realistic"}`];
  if (opt.quality) query.push(`quality=${opt.quality}`);
  if (opt.query) query.push(opt.query);
  const started = Date.now();
  await page.goto(`${base}?${query.join("&")}`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]"),
    ui = page.locator("[data-home-world-controls]");
  // A card below the fold never draws its first frame, so it would never report ready.
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
  console.log("READY", Date.now() - started, "ms");
  await scene.scrollIntoViewIfNeeded();
  let throttleSession;
  await page.waitForTimeout(Number(opt.settle || 1500));
  const hide =
    "[data-home-world-controls],[data-world-immersive-bar],.home-world-hint,.duh-companion,.home-world-crosshair{visibility:hidden!important}";
  for (const a of actions) {
    try {
      if (a.room) {
        await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
        await ui.locator(`[data-world-room="${a.room}"]`).first().click();
        await ui.locator("[data-world-lab]").evaluate((e) => (e.open = false));
      } else if (a.dest) {
        await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
        await ui.locator(`[data-world-destination="${a.dest}"]`).first().click();
        await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));
      } else if (a.fullscreen) await page.locator("[data-world-fullscreen]").first().click();
      else if (a.walk) {
        const t = Date.now();
        await page.locator("[data-world-walk]").first().click();
        await page.waitForFunction(() => document.querySelector("[data-home-artifact-stage]")?.classList.contains("is-world-walking"), null, {
          timeout: 60000,
        });
        console.log("WALKING after", Date.now() - t, "ms");
      } else if (a.stand) console.log("STAND", await scene.evaluate((e, p) => e.setLabWalk(p), a.stand));
      else if (a.camera) await scene.evaluate((e, v) => e.setLabCamera(v), a.camera);
      else if (a.minute != null) {
        await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
        await ui.locator("[data-world-time]").evaluate((input, value) => {
          input.value = String(value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, a.minute);
        await ui.locator("[data-world-lab]").evaluate((e) => (e.open = false));
      } else if (a.look) {
        const t = Date.now();
        await ui
          .locator(`[data-world-drawing="${a.look}"]`)
          .first()
          .evaluate((e) => e.click());
        console.log("LOOK click returned after", Date.now() - t, "ms");
      } else if (a.key) {
        await page.keyboard.down(a.key);
        await page.waitForTimeout(a.ms || 300);
        await page.keyboard.up(a.key);
      } else if (a.turn) {
        const box = await scene.boundingBox();
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + a.turn[0], y + a.turn[1], { steps: 12 });
        await page.mouse.up();
      } else if (a.click) {
        const target = page.locator(a.click).first();
        await target.evaluate((e) => {
          const menu = e.closest("details");
          if (menu) menu.open = true;
          e.click();
        });
      } else if (a.burst) {
        const tag = await page.addStyleTag({ content: hide });
        const { name = "burst", count = 8, every = 150 } = a.burst;
        const t0 = Date.now();
        for (let i = 0; i < count; i++) {
          const wanted = t0 + i * every;
          if (Date.now() < wanted) await page.waitForTimeout(wanted - Date.now());
          const file = `${out}-${name}-${i}.png`;
          await page.screenshot({ path: file });
          console.log("BURST", file, Date.now() - t0, "ms");
        }
        await tag.evaluate((e) => e.remove());
      } else if (a.wait) await page.waitForTimeout(a.wait);
      else if (a.eval) await page.evaluate(a.eval);
      else if (a.log) console.log("LOG", JSON.stringify(await page.evaluate(a.log)));
      else if (a.evidence)
        console.log(
          "EVIDENCE",
          JSON.stringify(
            await scene.evaluate((e, keys) => {
              const all = e.getSceneEvidence();
              return Object.fromEntries(keys.map((k) => [k, all[k]]));
            }, a.evidence)
          ).slice(0, 4000)
        );
      else if (a.frames) {
        if (opt.throttle && !throttleSession) {
          throttleSession = await ctx.newCDPSession(page);
          await throttleSession.send("Emulation.setCPUThrottlingRate", { rate: Number(opt.throttle) });
          await page.waitForTimeout(1500);
        }
        const result = await page.evaluate(
          (ms) =>
            new Promise((resolve) => {
              const times = [];
              let last = performance.now();
              const end = last + ms;
              const lab = document.querySelector("[data-home-desk-scene]").labScene;
              function tick(now) {
                times.push(now - last);
                last = now;
                lab?.requestFrame?.();
                if (now < end) requestAnimationFrame(tick);
                else {
                  const sorted = [...times].sort((p, q) => p - q);
                  const at = (f) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * f))];
                  resolve({
                    frames: times.length,
                    median: +at(0.5).toFixed(2),
                    p95: +at(0.95).toFixed(2),
                    worst: +sorted[sorted.length - 1].toFixed(1),
                    fps: +(1000 / at(0.5)).toFixed(1),
                  });
                }
              }
              requestAnimationFrame(tick);
            }),
          a.frames.ms || 4000
        );
        console.log("FRAMES", JSON.stringify(result));
      } else if (a.shot) {
        let tag = null;
        if (!a.ui) tag = await page.addStyleTag({ content: hide });
        await page.waitForTimeout(120);
        const file = `${out}-${a.shot}.png`;
        await page.screenshot({ path: file });
        if (tag) await tag.evaluate((e) => e.remove());
        console.log("SHOT", file);
      }
    } catch (e) {
      console.log("ACTION FAILED", JSON.stringify(a).slice(0, 140), String(e.message).split("\n")[0].slice(0, 200));
    }
  }
  if (errors.length) console.log("ERRORS", errors.slice(0, 8).join(" | "));
  await browser.close();
})();
