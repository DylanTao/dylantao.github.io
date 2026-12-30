// Real hardware scene. Delay the first preview until after closing Rooms.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const [out, mode = "escape"] = process.argv.slice(2);
assert(path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
const update = process.argv.includes("--candidate");
fs.mkdirSync(out);
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 });
    const client = await page.context().newCDPSession(page);
    const log = [],
      errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on("request", (r) => {
      if (r.url().includes("/img/media-controls/looks/")) log.push(new URL(r.url()).pathname.split("/").at(-1));
    });
    let release, paused;
    const ready = new Promise((r) => {
      paused = r;
    });
    const gate = new Promise((r) => {
      release = r;
    });
    client.on("Fetch.requestPaused", async (e) => {
      const id = e.requestId;
      if (e.request.url.includes("/looks/realistic.webp")) {
        paused();
        await gate;
      }
      await client.send("Fetch.continueRequest", { requestId: id }).catch(() => {});
    });
    await page.goto("http://127.0.0.1:8080/?scene-lab=1&sound=0&look=realistic&quality=standard&resolution=fixed", { waitUntil: "domcontentloaded" });
    const scene = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 120000 });
    await page.locator("[data-world-fullscreen]").first().click();
    const places = page.locator("[data-world-places]:visible").first(),
      summary = places.locator("summary").first();
    await summary.click({ timeout: 40000 });
    const toggle = places.locator("[data-world-drawn-toggle]");
    await toggle.waitFor({ state: "visible" });
    assert.equal(log.length, 0);
    await client.send("Fetch.enable", { patterns: [{ urlPattern: "*assets/img/media-controls/looks/realistic.webp*", requestStage: "Request" }] });
    await toggle.click();
    let timer;
    try {
      await Promise.race([
        ready,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("No initial image: " + log)), 12000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    const slider = places.locator(".coastal-look-slider").first();
    await slider.waitFor({ state: "visible" });
    const box = await places.boundingBox();
    if (mode === "escape") await page.keyboard.press("Escape");
    else if (mode === "summary") await summary.click();
    else if (mode === "outside") await page.mouse.click(10, Math.round(900 * 0.45));
    else throw Error("Unknown close");
    await page.waitForFunction(() => !document.querySelector("[data-world-places]").open);
    const arrived = page.waitForResponse((r) => r.url().includes("/looks/realistic.webp"));
    release();
    const res = await arrived;
    await res.finished();
    await client.send("Fetch.disable");
    const img = places.locator(".coastal-look-picture[data-shown]").last();
    await img.waitFor({ state: "attached", timeout: 6000 });
    await page.waitForTimeout(420);
    const result = {
      mode,
      browser: browser.version(),
      held: await page.evaluate(() => document.activeElement?.tagName),
      hidden: log.slice(),
      expanded: await toggle.getAttribute("aria-expanded"),
      box,
    };
    await page.screenshot({ path: path.join(out, "closed.png") });
    await summary.click();
    if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
    await img.waitFor({ state: "visible" });
    await page.waitForTimeout(520);
    result.open = log.slice();
    result.errors = errors;
    await page.screenshot({ path: path.join(out, "open.png") });
    fs.writeFileSync(path.join(out, "result.json"), JSON.stringify(result, null, 2) + "\n");
    console.log("Closed", result.hidden, "Open", result.open);
    assert.equal(new Set(result.hidden).size, update ? 1 : 7);
    assert.equal(new Set(result.open).size, 7);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
