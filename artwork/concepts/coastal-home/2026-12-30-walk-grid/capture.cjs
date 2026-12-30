const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const base = "http://127.0.0.1:8080",
  c = process.env.OUT || ".jekyll-cache/pace";
(async () => {
  const browser = await chromium.launchPersistentContext(c + "/inputs", {
    args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"],
    viewport: { width: 1440, height: 1000 },
  });
  try {
    const p = browser.pages()[0],
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem("coastal-home-visited", "1");
      const Raw = Worker;
      window.recording = [];
      window.Worker = class extends Raw {
        constructor(url, opts) {
          super(url, opts);
          this.walk = String(url).includes("/walk-field-worker.mjs");
        }
        postMessage(data, transfer) {
          if (this.walk && !window.done) {
            recording.push(structuredClone(data));
            if (data.type === "snapshot" && data.version === 2) window.done = true;
          }
          return super.postMessage(data, transfer);
        }
      };
    });
    await p.clock.setFixedTime(new Date("2026-10-23T16:00:00-07:00"));
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    const baseline = execFileSync("git", ["show", "4576265c6d:assets/js/home-scene/colliders.mjs"], { encoding: "utf8" });
    await p.route(/\/colliders\.mjs/, (r) => r.fulfill({ body: baseline, contentType: "application/javascript" }));
    await p.goto(base + "/?look=realistic&sound=0", { waitUntil: "domcontentloaded" });
    await p.locator('[data-home-desk-mode="3d"]').first().click();
    const scene = p.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready", null, { timeout: 120000 });
    console.log("ready");
    await p.locator("[data-world-fullscreen]").first().click();
    await p.waitForFunction(
      () => {
        const a = document.querySelector("[data-home-desk-scene]").getSceneEvidence();
        return a.hourShot?.shown === "work" && !a.hourShot.moving && a.characterPerformance?.phase === "routine";
      },
      null,
      { timeout: 40000 }
    );
    const ui = p.locator("[data-home-world-controls]");
    await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
    await ui.locator('[data-world-destination="entrance"]').first().click();
    await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));
    await p.locator("[data-world-walk]").first().click();
    await p.waitForFunction(() => window.done && document.querySelector("[data-home-artifact-stage]").classList.contains("is-world-walking"), null, {
      timeout: 65000,
    });
    await p.waitForTimeout(1300);
    console.log(
      await p.evaluate(async () => {
        const req = indexedDB.open("walkEdges", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("gate");
        const db = await new Promise((res, rej) => {
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
        });
        const tx = db.transaction("gate", "readwrite");
        tx.objectStore("gate").put(recording, "packets");
        await new Promise((res, rej) => {
          tx.oncomplete = res;
          tx.onabort = () => rej(tx.error);
        });
        db.close();
        return [recording.map((x) => x.jobs?.length || x.type), document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.field];
      })
    );
    await p.screenshot({ path: c + "/gate.png" });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
