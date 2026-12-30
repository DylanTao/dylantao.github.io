// CPU-only fixture. Both --code paths exit before starting Chromium or creating files.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const path = require("node:path");
const addStone = require("./more-stone.cjs");
const env = { ...process.env, CLIFF_VARIANT: "first", CLIFF_WIDTH: "1280" };
for (const [name, call, view] of [
  ["main-cliff/main-cliff.cjs", "v,facing", "u.view"],
  ["lit-cliff/lit-shadow.cjs", "v,front", "scene.view"],
]) {
  const app = "artwork/concepts/coastal-home/2026-12-30-" + name;
  const placeholder = path.resolve("..", "unused-cli-placeholder");
  const raw = execFileSync(process.execPath, [app, placeholder, "--code"], { env, encoding: "utf8" }).replaceAll("\r\n", "\n");
  const shader = addStone(raw);
  const expected = raw.replace("sandstone(" + call + ")", "cliffFinish(" + call + ")");
  assert(shader.startsWith(expected));
  const added = shader.slice(expected.length);
  for (const token of [
    "if(u.flags.x>=0.){return sandstone(v,front);}",
    "vec4f(normal,0.)*" + view,
    "height=fade*lime.height",
    "stoneNoise(p*32.)",
    "dpdx(v.eye)",
    "dpdy(v.eye)",
  ])
    assert(added.includes(token), token);
  assert(!/worldToView|\bgrain\(|\bstone\(/.test(added));
  assert.throws(() => addStone(shader));
  const names = [...shader.matchAll(/\bfn (\w+)\(/g)].map((m) => m[1]);
  assert.equal(names.length, new Set(names).size);
  console.log(name, createHash("sha256").update(shader.trimEnd()).digest("hex"));
}
