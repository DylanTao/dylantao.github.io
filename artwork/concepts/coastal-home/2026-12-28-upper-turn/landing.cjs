// Place the walker on the beach with the existing lab hook. Leave the public status line,
// lift controls, walking physics and keyboard focus intact for the actual ride.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const [out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(
  rest.map((a) => {
    const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
    return [m[1], m[2] ?? true];
  })
);
const base = (opt.base || "http://127.0.0.1:8080").replace(/\/$/, "");
const looks = (opt.looks || "realistic").split(",");

const date = opt.date || "2026-11-19T15:04:00-08:00";
const W = Number(opt.w || 1280),
  H = Number(opt.h || 800),
  DPR = Number(opt.dpr || 1);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: DPR,
    isMobile: W < 500,
    hasTouch: W < 500,
    reducedMotion: "reduce",
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("coastal-home-first-arrival", "1");
    } catch (e) {}
  });
  const page = await ctx.newPage();
  const errors = [];
  await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));

  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text().slice(0, 160)));

  await page.route(/\/home-scene\/controller\.mjs/, async (route) => {
    const res = await route.fetch();
    const raw = await res.text();
    const body = raw.replace(/if\s*\([\w$]+\)\s*([\w$]+\.setLabWalk\s*=)/, "$1");
    if (body === raw) throw Error("setLabWalk test hook missing");
    return route.fulfill({ response: res, body });
  });
  await page.clock.setFixedTime(new Date(date));
  page.on("pageerror", (e) => console.log("browser", e.message));
  await page.goto(`${base}/?sound=0&look=${looks[0]}&quality=${opt.quality || "high"}`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]"),
    ui = page.locator("[data-home-world-controls]");
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 105000 });
  console.log("READY", Date.now() - t0);
  await scene.scrollIntoViewIfNeeded();
  await page.locator("[data-world-fullscreen]").first().click();
  await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
  await ui.locator('[data-world-destination="speakeasy"]').first().click();
  await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-world-destination="speakeasy"]').hasAttribute("aria-disabled") &&
      document.querySelector("[data-world-status]").textContent.includes("Speakeasy"),
    null,
    { timeout: 45000 }
  );
  await page.waitForTimeout(600);
  const assert = require("node:assert/strict");
  const button = page.locator("[data-world-cliff-lift]");
  await page.locator("[data-world-walk]").click();
  const monitor = setInterval(async () => {
    const sample = await scene
      .evaluate((e) => {
        const w = e.getSceneEvidence();
        return [
          w.currentRoom,
          w.walk?.active,
          w.walk?.ready,
          document.querySelector("[data-world-status]")?.textContent,
          document.querySelector(".home-world-hint")?.textContent,
        ];
      })
      .catch(() => []);
    console.log("transition", JSON.stringify(sample), errors.slice(0, 2));
  }, 3500);
  await page.waitForFunction(
    () => {
      const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
      return w?.active && w.ready;
    },
    {},
    { timeout: 60000 }
  );
  clearInterval(monitor);
  await page.waitForTimeout(750);
  const report = [];
  async function snap(name) {
    const state = await scene.evaluate((e) => {
      const all = e.getSceneEvidence(),
        b = document.querySelector("[data-world-cliff-lift]"),
        r = b.getBoundingClientRect();
      const s = document.querySelector("[data-world-status]");
      return {
        caption: s.textContent,
        labelWidth: [s.clientWidth, s.scrollWidth],
        labelHeight: [s.clientHeight, s.scrollHeight],
        yaw: all.walk?.yaw,
        camera: all.camera,
        position: all.walk?.position,
        feet: all.walk?.grounded,
        lift: all.simulation.cliffLift,
        hint: document.querySelector(".home-world-hint")?.textContent,
        hasFocus: document.activeElement?.tagName,
        shortcut: !!b.querySelector("kbd").offsetWidth,
        label: b.hidden ? "" : b.querySelector("span").textContent,
        disabled: b.disabled,
        box: [r.x, r.y, r.width, r.height],
      };
    });
    console.log(name, JSON.stringify(state));
    report.push({ name, ...state });
    await page.screenshot({ path: path.join(out, name + ".png") });
    fs.writeFileSync(path.join(out, "report.json"), JSON.stringify({ report, errors }, null, 2));
    return state;
  }
  async function stepUntil(condition) {
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(condition, null, { timeout: 5500 });
    } finally {
      await page.keyboard.up("w");
    }
    await page.waitForTimeout(280);
  }
  async function move(position, yaw, pitch = -0.12) {
    assert.ok(await scene.evaluate((e, p) => e.setLabWalk(p), { position, yaw, pitch }));
    await page.waitForTimeout(900);
  }
  if (!opt.direct) {
    await move([-13.51, -6.45, -12.32], 0);
    await snap("approach");
    await stepUntil(() => !document.querySelector("[data-world-cliff-lift]").hidden);
    assert.equal((await snap("call")).label, "Call lift");
    await button.click();
    await page.waitForFunction(
      () => document.querySelector("[data-home-desk-scene]").getSceneEvidence().simulation.cliffLift?.phase === "travelling",
      null,
      { timeout: 6000 }
    );
    await page.waitForTimeout(850);
    const wait = await snap("waiting");
    if (opt.check) {
      assert.equal(wait.hasFocus, "CANVAS");
      assert.equal(wait.shortcut, false);
      assert.ok(wait.disabled && wait.label === "Lift on its way");
      assert.doesNotMatch(wait.hint, /ride it down/);
    }
    await page.waitForFunction(
      () => document.querySelector("[data-home-desk-scene]").getSceneEvidence().simulation.cliffLift?.phase === "docked",
      null,
      { timeout: 42000 }
    );
    await page.waitForTimeout(200);
    assert.equal((await snap("arrived")).label, "");
    await stepUntil(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().simulation.cliffLift?.boarded);
    await page.waitForTimeout(250);
    if (!(await button.isVisible())) await stepUntil(() => !document.querySelector("[data-world-cliff-lift]").hidden);
    assert.match((await snap("aboard")).label, /Ride lift to Speakeasy/);
    await page.keyboard.press("e");
    await page.waitForTimeout(1200);
    assert.ok((await snap("ride")).disabled);
    await page.waitForFunction(
      () => {
        const l = document.querySelector("[data-home-desk-scene]").getSceneEvidence().simulation.cliffLift;
        return l.phase === "docked" && l.stop === "top" && !l.boarded;
      },
      null,
      { timeout: 42000 }
    );
    await page.waitForTimeout(300);
  } else await move([-12.11, 0.001, -9.32], 0);
  const top = await snap("top");
  assert(top.feet && !top.lift.boarded);
  const landing = top.position;
  if (!opt.direct) {
    await page.keyboard.down("ArrowLeft");
    try {
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.yaw > 1.1, null, { timeout: 4800 });
    } finally {
      await page.keyboard.up("ArrowLeft");
    }
    await page.waitForTimeout(650);
    await snap("left");
  }
  await move(landing, 2 * Math.PI);
  await snap("straight");
  await move(landing, Math.PI / 2);
  await snap("aisle");
  await move([-10.875, 0.001, -10.04], 2.52, -0.34);
  await snap("door");
  await move([-10.875, 0.001, -10.04], 0);
  await snap("back");
  await move([-10.875, 0.001, -9.86], Math.PI, -0.34);
  await snap("inside");
  await stepUntil(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.position[2] < -10.41);
  await snap("outside");
  await page.keyboard.down("s");
  try {
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.position[2] > -9.94, null, {
      timeout: 5500,
    });
  } finally {
    await page.keyboard.up("s");
  }
  await page.waitForTimeout(400);
  await snap("return");
  const at = (name) => report.find((r) => r.name === name);
  for (const name of ["top", "straight"]) assert.equal(at(name).caption, "Terrace to your left");
  for (const name of ["aisle", "door", "inside", "back", "return"]) assert.equal(at(name).caption, "Walking · Speakeasy");
  if (!opt.direct) {
    for (const name of ["aboard", "ride"]) assert.equal(at(name).caption, "In the lift");
    assert.equal(at("left").caption, "Walking · Speakeasy");
  }
  assert.equal(at("outside").caption, "Walking · Fire terrace");
  for (const row of report) assert(row.labelWidth[0] === row.labelWidth[1] && row.labelHeight[0] === row.labelHeight[1], row.name);

  assert.deepEqual(errors, []);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
