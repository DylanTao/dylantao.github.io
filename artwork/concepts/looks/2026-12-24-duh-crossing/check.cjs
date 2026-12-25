const fs = require("node:fs"),
  path = require("node:path");
const { chromium, devices } = require("playwright");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const tag = process.argv[2] || "before",
  dir = path.resolve(".jekyll-cache/visual-qa/duh", tag);
const base = "http://127.0.0.1:8080/";
fs.mkdirSync(dir, { recursive: true });
const sleep = (t) => new Promise((resolve) => setTimeout(resolve, t));
async function status(page) {
  return page.evaluate(() => {
    const dh = document.querySelector(".duh-companion"),
      e = dh.getDuhEvidence(),
      hit = dh.querySelector(".duh-hit").getBoundingClientRect(),
      canvas = dh.querySelector("canvas"),
      r = canvas.getBoundingClientRect(),
      sample = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    const b = document.querySelector("[data-home-desk-scene]"),
      scene = b?.getBoundingClientRect(),
      c = b?.querySelector("canvas");
    let over = 0,
      visible = 0;
    for (let y = 0; y < r.height; y++)
      for (let x = 0; x < r.width; x++) {
        if (sample[(Math.floor((y * canvas.height) / r.height) * canvas.width + Math.floor((x * canvas.width) / r.width)) * 4 + 3] < 64) continue;
        const xx = x + r.left,
          yy = y + r.top;
        if (yy >= innerHeight || xx >= innerWidth || yy < 0 || xx < 0) continue;
        visible++;
        if (scene && xx > scene.left && xx < scene.right && yy > scene.top && yy < scene.bottom) over++;
      }
    return {
      scrollY,
      x: e.x,
      y: e.y,
      drawn: e.drawn,
      peek: e.peek,
      form: e.form,
      compact: e.compact,
      state: e.state,
      act: e.act,
      journey: e.journey,
      sink: e.sink,
      nav: e.navigating,
      visible,
      over,
      clip: dh.style.clipPath,
      scene: scene && [scene.x, scene.y, scene.width, scene.height],
      sceneState: b?.dataset.sceneState,
      hidden: b?.getAttribute("aria-hidden"),
      mode: document.querySelector("[data-home-artifact-stage]")?.dataset.deskMode,
      canvas: c?.className,
      controls: document.querySelector('[data-home-desk-mode="3d"]')?.getBoundingClientRect().top,
    };
  });
}
async function check(browser, width, height, theme = "light") {
  const page = await browser.newPage({ ...devices["Pixel 5"], viewport: { width, height }, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles" });
  const errors = collectRuntimeErrors(page);
  await preparePage(page, theme);
  if (tag !== "before")
    await page.route("**/assets/js/companion/*.mjs*", (r) =>
      r.fulfill({ path: path.resolve("." + new URL(r.request().url()).pathname), contentType: "application/javascript" })
    );
  await page.goto(base, { waitUntil: "load" });
  await page.waitForSelector(".duh-companion");
  const name = width + "x" + height + "-" + theme;
  const data = [];
  const save = async (i) => {
    await sleep(1500);
    for (let c = 0; c < 12; c++) {
      let d = await status(page);
      if (!d.nav && !d.journey && d.sink === (d.peek ? 1 : 0)) break;
      await sleep(250);
    }
    let d = await status(page);
    console.log(name, i, JSON.stringify(d));
    data.push({ name, i, ...d });
    await page.screenshot({ path: path.join(dir, name + "-" + i + ".png"), timeout: 10000 });
  };
  await save("2d");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await save("loading");
  await page.locator("[data-home-desk-scene]").evaluate((el) => {
    if (el.getBoundingClientRect().top >= innerHeight) el.scrollIntoView({ behavior: "instant", block: "center" });
  });
  await page.waitForSelector('[data-home-desk-scene][data-scene-state="ready"]', { timeout: 120000 });
  const q = await status(page);
  const top = q.scrollY + q.scene[1],
    bottom = top + q.scene[3];
  for (const [i, y] of [0, top - height + 75, top - height + height * 0.4, bottom - height + 10, top - 180, bottom - 110].entries()) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
    await save("frame" + i);
  }
  fs.writeFileSync(path.join(dir, name + ".json"), JSON.stringify({ data, errors }, null, 2));
  console.log("Errors", errors);
  await page.close();
}
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    if (process.argv[3] === "narrow") await check(browser, 360, 740, "dark");
    else {
      await check(browser, 390, 844);
      if (process.argv[3]) {
        await check(browser, 360, 740, "dark");
        await check(browser, 390, 1000);
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
