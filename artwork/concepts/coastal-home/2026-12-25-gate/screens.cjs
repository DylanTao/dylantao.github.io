const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PNG } = require("pngjs");

module.exports = async function screens(page, scene, output, errors) {
  const canvas = scene.locator("canvas.home-desk-corner-canvas");
  const result = {};
  const capture = async (name) => {
    await page.waitForTimeout(700);
    const snap = PNG.sync.read(await canvas.screenshot({ path: path.join(output, name + ".png") }));
    let lo = 255,
      hi = 0;
    for (let i = 0; i < snap.data.length; i += 4) {
      const v = snap.data[i];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    assert(hi - lo > 40, name);
    return snap;
  };
  const change = (a, b) => {
    assert.equal(a.data.length, b.data.length);
    let n = 0;
    for (let i = 0; i < a.data.length; i += 4)
      if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 36) n++;
    return n / (a.width * a.height);
  };
  for (const [width, height] of [
    [1440, 1000],
    [1280, 800],
    [768, 1024],
    [390, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    await scene.scrollIntoViewIfNeeded();
    const first = await capture("study-" + width);
    const details = await scene.evaluate((el) => {
      const view = el.getSceneEvidence();
      return {
        width: view.canvasWidth,
        height: view.canvasHeight,
        yaw: view.cameraOrbit.yaw,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    result[width] = details;
    assert(details.overflow <= 1);
    if (width !== 1440) continue;
    const box = await canvas.boundingBox(),
      x = box.x + box.width * 0.47,
      y = box.y + box.height * 0.57;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + box.width * 0.17, y + 24, { steps: 5 });
    await page.mouse.up();
    await page.waitForFunction(
      (yaw) => Math.abs(document.querySelector("[data-home-desk-scene]").getSceneEvidence().cameraOrbit.yaw - yaw) > 0.05,
      details.yaw
    );
    const turned = await capture("turned");
    await canvas.focus();
    await page.keyboard.press("Equal");
    await page.keyboard.press("Equal");
    const zoomed = await capture("zoomed");
    result.drag = change(first, turned);
    result.zoom = change(turned, zoomed);
    assert(result.drag > 0.02 && result.zoom > 0.02);
  }
  result.errors = errors;
  console.log(result);
  fs.writeFileSync(path.join(output, "screens.json"), JSON.stringify(result));
  assert.equal(errors.length, 0);
};
