// Generate the three default examples outside the site and verify the teaching controls.
const { chromium } = require("playwright");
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
    max = -Infinity;
  for (let i = 0; i < count; i++) {
    const row = Array.from({ length: 17 }, (_, j) => bytes.readFloatLE(start + (17 * i + j) * 4));
    assert(row.every(Number.isFinite));
    assert(Math.abs(Math.hypot(...row.slice(13)) - 1) < 1e-5);
    assert(row.slice(10, 13).every((v) => Math.exp(v) > 0 && Math.exp(v) < 0.11));
    assert(row.slice(6, 9).every((v) => Math.abs(v * 0.28209479177387814) <= 0.500001));
    assert(row[9] > 0 && row[9] < 6);
    min = Math.min(min, -row[1]);
    max = Math.max(max, -row[1]);
  }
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
    page.setDefaultTimeout(9500);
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
    assert.equal(counts[0], 1);
    assert(counts[2] > counts[1] && counts[1] > 1000);
    assert.deepEqual(errors, []);
    console.log("Passed controls, PLY records, offline requests and phone width", counts);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
