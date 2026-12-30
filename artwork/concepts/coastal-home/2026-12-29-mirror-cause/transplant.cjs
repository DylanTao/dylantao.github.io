// Reuse exactly the checked eight-draw shader, replacing only its host input loop.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const work = process.env.WORK;
const source = fs.readFileSync(path.join(work, "full.cjs"), "utf8").replaceAll("\r\n", "\n");
const start = source.indexOf("    for (const [group, ids]"),
  end = source.indexOf("    assert.deepEqual(errors, []);");
assert(start > 0 && end > start);
const script = source.slice(0, start) + fs.readFileSync(path.join(__dirname, "trials.js"), "utf8") + "\n" + source.slice(end);
fs.writeFileSync(path.join(work, "transplant-run.cjs"), script);
