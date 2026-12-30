import { diagnose } from "./diagnosis.mjs";
import { buildDay } from "./day.mjs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

import path from "node:path";
import assert from "node:assert/strict";
const { atmosphereSkyGLSL, atmosphereConstantsGLSL } = await import(pathToFileURL(path.resolve("assets/js/home-scene/atmosphere.mjs")));
const glsl = "#define ATMO_FAR_FIELD\n#define texture2D texture\n" + atmosphereConstantsGLSL + atmosphereSkyGLSL;
const require = createRequire(import.meta.url);
import { shaders } from "./stage.mjs";
const phase = Number(process.argv[2] ?? 4);
assert([4, 5].includes(phase));
const { dome, cover } = shaders(phase);
const { geometry, ...payload } = await buildDay(phase);
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage();
  const errors = [],
    base = "http://127.0.0.1/";
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.route("**/*", (r) => {
    const name = r.request().url().slice(base.length);
    if (!name) return r.fulfill({ body: '<!doctype html><link rel="icon" href="data:,">', contentType: "text/html" });
    if (Object.hasOwn(payload, name)) return r.fulfill({ body: Buffer.from(payload[name].buffer), contentType: "application/octet-stream" });
    return r.abort();
  });
  await page.goto(base);
  const result = await page.evaluate(diagnose, { dome, cover, glsl });
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
