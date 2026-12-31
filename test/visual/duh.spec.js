const { test, expect } = require("@playwright/test");
const { publicRouteUrl } = require("./public-routes");
const { preparePage, collectRuntimeErrors, screenshotDiffRatio, screenshotMetrics, sceneWait } = require("./helpers");
const { pauseSceneClock, useSoftwareSceneCadence } = require("./scene-clock");
const evidence = (page) => page.locator(".duh-companion").evaluate((e) => e.getDuhEvidence());
const nativeTouchStream = (page, isMobile) => isMobile && page.context().browser().browserType().name() === "chromium";
async function open(page, route = "/projects/p/", reduced = false) {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.goto(publicRouteUrl(route), { waitUntil: "load" });
  await expect(page.locator(".duh-companion")).toHaveCount(1);
  await expect.poll(() => evidence(page).then((e) => e.frames)).toBeGreaterThan(0);
  // On a new page Duh makes a short entrance (December 9): the cases start once it has come in.
  await expect.poll(() => evidence(page).then((e) => e.arrived && !e.entering), { timeout: 10000 }).toBe(true);
  return errors;
}
async function reset(page) {
  await page.keyboard.press("Alt+Shift+KeyD");
}
// R: a recall that has to move it goes by a trip (December 9: never a jump). The page picks the seat on its
// next layout pass and the trip starts in that frame, so until the pass has run, "no trip" only means "not
// yet". Wait for the pass, then for the trip to end at rest, so a case reads, or takes hold of, duh where it
// actually is. At sixty frames a second (not the build machine's ten) a grab straight after the key found it
// already on its way. The rest found is returned: about five seconds after R it plays again, so a later read
// can already find it playing.
async function recall(page) {
  const scans = (await evidence(page)).layoutScans;
  await page.locator(".duh-hit").press("r");
  let rested = null;
  await expect
    .poll(
      async () => {
        const e = await evidence(page);
        if (e.layoutScans > scans && e.journey === null && e.state === "REST") rested = e;
        return rested !== null;
      },
      { timeout: 10000 }
    )
    .toBe(true);
  return rested;
}
async function pause(page) {
  await page.locator(".duh-hit").press("p");
}
async function toss(page) {
  await page.locator(".duh-hit").press("t");
}
async function throwDuh(page, dx, dy) {
  const p = await evidence(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await releaseQuickly(page, [
    { x: p.x + dx * 0.3, y: p.y + dy * 0.3 },
    { x: p.x + dx, y: p.y + dy },
  ]);
  await page.mouse.up();
}
async function releaseQuickly(page, points) {
  // Establish real capture above, then deliver a deterministic high-speed
  // sample pair. Host automation command latency is not throw velocity.
  await page.locator(".duh-hit").evaluate((hit, points) => {
    const id = document.querySelector(".duh-companion").getDuhEvidence().pointerId;
    const time = performance.now();
    for (let i = 0; i < 3; i++) {
      const p = points[Math.min(i, 1)];
      const event = new PointerEvent(i === 2 ? "pointerup" : "pointermove", {
        bubbles: true,
        pointerId: id,
        pointerType: "mouse",
        isPrimary: true,
        clientX: p.x,
        clientY: p.y,
      });
      Object.defineProperty(event, "timeStamp", { value: time + i * 25 });
      hit.dispatchEvent(event);
    }
  }, points);
}

test("duh: default companion preserves content, real links, selection and late reflow", async ({ page }) => {
  const errors = await open(page, "/blog/2024/", true);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("[data-footer-coast]")).toHaveAttribute("data-state", "ready", { timeout: sceneWait(30000) });
  await expect(page.locator(".pip-companion")).toHaveCount(0);
  const original = await page.locator("#main").innerText();
  await pause(page);
  await reset(page);
  expect(await page.locator("#main").innerText()).toBe(original);
  const selected = await page.locator("#main").evaluate((main) => {
    const range = document.createRange();
    range.selectNodeContents(main);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(range);
    return s.toString();
  });
  expect(selected.length).toBeGreaterThan(30);
  await page.evaluate(() => getSelection().removeAllRanges());
  const link = page.locator("#main a[href]").first();
  const href = await link.getAttribute("href");
  expect(href).toBeTruthy();
  await link.focus();
  await expect(link).toBeFocused();
  // Late layout (the reading-progress bar, image decode, the footer) rescans the page. Measure the
  // resting spot only once the scan count holds still, so the probe below starts from a settled perch.
  await expect
    .poll(
      async () => {
        const before = (await evidence(page)).layoutScans;
        await page.waitForTimeout(400);
        return (await evidence(page)).layoutScans === before;
      },
      { timeout: 15000 }
    )
    .toBe(true);
  const resting = await evidence(page);
  const originallyVisible = resting.visible;
  await page.evaluate(() => {
    const p = document.createElement("figure");
    p.dataset.duhProbe = "";
    p.textContent = "An expanded reading surface.";
    Object.assign(p.style, { position: "fixed", inset: "75px 0 0", margin: "0" });
    document.querySelector("#main").append(p);
  });
  // A reading surface that fills the screen leaves no clear place: Duh waits half behind the bottom
  // edge (December 8: it always has a seat, and covers nothing but a thin strip) rather than vanishing.
  await expect.poll(() => evidence(page).then((e) => e.visible && e.peek)).toBe(true);
  await page.locator("[data-duh-probe]").evaluate((e) => e.remove());
  try {
    await expect.poll(() => evidence(page).then((e) => e.visible)).toBe(originallyVisible);
  } catch (error) {
    // Report where duh rested and what surrounds it, so a CI-only miss can be diagnosed.
    const after = await evidence(page);
    const pick = (e) => ({
      x: Math.round(e.x),
      y: Math.round(e.y),
      state: e.state,
      visible: e.visible,
      navigating: e.navigating,
      layoutScans: e.layoutScans,
      bounds: e.bounds,
      blockers: e.blockers,
    });
    const nearby = await page.evaluate(
      ({ x, y }) =>
        Array.from(document.querySelectorAll("#main *, header, nav, footer a, footer button"))
          .map((node) => ({ node, rect: node.getBoundingClientRect() }))
          .filter(
            ({ rect }) =>
              rect.width && rect.height && Math.abs(rect.left + rect.width / 2 - x) < 160 && Math.abs(rect.top + rect.height / 2 - y) < 120
          )
          .slice(0, 8)
          .map(
            ({ node, rect }) =>
              `${node.tagName.toLowerCase()}.${String(node.className).split(" ")[0]} ${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}x${Math.round(rect.height)}`
          ),
      { x: after.x, y: after.y }
    );
    error.message += `
duh before probe: ${JSON.stringify(pick(resting))}
duh after probe: ${JSON.stringify(pick(after))}
nearby: ${JSON.stringify(nearby)}`;
    throw error;
  }
  expect(errors).toEqual([]);
});

// A peeking or compact Duh stays a dot to keep the reading surface clear.
// The archive has room beside the year even when the coast fills the foot.
async function clearArchiveSeat(page) {
  const seat = await evidence(page);
  if (seat.peek || seat.compact) {
    await page.locator(".duh-companion").evaluate((el) => el.duhPlace(innerWidth - 62, 160));
    await settle(page);
  }
  expect(await evidence(page)).toMatchObject({ peek: false, compact: false });
}

test("duh: switching looks clears the previous idle silhouette without waiting for movement", async ({ page }) => {
  await page.clock.install();
  const errors = await open(page, "/blog/2024/?look=field-guide");
  await clearArchiveSeat(page);
  await page.clock.runFor(6200);
  expect((await evidence(page)).form).toBe("leaf");
  await page.evaluate(() => window.siteArt.set("thermal", false));
  await expect.poll(() => evidence(page).then((e) => e.look)).toBe("thermal");
  expect((await evidence(page)).form).toBe("dot");
  expect(errors).toEqual([]);
});

test("duh: forms, four themes, bounded layout, clear controls and original P coexist", async ({ page }, info) => {
  await page.clock.install();
  const errors = await open(page);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await settle(page);
  expect(await page.locator("[data-duh-shape],.duh-preview,.duh-dock").count()).toBe(0);
  await page.clock.runFor(6200);
  expect((await evidence(page)).form).toBe("apple");
  for (const theme of ["morning", "noon", "afternoon", "evening"]) {
    await page.locator("[data-theme-toggle]").first().click();
    await page
      .locator('[data-theme-mode-option="' + theme + '"]')
      .first()
      .click();
    await page.keyboard.press("Escape"); // Keep the page clear of the persistent comparison menu.
    await page.clock.runFor(650);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: info.outputPath(theme + ".png") });
  }
  if (info.project.name === "desktop-1440") {
    const forms = new Set([(await evidence(page)).form]);
    for (let i = 0; i < 90; i++) {
      await page.clock.runFor(1000);
      forms.add((await evidence(page)).form);
    }
    expect([...forms].sort()).toEqual(["apple", "dot", "peach", "square", "triangle", "watermelon"]);
  }
  await expect(page.locator("[data-pip-studio]")).toHaveCount(1);
  await expect(page.locator("#credits")).toContainText("Pollen Robotics");
  expect(errors).toEqual([]);
});

test("duh: recovery stays on the character and invitation restores its accessible state", async ({ page }, info) => {
  await page.clock.install();
  const errors = await open(page);
  await expect(page.locator("[data-duh-controls],[data-duh-pause],[data-duh-reset],.duh-controls")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(Pause|Resume|Reset) duh$/ })).toHaveCount(0);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  const invite = page.getByRole("button", { name: "Invite duh here", exact: true });
  await invite.click();
  const hit = page.locator(".duh-hit");
  await hit.press("p");
  await expect(hit).toBeFocused();
  await expect(page.getByRole("button", { name: "Wake duh", exact: true })).toHaveCount(1);
  await page.clock.runFor(100);
  const sleeping = await evidence(page);
  await page.clock.runFor(1200);
  expect((await evidence(page)).frames - sleeping.frames).toBeLessThan(2);
  await hit.press("Enter");
  expect((await evidence(page)).paused).toBe(false);
  await pause(page);
  await invite.click();
  await expect(page.getByRole("button", { name: "Pet duh", exact: true })).toHaveCount(1);
  await toss(page);
  const rested = await recall(page);
  await expect(hit).toBeFocused();
  expect(rested).toMatchObject({ paused: false, held: false, state: "REST", roughThrows: 0, fragments: 0, displaced: 0 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: info.outputPath("character-only-controls.png") });
  expect(errors).toEqual([]);
});

test("duh: repeated clicks giggle, canceled drag cannot throw, pause and reset clear state", async ({ page }) => {
  await page.clock.install();
  const errors = await open(page);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await settle(page);

  for (let i = 0; i < 3; i++) await page.locator(".duh-hit").press("Enter");
  await page.clock.runFor(50);
  expect((await evidence(page)).mood).toBe("giggle");
  expect((await evidence(page)).roughThrows).toBe(0);
  const p = await evidence(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x - 35, p.y - 35);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect((await evidence(page)).held).toBe(false);
  expect((await evidence(page)).roughThrows).toBe(0);
  await pause(page);
  const before = await evidence(page);
  await page.clock.runFor(250);
  expect((await evidence(page)).frames - before.frames).toBeLessThan(2);
  await reset(page);
  expect(await evidence(page)).toMatchObject({ state: "REST", paused: false, held: false, fragments: 0, form: "dot" });
  expect(errors).toEqual([]);
});

test("duh: deliberate throws are bounded, retreat is temporary, repeated regrabs and recall work", async ({ page, isMobile }) => {
  test.skip(isMobile, "Native mouse throwing is covered on desktop; touch has its own test.");
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page, "/blog/2024/");
  // Freeze wall-clock automation latency; the rough-play window is active time.
  await page.clock.pauseAt(new Date("2026-10-09T08:10:00Z"));
  await reset(page);
  await page.clock.runFor(300);
  for (let i = 0; i < 3; i++) {
    await throwDuh(page, (await evidence(page)).x > 600 ? -250 : 250, -20);
    expect((await evidence(page)).roughThrows + ((await evidence(page)).retreatPending ? 3 : 0)).toBeGreaterThanOrEqual(i + 1);
    await page.clock.runFor(160);
    expect((await evidence(page)).held).toBe(false);
  }
  await page.clock.runFor(4200);
  await expect.poll(() => evidence(page).then((e) => e.state)).toBe("RETREAT");
  await reset(page);
  expect((await evidence(page)).state).toBe("REST");
  await throwDuh(page, -90, -60);
  await page.setViewportSize({ width: 480, height: 700 });
  await page.clock.runFor(4000);
  // Left outside the smaller window, it comes back inside by a trip (December 9: never a jump).
  for (let i = 0; i < 30 && (await evidence(page)).journey; i++) await page.clock.runFor(200);
  await expect.poll(() => evidence(page).then((e) => e.state)).toBe("REST");
  const p = await evidence(page);
  expect(p.x).toBeLessThanOrEqual(444);
  expect(p.x).toBeGreaterThanOrEqual(36);
  expect(errors).toEqual([]);
});

test("duh: a single mouse sample turns the eyes, previews a head pat and settles without moving the target", async ({ page, isMobile }) => {
  test.skip(isMobile, "This check uses a fine pointer.");
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  await page.clock.pauseAt(new Date("2026-10-09T08:00:10Z"));
  const errors = await openStill(page, "/projects/p/", false);
  const start = await evidence(page);
  const hit = page.locator(".duh-hit");
  const box = await hit.boundingBox();
  const { x, y } = start;
  const move = async (dx, dy) => {
    await page.mouse.move(x + dx, y + dy);
    await page.clock.runFor(350);
    return evidence(page);
  };
  const left = await move(-22, 0);
  expect(left.body.glance[0]).toBeLessThan(-0.75);
  expect(left.body.looking).toBe(false);
  const right = await move(22, 0);
  expect(right.body.glance[0]).toBeGreaterThan(0.75);
  expect(right.body.smile).toBeLessThan(0.01);
  const high = await move(0, -20);
  expect(high.body.glance[1]).toBeLessThan(-0.7);
  expect(high.body.smile).toBeGreaterThan(0.6);
  await page.clock.runFor(3600);
  expect(await evidence(page)).toMatchObject({ drawn: start.drawn, state: "REST", act: null, greeting: false, grabbable: true });
  expect(await hit.boundingBox()).toEqual(box);
  await expect(hit).toHaveAccessibleName("Pet duh");
  await page.mouse.move(-1, -1);
  await page.clock.runFor(650);
  const away = await evidence(page);
  expect(away.body.glance).toEqual([0, 0]);
  expect(away.body.smile).toBeLessThan(0.01);
  expect(away.running).toBe(false);
  // A remote mouse sweep should not wake the renderer. The next scheduled idle tick is one second away.
  const remoteX = x > page.viewportSize().width / 2 ? 8 : page.viewportSize().width - 8;
  for (let i = 0; i < 10; i++) {
    await page.mouse.move(remoteX, 120 + i);
    await page.clock.runFor(16);
  }
  expect(await evidence(page)).toMatchObject({ frames: away.frames, layoutScans: away.layoutScans });
  expect(errors).toEqual([]);
});

test("duh: touch movement and reduced motion leave the face still", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  await page.clock.pauseAt(new Date("2026-10-09T08:00:10Z"));
  const errors = await openStill(page, "/projects/p/", false);
  const start = await evidence(page);
  await page.locator(".duh-hit").dispatchEvent("pointermove", { pointerType: "touch", isPrimary: true, clientX: start.x, clientY: start.y - 18 });
  await page.clock.runFor(320);
  expect((await evidence(page)).body.glance).toEqual(start.body.glance);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(start.x, start.y - 18);
  await page.clock.runFor(420);
  expect(await evidence(page)).toMatchObject({ reduced: true, body: { glance: [0, 0], smile: 0, looking: false } });
  expect(errors).toEqual([]);
});

test("duh: reduced motion and keyboard alternatives never launch or scatter", async ({ page }) => {
  const errors = await open(page, "/blog/2024/", true);
  await toss(page);
  expect(await evidence(page)).toMatchObject({ state: "REST", reduced: true, fragments: 0 });
  await page.locator(".duh-hit").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  expect((await evidence(page)).mood).toBe("happy");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await toss(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => evidence(page).then((e) => e.state)).toBe("REST");
  expect(errors).toEqual([]);
});

test("duh: direct touch drag, cancellation, hold to sleep and tap to wake remain accessible", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile, "Touch contract is exercised by the phone project.");
  test.skip(
    browserName !== "chromium",
    "Native touch-stream dispatch requires Chromium CDP; WebKit tap and pointer capture are qualified separately."
  );
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page, "/blog/2024/");
  await page.clock.pauseAt(new Date("2026-10-09T08:10:00Z"));
  await reset(page);
  await page.clock.runFor(100);
  expect(await page.locator(".duh-hit").evaluate((e) => getComputedStyle(e).touchAction)).toBe("none");
  await page.locator(".duh-hit").tap();
  expect((await evidence(page)).mood).toBe("happy");
  const touch = await page.context().newCDPSession(page);
  for (const canceled of [true, false]) {
    const p = await evidence(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
    await expect.poll(() => evidence(page).then((e) => e.held)).toBe(true);
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: p.x - 30, y: p.y - 45, id: 1 }] });
    await touch.send("Input.dispatchTouchEvent", { type: canceled ? "touchCancel" : "touchEnd", touchPoints: [] });
    await expect.poll(() => evidence(page).then((e) => e.held)).toBe(false);
    if (canceled) expect(await evidence(page)).toMatchObject({ state: "REST", roughThrows: 0 });
    // Let the captured move reach the rendered hit target before a new gesture.
    await page.clock.runFor(32);
  }
  await reset(page);
  // The late footer can send Duh on a trip after recall. A fixed 600 ms can find the
  // nap point still behind a protected caption. Wait for the seat and verify the hit.
  await page.clock.runFor(100);
  await settle(page);
  const nap = await evidence(page);
  expect(nap).toMatchObject({ state: "REST", journey: null, recovering: false, grabbable: true });
  const point = await page.locator(".duh-hit").evaluate((hit) => {
    const rect = hit.getBoundingClientRect();
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    return document.elementFromPoint(x, y) === hit ? { x, y } : null;
  });
  expect(point).not.toBeNull();
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point, id: 2 }] });
  await expect.poll(() => evidence(page).then((e) => e.held)).toBe(true);
  await page.clock.runFor(800);
  await expect.poll(() => evidence(page).then((e) => e.paused)).toBe(true);
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await touch.detach();
  // Holding may uncover an obstacle at the newly released point. Finish the clearance
  // slide on the test clock before tapping the sleeping companion a second time.
  await page.clock.runFor(100);
  await settle(page);
  await expect(page.locator(".duh-hit")).toHaveAccessibleName("Wake duh");
  await page.locator(".duh-hit").tap();
  expect((await evidence(page)).paused).toBe(false);
  await reset(page);
  expect(await page.locator(".duh-dock").count()).toBe(0);
  expect(errors).toEqual([]);
});

test("duh: impact affects only decorative clones and idle tidying restores them", async ({ page, isMobile }) => {
  test.skip(isMobile, "Precision impact has the same collider on touch; the tap alternative is covered separately.");
  const errors = await open(page);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await expect.poll(() => evidence(page).then((e) => e.journey), { timeout: 10000 }).toBeNull();
  const original = await page.locator("#main").innerText();
  const b = await page.locator("[data-duh-heavy]").boundingBox(),
    p = await evidence(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(b.x - 250, b.y + 25);
  await page.waitForTimeout(150);
  await releaseQuickly(page, [
    { x: b.x - 200, y: b.y + 25 },
    { x: b.x - 35, y: b.y + 25 },
  ]);
  await page.mouse.up();
  await expect.poll(() => evidence(page).then((e) => e.fragments), { timeout: 4000 }).toBeGreaterThan(0);
  expect(await page.locator("#main").innerText()).toBe(original);
  expect(
    await page
      .locator(".duh-loose-piece")
      .first()
      .evaluate((e) => getComputedStyle(e).pointerEvents)
  ).toBe("none");
  await expect.poll(() => evidence(page).then((e) => e.fragments), { timeout: 12000 }).toBe(0);
  expect(await page.locator("#main").innerText()).toBe(original);
  expect(errors).toEqual([]);
});

test("duh: lifecycle suspends rendering and refresh restores the intact default", async ({ page }) => {
  await page.clock.install();
  const errors = await open(page, "/blog/2024/");
  await clearArchiveSeat(page);
  await page.clock.runFor(6200);
  expect((await evidence(page)).form).toBe("apple");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const before = await evidence(page);
  await page.waitForTimeout(350);
  expect((await evidence(page)).frames).toBe(before.frames);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => evidence(page).then((e) => e.frames)).toBeGreaterThan(before.frames);
  await page.reload();
  // A fresh page: it comes in by its entrance first (December 9), then is the intact default.
  await expect.poll(() => evidence(page).then((e) => e.frames > 0 && e.arrived && !e.journey), { timeout: 10000 }).toBe(true);
  expect(await evidence(page)).toMatchObject({ state: "REST", form: "dot", fragments: 0, roughThrows: 0 });
  expect(errors).toEqual([]);
});

test("duh: homepage mode and Human/AI transitions keep one intentional companion", async ({ page }, info) => {
  const software = process.env.VISUAL_SCENE_BACKEND === "llvmpipe" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  test.setTimeout(software ? 600000 : 120000);
  test.skip(info.project.name !== "desktop-1440", "One full mode-integration proof; companion viewport and touch matrices run separately.");
  const worldCompanions = [];
  page.on("request", (request) => {
    if (/\/home-scene\/companion\.mjs(?:\?|$)/.test(request.url())) worldCompanions.push(request.url());
  });
  const errors = await open(page, "/", true);
  await expect(page.locator(".pip-companion")).toHaveCount(0);
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const scene = page.locator("[data-home-desk-scene]");
  await scene.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: sceneWait(90000) });
  // Duh stays on the page. Only P's own page hands its companion to the house,
  // so this scene has none, not one that is merely hidden.
  // The ready element is already attached. Read the page directly so this
  // observation does not wait for a cross-world locator handle on software WebGL.
  const worldCompanion = () =>
    page.evaluate(() => {
      const state = document.querySelector("[data-home-desk-scene]")?.getSceneEvidence?.();
      return state?.ready ? (state.companion ?? null) : "not ready";
    });
  await expect.poll(worldCompanion, { timeout: sceneWait(15000) }).toBeNull();
  await expect(page.locator(".duh-companion")).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("duh-home-3d.png") });
  const canvas = scene.locator("canvas.home-desk-corner-canvas");
  const before = await canvas.screenshot();
  expect(screenshotMetrics(before).uniqueColors).toBeGreaterThan(60);
  // CI's trace showed 11s to focus and 25/30s per key while continuous
  // software frames monopolized the page. Keep the full scene and real keys,
  // but advance this functional sample explicitly after native readiness.
  if (software) {
    await pauseSceneClock(page);
    await useSoftwareSceneCadence(page);
    info.annotations.push({
      type: "functional clock",
      description: "Full assets; controlled Date/timers and 10 Hz software frames; no performance claim.",
    });
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await canvas.focus();
  await canvas.press("ArrowRight");
  await canvas.press("ArrowRight");
  if (software) await page.clock.runFor(350);
  else await page.waitForTimeout(350);
  const moving = await scene.evaluate((e) => e.getSceneEvidence());
  expect(Object.values(moving.cameraVelocity).every(Number.isFinite)).toBe(true);
  await canvas.press("ArrowLeft");
  await canvas.press("+");
  if (software) await page.clock.runFor(900);
  else await page.waitForTimeout(900);
  const after = await canvas.screenshot();
  expect(screenshotDiffRatio(before, after)).toBeGreaterThan(0.006);
  await page.screenshot({ path: info.outputPath("duh-home-3d-settled.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(async () => {
      if (software) await page.clock.runFor(100);
      return scene.evaluate((e) => Object.keys(e.getSceneEvidence().cameraVelocity).length);
    })
    .toBe(0);

  expect(await worldCompanion()).toBeNull();
  expect(worldCompanions).toEqual([]);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await page.locator('[data-site-format="ai"]').click();
  await expect(page.locator(".duh-companion,.pip-companion")).toHaveCount(0);
  await page.locator('[data-site-format="human"]').click();
  await expect(page.locator(".duh-companion")).toHaveCount(1);
  await expect(page.locator(".pip-companion")).toHaveCount(0);
  expect(errors).toEqual([]);
});

// Drag duh to a point and let go after a still moment, so the release is a drop rather than a
// throw (Zhiqing parked duh on the 3D home and on project cards, then could not pick it up again).
async function dropDuhOn(page, isMobile, point) {
  // Pressed where it is drawn: in a peek that is below its seat, the top of it above the edge.
  const e0 = await evidence(page);
  const start = { x: e0.drawn[0], y: e0.drawn[1] - (e0.peek ? 10 : 0) };
  // The first move follows the press at once: a busy page could otherwise hold the press past
  // duh's 700 ms hold-to-sleep before any movement arrives.
  // Public Touchscreen supports tap only; the generic drop still uses a real
  // mouse-pointer stream on WebKit, as the viewport/capture case already does.
  if (nativeTouchStream(page, isMobile)) {
    const touch = await page.context().newCDPSession(page);
    const t0 = Date.now() / 1000;
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", timestamp: t0, touchPoints: [{ x: start.x, y: start.y, id: 5 }] });
    for (let i = 1; i <= 8; i++)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        timestamp: t0 + i * 0.016,
        touchPoints: [{ x: start.x + ((point.x - start.x) * i) / 8, y: start.y + ((point.y - start.y) * i) / 8, id: 5 }],
      });
    await expect.poll(() => evidence(page).then((e) => e.held && Math.hypot(e.x - point.x, e.y - point.y) < 30)).toBe(true);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", timestamp: t0 + 0.55, touchPoints: [] });
    await touch.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(point.x, point.y, { steps: 8 });
    await expect.poll(() => evidence(page).then((e) => e.held && Math.hypot(e.x - point.x, e.y - point.y) < 30)).toBe(true);
    await page.waitForTimeout(150);
    await page.mouse.up();
  }
  expect((await evidence(page)).held).toBe(false);
}
// Press duh where it is drawn; true when the press picked duh up rather than the page beneath.
async function pressDuh(page, isMobile, at) {
  const p = at || (await evidence(page));
  if (nativeTouchStream(page, isMobile)) {
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y, id: 6 }] });
    const held = await expect
      .poll(() => evidence(page).then((e) => e.held), { timeout: 1500 })
      .toBe(true)
      .then(
        () => true,
        () => false
      );
    await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await touch.detach();
    return held;
  }
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  const held = (await evidence(page)).held;
  await page.keyboard.press("Escape");
  await page.mouse.up();
  return held;
}
const overlaps = (p, box, half = 28) => p.x + half > box.x && p.x - half < box.x + box.width && p.y + half > box.y && p.y - half < box.y + box.height;

test("duh: dropped on a project card, it stays grabbable, hops clear, and the card still opens", async ({ page, isMobile }, info) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page, "/projects/");
  await page.clock.pauseAt(new Date("2026-10-09T08:10:00Z"));
  const card = page.locator(".projects [data-project-card]").nth(isMobile ? 0 : 1);
  await card.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.clock.runFor(1600);
  // Polling a frozen clock leaves the last slide frame pending on laptops.
  await settle(page);
  expect(await evidence(page)).toMatchObject({ visible: true, state: "REST", navigating: false, journey: null });
  const box = await card.boundingBox();
  const drop = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.3 };
  // Picked up in the same moment it was called back, before the recall has run: let go over the card, it
  // still has to find its own way off.
  await page.locator(".duh-hit").press("r");
  await dropDuhOn(page, isMobile, drop);
  // The physics clock is paused, so after one frame duh still hangs over the card where it was let
  // go. A press there must reach duh, not the card's full-size preview button underneath.
  await page.clock.runFor(32);
  const hanging = await evidence(page);
  expect(overlaps(hanging, box)).toBe(true);
  expect(hanging.grabbable).toBe(true);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.classList.contains("duh-hit"), hanging)).toBe(true);
  expect(await pressDuh(page, isMobile, hanging)).toBe(true);
  await expect(page.locator(".projects [data-project-card-state='expanded']")).toHaveCount(0);
  // Pointer moves over the card used to cancel duh's jump off it and strand it there.
  for (let i = 0; i < 10; i++) {
    if (!isMobile) await page.mouse.move(drop.x + i * 3, drop.y + i * 2);
    await page.clock.runFor(200);
  }
  // It gets off by a trip (December 9: never a jump); off a big card the way can take a little more than 2 s.
  for (let i = 0; i < 20 && (await evidence(page)).recovering; i++) await page.clock.runFor(200);
  const settled = await evidence(page);
  expect(settled).toMatchObject({ visible: true, grabbable: true, held: false, recovering: false });
  if (!settled.parked) expect(overlaps(settled, await card.boundingBox()), JSON.stringify(settled)).toBe(false);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.classList.contains("duh-hit"), settled)).toBe(true);
  expect(await pressDuh(page, isMobile)).toBe(true);
  await page.clock.runFor(400);
  await page.screenshot({ path: info.outputPath("duh-card-drop-settled.png") });
  // Away from duh, the card underneath answers as before.
  await card.locator("[data-project-card-trigger]").click({ position: { x: 12, y: 12 } });
  await expect(card).toHaveAttribute("data-project-card-state", "expanded");
  await page.keyboard.press("Escape");
  await expect(card).toHaveAttribute("data-project-card-state", "collapsed");
  expect(errors).toEqual([]);
});

test("duh: dropped on the 3D home, it can be caught, settles clear, and the canvas still turns the camera", async ({ page, isMobile }, info) => {
  // CI loads the house on a software GPU, like the other 3D home cases.
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  test.setTimeout(software ? 900000 : 180000);
  test.skip(!["desktop-1440", "mobile-390"].includes(info.project.name), "One desktop and one phone viewport load the 3D home for this check.");
  // The house loads on a running clock; duh's physics are then paused and stepped, so a busy page
  // cannot move duh between a reading and a press.
  await page.clock.install();
  const errors = await open(page, "/");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const scene = page.locator("[data-home-desk-scene]");
  if (isMobile) await page.evaluate(() => window.scrollTo({ top: 120, behavior: "instant" }));
  else await scene.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: sceneWait(120000) });
  // Let the rest of the house stream in first; its shader work stalls the page in steps.
  await expect.poll(() => scene.evaluate((node) => node.getSceneEvidence().roomCount), { timeout: sceneWait(90000) }).toBeGreaterThanOrEqual(6);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  if (software) await useSoftwareSceneCadence(page);
  // Duh may be dancing by now, and a frame counts for at most 50 ms of its time: on a software GPU one dance
  // can outlast any wait. R calls it back to its seat, and the stepped clock gives it the time to get there.
  // The seat is picked on the next layout pass, so before that "at rest" only means "not called yet".
  const scans = (await evidence(page)).layoutScans;
  await page.locator(".duh-hit").press("r");
  const atRest = (e) => e.layoutScans > scans && e.visible && e.state === "REST" && !e.navigating && e.journey === null;
  for (let i = 0; i < 40 && !atRest(await evidence(page)); i++) await page.clock.runFor(250);
  const seated = await evidence(page);
  expect(atRest(seated), JSON.stringify(seated)).toBe(true);
  const canvas = scene.locator("canvas.home-desk-corner-canvas");
  const orbit = () => scene.evaluate((node) => node.getSceneEvidence().cameraOrbit);
  const box = await canvas.boundingBox();
  const drop = { x: box.x + box.width * 0.5, y: box.y + Math.min(box.height * 0.4, 260) };
  await dropDuhOn(page, isMobile, drop);
  // A frame or two into the fall duh is still over the canvas: pressing it catches duh, and the canvas
  // never sees the press. Software frames come 100 ms apart, and until one runs duh is still drawn at its seat.
  const { frames } = await evidence(page);
  for (let i = 0; i < 8 && (await evidence(page)).frames === frames; i++) await page.clock.runFor(32);
  const falling = await evidence(page);
  expect(overlaps(falling, box), JSON.stringify({ drop, box, falling: { x: falling.x, y: falling.y, state: falling.state, vy: falling.vy } })).toBe(
    true
  );
  expect(falling.grabbable).toBe(true);
  expect(
    await page.evaluate(() => {
      const e = document.querySelector(".duh-companion").getDuhEvidence();
      return document.elementFromPoint(e.x, e.y)?.classList.contains("duh-hit");
    })
  ).toBe(true);
  await canvas.evaluate((node) => {
    window.__canvasPressed = false;
    node.addEventListener("pointerdown", () => (window.__canvasPressed = true), { once: true });
  });
  expect(await pressDuh(page, isMobile)).toBe(true);
  expect(await page.evaluate(() => window.__canvasPressed)).toBe(false);
  // Settled, duh is clear of the canvas (or, with nowhere clear, still visible and grabbable),
  // even with a pointer wandering over the canvas while it jumps off.
  for (let i = 0; i < 12; i++) {
    if (!isMobile) await page.mouse.move(drop.x + i * 4, drop.y + i * 3);
    await page.clock.runFor(250);
  }
  // Since December 9 duh never jumps: it hops, rolls or jogs to its clear seat. The software cadence (ten
  // frames a second, each at most 50 ms of duh's time) runs that trip at half speed, and a phone's way off
  // the canvas can still be under way after three seconds; it gets up to ten more to arrive.
  let settleSteps = 0;
  for (; settleSteps < 40; settleSteps++) {
    const now = await evidence(page);
    if (now.state === "REST" && !now.recovering && !now.navigating) break;
    await page.clock.runFor(250);
  }
  const settled = await evidence(page);
  expect(settled, JSON.stringify(settled)).toMatchObject({ visible: true, state: "REST", recovering: false, navigating: false });
  expect(settled.grabbable).toBe(true);
  if (!settled.parked) expect(overlaps(settled, await canvas.boundingBox()), JSON.stringify(settled)).toBe(false);
  expect(await pressDuh(page, isMobile)).toBe(true);
  await page.screenshot({ path: info.outputPath("duh-3d-drop-settled.png") });
  // Visit the unbounded study through its public keyboard shortcut. The live
  // routine can arrive in a narrow bath whose geometry blocks this fixed turn;
  // a blocked room angle there says nothing about duh capture.
  await canvas.scrollIntoViewIfNeeded();
  await canvas.press("Escape");
  await page.clock.runFor(800);
  expect(await scene.evaluate((node) => node.getSceneEvidence().currentRoom)).toBe("study");
  // Away from duh, a real drag across the visible canvas still turns the camera.
  const now = await canvas.boundingBox();
  const from = { x: now.x + now.width * 0.3, y: now.y + now.height * 0.55 };
  const to = { x: now.x + now.width * 0.7, y: from.y };
  const turning = await orbit();
  const targets = await canvas.evaluate((node, points) => points.map((p) => document.elementFromPoint(p.x, p.y) === node), [from, to]);
  expect(targets).toEqual([true, true]);
  if (nativeTouchStream(page, isMobile)) {
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 7 }] });
    for (let i = 1; i <= 8; i++)
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + ((to.x - from.x) * i) / 8, y: from.y, id: 7 }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  }
  await page.clock.runFor(800);
  const turned = await orbit();
  await info.attach("unobstructed-study-drag", {
    body: JSON.stringify({ turning, turned, from, to, targets, software, settleSteps }),
    contentType: "application/json",
  });
  expect(Math.abs(turned.yaw - turning.yaw)).toBeGreaterThan(0.02);
  expect(errors).toEqual([]);
});

test("duh: greeting is click-through and graphics failure retains accessible controls", async ({ page, isMobile }) => {
  const errors = await open(page);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await expect.poll(() => evidence(page).then((e) => e.journey), { timeout: 10000 }).toBeNull();
  if (isMobile) {
    await page.locator(".duh-hit").press("h");
  } else {
    const p = await evidence(page);
    await page.mouse.move(p.x + 125, p.y - 15);
  }
  await expect.poll(() => evidence(page).then((e) => e.greeting), { timeout: 5000 }).toBe(true);
  expect(await page.locator(".duh-hit").evaluate((e) => getComputedStyle(e).pointerEvents)).toBe("none");
  await page.keyboard.press("Escape");
  // Escape ends the greeting at once. Since December 9 duh never jumps: from a spot that is not clear it
  // then rolls, jogs or hops to one, and rests there.
  expect((await evidence(page)).greeting).toBe(false);
  await expect
    .poll(() => evidence(page).then(({ state, greeting, journey }) => ({ state, greeting, journey })), { timeout: 10000 })
    .toEqual({ state: "REST", greeting: false, journey: null });
  await page.mouse.move(1, 1);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "2d" ? null : original.call(this, type, ...args);
    };
  });
  await page.goto(publicRouteUrl("/blog/2024/"));
  await expect(page.locator(".duh-companion")).toHaveAttribute("data-fallback", "true");
  await pause(page);
  expect((await evidence(page)).paused).toBe(true);
  await reset(page);
  expect((await evidence(page)).paused).toBe(false);
  expect(errors).toEqual([]);
});

test("duh: live article scrolling and idle motion leave ink clear without moving prose", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    window.duhReadingAnimations = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this.closest("#markdown-content")) window.duhReadingAnimations.push({ node: this.tagName, frames, options });
      return animate.call(this, frames, options);
    };
  });
  for (const theme of ["light", "dark"]) {
    await preparePage(page, theme);
    await page.goto(`${publicRouteUrl("/blog/2026/research-skills-starter-pack/")}?cinematic=live`, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => evidence(page).then((e) => e.frames)).toBeGreaterThan(0);
    // It comes in first (December 9: a short entrance on a new page); the reading starts once it is here.
    await expect.poll(() => evidence(page).then((e) => e.arrived && !e.entering), { timeout: 10000 }).toBe(true);
    const original = await page.locator("#markdown-content").textContent();
    const result = await page.evaluate(async () => {
      const host = document.querySelector(".duh-companion"),
        canvas = host.querySelector("canvas"),
        context = canvas.getContext("2d"),
        paragraph = document.querySelector("#markdown-content p"),
        header = document.querySelector("#navbar"),
        frames = [];
      const sample = (phase) => {
        const e = host.getDuhEvidence(),
          box = canvas.getBoundingClientRect(),
          rgba = context.getImageData(0, 0, canvas.width, canvas.height).data,
          sx = box.width / canvas.width,
          sy = box.height / canvas.height;
        const ink = [];
        for (const node of document.querySelectorAll(
          "#markdown-content p, #markdown-content h1, #markdown-content h2, #markdown-content h3, #markdown-content li"
        )) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects())
            if (r.bottom > 0 && r.top < innerHeight && r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top)
              ink.push(r);
        }
        let painted = 0,
          occluded = 0;
        for (let y = 0; y < canvas.height; y++) {
          const py = box.top + (y + 0.5) * sy;
          if (py < 0 || py >= innerHeight) continue;
          for (let x = 0; x < canvas.width; x++) {
            const px = box.left + (x + 0.5) * sx;
            if (px < 0 || px >= innerWidth || rgba[(y * canvas.width + x) * 4 + 3] < 64) continue;
            painted++;
            if (ink.some((r) => px > r.left && px < r.right && py > r.top && py < r.bottom)) occluded++;
          }
        }
        frames.push({
          phase,
          x: e.x,
          y: e.y,
          visible: e.visible,
          opacity: +getComputedStyle(host).opacity,
          state: e.state,
          outing: e.outing,
          layoutScans: e.layoutScans,
          form: e.form,
          frame: e.frames,
          painted,
          occluded,
          contacts: e.pageContacts,
          displaced: e.displaced,
          repairs: e.repairs,
          peek: e.peek,
          journey: e.journey,
          step: 0,
        });
        const a = frames[frames.length - 2],
          b = frames[frames.length - 1];
        if (a && a.visible && b.visible) b.step = Math.hypot(b.x - a.x, b.y - a.y);
      };
      const observe = (phase, ms) =>
        new Promise((resolve) => {
          const start = performance.now();
          function tick() {
            sample(phase);
            if (performance.now() - start < ms) requestAnimationFrame(tick);
            else resolve();
          }
          requestAnimationFrame(tick);
        });
      window.scrollTo({ top: scrollY + paragraph.getBoundingClientRect().top - header.getBoundingClientRect().bottom + 10, behavior: "instant" });
      await observe("header", 400);
      window.scrollBy({ top: 140, behavior: "instant" });
      await observe("forward", 400);
      window.scrollBy({ top: -90, behavior: "instant" });
      await observe("back", 400);
      await observe("idle", 7200);
      return { frames, animations: window.duhReadingAnimations };
    });
    await require("node:fs/promises").writeFile(testInfo.outputPath(`live-reading-${theme}.json`), JSON.stringify(result, null, 2));
    await page.screenshot({ path: testInfo.outputPath(`live-reading-${theme}.png`) });
    expect(result.frames.length).toBeGreaterThan(100);
    expect(
      result.frames.filter((f) => !f.visible || f.opacity < 0.05 || f.painted < 700),
      "duh must stay visibly present at a real clear perch"
    ).toEqual([]);
    // While the page scrolls it holds still, dimmed, over whatever passes under it, and then goes to a clear
    // seat by a trip that may cross a line on the way: December 9, Sirui, "sudden teleportation just feels
    // kind of weird". It used to be put on its new seat before the next paint. At rest only the peek from
    // the bottom edge, taken when no clear place is on screen, may cover a thin strip.
    expect(
      result.frames.filter((f) => f.occluded > 0 && !f.peek && f.opacity > 0.5 && !f.journey),
      "the actual painted contour must stay outside live ink rectangles at rest"
    ).toEqual([]);
    expect(Math.max(...result.frames.map((f) => f.step)), "it goes, never jumps").toBeLessThanOrEqual(24);
    // The way off the words is short: well before the idle watch ends it is at rest again, clear of them.
    expect(
      result.frames.slice(-30).filter((f) => f.journey || (f.occluded > 0 && !f.peek)),
      "back at rest, clear of the words"
    ).toEqual([]);
    // Idle life goes on wherever it sits; a peek is a deliberate wait in its plain form (it comes out
    // only to act or when called), so a phone page with no clear place shows it peeking throughout.
    const idle = result.frames.filter((f) => f.phase === "idle");
    // Catch a bad landing even when the corrective hop finishes before the final 30 frames.
    expect(
      idle.filter((f, i) => {
        const previous = idle[i - 1];
        return f.journey && previous && previous.layoutScans === f.layoutScans && ["walk", "roll", "hop"].includes(previous.outing);
      }),
      "on an unchanged page an idle outing should land somewhere Duh can stay"
    ).toEqual([]);
    if (idle.every((f) => f.peek)) expect(idle.length, "it waits in its peek").toBeGreaterThan(0);
    else
      expect(
        result.frames.some((f) => f.form !== "dot" || ["hop", "roll"].includes(f.outing)),
        "native idle motion remains active"
      ).toBe(true);
    expect(result.frames.filter((f) => f.contacts || f.displaced || f.repairs)).toEqual([]);
    expect(result.animations).toEqual([]);
    expect(await page.locator("#markdown-content").textContent()).toBe(original);
  }
  expect(errors).toEqual([]);
});

test("duh: definition lists, plain captions and project facts remain protected reading", async ({ page }) => {
  const errors = await open(page, "/blog/2024/", true);
  for (const [tag, className, html] of [
    ["dl", "", "<dt>A definition</dt><dd>Its explanation stays readable.</dd>"],
    ["figcaption", "", "A standalone figure caption."],
    ["div", "caption", "A plain caption retains its text."],
    ["div", "project-case-facts", "<span>A project fact</span><span>Another fact</span>"],
  ]) {
    await page.evaluate(
      ({ tag, className, html }) => {
        const reading = document.createElement(tag);
        reading.dataset.duhReadingProbe = "";
        reading.className = className;
        reading.innerHTML = html;
        Object.assign(reading.style, { position: "fixed", inset: "75px 0 0", margin: "0" });
        document.querySelector("#main").append(reading);
      },
      { tag, className, html }
    );
    // No clear place is left: Duh peeks from the bottom edge, and the reading stays whole.
    await expect.poll(() => evidence(page).then((e) => e.visible && e.peek)).toBe(true);
    expect(await page.locator("[data-duh-reading-probe]").innerText()).not.toBe("");
    await page.locator("[data-duh-reading-probe]").evaluate((e) => e.remove());
  }
  expect(errors).toEqual([]);
});

test("duh: body padding refreshes clearance when main only changes position", async ({ page }) => {
  const errors = await open(page, "/blog/2024/", true);
  await page.evaluate(() => {
    document.querySelector("#main").style.position = "relative";
  });
  await page.waitForTimeout(100);
  const before = await evidence(page);
  const geometry = await page.evaluate(({ x, y }) => {
    const main = document.querySelector("#main"),
      r = main.getBoundingClientRect();
    // This archive uses flex growth; hold its existing height so the probe
    // isolates an origin shift rather than a ResizeObserver notification.
    Object.assign(main.style, { height: `${r.height}px`, minHeight: `${r.height}px`, flex: "none" });
    const reading = document.createElement("div");
    reading.className = "caption";
    reading.dataset.duhReadingProbe = "";
    reading.textContent = "Reading in a shifted caption";
    Object.assign(reading.style, {
      position: "absolute",
      left: `${x - r.left - 43}px`,
      top: `${y - r.top - 170}px`,
      width: "86px",
      height: "60px",
      margin: "0",
    });
    main.append(reading);
    return { height: r.height, top: r.top };
  }, before);
  await expect.poll(() => evidence(page).then((e) => e.layoutScans)).toBeGreaterThan(before.layoutScans);
  const scans = (await evidence(page)).layoutScans;
  await page.evaluate(() => {
    document.body.style.paddingTop = `${parseFloat(getComputedStyle(document.body).paddingTop) + 140}px`;
  });
  await expect.poll(() => evidence(page).then((e) => e.layoutScans)).toBeGreaterThan(scans);
  const after = await page.locator("#main").boundingBox();
  expect(after.height).toBeCloseTo(geometry.height, 0);
  expect(after.y - geometry.top).toBeCloseTo(140, 0);
  // The shifted caption now lies over its seat: it goes off it by a trip (December 9: never a jump, where it
  // used to be set clear before the next paint), and at rest it is clear of it.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const p = document.querySelector(".duh-companion").getDuhEvidence();
          const r = document.querySelector("[data-duh-reading-probe]").getBoundingClientRect();
          return !p.journey && (!p.visible || p.x + 28 <= r.left || p.x - 28 >= r.right || p.y + 28 <= r.top || p.y - 28 >= r.bottom);
        }),
      { timeout: 10000 }
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("duh: a new reading layout cancels an approach before it can resume toward stale coordinates", async ({ page, isMobile }) => {
  test.skip(isMobile, "Automatic cursor approaches require a fine pointer.");
  const errors = await open(page);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await expect.poll(() => evidence(page).then((e) => e.journey), { timeout: 10000 }).toBeNull();
  const p = await evidence(page);
  await page.mouse.move(p.x + 125, p.y - 15);
  await expect.poll(() => evidence(page).then((e) => e.greeting)).toBe(true);
  await page.evaluate(() => {
    const reading = document.createElement("div");
    reading.className = "caption";
    reading.dataset.duhReadingProbe = "";
    reading.textContent = "A newly expanded reading region.";
    Object.assign(reading.style, { position: "fixed", inset: "75px 0 0" });
    document.querySelector("#main").append(reading);
  });
  await expect.poll(() => evidence(page).then((e) => e.greeting)).toBe(false);
  await expect.poll(() => evidence(page).then((e) => e.visible && e.peek)).toBe(true);
  await page.waitForTimeout(1000);
  expect(await evidence(page)).toMatchObject({ state: "REST", greeting: false, visible: true, peek: true });
  await page.locator("[data-duh-reading-probe]").evaluate((e) => e.remove());
  await reset(page);
  expect((await evidence(page)).greeting).toBe(false);
  expect(errors).toEqual([]);
});

test("duh: a real paragraph receives a reversible impact and an active repair", async ({ page, isMobile }, info) => {
  test.skip(isMobile || !["desktop-1440", "laptop-1280"].includes(info.project.name), "A side throw needs the desktop reading margin.");
  const errors = await open(page);
  // WAAPI uses the native document timeline even when the physics clock is fake.
  await page.evaluate(() => {
    window.duhNativeTiming = { frame: requestAnimationFrame.bind(window), timeout: setTimeout.bind(window) };
  });
  await page.clock.install();
  const paragraph = page.locator(".duh-introduction > p").filter({ hasText: "Meet duh," });
  const original = await paragraph.innerHTML(),
    r = await paragraph.boundingBox(),
    p = await evidence(page);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(r.x - 200, r.y + 25);
  await page.clock.runFor(150);
  await releaseQuickly(page, [
    { x: r.x - 180, y: r.y + 25 },
    { x: r.x - 36, y: r.y + 25 },
  ]);
  await page.mouse.up();
  await page.clock.runFor(250);
  expect((await evidence(page)).pageContacts).toBeGreaterThan(0);
  expect((await evidence(page)).displaced).toBeGreaterThan(0);
  expect(await paragraph.innerHTML()).toBe(original);
  // Browser WAAPI time is independent of the mocked physics clock. Inspect
  // one actual early contact pose rather than a random zero crossing.
  await paragraph.evaluate((node) => {
    for (const a of node.getAnimations()) {
      a.pause();
      a.currentTime = 90;
    }
  });
  const changed = await paragraph.boundingBox();
  expect(Math.hypot(changed.x - r.x, changed.y - r.y)).toBeGreaterThan(0.15);
  expect(Math.hypot(changed.x - r.x, changed.y - r.y)).toBeLessThan(6);
  await page.screenshot({ path: info.outputPath("paragraph-contact.png") });
  await paragraph.evaluate((node) => node.getAnimations().forEach((a) => a.play()));
  const states = new Set();
  for (let i = 0; i < 70; i++) {
    await page.clock.runFor(100);
    states.add((await evidence(page)).state);
  }
  expect(states.has("TIDY")).toBe(true);
  expect((await evidence(page)).repairs).toBeGreaterThan(0);
  expect((await evidence(page)).displaced).toBe(0);
  const repaired = await paragraph.boundingBox();
  expect(repaired.x).toBeCloseTo(r.x, 1);
  expect(repaired.y).toBeCloseTo(r.y, 1);
  expect(await paragraph.innerHTML()).toBe(original);
  for (const interruption of ["selection", "reduced"]) {
    // A hard contact within 0.6 s of duh's own time after the last one moves nothing (impact() in
    // duh-page.mjs), and the last one is often the side of the window, where the bounce off the paragraph
    // carries it. At sixty frames a second the steps from there to the next throw can take less than 0.6 s:
    // the throw then met the paragraph without moving it. Its clock runs by frames, or by one-second ticks
    // once it is idle, so two seconds always move it on by one at least. After R nothing hits anything.
    await page.clock.runFor(2000);
    await recall(page);
    const p = await evidence(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(r.x - 200, r.y + 25);
    await page.clock.runFor(150);
    await releaseQuickly(page, [
      { x: r.x - 180, y: r.y + 25 },
      { x: r.x - 36, y: r.y + 25 },
    ]);
    await page.mouse.up();
    await page.clock.runFor(250);
    expect((await evidence(page)).displaced).toBeGreaterThan(0);
    if (interruption === "selection") {
      await paragraph.evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      });
      await page.clock.runFor(20);
      expect(await page.evaluate(() => getSelection().toString())).toContain("Meet duh");
      await page.evaluate(() => getSelection().removeAllRanges());
    } else await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.runFor(30);
    await expect.poll(() => evidence(page).then((e) => e.displaced)).toBe(0);
    expect((await paragraph.boundingBox()).x).toBeCloseTo(r.x, 1);
    expect(await paragraph.innerHTML()).toBe(original);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await paragraph.evaluate((node) => {
    const link = document.createElement("a");
    link.href = "#duh-title";
    link.textContent = "A reading link";
    link.dataset.duhLinkProbe = "";
    // Keep the label on one line. Broken over two, the middle of its box is the
    // paragraph between them, and the press below would miss the link.
    link.style.whiteSpace = "nowrap";
    node.append(" ", link);
  });
  await page.clock.runFor(2000);
  await recall(page);
  const linkedRect = await paragraph.boundingBox(),
    p2 = await evidence(page);
  await page.mouse.move(p2.x, p2.y);
  await page.mouse.down();
  await page.mouse.move(linkedRect.x - 200, linkedRect.y + 25);
  await page.clock.runFor(150);
  await releaseQuickly(page, [
    { x: linkedRect.x - 180, y: linkedRect.y + 25 },
    { x: linkedRect.x - 36, y: linkedRect.y + 25 },
  ]);
  await page.mouse.up();
  await page.clock.runFor(250);
  expect((await evidence(page)).displaced).toBeGreaterThan(0);
  const link = page.locator("[data-duh-link-probe]");
  // Press between native animation frames, then let the pending pause resolve.
  // Measuring only after mouse.down() can miss the final frame on a slow host.
  const boundary = await link.evaluate(async (node) => {
    const animation = node.parentElement.getAnimations()[0];
    if (!animation) throw new Error("Missing paragraph impact animation");
    animation.play();
    await animation.ready;
    const { frame, timeout } = window.duhNativeTiming;
    const sample = () => ({
      x: node.getBoundingClientRect().x,
      y: node.getBoundingClientRect().y,
      time: animation.currentTime,
      pending: animation.pending,
    });
    return new Promise((resolve) =>
      frame(() => {
        animation.currentTime = 90;
        frame(() =>
          timeout(() => {
            const before = sample();
            node.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse", isPrimary: true }));
            const pressed = sample();
            frame(() => frame(() => resolve({ before, pressed, settled: sample() })));
          }, 0)
        );
      })
    );
  });
  expect(boundary.settled.x).toBeCloseTo(boundary.before.x, 1);
  expect(boundary.settled.y).toBeCloseTo(boundary.before.y, 1);
  expect(boundary.pressed.pending).toBe(false);
  expect(boundary.settled.time).toBeCloseTo(boundary.before.time, 5);
  // Retain the native mouse/link journey with a running impact as well.
  await link.evaluate(async (node) => {
    const animation = node.parentElement.getAnimations()[0];
    animation.play();
    await animation.ready;
  });
  const box = await link.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const frozen = await link.boundingBox();
  await page.clock.runFor(600);
  const stable = await link.boundingBox();
  expect(stable.x).toBeCloseTo(frozen.x, 1);
  expect(stable.y).toBeCloseTo(frozen.y, 1);
  await page.mouse.up();
  await expect(page).toHaveURL(/#duh-title$/);
  expect((await evidence(page)).displaced).toBe(0);
  expect(errors).toEqual([]);
});

test("duh: autonomous movement and grip jiggle are observable and reduced motion stops both", async ({ page, isMobile }, info) => {
  await page.clock.install();
  const errors = await open(page);
  await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await settle(page);
  await page.clock.runFor(9000);
  const autonomous = await evidence(page);
  expect(autonomous.outings).toBeGreaterThan(0);
  expect(autonomous.roughThrows).toBe(0);
  // The contact point moves with the feet without changing layout on every step.
  const shadow = page.locator(".duh-shadow");
  expect(await shadow.evaluate((e) => e.style.top)).toBe("");
  expect(await shadow.evaluate((e) => e.style.transform)).toContain("translate");
  if (!isMobile) {
    await recall(page);
    const p = await evidence(page);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x - 50, p.y - 25);
    await page.clock.runFor(60);
    const a = await evidence(page);
    await page.mouse.move(p.x + 50, p.y + 20);
    await page.clock.runFor(60);
    const b = await evidence(page);
    expect(Math.abs(a.body.x - b.body.x) + Math.abs(a.body.y - b.body.y)).toBeGreaterThan(0.2);
    await page.screenshot({ path: info.outputPath("held-jelly.png") });
    await page.keyboard.press("Escape");
    await page.mouse.up();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await evidence(page);
  await page.clock.runFor(30000);
  const later = await evidence(page);
  expect(later.outings).toBe(still.outings);
  expect(later.form).toBe(still.form);
  expect(later.displaced).toBe(0);
  expect(later.body.x).toBe(0);
  expect(later.body.y).toBe(0);
  expect(later.frames - still.frames).toBeLessThan(40);
  expect(errors).toEqual([]);
});

test("duh: pets and harmless reflow preserve position; shadows follow height and recovery stays bounded", async ({ page, isMobile }, info) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page);
  await page.clock.pauseAt(new Date("2026-10-09T08:10:00Z"));
  await page.evaluate(() => document.fonts.ready);
  await page.locator("[data-duh-playground]").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await settle(page);
  await page.clock.runFor(400);
  const original = await evidence(page);
  for (let i = 0; i < 6; i++) {
    await page.locator(".duh-hit").press("Enter");
    await page.evaluate(() => {
      const note = document.createElement("span");
      note.hidden = true;
      note.textContent = "Layout notification";
      document.querySelector("#main").append(note);
      note.remove();
    });
    await page.clock.runFor(950);
    const next = await evidence(page);
    expect(
      Math.hypot(next.x - original.x, next.y - original.y),
      JSON.stringify({ original, next, scroll: await page.evaluate(() => scrollY) })
    ).toBeLessThan(0.5);
  }
  if (!isMobile) {
    await page.mouse.move(original.x, original.y);
    await page.mouse.down();
    expect((await evidence(page)).state).toBe("HELD");
    await page.mouse.move(original.x, original.y - 80);
    await page.clock.runFor(100);
    const lifted = await evidence(page);
    expect(lifted.elevation).toBeGreaterThan(65);
    expect(Number(await page.locator(".duh-shadow").evaluate((e) => getComputedStyle(e).opacity))).toBeLessThan(0.1);
    await page.screenshot({ path: info.outputPath("lifted-shadow.png") });
    await page.keyboard.press("Escape");
    await page.mouse.up();
  }
  await pause(page);
  await page.clock.runFor(100);
  expect((await evidence(page)).paused).toBe(true);
  await page.locator(".duh-hit").press("Enter");
  expect((await evidence(page)).paused).toBe(false);
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await settle(page);
  await page.clock.runFor(60);
  await page.locator(".duh-hit").dblclick({ delay: 80 });
  expect((await evidence(page)).inviteArmed).toBe(true);
  const beforeInvite = await evidence(page);
  const destination = await page.evaluate(({ x, y }) => {
    // Reproduce P wandering over the former blind 70px-left click. P is a
    // native project link; clicking it reloads this page and resets Duh.
    const pip = document.querySelector(".pip-companion"),
      hit = pip.querySelector(".pip-hit");
    const rect = hit.getBoundingClientRect(),
      transform = new DOMMatrix(getComputedStyle(pip).transform);
    transform.e += x - 70 - rect.x - rect.width / 2;
    transform.f += y - rect.y - rect.height / 2;
    pip.style.transform = transform.toString();
    pip.style.opacity = "1";
    hit.style.pointerEvents = "auto";
    if (!document.elementFromPoint(x - 70, y)?.closest(".pip-hit")) throw new Error("P must cover the first destination");
    const interactive = "a,button,input,select,textarea,summary,[role='button'],[contenteditable='true'],[tabindex]:not([tabindex='-1'])";
    const stage = document.querySelector("[data-duh-playground]");
    const point = [x - 70, x + 70]
      .map((x) => ({ x, y }))
      .find((point) => {
        const target = document.elementFromPoint(point.x, point.y);
        return target && stage.contains(target) && !target.closest(interactive);
      });
    if (!point) throw new Error("No clear nearby invitation destination");
    return point;
  }, beforeInvite);
  expect(destination.x).toBe(beforeInvite.x + 70);
  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) navigations++;
  });
  await page.mouse.click(destination.x, destination.y);
  await page.clock.runFor(1400);
  // A short invited trip is walked on its legs now, which takes longer than the old hop: let it finish.
  for (let i = 0; i < 12 && (await evidence(page)).outing; i++) await page.clock.runFor(250);
  const afterInvite = await evidence(page);
  expect(navigations).toBe(0);
  expect(Math.abs(afterInvite.x - destination.x), JSON.stringify({ beforeInvite, afterInvite, destination })).toBeLessThan(1);
  expect(Math.abs(afterInvite.y - destination.y)).toBeLessThan(1);
  expect(errors).toEqual([]);
});

test("scene refinement: miniature reversals settle smoothly and reduced motion composes immediately", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  await page.goto(publicRouteUrl("/projects/la-jolla/"), { waitUntil: "load" });
  const host = page.locator("[data-miniature]");
  await host.scrollIntoViewIfNeeded();
  await expect(host).toHaveAttribute("data-state", "ready", { timeout: sceneWait(30000) });
  await expect(host).toHaveAttribute("data-running", "true");
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  const scene = host.locator(".footer-coast__scene");
  const pose = () => host.evaluate((e) => e.getCoastEvidence());
  const before = await pose();
  await scene.press("ArrowLeft");
  expect((await pose()).renderedOrbit).toEqual(before.renderedOrbit);
  await page.clock.runFor(100);
  const traveling = await pose();
  expect(traveling.renderedOrbit[0]).toBeLessThan(0);
  expect(traveling.renderedOrbit[0]).toBeGreaterThan(traveling.orbit[0]);
  expect(traveling.motion.orbitX).toBeLessThan(0);
  await scene.press("ArrowRight");
  expect((await pose()).renderedOrbit).toEqual(traveling.renderedOrbit);
  expect((await pose()).motion.orbitX).toBe(traveling.motion.orbitX);
  await page.clock.runFor(900);
  expect(Math.abs((await pose()).renderedOrbit[0])).toBeLessThan(0.001);
  await scene.press("ArrowLeft");
  await page.clock.runFor(100);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(host).toHaveAttribute("data-running", "false");
  await scene.press("Home");
  const still = await pose();
  expect(still.renderedOrbit).toEqual([0, 0]);
  expect(still.motion).toEqual({});
  await page.clock.runFor(500);
  expect((await pose()).frames).toBe(still.frames);
  expect((await pose()).resources).toEqual(before.resources);
  expect(errors).toEqual([]);
});

test("duh mobile: scrolling and browser-bar resizing preserve position and settle without jumps", async ({ page, isMobile }, testInfo) => {
  test.skip(!isMobile);
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page);
  await page.evaluate(() => document.querySelector("[data-duh-playground]").scrollIntoView({ block: "center", behavior: "instant" }));
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  await page.clock.runFor(600);
  await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
  await settle(page);
  await page.clock.runFor(100);
  const original = await page.locator("#main").innerText();
  const before = await evidence(page);
  await page.evaluate(() => {
    window.duhViewportFrames = [];
    window.duhViewportSampling = true;
    function sample() {
      const e = document.querySelector(".duh-companion").getDuhEvidence();
      window.duhViewportFrames.push({ x: e.x, y: e.y, visible: e.visible });
      if (window.duhViewportSampling) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => window.scrollBy({ top: 35, behavior: "instant" }));
    await page.clock.runFor(40);
    const p = await evidence(page);
    expect(Math.hypot(p.x - before.x, p.y - before.y)).toBeLessThan(1);
  }
  await page.clock.runFor(2200);
  const size = page.viewportSize();
  const atResize = await evidence(page);
  await page.setViewportSize({ width: size.width, height: Math.max(430, size.height - 220) });
  await page.clock.runFor(16);
  const early = await evidence(page);
  expect(Math.hypot(early.x - atResize.x, early.y - atResize.y)).toBeLessThan(1);
  await page.clock.runFor(2600);
  const settled = await evidence(page);
  expect(settled.recovering).toBe(false);
  expect(settled.x).toBeGreaterThanOrEqual(settled.bounds.left - 1);
  expect(settled.x).toBeLessThanOrEqual(settled.bounds.right + 1);
  expect(settled.y).toBeLessThanOrEqual(settled.bounds.bottom + 1);
  const frames = await page.evaluate(() => {
    window.duhViewportSampling = false;
    return window.duhViewportFrames;
  });
  expect(Math.max(...frames.slice(1).map((p, i) => Math.hypot(p.x - frames[i].x, p.y - frames[i].y)))).toBeLessThan(18);
  expect(await page.locator("#main").innerText()).toBe(original);
  expect(settled.viewport.height).toBeCloseTo(await page.evaluate(() => visualViewport.height), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.runFor(50);
  await expect.poll(async () => (await evidence(page)).reduced).toBe(true);
  // The browser delivers scroll separately from the virtual clock. Start
  // measuring the quiet interval only once the page has received the event.
  const scrollCaption = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          window.addEventListener("scroll", () => resolve(true), { once: true });
          window.scrollBy({ top: 90, behavior: "instant" });
        })
    );
  const quiet = await evidence(page);
  await page.evaluate(stepWatcher);
  await scrollCaption();
  await page.clock.runFor(80);
  const moving = await evidence(page);
  expect(moving.navigating).toBe(true);
  expect(moving.x).toBeCloseTo(quiet.x, 1);
  expect(moving.y).toBeCloseTo(quiet.y, 1);

  // After the scroll, reduced motion permits a short slide off the caption.
  // Checking the old coordinates here used to reward obscuring its button.
  await page.clock.runFor(500);
  await settle(page);
  const clear = await evidence(page);
  expect(clear).toMatchObject({ visible: true, journey: null, navigating: false, blockers: [] });
  const seen = await steps(page);
  expectNoJump(seen, "after scrolling the playground with reduced motion");
  expect(seen.trips.filter((trip) => trip !== "slide")).toEqual([]);

  // The user's explicit pause still holds the viewport position after a scroll.
  await pause(page);
  await scrollCaption();
  await page.clock.runFor(500);
  const paused = await evidence(page);
  expect(paused).toMatchObject({ paused: true, navigating: false, journey: null });
  expect(paused.x).toBeCloseTo(clear.x, 1);
  expect(paused.y).toBeCloseTo(clear.y, 1);
  await page.screenshot({ path: testInfo.outputPath("mobile-scroll-settled.png") });
  expect(errors).toEqual([]);
});

test("duh mobile: settles clear of the research sketch and the Connect miniature", async ({ page, isMobile }, testInfo) => {
  test.skip(!isMobile, "Phones leave no reading margin beside these figures; desktop perches in the gutter.");
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page, "/");
  // The research canvas is aria-hidden for assistive tech, but it is still the section's primary figure.
  for (const selector of ["[data-research-motion][data-duh-protect]", "figure.coastal-miniature"]) {
    const figure = page.locator(selector).first();
    await figure.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
    for (const wait of [3000, 4000]) {
      await page.clock.runFor(wait);
      const duh = await evidence(page);
      const box = await figure.boundingBox();
      const half = 28;
      const overlaps =
        duh.visible &&
        Boolean(box) &&
        duh.x + half > box.x &&
        duh.x - half < box.x + box.width &&
        duh.y + half > box.y &&
        duh.y - half < box.y + box.height;
      expect(overlaps, `duh rests on ${selector} ${wait} ms after scrolling`).toBe(false);
    }
  }
  await page.screenshot({ path: testInfo.outputPath("mobile-figure-clearance.png") });
  expect(errors).toEqual([]);
});

test("duh mobile: resting on its own, it keeps off the home headline, its text and its buttons", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The phone keeps the wider berth; desktop has the margins.");
  test.setTimeout(process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1" ? 600000 : 240000);
  await page.clock.install({ time: new Date("2026-10-09T22:00:00Z") });
  const errors = await open(page, "/");
  // Duh always has a seat: on the first screen it is visible, its whole body inside the viewport,
  // and off the headline (all of its block), the hero's lines of text and its buttons.
  const check = async (label) => {
    const duh = await evidence(page);
    expect(duh.visible, `duh is visible ${label}`).toBe(true);
    const found = await page.evaluate(({ x, y }) => {
      const body = { left: x - 31, right: x + 31, top: y - 26, bottom: y + 30 };
      const meets = (r) => r.width && r.left < body.right && r.right > body.left && r.top < body.bottom && r.bottom > body.top;
      const h1 = document.querySelector("h1");
      const hero = h1?.closest("section,header,div") || document;
      const hit = [];
      if (h1 && meets(h1.getBoundingClientRect())) hit.push("h1");
      for (const p of hero.querySelectorAll("p")) {
        const range = document.createRange();
        range.selectNodeContents(p);
        for (const r of range.getClientRects()) if (meets(r)) hit.push(`p "${p.textContent.trim().slice(0, 24)}"`);
      }
      // Buttons and links drawn as buttons; a large photograph that opens a record may lie under a corner.
      for (const n of document.querySelectorAll("#main a, #main button")) {
        const r = n.getBoundingClientRect();
        if (r.width * r.height >= 40000 || !meets(r) || n.closest("p,li")) continue;
        // Only a control someone can see and reach: the first thing at its centre, under Duh.
        const top = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find((e) => !e.closest(".duh-companion"));
        if (top && (top === n || n.contains(top))) hit.push(`${n.tagName} "${n.textContent.trim().slice(0, 24)}"`);
      }
      const inside = body.left >= 0 && body.right <= innerWidth && body.top >= 0 && body.bottom <= innerHeight;
      return { hit, inside };
    }, duh);
    expect(found.inside, `duh's body is inside the viewport ${label}`).toBe(true);
    expect(found.hit, `duh rests on the hero ${label}`).toEqual([]);
  };
  for (const scroll of [0, 900, 0]) {
    await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), scroll);
    for (const wait of [3000, 6000]) {
      await page.clock.runFor(wait);
      if (scroll === 0) await check(`in 2D at scroll ${scroll}, ${wait} ms`);
    }
  }
  // The same seat in 3D home mode (outside full screen).
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("[data-home-desk-scene]")).toHaveAttribute("data-scene-state", "ready", { timeout: sceneWait(120000) });
  // On a software renderer every virtual frame of the 3D home is drawn on the CPU: 4 s at 60 Hz is
  // 240 full frames, and on the hosted runner the page stopped answering before the check. Draw at
  // the scenes' shared 10 Hz proof cadence there; each frame still advances the whole elapsed time,
  // so Duh walks the same 4 s to its seat. A GPU keeps every frame.
  await useSoftwareSceneCadence(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.clock.runFor(4000);
  await check("in 3D mode at the top");
  // A dot (and its full hit target) must fit outside the picture itself.
  // Look again once the ordinary first fruit morph would have started.
  const pictureClear = async () => {
    const result = await page.evaluate(() => {
      const el = document.querySelector(".duh-companion");
      const scene = document.querySelector("[data-home-desk-scene]").getBoundingClientRect();
      const hit = el.querySelector(".duh-hit").getBoundingClientRect();
      const canvas = el.querySelector("canvas"),
        r = canvas.getBoundingClientRect();
      const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      let over = 0,
        visible = 0;
      for (let y = 0; y < canvas.height; y++)
        for (let x = 0; x < canvas.width; x++) {
          if (pixels[(y * canvas.width + x) * 4 + 3] <= 64) continue;
          const xx = r.left + ((x + 0.5) * r.width) / canvas.width,
            yy = r.top + ((y + 0.5) * r.height) / canvas.height;
          if (xx >= 0 && yy >= 0 && xx < innerWidth && yy < innerHeight) visible++;
          if (xx > scene.left && xx < scene.right && yy > scene.top && yy < scene.bottom) over++;
        }
      return { over, visible, hit: hit.bottom > scene.top && hit.top < scene.bottom && hit.left < scene.right && hit.right > scene.left };
    });
    expect(result.visible).toBeGreaterThan(100);
    expect(result).toMatchObject({ over: 0, hit: false });
  };
  await pictureClear();
  await page.clock.runFor(3400);
  await pictureClear();
  // A script-made key event whose target is the document itself is ignored, not thrown on.
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true })));
  expect(errors).toEqual([]);
});

test("duh mobile: capture survives viewport resize, release throws, and extra touches cancel safely", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile);
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const errors = await open(page, "/blog/2024/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("footer [data-footer-coast]")).toHaveAttribute("data-state", "ready", { timeout: sceneWait(30000) });
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  await reset(page);
  await page.clock.runFor(1200);
  // The async footer may change its focusable area after its first render.
  await expect
    .poll(
      async () => {
        await page.clock.runFor(100);
        const p = await evidence(page);
        return page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.classList.contains("duh-hit"), p);
      },
      { timeout: 5000, intervals: [100] }
    )
    .toBe(true);
  const start = await evidence(page);
  const touch = browserName === "chromium" ? await page.context().newCDPSession(page) : null;
  const timestamp = Date.now() / 1000;
  if (touch) await touch.send("Input.dispatchTouchEvent", { type: "touchStart", timestamp, touchPoints: [{ x: start.x, y: start.y, id: 1 }] });
  else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
  }
  await expect.poll(() => evidence(page).then((e) => e.held)).toBe(true);
  expect((await evidence(page)).recovering).toBe(false);
  const pointer = (await evidence(page)).pointerId;
  const size = page.viewportSize();
  await page.setViewportSize({ width: size.width, height: size.height - 100 });
  await page.clock.runFor(32);
  expect((await evidence(page)).held).toBe(true);
  expect((await evidence(page)).pointerId).toBe(pointer);
  expect((await evidence(page)).y).toBeCloseTo(start.y, 1);
  if (touch) {
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      timestamp: timestamp + 0.04,
      touchPoints: [{ x: start.x - 25, y: start.y - 30, id: 1 }],
    });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      timestamp: timestamp + 0.08,
      touchPoints: [{ x: start.x - 65, y: start.y - 70, id: 1 }],
    });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", timestamp: timestamp + 0.1, touchPoints: [] });
  } else {
    await releaseQuickly(page, [
      { x: start.x - 25, y: start.y - 30 },
      { x: start.x - 65, y: start.y - 70 },
    ]);
    await page.mouse.up();
  }
  await expect.poll(() => evidence(page).then((e) => e.state)).toBe("AIRBORNE");
  const released = await evidence(page);
  expect(released.vx).toBeLessThan(-100);
  expect(released.vy).toBeLessThan(-100);
  expect(Math.hypot(released.vx, released.vy)).toBeLessThanOrEqual(1200);
  await reset(page);
  await page.clock.runFor(2200);
  const p = await evidence(page);
  expect(p.recovering).toBe(false);
  if (touch) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: p.x, y: p.y, id: 1 }] });
    await expect.poll(() => evidence(page).then((e) => e.held)).toBe(true);
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: p.x, y: p.y, id: 1 },
        { x: 30, y: 450, id: 2 },
      ],
    });
    await expect.poll(() => evidence(page).then((e) => e.held)).toBe(false);
    await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    expect((await evidence(page)).roughThrows).toBe(0);
    await page.clock.resume();
    await page.goto(publicRouteUrl("/projects/p/"), { waitUntil: "load" });
    const scroll = await page.evaluate(() => scrollY);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 40, y: 500, id: 7 }] });
    for (const y of [470, 410, 350, 290, 230]) {
      await page.waitForTimeout(30);
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 40, y, id: 7 }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scroll);
    await touch.detach();
  } else {
    // WebKit's driver exposes native tap and mouse capture, not a touch-drag API.
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect((await evidence(page)).held).toBe(false);
    await page.touchscreen.tap(p.x, p.y);
    expect((await evidence(page)).mood).toBe("happy");
    await page.clock.resume();
    await page.goto(publicRouteUrl("/projects/p/"), { waitUntil: "load" });
    const scroll = await page.evaluate(() => scrollY);
    // Mobile WebKit has neither a wheel nor touch-drag driver API.
    // Its scroll/viewport rendering is checked here; native panning is above.
    await page.evaluate(() => window.scrollBy({ top: 260, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scroll);
  }
  expect(await page.locator(".duh-hit").evaluate((e) => getComputedStyle(e).touchAction)).toBe("none");
  expect(await page.locator("body").evaluate((e) => getComputedStyle(e).touchAction)).not.toBe("none");
  expect(errors).toEqual([]);
});

// Text rectangles of prose under a box, in viewport coordinates.
const proseUnder = (page, box) =>
  page.evaluate((box) => {
    const hits = [];
    for (const node of document.querySelectorAll(
      "#markdown-content p, #markdown-content li, #markdown-content h2, #markdown-content h3, article p"
    )) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects())
        if (r.width > 1 && r.left < box.x2 && r.right > box.x1 && r.top < box.y2 && r.bottom > box.y1) hits.push([r.left, r.top, r.width, r.height]);
    }
    return hits;
  }, box);

test("duh: dropped under the top bar, it hangs by its hands and the swing comes to rest", async ({ page, isMobile }) => {
  // The blog index leaves clear room under the top bar at every width (a project page puts its
  // title right below it, so there is no edge to hang from there).
  const errors = await open(page, "/blog/");
  const barEdge = () => evidence(page).then((e) => e.edges.filter((d) => d.bar && d.kind === "hang").sort((p, q) => q.x2 - q.x1 - (p.x2 - p.x1))[0]);
  await expect.poll(barEdge, { timeout: 8000 }).toBeTruthy();
  const bar = await barEdge();
  const x = Math.round((bar.x1 + bar.x2) / 2);
  await dropDuhOn(page, isMobile, { x, y: Math.round(bar.y + 46) });
  await expect.poll(() => evidence(page).then((e) => e.hold?.kind === "hang" && e.hold.bar), { timeout: 4000 }).toBe(true);
  // The swing dies away, and the hands stay on the bar's lower edge.
  await expect
    .poll(() => evidence(page).then((e) => e.hold && Math.abs(e.hold.angle) < 0.02 && e.hold.energy < 1), { timeout: sceneWait(20000) })
    .toBe(true);
  const rested = await evidence(page);
  expect(rested.state).toBe("HANG");
  expect(Math.abs(rested.hold.y - bar.y)).toBeLessThan(3);
  expect(Math.abs(rested.hold.x - x)).toBeLessThan(80);
  expect(rested.y).toBeGreaterThan(rested.hold.y);
  expect(rested.limbs).toBeGreaterThan(0.9);
  expect(errors).toEqual([]);
});

test("duh: a short trip is walked, and a planted foot never slides", async ({ page, isMobile }) => {
  const errors = await open(page);
  // On a phone this page's first screen has no clear floor, so Duh starts peeking from the bottom
  // edge, where it does not walk. Invite it onto the playground's floor first.
  await expect.poll(() => evidence(page).then((e) => e.state), { timeout: 10000 }).toBe("REST");
  if (isMobile && (await evidence(page)).peek) {
    await page.locator("[data-duh-playground]").scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
    await expect.poll(() => evidence(page).then((e) => e.state === "REST" && !e.outing), { timeout: 10000 }).toBe(true);
  }
  const start = await evidence(page);
  // The walk goes only where the path is clear of reading; on a phone the floor is narrow, so take
  // the longest clear trip of a few on either side, as a short wander would.
  const away = start.x > page.viewportSize().width / 2 ? -1 : 1;
  const candidates = [130, 100, 75].flatMap((d) => [away * d, -away * d]);
  await page.evaluate(() => {
    const host = document.querySelector(".duh-companion");
    window.__duhDrift = { max: 0, samples: 0, steps: 0, began: false, end: null };
    let last = null;
    const tick = () => {
      const e = host.getDuhEvidence();
      // Where this trip ends: the first frame after it with no outing (a later wander is not this trip).
      if (e.outing === "walk") window.__duhDrift.began = true;
      else if (window.__duhDrift.began && !window.__duhDrift.end) window.__duhDrift.end = { x: e.x, y: e.y };
      if (e.gait.walking && last) {
        e.gait.feet.forEach((f, i) => {
          if (f.planted && last[i].planted) {
            window.__duhDrift.max = Math.max(window.__duhDrift.max, Math.abs(f.x - last[i].x));
            window.__duhDrift.samples++;
          }
        });
        window.__duhDrift.steps = e.gait.steps;
      }
      last = e.gait.walking ? e.gait.feet : null;
      if (!window.__duhDrift.end || e.gait.walking) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const dx = await page.locator(".duh-companion").evaluate((host, list) => list.find((d) => host.duhWalk(d)) ?? null, candidates);
  expect(dx, "a short clear trip from the resting place").not.toBeNull();
  await expect.poll(() => evidence(page).then((e) => e.gait.walking), { timeout: 2000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => Boolean(window.__duhDrift.end)), { timeout: 8000 }).toBe(true);
  const drift = await page.evaluate(() => window.__duhDrift);
  const end = drift.end;
  const goal = Math.min(start.bounds.right - 18, Math.max(start.bounds.left + 18, start.x + dx));
  expect(drift.samples).toBeGreaterThan(30);
  expect(drift.max).toBe(0);
  expect(drift.steps).toBeGreaterThanOrEqual(4);
  expect(Math.abs(end.x - goal)).toBeLessThan(12);
  expect(Math.abs(end.y - start.y)).toBeLessThan(4);
  expect(errors).toEqual([]);
});

test("duh: dropped over prose, it will not hold where it would cover text", async ({ page, isMobile }) => {
  const errors = await open(page, "/blog/2026/research-skills-starter-pack/");
  await page.evaluate(() => document.fonts.ready);
  const target = await page.evaluate(() => {
    const p = [...document.querySelectorAll("#markdown-content p")].find((n) => {
      const r = n.getBoundingClientRect();
      return r.height > 60 && r.top > 120 && r.bottom < innerHeight - 60;
    });
    if (!p) return null;
    const r = p.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
  });
  expect(target, "a paragraph of at least three lines inside the first screen").not.toBeNull();
  await dropDuhOn(page, isMobile, target);
  await expect.poll(() => evidence(page).then((e) => !e.held && ["REST", "HANG", "SIT"].includes(e.state)), { timeout: 15000 }).toBe(true);
  const e = await evidence(page);
  // Never hung or seated on prose: any hold it took keeps the body clear of text.
  if (e.hold) {
    const ink = await proseUnder(page, { x1: e.x - 26, x2: e.x + 26, y1: e.y - 22, y2: e.y + 26 });
    expect(ink, JSON.stringify(e.hold)).toEqual([]);
  }
  expect(e.hold?.kind === "hang" || e.hold?.kind === "sit" ? Math.hypot(e.hold.x - target.x, e.hold.y - target.y) > 20 : true).toBe(true);
  // Wherever it came to rest, its body does not cover the paragraph it was dropped on.
  const ink = await proseUnder(page, { x1: e.x - 26, x2: e.x + 26, y1: e.y - 22, y2: e.y + 26 });
  expect(ink).toEqual([]);
  expect(errors).toEqual([]);
});

// ---- Duh's own life (assets/js/companion/duh-life.mjs, duh-acts.mjs). The studio plays each piece by
// name; the machine's own timing is covered by test/duh-life.test.mjs under a fake clock.
async function openStudio(page, look = "realistic") {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.clock.install({ time: new Date("2026-10-09T13:00:00") });
  await page.clock.pauseAt(new Date("2026-10-09T13:00:01"));
  await page.goto(publicRouteUrl("/duh/studio/") + "?look=" + look, { waitUntil: "load" });
  await expect(page.locator(".duh-companion")).toHaveCount(1);
  for (let i = 0; i < 80 && !(await evidence(page).then((e) => e.frames)); i++) await page.clock.runFor(100);
  // The floor comes after the stages of every piece: Duh comes to it when it is in view.
  await page.locator("[data-duh-studio-stage]").scrollIntoViewIfNeeded();
  await page.clock.runFor(1500);
  await settle(page);
  // Wait through the landing wobble before checking the resting pose.
  await page.clock.runFor(800);
  return errors;
}

test("duh: the studio plays every piece by name, to its end, back at rest", async ({ page }) => {
  const errors = await openStudio(page);
  for (const name of ["street-dance", "heel-toe", "body-wave", "ballet", "workout", "cooking", "climb"]) {
    await page.locator(`[data-duh-play="${name}"]`).click();
    await page.clock.runFor(100);
    for (let i = 0; i < 60 && (await evidence(page)).journey; i++) await page.clock.runFor(100);
    await page.clock.runFor(60);
    const started = await evidence(page);
    expect(started.act, name).toBe(name);
    if (name === "climb") await expect(page.locator("[data-duh-studio-rock]")).toBeVisible();
    if (name === "body-wave" && page.viewportSize()?.width <= 390) {
      await expect(page.locator("[data-duh-studio-rock]")).toBeHidden();
    }
    expect(started.actLength, name).toBeGreaterThan(5);
    expect(started.actLength, name).toBeLessThan(12.5);
    await page.clock.runFor(started.actLength * 1000 + 600);
    const after = await evidence(page);
    expect(after.act, name).toBeNull();
    // Nothing the machine wanted cut it short, and the climb ends seated on the rock.
    if (name === "climb") expect(after.hold?.kind).toBe("sit");
  }
  expect(errors).toEqual([]);
});

test("duh: a pat on the head is answered apart from a poke, and music brings an instrument then a bow", async ({ page }) => {
  const errors = await openStudio(page);
  await page.locator("[data-duh-pat]").click();
  await page.clock.runFor(100);
  expect((await evidence(page)).act).toBe("pat-bounce");
  await page.clock.runFor(3000);
  await page.locator("[data-duh-poke]").click();
  await page.clock.runFor(100);
  expect((await evidence(page)).act).toBeNull();
  // On a phone, reaching a song puts the floor above the viewport. The real
  // button must bring the performer back and let the music start after the scroll.
  const perform = async (name) => {
    const button = page.locator(`[data-duh-music="${name}"]`);
    if (await page.evaluate(() => matchMedia("(pointer: coarse)").matches)) await button.tap();
    else await button.click();
  };
  await perform("paint");
  await page.clock.runFor(2300);
  await expect(page.locator("[data-duh-studio-stage]")).toBeInViewport();
  const playing = await evidence(page);
  expect(playing.life.state).toBe("music");
  expect(playing.pose.prop).toBe("mandolin");
  const phone = page.viewportSize().width === 390;
  if (phone) {
    await expect(page.locator("[data-duh-studio-rock]")).toBeHidden();
    await expect(page.locator('[data-duh-music=""]')).toBeInViewport({ ratio: 1 });
  }
  await perform("");
  await page.clock.runFor(300);
  expect((await evidence(page)).act).toBe("music-out");
  expect((await evidence(page)).music).toBeNull();
  if (phone) await expect(page.locator("[data-duh-studio-rock]")).toBeHidden();
  await page.clock.runFor(2500);
  expect((await evidence(page)).life.state).toBe("rest");
  expect(errors).toEqual([]);
});

test("duh: a song in three keeps its place as Graphite changes the sway to half time and back", async ({ page }) => {
  const errors = await openStudio(page);
  const windows = page.locator('[data-duh-music="all-the-windows-open"]');
  if (await page.evaluate(() => matchMedia("(pointer: coarse)").matches)) await windows.tap();
  else await windows.click();
  await page.clock.runFor(2300);
  const first = await evidence(page);
  expect(first.act).toBe("music-sway");
  expect(first.music.bpm).toBe(90);
  let previous = first;
  for (const [look, ms] of [
    ["realistic", 2000],
    ["pencil", 4000],
    ["realistic", 2000],
  ]) {
    await page.evaluate((id) => window.siteArt.set(id), look);
    await page.clock.runFor(ms);
    const next = await evidence(page);
    expect(next.life.look).toBe(look);
    expect(next.act).toBe(first.act);
    expect(next.actsPlayed).toBe(first.actsPlayed);
    expect(Math.abs(next.actTime - previous.actTime - 3)).toBeLessThan(0.04);
    expect(Math.abs(next.pose.body[0] - previous.pose.body[0])).toBeLessThan(0.2);
    previous = next;
  }
  expect(errors).toEqual([]);
});

test("duh: Graphite noir keeps its own temperament", async ({ page }) => {
  const errors = await openStudio(page, "pencil");
  const e = await evidence(page);
  expect(e.life.look).toBe("pencil");
  // Its rest: arms down its sides, in front of the body, eyes low.
  expect(e.pose?.front).toBe(true);
  await page.locator('[data-duh-play="ballet"]').click();
  await page.clock.runFor(100);
  for (let i = 0; i < 60 && (await evidence(page)).journey; i++) await page.clock.runFor(100);
  await page.clock.runFor(60);
  // Slower: the same ballet takes longer than in Photoreal.
  expect((await evidence(page)).actLength).toBeGreaterThan(10);
  // The graphite shadow stays below the key light, even halfway through a roll.
  const samples = await page.evaluate(async () => {
    const folder = new URL("../../assets/js/companion/", location.href);
    const { createDuhPortrait } = await import(new URL("duh-portrait.mjs", folder).href);
    const { duhLook } = await import(new URL("duh-looks.mjs", folder).href);
    const canvas = document.createElement("canvas");
    const portrait = createDuhPortrait(canvas);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const scale = canvas.width / 128;
    const results = [];
    for (const theme of ["noon", "evening"]) {
      const look = duhLook("pencil", theme);
      for (let i = 0; i < 8; i++) {
        portrait.draw({ theme, look, turn: (i * Math.PI) / 4, still: true, grounded: false });
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let top = 0,
          bottom = 0,
          chroma = 0;
        for (let j = 0; j < pixels.length; j += 4) {
          const x = (((j / 4) % canvas.width) + 0.5) / scale - 64;
          const y = (Math.floor(j / 4 / canvas.width) + 0.5) / scale - 63;
          chroma = Math.max(chroma, Math.abs(pixels[j] - pixels[j + 1]), Math.abs(pixels[j] - pixels[j + 2]));
          // Exclude the eyes and the outline.
          const r = Math.hypot(x, y);
          if (r < 17 || r > 25) continue;
          if (y < 0) top += pixels[j];
          else bottom += pixels[j];
        }
        results.push({ brighterAbove: top > bottom, chroma });
      }
    }
    return results;
  });
  for (const sample of samples) expect(sample).toEqual({ brighterAbove: true, chroma: 0 });
  expect(errors).toEqual([]);
});

// What Duh's drawn pixels cover where it rests: past the visual viewport, words, pictures of people,
// controls, and fixed or sticky things. Read from the canvas itself, so limbs, props and forms count.
async function restCover(page) {
  return page.evaluate(() => {
    const el = document.querySelector(".duh-companion");
    const e = el.getDuhEvidence();
    const canvas = el.querySelector("canvas");
    const vv = window.visualViewport;
    const V = { left: vv.offsetLeft, top: vv.offsetTop, right: vv.offsetLeft + vv.width, bottom: vv.offsetTop + vv.height };
    const cr = canvas.getBoundingClientRect();
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    const step = canvas.width / cr.width;
    const pts = [];
    for (let y = 0; y < cr.height; y++)
      for (let x = 0; x < cr.width; x++)
        if (data[(Math.floor(y * step) * canvas.width + Math.floor(x * step)) * 4 + 3] > 64) pts.push([cr.left + x + 0.5, cr.top + y + 0.5]);
    const inView = (r) => r.width > 0 && r.height > 0 && r.bottom > V.top && r.top < V.bottom && r.right > V.left && r.left < V.right;
    const seen = (n) => {
      for (; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.05) return false;
      }
      return true;
    };
    const mine = (n) => n.closest(".duh-companion");
    const text = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement;
      if (!n.data.trim() || !p || mine(p) || p.closest("script,style,noscript,template,.duh-sr-only,.sr-only,.visually-hidden")) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter(inView);
      if (rects.length && seen(p)) for (const r of rects) text.push({ r, what: n.data.trim().slice(0, 24) });
    }
    const people = [];
    for (const img of document.querySelectorAll("img,picture,canvas,video")) {
      if (mine(img)) continue;
      const who = `${img.alt || ""} ${img.className || ""} ${img.getAttribute("src") || ""}`;
      if (!/portrait|headshot|avatar|profile|sirui_pic|photo of/i.test(who)) continue;
      const r = img.getBoundingClientRect();
      let round = false;
      for (let n = img, i = 0; n && i < 4; n = n.parentElement, i++) {
        const q = n.getBoundingClientRect();
        if (Math.abs(q.width - r.width) > 4 || Math.abs(q.height - r.height) > 4) continue;
        const radius = getComputedStyle(n).borderTopLeftRadius;
        round ||= radius.endsWith("%") ? parseFloat(radius) >= 40 : parseFloat(radius) >= Math.min(q.width, q.height) * 0.4;
      }
      if (inView(r) && seen(img)) people.push({ r, round, what: img.alt || img.tagName });
    }
    const controls = [];
    for (const c of document.querySelectorAll(
      "a[href],button,input,select,textarea,summary,[role=button],[role=link],[tabindex]:not([tabindex='-1'])"
    )) {
      if (mine(c) || !seen(c)) continue;
      const r = c.getBoundingClientRect();
      // A control is something pressed; a scene one pans or a card that is one link is a large surface.
      // A link that wraps in a paragraph is its line boxes, not the box around them.
      if (r.width * r.height >= 40000) continue;
      const what = (c.getAttribute("aria-label") || c.textContent || c.tagName).trim().slice(0, 24);
      for (const line of c.getClientRects()) if (inView(line)) controls.push({ r: line, what });
    }
    const floating = [];
    const area = (V.right - V.left) * (V.bottom - V.top);
    for (const n of document.body.querySelectorAll("*")) {
      if (mine(n)) continue;
      const cs = getComputedStyle(n);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      const r = n.getBoundingClientRect();
      if (!inView(r) || r.width * r.height > area * 0.6 || !seen(n)) continue;
      if (cs.position === "sticky" && !(Math.abs(r.top - parseFloat(cs.top)) < 1.5)) continue;
      floating.push({ r, what: "." + [...n.classList].slice(0, 2).join(".") });
    }
    const over = (list) => {
      let px = 0;
      const what = new Set();
      for (const [x, y] of pts)
        for (const { r, round, what: w } of list)
          if (
            x >= r.left &&
            x < r.right &&
            y >= r.top &&
            y < r.bottom &&
            (!round || ((x - (r.left + r.right) / 2) / (r.width / 2)) ** 2 + ((y - (r.top + r.bottom) / 2) / (r.height / 2)) ** 2 <= 1)
          ) {
            px++;
            what.add(w);
            break;
          }
      return { px, what: [...what].slice(0, 4) };
    };
    // For a peek: the least any place along the bottom edge could cover of controls, fixed things and
    // faces (the same drawing slid sideways, 1 px inside the viewport). A full-width button or a wrapped
    // link across the whole bottom strip leaves no place that covers nothing.
    let least = null;
    if (e.peek && pts.length) {
      const hard = [...people, ...controls, ...floating];
      const minX = Math.min(...pts.map((p) => p[0])) - 0.5,
        maxX = Math.max(...pts.map((p) => p[0])) + 0.5;
      for (let dx = V.left + 1 - minX; maxX + dx <= V.right - 1; dx += 2) {
        let px = 0;
        for (const [x, y] of pts)
          if (
            hard.some(
              ({ r, round }) =>
                x + dx >= r.left &&
                x + dx < r.right &&
                y >= r.top &&
                y < r.bottom &&
                (!round || ((x + dx - (r.left + r.right) / 2) / (r.width / 2)) ** 2 + ((y - (r.top + r.bottom) / 2) / (r.height / 2)) ** 2 <= 1)
            )
          )
            px++;
        if (least === null || px < least) least = px;
        if (!least) break;
      }
    }
    let top = Infinity,
      bottom = -Infinity,
      outside = 0;
    for (const [x, y] of pts) {
      top = Math.min(top, y - 0.5);
      bottom = Math.max(bottom, y + 0.5);
      outside = Math.max(outside, V.left - x + 0.5, x + 0.5 - V.right, V.top - y + 0.5, y + 0.5 - V.bottom);
    }
    return {
      least,
      peek: e.peek,
      visible: e.visible && getComputedStyle(el).visibility !== "hidden",
      drawn: pts.length,
      outside: Math.max(0, Math.round(outside)),
      visibleHeight: Math.round(Math.min(bottom, V.bottom) - Math.max(top, V.top)),
      text: over(text),
      people: over(people),
      controls: over(controls),
      floating: over(floating),
    };
  });
}
// At rest Duh covers nothing, or it peeks: half behind the bottom edge, its eyes above it, covering
// a thin strip that is never a control, a fixed thing or a face where any place along the edge is free
// of them; where none is (a full-width button along the bottom), no more than the least it could.
function expectRestCover(cover, label) {
  expect(cover.visible, `duh is visible ${label}`).toBe(true);
  if (cover.peek) {
    expect(cover.visibleHeight, `the peek shows its eyes and the top of it ${label}`).toBeGreaterThanOrEqual(20);
    expect(cover.visibleHeight, `the peek is half behind the edge ${label}`).toBeLessThanOrEqual(38);
    expect(cover.floating, `the peek covers no fixed thing ${label}`).toMatchObject({ px: 0 });
    if (cover.least === 0) {
      expect(cover.controls, `the peek covers no control ${label}`).toMatchObject({ px: 0 });
      expect(cover.people, `the peek covers no face ${label}`).toMatchObject({ px: 0 });
    }
    // Where every place crosses a control or a picture of a person: within 25% (and 120 px²) of the
    // least, since the choice is made on boxes a little wider than the drawing.
    else
      expect(cover.controls.px + cover.people.px, `the peek covers as little as any place could ${label}`).toBeLessThanOrEqual(
        cover.least * 1.25 + 120
      );
    return;
  }
  expect(cover.outside, `duh is wholly inside the viewport ${label}`).toBe(0);
  expect(cover.text, `duh covers no words ${label}`).toMatchObject({ px: 0 });
  expect(cover.people, `duh covers no face ${label}`).toMatchObject({ px: 0 });
  expect(cover.controls, `duh covers no control ${label}`).toMatchObject({ px: 0 });
  expect(cover.floating, `duh covers no fixed thing ${label}`).toMatchObject({ px: 0 });
}

// A scroll can start a trip from one peek to another. During that trip the drawing
// stays half sunk but the destination is not marked as a peek until arrival.
// Observe the new layout and the end of the trip before testing the drawn pixels.
async function scrollToRest(page, top) {
  const before = await evidence(page);
  const moved = await page.evaluate((top) => {
    const start = scrollY;
    scrollTo({ top, behavior: "instant" });
    return scrollY !== start;
  }, top);
  for (let step = 0; step < 40; step++) {
    await page.clock.runFor(200);
    const e = await evidence(page);
    if (moved && e.layoutScans <= before.layoutScans) continue;
    if (e.arrived && !e.navigating && !e.journey && e.state === "REST" && e.sink === (e.peek ? 1 : 0)) return;
  }
  const { state, journey, peek, sink, navigating, layoutScans } = await evidence(page);
  throw new Error(`Duh did not settle at ${page.url()} scroll ${top}: ${JSON.stringify({ state, journey, peek, sink, navigating, layoutScans })}`);
}

test("duh mobile: at rest on seven pages it covers no words, face, control or fixed thing, or it peeks", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The phone is where a clear place runs out.");
  test.setTimeout(300000);
  await page.clock.install({ time: new Date("2026-10-09T22:00:00Z") });
  const errors = collectRuntimeErrors(page);
  for (const route of [
    "/",
    "/blog/2026/build-your-portfolio-website/",
    "/blog/2026/don-norman-design-lab-talk/",
    "/blog/",
    "/projects/light-paths/",
    "/publications/",
    "/cv/",
  ]) {
    await preparePage(page, "light");
    await page.goto(publicRouteUrl(route), { waitUntil: "load" });
    await expect(page.locator(".duh-companion")).toHaveCount(1);
    await page.clock.runFor(3000);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (const share of [0, 0.35, 0.7]) {
      await scrollToRest(page, Math.round(max * share));
      expectRestCover(await restCover(page), `on ${route} at ${Math.round(share * 100)}%`);
    }
  }
  expect(errors).toEqual([]);
});

test("duh mobile: called out of a peek it comes all the way up, then waits half behind the edge again", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.clock.install({ time: new Date("2026-10-09T22:00:00Z") });
  const errors = await open(page, "/blog/2026/build-your-portfolio-website/");
  await page.clock.runFor(3000);
  // A reading surface over the whole screen leaves no clear place.
  await page.evaluate(() => {
    const p = document.createElement("div");
    p.className = "caption";
    p.dataset.duhReadingProbe = "";
    p.textContent = "Words from top to bottom. ".repeat(80);
    Object.assign(p.style, { position: "fixed", inset: "60px 0 0", margin: "0", overflow: "hidden" });
    document.querySelector("#main").append(p);
  });
  await page.clock.runFor(3000);
  const peeking = await restCover(page);
  expect(peeking.peek).toBe(true);
  expectRestCover(peeking, "peeking");
  // A song alone should never pull the player back up over the article.
  await page.locator(".duh-companion").evaluate((el) => el.duhMusic("paint"));
  await page.clock.runFor(2000);
  expect((await evidence(page)).life.state).toBe("music");
  expect((await evidence(page)).sink).toBe(1);
  expectRestCover(await restCover(page), "listening");
  // A keyboard reaching it calls it out: its whole body is above the edge.
  await page.locator(".duh-hit").focus();
  await page.clock.runFor(1500);
  const out = await restCover(page);
  expect(out.outside, "called out, it is wholly inside the viewport").toBe(0);
  expect((await evidence(page)).sink).toBe(0);
  await page.locator(".duh-companion").evaluate((el) => el.duhMusic(null));
  await page.locator(".duh-hit").blur();
  await page.clock.runFor(10000);
  expect((await evidence(page)).sink).toBe(1);
  expect(errors).toEqual([]);
});

test("duh: the studio gives every piece a stage of 240 px, its name, what sets it off and a keyboard replay", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/duh/studio/"), { waitUntil: "load" });
  // The page stays out of search engines and the sitemap.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const sitemap = await page.request.get(publicRouteUrl("/sitemap.xml"));
  if (sitemap.ok()) expect(await sitemap.text()).not.toContain("/duh/studio/");
  const cards = page.locator("[data-duh-act]");
  await expect(cards).toHaveCount(20);
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    const stage = await card.locator("canvas").boundingBox();
    expect(stage.width).toBeGreaterThanOrEqual(240);
    expect(stage.height).toBeGreaterThanOrEqual(240);
    expect((await card.locator("h3").textContent()).trim()).not.toBe("");
    expect(await card.locator(".duh-act-trigger").textContent()).toMatch(/Sets it off: \S/);
    // Drawn: the stage is not blank.
    await expect
      .poll(() =>
        card.locator("canvas").evaluate((c) =>
          c
            .getContext("2d")
            .getImageData(0, 0, c.width, c.height)
            .data.some((v, i) => i % 4 === 3 && v > 0)
        )
      )
      .toBe(true);
  }
  // Replay by keyboard: Tab reaches it, Enter plays it.
  const first = cards.first();
  await first.scrollIntoViewIfNeeded();
  await first.locator("[data-duh-replay]").focus();
  await expect(first.locator("[data-duh-replay]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("data-playing", "true");
  await page.keyboard.press("Tab");
  await expect(first.locator("[data-duh-frames]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(first.locator("[data-duh-frames]")).toHaveAttribute("aria-pressed", "true");
  await expect(first).not.toHaveAttribute("data-playing", "true");
  await first.locator("[data-duh-replay]").click();
  await expect(first).toHaveAttribute("data-playing", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(first).not.toHaveAttribute("data-playing", "true");
  await expect(first.locator("[data-duh-frames]")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("duh: under reduced motion the studio shows each piece as six still moments", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/duh/studio/"), { waitUntil: "load" });
  for (const name of ["street-dance", "heel-toe", "body-wave"]) {
    const card = page.locator(`[data-duh-act="${name}"]`);
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator("[data-duh-frames]")).toHaveAttribute("aria-pressed", "true");
    await card.locator("[data-duh-replay]").click();
    await expect(card).not.toHaveAttribute("data-playing", "true");
  }
  expect(errors).toEqual([]);
});

// December 9 (round three): Duh never teleports. Sirui: "sudden teleportation just feels kind of weird"; it
// rolls, jogs or hops wherever it has to go, and under reduced motion it slides. Every frame's painted place
// of its body (the centre of its element, as a visitor sees it) is watched, and the largest move between two
// frames where it is shown and not in a throw's own flight, a hand or a hold (AIRBORNE, HELD, HANG, SIT) is
// no more than 24 px. Each case runs with motion and under reduced motion, on the phone and the desktop.
const STEP_LIMIT = 24;
const WORDS = "/blog/2026/build-your-portfolio-website/";
function stepWatcher() {
  // hand: a case's own pointer gesture is under way (a hand's move is a hold, not a jump).
  const w = (window.__duhSteps = { max: 0, worst: null, frames: 0, shown: 0, trips: [], first: null, last: null, hand: false });
  const tick = () => {
    const host = document.querySelector(".duh-companion");
    const e = host?.getDuhEvidence?.();
    if (e) {
      const r = host.getBoundingClientRect(),
        shown = e.visible && e.frames > 0 && r.width > 0 && +getComputedStyle(host).opacity > 0.05,
        free = !w.hand && !["AIRBORNE", "HELD", "HANG", "SIT"].includes(e.state),
        p = { x: +(r.left + r.width / 2).toFixed(1), y: +(r.top + r.height / 2).toFixed(1), state: e.state, trip: e.journey };
      if (shown && free && w.last) {
        if (e.reduced && w.last.trip === "slide" && !p.trip && e.peek) w.peekLanding = Math.max(w.peekLanding ?? 0, e.sink);
        const d = Math.hypot(p.x - w.last.x, p.y - w.last.y);
        if (d > w.max) {
          w.max = +d.toFixed(1);
          w.worst = { from: w.last, to: p, frame: w.frames };
        }
      }
      if (shown && !w.first) w.first = { ...p, entering: e.entering, view: [innerWidth, innerHeight] };
      if (e.journey && !w.trips.includes(e.journey)) w.trips.push(e.journey);
      w.last = shown && free ? p : null;
      if (shown) w.shown++;
    }
    w.frames++;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const steps = (page) => page.evaluate(() => window.__duhSteps);
// A page on the test's clock, with Duh come in and at rest.
async function openStill(page, route, reduced) {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.goto(publicRouteUrl(route), { waitUntil: "load" });
  await expect(page.locator(".duh-companion")).toHaveCount(1);
  for (let i = 0; i < 80 && !(await evidence(page).then((e) => e.frames && e.arrived && !e.journey)); i++) await page.clock.runFor(100);
  await page.clock.runFor(1500);
  return errors;
}
// Until any trip, slide or scroll's dim is over (at most 12 s).
async function settle(page) {
  for (let i = 0; i < 60 && (await evidence(page).then((e) => e.journey || e.navigating || !["REST", "RETREAT"].includes(e.state))); i++)
    await page.clock.runFor(200);
}
function expectNoJump(seen, label) {
  expect(seen.shown, `duh was seen ${label}`).toBeGreaterThan(20);
  expect(seen.max, `no single-frame move over ${STEP_LIMIT} px ${label}: ${JSON.stringify(seen.worst)}`).toBeLessThanOrEqual(STEP_LIMIT);
}
const motion = (reduced) => (reduced ? "under reduced motion" : "with motion");

test("duh never teleports: thrown or dropped on words, it gets off them by a trip", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  for (const reduced of [false, true]) {
    const errors = await openStill(page, WORDS, reduced);
    await page.evaluate(stepWatcher);
    // Picked up where it is drawn (out of a peek on a phone), and flung toward the middle of the article's
    // words; under reduced motion the same gesture puts it down there.
    const e = await evidence(page);
    const view = page.viewportSize();
    await page.evaluate(() => (window.__duhSteps.hand = true));
    await page.mouse.move(e.drawn[0], e.drawn[1] - (e.peek ? 10 : 0));
    await page.mouse.down();
    await releaseQuickly(page, [
      { x: (e.drawn[0] + view.width * 0.5) / 2, y: (e.drawn[1] + view.height * 0.42) / 2 },
      { x: view.width * 0.5, y: view.height * 0.42 },
    ]);
    await page.mouse.up();
    // The hand's own move (picked up, carried, let go) comes between two frames of the test's clock, and the
    // page draws it at its next frame: that is a hold, not a jump, so the watch goes on from where the hand
    // let go once it is drawn there.
    await page.clock.runFor(34);
    await page.evaluate(() => (window.__duhSteps.hand = false));
    await page.clock.runFor(6000);
    await settle(page);
    const seen = await steps(page);
    expectNoJump(seen, motion(reduced));
    if (reduced)
      expect(
        seen.trips.every((t) => t === "slide"),
        JSON.stringify(seen.trips)
      ).toBe(true);
    expect(errors).toEqual([]);
  }
});

test("duh never teleports: something opening over it sends it on by a trip", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  for (const reduced of [false, true]) {
    const errors = await openStill(page, "/blog/", reduced);
    await page.evaluate(stepWatcher);
    const seat = await evidence(page);
    await page.evaluate((e) => {
      const p = document.createElement("figure");
      p.dataset.duhProbe = "";
      p.textContent = "Something opened here. ".repeat(12);
      Object.assign(p.style, {
        position: "fixed",
        left: e.x - 150 + "px",
        top: e.y - 120 + "px",
        width: "300px",
        height: "240px",
        margin: 0,
        background: "#eee",
      });
      document.querySelector("#main").append(p);
    }, seat);
    await page.clock.runFor(5000);
    await settle(page);
    const seen = await steps(page);
    expectNoJump(seen, motion(reduced));
    const now = await evidence(page);
    expect(Math.hypot(now.x - seat.x, now.y - seat.y), "it left the covered seat").toBeGreaterThan(20);
    if (reduced) expect(seen.trips).toEqual(["slide"]);
    else {
      expect(seen.trips.length, "by a trip").toBeGreaterThan(0);
      expect(seen.trips).not.toContain("slide");
    }
    expect(errors).toEqual([]);
  }
});

test("duh never teleports: a scroll that brings words under it is waited out, then left by a trip", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  for (const reduced of [false, true]) {
    const errors = await openStill(page, WORDS, reduced);
    // No hand placement or activity. The resting companion dims during a
    // scroll without remeasuring the entire article for each event.
    const idle = await evidence(page);
    expect(idle.state).toBe("REST");
    for (let step = 0; step < 6; step++) {
      await page.evaluate(() => scrollBy({ top: 35, behavior: "instant" }));
      await page.clock.runFor(40);
    }
    const moving = await evidence(page);
    expect(moving).toMatchObject({ navigating: true, grabbable: false, layoutScans: idle.layoutScans });
    await page.clock.runFor(400);
    expect((await evidence(page)).layoutScans).toBeGreaterThan(idle.layoutScans);
    await page.evaluate(() => scrollTo({ top: 600, behavior: "instant" }));
    await page.clock.runFor(4000);
    await settle(page);
    await page.evaluate(stepWatcher);
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => scrollBy({ top: 260, behavior: "instant" }));
      await page.clock.runFor(700);
    }
    await page.clock.runFor(4000);
    await settle(page);
    expectNoJump(await steps(page), motion(reduced));
    expectRestCover(await restCover(page), "after the scroll " + motion(reduced));
    expect(errors).toEqual([]);
  }
});

test("duh never teleports: when the window changes it travels to a seat inside it", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  const size = page.viewportSize();
  for (const reduced of [false, true]) {
    await page.setViewportSize(size);
    const errors = await openStill(page, "/blog/", reduced);
    await page.evaluate(stepWatcher);
    await page.setViewportSize({ width: size.width, height: size.height - 240 });
    await page.clock.runFor(3000);
    await page.setViewportSize({ width: Math.round(size.width * (size.width < 500 ? 0.92 : 0.7)), height: size.height });
    await page.clock.runFor(4000);
    await settle(page);
    expectNoJump(await steps(page), motion(reduced));
    const now = await evidence(page);
    expect(now.x).toBeGreaterThanOrEqual(now.bounds.left - 1);
    expect(now.x).toBeLessThanOrEqual(now.bounds.right + 1);
    expect(now.y).toBeLessThanOrEqual(now.bounds.bottom + 1);
    expect(errors).toEqual([]);
  }
  await page.setViewportSize(size);
});

test("duh never teleports: into a peek, called out of it and back, and out of it to a seat", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T22:00:00Z") });
  for (const reduced of [false, true]) {
    const errors = await openStill(page, WORDS, reduced);
    await page.evaluate(stepWatcher);
    // Words over the whole screen leave no clear place.
    await page.evaluate(() => {
      const p = document.createElement("div");
      p.className = "caption";
      p.dataset.duhReadingProbe = "";
      p.textContent = "Words from top to bottom. ".repeat(80);
      Object.assign(p.style, { position: "fixed", inset: "60px 0 0", margin: "0", overflow: "hidden" });
      document.querySelector("#main").append(p);
    });
    await page.clock.runFor(4000);
    await settle(page);
    expect((await evidence(page)).peek, `it peeks ${motion(reduced)}`).toBe(true);
    // A slide from a full seat lands before sinking. A later move between
    // peeks starts and ends below the edge instead.
    const { peekLanding } = await steps(page);
    if (peekLanding !== undefined) expect(peekLanding).toBe(0);
    await page.locator(".duh-hit").focus();
    await page.clock.runFor(1500);
    expect((await evidence(page)).sink).toBe(0);
    await page.locator(".duh-hit").blur();
    await page.clock.runFor(10000);
    expect((await evidence(page)).sink).toBe(1);
    if (reduced) {
      // A new control takes this bit of the bottom edge. A shift along
      // the edge should never bring the whole body up through the text.
      const before = await evidence(page);
      await page.evaluate((x) => {
        const button = document.createElement("button");
        button.textContent = "Try it";
        Object.assign(button.style, { position: "fixed", bottom: "0", left: Math.max(0, x - 50) + "px", height: "45px", width: "90px" });
        document.querySelector("[data-duh-reading-probe]").append(button);
        const host = document.querySelector(".duh-companion");
        const top = host.getBoundingClientRect().top;
        window.peekRise = 0;
        function measure() {
          window.peekRise = Math.max(window.peekRise, top - host.getBoundingClientRect().top);
          if (button.isConnected) requestAnimationFrame(measure);
        }
        requestAnimationFrame(measure);
      }, before.x);
      await page.clock.runFor(2800);
      expect(Math.abs((await evidence(page)).x - before.x)).toBeGreaterThan(30);
      expect(await page.evaluate(() => window.peekRise)).toBeLessThan(1);
    }
    await page.evaluate(() => document.querySelector("[data-duh-reading-probe]").remove());
    await page.clock.runFor(5000);
    await settle(page);
    const seen = await steps(page);
    expectNoJump(seen, motion(reduced));
    expect(errors).toEqual([]);
  }
});

test("duh waits off the tab order when the viewport moves before placement", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page);
  await page.addInitScript(() => {
    const mounted = new MutationObserver(() => {
      const el = document.querySelector(".duh-companion");
      if (!el?.getDuhEvidence) return;
      mounted.disconnect();
      const hit = el.querySelector(".duh-hit");
      const check = (window.firstSeat = { waiting: 0, early: false });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        window.scrollTo(0, 220);
        window.dispatchEvent(new Event("scroll"));
      } else window.dispatchEvent(new Event("resize"));
      const sample = () => {
        const state = el.getDuhEvidence();
        if (state.arrived) return;
        check.waiting++;
        if (state.layoutScans || hit.tabIndex >= 0 || el.dataset.visible !== "false") check.early = true;
        requestAnimationFrame(sample);
      };
      sample();
    });
    mounted.observe(document, { childList: true, subtree: true });
  });
  for (const reducedMotion of ["no-preference", "reduce"]) {
    await page.emulateMedia({ reducedMotion });
    await page.goto(publicRouteUrl("/github-activity/"), { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector(".duh-companion")?.getDuhEvidence?.().arrived);
    const check = await page.evaluate(() => window.firstSeat);
    expect(check.waiting).toBeGreaterThan(0);
    expect(check.early).toBe(false);
    await expect(page.locator(".duh-hit")).toHaveJSProperty("tabIndex", 0);
    await expect(page.locator(".duh-companion")).toHaveCSS("opacity", "1");
  }
  expect(errors).toEqual([]);
});

test("duh never teleports: on a new page it makes a short entrance, or under reduced motion is simply there", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  await page.addInitScript(stepWatcher);
  for (const reduced of [false, true])
    for (const route of ["/blog/", "/projects/p/", WORDS]) {
      const errors = collectRuntimeErrors(page);
      await preparePage(page, "light");
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      await page.goto(publicRouteUrl(route), { waitUntil: "load" });
      await expect(page.locator(".duh-companion")).toHaveCount(1);
      await page.clock.runFor(4000);
      await settle(page);
      const seen = await steps(page);
      const label = `on ${route} ${motion(reduced)}`;
      expectNoJump(seen, label);
      if (reduced) {
        // Simply there: no entrance, and only a slide if the page moves under it after.
        expect(seen.first.entering, `it is simply there ${label}`).toBe(false);
        expect(
          seen.trips.every((t) => t === "slide"),
          JSON.stringify(seen.trips)
        ).toBe(true);
      } else {
        // An entrance: it is first seen at an edge of the screen, on its way in.
        expect(seen.first.entering, `it comes in ${label}`).toBe(true);
        const [w, h] = seen.first.view;
        expect(Math.min(seen.first.x, w - seen.first.x, h - seen.first.y), `from an edge ${label}`).toBeLessThan(40);
      }
      expect(errors).toEqual([]);
    }
});

test("duh never teleports: called back with R or Alt+Shift+D it comes by a trip", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  for (const reduced of [false, true]) {
    const errors = await openStill(page, WORDS, reduced);
    await page.evaluate(stepWatcher);
    // Recall it from the seat it found after scrolling.
    await page.evaluate(() => scrollBy({ top: 420, behavior: "instant" }));
    await page.clock.runFor(3000);
    await settle(page);
    await page.locator(".duh-hit").press("r");
    await page.clock.runFor(3500);
    await settle(page);
    await reset(page);
    await page.clock.runFor(3500);
    await settle(page);
    expectNoJump(await steps(page), motion(reduced));
    expect(errors).toEqual([]);
  }
});

test("duh: crossing a full-height control keeps the button and its caption in front on every frame", async ({ page }) => {
  const errors = await openStudio(page);
  for (const reduced of [false, true]) {
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    await page.clock.runFor(150);
    await page.evaluate(() => {
      const stage = document.querySelector("[data-duh-studio-stage]").getBoundingClientRect();
      const el = document.querySelector(".duh-companion");
      el.duhPlace(stage.left + 56, stage.bottom - 76);
    });
    await page.clock.runFor(150);
    await settle(page);
    const planned = await page.evaluate(() => {
      const stage = document.querySelector("[data-duh-studio-stage]").getBoundingClientRect();
      const button = document.createElement("button");
      button.dataset.duhWall = "";
      button.innerHTML = '<span class="caption">Read</span>';
      Object.assign(button.style, {
        position: "fixed",
        left: stage.left + stage.width / 2 - 26 + "px",
        top: "0",
        width: "52px",
        height: "100vh",
        margin: "0",
        padding: "0",
        zIndex: "900",
      });
      document.querySelector("#main").append(button);
      return { x: stage.right - 56, y: stage.bottom - 76 };
    });
    await page.clock.runFor(100);
    await page.evaluate(stepWatcher);
    const kind = await page.evaluate(({ x, y }) => {
      const el = document.querySelector(".duh-companion");
      const button = document.querySelector("[data-duh-wall]");
      const frame = (window.__duhWall = { over: 0, blocked: 0 });
      const watch = () => {
        const e = el.getDuhEvidence();
        const rect = button.getBoundingClientRect(),
          dx = e.drawn[0] - (rect.left + rect.width * 0.5);
        if (Math.abs(dx) < 20) {
          frame.over++;
          if (!button.contains(document.elementFromPoint(...e.drawn))) frame.blocked++;
        }
        if (e.journey) requestAnimationFrame(watch);
      };
      const style = el.duhTravel(x, y);
      requestAnimationFrame(watch);
      return style;
    }, planned);
    expect(kind).toBe(reduced ? "slide" : "hop");
    await page.clock.runFor(4500);
    await settle(page);
    const result = await page.evaluate(() => window.__duhWall);
    expect(result.over).toBeGreaterThan(0);
    expect(result.blocked).toBe(0);
    expectNoJump(await steps(page), motion(reduced));
    const end = await evidence(page);
    expect(Math.hypot(end.x - planned.x, end.y - planned.y)).toBeLessThan(1);
    await page.evaluate(() => document.querySelector("[data-duh-wall]").remove());
  }
  expect(errors).toEqual([]);
});

test("duh: an invitation to the stage is a trip, with a slide in reduced motion", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-09T08:00:00Z") });
  for (const reduced of [false, true]) {
    const errors = await openStill(page, "/projects/p/", reduced);
    await page.locator("[data-duh-playground]").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.clock.runFor(2200);
    await settle(page);
    await page.evaluate(() => {
      const stage = document.querySelector("[data-duh-playground]").getBoundingClientRect();
      document.querySelector(".duh-companion").duhPlace(stage.right - 74, stage.top + 125);
    });
    await page.clock.runFor(4500);
    await settle(page);
    const before = await evidence(page);
    await page.evaluate(stepWatcher);
    await page.clock.runFor(40);
    await page.getByRole("button", { name: "Invite duh here", exact: true }).click();
    await page.clock.runFor(4500);
    await settle(page);
    const end = await evidence(page);
    const seen = await steps(page);
    expectNoJump(seen, motion(reduced));
    expect(Math.hypot(before.x - end.x, before.y - end.y)).toBeGreaterThan(50);
    if (reduced) expect(seen.trips).toEqual(["slide"]);
    else expect(seen.trips.length).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  }
});

test("duh: seven page looks keep distinct bodies, and leave no motion marks in reduced motion", async ({ page }) => {
  const errors = await open(page, "/projects/p/", true);
  const results = await page.evaluate(async () => {
    const folder = new URL("../../assets/js/companion/", location.href);
    const { createDuhPortrait } = await import(new URL("duh-portrait.mjs", folder).href);
    const { duhLook } = await import(new URL("duh-looks.mjs", folder).href);
    const canvas = document.createElement("canvas");
    const portrait = createDuhPortrait(canvas);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const scale = canvas.width / 128;
    const pixel = (x, y) => Array.from(ctx.getImageData(Math.floor(x * scale), Math.floor(y * scale), 1, 1).data);
    const stamp = () => canvas.toDataURL();
    const ids = ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal", "silkscreen"];
    const distinct = [];
    for (const theme of ["noon", "evening"]) {
      const bodies = new Set();
      for (const id of ids) {
        const look = duhLook(id, theme);
        portrait.draw({ theme, look, still: true });
        bodies.add(stamp());
      }
      distinct.push(bodies.size);
    }
    const silk = duhLook("silkscreen");
    portrait.draw({ look: silk, still: true });
    const print = [pixel(64, 63), pixel(57, 60), pixel(64, 46)];
    const heat = duhLook("thermal");
    portrait.draw({ look: heat, still: true });
    const core = pixel(64, 63),
      edge = pixel(64, 84);
    for (let i = 0; i < 10; i++) portrait.draw({ look: heat, velocity: [480, 0] });
    const warm = pixel(25, 63)[3];
    for (let i = 0; i < 45; i++) portrait.draw({ look: heat });
    const cold = pixel(25, 63)[3];
    portrait.draw({ look: heat, velocity: [480, 0], still: true });
    const quiet = pixel(25, 63)[3];
    const brush = duhLook("paint");
    portrait.draw({ look: brush, still: true });
    const first = stamp();
    portrait.draw({ look: brush, held: true });
    portrait.draw({ look: brush });
    portrait.draw({ look: brush, still: true });
    const second = stamp();
    portrait.draw({ look: brush, still: true });
    const brushSettled = second === stamp() && first !== second;
    const cel = duhLook("cosmic");
    const frames = [];
    for (let i = 0; i < 60; i++) {
      portrait.draw({ look: cel, rolling: true, turn: i * 0.05, velocity: [400, 0], dt: 1 / 60 });
      frames.push(stamp());
    }
    const speedLine = pixel(26, 63)[3];
    portrait.draw({ look: cel, rolling: true, velocity: [400, 0], still: true });
    return {
      distinct,
      print,
      hot: core[1] > edge[1] + 80,
      warm,
      cold,
      quiet,
      brushSettled,
      steps: new Set(frames).size,
      speedLine,
      quietLine: pixel(26, 63)[3],
    };
  });
  expect(results.distinct).toEqual([7, 7]);
  expect(results.print).toEqual([
    [29, 43, 54, 255],
    [243, 238, 227, 255],
    [29, 43, 54, 255],
  ]);
  expect(results.hot).toBe(true);
  expect(results.warm).toBeGreaterThan(40);
  expect(results.cold).toBe(0);
  expect(results.quiet).toBe(0);
  expect(results.brushSettled).toBe(true);
  expect(results.steps).toBe(12);
  expect(results.speedLine).toBeGreaterThan(100);
  expect(results.quietLine).toBe(0);
  for (const look of ["silkscreen", "field-guide", "paint", "cosmic", "thermal", "realistic"]) {
    await page.evaluate((look) => (document.documentElement.dataset.artStyle = look), look);
    await expect.poll(() => evidence(page).then((e) => [e.look, e.life.look])).toEqual([look, look]);
    expect(await page.locator(".duh-shadow").evaluate((el) => el.hidden)).toBe(["silkscreen", "cosmic"].includes(look));
  }
  expect(errors).toEqual([]);
});
