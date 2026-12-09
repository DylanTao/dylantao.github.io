// A reader sees one reading time per post (December 8, 2026). The post header, the blog index rows, the
// Start here card, the deck cards, a series' sum and the read-next link each print "min read"; this
// fails if any of them computes its own number instead of printing read_minutes through
// _includes/read_time.liquid, so two places can never print different minutes for the same post.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const templateDirs = ["_layouts", "_includes", "_pages"];

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(liquid|md|html)$/.test(name) ? [path] : [];
  });
}

const templates = templateDirs.flatMap((dir) => files(join(root, dir)));

test("every place that prints minutes takes them from read_time.liquid", () => {
  const printers = templates.filter((path) => /min read/.test(readFileSync(path, "utf8")));
  assert.ok(printers.length >= 5, `expected the header, index, cards and read-next, found ${printers.length}`);
  for (const path of printers) {
    const text = readFileSync(path, "utf8");
    assert.match(text, /include read_time\.liquid post=/, `${path} prints minutes without read_time.liquid`);
  }
});

test("no template counts words or divides them into minutes itself", () => {
  for (const path of templates) {
    const text = readFileSync(path, "utf8").replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, "");
    assert.doesNotMatch(text, /number_of_words/, `${path} counts words; print read_minutes instead`);
  }
});

test("read_time.liquid prints the one number the plugin sets", () => {
  const include = readFileSync(join(root, "_includes/read_time.liquid"), "utf8").replace(
    /\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/,
    ""
  );
  assert.equal(include.trim(), "{{- include.post.read_minutes | default: 1 -}}");
  const plugin = readFileSync(join(root, "_plugins/read_time.rb"), "utf8");
  assert.match(plugin, /post\.data\["read_minutes"\]/);
  assert.match(plugin, /:site, :pre_render/);
});
