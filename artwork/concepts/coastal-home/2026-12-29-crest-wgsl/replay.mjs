// Run in a fresh WORK after the original film harness's capture.cjs, still.cjs and prepare.cjs.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import "./geometry.mjs";
const { POOL_EXTENT } = await import(pathToFileURL(path.resolve("assets/js/home-scene/pool-bed.mjs")).href);
const root = process.env.WORK;
const driver = path.join(root, "run-film.cjs");
const film = path.join(root, "film-material.wgsl");
const source = fs.readFileSync(film, "utf8");
const old = "let uvBed=offset/(rim.zw-.06);";
assert.equal(source.split(old).length, 2);
const run = (name) => execFileSync(process.execPath, [driver, name], { stdio: "inherit" });
run("stale");
try {
  fs.writeFileSync(film, source.replace(old, "let uvBed=offset/((rim.zw-.06)*" + POOL_EXTENT + ");"));
  run("crest");
} finally {
  fs.writeFileSync(film, source);
}
