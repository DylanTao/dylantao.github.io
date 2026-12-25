// Run the existing offline teaching fixture in one Chromium worker.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { readFileSync, mkdirSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const out = resolve(__dirname, "../../../../.jekyll-cache/visual-qa/lantern-roundtrip");
const fixture = resolve(__dirname, "../2026-12-14-splats/lab.html");
const fixtures = ["lantern", "orb", "lantern-and-orb"];
async function prepare() {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(fixture).href);
    for (const [i, name] of fixtures.entries()) {
      await page.evaluate((i) => select(i ? 2 : 1), i);
      assert.equal(await page.locator("#arc").inputValue(), "34");
      const [download] = await Promise.all([page.waitForEvent("download"), page.locator(i === 1 ? "#orb" : "#export").click()]);
      assert.equal(download.suggestedFilename(), name + ".ply");
      await download.saveAs(join(out, name + ".ply"));
    }
  } finally {
    await browser.close();
  }
  for (const name of fixtures) execFileSync(process.env.SPZ_DRIVER || join(out, "roundtrip"), [join(out, name)], { stdio: "inherit" });
  const payload = (name) => {
    const bytes = readFileSync(join(out, name + ".ply"));
    assert.match(bytes.subarray(0, 60).toString(), /format binary_little_endian/);
    return bytes.subarray(bytes.indexOf("end_header\n") + 11);
  };
  for (const suffix of ["", "-decoded"]) {
    const parts = fixtures.map((name) => payload(name + suffix));
    assert.deepEqual(
      parts.map((p) => p.length / 68),
      [8266, 1470, 9736]
    );
    assert(Buffer.concat(parts.slice(0, 2)).equals(parts[2]), "The pair must preserve all attributes of both separate objects");
  }
}
prepare().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
