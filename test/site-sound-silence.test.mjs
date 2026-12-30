// Ordinary controls stay quiet. The explicit instrument lab still answers gestures
// and respects marked controls. Use Chromium's own DOM and Web Audio graph.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// The unit-test workflow installs no browsers; there these skip, and a skipped run is not proof.
const skip = fs.existsSync(chromium.executablePath()) ? false : "Chromium is not installed (npx playwright install chromium)";
const PAGE = `<!doctype html><title>silence</title>
<a id="link" href="#plain">Follow</a>
<button id="tab" role="tab">View</button>
<button id="plain" type="button">Plain</button>
<button id="marked" type="button">Marked by script</button>
<div id="group"><span><button id="inside" type="button">Inside a silent group</button></span></div>
<button id="opener" type="button" aria-expanded="false">Opens</button>
<button id="quiet-opener" type="button" aria-expanded="false">Opens a record</button>
<button id="record" type="button" data-home-record-open aria-expanded="false">Vinyl</button>
<details id="card"><summary>Card</summary>Inside</details>
<details id="quiet-card" data-sound="none"><summary>Quiet card</summary>Inside</details>
<script>
  document.getElementById("marked").dataset.sound = "none";
  document.getElementById("group").dataset.sound = "none";
  document.getElementById("quiet-opener").dataset.sound = "none";
  for (const id of ["opener", "quiet-opener", "record"])
    document.getElementById(id).addEventListener("click", (event) => {
      const control = event.currentTarget;
      control.setAttribute("aria-expanded", String(control.getAttribute("aria-expanded") !== "true"));
    });
</script>`;

async function withPage(run) {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const page = await browser.newPage();
    await page.route("http://sound.test/**", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/") return route.fulfill({ status: 200, contentType: "text/html", body: PAGE });
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: "text/javascript", body: fs.readFileSync(file) });
    });
    await page.goto("http://sound.test/");
    return await run(page);
  } finally {
    await browser.close();
  }
}

const start = (page, instrumentLab) =>
  page.evaluate(async (instrumentLab) => {
    const { createSiteSound } = await import("/assets/js/sound/site.mjs");
    window.audio = new AudioContext();
    const site = createSiteSound({ instrumentLab, audioContext: window.audio });
    window.site = site;
    return site.start();
  }, instrumentLab);
const settle = (page) => page.waitForTimeout(70);
const played = (page) => page.evaluate(() => window.site.evidence().played);

test("idle sound downloads stay off a departing page", { skip }, async () => {
  await withPage(async (page) => {
    const result = await page.evaluate(async () => {
      const requests = [];
      let warm;
      window.requestIdleCallback = (callback) => (warm = callback);
      window.fetch = async (resource, options) => {
        requests.push(options.signal);
        return new Response("");
      };
      await import("/assets/js/site-sound.mjs");
      const counts = [];
      for (const event of ["pageswap", "pagehide", "pageshow"]) {
        window.dispatchEvent(new Event(event));
        warm();
        counts.push(requests.length);
      }
      window.dispatchEvent(new Event("pagehide"));
      return { counts, cancelled: requests.every((signal) => signal.aborted) };
    });
    assert.deepEqual(result.counts.slice(0, 2), [0, 0]);
    assert.ok(result.counts[2] > 0);
    assert.ok(result.cancelled);
  });
});

test("a theme decoded during an audio interruption follows the current Play choice exactly once", { skip }, async () => {
  await withPage(async (page) => {
    await page.route("**/realistic.mp3", async (route) => {
      await page.evaluate(() => window.audio.suspend());
      await route.fallback();
    });
    await page.evaluate(async () => {
      const { createSiteSound } = await import("/assets/js/sound/site.mjs");
      window.audio = new AudioContext();
      window.music = true;
      window.starts = 0;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.starts++;
        return start.apply(this, args);
      };
      window.site = createSiteSound({ audioContext: window.audio, musicEnabled: () => window.music, effectsEnabled: () => false });
      await window.site.start();
    });
    await page.waitForFunction(() => window.site.evidence().coastal.cached.includes("realistic.mp3"), null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => window.starts), 0);
    const resume = () =>
      page.evaluate(async () => {
        const changed = new Promise((resolve) => window.audio.addEventListener("statechange", resolve, { once: true }));
        await window.audio.resume();
        await changed;
        await new Promise(requestAnimationFrame);
        return window.starts;
      });
    assert.equal(await resume(), 1);
    await page.evaluate(() => window.audio.suspend());
    assert.equal(await resume(), 1);
    await page.evaluate(async () => {
      await window.audio.suspend();
      window.music = false;
      window.site.refresh();
    });
    assert.equal(await resume(), 1);
    assert.equal(await page.evaluate(() => window.site.evidence().coastal.theme), null);
  });
});

test("room replies respect quiet controls and motion settings while music keeps playing", { skip }, async () => {
  await withPage(async (page) => {
    await page.evaluate(async () => {
      document.body.insertAdjacentHTML(
        "beforeend",
        `<section data-home-artifact-stage data-desk-mode="3d">
        <div data-home-desk-scene data-scene-state="ready">
          <button data-world-room>Room</button>
          <button data-world-view data-sound="none">Quiet view</button>
          <button data-world-visit-start="boat">Boat</button>
        </div>
      </section>`
      );
      const { createSiteSound } = await import("/assets/js/sound/site.mjs");
      window.fx = false;
      window.site = createSiteSound({ musicEnabled: () => true, effectsEnabled: () => window.fx });
      await window.site.start();
    });
    await page.waitForFunction(() => window.site.evidence().coastal.theme === "realistic");
    const select = async (selector, expected = 0) => {
      await page.click(selector);
      await settle(page);
      const { theme, cues } = await page.evaluate(() => window.site.evidence().coastal);
      assert.equal(theme, "realistic");
      assert.equal(cues.select ?? 0, expected, selector);
    };
    await select("[data-world-room]");
    await page.evaluate(() => {
      window.fx = true;
      window.site.refresh();
      window.siteMotion = { paused: true };
    });
    await select("[data-world-room]");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => (window.siteMotion.paused = false));
    await select("[data-world-room]");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await select("[data-world-view]");
    await select("[data-world-visit-start]");
    await page.click("[data-world-room]");
    await page.waitForFunction(() => window.site.evidence().coastal.cues.select === 1);
    await select("[data-world-room]", 1);
  });
});

test("returning from 3D after a piece ends leaves it quiet until Play", { skip }, async () => {
  await withPage(async (page) => {
    await page.evaluate(async () => {
      document.body.innerHTML = `<section data-home-artifact-stage data-desk-mode="3d">
        <div data-home-desk-scene data-scene-state="ready">Study</div>
      </section>`;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.track = this;
        return start.apply(this, args);
      };
      const { createSiteSound } = await import("/assets/js/sound/site.mjs");
      window.site = createSiteSound({ musicEnabled: () => true, effectsEnabled: () => false });
      await window.site.start();
    });
    const playing = () => page.waitForFunction(() => window.site.evidence().coastal.theme === "realistic");
    await playing();
    // Let the real ended event fire without waiting through the whole recording.
    await page.evaluate(() => window.track.stop());
    await page.waitForFunction(() => window.site.evidence().coastal.theme === null);
    const theme = await page.evaluate(async () => {
      document.querySelector("[data-home-artifact-stage]").dataset.deskMode = "2d";
      // A cached recording can restart in the observer's microtasks before the next frame.
      await new Promise(requestAnimationFrame);
      return window.site.evidence().coastal.theme;
    });
    assert.equal(theme, null);
    await page.evaluate(() => window.site.refresh({ explicitMusic: true }));
    await playing();
  });
});

test("the effects switch and motion pause silence an active reply while its score continues", { skip }, async () => {
  await withPage(async (page) => {
    await page.evaluate(async () => {
      document.body.innerHTML = `<section data-home-artifact-stage data-desk-mode="3d">
        <div data-home-desk-scene data-scene-state="ready"><button data-world-room>Room</button></div>
      </section>`;
      window.fx = true;
      window.stops = [];
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.stop = function (when) {
        window.stops.push({ duration: this.buffer.duration, delay: when - this.context.currentTime });
        return stop.call(this, when);
      };
      const { createSiteSound } = await import("/assets/js/sound/site.mjs");
      window.site = createSiteSound({ musicEnabled: () => true, effectsEnabled: () => window.fx });
      await window.site.start();
    });
    await page.waitForFunction(() => window.site.evidence().coastal.theme === "realistic");
    for (const gate of ["effects", "motion"]) {
      await page.click("[data-world-room]");
      await page.waitForFunction((count) => window.site.evidence().coastal.cues.select === count, gate === "effects" ? 1 : 2);
      const reply = await page.evaluate((gate) => {
        if (gate === "effects") {
          window.fx = false;
          window.site.refresh();
          window.fx = true;
          window.site.refresh();
        } else {
          window.siteMotion = { paused: true };
          window.dispatchEvent(new Event("siteMotionChange"));
        }
        return { theme: window.site.evidence().coastal.theme, stops: window.stops.splice(0) };
      }, gate);
      assert.equal(reply.theme, "realistic");
      assert.equal(reply.stops.length, 1);
      assert.ok(reply.stops[0].duration < 20);
      assert.ok(reply.stops[0].delay > 0 && reply.stops[0].delay <= 0.021);
      if (gate === "effects") await page.waitForTimeout(1500);
    }
  });
});

test("Pause fades the theme with effects disabled, and a quick replay keeps the graph running", { skip }, async () => {
  await withPage(async (page) => {
    await page.evaluate(async () => {
      localStorage.setItem("site-effects", "off");
      const stop = AudioBufferSourceNode.prototype.stop;
      window.stops = [];
      AudioBufferSourceNode.prototype.stop = function (when) {
        window.stops.push(when === undefined ? 0 : when - this.context.currentTime);
        return stop.apply(this, arguments);
      };
      await import("/assets/js/site-sound.mjs");
      await window.siteSound.playMusic();
    });
    const playing = () => page.waitForFunction(() => window.siteSound.evidence().coastal?.theme === "realistic");
    await playing();
    const paused = await page.evaluate(async () => {
      await window.siteSound.pauseMusic();
      return { ...window.siteSound.evidence(), stops: window.stops };
    });
    assert.equal(paused.effectsOn, false);
    assert.equal(paused.musicOn, false);
    assert.equal(paused.coastal.fading, "realistic");
    assert.equal(paused.context, "running");
    assert.equal(paused.stops.length, 1);
    assert.ok(paused.stops[0] > 0.2 && paused.stops[0] < 0.25);
    await page.waitForFunction(() => window.siteSound.evidence().context === "suspended");
    await page.evaluate(() => window.siteSound.playMusic());
    await playing();
    await page.evaluate(async () => {
      await window.siteSound.pauseMusic();
      await window.siteSound.playMusic();
    });
    await playing();
    await page.waitForTimeout(350);
    const replay = await page.evaluate(() => window.siteSound.evidence());
    assert.equal(replay.context, "running");
    assert.equal(replay.coastal.theme, "realistic");
    assert.equal(replay.coastal.fading, null);
  });
});

test("opening, closing and navigating never start a generic button sound", { skip }, async () => {
  await withPage(async (page) => {
    await page.evaluate(() => import("/assets/js/site-sound.mjs"));
    await page.click("#plain");
    await page.waitForFunction(() => window.siteSound.evidence().bound);
    for (const selector of ["#tab", "#opener", "#marked", "#inside", "#record", "#card summary", "#link"]) await page.click(selector);
    await page.press("#plain", "Enter");
    await settle(page);
    const e = await page.evaluate(() => window.siteSound.evidence());
    assert.equal(e.context, "running");
    assert.equal(e.effectsOn, true);
    assert.equal(e.musicOn, false);
    assert.deepEqual(e.gestures.cues, {});
    assert.equal(e.played, 0);
    assert.equal(await page.getAttribute("#opener", "aria-expanded"), "true");
    assert.equal(await page.locator("#card").evaluate((el) => el.open), true);
  });
});

test("a silent control makes no tap in the instrument lab", { skip }, async () => {
  await withPage(async (page) => {
    assert.equal(await start(page, true), true);
    await page.click("#plain");
    await settle(page);
    const afterPlain = await played(page);
    assert.equal(afterPlain, 1, "an ordinary button taps once");
    await page.click("#marked");
    await page.click("#inside");
    await settle(page);
    assert.equal(await played(page), afterPlain, "no tap from a silent control or its children");
  });
});

test("a silent control makes no open or close cue, and an ordinary one makes exactly one", { skip }, async () => {
  await withPage(async (page) => {
    assert.equal(await start(page, true), true);
    await page.click("#opener");
    await settle(page);
    const open = await played(page);
    assert.equal(open, 3, "opening plays the three-note open figure and no tap");
    await page.click("#quiet-opener");
    await page.click("#record");
    await page.click("#quiet-card summary");
    await settle(page);
    assert.equal(await played(page), open, "no open cue from silent openers or a silent details");
    assert.equal(await page.getAttribute("#quiet-opener", "aria-expanded"), "true", "the control itself still works");
    await page.click("#card summary");
    await settle(page);
    assert.equal(await played(page), open + 3, "an ordinary details still opens with its figure");
  });
});

test("Style gives one step per burst, and none while the slider is rubbing", { skip }, async () => {
  await withPage(async (page) => {
    const counts = await page.evaluate(async () => {
      const { createGestureFoley } = await import("/assets/js/sound/gesture-foley.mjs");
      const context = new AudioContext();
      await context.resume();
      // Keep the clock deterministic even when the test host is busy. The
      // voices are built by Chromium but this test does not send them to speakers.
      let time = 0;
      Object.defineProperty(context, "currentTime", { get: () => time });
      const gestures = createGestureFoley({ context, dry: context.createGain() });
      const step = (at) => {
        time = at;
        gestures.play("detent");
        return gestures.evidence().cues.detent;
      };
      const counts = [0, 0.09, 0.22, 0.43, 0.73, 1.14, 1.57].map(step);
      time = 2.2;
      gestures.play("rail");
      counts.push(step(2.21));
      gestures.play("rest");
      counts.push(step(2.7));
      await context.close();
      return counts;
    });
    assert.deepEqual(counts, [1, 1, 1, 1, 1, 1, 2, 2, 3]);
  });
});

test("a muted step and an active pour release from their current sample and stay silent", { skip }, async () => {
  await withPage(async (page) => {
    const checks = await page.evaluate(async () => {
      const { createFoley } = await import("/assets/js/sound/foley.mjs");
      const { createGestureFoley } = await import("/assets/js/sound/gesture-foley.mjs");
      const rate = 48000;
      const cut = 128 * 12;
      const results = [];
      // The two contexts share a seed and a start time. Only one gets muted.
      async function render(kind, mute) {
        const c = new OfflineAudioContext(1, rate / 5, rate);
        const context = new Proxy(c, {
          get(target, key) {
            if (key === "state") return "running";
            const value = target[key];
            return typeof value === "function" ? value.bind(target) : value;
          },
        });
        const graph = { context, dry: c.destination };
        const foley = kind === "pour" ? createGestureFoley(graph) : createFoley(graph);
        await foley.prepare?.();
        const random = Math.random;
        try {
          Math.random = () => 0.18;
          foley.play(kind, 0.86);
        } finally {
          Math.random = random;
        }
        const stopped = c.suspend(cut / rate);
        const out = c.startRendering();
        await stopped;
        if (mute) foley.quiet();
        await c.resume();
        return (await out).getChannelData(0);
      }
      for (const kind of ["wade", "pour"]) {
        const ref = await render(kind, false),
          muted = await render(kind, true);
        let before = 0,
          during = 0,
          after = 0;
        for (let i = 0; i < ref.length; i++) {
          if (i < cut) before = Math.max(before, Math.abs(ref[i] - muted[i]));
          else if (i >= cut + 0.02 * rate) after = Math.max(after, Math.abs(muted[i]));
          else during = Math.max(during, Math.abs(muted[i]));
        }
        results.push({ kind, before, during, after, jump: Math.abs(ref[cut] - muted[cut]) });
      }
      return results;
    });
    for (const { kind, before, during, after, jump } of checks) {
      assert.equal(before, 0, kind);
      assert.ok(during > 0.001, kind);
      assert.ok(jump < 0.0001, kind);
      assert.equal(after, 0, kind);
    }
  });
});
