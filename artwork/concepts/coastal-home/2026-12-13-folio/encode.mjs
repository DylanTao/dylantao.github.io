// Encode the original studies for the web at their original pixel dimensions.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = new URL("../../../../", import.meta.url);
const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  for (const [name, file] of Object.entries({
    coast: "painted-coast-01",
    arrival: "coast-and-arrival-01",
    loggia: "listening-settee-to-the-pacific-26",
    sandstone: "sandstone-01",
    hearth: "watercolour-hearth-02",
    living: "watercolour-living-01",
  })) {
    const source = new URL("artwork/concepts/coastal-home/2026-11-19/" + file + ".png", root);
    const dest = new URL("assets/img/coastal-book/" + name + ".webp", root);
    const input = await readFile(source);
    const [data, w, h] = await tab.evaluate(async (base64) => {
      const image = new Image();
      image.src = "data:image/png;base64," + base64;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d").drawImage(image, 0, 0);
      return [canvas.toDataURL("image/webp", 0.89), canvas.width, canvas.height];
    }, input.toString("base64"));
    if (!data.startsWith("data:image/webp;")) throw new Error(fileURLToPath(source));
    const packed = Buffer.from(data.split(",")[1], "base64");
    await writeFile(dest, packed);
    console.log(name, w, h, input.length, packed.length);
  }
} finally {
  await browser.close();
}
