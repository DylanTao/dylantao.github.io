// Reuse the earlier independent optical equations and original physical inputs.
// This port receives no completed background, front reference or expected glass colour.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
const [root, out] = process.argv.slice(2);
const folder = process.env.OLD;
const read = (name) => Uint8Array.from(fs.readFileSync(name)).buffer;
const input = (k) => new Float32Array(read(path.join(root, "0-" + k + ".bin")));
const frames = JSON.parse(fs.readFileSync(path.join(root, "frames.json"), "utf8"));
const result = (mode, key) => {
  const words = new Uint16Array(read(path.join(out, mode + "-" + key + ".bin")));
  return Float32Array.from(words, (v) => {
    assert.equal(v >> 15, 0);
    const e = v >> 10,
      f = v & 1023;
    return e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24;
  });
};
const source = input("blackMip0"),
  rear = input("energyrear"),
  direct = input("energynativeopaque");
const { records, w, h } = frames.data[0];
fs.writeFileSync(path.join(out, "frames.json"), JSON.stringify(frames));
const raw = input("fields");
for (let j = 0; j < records; j++) {
  raw.fill(0, j * 40, j * 40 + 4);
  raw.fill(0, j * 40 + 32, j * 40 + 40);
}
fs.writeFileSync(path.join(out, "0-fields.bin"), Buffer.from(raw.buffer));
for (const mode of ["native", "truncate"]) {
  const lit = result(mode, "lit"),
    dark = result(mode, "dark"),
    combined = source.slice();
  assert.equal(combined.length, w * h * 4);
  for (let j = 0; j < combined.length; j++) if (j % 4 !== 3) combined[j] += lit[j] - dark[j] + rear[j] - direct[j];
  fs.writeFileSync(path.join(out, "0-" + mode + "Mip0.bin"), Buffer.from(combined.buffer));
}
const src = fs
  .readFileSync(path.join(folder, "replay.cjs"), "utf8")
  .replace('["both", "noRefracted"]', '["native","truncate"]')
  .replace("[false, true]", "[true]")
  .replaceAll("path.join(__dirname,", "path.join(process.env.OLD,");
assert(src.includes('["native","truncate"]'));
const runner = path.join(out, "front-only.cjs");
fs.writeFileSync(runner, src);
execFileSync(process.execPath, [runner, out], { stdio: "inherit" });
for (const name of ["native", "truncate"]) {
  fs.copyFileSync(path.join(out, "0-rebuilt" + name + ".bin"), path.join(out, name + "-glass.bin"));
}
