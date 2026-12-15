// Generate the three default examples outside the site and verify the teaching controls.
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const { join, resolve } = require("node:path");
const { mkdirSync, readFileSync } = require("node:fs");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");

const destination = resolve(__dirname, "../../../../.jekyll-cache/visual-qa/splat-lab");
mkdirSync(destination, { recursive: true });
function verify(file) {
  const bytes = readFileSync(file);
  const start = bytes.indexOf("end_header\n") + 11;
  assert(start > 10);
  const header = bytes.subarray(0, start).toString("ascii");
  assert(header.startsWith("ply\nformat binary_little_endian 1.0\n"));
  assert.deepEqual(
    header
      .split("\n")
      .filter((s) => s.startsWith("element "))
      .map((s) => s.split(" ")[1]),
    ["vertex"]
  );
  assert.equal(
    [...header.matchAll(/^property float (\S+)$/gm)].map((m) => m[1]).join(" "),
    "x y z nx ny nz f_dc_0 f_dc_1 f_dc_2 opacity scale_0 scale_1 scale_2 rot_0 rot_1 rot_2 rot_3"
  );
  const count = Number(
    bytes
      .subarray(0, start)
      .toString()
      .match(/element vertex (\d+)/)[1]
  );
  assert.equal(bytes.length - start, count * 17 * 4);
  let min = Infinity,
    max = -Infinity,
    rim = 0,
    top = 0;
  const lantern = file === join(destination, "lantern.ply");
  for (let i = 0; i < count; i++) {
    const row = Array.from({ length: 17 }, (_, j) => bytes.readFloatLE(start + (17 * i + j) * 4));
    assert(row.every(Number.isFinite));
    assert(Math.abs(Math.hypot(...row.slice(13)) - 1) < 1e-5);
    assert(row.slice(10, 13).every((v) => Math.exp(v) > 0 && Math.exp(v) < 0.11));
    assert(row.slice(6, 9).every((v) => Math.abs(v * 0.28209479177387814) <= 0.500001));
    assert(row[9] > 0 && row[9] < 6);
    min = Math.min(min, -row[1]);
    max = Math.max(max, -row[1]);
    if (lantern) {
      const y = -row[1],
        radius = Math.hypot(row[0], row[2]);
      if (y < -0.155) assert(radius > 0.0249, "A centre blocks the 50 mm opening");
      if (Math.abs(y + 0.16) < 1e-5 && Math.abs(radius - 0.027) < 1e-5) rim++;
      if (Math.abs(y - 0.16) < 1e-5 && radius < 0.004) top++;
    }
  }
  if (lantern) assert.deepEqual([rim, top], [134, 22]);
  if (count > 1) {
    const containsOrb = file.endsWith("orb.ply");
    const onlyOrb = file === join(destination, "orb.ply");
    const bottom = containsOrb ? -0.085 - 0.093 * Math.cos(Math.PI / 68) : -0.16;
    assert(Math.abs(min - bottom) < 1e-5 && Math.abs(max - (onlyOrb ? -0.17 - bottom : 0.595)) < 1e-5);
  }
  return count;
}
(async () => {
  const browser = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1290, height: 840 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith("file:") && !r.url().startsWith("blob:")) errors.push(r.url());
    });
    page.setDefaultTimeout(15000);
    const frame = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
    const snap = async (key) => {
      await frame();
      await page.screenshot({ path: join(destination, key + ".png"), fullPage: true });
    };
    await page.goto(pathToFileURL(join(__dirname, "lab.html")).href);
    const canvas = page.locator("canvas");
    const pixels = async () => {
      await frame();
      return canvas.screenshot();
    };
    const counts = [];
    for (const [i, label] of ["Splat", "Lantern", "Pair"].entries()) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await snap(label);
      const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#export").click()]);
      const file = join(destination, download.suggestedFilename());
      await download.saveAs(file);
      counts.push(verify(file));
      const image = await pixels();
      await canvas.press("ArrowRight");
      assert(!image.equals(await pixels()));
      await canvas.press("Home");
      assert(image.equals(await pixels()));
      await page.locator("#spread").press("Home");
      assert(!image.equals(await pixels()));
      await page.locator("#reset").click();
      assert(image.equals(await pixels()));
      if (i === 1) {
        // After a viewport round trip Chromium can snap the four overlaid HTML
        // labels differently. Compare the complete drawing itself on reset.
        const drawing = () => canvas.evaluate((c) => c.toDataURL());
        const outside = await drawing();
        const at = (name) => page.locator('[data-view="' + name + '"]');
        const sample = async (y) => {
          const { width, height, data } = PNG.sync.read(await pixels());
          const pos = 4 * (Math.floor(y * height) * width + Math.floor(width / 2));
          return Array.from(data.subarray(pos, pos + 3));
        };
        await at("below").click();
        await snap("below");
        const marked = await sample(0.645);
        await page.locator("#inside").uncheck();
        const plain = await sample(0.645);
        assert(marked[2] > marked[0] + 60 && plain[0] > plain[2] + 25, "Interior marker is missing or baked in");
        await at("section").click();
        await snap("section");
        const beam = await sample(0.85);
        await page.locator("#cap").check();
        const blocked = await sample(0.85);
        assert(beam[0] > blocked[0] + 25, "Closing the base must stop the direct ray");
        const [copy] = await Promise.all([page.waitForEvent("download"), page.locator("#export").click()]);
        assert(readFileSync(await copy.path()).equals(readFileSync(file)), "Section changed the PLY");
        await copy.delete();
        for (const [width, height] of [
          [390, 1000],
          [768, 1024],
          [1280, 800],
          [1440, 1000],
        ]) {
          await page.setViewportSize({ width, height });
          await snap("closed-" + width);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await page.setViewportSize({ width: 1290, height: 840 });
        await page.locator("#reset").click();
        await frame();
        assert((await drawing()) === outside, "Reset failed to restore the entire outside view");
        assert.equal(await at("outside").getAttribute("aria-pressed"), "true");
        assert.equal(await page.locator("#mode").textContent(), "Depth sorted");
        assert.equal(await page.locator("#pose").textContent(), "0° orbit  ·  -16° tilt");
      }
      if (i === 2) {
        const [orb] = await Promise.all([page.waitForEvent("download"), page.locator("#orb").click()]);
        const separate = join(destination, "orb.ply");
        await orb.saveAs(separate);
        assert.equal(verify(separate) + counts[1], counts[2]);
        const records = (path) => {
          const bytes = readFileSync(path);
          return bytes.subarray(bytes.indexOf("end_header\n") + 11);
        };
        assert.deepEqual(Buffer.concat([records(join(destination, "lantern.ply")), records(separate)]), records(file));
        await page.locator("#bad").check();
        assert(!image.equals(await pixels()));
        await snap("wrong-order");
        await page.locator("#bad").uncheck();
        await page.locator("#arc").press("End");
        assert(!image.equals(await pixels()));
        await snap("front");
        await page.setViewportSize({ width: 390, height: 940 });
        await snap("phone");
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
    }
    assert.deepEqual(counts, [1, 8266, 9736]);
    assert.deepEqual(errors, []);
    console.log("Passed controls, PLY records, offline requests and phone width", counts);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
