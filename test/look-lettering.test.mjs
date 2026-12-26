import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL("../assets/fonts/" + file, import.meta.url));
for (const [look, folders] of Object.entries({
  pencil: ["cabin-sketch", "architects-daughter"],
  cosmic: ["barlow-condensed", "shantell-sans"],
  paint: ["fraunces"],
  thermal: ["b612-mono"],
})) {
  test(`The ${look} lettering has its licence, attribution and at most 60 KB of font files`, () => {
    let total = 0;
    for (const folder of folders) {
      const data = JSON.parse(read(folder + "/provenance.json").toString());
      assert.ok(data.look.startsWith(look));
      assert.ok(data.authors && data.source && data.assets.length);
      assert.match(read(folder + "/OFL.txt").toString(), /SIL OPEN FONT LICENSE/i);
      for (const asset of data.assets) {
        const bytes = read(folder + "/" + asset.file);
        assert.equal(bytes.length, asset.bytes);
        assert.equal(bytes.subarray(0, 4).toString(), "wOF2");
        assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.sha256);
        total += bytes.length;
      }
    }
    assert.ok(total <= 60000, `${look} requests ${total} bytes`);
  });
}
