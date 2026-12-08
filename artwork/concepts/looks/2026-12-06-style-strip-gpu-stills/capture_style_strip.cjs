// Kept for the record (December 8, 2026). This script rendered the six GPU stills beside it: the 3D house
// from one camera at one hour in each look, on this PC's GPU, for the Style strip of December 6, 2026.
// It was removed from bin/ in 592fad424 and is kept here as it was; its paths assume it lives in bin/.
//
// The Style control's strip (assets/js/media-miniatures.mjs) shows the house itself in each of the
// six looks: one camera, one hour, rendered by the real scene on this machine's GPU, so the strip is
// what the control does and not a drawing of it. (Sirui, December 6, 2026: "the artist render of
// style is not great".) Re-run this after a look or the house changes.
//
// It needs a served site (the scene lab, ?scene-lab=1) and a GPU. Each frame is the scene's own
// supersampled still (still-photo.mjs), composed with reduced motion at a fixed minute of a fixed
// weekday, so a re-run compares and nothing drawn over the canvas is in the picture.
//
// PowerShell:
//   node bin/capture_style_strip.cjs                      # writes assets/img/media-controls/looks/<id>.webp
//   node bin/capture_style_strip.cjs --explore            # full frames of every view, two looks (--looks=, --views=)
//   $env:STRIP_BASE_URL = "http://127.0.0.1:4101/al-folio"   (the default)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs/promises");
const path = require("node:path");

const repo = path.resolve(__dirname, "..");
const base = (process.env.STRIP_BASE_URL || "http://127.0.0.1:4101/al-folio").replace(/\/$/, "");
const explore = process.argv.includes("--explore");
const option = (name, fallback) => {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
};
const LOOKS = ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal"];
// The strip is 612 x 204 in its own units (media-miniatures.mjs); the lens magnifies it, so the
// picture is stored at twice that.
const STRIP = { width: 1224, height: 408 };
const FRAME = { width: 1836, height: 1033 };
// A weekday on the San Diego clock (the routine places people by the hour) and the minute of that day:
// late afternoon, when the looks differ most in their skies.
const date = option("date", "2026-10-16T12:00:00-07:00");
const minute = Number(option("minute", String(17 * 60 + 25)));
// Three.js world coordinates: x north, y up, z inland (east); the sea lies toward -z.
// Along the coast from the south-west: the sea and the sky on the left, the house in the bluff on the
// right. Turning further inland than this puts a buttress of the cliff in front of the house.
const VIEWS = {
  coast: { target: [6, 3, -16], yaw: 4.15, pitch: 0.06, radius: 42 },
  "coast-near": { target: [7, 3, -18], yaw: 4.05, pitch: 0.06, radius: 40 },
  "coast-far": { target: [6, 3, -14], yaw: 4.3, pitch: 0.07, radius: 46 },
};
const view = option("view", "coast");
// The band of the frame the strip keeps, as the fraction of the frame's height where its middle sits:
// from the sky above the clifftop trees down to the beach under the house.
const band = Number(option("band", "0.45"));

async function open(browser, look) {
  const page = await browser.newPage({ viewport: FRAME, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // A dated still fixes what Date reports; timers and animation frames keep running.
  await page.clock.setFixedTime(new Date(date));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/?scene-lab=1&look=${look}&sound=0`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]"),
    ui = page.locator("[data-home-world-controls]");
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
  await ui.locator("[data-world-lab] > summary").click();
  await ui.locator("[data-world-time]").evaluate((input, value) => {
    input.value = String(value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, minute);
  await ui.locator('[data-world-room="outside"]').first().click();
  await scene.scrollIntoViewIfNeeded();
  await page
    .waitForFunction(
      () => {
        const lab = document.querySelector("[data-home-desk-scene]").labScene;
        return lab?.scene.getObjectByName("clifftop-flora")?.visible && lab?.scene.getObjectByName("coastal-hinterland")?.visible;
      },
      null,
      { timeout: 180000 }
    )
    .catch(() => errors.push("outside models did not finish loading"));
  await ui.locator("[data-world-lab]").evaluate((e) => (e.open = false));
  await ui.locator("[data-world-fullscreen]").click();
  await page.waitForTimeout(2500);
  return { page, scene, errors };
}

// The scene's own still: eight jittered samples read straight from the renderer.
async function frame(page, scene, camera) {
  await scene.evaluate((e, v) => e.setLabCamera(v), camera);
  await page.waitForTimeout(2600);
  return scene.evaluate(async (e) => {
    const { canvas } = await e.labScene.captureStillPhoto(8);
    return { url: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height, drawing: e.dataset.drawing };
  });
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const out = explore ? path.join(repo, ".jekyll-cache/visual-qa/style-strip") : path.join(repo, "assets/img/media-controls/looks");
  await fs.mkdir(out, { recursive: true });
  const report = [];
  try {
    for (const look of explore ? option("looks", "realistic,paint").split(",") : LOOKS) {
      const { page, scene, errors } = await open(browser, look);
      for (const name of explore ? option("views", Object.keys(VIEWS).join(",")).split(",") : [view]) {
        const shot = await frame(page, scene, VIEWS[name]);
        if (explore) {
          await fs.writeFile(path.join(out, `${look}-${name}.png`), Buffer.from(shot.url.split(",")[1], "base64"));
          report.push({ look, view: name, drawing: shot.drawing, size: [shot.width, shot.height] });
          continue;
        }
        // Crop the band and encode it in the page: the canvas already holds the pixels.
        const webp = await page.evaluate(
          async ({ url, strip, band }) => {
            const image = new Image();
            image.src = url;
            await image.decode();
            const height = Math.round((image.width * strip.height) / strip.width),
              top = Math.max(0, Math.min(image.height - height, Math.round(image.height * band - height / 2)));
            const canvas = document.createElement("canvas");
            canvas.width = strip.width;
            canvas.height = strip.height;
            const g = canvas.getContext("2d");
            g.imageSmoothingQuality = "high";
            g.drawImage(image, 0, top, image.width, height, 0, 0, strip.width, strip.height);
            // The average colour stands in for the still while it loads (the stills table in media-miniatures.mjs).
            const dot = document.createElement("canvas");
            dot.width = dot.height = 1;
            const d = dot.getContext("2d");
            d.imageSmoothingQuality = "high";
            d.drawImage(canvas, 0, 0, 1, 1);
            const [r, gr, b] = d.getImageData(0, 0, 1, 1).data;
            return { url: canvas.toDataURL("image/webp", 0.84), mean: "#" + [r, gr, b].map((v) => v.toString(16).padStart(2, "0")).join("") };
          },
          { url: shot.url, strip: STRIP, band }
        );
        const bytes = Buffer.from(webp.url.split(",")[1], "base64");
        await fs.writeFile(path.join(out, `${look}.webp`), bytes);
        report.push({ look, drawing: shot.drawing, bytes: bytes.length, mean: webp.mean });
      }
      if (errors.length) report.push({ look, errors });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify({ out, view: explore ? "explore" : view, minute, report }));
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
