const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const label = process.argv[2],
  width = +process.argv[3] || 1440;
const height = { 1440: 1000, 1280: 800, 768: 1024, 390: 1000 }[width];
const output = path.join(process.env.OUT, label + "-" + width);
const read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const pin = JSON.parse(read("artwork/concepts/coastal-home/2026-12-24-room-views/steps-warm.json"))[0];
const position = JSON.parse(read("artwork/concepts/coastal-home/2026-12-24-dive/positions.json"))[0];
// Compare two underside fragments. All other scene code, camera and lighting
// come from the same visit. The page is local and all edits are in memory.
const source = "assets/js/home-scene/pacific-underwater.mjs";
const original = execFileSync("git", ["show", "bded07c10d:" + source], { encoding: "utf8" }).replaceAll("\r\n", "\n");
const patch = (part) => part.slice(part.indexOf("        vec2 s=divePoint.xz;"), part.indexOf("        gl_FragColor=vec4(mix(diveTint,overhead"));
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 768, deviceScaleFactor: 1, reducedMotion: "reduce" });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.log(m.text().slice(0, 420));
      }
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    const modules = new Set();
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (r) => {
      const url = new URL(r.request().url()),
        f = url.pathname.slice(1);

      if (url.origin !== base || !fs.existsSync(f)) return r.continue();
      modules.add(path.basename(f));
      let source = read(f);
      if (f.endsWith("/controller.mjs"))
        source = source
          .replace("container.labScene = { scene,", "container.labScene = { get renderer(){return renderer;}, scene,")
          .replace(pin.find, pin.replace)
          .replace(position.find, position.replace);
      if (f.endsWith("/controller.mjs")) source = source.replace("(col?.y??-7.35)-d", "d<0?col.floor-d:col.y-d");
      if (f.endsWith("/pacific-underwater.mjs")) {
        source = source
          .replace("bindOceanWind(material, origin);", "window._water=material;bindOceanWind(material, origin);")
          .replace(
            "const habitat = new THREE.Group();",
            "window.measureCoast={THREE,make:createPacificUnderwater,bedAt,excluded,compact};const habitat = new THREE.Group();"
          )
          .replace("time.value = seconds;", "seconds=window.seconds;time.value=seconds;window.reef={fish,school,bedAt,eye};");
      }
      return r.fulfill({ body: source, contentType: "text/javascript" });
    });
    await page.goto(base + "/?scene-lab=1&sound=0&look=realistic", { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    const canvas = scene.locator("canvas.home-desk-corner-canvas");
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 165000 });
    console.log("Ready", await scene.evaluate((e) => [e.dataset.drawing, !!window.guide]));
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    console.log(
      "first scene",
      modules.size,
      [...modules].filter((name) => /pacific|stroke/.test(name))
    );
    await page.locator("[data-world-view]").click();
    await page.waitForFunction(
      () => document.querySelector("[data-home-desk-scene]").labScene.scene.getObjectByName("clifftop-flora")?.visible,
      null,
      { timeout: 60000 }
    );
    await page.waitForTimeout(1200);
    await scene.scrollIntoViewIfNeeded();
    const place = async (pose, seconds, tag) => {
      await scene.evaluate(
        (el, { pose, seconds }) => {
          window.under = pose;
          window.seconds = seconds;
          el.labScene.requestFrame();
        },
        { pose, seconds }
      );
      await page.waitForFunction(() => window.reef?.school?.mesh?.instanceMatrix);
      await page.waitForTimeout(tag ? 340 : 620);
      const state = await scene.evaluate((e) => {
        const m = reef.school.mesh.instanceMatrix.array;
        const fish = Array.from(reef.school.tracks, (t, i) => Array.from(m.slice(i * 16 + 12, i * 16 + 15)));
        return { pos: fish, eye: reef.eye?.toArray(), column: window.column, below: e.getSceneEvidence().underwater };
      });
      assert(state.below.submerged);
      assert.equal(state.below.draws, 6);
      if (tag) {
        console.log(tag, state.column.floor?.toFixed(2), state.below.compact, state.below.silverFish, state.below.draws);
        await canvas.screenshot({ path: path.join(output, tag + ".png") });
      }
      return state;
    };
    const first = await place([-6, -51, 3, 0, 60], 3.62);
    console.log(
      "render",
      await canvas.evaluate((c) => {
        const g = c.getContext("webgl2");
        return g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      })
    );

    const visits = {
      sky: [-6, -37, 0.78, 0.52, 65],
      across: [-6, -37, 0.78, 0, 65],
      surface: [-6, -34, 0.43, -0.27, 65],
      tilt: [-5, -51.5, 4.3, 0.95, 59],
      shallow: [-6, -25, 0.47, -0.17, 68],
      open: [-4, -67, 8, 1, 63],
      kelp: [-6, -37, 1, -0.3, 65],
    };
    const src = await page.evaluate(() => window._water.fragmentShader);
    const variants = ["initial", "f"];
    const programs = { initial: src.replace(patch(src), patch(original)), f: src };
    assert(patch(src).includes("unresolved") && !patch(programs.initial).includes("unresolved"));
    if (process.argv.includes("--time")) {
      const outputs = {};
      const install = await scene.evaluate((e, programs) => {
        const { renderer } = e.labScene;
        const gl = renderer.getContext(),
          ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
        if (!ext) return "no timer";
        const direct = renderer.renderBufferDirect;
        const shaders = new Map();
        for (const [name, src] of Object.entries(programs)) {
          const material = window._water.clone();
          material.uniforms = window._water.uniforms;
          material.fragmentShader = src;
          shaders.set(name, material);
        }
        gl.getParameter(ext.GPU_DISJOINT_EXT);
        window.batch = async function (key, n) {
          gl.getParameter(ext.GPU_DISJOINT_EXT);
          let list = [],
            amount = 0;
          const state = { key, n, w: gl.drawingBufferWidth, h: gl.drawingBufferHeight };
          let drawn = 0;
          renderer.renderBufferDirect = function (...args) {
            if (args[3] !== window._water || drawn >= n) return direct.apply(this, args);
            args[3] = shaders.get(key);
            // The site takes its own sample every eighth frame. Never nest timers.
            if (gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return direct.apply(this, args);
            const query = gl.createQuery();
            gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
            const res = direct.apply(this, args);
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            list.push(query);
            drawn++;
            return res;
          };
          const tick = () => new Promise((r) => requestAnimationFrame(r));
          try {
            for (let i = 0; drawn < n && i < 6 * n; i++) {
              window.seconds = 3.62 + drawn / 30;
              e.labScene.requestFrame();
              await tick();
            }
            for (let i = 0; i < 100 && list.length && !gl.getQueryParameter(list.at(-1), gl.QUERY_RESULT_AVAILABLE); i++) await tick();
            const invalid = gl.getParameter(ext.GPU_DISJOINT_EXT),
              ready = list.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE));
            if (invalid || drawn !== n || !ready.every(Boolean)) return { invalid, ready, drawn, error: gl.getError() };
            state.us = list.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e3);
            state.programs = renderer.info.programs.length;
            return state;
          } finally {
            renderer.renderBufferDirect = direct;
            for (const q of list) gl.deleteQuery(q);
          }
        };
        return "ok";
      }, programs);
      console.log(install);
      assert.equal(install, "ok");
      for (const name of ["open", "sky"]) {
        await place(visits[name], 3.62);
        const results = (outputs[name] = []);
        for (let i = 0; i < 7; i++) {
          for (const id of i % 2 ? [...variants].reverse() : variants) {
            let info;
            for (let attempt = 0; attempt < 3; attempt++) {
              info = await page.evaluate(([id, n]) => window.batch(id, n), [id, i === 0 ? 5 : 12]);
              if (info.us) break;
              console.log("discarded", JSON.stringify(info));
            }
            assert(info.us && info.us.every((q) => q >= 0));
            results.push({ pair: i, ...info });
            console.log(name, id, i, info.w, info.h, info.programs, (info.us.reduce((a, b) => a + b) / info.us.length).toFixed(2));
          }
        }
        fs.writeFileSync(path.join(output, "bench.json"), JSON.stringify(outputs, null, 2));
      }
    } else {
      for (const method of variants) {
        await page.evaluate((shader) => {
          window._water.fragmentShader = shader;
          window._water.needsUpdate = true;
        }, programs[method]);
        await place(visits.open, 3.62);
        for (const [k, v] of Object.entries(visits)) await place(v, 3.62, method + "-" + k);
        for (let j = 1; j <= 14; j++) {
          await place(visits.open, 3.62 + j / 30, method + "-open" + j);
          assert(Math.abs((await page.evaluate(() => _water.uniforms.diveTime.value)) - (3.62 + j / 30)) < 1e-5);
        }
      }

      if (process.argv.includes("--all"))
        for (const style of ["pencil", "cosmic", "field-guide", "silkscreen", "thermal", "paint"]) {
          await page.evaluate((style) => window.siteArt.set(style), style);
          await page.waitForFunction((style) => document.querySelector("[data-home-desk-scene]").dataset.drawing === style, style, {
            timeout: 27000,
          });
          for (const k of ["sky", "surface"]) await place(visits[k], 3.62, style + "-" + k);
        }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
