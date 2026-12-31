// In a separate Playwright process only. Move binary render targets through
// a local Blob URL. Keep the original request transport for comparisons.
async function localCollect(page) {
  return async function collectTargets() {
    const t = performance.now();
    const [download, info] = await Promise.all([
      page.waitForEvent("download", { timeout: 120000 }),
      page.evaluate(() => {
        const pieces = [],
          fields = [];
        for (const [key, data] of Object.entries(window.toSave)) {
          const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          fields.push([key, bytes.byteLength]);
          pieces.push(bytes);
        }
        const url = URL.createObjectURL(new Blob(pieces, { type: "application/octet-stream" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "ocean-targets.bin";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.toSave = null;
        return { url, fields };
      }),
    ]);
    try {
      assert.equal(download.suggestedFilename(), "ocean-targets.bin");
      const file = await download.path();
      const size = info.fields.reduce((n, [, bytes]) => n + bytes, 0);
      assert.equal(fs.statSync(file).size, size);
      const bytes = fs.readFileSync(file);
      const data = Object.create(null);
      let i = 0;
      for (const [key, n] of info.fields) {
        assert(/^[a-z0-9-]+$/.test(key) && !Object.hasOwn(data, key));
        assert(Number.isSafeInteger(n) && n > 0 && n <= bytes.length - i);
        data[key] = bytes.subarray(i, i + n);
        i += n;
      }
      assert.equal(i, size);
      console.log("Binary transfer", size, Math.round(performance.now() - t), "ms");
      return data;
    } finally {
      await page.evaluate((url) => URL.revokeObjectURL(url), info.url);
      await download.delete();
    }
  };
}
module.exports = { localCollect };
