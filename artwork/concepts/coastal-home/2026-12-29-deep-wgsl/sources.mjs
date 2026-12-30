// From the final site root. Verify the two fragment bodies and reconstruct
// the older capture entirely in WORK. No files in the serving tree change.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const work = process.env.WORK,
  crest = process.env.CREST;
const scene = "assets/js/home-scene";
const read = (k) => fs.readFileSync(k, "utf8").replaceAll("\r\n", "\n");
const load = (k) => import(pathToFileURL(path.resolve(k)).href);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const { POOL_EXTENT, POOL_BED } = await load(path.join(scene, "pool-bed.mjs"));
assert.equal(POOL_EXTENT, 1.18);
const shader = read(path.join(scene, "coastal-surf-material.mjs"));
function fragment(body) {
  const start = body.indexOf("bool westPool=");
  const end = body.indexOf(";", body.indexOf(".21*glint+.11*skim", start));
  assert(start >= 0 && end > start);
  return (
    body
      .slice(start, end + 1)
      .replaceAll("\\n", "\n")
      .replace(/\$\{[\w$]+\}/, "1.18") + "\n"
  );
}
const sources = JSON.parse(read(new URL("sources.json", import.meta.url)));
assert.equal(fragment(shader), sources.final.fragment);
for (const [key, cap] of [
  ["crest", 31],
  ["final", 78],
]) {
  const bed = Uint8Array.from(POOL_BED, (c) => Math.min(cap, c.charCodeAt(0) - 48));
  assert.equal(hash(bed), sources[key].depthSHA256);
  assert.equal(hash(sources[key].fragment), sources[key].fragmentSHA256);
  console.log(key, "GLSL and 8192 depths checked.");
  if (key === "crest" && process.argv.includes("--crest")) {
    const out = path.join(work, "original");
    fs.mkdirSync(out);
    const write = (f, s) => fs.writeFileSync(path.join(out, f), s);
    const original = shader.replace("pool-film-v2", "pool-film-v1");
    const a = original.indexOf("bool westPool="),
      b = original.indexOf(";", original.indexOf(".21*glint+.11*skim", a));
    const body = original.slice(0, a) + sources.crest.fragment.trimEnd() + original.slice(b + 1);
    assert.equal(fragment(body), sources.crest.fragment);
    write("coastal-surf-material.mjs", body);
    write(
      "pool-bed.mjs",
      "export const POOL_EXTENT=1.18,POOL_BED=" + JSON.stringify([...bed].map((n) => String.fromCharCode(n + 48)).join("")) + ";\n"
    );
    const relocate = (s) => s.replace('"assets/js/home-scene/pool-bed.mjs"', JSON.stringify(path.join(out, "pool-bed.mjs")));
    for (const file of ["geometry.mjs", "replay.mjs"]) {
      const text = read(path.join(crest, file));
      assert.notEqual(text, relocate(text));
      write(file, relocate(text));
    }
    const script = read(path.join(work, "still.cjs"));
    const before = "await p.clock.setFixedTime(";
    assert.equal(script.split(before).length, 2);
    const route =
      "await p.route(/\\/(?:coastal-surf-material|pool-bed)\\.mjs(?:\\?|$)/,r=>r.fulfill({contentType:'text/javascript',path:path.join(__dirname,'original',path.basename(new URL(r.request().url()).pathname))}));\n";
    fs.writeFileSync(
      path.join(work, "crest-still.cjs"),
      script.replace(before, () => route + before)
    );
  }
}
