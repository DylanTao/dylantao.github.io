const fs = require("node:fs");
const { test, expect } = require("@playwright/test");
const { collectRuntimeErrors, preparePage, stabilizeVisuals, screenshotMetrics, screenshotDiffRatio, SCENE_CANVAS } = require("./helpers");
const { getPublicBaseURL, publicRouteUrl } = require("./public-routes");
const { pauseSceneClock, useSoftwareSceneCadence } = require("./scene-clock");

// A press on the record plays it and opens the desk. On a touch screen the first press only shows
// the record, so a second one plays it; a press before the page is listening is pressed again.
async function pressRecord(page) {
  const opener = page.locator("[data-home-record-open]");
  const player = page.locator("[data-home-record-console]");
  for (let attempt = 0; attempt < 4 && (await player.isHidden()); attempt += 1) {
    await opener.click();
    await expect(player)
      .toBeVisible({ timeout: 1500 })
      .catch(() => {});
  }
  await expect(player).toBeVisible();
}

async function openOptionalStarterRoute(page, path) {
  const response = await page.goto(path, { waitUntil: "networkidle" });
  test.skip(response?.status() === 404, `starter fixture route is unpublished: ${path}`);
  await stabilizeVisuals(page);
}

async function shakeCurrentRecord(page) {
  const portrait = page.locator("#home-profile-image-container");
  await expect(portrait).toBeVisible();
  const box = await portrait.boundingBox();
  expect(box).not.toBeNull();

  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const offsets = [42, -42, 46, -46, 48, -48];
  const canUseSyntheticPointer = await page.evaluate(() => Boolean(window.PointerEvent));

  if (canUseSyntheticPointer) {
    await portrait.evaluate((element, shakeOffsets) => {
      const rect = element.getBoundingClientRect();
      const pointerId = 817;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const originalCapture = element.setPointerCapture;
      element.setPointerCapture = () => {};

      const dispatchPointer = (type, x, buttons = 1) => {
        element.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId,
            pointerType: "touch",
            clientX: x,
            clientY: centerY + 2,
            button: type === "pointerdown" ? 0 : -1,
            buttons,
          })
        );
      };

      dispatchPointer("pointerdown", centerX);
      shakeOffsets.forEach((offset) => dispatchPointer("pointermove", centerX + offset));
      dispatchPointer("pointerup", centerX, 0);
      element.setPointerCapture = originalCapture;
    }, offsets);
    return;
  }

  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  for (const offset of offsets) {
    await page.mouse.move(centerX + offset, centerY + 2, { steps: 2 });
  }
  await page.mouse.up();
}

async function clickDeskCanvasAt(page, xRatio, yRatio, options = {}) {
  const canvas = page.locator(SCENE_CANVAS);
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  const targetX = box.x + box.width * xRatio;
  const targetY = box.y + box.height * yRatio;
  if (options.hoverMs) {
    await page.mouse.move(targetX, targetY);
    await page.waitForTimeout(options.hoverMs);
  }
  await page.mouse.click(targetX, targetY);
}

async function requestDeskEvidence(scene) {
  const revision = await scene.evaluate((element) => {
    const before = Number(element.getAttribute("data-scene-evidence-revision") || 0);
    element.dispatchEvent(new Event("home-desk-request-evidence"));
    return { before, after: Number(element.getAttribute("data-scene-evidence-revision") || 0) };
  });
  expect(revision.after).toBeGreaterThan(revision.before);
}

async function clickDeskProjectedTarget(page, scene, boundsAttribute) {
  await requestDeskEvidence(scene);
  await expect(scene).toHaveAttribute(boundsAttribute, /^\{/);
  const bounds = JSON.parse((await scene.getAttribute(boundsAttribute)) || "{}");
  const xRatio = (bounds.left + bounds.right) / 2;
  const yRatio = bounds.top + (bounds.bottom - bounds.top) * 0.18;
  expect(xRatio).toBeGreaterThan(0);
  expect(xRatio).toBeLessThan(1);
  expect(yRatio).toBeGreaterThan(0);
  expect(yRatio).toBeLessThan(1);
  await clickDeskCanvasAt(page, xRatio, yRatio);
}

async function getDeskAlbumTarget(scene, index, targetKey) {
  await expect
    .poll(async () => {
      await requestDeskEvidence(scene);
      const evidence = JSON.parse((await scene.getAttribute("data-album-screen-bounds")) || "[]");
      return Boolean(evidence.find((entry) => entry.index === index)?.[targetKey]);
    })
    .toBe(true);
  const evidence = JSON.parse((await scene.getAttribute("data-album-screen-bounds")) || "[]");
  return evidence.find((entry) => entry.index === index)?.[targetKey] || null;
}

async function getDeskArtifactTarget(scene, index) {
  await expect
    .poll(async () => {
      await requestDeskEvidence(scene);
      const evidence = JSON.parse((await scene.getAttribute("data-artifact-screen-bounds")) || "[]");
      return Boolean(evidence.find((entry) => entry.index === index)?.objectPoint);
    })
    .toBe(true);
  const evidence = JSON.parse((await scene.getAttribute("data-artifact-screen-bounds")) || "[]");
  return evidence.find((entry) => entry.index === index)?.objectPoint || null;
}

async function clickDeskAlbumTarget(page, scene, index, targetKey) {
  const point = await getDeskAlbumTarget(scene, index, targetKey);
  await clickDeskCanvasAt(page, point.x, point.y);
}

async function dragDeskAlbumFromRack(page, scene, index) {
  const point = await getDeskAlbumTarget(scene, index, "rackPoint");
  const startX = point.x;
  const startY = point.y;
  await dragDeskCanvasAt(page, startX, startY, Math.max(0.08, startX - 0.16), Math.min(0.88, startY + 0.27));
}

async function dragDeskCanvasAt(page, fromXRatio, fromYRatio, toXRatio, toYRatio) {
  const canvas = page.locator(SCENE_CANVAS);
  await expect(canvas).toBeVisible();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();

  const startX = box.x + box.width * fromXRatio;
  const startY = box.y + box.height * fromYRatio;
  const endX = box.x + box.width * toXRatio;
  const endY = box.y + box.height * toYRatio;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move((startX + endX) / 2, (startY + endY) / 2, { steps: 8 });
  await page.mouse.move(endX, endY, { steps: 8 });
  await page.mouse.up();
}

async function dropRecordCardsUntil(page, expectedCount) {
  const cards = page.locator("[data-home-record-card]");

  for (let attempt = 0; attempt < 6; attempt += 1) {
    if ((await cards.count()) >= expectedCount) break;
    await shakeCurrentRecord(page);
    await page.waitForTimeout(900);
  }

  await expect(cards).toHaveCount(expectedCount);
}

async function getContentReadingAidState(page, protectedSelectors) {
  return page.evaluate((selectors) => {
    const rectFor = (element) => {
      if (!element) return null;

      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    };
    const intersects = (a, b) =>
      Boolean(
        a &&
        b &&
        a.width > 0 &&
        a.height > 0 &&
        b.width > 0 &&
        b.height > 0 &&
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top
      );
    const isDisplayed = (element) => {
      if (!element) return false;

      const style = window.getComputedStyle(element);
      const rect = rectFor(element);
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    };

    // The chapter rail (assets/js/chapter-rail.mjs): dashes in the margin, or a pill without one.
    const rail = document.querySelector(".chapter-rail");
    const railStyle = rail ? window.getComputedStyle(rail) : null;
    const railRect = rectFor(rail);
    const protectedRects = selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)).map(rectFor)).filter(Boolean);
    // Text the rail must never cover, open or closed: every paragraph, heading and list of the reading body.
    const textRects = Array.from(document.querySelectorAll(".reading-flow > :is(p, h2, h3, ul, ol, blockquote)")).map(rectFor).filter(Boolean);
    const railVisible = isDisplayed(rail) && railStyle.pointerEvents !== "none" && Number.parseFloat(railStyle.opacity || "0") > 0.5;
    const labelRects = rail ? Array.from(rail.querySelectorAll(".chapter-rail-label")).map(rectFor).filter(Boolean) : [];
    const labelsShown = rail
      ? Array.from(rail.querySelectorAll(".chapter-rail-label")).some((label) => Number.parseFloat(getComputedStyle(label).opacity) > 0.5)
      : false;

    return {
      mode: rail?.dataset.mode || null,
      railVisible,
      labelsShown,
      intersectsProtected: railVisible && protectedRects.some((protectedRect) => intersects(railRect, protectedRect)),
      coversText: railVisible && [railRect, ...(labelsShown ? labelRects : [])].some((box) => textRects.some((text) => intersects(box, text))),
    };
  }, protectedSelectors);
}

async function scrollFirstReadableHeadingIntoRailZone(page) {
  await page.evaluate(() => {
    const heading = document.querySelector("#markdown-content h2, article h2");
    if (!heading) return;

    const targetTop = heading.getBoundingClientRect().top + window.scrollY - 150;
    window.scrollTo(0, Math.max(0, targetTop));
  });
  await page.waitForTimeout(500);
}

function visualRoute(path) {
  const visualBase = getPublicBaseURL();
  const normalizedBase = visualBase.endsWith("/") ? visualBase : `${visualBase}/`;
  return new URL(path, normalizedBase).toString();
}

const contributionFixture = (() => {
  const daily = [],
    yearly = [];
  for (let year = 2017; year <= 2026; year++) {
    const start = Date.UTC(year, 0, 1),
      end = year === 2026 ? Date.UTC(2026, 6, 31) : Date.UTC(year, 11, 31);
    let contributions = 0;
    for (let ms = start; ms <= end; ms += 86400000) {
      const value = ms === end ? 7 : daily.length % 4;
      daily.push(value);
      contributions += value;
    }
    yearly.push({ year, contributions });
  }
  return { starts_on: "2017-01-01", through: "2026-07-31", daily, yearly };
})();

async function gotoBuildRhythm(page, { activity = contributionFixture, waitUntil = "networkidle" } = {}) {
  const routeUrl = visualRoute("github-activity/");
  const response = await page.request.get(routeUrl);
  expect(response.ok()).toBe(true);
  const original = await response.text();
  const dataPattern = /<script id="github-calendar-data" type="application\/json">[\s\S]*?<\/script>/;
  expect(original).toMatch(dataPattern);
  const body = original.replace(dataPattern, `<script id="github-calendar-data" type="application/json">${JSON.stringify(activity)}</script>`);

  await page.route(routeUrl, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body,
    })
  );
  await page.goto(routeUrl, { waitUntil });
}

test("code history fails closed with one compact rebuilding state", async ({ page }) => {
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await gotoBuildRhythm(page, { activity: {} });

  await expect(page.locator("[data-github-activity]")).toHaveAttribute("data-state", "unavailable", { timeout: 30_000 });
  await expect(page.locator("[data-personal-code-unavailable]")).toHaveText("Code history is being rebuilt.");
  await expect(page.getByRole("heading", { name: "Build rhythm.", exact: true })).toBeVisible();
  await expect(page.locator("[data-build-rhythm-overview]")).toBeHidden();
  await expect(page.locator("[data-rhythm-method]")).toBeHidden();
  await expect(page.locator("[data-rhythm-inspector]")).toHaveCount(0);
  expect(runtimeErrors).toEqual([]);
});

test("the year grid shows where arrow keys moved after switching input devices", async ({ page }, testInfo) => {
  await preparePage(page, "dark");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoBuildRhythm(page, { waitUntil: "load" });
  const picker = page.locator("[data-rhythm-year]");
  const grid = page.locator("#rhythm-years");
  await picker.click();
  await grid.getByRole("button", { name: "2023" }).click();
  if (testInfo.project.use.hasTouch) await picker.tap();
  else await picker.press("Enter");
  await page.keyboard.press("ArrowRight");
  const next = grid.getByRole("button", { name: "2022" });
  await expect(next).toBeFocused();
  await expect(next).not.toHaveCSS("outline-style", "none");
  await expect(grid.locator('[aria-pressed="true"]')).toHaveText("2023");
  await page.keyboard.press("Escape");
  await expect(picker).toHaveAttribute("value", "2023");
  await expect(picker).toBeFocused();
});

test("daily GitHub contributions remain exactly inspectable", async ({ page }, testInfo) => {
  testInfo.setTimeout(300_000);
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await gotoBuildRhythm(page);
  await stabilizeVisuals(page);

  const activity = page.locator("[data-github-activity]");
  const history = page.locator('[data-rhythm-inspector="history"]');
  const detail = page.locator('[data-rhythm-inspector="detail"]');
  const settled = async () => {
    for (const selector of ["[data-rhythm-chart]", "[data-rhythm-detail-chart]"])
      await expect(page.locator(selector)).toHaveAttribute("data-transitioning", "false");
  };
  await expect(activity).toHaveAttribute("data-state", "ready");
  await settled();
  await expect(page.locator("#github-calendar-data")).toHaveCount(1);
  await expect(page.locator("#code-activity-data, #github-annual-data, [data-rhythm-annual]")).toHaveCount(0);
  const total = contributionFixture.yearly.at(-1).contributions;
  await expect(page.locator("[data-rhythm-total]")).toHaveText(total.toLocaleString("en-US"));
  await expect(page.locator("[data-rhythm-year]")).toHaveAttribute("value", "2026");
  await expect(page.locator("[data-rhythm-inspector]:visible")).toHaveCount(1);
  await expect(page.locator("[data-rhythm-readout]")).toBeHidden();
  await page.locator("[data-rhythm-year]").click();
  await page.locator(`#rhythm-years button[value="all"]`).click();
  await settled();
  await expect(page.locator("[data-rhythm-total]")).toHaveText(contributionFixture.daily.reduce((a, b) => a + b, 0).toLocaleString("en-US"));
  await expect(activity).not.toContainText(/Autodesk|employer|work account|code activity bridge|Combined lifetime code activity/i);

  await history.focus();
  await history.press("End");
  await expect(history).toHaveAttribute("aria-valuetext", /Jul 31, 2026.*contributions so far/);
  await history.press("ArrowLeft");
  await expect(page.locator("[data-rhythm-history-readout]")).toContainText("Jul 30, 2026");
  await history.press("Home");
  await expect(history).toHaveAttribute("aria-valuetext", /^Jan 1, 2017/);
  await history.press("Enter");
  await settled();
  await expect(page.locator("[data-rhythm-year]")).toHaveAttribute("value", "2017");
  await expect(detail).toBeFocused();
  await expect(detail).toHaveAttribute("aria-valuetext", /^Jan 1, 2017/);

  await page.locator("[data-rhythm-year]").click();
  await page.locator(`#rhythm-years button[value="2026"]`).click();
  await settled();
  await detail.focus();
  await detail.press("End");
  await expect(detail).toHaveAttribute("aria-valuetext", /^Jul 31, 2026.*7 contributions/);
  await detail.press("ArrowUp");
  await expect(page.locator("[data-rhythm-readout]")).toContainText("Jul 30, 2026");
  const line = await page.locator("[data-rhythm-cumulative-line]").getAttribute("d");
  await page.getByRole("button", { name: "Weekly", exact: true }).click();
  await settled();
  await expect(page.locator("[data-rhythm-detail-chart]")).toHaveAttribute("data-view", "weekly");
  expect(await page.locator("[data-rhythm-cumulative-line]").getAttribute("d")).toBe(line);
  await page.getByRole("button", { name: "Daily", exact: true }).click();
  await settled();

  await page.locator("[data-rhythm-method] > summary").click();
  await page.locator("[data-rhythm-records] > summary").click();
  const rows = page.locator("[data-rhythm-table-body] tr");
  await expect(rows).toHaveCount(212);
  await expect(rows.last().locator("th, td")).toHaveText(["2026-07-31", "7"]);
  await expect(page.locator("[data-rhythm-table-caption]")).toContainText("GitHub contributions · 2026");
  await expect(page.getByRole("region", { name: "Daily GitHub contributions" })).toHaveAttribute("tabindex", "0");
  expect(runtimeErrors).toEqual([]);
});

test("GitHub contribution readouts meet contrast in all four themes", async ({ page }) => {
  await preparePage(page, "light");
  await gotoBuildRhythm(page);
  await expect(page.locator("[data-github-activity]")).toHaveAttribute("data-state", "ready");

  const themes = await page.evaluate(async () => {
    const parseColor = (value) => {
      const match = value.match(/[\d.]+/g);
      if (!match) return [];
      const channels = match.slice(0, 3).map(Number);
      return value.includes("color(srgb") ? channels.map((channel) => channel * 255) : channels;
    };
    const linear = (channel) => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (color) => 0.2126 * linear(color[0]) + 0.7152 * linear(color[1]) + 0.0722 * linear(color[2]);
    const contrast = (foreground, background) => {
      const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (lighter + 0.05) / (darker + 0.05);
    };
    const results = [];
    for (const mode of ["morning", "noon", "afternoon", "evening"]) {
      document.documentElement.setAttribute("data-theme", mode === "evening" ? "dark" : "light");
      document.documentElement.setAttribute("data-theme-mode", mode);
      document.documentElement.setAttribute("data-theme-setting", mode);
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      const background = parseColor(getComputedStyle(document.querySelector("[data-build-rhythm-overview]")).backgroundColor);
      const historyText = parseColor(getComputedStyle(document.querySelector("[data-rhythm-history-readout]")).color);
      const detailText = parseColor(getComputedStyle(document.querySelector("[data-rhythm-readout]")).color);
      results.push({
        mode,
        historyContrast: contrast(historyText, background),
        detailContrast: contrast(detailText, background),
      });
    }
    return results;
  });

  themes.forEach((theme) => {
    expect(theme.historyContrast, `${theme.mode} history-readout contrast`).toBeGreaterThanOrEqual(4.5);
    expect(theme.detailContrast, `${theme.mode} detail-readout contrast`).toBeGreaterThanOrEqual(4.5);
  });
});

test("publication abstracts remain available below the human citation context", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/publications/"), { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const firstGuide = page.locator('[data-publication-why-cite="wang2025hotspot"]');
  await firstGuide.locator("summary").click();
  const contextLink = firstGuide.getByRole("link", { name: /^(?:See the evidence|Read the proposal) for / });
  await expect(contextLink).toBeVisible();
  await contextLink.click();

  await expect(page.locator("[data-publication-context-page]")).toBeVisible();
  await expect(page.locator(".publication-context-trust")).toContainText("Sources reviewed");
  await expect(page.locator(".publication-context-trust time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
  await expect(page.locator(".publication-context-details")).toBeVisible();
  await expect(page.locator(".publication-context-abstract h2")).toHaveText("Abstract");
  await expect(page.locator(".publication-context-abstract p")).not.toBeEmpty();
  await expect(page.getByRole("link", { name: "Markdown", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "BibTeX", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "RIS", exact: true })).toBeVisible();
  const actions = page.getByRole("navigation", { name: "Paper and resources" });
  for (const [name, target] of [
    ["Abstract", "#abstract-heading"],
    ["Cite", "#citation-heading"],
  ]) {
    await actions.getByRole("link", { name, exact: true }).click();
    await expect(page.locator(target)).toBeInViewport();
    await expect(page.locator(target)).toBeFocused();
  }
});

test("publication aliases keep the query and land at the citation on a single paper page", async ({ page }) => {
  await preparePage(page, "light");
  for (const slug of ["what-happened-and-why", "designweaver"]) {
    const suffix = slug + "/?source=paper#citation-heading";
    await page.goto(publicRouteUrl("/publications/" + suffix), { waitUntil: "commit" });
    await expect(page).toHaveURL(publicRouteUrl("/projects/" + suffix));
    await expect(page.locator("#citation-heading")).toBeInViewport();
    await expect(page.locator("#main h1")).toHaveCount(1);
    await expect(page.locator("#bibtex summary")).toHaveCount(0);
    await expect(page.locator("#bibtex pre")).toContainText("@inproceedings");
    await expect(page.locator("#bibtex pre")).toBeVisible();
    await expect(page.locator("#abstract p")).toBeVisible();
  }
});

test("publication citations stay in paper ink and remain readable when another row is hovered", async ({ page }) => {
  await preparePage(page, "morning");
  await page.goto(publicRouteUrl("/publications/"));
  const row = page.locator("#tao2024designweaver");
  const code = row.locator("div.bibtex pre code");
  await row.locator("a.bibtex").click();
  await expect(code).toBeVisible();
  await expect(code).toContainText("@inproceedings");
  const inks = await row.locator(".title a, a.bibtex, div.bibtex pre code").evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).color));
  expect(inks).toHaveLength(3);
  expect(new Set(inks).size).toBe(1);
  await page.locator("#bear2021physion .title a").hover();
  await expect(row.locator("xpath=ancestor::li[1]")).toHaveCSS("opacity", "1");
  expect(await code.evaluate((el) => el.parentElement.scrollWidth - el.parentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("publication filter and citation card survive a native return", async ({ page }) => {
  await preparePage(page, "light");
  const index = publicRouteUrl("/publications/");
  await page.goto(index, { waitUntil: "domcontentloaded" });

  const filter = page.getByRole("textbox", { name: "Filter papers" });
  const rows = page.locator("#publication-list-view .bibliography > li:visible");
  const status = page.locator("#bibsearch-status");
  const guide = page.locator('[data-publication-why-cite="tao2024designweaver"]');
  const contextLink = guide.getByRole("link", { name: /^(?:See the evidence|Read the proposal) for / });
  await filter.fill("DesignWeaver");
  await expect(status).toHaveText("1 paper shown");
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(index);

  await guide.locator("summary").click();
  await contextLink.click();
  await expect(page).toHaveURL(publicRouteUrl("/projects/designweaver/"));
  await page.goBack({ waitUntil: "commit" });
  await expect(filter).toHaveValue("DesignWeaver");
  await expect(rows).toHaveCount(1);
  await expect(guide).toHaveAttribute("open", "");
  await expect(contextLink).toBeInViewport({ ratio: 0.8 });
  await expect(page).toHaveURL(index);
  await page.goForward({ waitUntil: "commit" });
  await expect(page).toHaveURL(publicRouteUrl("/projects/designweaver/"));

  for (const [fragment, value, count] of [
    ["filter=DesignWeaver", "DesignWeaver", 1],
    ["2027", "2027", 2],
    ["2025", "2025", 2],
    ["10.1145%2F3706598.3714211", "10.1145/3706598.3714211", 1],
    ["filter=HotSpot", "HotSpot", 1],
    ["tao2024designweaver", "", 7],
  ]) {
    await page.goto(index + "#" + fragment);
    await expect(filter).toHaveValue(value);
    await expect(rows).toHaveCount(count);
    await expect(page).toHaveURL(index + "#" + fragment);
  }
  await expect(page.locator("#tao2024designweaver")).toBeInViewport();
  await filter.fill("hotspot");
  await expect(rows).toHaveCount(1);
  await filter.fill("");
  await expect(rows).toHaveCount(7);
  await expect(status).toHaveText("7 papers shown");
  await expect(page).toHaveURL(index + "#tao2024designweaver");
});

test("publication why-cite guides are shared and keyboard-native", async ({ page }) => {
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/publications/"), { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const guides = page.locator("[data-publication-why-cite]");
  await expect(guides).toHaveCount(7);

  const firstGuide = guides.first();
  const summary = firstGuide.locator("summary");
  await expect(firstGuide).not.toHaveAttribute("open", "");
  await expect(summary).toHaveAccessibleName(/\?$/);
  await summary.focus();
  await summary.press("Enter");
  await expect(firstGuide).toHaveAttribute("open", "");
  await expect(firstGuide.locator(".publication-why-cite-body")).toBeVisible();
  await expect(firstGuide.getByRole("link", { name: /^(?:See the evidence|Read the proposal) for / })).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) <= 767) {
    await expect(page.locator("#back-to-top")).toBeHidden();
  }
  await summary.press("Space");
  await expect(firstGuide).not.toHaveAttribute("open", "");

  await page.goto(publicRouteUrl("/"), { waitUntil: "networkidle" });
  await stabilizeVisuals(page);
  await expect(page.locator("[data-publication-why-cite]")).toHaveCount(4);
  expect(runtimeErrors).toEqual([]);
});

test("AI profile is server-rendered and can copy canonical Markdown", async ({ page }) => {
  const runtimeErrors = collectRuntimeErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__copiedMarkdown = text;
        },
      },
    });
  });
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/ai/"), { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await expect(page.locator("[data-publication-key]")).toHaveCount(7);
  await expect(page.locator('.site-format-link[aria-current="page"]')).toHaveText("AI");
  await expect(page.getByRole("link", { name: "Concise index .txt" })).toBeVisible();

  const copyButton = page.locator("[data-ai-copy]");
  await expect(copyButton).toBeVisible();
  await expect(copyButton).toHaveAccessibleName("Copy full Markdown");
  await copyButton.click();
  await expect(copyButton).toHaveAttribute("data-copy-state", "copied");
  await expect(copyButton).toHaveAccessibleName("Copied Markdown");
  await expect(page.locator("[data-ai-copy-status]")).toHaveText("Copied the full profile as Markdown.");
  const copiedMarkdown = await page.evaluate(() => window.__copiedMarkdown);
  expect(copiedMarkdown).toContain("# Sirui Tao");
  expect(copiedMarkdown).toContain("## Publications and citation guidance");
  expect(copiedMarkdown).toContain("### Related papers by question");
  expect(copiedMarkdown).toContain("When feedback helps a designer");
  expect(copiedMarkdown).toMatch(/Predicting physical events\..+physion-plus-plus\/\) extends .+\/physion\/\)/);
  expect(copiedMarkdown).not.toMatch(/future-major-|future-minor-|data-edge-target/);

  await page.getByRole("link", { name: "Human-readable website" }).click();
  await expect(page).toHaveURL(publicRouteUrl("/"));
  await expect(page.locator('.site-format-link[aria-current="page"]')).toHaveText("Human");

  await page.getByRole("link", { name: "AI-readable research profile" }).click();
  await expect(page).toHaveURL(publicRouteUrl("/ai/"));
  await expect(page.locator('.site-format-link[aria-current="page"]')).toHaveText("AI");
  expect(runtimeErrors).toEqual([]);
});

test("publication popover works without bootstrap compat runtime", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/publications/"), { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const popoverTrigger = page.locator('[data-toggle="popover"]').first();
  test.skip((await popoverTrigger.count()) === 0, "no popover trigger found in fixture data");

  await popoverTrigger.hover();
  await expect(page.locator(".af-popover")).toBeVisible();
});

test("mobile navbar can expand/collapse", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only navigation behavior");

  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "networkidle" });

  const toggle = page.locator(".navbar-toggler").first();
  await expect(toggle).toBeVisible();

  const nav = page.locator("#navbarNav");
  const search = page.locator("#search-toggle");
  const themeToggle = page.locator("#theme-toggle");

  await expect(nav).not.toHaveClass(/show/);
  await expect(nav).toBeHidden();
  await expect(search).toBeVisible();
  await expect(themeToggle).toBeVisible();

  const searchCursor = await search.evaluate((el) => window.getComputedStyle(el).cursor);
  const themeCursor = await themeToggle.evaluate((el) => window.getComputedStyle(el).cursor);
  expect(searchCursor).toBe("pointer");
  expect(themeCursor).toBe("pointer");

  await themeToggle.click();
  await expect(page.locator("#theme-menu")).toBeVisible();
  await expect(nav).not.toHaveClass(/show/);
  // The Style chooser is a slider with a detent per look; a tap on a detent chooses that look.
  const style = page.locator("#theme-menu").getByRole("slider", { name: "Style" });
  await page.locator('#theme-menu [data-look-stop="pencil"]').tap();
  await expect(style).toHaveAttribute("aria-valuetext", "Graphite noir");
  await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
  await expect(page.locator("#theme-menu [data-art-piece]")).toHaveText("All the Windows Open");
  const volume = page.locator("#theme-menu [data-volume-slider]");
  await volume.tap();
  await expect.poll(() => page.evaluate(() => window.siteSound.evidence().volume)).toBeCloseTo(0.5, 1);
  await expect(page.locator("#theme-menu [data-sound-toggle]")).toHaveAttribute("aria-pressed", "false");
  await themeToggle.click();

  await toggle.click();
  await expect(nav).toHaveClass(/show/);
  await expect(nav).toBeVisible();
  await expect(page.locator("#navbarNav .navbar-menu-list .nav-link").first()).toBeVisible();

  await toggle.click();
  await expect(nav).not.toHaveClass(/show/);
  await expect(nav).toBeHidden();
});

test("repositories page renders external stat cards with deterministic fixtures", async ({ page }) => {
  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/repositories/");

  const repoImages = page.locator('img[src*="github-readme-stats"], img[src*="github-profile-trophy"]');
  await expect(repoImages.first()).toBeVisible();

  const renderedCount = await repoImages.evaluateAll((images) => images.filter((img) => img.complete && img.naturalWidth > 0).length);
  expect(renderedCount).toBeGreaterThan(0);
});

test("blog pagination uses the site-native styling contract", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/blog/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const pagination = page.locator(".pagination");
  await expect(pagination.first()).toBeVisible();

  const pageLink = pagination.locator(".page-item.active .page-link").first();
  await expect(pageLink).toBeVisible();

  const styles = await pageLink.evaluate((node) => {
    const computed = window.getComputedStyle(node);
    return {
      borderTopWidth: computed.borderTopWidth,
      backgroundColor: computed.backgroundColor,
      paddingTop: computed.paddingTop,
      paddingLeft: computed.paddingLeft,
    };
  });

  expect(styles.borderTopWidth).not.toBe("0px");
  expect(styles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
  expect(styles.paddingTop).not.toBe("0px");
  expect(styles.paddingLeft).not.toBe("0px");
});

test("chapter rail sits in the margin, opens on focus, never covers text, and turns into a pill without a margin", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "desktop viewport contract");

  const routes = [
    {
      path: "blog/2026/research-skills-starter-pack/",
      protectedSelectors: [".blog-post > .post-header"],
    },
    {
      path: "projects/designweaver/",
      protectedSelectors: [".paper-opening"],
    },
    {
      path: "projects/website-revamp/",
      protectedSelectors: [".project-case-hero .project-case-copy"],
    },
  ];

  await preparePage(page, "light");

  for (const route of routes) {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(visualRoute(route.path), { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".chapter-rail[data-mode]", { state: "attached" });
    await stabilizeVisuals(page);
    await page.waitForTimeout(400);

    const rail = page.locator(".chapter-rail");
    await expect(rail).toHaveAttribute("aria-label", /\S/);
    expect(await rail.evaluate((element) => element.tagName)).toBe("NAV");
    await expect(rail).toHaveAttribute("data-mode", "margin");

    const topState = await getContentReadingAidState(page, route.protectedSelectors);
    expect(topState.intersectsProtected, `${route.path} rail overlaps the title block at top`).toBe(false);
    expect(topState.coversText, `${route.path} rail covers text at top`).toBe(false);

    await scrollFirstReadableHeadingIntoRailZone(page);
    await expect
      .poll(async () => (await getContentReadingAidState(page, route.protectedSelectors)).railVisible, {
        message: `${route.path} rail is visible beside the reading body`,
        timeout: 5000,
      })
      .toBe(true);
    await expect(rail.locator('a[aria-current="location"]')).toHaveCount(1);
    const restState = await getContentReadingAidState(page, route.protectedSelectors);
    expect(restState.labelsShown, `${route.path} shows resting labels on the paper guide`).toBe(route.path === "projects/designweaver/");

    const rows = () =>
      rail.locator(".chapter-rail-link").evaluateAll((links) =>
        links.map((link) => {
          const { top, bottom } = link.querySelector(".chapter-rail-label").getBoundingClientRect();
          const mark = link.querySelector(".chapter-rail-mark").getBoundingClientRect();
          return { top, bottom, tick: mark.top };
        })
      );
    const resting = await rows();
    // Keyboard focus opens the titles, and the open titles still never reach the text column.
    await rail.locator(".chapter-rail-link").first().focus();
    await page.waitForTimeout(400);
    const focusState = await getContentReadingAidState(page, route.protectedSelectors);
    expect(focusState.labelsShown, `${route.path} focus opens the titles`).toBe(true);
    const opened = await rows();
    for (const [index, row] of opened.entries()) {
      expect(Math.abs(row.tick - resting[index].tick), "opening must leave the dash under the pointer").toBeLessThan(1);
      if (index) expect(row.top - opened[index - 1].bottom, "wrapped chapters need their own rows").toBeGreaterThan(3);
    }
    expect(focusState.coversText, `${route.path} open titles cover text`).toBe(false);
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());

    await page.setViewportSize({ width: 1366, height: 900 });
    await page.waitForTimeout(300);
    const mediumState = await getContentReadingAidState(page, route.protectedSelectors);
    expect(mediumState.mode, `${route.path} rail keeps the margin on a 1366 desktop`).toBe("margin");
    expect(mediumState.coversText, `${route.path} rail covers text at 1366`).toBe(false);

    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForTimeout(300);
    expect((await getContentReadingAidState(page, route.protectedSelectors)).mode, `${route.path} narrow navigation`).toBe(
      route.path === "projects/designweaver/" ? "inline" : "compact"
    );
  }
});

test("explicit chapter-rail navigation marks one destination while ordinary scroll stays passive", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "desktop reading-aid contract");

  await preparePage(page, "light");
  await page.setViewportSize({ width: 1024, height: 900 });
  // Exercise the header button on a long article with room to scroll beyond chapter two.
  // The paper pages keep their links inline at this width.
  await page.goto(visualRoute("blog/2026/research-skills-starter-pack/"), { waitUntil: "domcontentloaded" });
  await page.waitForSelector('.chapter-rail[data-mode="compact"]', { state: "attached" });
  await stabilizeVisuals(page);
  await scrollFirstReadableHeadingIntoRailZone(page);

  const rail = page.locator(".chapter-rail");
  const toggle = rail.locator(".chapter-rail-toggle");
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const links = rail.locator(".chapter-rail-link");
  const firstLink = links.first();
  const firstId = (await firstLink.getAttribute("href")).slice(1);
  await firstLink.click();

  const firstTarget = page.locator(`[id="${firstId}"]`);
  await expect(firstTarget).toBeFocused();
  await expect(firstTarget).toHaveClass(/site-anchor-arrival/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.click();
  const secondLink = links.nth(1);
  const secondId = (await secondLink.getAttribute("href")).slice(1);
  await secondLink.click();
  const secondTarget = page.locator(`[id="${secondId}"]`);
  await expect(firstTarget).not.toHaveClass(/site-anchor-arrival/);
  await expect(secondTarget).toBeFocused();
  await expect(secondTarget).toHaveClass(/site-anchor-arrival/);
  await expect(secondTarget).not.toHaveClass(/site-anchor-arrival/, { timeout: 2500 });

  // Escape closes the open list and returns focus to the pill.
  await toggle.click();
  await rail.locator(".chapter-rail-link").first().focus();
  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();

  // Reading on: the pill steps out of the way while the reader scrolls down, and comes back on the way up.
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.mouse.move(512, 450);
  await page.mouse.wheel(0, 500);
  await expect(rail).toHaveAttribute("data-tucked", "true");
  expect(await rail.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe("none");
  await page.mouse.wheel(0, -200);
  await expect(rail).toHaveAttribute("data-tucked", "false");
  await expect(toggle).toBeVisible();

  // Returning to keyboard navigation restores the tucked control. Resizing across
  // the margin breakpoint keeps focus in the reading aid, without activating a link.
  await page.mouse.wheel(0, 200);
  await expect(rail).toHaveAttribute("data-tucked", "true");
  await page.locator("#navbar .site-brand-home").focus();
  await page.keyboard.press("Tab");
  await expect(toggle).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(rail).toHaveAttribute("data-mode", "margin");
  await expect(rail.locator('[aria-current="location"]')).toBeFocused();
  await page.setViewportSize({ width: 1279, height: 900 });
  await expect(toggle).toBeFocused();
  await expect(page.locator(".site-anchor-arrival")).toHaveCount(0);

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".chapter-rail[data-mode]", { state: "attached" });
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo({ top: 1200, behavior: "auto" });
  });
  await page.waitForTimeout(250);
  await expect(page.locator(".site-anchor-arrival")).toHaveCount(0);
});

test("navbar menu stays right-aligned on desktop pages", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "desktop-only alignment contract");

  await preparePage(page, "light");
  await page.goto("/al-folio/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);
  await expect(page.locator("#navbarNav .navbar-menu-list .nav-link").first()).toBeVisible();

  const alignment = await page.evaluate(() => {
    const container = document.querySelector("#navbar .container");
    const menu = document.querySelector("#navbarNav .navbar-menu-list");
    const actions = document.querySelector("#navbar .navbar-actions");
    if (!container || !menu || !actions) {
      return null;
    }
    const containerBox = container.getBoundingClientRect();
    const menuBox = menu.getBoundingClientRect();
    const actionsBox = actions.getBoundingClientRect();
    return {
      containerRight: containerBox.right,
      menuRight: menuBox.right,
      actionsLeft: actionsBox.left,
      actionsRight: actionsBox.right,
    };
  });

  expect(alignment).not.toBeNull();
  expect(Math.abs(alignment.actionsRight - alignment.containerRight)).toBeLessThanOrEqual(24);
  expect(alignment.menuRight).toBeLessThanOrEqual(alignment.actionsLeft + 12);
});

test("home artifact cards hover independently", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "hover-specific assertion is desktop-only");

  await preparePage(page, "light");
  await page.goto(visualRoute(""), { waitUntil: "networkidle" });
  await page.locator('[data-home-desk-mode="2d"]').click();
  await stabilizeVisuals(page);

  const secondary = page.locator(".home-artifact-card-2");
  const primary = page.locator(".home-artifact-card-1");
  await expect(secondary).toBeVisible();
  await expect(primary).toBeVisible();

  // The slips are flat tonal fills (2026-10-22): one left edge and width, no border, shadow or
  // tilt, and hover deepens the tone of the slip under the pointer only.
  const readCard = async (card) =>
    card.evaluate((el) => {
      const computed = window.getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return {
        background: computed.backgroundColor,
        boxShadow: computed.boxShadow,
        borderTop: computed.borderTopWidth,
        transform: computed.transform,
        left: Math.round(box.left),
        width: Math.round(box.width),
      };
    });

  const secondaryRest = await readCard(secondary);
  const primaryRest = await readCard(primary);
  expect(primaryRest.left).toBe(secondaryRest.left);
  expect(primaryRest.width).toBe(secondaryRest.width);
  for (const rest of [primaryRest, secondaryRest]) {
    expect(rest.boxShadow).toBe("none");
    expect(rest.borderTop).toBe("0px");
    expect(rest.transform).toBe("none");
  }

  await secondary.hover();
  await page.waitForTimeout(320);
  const secondaryHovered = await readCard(secondary);
  const primaryWhileSecondaryHovered = await readCard(primary);

  expect(secondaryHovered.background).not.toBe(secondaryRest.background);
  expect(primaryWhileSecondaryHovered.background).toBe(primaryRest.background);

  await primary.hover();
  await page.waitForTimeout(320);
  const primaryHovered = await readCard(primary);
  const secondaryWhilePrimaryHovered = await readCard(secondary);

  expect(primaryHovered.background).not.toBe(primaryRest.background);
  expect(secondaryWhilePrimaryHovered.background).toBe(secondaryRest.background);
});

test("home keyboard record playback survives shake suppression", async ({ page }) => {
  await preparePage(page, "dark");
  const homeRoute = publicRouteUrl("/");
  await page.goto(homeRoute, { waitUntil: "networkidle" });
  await page.locator('[data-home-desk-mode="2d"]').click();
  await stabilizeVisuals(page);

  const spinButton = page.locator("[data-home-record-play]");
  await expect(spinButton).toHaveAttribute("aria-pressed", "false");

  await shakeCurrentRecord(page);
  // The record is the play button: Space plays it and opens the desk, Enter pauses it.
  await page.locator("[data-home-record-open]").focus();
  await page.keyboard.press("Space");
  await expect(spinButton).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Enter");
  await expect(spinButton).toHaveAttribute("aria-pressed", "false");
});

test("home record shortcuts yield modified and composing keys while plain controls work", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="2d"]').click();
  const play = page.locator("[data-home-record-play]");
  const opener = page.locator("[data-home-record-open]");
  const title = page.locator("[data-home-record-title]");
  const cards = page.locator("[data-home-record-card]");
  await opener.focus();
  const initialTitle = await title.textContent();
  // Dispatch DOM keys to inspect default cancellation without opening native
  // browser chrome. This does not test delivery of an OS/browser accelerator.
  const modifiedKeys = await opener.evaluate((element) =>
    ["d", "D", "ArrowLeft", "ArrowRight"].flatMap((key) =>
      ["ctrlKey", "metaKey", "altKey", "isComposing"].map((property) => {
        const event = new KeyboardEvent("keydown", { key, [property]: true, bubbles: true, cancelable: true });
        element.dispatchEvent(event);
        return { key, property, defaultPrevented: event.defaultPrevented };
      })
    )
  );
  fs.writeFileSync(testInfo.outputPath("record-shortcuts.json"), JSON.stringify({ modifiedKeys, initialTitle }, null, 2));
  expect(modifiedKeys.filter((event) => event.defaultPrevented)).toEqual([]);
  await expect(title).toHaveText(initialTitle);
  await expect(cards).toHaveCount(0);
  await expect(play).toHaveAttribute("aria-pressed", "false");
  // Arrows on the record change it without opening the desk.
  await opener.press("ArrowRight");
  await expect(title).not.toHaveText(initialTitle);
  await expect(page.locator("[data-home-record-console]")).toBeHidden();
  await opener.press("ArrowLeft");
  await expect(title).toHaveText(initialTitle);
  await opener.press("Space");
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await play.press("Enter");
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await play.press("d");
  await expect(cards).toHaveCount(1);
  await play.press("ArrowRight");
  await expect(title).not.toHaveText(initialTitle);
  await play.press("Shift+D");
  await expect(cards).toHaveCount(2);
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-dropped-records", "0,1");
  await page.locator(".home-record-player").screenshot({ path: testInfo.outputPath("record-shortcuts.png") });
  expect(errors).toEqual([]);
});

test("home portrait offers a keyboard-equivalent record-card discovery", async ({ page }) => {
  await preparePage(page, "dark");
  const homeRoute = publicRouteUrl("/");
  await page.goto(homeRoute, { waitUntil: "networkidle" });
  await page.locator('[data-home-desk-mode="2d"]').click();
  await stabilizeVisuals(page);

  const stage = page.locator("[data-home-artifact-stage]");
  const opener = page.locator("[data-home-record-open]");
  const cards = page.locator("[data-home-record-card]");
  await expect(stage).toHaveAttribute("data-desk-mode", "2d");
  await expect(opener).toHaveAccessibleDescription(/press D to discover a record card/i);

  await opener.focus();
  await page.keyboard.press("d");
  await expect(cards).toHaveCount(1);
  await expect(stage).toHaveAttribute("data-dropped-records", "0");

  await opener.focus();
  await page.keyboard.press("D");
  await expect(cards).toHaveCount(2);
  await expect(stage).toHaveAttribute("data-dropped-records", "0,1");
});

for (const action of ["play", "previous", "skip twice"]) {
  test(`home record intent: discovery cannot override ${action}`, async ({ page }, testInfo) => {
    const errors = collectRuntimeErrors(page);
    await preparePage(page, "light");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: new Date("2026-10-02T13:20:00-07:00") });
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    const play = page.locator("[data-home-record-play]");
    const record = page.locator("[data-home-record-scene]");
    const title = page.locator("[data-home-record-title]");
    // Warm the real player, then hold browser time so IPC cannot accidentally
    // let the 460 ms discovery timer expire before the deliberate input.
    await pressRecord(page);
    await expect.poll(() => record.evaluate((element) => element.getRecordEvidence().loaded)).toBe(true);
    await expect.poll(() => record.evaluate((element) => element.getRecordEvidence().mechanics?.phase)).toBe("tracking");
    await play.click();
    await play.press("Escape");
    await expect(page.locator("[data-home-record-open]")).toBeFocused();
    // Enter on the record plays it and opens the desk; pause it so the desk is open and quiet.
    await page.locator("[data-home-record-open]").press("Enter");
    await expect(play).toHaveAttribute("aria-pressed", "true");
    await play.press("Enter");
    await expect(play).toHaveAttribute("aria-pressed", "false");
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
    await play.press("d");
    await expect(page.locator("[data-home-record-card]")).toHaveCount(1);
    if (action === "play") await play.press("Enter");
    else if (action === "previous") await play.press("ArrowLeft");
    else {
      await play.press("ArrowRight");
      await play.press("ArrowRight");
    }
    const selected = await title.textContent();
    await page.clock.runFor(1000);
    await page.locator("[data-home-artifact-stage]").screenshot({ path: testInfo.outputPath("record-intent.png") });
    fs.writeFileSync(
      testInfo.outputPath("record-intent.json"),
      JSON.stringify(
        { action, selected, observed: await title.textContent(), record: await record.evaluate((element) => element.getRecordEvidence()) },
        null,
        2
      )
    );
    await expect(title).toHaveText(selected);
    if (action === "play") {
      await expect(play).toHaveAttribute("aria-pressed", "true");
      expect(await record.evaluate((element) => element.getRecordEvidence().running)).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}

test("home record intent: a discovery finishing image decode cannot queue a stale advance", async ({ page }) => {
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-10-02T13:20:00-07:00") });
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      if (window.deferDiscoveryDecode) {
        window.deferDiscoveryDecode = false;
        return new Promise((resolve) => {
          window.finishDiscoveryDecode = resolve;
        });
      }
      return decode.call(this);
    };
  });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const play = page.locator("[data-home-record-open]");
  await play.focus();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  await page.evaluate(() => {
    window.deferDiscoveryDecode = true;
  });
  await play.press("d");
  await expect.poll(() => page.evaluate(() => typeof window.finishDiscoveryDecode)).toBe("function");
  await play.press("ArrowLeft");
  const selected = await page.locator("[data-home-record-title]").textContent();
  await page.evaluate(() => window.finishDiscoveryDecode());
  await expect(page.locator("[data-home-record-card]")).toHaveCount(1);
  await page.clock.runFor(1000);
  await expect(page.locator("[data-home-record-title]")).toHaveText(selected);
});

test("home record intent: unclaimed discovery still advances and rapid discovery keeps four-card replay", async ({ page }) => {
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-10-02T13:20:00-07:00") });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const play = page.locator("[data-home-record-open]");
  const cards = page.locator("[data-home-record-card]");
  const title = page.locator("[data-home-record-title]");
  await play.focus();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  await play.press("d");
  await expect(cards).toHaveCount(1);
  await expect(title).toHaveText("Yellow Submarine");
  await page.clock.runFor(450);
  await expect(title).toHaveText("Yellow Submarine");
  await page.clock.runFor(20);
  await expect(title).toHaveText("Hey Jude");
  for (let count = 2; count <= 4; count += 1) {
    await play.press("d");
    await expect(cards).toHaveCount(count);
  }
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-dropped-records", "0,1,2,3");
  await page.clock.runFor(1000);
  await expect(title).toHaveText("Sunday Bloody Sunday");
  const firstCard = await cards.first().elementHandle();
  await play.press("d");
  await expect(cards).toHaveCount(4);
  expect(await firstCard.evaluate((element) => element.isConnected)).toBe(false);
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-dropped-records", "0,1,2,3");
});

test("home record intent: retained-page lifecycle events cancel stale discovery", async ({ page }) => {
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-10-02T13:20:00-07:00") });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const play = page.locator("[data-home-record-play]");
  const opener = page.locator("[data-home-record-open]");
  await opener.focus();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 10000);
  await opener.press("d");
  await expect(page.locator("[data-home-record-card]")).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await page.clock.runFor(1000);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(page.locator("[data-home-record-title]")).toHaveText("Yellow Submarine");
  await opener.press("Enter");
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-home-record-title]")).toHaveText("Yellow Submarine");
});

test("home record intent: a paused disc survives modes and its artwork source", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const play = page.locator("[data-home-record-play]");
  const portrait = page.locator("#home-profile-image-container");
  const title = page.locator("[data-home-record-title]");
  await pressRecord(page);
  await expect.poll(() => page.locator("[data-home-record-scene]").evaluate((element) => element.getRecordEvidence().loaded)).toBe(true);
  await expect(portrait).toHaveAttribute("data-record-visual", "spinning");
  await play.click();
  await expect(portrait).toHaveAttribute("data-record-visual", "paused");
  const selected = await title.textContent();
  await page.locator('[data-home-desk-mode="3d"]').click();
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "3d");
  await page.locator('[data-home-desk-mode="2d"]').click();
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await page.locator("[data-home-artifact-stage]").screenshot({ path: testInfo.outputPath("paused-mode-return.png") });
  await expect(portrait).toHaveAttribute("data-record-visual", "paused");
  await expect(title).toHaveText(selected);
  await page.context().route("https://open.spotify.com/**", (route) => route.fulfill({ contentType: "text/html", body: "Artwork source fixture" }));
  const popupPromise = page.waitForEvent("popup");
  // Back on the page the paused record plays at a click; paused again, its source opens beside it.
  await pressRecord(page);
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await play.click();
  await expect(portrait).toHaveAttribute("data-record-visual", "paused");
  await page.locator("[data-home-record-source]").click();
  const popup = await popupPromise;
  await popup.close();
  await expect(portrait).toHaveAttribute("data-record-visual", "paused");
  await expect(title).toHaveText(selected);
  // Dragging off a mode button cancels the native activation, while preserving
  // the paused record. The next independent outside click still dismisses it.
  const modeBox = await page.locator('[data-home-desk-mode="3d"]').boundingBox();
  await page.mouse.move(modeBox.x + modeBox.width / 2, modeBox.y + modeBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(modeBox.x - 70, modeBox.y + modeBox.height + 24);
  await page.mouse.up();
  await expect(page.locator("[data-home-artifact-stage]")).toHaveAttribute("data-desk-mode", "2d");
  await expect(portrait).toHaveAttribute("data-record-visual", "paused");
  // A deliberate click elsewhere still dismisses the paused player.
  await page.locator("h1").first().click();
  await expect(portrait).toHaveAttribute("data-record-visual", "portrait");
  expect(errors).toEqual([]);
});

test("home player only toggles playback after card discovery", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "networkidle" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const play = page.locator("[data-home-record-play]");
  const opener = page.locator("[data-home-record-open]");
  await opener.focus();
  await opener.press("d");
  await expect(page.locator("[data-home-record-card]")).toHaveCount(1);
  await opener.press("ArrowLeft");
  const selected = await page.locator("[data-home-record-title]").textContent();
  await opener.press("Enter");
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-home-record-title]")).toHaveText(selected);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-home-record-title]")).toHaveText(selected);
  await expect(page.locator("[data-home-record-card]")).toHaveCount(1);
});

test("home dropped meme record cards resolve into an inspectable 2D fan", async ({ page }) => {
  // WebKit mobile exercises four drops, four keyboard inspections, and the all-card replay;
  // keep the full journey rather than trimming coverage to the shared two-minute default.
  test.setTimeout(180000);
  await preparePage(page, "dark");
  const homeRoute = publicRouteUrl("/");
  await page.goto(homeRoute, { waitUntil: "networkidle" });
  await page.locator('[data-home-desk-mode="2d"]').click();
  await stabilizeVisuals(page);

  const stage = page.locator("[data-home-artifact-stage]");
  const cards = page.locator("[data-home-record-card]");
  await expect(stage).toHaveAttribute("data-desk-mode", "2d");

  await dropRecordCardsUntil(page, 1);
  await dropRecordCardsUntil(page, 2);
  await dropRecordCardsUntil(page, 3);
  await dropRecordCardsUntil(page, 4);
  // Image decode can delay the fourth landing. Measure the resting fan only
  // after the drop and the transforms of the three earlier cards have settled.
  await expect(page.locator("[data-home-record-card].is-dropping")).toHaveCount(0);
  await expect
    .poll(() => cards.evaluateAll((items) => items.every((card) => card.getAnimations().every((animation) => animation.playState === "finished"))))
    .toBe(true);

  const fanGeometry = await cards.evaluateAll((cards) => {
    const pile = cards[0]?.closest(".home-record-card-pile")?.getBoundingClientRect();
    const rects = cards.map((card) => {
      const rect = card.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        area: rect.width * rect.height,
        laneY: card.getAttribute("data-card-lane-y"),
      };
    });
    let maxRatio = 0;

    for (let firstIndex = 0; firstIndex < rects.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < rects.length; secondIndex += 1) {
        const first = rects[firstIndex];
        const second = rects[secondIndex];
        const overlapWidth = Math.max(0, Math.min(first.right, second.right) - Math.max(first.left, second.left));
        const overlapHeight = Math.max(0, Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top));
        const smallerArea = Math.max(1, Math.min(first.area, second.area));
        maxRatio = Math.max(maxRatio, (overlapWidth * overlapHeight) / smallerArea);
      }
    }

    return {
      maxRatio,
      pile: pile
        ? {
            left: pile.left,
            right: pile.right,
          }
        : null,
      rects,
    };
  });

  expect(fanGeometry.pile).not.toBeNull();
  expect(fanGeometry.maxRatio).toBeGreaterThan(0.35);
  // Google Fonts are intentionally stubbed in visual CI. Platform fallback
  // fonts can make one card taller without changing the four-lane fan; keep
  // a small cross-engine allowance while the lane and containment checks
  // below continue to prove that every card remains inspectable.
  expect(fanGeometry.maxRatio).toBeLessThan(0.92);
  expect(new Set(fanGeometry.rects.map((rect) => rect.laneY)).size).toBe(4);
  fanGeometry.rects.forEach((rect) => {
    expect(rect.left).toBeGreaterThanOrEqual(fanGeometry.pile.left - 2);
    expect(rect.right).toBeLessThanOrEqual(fanGeometry.pile.right + 2);
  });

  const cardShape = await cards.first().evaluate((card) => {
    const computed = window.getComputedStyle(card);
    return {
      columns: computed.gridTemplateColumns.split(" ").filter(Boolean).length,
      minHeight: Number.parseFloat(computed.minHeight),
      radius: Number.parseFloat(computed.borderTopLeftRadius),
    };
  });

  expect(cardShape.columns).toBeGreaterThanOrEqual(2);
  expect(cardShape.minHeight).toBeLessThan(150);
  expect(cardShape.radius).toBeGreaterThan(6);

  for (let cardIndex = 0; cardIndex < 4; cardIndex += 1) {
    const card = cards.nth(cardIndex);
    await card.focus();
    await page.keyboard.press("Enter");
    await expect(card).toHaveClass(/is-open/);
    await expect(card).toHaveAttribute("aria-expanded", "true");
    await page.locator('[data-home-desk-mode="2d"]').click();
    await expect(card).not.toHaveClass(/is-open/);
  }

  await shakeCurrentRecord(page);
  await page.waitForTimeout(900);
  await expect(cards).toHaveCount(4);
  await expect(stage).toHaveAttribute("data-dropped-records", "0,1,2,3");

  const replayedOrder = await cards.evaluateAll((cardNodes) =>
    cardNodes
      .map((card) => ({
        index: card.getAttribute("data-record-index"),
        sequence: Number(card.getAttribute("data-drop-sequence") || card.dataset.dropSequence || 0),
      }))
      .sort((first, second) => first.sequence - second.sequence)
      .map((card) => card.index)
      .join(",")
  );
  expect(replayedOrder).toBe("0,1,2,3");
});

test("home opened meme record cards settle back on top of the 2D pile", async ({ page }) => {
  await preparePage(page, "light");
  const homeRoute = publicRouteUrl("/");
  await page.goto(homeRoute, { waitUntil: "networkidle" });
  await page.locator('[data-home-desk-mode="2d"]').click();
  await stabilizeVisuals(page);

  const cards = page.locator("[data-home-record-card]");

  await dropRecordCardsUntil(page, 1);
  await dropRecordCardsUntil(page, 2);
  await page.waitForTimeout(240);

  const firstCard = cards.nth(0);
  const openedIndex = await firstCard.getAttribute("data-record-index");
  await firstCard.focus();
  await page.keyboard.press("Enter");
  await expect(firstCard).toHaveAttribute("aria-expanded", "true");

  await page.keyboard.press("Escape");
  await expect(firstCard).toHaveAttribute("aria-expanded", "false");
  await page.waitForTimeout(680);

  const topIndex = await cards.evaluateAll((cardNodes) => {
    const sorted = cardNodes
      .map((card) => ({
        index: card.getAttribute("data-record-index"),
        zIndex: Number.parseInt(window.getComputedStyle(card).zIndex, 10) || 0,
        dropSequence: Number(card.getAttribute("data-drop-sequence") || card.dataset.dropSequence || 0),
      }))
      .sort((first, second) => second.zIndex - first.zIndex || second.dropSequence - first.dropSequence);

    return sorted[0]?.index || "";
  });

  expect(topIndex).toBe(openedIndex);
});

async function clickCoastalObject(page, scene, type, index) {
  const canvas = scene.locator(SCENE_CANVAS);
  await canvas.scrollIntoViewIfNeeded();
  const target = await scene.evaluate(
    (element, query) =>
      element.getSceneEvidence().targets.find((item) => item.type === query.type && (query.index == null || item.index === query.index)),
    { type, index }
  );
  expect(target, `projected ${type} ${index ?? ""}`).toBeTruthy();
  expect(target.x).toBeGreaterThan(0);
  expect(target.x).toBeLessThan(1);
  expect(target.y).toBeGreaterThan(0);
  expect(target.y).toBeLessThan(1);
  const box = await canvas.boundingBox();
  const x = box.x + box.width * target.x,
    y = box.y + box.height * target.y;
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function coastalHome(page, { openLab = true, controlledFrames = false } = {}) {
  // Under CI's software WebGL each 3D round trip takes 5 to 10 seconds, so these cases get the
  // longer budget the desk-scene suite gives Linux; hardware runs keep the strict default.
  const software = process.platform === "linux" || process.env.VISUAL_TRANSPORT_SOFTWARE === "1";
  if (software) test.setTimeout(300000);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(visualRoute("") + "?scene-lab=1", { waitUntil: "networkidle" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  // Readiness includes a visible first draw. A phone's scene can begin below
  // the fold; show it before waiting instead of expecting offscreen rendering.
  await scene.scrollIntoViewIfNeeded();
  // The first draw compiles every first-view program, which takes longer on software WebGL.
  await expect(scene).toHaveAttribute("data-scene-state", "ready", { timeout: software ? 120000 : 30000 });
  if (controlledFrames) {
    await pauseSceneClock(page);
    await useSoftwareSceneCadence(page);
  }
  if (openLab) {
    await page.locator("[data-world-lab] > summary").click();
    await page.locator('[data-world-room="study"]').first().click();
    await expect(scene).toHaveAttribute("data-room", "study");
  }
  // The camera updates on the next render even when reduced motion snaps it.
  if (controlledFrames) await page.clock.runFor(32);
  else await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return scene;
}

test("home 3D outside visit survives zoom and scrolling until an explicit return", async ({ page }) => {
  // Keep the occupied room stable while exercising the public return action.
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  const scene = await coastalHome(page, { openLab: false, controlledFrames: true });
  const canvas = scene.locator(SCENE_CANVAS);
  // Observe each actual input draw before advancing again. A coarse clock pump
  // can queue several costly software paints before the assertion gets to run.
  const inputFrame = async (input) => {
    const before = await scene.evaluate((element) => element.getSceneEvidence().frames);
    await input();
    await expect
      .poll(
        async () => {
          await page.clock.runFor(32);
          return scene.evaluate((element) => element.getSceneEvidence().frames);
        },
        { timeout: test.info().timeout }
      )
      .toBeGreaterThan(before);
  };
  await canvas.focus();
  await inputFrame(() => canvas.press("+"));
  await expect(scene).toHaveAttribute("data-room", "study");
  await inputFrame(() => page.locator("[data-world-view]").click());
  await expect(scene).toHaveAttribute("data-room", "outside");
  await canvas.focus();
  await inputFrame(async () => {
    await canvas.press("+");
    await canvas.press("-");
  });
  await expect(scene).toHaveAttribute("data-room", "outside");
  await page.locator("#connect").scrollIntoViewIfNeeded();
  await expect(scene).toHaveAttribute("data-room", "outside");
  expect(await scene.evaluate((e) => e.getSceneEvidence().following)).toBe(false);
  await page.locator("[data-world-view]").focus();
  await inputFrame(() => page.locator("[data-world-view]").press("Enter"));
  await expect(scene).toHaveAttribute("data-room", "study");
  expect(await scene.evaluate((e) => e.getSceneEvidence().following)).toBe(true);
  await page.locator("[data-world-lab] > summary").click();
  await inputFrame(() => page.locator("[data-world-now]").click());
  expect(await scene.evaluate((e) => e.getSceneEvidence().following)).toBe(true);
});

test("home 3D album rack ignores dropped sleeves and replaces focused albums", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-02T13:20:00-07:00"));
  // Advance composed 3D frames explicitly; software WebGL otherwise repaints
  // between every protocol read and can exhaust the budget before the final click.
  const scene = await coastalHome(page, { controlledFrames: true });
  const stage = page.locator("[data-home-artifact-stage]");
  await page.locator('[data-home-desk-mode="2d"]').click();
  // Card discovery uses its normal timers while the expensive world is hidden.
  await page.clock.resume();
  await dropRecordCardsUntil(page, 2);
  await pauseSceneClock(page);
  await page.locator('[data-home-desk-mode="3d"]').click();
  await page.clock.runFor(32);
  const rack = await scene.evaluate((e) =>
    e
      .getSceneEvidence()
      .targets.filter((t) => t.type === "record")
      .map((t) => t.index)
  );
  expect(rack).toEqual([2, 3]);
  await page.locator('[data-home-desk-mode="2d"]').click();
  // Since the hero flow (December 7) a press on the record plays it and opens the desk with its
  // transport, and on a touch screen the first press only shows the record. Step back one record
  // there, then pause, so the 3D rack below still has to start the music itself.
  await pressRecord(page);
  const play = page.locator("[data-home-record-play]");
  await page.locator("[data-home-record-prev]").click();
  await expect(stage).toHaveAttribute("data-record-tone", "jude");
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await page.locator('[data-home-desk-mode="3d"]').click();
  await expect(page.locator('[data-home-desk-control="spin"]')).toHaveAttribute("aria-pressed", "false");
  await page.locator('[data-world-room="study"]').first().click();
  await page.clock.runFor(32);
  await clickCoastalObject(page, scene, "record", 2);
  await page.clock.runFor(32);
  await expect(scene).toHaveAttribute("data-focused-desk-object", "record-2");
  await expect(stage).toHaveAttribute("data-record-tone", "jude");
  await clickCoastalObject(page, scene, "record", 3);
  await page.clock.runFor(32);
  await expect(scene).toHaveAttribute("data-focused-desk-object", "record-3");
  await clickCoastalObject(page, scene, "record", 3);
  await page.clock.runFor(32);
  await expect(stage).toHaveAttribute("data-record-tone", "sunday");
  await expect(page.locator('[data-home-desk-control="spin"]')).toHaveAttribute("aria-pressed", "true");
  await expect(scene).not.toHaveAttribute("data-focused-desk-object", /record-/);
  const canvas = scene.locator(SCENE_CANVAS);
  await canvas.focus();
  await canvas.press("d");
  await page.clock.runFor(32);
  await expect(stage).toHaveAttribute("data-dropped-records", "0,1,2");
});

test("home 3D artifacts focus before opening their project route", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  const scene = await coastalHome(page);
  const expectedPath = await page
    .locator("[data-home-desk-artifact-link]")
    .first()
    .evaluate((link) => new URL(link.href).pathname);
  const initialPath = new URL(page.url()).pathname;
  await clickCoastalObject(page, scene, "artifact", 0);
  await expect(scene).toHaveAttribute("data-focused-desk-object", "artifact-0");
  expect(new URL(page.url()).pathname).toBe(initialPath);
  // URL routing is established at commit. Waiting for load inside toHaveURL also waits for every
  // destination image after software WebGL has saturated the runner, obscuring a correct URL.
  const destination = page.waitForURL((url) => url.pathname === expectedPath, { waitUntil: "commit", timeout: 60000 });
  await clickCoastalObject(page, scene, "artifact", 0);
  await destination;
  await page.waitForLoadState("domcontentloaded", { timeout: 60000 });
  await expect(page.locator("main h1, #main h1").first()).toBeVisible({ timeout: 60000 });
  expect(errors).toEqual([]);
});

test("navbar search button opens modal and toggle buttons use pointer cursor", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  await page.waitForFunction(() => typeof document.querySelector("ninja-keys")?.open === "function");
  await expect.poll(() => page.evaluate(() => document.querySelector("ninja-keys")?.visible)).toBe(false);

  await page.click("#search-toggle");
  await expect.poll(() => page.evaluate(() => document.querySelector("ninja-keys")?.visible)).toBe(true);

  const searchCursor = await page.locator("#search-toggle").evaluate((el) => window.getComputedStyle(el).cursor);
  const themeCursor = await page.locator("#theme-toggle").evaluate((el) => window.getComputedStyle(el).cursor);
  expect(searchCursor).toBe("pointer");
  expect(themeCursor).toBe("pointer");

  const navExpanded = await page.locator("#navbarNav").evaluate((el) => el.classList.contains("show"));
  expect(navExpanded).toBeFalsy();
});

test("related posts are wrapped in a valid list", async ({ page }) => {
  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/blog/2023/tables/");

  const heading = page.getByRole("heading", { name: "Enjoy Reading This Article?" });
  await expect(heading).toBeVisible();

  const relatedList = heading.locator("xpath=following::ul[1]");
  await expect(relatedList).toBeVisible();
  await expect(relatedList.locator("li").first()).toBeVisible();

  const relatedLinkWeight = await relatedList
    .locator("a")
    .first()
    .evaluate((el) => Number.parseInt(window.getComputedStyle(el).fontWeight, 10) || 400);
  expect(relatedLinkWeight).toBeLessThanOrEqual(400);
});

test("inline code uses compact normal-weight typography", async ({ page }) => {
  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/blog/2023/sidebar-table-of-contents/");

  const inlineCodeStyle = await page.evaluate(() => {
    const candidate = Array.from(document.querySelectorAll("main code, [role='main'] code")).find((el) => !el.closest("pre"));
    if (!candidate) {
      return null;
    }
    const computed = window.getComputedStyle(candidate);
    const numericWeight = Number.parseInt(computed.fontWeight, 10);
    return {
      fontSize: Number.parseFloat(computed.fontSize),
      fontWeight: Number.isNaN(numericWeight) ? (computed.fontWeight === "bold" ? 700 : 400) : numericWeight,
    };
  });

  expect(inlineCodeStyle).not.toBeNull();
  expect(inlineCodeStyle.fontSize).toBeLessThan(16);
  expect(inlineCodeStyle.fontWeight).toBeLessThanOrEqual(400);
});

test("Crafts keeps a nested project in view on Back", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/projects/"), { waitUntil: "domcontentloaded" });
  await page.locator(".craft-skip").click();
  const shelves = page.getByRole("navigation", { name: "Browse fun projects" });
  const summary = shelves.locator("summary").filter({ hasText: "Interfaces" });
  // Wait for the trip down the page before tapping. WebKit cancels a tap during a swipe.
  await expect(summary).toBeInViewport({ ratio: 1 });
  await summary.click();
  const link = shelves.locator('a[href$="/projects/p/"]');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(publicRouteUrl("/projects/p/"));
  await page.goBack({ waitUntil: "commit" });
  await expect(page).toHaveURL(publicRouteUrl("/projects/#fun"));
  await expect(shelves.locator("details[open]")).toHaveCount(1);
  await expect(link).toBeInViewport({ ratio: 0.8 });
  expect(errors).toEqual([]);
});

test("project cards hover with upward lift animation", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "hover-specific assertion is desktop-only");

  await preparePage(page, "light");
  await page.goto("/al-folio/projects/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const card = page.locator(".projects .hoverable").first();
  await expect(card).toBeVisible();

  const before = await card.boundingBox();
  await card.hover();
  await page.waitForTimeout(150);
  const after = await card.boundingBox();

  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(after.y).toBeLessThan(before.y);
});

test("project previews announce state and recover focus before hiding controls", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/projects/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const card = page.locator("[data-project-card]").first();
  const trigger = card.locator("[data-project-card-trigger]");
  const panel = card.locator("[data-project-card-panel]");
  const primaryAction = card.locator("[data-project-card-primary-action]");
  const status = page.locator("[data-project-card-status]");

  await expect(trigger).toHaveAttribute("aria-controls", await panel.getAttribute("id"));
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await expect(status).toHaveAttribute("aria-atomic", "true");

  await trigger.focus();
  await trigger.press("Enter");
  await expect(card).toHaveAttribute("data-project-card-state", "expanded");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await expect(primaryAction).toBeFocused();
  await expect(status).toContainText(/preview opened\.$/);

  await page.evaluate(() => {
    const observedPanel = document.querySelector("[data-project-card-panel]");
    const observedTrigger = document.querySelector("[data-project-card-trigger]");
    window.__projectCardFocusReturnedBeforeHide = null;
    new MutationObserver(() => {
      if (observedPanel?.hidden) {
        window.__projectCardFocusReturnedBeforeHide = document.activeElement === observedTrigger;
      }
    }).observe(observedPanel, { attributeFilter: ["hidden"], attributes: true });
  });

  await page.keyboard.press("Escape");
  await expect(card).toHaveAttribute("data-project-card-state", "collapsed");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(status).toContainText(/preview closed\.$/);
  await expect.poll(() => page.evaluate(() => window.__projectCardFocusReturnedBeforeHide)).toBe(true);

  await trigger.click();
  await primaryAction.focus();
  await page
    .locator("h1")
    .first()
    .click({ position: { x: 4, y: 4 } });
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("project preview FLIP cancels stale runs and only translates cards", async ({ page }) => {
  await page.addInitScript(() => {
    const originalAnimate = Element.prototype.animate;
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    window.__projectCardMotionAudit = { animations: [], clocks: [], cancellations: [], scrollCorrections: [] };

    Element.prototype.animate = function (keyframes, options) {
      const animation = originalAnimate.call(this, keyframes, options);
      const frames = Array.from(keyframes || []);
      // A card's run may also time the page's follow scroll with an empty animation on the card
      // (site-motion.mjs scrollFollow): a clock that moves nothing, kept apart from the moves.
      const timingOnly = keyframes == null || (Array.isArray(keyframes) && keyframes.length === 0);
      const kind = this.matches?.("[data-project-card]")
        ? timingOnly
          ? "clock"
          : "layout"
        : this.matches?.(".project-card > .card")
          ? "reveal"
          : null;
      if (kind === "clock") {
        window.__projectCardMotionAudit.clocks.push({
          duration: typeof options === "number" ? options : options?.duration,
          easing: typeof options === "object" ? options?.easing : undefined,
        });
      } else if (kind) {
        window.__projectCardMotionAudit.animations.push({
          kind,
          duration: typeof options === "number" ? options : options?.duration,
          easing: typeof options === "object" ? options?.easing : undefined,
          transforms: frames.map((frame) => frame.transform || ""),
          clipPaths: frames.map((frame) => frame.clipPath || ""),
        });
        const originalCancel = animation.cancel.bind(animation);
        animation.cancel = (...args) => {
          window.__projectCardMotionAudit.cancellations.push(kind);
          return originalCancel(...args);
        };
      }
      return animation;
    };

    Element.prototype.scrollIntoView = function (...args) {
      if (this.closest?.("[data-project-card]")) {
        window.__projectCardMotionAudit.scrollCorrections.push({
          options: args[0],
          stack: new Error().stack,
          target: this.className,
        });
      }
      return originalScrollIntoView.apply(this, args);
    };
  });

  await preparePage(page, "light");
  await page.goto("/al-folio/projects/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const cards = page.locator("[data-project-card]");
  const firstCard = cards.nth(0);
  const secondCard = cards.nth(1);

  await page.evaluate(() => {
    window.__projectCardMotionAudit.scrollCorrections = [];
  });
  await page.evaluate(async () => {
    const triggers = Array.from(document.querySelectorAll("[data-project-card-trigger]"));
    const delay = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));
    triggers[0]?.click();
    await delay(60);
    triggers[0]?.click();
    await delay(60);
    triggers[1]?.click();
  });
  await expect.poll(() => page.evaluate(() => window.__projectCardMotionAudit.cancellations)).toEqual(expect.arrayContaining(["layout", "reveal"]));
  await expect(firstCard).toHaveAttribute("data-project-card-state", "collapsed");
  await expect(secondCard).toHaveAttribute("data-project-card-state", "expanded");
  await expect
    .poll(() => cards.evaluateAll((items) => items.reduce((count, item) => count + item.getAnimations({ subtree: true }).length, 0)), {
      message: "project card animations should settle before computed-style checks",
    })
    .toBe(0);

  const audit = await page.evaluate(() => window.__projectCardMotionAudit);
  const layoutAnimations = audit.animations.filter((entry) => entry.kind === "layout");
  const revealAnimations = audit.animations.filter((entry) => entry.kind === "reveal");
  expect(layoutAnimations.length).toBeGreaterThan(0);
  expect(revealAnimations.length).toBeGreaterThan(0);
  expect(audit.cancellations).toEqual(expect.arrayContaining(["layout", "reveal"]));
  // One clock: every move and reveal lasts the shared layout spring's settle time, with the spring
  // sampled into its keyframes (assets/js/site-motion.mjs) rather than a fixed ease.
  const springDuration = await page.evaluate(() => window.SiteMotion.spring("layout").duration);
  expect(audit.animations.every((entry) => Math.abs(entry.duration - springDuration) < 0.5)).toBe(true);
  expect(audit.animations.every((entry) => entry.easing === "linear")).toBe(true);
  expect(audit.animations.every((entry) => entry.transforms.length > 10)).toBe(true);
  expect(audit.clocks.every((entry) => Math.abs(entry.duration - springDuration) < 0.5 && entry.easing === "linear")).toBe(true);
  // Cards only travel; the one deformation allowed is the landing squash (site-motion.mjs flightFrames,
  // 2026-10-18): a non-uniform scale along the path that keeps the card's area and stays within 3%.
  const layoutScales = layoutAnimations
    .flatMap((entry) => entry.transforms)
    .filter((transform) => transform.includes("scale"))
    .map((transform) => transform.match(/scale\(([\d.]+), ([\d.]+)\)/));
  expect(
    layoutScales.every((match) => match && Math.abs(Number(match[1]) * Number(match[2]) - 1) < 0.002 && Math.abs(Number(match[1]) - 1) <= 0.031)
  ).toBe(true);
  expect(revealAnimations.flatMap((entry) => entry.transforms).every((transform) => transform === "")).toBe(true);
  expect(revealAnimations.every((entry) => entry.clipPaths.at(-1) === "inset(0)")).toBe(true);
  expect(revealAnimations.some((entry) => entry.clipPaths[0] !== "inset(0)" && entry.clipPaths[0].includes("px"))).toBe(true);
  expect(audit.scrollCorrections.length, JSON.stringify(audit.scrollCorrections, null, 2)).toBeLessThanOrEqual(1);
  await expect(firstCard).toHaveAttribute("data-project-card-state", "collapsed");
  await expect(secondCard).toHaveAttribute("data-project-card-state", "expanded");

  const settledMotion = await page.evaluate(() => {
    const firstSurface = document.querySelector("[data-project-card] .card");
    const expandedSurface = document.querySelector("[data-project-card-state='expanded'] .card");
    const expandedImage = document.querySelector("[data-project-card-state='expanded'] .project-card-media img");
    const expandedPanel = document.querySelector("[data-project-card-state='expanded'] [data-project-card-panel]");
    const expandedTakeaways = document.querySelector("[data-project-card-state='expanded'] .project-card-takeaways");
    const transform = firstSurface ? getComputedStyle(firstSurface).transform : "none";
    const matrix = transform === "none" ? { a: 1, d: 1 } : new DOMMatrixReadOnly(transform);
    return {
      expandedImage: expandedImage ? getComputedStyle(expandedImage).transform : null,
      imageTransitionDuration: expandedImage ? getComputedStyle(expandedImage).transitionDuration : null,
      panelAnimationName: expandedPanel ? getComputedStyle(expandedPanel).animationName : null,
      surfaceClipPath: expandedSurface ? getComputedStyle(expandedSurface).clipPath : null,
      siblingScaleX: matrix.a,
      siblingScaleY: matrix.d,
      takeawayAnimationName: expandedTakeaways ? getComputedStyle(expandedTakeaways).animationName : null,
    };
  });
  expect(settledMotion.expandedImage).toBe("none");
  expect(settledMotion.imageTransitionDuration).toBe("0s");
  expect(settledMotion.panelAnimationName).toBe("none");
  expect(settledMotion.surfaceClipPath).toBe("none");
  expect(settledMotion.siblingScaleX).toBe(1);
  expect(settledMotion.siblingScaleY).toBe(1);
  expect(settledMotion.takeawayAnimationName).toBe("none");
  expect(await cards.evaluateAll((items) => items.reduce((count, item) => count + item.getAnimations({ subtree: true }).length, 0))).toBe(0);

  await secondCard.locator("[data-project-card-trigger]").click();
  await expect(secondCard).toHaveAttribute("data-project-card-state", "collapsed");
  await expect
    .poll(() => cards.evaluateAll((items) => items.reduce((count, item) => count + item.getAnimations({ subtree: true }).length, 0)))
    .toBe(0);

  const thirdCard = cards.nth(2);
  const thirdTrigger = thirdCard.locator("[data-project-card-trigger]");
  const thirdPrimaryAction = thirdCard.locator("[data-project-card-primary-action]");
  const navigationLink = page.locator("#theme-toggle");
  await thirdTrigger.focus();
  await thirdTrigger.press("Enter");
  await navigationLink.focus();
  await expect
    .poll(() => cards.evaluateAll((items) => items.reduce((count, item) => count + item.getAnimations({ subtree: true }).length, 0)))
    .toBe(0);
  await expect(navigationLink).toBeFocused();
  await expect(thirdPrimaryAction).not.toBeFocused();
});

test("project previews preserve keyboard state with reduced motion", async ({ page }) => {
  await page.addInitScript(() => {
    const originalAnimate = Element.prototype.animate;
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    window.__projectCardReducedMotionAudit = { animations: 0, scrollCorrections: 0 };

    Element.prototype.animate = function (...args) {
      if (this.matches?.("[data-project-card], .project-card > .card")) {
        window.__projectCardReducedMotionAudit.animations += 1;
      }
      return originalAnimate.apply(this, args);
    };

    Element.prototype.scrollIntoView = function (...args) {
      if (this.closest?.("[data-project-card]")) {
        window.__projectCardReducedMotionAudit.scrollCorrections += 1;
      }
      return originalScrollIntoView.apply(this, args);
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparePage(page, "light");
  await page.goto("/al-folio/projects/", { waitUntil: "networkidle" });
  await stabilizeVisuals(page);

  const cards = page.locator("[data-project-card]");
  const card = cards.first();
  const trigger = card.locator("[data-project-card-trigger]");
  const panel = card.locator("[data-project-card-panel]");
  const primaryAction = card.locator("[data-project-card-primary-action]");
  const status = page.locator("[data-project-card-status]");

  await trigger.focus();
  await trigger.press("Enter");
  await expect(card).toHaveAttribute("data-project-card-state", "expanded");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toBeVisible();
  await expect(primaryAction).toBeFocused();
  await expect(status).toContainText(/preview opened\.$/);

  const reducedMotionState = await page.evaluate(() => {
    const projectCards = Array.from(document.querySelectorAll("[data-project-card]"));
    const expandedPanel = document.querySelector("[data-project-card-panel]");
    const siblingSurface = projectCards[1]?.querySelector(".card");
    const expandedSurface = projectCards[0]?.querySelector(".card");
    const expandedImage = projectCards[0]?.querySelector(".project-card-media img");
    const expandedTakeaways = projectCards[0]?.querySelector(".project-card-takeaways");
    return {
      audit: window.__projectCardReducedMotionAudit,
      cardAnimations: projectCards.reduce((count, item) => count + item.getAnimations().length, 0),
      imageTransitionDuration: expandedImage ? getComputedStyle(expandedImage).transitionDuration : null,
      panelAnimationName: expandedPanel ? getComputedStyle(expandedPanel).animationName : null,
      siblingTransform: siblingSurface ? getComputedStyle(siblingSurface).transform : null,
      surfaceClipPath: expandedSurface ? getComputedStyle(expandedSurface).clipPath : null,
      takeawayAnimationName: expandedTakeaways ? getComputedStyle(expandedTakeaways).animationName : null,
    };
  });

  expect(reducedMotionState.audit.animations).toBe(0);
  expect(reducedMotionState.audit.scrollCorrections).toBeLessThanOrEqual(1);
  expect(reducedMotionState.cardAnimations).toBe(0);
  expect(reducedMotionState.imageTransitionDuration).toBe("0s");
  expect(reducedMotionState.panelAnimationName).toBe("none");
  expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(reducedMotionState.siblingTransform);
  expect(reducedMotionState.surfaceClipPath).toBe("none");
  expect(reducedMotionState.takeawayAnimationName).toBe("none");

  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(status).toContainText(/preview closed\.$/);
});

test("404 recovery stays put and opts out of indexing", async ({ page }) => {
  await preparePage(page, "light");
  await page.goto("/al-folio/404.html", { waitUntil: "domcontentloaded" });

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page.getByRole("link", { name: "Return home" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Browse crafts" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Read research notes" })).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(page).toHaveURL(/\/al-folio\/404\.html$/);
});

test("teaching calendar toggle has pointer cursor and toggles calendar visibility", async ({ page }) => {
  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/teaching/");

  const button = page.locator("#calendar-toggle-btn");
  await expect(button).toBeVisible();

  const buttonStyles = await button.evaluate((el) => {
    const computed = window.getComputedStyle(el);
    return { cursor: computed.cursor, fontSize: computed.fontSize };
  });
  expect(buttonStyles.cursor).toBe("pointer");
  expect(Number.parseFloat(buttonStyles.fontSize)).toBeGreaterThan(12);

  await button.click();
  await expect(page.locator("#calendar-container")).toBeVisible();
  await expect(button).toContainText("Hide Calendar");
});

test("toc sidebar renders with tocbot styling and data-toc-text label", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "TOC sidebar is hidden on mobile viewport");

  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/blog/2023/sidebar-table-of-contents/");

  const tocSidebar = page.locator("#toc-sidebar");
  const tocLinks = tocSidebar.locator(".toc-link");
  await expect.poll(async () => tocLinks.count()).toBeGreaterThan(0);
  await expect(tocSidebar.getByText("Customizing")).toHaveCount(1);

  const firstLink = tocLinks.first();
  await firstLink.hover();
  const tocDecor = await firstLink.evaluate((el) => {
    const linkStyle = window.getComputedStyle(el);
    const listBorders = Array.from(document.querySelectorAll("#toc-sidebar .toc-list")).map((list) => window.getComputedStyle(list).borderLeftWidth);
    return {
      linkBorderLeftWidth: linkStyle.borderLeftWidth,
      listBorders,
    };
  });
  expect(tocDecor.linkBorderLeftWidth).toBe("0px");
  expect(tocDecor.listBorders.every((value) => value === "0px")).toBeTruthy();

  await page.getByRole("heading", { name: "Customizing Your Table of Contents" }).scrollIntoViewIfNeeded();
  await expect.poll(async () => tocSidebar.locator(".toc-link.is-active-link").count()).toBeGreaterThan(0);

  const activeDecor = await tocSidebar
    .locator(".toc-link.is-active-link")
    .first()
    .evaluate((el) => {
      const activeStyle = window.getComputedStyle(el);
      const activeMarkerStyle = window.getComputedStyle(el, "::before");
      return {
        activeColor: activeStyle.color,
        markerColor: activeMarkerStyle.backgroundColor,
      };
    });
  expect(activeDecor.markerColor).toBe(activeDecor.activeColor);
});

test("tailwind table engine provides search, pagination, and sorting in pretty tables", async ({ page }) => {
  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/blog/2023/tables/");

  const interactiveTable = page.locator('table[data-search="true"]');
  await expect(interactiveTable).toBeVisible();
  await expect(interactiveTable).toHaveClass(/af-table-enhanced/);

  const searchInput = page.locator(".af-table-search").first();
  await expect(searchInput).toBeVisible();
  await searchInput.fill("Item 19");
  await expect(interactiveTable.locator("tbody tr")).toHaveCount(1);

  await searchInput.fill("");
  const sortableHeader = interactiveTable.locator('thead th[data-field="id"]');
  await sortableHeader.click();
  await sortableHeader.click();
  await expect(interactiveTable.locator("tbody tr").first().locator("td").nth(1)).toHaveText("20");
});

test("lightbox galleries open in-page modal instead of navigating away", async ({ page }) => {
  await preparePage(page, "light");
  await openOptionalStarterRoute(page, "/al-folio/blog/2024/photo-gallery/");

  const firstLightboxLink = page.locator("a[data-lightbox]").first();
  const firstHref = await firstLightboxLink.getAttribute("href");
  await firstLightboxLink.click();

  const overlay = page.locator(".al-lightbox-overlay");
  await expect(overlay).toHaveClass(/is-open/);
  await expect(page.locator(".al-lightbox-image")).toHaveAttribute("src", firstHref);

  const firstImageSrc = await page.locator(".al-lightbox-image").getAttribute("src");
  await page.locator(".al-lightbox-next").click();
  await expect(page.locator(".al-lightbox-image")).not.toHaveAttribute("src", firstImageSrc);

  await page.keyboard.press("Escape");
  await expect(overlay).not.toHaveClass(/is-open/);
});

test("core pages no longer emit jQuery-style runtime errors", async ({ page }) => {
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      failures.push(message.text());
    }
  });

  await preparePage(page, "light");
  const pages = ["/al-folio/", "/al-folio/projects/", "/al-folio/blog/2024/photo-gallery/", "/al-folio/blog/2023/tables/"];

  for (const target of pages) {
    await page.goto(target, { waitUntil: "networkidle" });
    await stabilizeVisuals(page);
  }

  const jqueryFailures = failures.filter((message) => /\$\s*is not defined|lightbox/i.test(message));
  expect(jqueryFailures).toEqual([]);
});

test("coastal reduced-motion first frame stays painted before any interaction", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparePage(page, "afternoon");
  await page.goto(publicRouteUrl("/projects/la-jolla/"), { waitUntil: "domcontentloaded" });
  const viewer = page.locator("[data-miniature]").first();
  await viewer.scrollIntoViewIfNeeded();
  await expect(viewer).toHaveAttribute("data-state", "ready", { timeout: 60000 });
  await expect(viewer.locator(".footer-coast__poster")).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const surface = viewer.locator(".footer-coast__scene");
  const first = await surface.screenshot({ path: testInfo.outputPath("coastal-static-first.png") });
  const metrics = screenshotMetrics(first);
  expect(metrics.uniqueColors).toBeGreaterThan(300);
  expect(metrics.luminanceVariance, "ready must show the model before a pointer or theme redraw").toBeGreaterThan(100);
  expect(await viewer.evaluate((element) => element.getCoastEvidence().running)).toBe(false);
  await viewer.evaluate((element) => element.dispatchEvent(new Event("coast:place")));
  const redrawn = await surface.screenshot({ path: testInfo.outputPath("coastal-static-redrawn.png") });
  expect(screenshotDiffRatio(first, redrawn), "a deliberate redraw must preserve the same composed still").toBeLessThan(0.02);
  expect(errors).toEqual([]);
});
