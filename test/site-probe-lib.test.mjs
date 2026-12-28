// The pure helpers behind the page-speed probes (bin/site_probe_lib.cjs): which frame a filmstrip shows at
// a moment, when a picture counts as blank or settled, and how stylesheet bytes are sorted into families.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("../bin/site_probe_lib.cjs");
const { resolveFile, GZIP } = require("../bin/pages_like_server.cjs");

function picture(width, height, paint) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b] = paint(x, y);
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  return { data, width, height };
}

test("a filmstrip tick shows the newest frame that had been drawn by then", () => {
  const frames = [{ t: 250 }, { t: -40 }, { t: 900 }, { t: 100 }];
  assert.deepEqual(lib.framesAtTicks(frames, [0, 100, 200, 300, 899, 900, 3000]), [1, 3, 3, 0, 0, 2, 2]);
  assert.deepEqual(lib.framesAtTicks([{ t: 120 }], [0, 100, 200]), [-1, -1, 0], "no frame before the first one");
});

test("the opening separates ticks before capture from observed blank samples", () => {
  const waiting = { tick: 0, frame: -1, blank: null };
  const white = { tick: 100, frame: 0, blank: true };
  const ink = { tick: 200, frame: 1, blank: false };
  assert.deepEqual(lib.openingSamples([waiting, white, ink], 300), { firstPicture: 200, unobserved: 1, blankFrames: 1 });
  assert.deepEqual(lib.openingSamples([waiting], 300), { firstPicture: null, unobserved: 1, blankFrames: null });
  assert.deepEqual(lib.openingSamples([ink, { ...white, tick: 400 }], 300), { firstPicture: 200, unobserved: 0, blankFrames: 0 });
});

test("a flat picture is blank, and one with content is not", () => {
  const white = picture(40, 30, () => [255, 255, 255]);
  const nearWhite = picture(40, 30, (x) => [252 + (x % 3), 253, 251]);
  const half = picture(40, 30, (x) => (x < 20 ? [255, 255, 255] : [20, 30, 40]));
  const cursor = picture(200, 200, (x, y) => (x < 4 && y < 4 ? [0, 0, 0] : [250, 248, 244]));
  assert.equal(lib.flatShare(white), 1);
  assert.ok(lib.flatShare(nearWhite) >= 0.995, "compression noise on a flat page still reads as blank");
  assert.ok(lib.flatShare(half) < 0.6);
  assert.ok(lib.flatShare(cursor) >= 0.995, "a 4 px mark on an empty page is still a blank page");
});

test("changed share counts the pixels that moved, and settling needs the picture to stay", () => {
  const a = picture(40, 30, () => [255, 255, 255]);
  const b = picture(40, 30, (x) => (x < 10 ? [0, 0, 0] : [255, 255, 255]));
  assert.equal(lib.changedShare(a, a), 0);
  assert.equal(lib.changedShare(a, b), 0.25);
  assert.equal(
    lib.changedShare(
      a,
      picture(20, 30, () => [255, 255, 255])
    ),
    1,
    "different sizes never match"
  );
  assert.equal(lib.settledIndex([1, 0.6, 0.05, 0.3, 0.08, 0.02, 0]), 4, "an early quiet moment that is broken again does not count");
  assert.equal(lib.settledIndex([1, 0.9, 0.5]), -1);
  assert.equal(lib.settledIndex([0.01, 0]), 0);
});

test("ranges merge, and the complement is what no range covers", () => {
  assert.deepEqual(
    lib.unionRanges([
      { start: 10, end: 20 },
      { start: 0, end: 5 },
      { start: 18, end: 30 },
      { start: 30, end: 31 },
    ]),
    [
      { start: 0, end: 5 },
      { start: 10, end: 31 },
    ]
  );
  assert.deepEqual(lib.complementRanges([{ start: 2, end: 4 }], 10), [
    { start: 0, end: 2 },
    { start: 4, end: 10 },
  ]);
  assert.deepEqual(lib.complementRanges([], 3), [{ start: 0, end: 3 }]);
});

test("a rule's family is read from its selector", () => {
  assert.equal(lib.ruleFamily(".home-hero__title"), "home");
  assert.equal(lib.ruleFamily("html[data-theme=dark] .post_content a:hover"), "post");
  assert.equal(lib.ruleFamily("ninja-keys"), "(elements)");
  assert.equal(lib.ruleFamily("[data-art-style=pencil] canvas"), "[data-art-style]");
  assert.equal(lib.ruleFamily(":root"), "(root, html, body)");
  assert.equal(lib.ruleFamily("@font-face"), "(font-face)");
  assert.equal(lib.ruleFamily("0%, 50%"), "(keyframes)");
  assert.equal(lib.ruleFamily("to"), "(keyframes)");
  assert.equal(lib.ruleFamily("table td"), "(elements)");
});

test("stylesheet bytes are split by family and by use, and every byte is counted once", () => {
  const css =
    '@charset "UTF-8";/* note */.home-a{color:red}.post-b{margin:0}@media (min-width:600px){.home-c{top:0}.cv-d{left:0}}@keyframes spin{from{opacity:0}to{opacity:1}}:root{--x:1}';
  const start = css.indexOf(".home-a");
  const used = [
    { start, end: start + ".home-a{color:red}".length },
    { start: css.indexOf(".cv-d"), end: css.indexOf(".cv-d") + ".cv-d{left:0}".length },
  ];
  const out = lib.familiesByUse(css, used);
  assert.equal(out.used.get("home"), ".home-a{color:red}".length, "the first rule keeps its leading dot");
  assert.equal(out.used.get("cv"), ".cv-d{left:0}".length);
  assert.equal(out.unused.get("home"), ".home-c{top:0}".length);
  assert.equal(out.unused.get("post"), ".post-b{margin:0}".length);
  assert.equal(out.unused.get("(keyframes)"), "from{opacity:0}to{opacity:1}".length);
  assert.equal(out.unused.get("(root, html, body)"), ":root{--x:1}".length);
  assert.equal(out.usedBytes + out.unusedBytes, Buffer.byteLength(css));
  assert.ok(out.unused.get("(wrappers)") > 0, "the at-rule lines, the comment and @charset are wrappers");
});

test("Chromium gets a WebGL flag on the systems that need one", () => {
  assert.deepEqual(lib.launchArgs("hardware", "darwin"), ["--use-angle=metal"]);
  assert.deepEqual(lib.launchArgs("hardware", "win32"), ["--use-angle=d3d11", "--ignore-gpu-blocklist"]);
  assert.deepEqual(lib.launchArgs("hardware", "linux"), []);
  assert.ok(lib.launchArgs("software", "darwin").includes("--enable-unsafe-swiftshader"));
  assert.deepEqual(lib.launchArgs("none", "darwin"), []);
  assert.deepEqual(lib.launchArgs("none", "win32"), []);
  assert.deepEqual(lib.parseArgs(["--runs=3", "--plain", "--base=https://a/b?c=d"]), { runs: "3", plain: true, base: "https://a/b?c=d" });
  assert.equal(lib.median([5, 1, 9]), 5);
  assert.equal(lib.median([4, 2]), 3);
  assert.equal(lib.median([]), null);
});

test("the Pages-like server maps paths as GitHub Pages does and never leaves its folder", () => {
  const root = new URL("./fixtures", import.meta.url).pathname;
  assert.equal(resolveFile(root, "/../package.json"), null);
  assert.equal(resolveFile(root, "/%2e%2e/package.json"), null);
  assert.equal(resolveFile(root, "/%E0%A4%A"), null, "a broken escape is a miss, not a crash");
  assert.equal(resolveFile(root, "/no-such-file.css"), null);
  assert.ok(GZIP.has(".glb") && GZIP.has(".mjs") && !GZIP.has(".woff2") && !GZIP.has(".webp"), "as measured on the live site");
});

test("every page the probes visit is a public route", async () => {
  const { readFileSync } = await import("node:fs");
  const routes = readFileSync(new URL("./visual/public-routes.js", import.meta.url), "utf8");
  for (const [id, route] of Object.entries(lib.ROUTES))
    assert.ok(routes.includes(`path: "${route.path}"`), `${id}: ${route.path} is not in test/visual/public-routes.js`);
});
