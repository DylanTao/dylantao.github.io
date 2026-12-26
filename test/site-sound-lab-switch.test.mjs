import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright";

const skip = existsSync(chromium.executablePath()) ? false : "Chromium is not installed (npx playwright install chromium)";

test("sound lab retries a failed record and only plays the latest comparison", { skip, timeout: 30000 }, async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Serve just the lab, including the real graph and recording, without a Jekyll server.
    const markup = readFileSync(new URL("../_pages/sound-lab.md", import.meta.url), "utf8");
    const lab = markup.slice(markup.indexOf('<div class="sound-lab"'), markup.indexOf('<script type="module"'));
    let requests = 0;
    await page.route("http://sound.test/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/")
        return route.fulfill({ contentType: "text/html", body: lab + '<script type="module" src="/assets/js/sound/sound-lab-page.mjs"></script>' });
      if (/^\/assets\/js\/sound\/[\w-]+\.mjs$/.test(path))
        return route.fulfill({ contentType: "text/javascript", body: readFileSync(new URL(".." + path, import.meta.url)) });
      if (path.endsWith("/a-tugboat-for-two.mp3")) {
        requests++;
        if (requests === 1) return route.fulfill({ status: 503, body: "" });
        return route.fulfill({
          contentType: "audio/mpeg",
          body: readFileSync(new URL("../assets/audio/desk-records/a-tugboat-for-two.mp3", import.meta.url)),
        });
      }
      return route.abort();
    });
    await page.addInitScript(() => {
      // Pause after decoding so a switch races the same pending promise on every machine.
      const decode = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = async function (bytes) {
        const buffer = await decode.call(this, bytes);
        await new Promise((resolve) => (window.finishDecode = resolve));
        return buffer;
      };
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      const connect = AudioBufferSourceNode.prototype.connect;
      const ramp = AudioParam.prototype.linearRampToValueAtTime;
      window.records = [];
      window.loops = [];
      AudioBufferSourceNode.prototype.connect = function (destination, ...args) {
        if (destination.gain) this.level = destination.gain;
        return connect.call(this, destination, ...args);
      };
      AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
        (this.ramps ??= []).push(value);
        return ramp.call(this, value, time);
      };
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (args[1] === 14) window.records.push(this);
        if (this.loop) window.loops.push(this);
        this.stops = [];
        return start.apply(this, args);
      };
      AudioBufferSourceNode.prototype.stop = function (when) {
        this.stops.push(when);
        return stop.call(this, when);
      };
    });
    await page.goto("http://sound.test/");
    const press = (name) => page.getByRole("button", { name, exact: true }).click();
    const before = "Before: Record start and stop";
    const after = "After: Record start and stop";
    assert.equal(requests, 0);
    await press(before);
    await page.getByRole("status").filter({ hasText: "Try again" }).waitFor();
    await press(before);
    await page.waitForFunction(() => Boolean(window.finishDecode));
    await press(after);
    await page.evaluate(() => window.finishDecode());
    await page.waitForFunction(() => window.records.length);
    assert.equal(requests, 2);
    assert.deepEqual(await page.evaluate(() => window.records.map((source) => source.level.ramps)), [[1, 0]], "only After starts, with both fades");
    assert.equal(await page.getByRole("status").filter({ hasText: "Try again" }).count(), 0);

    await press("Before: Pour");
    await page.waitForFunction(() => window.loops.length);
    const stops = await page.evaluate(() => window.records[0].stops);
    assert.equal(stops.length, 2);
    assert.ok(stops[1] < stops[0], "the old record stops before its original end");
    await press("After: Style step");
    const extensions = await page.evaluate(() => window.loops[0].stops.length);
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.loops[0].stops.length), extensions, "the pour is no longer refreshed");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
