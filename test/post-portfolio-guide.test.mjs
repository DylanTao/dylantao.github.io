import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanUsername, readTicks, writeTicks, CHECK_STORAGE_KEY, USERNAME_PLACEHOLDER } from "../assets/js/post-portfolio-guide.mjs";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map,
  };
}

test("a typed username becomes a GitHub address part", () => {
  assert.equal(cleanUsername("Sirui Tao"), "siruitao");
  assert.equal(cleanUsername("--ada--lovelace"), "ada-lovelace");
  assert.equal(cleanUsername("a".repeat(50)).length, 39);
  assert.equal(cleanUsername("<script>"), "script");
  assert.equal(cleanUsername(undefined), "");
  assert.equal(USERNAME_PLACEHOLDER, "your-username");
});

test("checklist ticks round-trip through storage and clear to nothing", () => {
  const storage = memoryStorage();
  assert.deepEqual(readTicks(storage), []);
  writeTicks(storage, ["agent", "repo"]);
  assert.deepEqual(readTicks(storage), ["agent", "repo"]);
  writeTicks(storage, []);
  assert.equal(storage.map.has(CHECK_STORAGE_KEY), false);
});

test("bad or blocked storage never throws", () => {
  const storage = memoryStorage();
  storage.setItem(CHECK_STORAGE_KEY, "{not json");
  assert.deepEqual(readTicks(storage), []);
  storage.setItem(CHECK_STORAGE_KEY, JSON.stringify([1, "page", null]));
  assert.deepEqual(readTicks(storage), ["page"]);
  const blocked = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(readTicks(blocked), []);
  assert.doesNotThrow(() => writeTicks(blocked, ["agent"]));
  assert.deepEqual(readTicks(null), []);
});

test("the post's figures keep their hooks and say what stays private", () => {
  const post = readFileSync(new URL("../_posts/2026-12-07-build-your-portfolio-website.md", import.meta.url), "utf8");
  for (const hook of ["data-pg-builder", "data-pg-username", "data-pg-depths", "data-pg-checklist", "data-pg-prompt", "post-portfolio-guide.mjs"]) {
    assert.ok(post.includes(hook), `missing ${hook}`);
  }
  assert.match(post, /Nothing is sent anywhere/);
  assert.match(post, /kept in this browser only/);
  assert.match(post, /December 7, 2026/);
  // Steps and depths are radio buttons, so they work by keyboard and without the module.
  assert.equal((post.match(/name="pg-step"/g) || []).length, 4);
  assert.equal((post.match(/name="pg-depth"/g) || []).length, 3);
});
