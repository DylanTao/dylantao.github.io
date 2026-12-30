// Reproduce an equal animation timestamp on an actual outing and watch the portrait canvas.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
async function run(browser, old, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  if (old)
    await page.route(/\/duh-(page|travel)\.mjs(\?|$)/, (r) =>
      r.fulfill({ body: execFileSync("git", ["show", "eaa708f920:" + new URL(r.request().url()).pathname.slice(1)]), contentType: "text/javascript" })
    );
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.repeats = 0;
    const stamp = {};
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        const time = stamp.now === t ? stamp.used : window.duplicate && !window.repeats && stamp.now ? (window.repeats++, stamp.now) : t;
        stamp.used = time;
        stamp.now = t;
        cb(time);
      });
  });
  await page.goto("http://127.0.0.1:8080/projects/p/", { waitUntil: "load" });
  const host = page.locator(".duh-companion");
  await page.waitForFunction(
    () => {
      const e = document.querySelector(".duh-companion")?.getDuhEvidence?.();
      return e?.arrived && !e.entering && !e.outing && e.state === "REST";
    },
    null,
    { timeout: 12000 }
  );
  if (width < 500) {
    await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
    await page.waitForFunction(
      () => {
        const e = document.querySelector(".duh-companion").getDuhEvidence();
        return !e.peek && !e.outing && e.state === "REST";
      },
      null,
      { timeout: 10000 }
    );
  }
  const start = await host.evaluate((el) => {
    const e = el.getDuhEvidence();
    const dx = [130, 100, 75].flatMap((d) => (e.x > innerWidth / 2 ? [-d, d] : [d, -d])).find((x) => el.duhWalk(x));
    if (!dx) return { e: e.state };
    function watch() {
      const f = el.getDuhEvidence();
      if (f.outing === "walk" && Math.abs(f.x - e.x) > 6) window.duplicate = true;
      else if (!window.repeats) requestAnimationFrame(watch);
    }
    requestAnimationFrame(watch);
    return { x: e.x, dx };
  });
  assert.ok(start.dx, JSON.stringify(start));
  await page.waitForFunction(() => window.repeats === 1, null, { timeout: 3500 });
  await page.waitForTimeout(320);
  const result = await host.evaluate((el) => {
    const f = el.getDuhEvidence();
    return { x: f.x, frames: f.frames, repeats: window.repeats };
  });
  console.log(JSON.stringify({ width, old, start, result, count: errors.length, first: errors[0] }));
  await page.close();
  assert.equal(result.repeats, 1);
  if (!old) {
    assert.deepEqual(errors, []);
    assert.ok(Math.abs(result.x - start.x) > 8);
  } else assert.ok(errors.some((e) => e.includes("createLinearGradient")));
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    for (const width of [1280, 390]) for (const old of [true, false]) await run(browser, old, width);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
