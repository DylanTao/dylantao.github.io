const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080",
  out = process.env.OUT || ".jekyll-cache/visual-qa/day-1229";
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 }, timezoneId: "America/New_York", reducedMotion: "no-preference" });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await p.clock.setFixedTime(new Date("2026-12-29T13:30:00-08:00"));
    await p.goto(base + "/projects/designweaver/?look=pencil", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => document.querySelector(".duh-companion")?.getDuhEvidence?.()?.arrived);
    const get = () =>
      p.locator(".duh-companion").evaluate((el) => {
        const d = el.getDuhEvidence();
        return {
          look: d.look,
          act: el.dataset.act,
          t: d.life.time,
          state: d.life.state,
          seen: d.life.seen,
          quiet: d.life.idle,
          due: d.life.nextActivity,
          preview: window.siteTime.preview,
        };
      });
    await p.locator("[data-theme-toggle]:visible").first().click();
    const knob = p.locator("[data-theme-menu]:visible [data-sun-knob]").first();
    await knob.press("End");
    await p.waitForFunction(() => sessionStorage.getItem("site-time") === "1425");
    await p.keyboard.press("Escape");
    await p.mouse.move(0, 0);
    console.log("start", await get());
    for (let s = 0; s < 160; s++) {
      const x = await get();
      if (s % 20 === 0) console.log(s, x.t, x.state, x.quiet, x.due);
      if (x.state === "activity") {
        console.log("first", x);
        await p.waitForTimeout(700);
        await p.screenshot({ path: path.join(out, "ballet.png") });
        assert.equal(x.look, "pencil");
        assert.equal(x.act, "ballet");
        assert.deepEqual(errors, []);
        return;
      }
      await p.waitForTimeout(950);
    }
    throw Error("No activity " + JSON.stringify(await get()));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
