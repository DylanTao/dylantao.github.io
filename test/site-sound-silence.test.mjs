// Rule 1 and rule 4 of the December 7 restraint pass (assets/js/sound/gesture-foley.mjs): a control
// marked data-sound="none", or inside one, makes no press latch, no tap and no open or close cue; and
// a click the recorded score answers with a motif makes no latch as well. Runs the real modules in a
// headless Chromium page served from the working tree, so the DOM and Web Audio are the browser's own.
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
// A press schedules its latch on the next task, and gesture-foley.mjs drops a second cue of the same
// kind within 45 ms of audio time. When the PC is busy the audio clock can fall behind the page's,
// so 30 ms of page time alone let the next press land inside that window and lose a real latch.
// Settle on both clocks: 30 ms of page time and 60 ms of audio time.
const settle = (page) =>
  page.evaluate(async () => {
    const from = window.audio.currentTime;
    await new Promise((resolve) => setTimeout(resolve, 30));
    while (window.audio.state === "running" && window.audio.currentTime - from < 0.06) await new Promise((resolve) => setTimeout(resolve, 5));
  });
const latches = (page) => page.evaluate(() => window.site.evidence().gestures?.cues.latch ?? 0);
const played = (page) => page.evaluate(() => window.site.evidence().played);

test("a silent control makes no press latch; an ordinary button still does", { skip }, async () => {
  await withPage(async (page) => {
    assert.equal(await start(page, false), true);
    const press = async (id) => {
      await page.evaluate((id) => window.site.press(document.getElementById(id)), id);
      await settle(page);
      return latches(page);
    };
    assert.equal(await press("plain"), 1, "an ordinary button latches");
    assert.equal(await press("marked"), 1, "data-sound=none set by script");
    assert.equal(await press("inside"), 1, "inside a data-sound=none group");
    assert.equal(await press("record"), 1, "the vinyl opener is a music control");
    assert.equal(await press("plain"), 2);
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

test("a click the score answers with a motif makes no latch", { skip }, async () => {
  await withPage(async (page) => {
    assert.equal(await start(page, false), true);
    const count = await page.evaluate(async () => {
      const button = document.getElementById("plain");
      // Stands in for the coastal listener that runs after press() within the same click.
      window.site.press(button);
      window.site.answered();
      await new Promise((resolve) => setTimeout(resolve, 30));
      return window.site.evidence().gestures?.cues.latch ?? 0;
    });
    assert.equal(count, 0);
  });
});
