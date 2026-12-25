const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { preparePage, collectRuntimeErrors } = require(process.cwd() + "/test/visual/helpers.js");
// From the site root with the Docker preview running. Output one JSON line per fresh process.
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const runs = process.argv.length > 2 ? process.argv.slice(2) : ["original1", "test1", "test2", "original2", "original3", "test3"];
(async () => {
  for (const tag of runs) {
    const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
    try {
      const p = await b.newPage({
        viewport: { width: 1440, height: 1000 },
        deviceScaleFactor: 1,
        locale: "en-US",
        timezoneId: "America/Los_Angeles",
        reducedMotion: "no-preference",
      });
      const errors = collectRuntimeErrors(p);
      await preparePage(p, "light");
      await p.clock.setFixedTime(new Date("2026-10-23T13:20:00-07:00"));
      let source = fs
        .readFileSync("assets/js/home-scene/controller.mjs", "utf8")
        .replace(/avatarId = chooseArrivalAvatar\([\s\S]+?\n      \);/, 'avatarId = "lizard";');
      // Pin the avatar in both arms. The single control switch disables only the extra
      // finish submissions. No shader hooks, screenshots or console output during timing.
      assert.match(source, /function prepareOpening\(roots\) \{/);
      assert.match(source, /avatarId = "lizard";/);
      if (tag.startsWith("original")) source = source.replace("function prepareOpening(roots) {", "function prepareOpening(roots) {return null;");
      if (tag === "fallback") {
        // A separate fault test. The roof submission throws and the garden readiness check rejects.
        source = source
          .replace(
            "const materials = submitPrograms(renderer, scene, camera, { target: programProbe, roots: [group] });",
            'if (!window.failedSubmit) { window.failedSubmit = true; throw new Error("optional compile unavailable"); } $&'
          )
          .replace(
            "return materials && waitForPrograms(renderer, materials)",
            'return materials && (window.failedWait = true, Promise.reject(new Error("optional wait unavailable")))'
          );
      }
      await p.route(/\/home-scene\/controller\.mjs(\?|$)/, (r) => r.fulfill({ contentType: "text/javascript", body: source }));
      await p.goto(base + "/?detail-timing=1", { waitUntil: "load" });
      const scene = p.locator("[data-home-desk-scene]"),
        menu = p.locator("[data-world-places]");
      await p.evaluate(() => {
        window.gaps = [[]];
        window.marks = [];
        let last;
        window.addEventListener(
          "click",
          () => {
            last = performance.now();
            marks.push(last);
            gaps.push([]);
          },
          true
        );
        function tick() {
          const now = performance.now();
          if (last) gaps.at(-1).push(now - last);
          last = now;
          requestAnimationFrame(tick);
        }
        tick();
      });
      await p.locator('[data-home-desk-mode="3d"]').click();
      await p.waitForSelector("[data-home-desk-scene][data-scene-state=ready]", { timeout: 90000 });
      const ready = await p.evaluate(() => Math.round(performance.now() - marks[0]));
      await menu.locator("summary").click();
      await menu.locator('[data-world-destination="overview"]').click();
      await p.waitForFunction(
        () => {
          const el = document.querySelector("[data-home-desk-scene]");
          if (el.dataset.room !== "overview") return false;
          const r = el.getSceneEvidence().roofLift;
          return r.progress === 1 && r.overviewProgress === 1 && r.moving === 0;
        },
        null,
        { polling: 90, timeout: 50000 }
      );
      const result = await scene.evaluate((el) => {
        const e = el.getSceneEvidence(),
          t = e.loading.streamedDetails.overview,
          g = gaps.at(-1),
          now = performance.now();
        return {
          marks: marks.length,
          avatar: e.avatarId,
          warm: e.loading.wholeHomeWarmup,
          first: e.loading.firstFrameMilliseconds,
          openGap: Math.round(Math.max(...gaps[1])),
          load: Math.round(t.files - t.requested),
          select: Math.round(t.selected - t.requested),
          settle: Math.round(now - marks.at(-1)),
          total: Math.round(now - marks[0]),
          gap: Math.round(Math.max(now - marks.at(-1) - g.reduce((x, y) => x + y, 0), ...g)),
          frames: g.length,
          details: e.loading.streamedDetails.ready.length,
        };
      });
      assert(result.warm.ready);
      assert.equal(result.marks, 3);
      assert.equal(result.avatar, "lizard");
      assert.equal(result.details, 11);
      assert.deepEqual(errors, []);
      if (tag === "fallback") assert.ok(await p.evaluate(() => window.failedSubmit && window.failedWait));
      console.log(JSON.stringify({ tag, ready, ...result }));
    } finally {
      await b.close();
    }
  }
})();
