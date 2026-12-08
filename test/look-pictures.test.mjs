import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

// The Style slider's pictures (assets/js/site-media.mjs): one per live look, rendered by the 3D home
// with bin/capture_look_pictures.cjs. The live looks are read from the one list in assets/js/theme.js.
const themeSource = readFileSync(new URL("../assets/js/theme.js", import.meta.url), "utf8");
const worlds = [...themeSource.matchAll(/\{ id: "([^"]+)", name: "([^"]+)"/g)].map(([, id, name]) => ({ id, name }));
const pictureFile = (id) => new URL(`../assets/img/media-controls/looks/${id}.webp`, import.meta.url);

// Width and height of a WebP file, from its first chunk (lossy, lossless or extended).
function webpSize(bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  const chunk = bytes.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
  if (chunk === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  assert.equal(chunk, "VP8 ");
  assert.deepEqual([...bytes.subarray(23, 26)], [0x9d, 0x01, 0x2a]);
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

test("every live look has its picture: a 736 x 216 WebP, twice the slider's 368 x 108 window", () => {
  assert.equal(worlds.length, 7);
  for (const { id } of worlds) {
    assert.ok(existsSync(pictureFile(id)), `${id} has no picture; run node bin/capture_look_pictures.cjs --look ${id}`);
    assert.deepEqual(webpSize(readFileSync(pictureFile(id))), [736, 216], id);
  }
});

// The capture aims at 25 KB a picture but never encodes below WebP quality 0.75, where Thermal's dots
// smear, so a picture as busy as Thermal's takes a little more. They are fetched only when the panel
// first opens.
test("the pictures stay light: 180 KiB for all seven, and none past 36 KiB", () => {
  let total = 0;
  for (const { id } of worlds) {
    const bytes = readFileSync(pictureFile(id)).length;
    assert.ok(bytes <= 36 * 1024, `${id} is ${bytes} bytes`);
    total += bytes;
  }
  // 25 KiB a look: 150 KiB for six. Silkscreen, the seventh (December 8, 2026), is a print whose fixed
  // paper speckle takes about 35 KiB even at the 0.75 quality floor, as Thermal's dots take 33 KiB (the
  // capture script lets a look that needs more bytes take them, within 36 KiB), so seven come to 180 KiB.
  assert.ok(total <= 180 * 1024, `all the pictures come to ${total} bytes`);
});

test("no two looks share a picture", () => {
  const seen = new Map();
  for (const { id } of worlds) {
    const bytes = readFileSync(pictureFile(id)).toString("base64");
    assert.ok(!seen.has(bytes), `${id} and ${seen.get(bytes)} have the same picture`);
    seen.set(bytes, id);
  }
});
