// Run from the repository root: node PATH/one-back.cjs [path/to/new/world-fullscreen.mjs]
// Uses the actual fullscreen module, synthetic markup, trusted taps, and browser session history.
// Both pages and modules are intercepted locally. No house renderer, WebGL or native fullscreen required.
// Stdout is CSV. The camera and craft restoration are separate site-level checks.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createRequire } = require("node:module");
const assert = require("node:assert/strict");
const { chromium, webkit } = createRequire(path.resolve("package.json"))("playwright");
const file = "assets/js/home-scene/world-fullscreen.mjs";
const original = "0e5c0ead26882143ed52fda50c520127a5740104";
const code = {
  before: execFileSync("git", ["show", original + ":" + file], { encoding: "utf8" }),
  after: fs.readFileSync(process.argv[2] || file, "utf8"),
};
const origin = "http://localhost:8080";
const pageURL = origin + "/one-back/";
const moduleURL = origin + "/" + file;
function fixture(mode) {
  return [
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">',
    "<style>button{padding:16px}#stage.is-world-immersive{position:fixed;inset:0;width:100%;height:100%;background:white;border:0;margin:0}</style>",
    '<main id="stage"><div data-world-immersive-bar hidden><button data-world-exit>Back to the site</button></div>',
    '<div id="scene"><canvas class="home-desk-corner-canvas" tabindex="0"></canvas></div>',
    '<div id="ui"><button data-world-fullscreen>Full screen</button></div></main>',
    '<script type="module">',
    'import {createWorldFullscreen, FULLSCREEN_HISTORY_KEY as key} from "' + moduleURL + '";',
    "const stage = document.querySelector('#stage'), scene = document.querySelector('#scene'), ui = document.querySelector('#ui');",
    'Object.defineProperty(document, "fullscreenEnabled", {value:false});',
    mode === "fixed" ? 'Object.defineProperty(stage, "showPopover", {value:undefined});' : "",
    'if (!history.state) history.replaceState({page: "home"}, "");',
    "const controller = createWorldFullscreen({stage,scene,ui});",
    "window.read = () => [controller.mode || 'closed', Boolean(history.state?.[key]), history.length, history.state?.page];",
    "</script>",
  ].join("\n");
}
async function trial(browser, engine, flow, fallback, version) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url === pageURL) return route.fulfill({ contentType: "text/html", body: fixture(fallback) });
    if (url === moduleURL) return route.fulfill({ contentType: "text/javascript", body: code[version] });
    return route.abort();
  });
  async function read() {
    await page.waitForFunction(() => typeof window.read === "function");
    return page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.read();
    });
  }
  const open = async () => {
    await page.locator("[data-world-fullscreen]").tap();
    return read();
  };
  try {
    await page.goto(pageURL);
    const initial = await read();
    const first = await open();
    assert.equal(first[0], fallback);
    assert.equal(first[1], true);
    if (flow === "reload") await page.reload();
    else {
      await page.goBack();
      const closed = await read();
      assert.deepEqual(closed.slice(0, 2), ["closed", false]);
      await page.goForward();
    }
    const restored = await read();
    assert.deepEqual(restored.slice(0, 2), ["closed", true]);
    const again = await open();
    assert.equal(again[0], fallback);
    await page.goBack();
    const back = await read();
    assert.deepEqual(errors, []);
    for (const snapshot of [initial, first, restored, again, back]) assert.equal(snapshot[3], "home");
    return { engine, flow, fallback, version, extraEntries: again[2] - first[2], afterBack: back[0], marked: back[1] };
  } finally {
    await page.close();
  }
}
(async () => {
  console.log("engine,build,flow,fallback,source,extraEntries,afterBack,marked");
  for (const [engine, driver] of Object.entries({ chromium, webkit })) {
    if (process.env.ENGINE && process.env.ENGINE !== engine) continue;
    const browser = await driver.launch({ headless: true, args: engine === "chromium" ? ["--disable-gpu", "--disable-webgl"] : [] });
    try {
      for (const flow of ["reload", "forward"]) {
        for (const fallback of ["popover", "fixed"]) {
          for (const version of ["before", "after"]) {
            const result = await trial(browser, engine, flow, fallback, version);
            console.log([engine, browser.version(), flow, fallback, version, result.extraEntries, result.afterBack, result.marked].join(","));
            if (version === "before") assert.deepEqual([result.extraEntries, result.afterBack, result.marked], [1, fallback, true]);
            if (version === "after") assert.deepEqual([result.extraEntries, result.afterBack, result.marked], [0, "closed", false]);
          }
        }
      }
    } finally {
      await browser.close();
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
