import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const modules = readdirSync(new URL("../assets/js/", import.meta.url), { recursive: true })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith(".mjs") && !file.startsWith("vendor/"));
const mapped = read("_includes/head.liquid")
  .match(/scene_imports = '([^']+)'/)[1]
  .split(",");
// A background worker cannot use the page's import map, so these keep one hand-written label.
const workers = new Set(["colliders"]);

test("each mapped scene module has one address, made from its contents", () => {
  // A hand-written label skips the map: the page fetches a second copy, or a returning visitor keeps the old one.
  const addresses = new Map(mapped.map((name) => [name, new Map()]));
  for (const file of modules)
    for (const [, name, label = ""] of read(`assets/js/${file}`).matchAll(/["'`][^"'`\s]*?\/([\w-]+)\.mjs(\?v=[^"'`]*)?["'`]/g))
      addresses.get(name)?.set(label, [...(addresses.get(name).get(label) || []), file]);
  assert.ok(mapped.length > 10 && [...addresses.values()].some((found) => found.size), "the map and its imports were read");
  for (const [name, found] of addresses) {
    const seen = `${name}: ${JSON.stringify([...found])}`;
    assert.ok(found.size <= 1, `one address each, not ${seen}`);
    if (!workers.has(name)) assert.deepEqual([...found.keys()].filter(Boolean), [], `the map already versions ${seen}`);
  }
});
