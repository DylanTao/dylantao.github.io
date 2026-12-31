const { test, expect } = require("@playwright/test");
const { PNG } = require("pngjs");
const { writeFile } = require("node:fs/promises");
const { preparePage, collectRuntimeErrors, screenshotDiffRatio } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");
const { pauseSceneClock } = require("./scene-clock");

function readingShapeDifference(actual, reference) {
  const a = PNG.sync.read(actual),
    b = PNG.sync.read(reference);
  // Native mobile scrolling can settle by one device pixel between compositor captures.
  // Register that whole-frame translation; a local stretch at the header still fails.
  let best = { ratio: 1, translationY: 0 };
  for (const translationY of [-1, 0, 1]) {
    const height = a.height - 4;
    const ca = new PNG({ width: a.width, height }),
      cb = new PNG({ width: b.width, height });
    PNG.bitblt(a, ca, 0, 2, a.width, height, 0, 0);
    PNG.bitblt(b, cb, 0, 2 + translationY, b.width, height, 0, 0);
    const ratio = screenshotDiffRatio(PNG.sync.write(ca), PNG.sync.write(cb), { threshold: 0.05 });
    if (ratio < best.ratio) best = { ratio, translationY };
  }
  return best;
}

for (const theme of ["light", "dark"]) {
  test(`article lines keep their shape as they pass the fixed header (${theme})`, async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await preparePage(page, theme);
    await page.goto(`${publicRouteUrl("/blog/2026/research-skills-starter-pack/")}?cinematic=live`, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    const paragraph = page.locator("#markdown-content p").first();
    await expect(paragraph).toBeVisible();
    const clip = await paragraph.evaluate(async (node) => {
      const header = document.querySelector("#navbar");
      // Use real scrolling and live animation. A paused/reduced-motion page can conceal a
      // compositor-only displacement of glyphs as they cross the fixed header's lower edge.
      for (let i = 0; i < 2; i++) {
        window.scrollTo({ top: scrollY + node.getBoundingClientRect().top - header.getBoundingClientRect().bottom + 10, behavior: "instant" });
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      const r = node.getBoundingClientRect();
      return { x: Math.ceil(r.x), y: Math.ceil(header.getBoundingClientRect().bottom + 1), width: Math.floor(r.width) - 1, height: 50 };
    });
    // Let this block's ordinary, once-only GSAP entrance finish. Keep real scrolling and the
    // site's live motion enabled; comparing two points in an entrance measures translation.
    await expect.poll(() => paragraph.evaluate((node) => getComputedStyle(node).transform)).toBe("none");
    const geometry = () =>
      paragraph.evaluate((node) => {
        const r = node.getBoundingClientRect(),
          d = document.querySelector(".duh-companion")?.getDuhEvidence?.();
        return {
          top: r.top,
          left: r.left,
          width: r.width,
          height: r.height,
          scrollY,
          transform: getComputedStyle(node).transform,
          duh: d ? { x: d.x, y: d.y, visible: d.visible, state: d.state, pageContacts: d.pageContacts, repairs: d.repairs } : null,
        };
      });
    const readingGeometry = await geometry();
    const reading = await page.screenshot({ clip, path: testInfo.outputPath(`reading-${theme}.png`) });
    // The reference removes only an overlay outside the bar; it keeps fonts, theme, layout,
    // frosted header and the actual article unchanged. Visible glyphs must retain their shape.
    await page.addStyleTag({ content: "header#top::after { content: none !important; }" });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const referenceGeometry = await geometry();
    const unobstructed = await page.screenshot({ clip, path: testInfo.outputPath(`reading-reference-${theme}.png`) });
    await testInfo.attach(`reading-${theme}`, { body: reading, contentType: "image/png" });
    await testInfo.attach(`reading-reference-${theme}`, { body: unobstructed, contentType: "image/png" });
    const difference = readingShapeDifference(reading, unobstructed);
    await writeFile(
      testInfo.outputPath(`reading-${theme}.json`),
      JSON.stringify({ clip, ...difference, readingGeometry, referenceGeometry, errors }, null, 2)
    );
    expect(difference.ratio, "the reading edge must not bend article glyphs").toBeLessThan(0.002);
    expect(errors).toEqual([]);
  });
}

test("a short desktop keeps the current chapter in view without moving links under focus", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "laptop-1280", "margin rail at laptop width");
  await preparePage(page, "dark");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/blog/2026/prototyping-to-understand-humans/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  const rail = page.locator('[data-chapter-rail][data-mode="margin"]');
  const links = rail.locator(".chapter-rail-link");
  const first = links.first();
  const last = links.last();
  const jump = (link) => link.evaluate((a) => document.getElementById(a.hash.slice(1)).scrollIntoView({ behavior: "instant" }));
  await jump(last);
  await expect(last).toHaveAttribute("aria-current", "location");
  await page.setViewportSize({ width: 1280, height: 540 });
  await expect(first).toBeInViewport({ ratio: 0.99 });
  await expect(last).toBeInViewport({ ratio: 0.99 });
  await page.setViewportSize({ width: 1280, height: 460 });
  await expect.poll(() => rail.evaluate((nav) => nav.scrollTop)).toBeGreaterThan(0);
  await expect(last).toBeInViewport({ ratio: 0.99 });

  await last.focus();
  await jump(first);
  await expect(first).toHaveAttribute("aria-current", "location");
  await expect(last).toBeFocused();
  await expect(last).toBeInViewport({ ratio: 0.99 });
  await last.blur();
  await expect(first).toBeInViewport({ ratio: 0.99 });
  await expect(first).toHaveAttribute("aria-current", "location");
  // Observe a modified click after the link handler, then stop the browser
  // from actually opening a new tab in this test.
  const intercepted = await last.evaluate((link) => {
    let canceled;
    document.addEventListener(
      "click",
      (event) => {
        canceled = event.defaultPrevented;
        event.preventDefault();
      },
      { once: true }
    );
    link.dispatchEvent(new MouseEvent("click", { ctrlKey: true, bubbles: true, cancelable: true }));
    return canceled;
  });
  expect(intercepted).toBe(false);
  expect(new URL(page.url()).hash).toBe("");
});

test("theme stops remain available during comparisons and Escape returns focus", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.goto(`${publicRouteUrl("/blog/")}?cinematic=live`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.SiteMotion?.waterReveal);
  await page.locator("#theme-toggle").click();
  for (const mode of ["evening", "morning", "afternoon"]) {
    await page.locator(`#theme-menu [data-theme-mode-option="${mode}"]`).click({ noWaitAfter: true });
    await expect(page.locator("html")).toHaveAttribute("data-theme-mode", mode);
    await expect(page.locator("#theme-menu")).toBeVisible();
    await expect(page.locator(`#theme-menu [data-theme-mode-option="${mode}"]`)).toHaveAttribute("aria-selected", "true");
  }
  await page.waitForFunction(() => !document.documentElement.classList.contains("theme-revealing"));
  const selected = page.locator('#theme-menu [aria-selected="true"]');
  const marker = page.locator("#theme-menu [data-theme-stop-indicator]");
  const a = await selected.boundingBox(),
    b = await marker.boundingBox();
  expect(Math.abs(a.x - b.x)).toBeLessThan(1);
  expect(Math.abs(a.width - b.width)).toBeLessThan(1);
  await page.keyboard.press("Escape");
  await expect(page.locator("#theme-menu")).toBeHidden();
  await expect(page.locator("#theme-toggle")).toBeFocused();
  expect(errors).toEqual([]);
});

test("page navigation reverses an available axis on Back and retains stationary chrome", async ({ page }) => {
  await preparePage(page, "noon");
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      if (!event.viewTransition) return;
      event.viewTransition.ready.then(
        () => {
          window.routeMotionEvidence = document.documentElement.dataset.routeDirection;
        },
        () => {}
      );
    });
  });
  await page.goto(publicRouteUrl("/blog/"), { waitUntil: "domcontentloaded" });
  const hasNavigationIndices = await page.evaluate(() => Boolean(window.navigation));
  const chrome = await page.locator("#navbar").boundingBox();
  // A real same-origin link, so both documents participate in the browser transition.
  const projects = page.locator('#navbar a[href$="/projects/"]').first();
  if (!(await projects.isVisible())) await page.locator("#navbar .navbar-toggler").click();
  await projects.click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await expect.poll(() => page.evaluate(() => window.routeMotionEvidence)).toBe(hasNavigationIndices ? "forward" : undefined);
  expect(await page.locator("#navbar").boundingBox()).toEqual(chrome);
  await page.waitForFunction(() => !document.documentElement.dataset.routeDirection);
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() => window.routeMotionEvidence)).toBe(hasNavigationIndices ? "back" : undefined);
});

test("ink close changes semantics immediately and leaves no prose copy over the card's words", async ({ page, isMobile }) => {
  await preparePage(page, "noon");
  await page.goto(`${publicRouteUrl("/projects/")}?cinematic=live`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.SiteMotion?.dissolveCardInk);
  const card = page.locator("[data-project-card]:not([data-project-deck]):has(#project-card-not-a-good-driver-panel)");
  const trigger = card.locator("[data-project-card-trigger]");
  if (isMobile) await trigger.tap();
  else await trigger.click();
  await expect(card).toHaveAttribute("data-project-card-state", "expanded");
  await page.waitForFunction(() => !document.querySelector(".is-reflowing"));
  const instant = new Date("2026-10-23T08:00:00Z");
  await page.clock.install({ time: instant });
  // Acquire the pause without a wall-clock deadline that can expire during CI's browser IPC.
  await pauseSceneClock(page);
  // Closing must never create a second copy of the story.
  const afterimage = await card.evaluate((node) => {
    const ink = window.SiteMotion.dissolveCardInk(node);
    const ghost = document.querySelector(".project-card-ink");
    const seen = ghost && {
      inert: ghost.inert,
      hidden: ghost.getAttribute("aria-hidden"),
      media: ghost.querySelectorAll("img, picture, canvas, video, iframe, button, input").length,
      prose: ghost.textContent.trim().length > 0,
    };
    ink?.cancel();
    return { made: Boolean(ink), seen, left: document.querySelectorAll(".project-card-ink").length };
  });
  expect(afterimage).toEqual({ made: true, seen: { inert: true, hidden: "true", media: 0, prose: false }, left: 0 });
  await card.locator("[data-project-card-close]").focus();
  await card.locator("[data-project-card-close]").evaluate((button) => button.click());
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
  // Reopening interrupts any remaining stroke, even before its 240 ms lifetime is over.
  await trigger.evaluate((button) => button.click());
  await expect(page.locator(".project-card-ink")).toHaveCount(0);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.clock.runFor(700);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await card.locator("[data-project-card-close]").evaluate((button) => button.click());
  await expect(page.locator(".project-card-ink")).toHaveCount(0);
});

test("the closing card's ink returns to its plus without crossing the copy or waiting for motion", async ({ page }) => {
  await preparePage(page, "evening");
  await page.goto(`${publicRouteUrl("/projects/")}?cinematic=live`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.SiteMotion?.dissolveCardInk);
  const card = page.locator("[data-project-card]:not([data-project-deck]):has(#project-card-not-a-good-driver-panel)");
  const trigger = card.locator("[data-project-card-trigger]");
  const close = card.locator("[data-project-card-close]");
  await trigger.click();
  await page.waitForFunction(() => !document.querySelector(".is-reflowing"));
  await close.focus();
  // Inspect the first frame in the same task. A busy browser can take longer than the entire gesture
  // between two separate calls, and WAAPI uses the document timeline even with a paused JS clock.
  const first = await card.evaluate((node) => {
    const button = node.querySelector("[data-project-card-close]");
    const open = node.querySelector("[data-project-card-trigger]");
    button.click();
    const stroke = node.querySelector(".project-card-ink");
    const box = stroke.getBoundingClientRect();
    const badge = node.querySelector(".project-card-preview-affordance").getBoundingClientRect();
    const clear = [...node.querySelectorAll("h2,h3,h4,p,a,img")].every((item) => {
      const rect = item.getBoundingClientRect();
      return !rect.width || !rect.height || rect.right <= box.left || rect.left >= box.right || rect.bottom <= box.top || rect.top >= box.bottom;
    });
    const state = {
      closed: open.getAttribute("aria-expanded") === "false" && document.activeElement === open,
      duration: stroke.getAnimations()[0].effect.getTiming().duration,
      clear,
      underPlus: box.top >= badge.bottom && box.left >= badge.left && box.right <= badge.right && box.height > 0,
      transparent: getComputedStyle(stroke).pointerEvents === "none",
    };
    open.click();
    state.interrupted = !node.querySelector(".project-card-ink");
    window.siteMotion.setPaused(true);
    button.click();
    state.paused = !node.querySelector(".project-card-ink");
    return state;
  });
  expect(first).toEqual({ closed: true, duration: 240, clear: true, underPlus: true, transparent: true, interrupted: true, paused: true });
});

test("sidenotes preserve one copy and native reference links across widths", async ({ page }) => {
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/blog/2026/when-the-website-talks-back/"), { waitUntil: "domcontentloaded" });
  await expect(page.locator(".footnotes > ol > li")).toHaveCount(3);
  await expect(page.locator("a.footnote")).toHaveCount(3);
  await expect(page.locator(".footnotes")).toHaveAttribute("aria-label", "Notes");
  const positions = await page.locator(".footnotes > ol > li").evaluateAll((notes) =>
    notes.map((note) => {
      const box = note.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, right: box.right, position: getComputedStyle(note).position };
    })
  );
  for (let i = 1; i < positions.length; i++) expect(positions[i].top).toBeGreaterThanOrEqual(positions[i - 1].bottom);
  expect(Math.max(...positions.map((note) => note.right))).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await page.locator("a.footnote").first().click();
  await expect(page).toHaveURL(/#fn:schon$/);
  expect(await page.locator("[data-sidenotes]").count()).toBe(1);
});

test("the video row can be thrown with a mouse and yields at once to any other input", async ({ page, isMobile }) => {
  const errors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/projects/hci-spooder-man/"), { waitUntil: "load" });
  const track = page.locator("[data-spooder-track]");
  await track.scrollIntoViewIfNeeded();
  const state = () =>
    track.evaluate((row) => ({
      left: Math.round(row.scrollLeft),
      phase: row.getAttribute("data-shelf"),
      snap: row.style.scrollSnapType,
      lean: row.style.translate,
      open: [...row.children].findIndex((card) => card.classList.contains("is-active")),
    }));
  if (isMobile) {
    // Touch already scrolls and snaps the row natively; the module is never fetched.
    await page.waitForTimeout(500);
    expect((await state()).phase).toBe(null);
    expect(errors).toEqual([]);
    return;
  }
  await expect(track).toHaveAttribute("data-shelf", "idle");
  const stops = await page.evaluate(async () => {
    const { snapStops } = await import(new URL("shelf.mjs", document.querySelector('script[src*="spooder-project"]').src).href);
    return snapStops(document.querySelector("[data-spooder-track]"));
  });
  expect(stops.length).toBeGreaterThan(3);
  const onStop = (left) => stops.some((stop) => Math.abs(stop - left) <= 1);
  const box = await track.boundingBox(),
    y = box.y + box.height * 0.4,
    x = box.x + box.width * 0.7;
  const press = async (distance, steps) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x + (distance * i) / steps, y);
      await page.waitForTimeout(8);
    }
  };

  // The row follows the hand one to one; let go at rest and it settles on the nearest stop.
  const from = (await state()).left;
  await press(-240, 24);
  const held = await state();
  expect(held).toMatchObject({ phase: "dragging", snap: "none" });
  expect(Math.abs(held.left - from - 240)).toBeLessThanOrEqual(1);
  await page.waitForTimeout(250);
  await page.mouse.up();
  await expect.poll(async () => (await state()).phase).toBe("idle");
  const rested = await state();
  expect(onStop(rested.left)).toBe(true);
  expect(rested).toMatchObject({ snap: "", lean: "", open: 0 });

  // A throw carries on past where the hand let go and lands on a stop. The row reads the hand's
  // speed from its last 80 ms, and a pause before letting go is a hand that stopped: so nothing asks
  // the page anything between the last move and the release (on a slow CI runner that question
  // alone outlasted the 80 ms, and the row rightly did not fly). The row follows the hand one to
  // one, so where it was let go is where it started plus the drag.
  const start = (await state()).left;
  await press(-270, 8);
  await page.mouse.up();
  const letGo = start + 270;
  expect((await state()).phase).toBe("flying");
  await expect.poll(async () => (await state()).phase).toBe("idle");
  const thrown = await state();
  // How far it flies depends on the speed the row read from the hand, and on a slow runner the
  // last 80 ms hold only a move or two: it flew 29 px on past the release there (November 16 and
  // 17), against hundreds here. Flying on at all is the behaviour; landing on a stop is checked next.
  expect(thrown.left).toBeGreaterThan(letGo + 16);
  expect(onStop(thrown.left)).toBe(true);
  expect(thrown.open).toBe(0);

  // The wheel takes over mid-flight, well before the spring would have landed.
  await press(-270, 8);
  await page.mouse.up();
  expect((await state()).phase).toBe("flying");
  await page.mouse.wheel(0, 30);
  await expect.poll(async () => (await state()).phase, { timeout: 250, intervals: [20] }).toBe("idle");

  // Pulled past its start the row only leans, and comes back.
  await track.evaluate((row) => row.scrollTo({ left: 0, behavior: "instant" }));
  await page.waitForTimeout(200);
  await press(160, 12);
  const pulled = await state();
  expect(pulled.left).toBe(0);
  expect(parseFloat(pulled.lean)).toBeGreaterThan(20);
  expect(parseFloat(pulled.lean)).toBeLessThan(160);
  await page.mouse.up();
  await expect.poll(async () => (await state()).phase).toBe("idle");
  expect((await state()).lean).toBe("");

  // With reduced motion a drag still works and nothing flies.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await press(-270, 8);
  await page.mouse.up();
  expect((await state()).phase).toBe("idle");
  expect(errors).toEqual([]);
});

test("the artwork strip can be browsed independently of the selected picture", async ({ page, isMobile }) => {
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/projects/hci-spooder-man/"), { waitUntil: "domcontentloaded" });
  const row = page.locator(".hci-spooder-gallery-thumbs");
  const thumbs = row.getByRole("button");
  const stage = page.locator(".hci-spooder-gallery-stage");
  await row.scrollIntoViewIfNeeded();
  const overflows = await row.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  if (isMobile || !overflows) {
    if (isMobile) await expect(row).not.toHaveAttribute("data-shelf", /.+/);
    else await expect(row).toHaveAttribute("data-shelf", "still");
    await stage.press("End");
    await expect(thumbs.last()).toHaveAttribute("aria-current", "true");
    return;
  }
  await expect(row).toHaveAttribute("data-shelf", "idle");
  const box = await row.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 65, y, { steps: 5 });
  await expect(row).toHaveAttribute("data-shelf", "dragging");
  // The strip follows the hand, or stops at its end: on a tablet only the ninth picture's edge is out of sight.
  const { left, room } = await row.evaluate((el) => ({ left: el.scrollLeft, room: el.scrollWidth - el.clientWidth }));
  expect(left).toBeGreaterThan(Math.min(50, room - 2));
  await page.mouse.up();
  await expect(thumbs.first()).toHaveAttribute("aria-current", "true");
  await stage.press("End");
  await expect(thumbs.last()).toHaveAttribute("aria-current", "true");
  await expect(row).toHaveAttribute("data-shelf", "idle");
  await expect.poll(() => row.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBeLessThanOrEqual(1);
  await thumbs.nth(7).click();
  await expect(thumbs.nth(7)).toHaveAttribute("aria-current", "true");
});

test("one bend keeps the car in place across three views and the original map", async ({ page, isMobile }) => {
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = collectRuntimeErrors(page);
  await page.goto(publicRouteUrl("/projects/not-a-good-driver/"), { waitUntil: "domcontentloaded" });
  const ride = page.locator(".driver-ride");
  const view = (name) => ride.getByRole("radio", { name });
  const slider = ride.getByRole("slider");
  const map = page.locator(".driver-role-map");
  const frame = () =>
    ride.locator("canvas").evaluate((canvas) => {
      // Repeated getImageData on the live canvas can move Chromium from GPU to
      // software rasterization mid-ride. Sample a 1:1 copy to keep the renderer stable.
      const copy = canvas.cloneNode(false).getContext("2d", { willReadFrequently: true });
      copy.drawImage(canvas, 0, 0);
      const rgba = copy.getImageData(0, 0, canvas.width, canvas.height).data;
      let sum = 0;
      for (let i = 0; i < rgba.length; i += 128) sum = (sum * 31 + rgba[i]) >>> 0;
      return sum;
    });
  await expect(view("Spectator")).toBeChecked();
  await expect(map).toBeHidden();
  const initial = await frame();
  const canvas = ride.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  // Coordinates in the 900 × 450 drawing. The road at x=568 is 78% through the turn.
  const seek = async (x, y) => {
    const position = { x: (x * box.width) / 900, y: (y * box.height) / 450 };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
  };
  await seek(690, 82);
  await expect(slider).toHaveValue("46");
  await seek(568, 295);
  expect(Math.abs(Number(await slider.inputValue()) - 78)).toBeLessThanOrEqual(1);
  await expect(slider).toHaveAttribute("aria-valuetext", /leaving the bend/);
  if (!isMobile) {
    // Grab the nose, move off the road, release over the water. Preserve
    // the grab offset rather than jumping to the pointer's absolute x.
    const x = box.x + (584 * box.width) / 900;
    await page.mouse.move(x, box.y + (288 * box.height) / 450);
    await expect(canvas).toHaveCSS("cursor", "grab");
    await page.mouse.down();
    await expect(canvas).toHaveCSS("cursor", "grabbing");
    await page.mouse.move(x - box.width / 6, box.y + box.height / 3, { steps: 4 });
    await page.mouse.up();
    expect(Math.abs(Number(await slider.inputValue()) - 38)).toBeLessThanOrEqual(1);
    await expect(slider).toHaveAttribute("aria-valuetext", /near the outside edge/);
  }
  if (isMobile) {
    await slider.scrollIntoViewIfNeeded();
    const box = await slider.boundingBox();
    await slider.tap({ position: { x: box.width * 0.84, y: box.height / 2 } });
  } else await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", /leaving the bend/);
  const position = await slider.inputValue(),
    ridge = await frame();
  expect(ridge).not.toEqual(initial);
  if (isMobile) await view("Passenger").tap();
  else await view("Spectator").press("ArrowLeft");
  await expect(view("Passenger")).toBeChecked();
  const seat = await frame();
  await seek(568, 295);
  await expect(slider).toHaveValue(position);
  expect(await frame()).toEqual(seat);
  await view("Driver").check();
  expect(new Set([ridge, seat, await frame()]).size).toBe(3);
  await view("Map").check();
  await expect(map).toBeVisible();
  await expect(slider).toBeHidden();
  await view("Spectator").check();
  await expect(slider).toHaveValue(position);
  expect(await frame()).toEqual(ridge);
  expect(errors).toEqual([]);
});

test("the library clock keeps the same schedule when a reader changes passages", async ({ page, isMobile }) => {
  await preparePage(page, isMobile ? "light" : "dark");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = collectRuntimeErrors(page);
  await page.goto(publicRouteUrl("/projects/context-aware-encoding/#what-a-summary-can-hide"), { waitUntil: "domcontentloaded" });
  const library = page.getByRole("figure", { name: "Try the library clock" });
  const slider = library.getByRole("slider", { name: "Arrival time" });
  const door = library.locator(".library-left");
  const caption = library.getByRole("status");
  const choose = async (name) => {
    const radio = library.getByRole("radio", { name, exact: true });
    if (isMobile) await radio.tap();
    else await radio.check();
    await expect(radio).toBeChecked();
  };
  await expect(slider).toHaveAttribute("aria-valuetext", "5 pm");
  await expect(caption).toContainText("locked door");
  await expect(door).toHaveCSS("transition-duration", "0s");
  await expect(door).toHaveCSS("transform", "none");
  for (const [choice, passage] of [
    ["With clue", "different schedule"],
    ["Friday entry", "staff meeting"],
    ["Summary", "closes at 6 pm"],
  ]) {
    await choose(choice);
    const visible = caption.locator("[data-source]:visible");
    await expect(visible).toHaveCount(1);
    await expect(visible).toContainText(passage);
    await expect(caption).toContainText("Closed at 4 pm");
    await expect(slider).toHaveAttribute("aria-valuetext", "5 pm");
  }
  await choose("Second Friday");
  await expect(caption).toContainText("Open until 6 pm");
  await expect(door).not.toHaveCSS("transform", "none");
  for (const [friday, hour] of [
    ["First Friday", 4],
    ["Second Friday", 6],
  ]) {
    await choose(friday);
    await slider.press("Home");
    const quartersBeforeClosing = (hour - 3) * 4 - 1;
    for (let i = 0; i < quartersBeforeClosing; i++) await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute("aria-valuetext", `${hour - 1}:45 pm`);
    await expect(caption).toContainText(`Open until ${hour} pm`);
    await expect(door).not.toHaveCSS("transform", "none");
    await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute("aria-valuetext", `${hour} pm`);
    await expect(caption).toContainText(`Closed at ${hour} pm`);
    await expect(door).toHaveCSS("transform", "none");
  }
  expect(errors).toEqual([]);
});

for (const route of ["projects", "publications"]) {
  test("Escape closes the theme dialog alone on " + route, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-1440", "Both the default open deck and desktop map are visible here.");
    const errors = collectRuntimeErrors(page);
    await preparePage(page, "noon");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(publicRouteUrl("/" + route + "/"), { waitUntil: "load" });
    const deck = route === "projects";
    const lower = deck
      ? page.locator('[data-site-experiment-grid] > [data-project-deck="website-revamp"]')
      : page.locator('[data-constellation-desktop] [data-publication-key="tao2024designweaver"]');
    const check = (open) =>
      expect(lower).toHaveAttribute(deck ? "data-project-deck-state" : "aria-pressed", deck ? (open ? "open" : "closed") : String(open));
    if (!deck) {
      await page.locator('[data-publication-view-button="constellation"]').click();
      await lower.click();
    }
    await check(true);
    const url = page.url();
    const toggle = page.locator("#theme-toggle");
    const menu = page.locator("#theme-menu");
    await toggle.click();
    await expect(menu.locator("[data-sun-knob]")).toBeFocused();
    if (deck) await menu.locator("[data-theme-mode-option]").first().focus();
    await check(true);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
    await check(true);
    expect(page.url()).toBe(url);
    await page.keyboard.press("Escape");
    await check(false);
    expect(errors).toEqual([]);
  });
}

test("sun arc interrupts a drag without handing a pending key to the house", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Real mouse capture and a simultaneous keyboard command.");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  const toggle = page.locator("#theme-toggle");
  const menu = page.locator("#theme-menu");
  const arc = menu.locator("[data-sun-arc]");
  const knob = menu.locator("[data-sun-knob]");
  await toggle.click();
  await expect(knob).toBeFocused();
  await page.evaluate(() => {
    window.sunProbe = { commits: [] };
    window.addEventListener("siteTimeChange", ({ detail }) => {
      if (detail.committed) window.sunProbe.commits.push(detail.minute);
    });
  });
  const state = () =>
    page.evaluate(() => ({
      commits: window.sunProbe.commits,
      minute: window.siteTime.minute,
      stored: sessionStorage.getItem("site-time"),
    }));
  for (const end of ["lostpointercapture", "blur", "Escape"]) {
    await arc.evaluate((el) => {
      window.sunProbe.commits = [];
      // Put the last key immediately ahead of pointerdown even on a slow runner.
      el.addEventListener(
        "pointerdown",
        (event) => {
          window.sunProbe.id = event.pointerId;
          el.querySelector("[data-sun-knob]").dispatchEvent(
            new KeyboardEvent("keydown", {
              bubbles: true,
              cancelable: true,
              key: "ArrowRight",
            })
          );
        },
        { capture: true, once: true }
      );
    });
    const bounds = await arc.boundingBox();
    const move = (x, y) => page.mouse.move(bounds.x + (x / 240) * bounds.width, bounds.y + (y / 124) * bounds.height);
    await move(45, 40);
    await page.mouse.down();
    try {
      await move(120, 18);
      await expect(arc).toHaveClass(/is-dragging/);
      await expect(knob).toBeFocused();
      await expect.poll(() => arc.evaluate((el) => el.hasPointerCapture(window.sunProbe.id))).toBe(true);
      // Let the 320 ms keyboard delay expire while the mouse is still held.
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 400)));
      const before = await state();
      expect(before.commits).toEqual([]);
      if (end === "lostpointercapture") {
        await arc.evaluate((el) => el.releasePointerCapture(window.sunProbe.id));
        await move(164, 24); // Deliver the pending native lostpointercapture.
      } else if (end === "blur") {
        await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      } else {
        await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
        await expect(toggle).toBeFocused();
      }
      await expect(arc).not.toHaveClass(/is-dragging/);
      await move(195, 40);
      const after = await state();
      expect(after).toEqual({ commits: [before.minute], minute: before.minute, stored: String(before.minute) });
    } finally {
      await page.mouse.up();
    }
    const done = await state();
    expect(done.commits).toEqual([done.minute]);
  }
  expect(errors).toEqual([]);
});

test("sun arc retires a lost contact and ignores a late hover", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "load" });
  await page.locator("#theme-toggle").click();
  const arc = page.locator("#theme-menu [data-sun-arc]");
  await expect(arc).toBeVisible();
  const result = await arc.evaluate((el) => {
    const events = [];
    const listener = (e) => {
      if (e.detail.committed) events.push(e.detail.minute);
    };
    window.addEventListener("siteTimeChange", listener);
    const r = el.getBoundingClientRect();
    const touch = (type, pointerId, u, v) =>
      el.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerType: "touch",
          pointerId,
          isPrimary: pointerId === 41,
          clientX: r.left + r.width * u,
          clientY: r.top + r.height * v,
          button: 0,
        })
      );
    // These IDs aren't native contacts. Normal capture is restored after this task.
    el.setPointerCapture = () => {};
    try {
      touch("pointerdown", 41, 0.1, 0.65);
      touch("pointerdown", 42, 0.9, 0.65);
      touch("pointerup", 42, 0.9, 0.65);
      const afterSecond = events.length;
      touch("pointermove", 41, 0.5, 0.15);
      touch("lostpointercapture", 41, 0, 0);
      const settled = window.siteTime.minute;
      touch("pointermove", 41, 0.9, 0.65);
      touch("pointerup", 41, 0.9, 0.65);
      return { afterSecond, events, settled, current: window.siteTime.minute, stored: sessionStorage.getItem("site-time") };
    } finally {
      delete el.setPointerCapture;
      window.removeEventListener("siteTimeChange", listener);
    }
  });
  expect(result.afterSecond).toBe(0);
  expect(result.events).toEqual([result.settled]);
  expect(result.current).toBe(result.settled);
  expect(result.stored).toBe(String(result.settled));
  await expect(arc).not.toHaveClass(/is-dragging/);
  expect(errors).toEqual([]);
});
