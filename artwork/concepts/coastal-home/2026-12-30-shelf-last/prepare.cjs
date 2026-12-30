const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, BRASS } = process.env;
require(path.join(BRASS, "prepare.cjs"));
const base = path.join(WORK, "base.cjs");
const src = fs.readFileSync(base, "utf8");
const wide = src.replace("[1536,1408,512,384]", "[1280,1280,768,512]");
assert.notEqual(src, wide);
fs.writeFileSync(base, wide);
