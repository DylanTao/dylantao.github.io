// The pictures above the panel's Style slider (assets/js/site-media.mjs): his house from the sea,
// rendered by the 3D home itself in each look. One camera, one hour, one crop for all seven, so the
// only thing that changes from detent to detent is the look's own manner: pencil, strokes, ink, heat.
// (Sirui, December 7, 2026, on a pixel-art picture of every look: "pixel art is the not the best
// represenation", "fior each style, its own unqiue ilsltuaiton styel is best".) Nothing here filters
// one picture into another: each look draws its own frame, and the picture is only cut out of it.
// Re-run it for a look whenever that look or the house changes.
//
// It needs a served build of the site (the scene lab, ?scene-lab=1) and a GPU. Each frame is the
// scene's own supersampled still (still-photo.mjs) with reduced motion at a fixed minute of a fixed
// day, so a re-run compares, and nothing drawn over the canvas is in the picture.
//
// PowerShell:
//   node bin/capture_look_pictures.cjs                 # all seven, into assets/img/media-controls/looks/<id>.webp
//   node bin/capture_look_pictures.cjs --look thermal  # one look (also --look=thermal, or a list: --look=pencil,paint)
//   node bin/capture_look_pictures.cjs --explore       # full frames with the crop marked, and PNG crops, in
//                                                      # .jekyll-cache/visual-qa/look-pictures/ (nothing in assets/;
//                                                      # --out=<folder> writes elsewhere)
//   --base=http://127.0.0.1:4251/al-folio, or $env:LOOK_PICTURES_BASE_URL: the served build to capture from.
//   There is no default: a server left running from an older build would give old pictures.
// For trying another view: --minute=, --date=, --camera='{"target":[x,y,z],"yaw":..,"pitch":..,"radius":..,"fov":..}'
// and --crop=left,top (frame pixels; the cut is always 736 x 216).
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs/promises");
const path = require("node:path");

const repo = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
function option(name, fallback) {
  const at = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (at < 0) return fallback;
  return args[at].includes("=") ? args[at].slice(args[at].indexOf("=") + 1) : args[at + 1];
}

const LOOKS = ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal", "silkscreen"];
const base = (option("base", process.env.LOOK_PICTURES_BASE_URL) || "").replace(/\/$/, "");
if (!base) throw new Error("Give the served build to capture from: --base=http://127.0.0.1:<port>/al-folio");
const explore = flag("explore");
const looks = (option("look", LOOKS.join(",")) || "").split(",").filter(Boolean);
for (const look of looks) if (!LOOKS.includes(look)) throw new Error(`Unknown look "${look}"; the looks are ${LOOKS.join(", ")}`);

// The slider's window is at most 368 x 108 CSS px; the picture is stored at twice that for 2x screens.
const PICTURE = { width: 736, height: 216 };
// The frame the scene draws: a common screen, 2.07 MP, under the still photo's 2.2 MP limit. The
// picture is cut out of it pixel for pixel, never scaled, so the drawn looks' lines, dots, strokes and
// paper keep the size a visitor sees on a screen 1080 pixels high (their widths follow the frame's
// height). Scaled down, Graphite noir's pencil lines and Thermal's dots thin and blur away.
const FRAME = { width: 1920, height: 1080 };
// A weekday on the San Diego clock (the routine places people by the hour) with a clear sky in the
// scene's weather model, at 1:30 pm. The sun then stands south-west of the cliff: the outer rock is
// lit and the notch with the house is in shade, so every look shows how it draws both light and
// shadow, and the lit rooms read against the shaded notch. Later the low sun lights the whole face
// evenly and the drawn looks lose their shadow shapes (Brushwork goes one orange-brown).
const date = option("date", "2026-10-23T12:00:00-07:00");
const minute = Number(option("minute", String(13 * 60 + 30)));
// Three.js world coordinates: x north, y up, z inland (east); the sea lies toward -z. From the sea,
// north is on the left. yaw = pi puts the camera straight out to sea from the house, 80 m away and
// about 18 m up, high enough to see the lawn and the pool on the terrace.
const camera = JSON.parse(option("camera", JSON.stringify({ target: [0, 2, 0], yaw: Math.PI, pitch: 0.2, radius: 80, fov: 50 })));
// The cut, in frame pixels: from the edge of the clifftop garden down to the rock under the terrace,
// from the gym's shelf to the bar and the lift at the south end. The house fills the right three
// quarters, so a narrow window loses the north headland on the left and never the house.
const [cropLeft, cropTop] = option("crop", "510,410").split(",").map(Number);
const crop = { left: cropLeft, top: cropTop, width: PICTURE.width, height: PICTURE.height };
// WebP quality: the highest that keeps a picture within 25 KB, but never below 0.75, where Thermal's
// dots begin to smear; a look that needs more bytes than that takes them (about 33 KB for Thermal).
const BUDGET = Number(option("budget", "25000"));
const QUALITY = { start: 0.9, step: 0.05, floor: 0.75 };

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
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
  await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
  await ui.locator("[data-world-time]").evaluate((input, value) => {
    input.value = String(value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, minute);
  await ui.locator('[data-world-room="outside"]').first().click();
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
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForTimeout(2500);
  return { page, scene, errors };
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const out = path.resolve(repo, option("out", explore ? ".jekyll-cache/visual-qa/look-pictures" : "assets/img/media-controls/looks"));
  await fs.mkdir(out, { recursive: true });
  const report = [];
  try {
    for (const look of looks) {
      const { page, scene, errors } = await open(browser, look);
      await scene.evaluate((e, v) => e.setLabCamera(v), camera);
      await page.waitForTimeout(2600);
      // The scene's own still: eight jittered samples read straight from the renderer; the picture is
      // cut out of it and encoded in the page, where the pixels already are.
      const shot = await scene.evaluate(
        async (e, { crop, picture, budget, quality, explore }) => {
          const { canvas } = await e.labScene.captureStillPhoto(8);
          const small = document.createElement("canvas");
          small.width = picture.width;
          small.height = picture.height;
          small.getContext("2d").drawImage(canvas, crop.left, crop.top, crop.width, crop.height, 0, 0, picture.width, picture.height);
          let q = quality.start,
            url = small.toDataURL("image/webp", q);
          const bytes = (u) => Math.floor(((u.length - u.indexOf(",") - 1) * 3) / 4);
          while (bytes(url) > budget && q - quality.step >= quality.floor - 1e-9) {
            q -= quality.step;
            url = small.toDataURL("image/webp", q);
          }
          const result = { url, quality: +q.toFixed(2), frame: [canvas.width, canvas.height], drawing: e.dataset.drawing };
          if (explore) {
            result.png = small.toDataURL("image/png");
            result.frameUrl = canvas.toDataURL("image/png");
            const marked = canvas.getContext("2d");
            marked.strokeStyle = "#ff00ff";
            marked.lineWidth = 2;
            marked.strokeRect(crop.left - 1, crop.top - 1, crop.width + 2, crop.height + 2);
            result.markedUrl = canvas.toDataURL("image/png");
          }
          return result;
        },
        { crop, picture: PICTURE, budget: BUDGET, quality: QUALITY, explore }
      );
      const expected = look === "realistic" ? ["realistic", undefined, ""] : [look];
      if (!expected.includes(shot.drawing)) errors.push(`the scene drew "${shot.drawing}", not "${look}"`);
      if (shot.frame.join("x") !== `${FRAME.width}x${FRAME.height}`)
        errors.push(`the frame was ${shot.frame.join(" x ")}, so the cut would miss the house`);
      const webp = Buffer.from(shot.url.split(",")[1], "base64");
      if (explore) {
        await fs.writeFile(path.join(out, `${look}.webp`), webp);
        await fs.writeFile(path.join(out, `${look}.png`), Buffer.from(shot.png.split(",")[1], "base64"));
        await fs.writeFile(path.join(out, `${look}-frame.png`), Buffer.from(shot.frameUrl.split(",")[1], "base64"));
        await fs.writeFile(path.join(out, `${look}-marked.png`), Buffer.from(shot.markedUrl.split(",")[1], "base64"));
      } else if (!errors.length) await fs.writeFile(path.join(out, `${look}.webp`), webp);
      report.push({
        look,
        drawing: shot.drawing,
        frame: shot.frame,
        bytes: webp.length,
        quality: shot.quality,
        ...(errors.length ? { errors } : {}),
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify({ out, date, minute, camera, crop, report }, null, 1));
  if (report.some((entry) => entry.errors)) process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
