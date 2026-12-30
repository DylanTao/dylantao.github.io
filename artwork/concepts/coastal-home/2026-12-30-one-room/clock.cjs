// Capture a whole-page rescan caused by replacing digits in the record player.
// Run at the repository root with the local development server on port 8080.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const site = process.cwd();
const fragment = (home) => home.slice(home.indexOf("    const timeText = "), home.indexOf("    const prepareTrack = "));
const src = fragment(execFileSync("git", ["show", "02979fb181:assets/js/home.js"], { encoding: "utf8" }));
const after = fragment(fs.readFileSync("assets/js/home.js", "utf8"));
const base = "http://127.0.0.1:8080";
const html = execFileSync("curl.exe", ["-fsS", base + "/"], { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 })
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
  .replaceAll("/al-folio/", "/")
  .replace(/<img\b[^>]*>/gi, (x) => x.replace(/\s(?:src|srcset)="[^"]*"/gi, ""));
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--disable-gpu", "--disable-webgl", "--disable-software-rasterizer"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: process.argv.includes("reduced") ? "reduce" : "no-preference",
    });
    page.on("pageerror", (e) => console.error(e.message));
    await page.route("**/*", async (route) => {
      let u = new URL(route.request().url());
      if (u.origin !== "https://duh.test") return route.abort();
      if (u.pathname === "/") return route.fulfill({ contentType: "text/html", body: html });
      if (/\.(css|woff2?)$/.test(u.pathname)) return route.fulfill({ response: await page.request.get(base + u.pathname) });
      const path = site + u.pathname;
      if (!fs.existsSync(path) || !/\.(mjs|css|woff2?)$/.test(path)) return route.abort();
      return route.fulfill({ path, ...(path.endsWith(".mjs") ? { contentType: "text/javascript" } : {}) });
    });
    await page.goto("https://duh.test/");
    const cdp = await page.context().newCDPSession(page);
    await page.evaluate(async () => {
      window.q = (s) => document.querySelector(s);
      q("[data-home-record-console]").hidden = false;
      await document.fonts.ready;
      await import("/assets/js/companion/duh-page.mjs");
      window.duh = q(".duh-companion");
      window.evidence = () => duh.getDuhEvidence();
    });
    await page.waitForFunction(() => evidence().arrived);
    await page.waitForTimeout(350);
    console.log(
      await page.evaluate(() => ({
        webgl: !!document.createElement("canvas").getContext("webgl"),
        inMain: q("#main").contains(q("[data-home-record-elapsed]")),
        elements: q("#main").querySelectorAll("*").length,
        scan: evidence().layoutScans,
      }))
    );
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    for (const [name, code] of [
      ["baseline", src],
      ["candidate", after],
      ["baseline2", src],
      ["candidate2", after],
    ]) {
      let result = await page.evaluate(async (code) => {
        const tick = () => new Promise((resolve) => requestAnimationFrame(resolve));
        const trackSeek = q("[data-home-record-seek]"),
          trackElapsed = q("[data-home-record-elapsed]"),
          trackDuration = q("[data-home-record-duration]"),
          trackElement = { getAttribute: () => "abc", duration: 180, currentTime: 0 },
          getCurrentRecord = () => ({ track: { source: "abc" } }),
          pendingSeek = null;
        const sync = eval(code + "\nsyncTrackPosition;");
        sync();
        await tick();
        await tick();
        let mutations = 0,
          frameTimes = [],
          reads = 0;
        const ob = new MutationObserver((m) => {
          mutations += m.length;
        });
        ob.observe(q("#main"), { childList: true, subtree: true });
        const original = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
          reads++;
          return original.call(this);
        };
        const before = evidence().layoutScans;
        let a = await tick();
        for (let i = 0; i < 42; i++) {
          trackElement.currentTime = i * 0.25;
          sync();
          const b = await tick();
          frameTimes.push(b - a);
          a = b;
        }
        await tick();
        await tick();
        const after = evidence().layoutScans;
        Element.prototype.getBoundingClientRect = original;
        ob.disconnect();
        const newElement = document.createElement("button");
        newElement.textContent = "new";
        q("#main").prepend(newElement);
        await tick();
        await tick();
        const insertion = evidence().layoutScans - after;
        const t = trackDuration.firstChild;
        trackElement.duration = 644;
        sync();
        await tick();
        await tick();
        const widened = { changed: t !== trackDuration.firstChild, scans: evidence().layoutScans - after - insertion };
        trackElement.duration = 180;
        sync();
        await tick();
        await tick();
        newElement.remove();
        await tick();
        await tick();
        return {
          scans: after - before,
          mutations,
          reads,
          insertion,
          widened,
          aria: trackSeek.getAttribute("aria-valuetext"),
          value: trackSeek.value,
          elapsed: trackElapsed.textContent,
          duration: trackDuration.textContent,
          ms: Math.round(frameTimes.reduce((a, b) => a + b)),
          p50: Math.round(frameTimes.sort((a, b) => a - b)[21]),
          p95: Math.round(frameTimes[39]),
        };
      }, code);
      console.log(name, JSON.stringify(result));
      assert.equal(result.aria, "0:10 of 3:00");
      assert.equal(result.elapsed, "0:10");
      assert.equal(result.duration, "3:00");
      assert.ok(result.widened.changed && result.widened.scans && result.insertion);
      if (code === after) {
        assert.equal(result.mutations, 0);
        assert.equal(result.scans, 0);
      } else {
        assert.equal(result.mutations, 84);
        assert.ok(result.scans > 0);
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
