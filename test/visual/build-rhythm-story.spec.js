const { test, expect } = require("@playwright/test");
const { collectRuntimeErrors, preparePage, screenshotDiffRatio } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");
const github = require("../../_data/github_contributions.json");
const sum = (points) => points.reduce((n, day) => n + day.count, 0);
const points = github.daily.map((count, i) => ({ count, date: new Date(Date.parse(github.starts_on) + i * 86400000).toISOString().slice(0, 10) }));
const display = (n) => `${n.toLocaleString("en-US")} ${n === 1 ? "contribution" : "contributions"}`;
const cutoff = points.at(-1).date;
const endYear = Number(cutoff.slice(0, 4));
const yearDays = (Date.UTC(endYear + 1, 0, 1) - Date.UTC(endYear, 0, 1)) / 86400000;
const cutoffCount = points.at(-1).count;
const rangeTotal = (start, end) =>
  sum(
    points.filter((point) => {
      const year = Number(point.date.slice(0, 4));
      return year >= start && year <= end;
    })
  );
const dateLabel = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const sunday = (date) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - day.getUTCDay());
  return day.toISOString().slice(0, 10);
};
const latestWeekPoints = points.filter((point) => point.date.startsWith(String(endYear)) && point.date >= sunday(cutoff));
const nextDate = new Date(Date.parse(cutoff) + 86_400_000).toISOString().slice(0, 10);
const evidence = (page) => page.evaluate(() => window.getCommitOverviewEvidence());

async function settled(page) {
  for (const selector of ["[data-rhythm-chart]", "[data-rhythm-detail-chart]"])
    await expect(page.locator(selector)).toHaveAttribute("data-transitioning", "false");
}
async function open(page, { calendar = github, theme = "light", reduced = false } = {}) {
  await preparePage(page, theme);
  if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
  const url = publicRouteUrl("/github-activity/");
  const response = await page.request.get(url);
  expect(response.ok()).toBe(true);
  const original = await response.text();
  const pattern = /<script id="github-calendar-data" type="application\/json">[\s\S]*?<\/script>/;
  expect(original).toMatch(pattern);
  // The footer's drawn coast has its own tests. On a tablet it is in view beside the chart, and a machine
  // without a graphics card spends a second or two on each of its frames, so every press here had to queue.
  const html = original
    .replace(pattern, `<script id="github-calendar-data" type="application/json">${JSON.stringify(calendar)}</script>`)
    .replace("</head>", "<style>[data-footer-coast]{display:none}</style></head>");
  expect(html).toContain("<style>[data-footer-coast]");
  await page.route(url, (route) => route.fulfill({ status: 200, contentType: "text/html", body: html }));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-github-activity]")).toHaveAttribute("data-state", /^(ready|unavailable)$/);
  if ((await page.locator("[data-github-activity]").getAttribute("data-state")) === "ready") {
    await settled(page);
    await page.evaluate(() => document.fonts?.ready);
  }
}
async function view(page, mode) {
  await page.locator(`[data-rhythm-view="${mode}"]`).click();
  await expect(page.locator(mode === "cumulative" ? "[data-rhythm-chart]" : "[data-rhythm-detail-chart]")).toHaveAttribute("data-view", mode);
  await expect(page.locator(".build-rhythm-chart:visible")).toHaveCount(1);
  await settled(page);
}
async function choose(page, year) {
  await page.locator("[data-rhythm-year]").click();
  await page.locator(`#rhythm-years button[value="${String(year)}"]`).click();
  await settled(page);
}
const documentBox = (locator) =>
  locator.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.x + scrollX, y: box.y + scrollY, width: box.width, height: box.height };
  });

async function panelPalette(page) {
  return page.locator("[data-build-rhythm-overview]").evaluate((panel) => {
    const context = document.createElement("canvas").getContext("2d");
    // Computed color-mix values may use color(srgb ...), rather than rgb(...).
    // Let the browser resolve colors and composite transparent control fills.
    const rgb = (color, background = "#fff") => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = background;
      context.fillRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (channels) =>
      channels
        .map((value) => value / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
        .reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
    const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
    const panelStyle = getComputedStyle(panel),
      surface = panelStyle.backgroundColor,
      background = rgb(surface),
      root = getComputedStyle(document.documentElement);
    const selectors = [
      "[data-rhythm-total]",
      "[data-rhythm-total-label]",
      ".build-rhythm-legend",
      ".build-rhythm-coverage",
      ".build-rhythm-readout",

      ".build-rhythm-year-picker",
      "button",
      "select",
      "svg text",
    ];
    const text = [...panel.querySelectorAll(selectors.join(","))].map((node) => {
      const style = getComputedStyle(node),
        behind = rgb(style.backgroundColor, surface),
        foreground = rgb(node instanceof SVGElement ? style.fill : style.color, `rgb(${behind.join(" ")})`);
      return { text: node.textContent.trim(), contrast: contrast(foreground, behind) };
    });
    const controls = [...panel.querySelectorAll("button, select, [data-rhythm-inspector]")].map((node) => {
      const style = getComputedStyle(node),
        behind = rgb(style.backgroundColor, surface);
      return {
        control: node.getAttribute("data-rhythm-inspector") || node.getAttribute("aria-label") || node.textContent.trim(),
        background: behind,
        border: rgb(style.borderTopColor, surface),
        borderContrast: contrast(rgb(style.borderTopColor, surface), background),
        focusVisible: node.matches(":focus-visible"),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
        outlineContrast: contrast(rgb(style.outlineColor, surface), background),
      };
    });
    return {
      background,
      pageBackground: rgb(root.getPropertyValue("--global-bg-color")),
      primary: rgb(root.getPropertyValue("--global-primary-color")),
      ink: rgb(getComputedStyle(panel.querySelector("[data-rhythm-cumulative-line]")).stroke),
      inkContrast: contrast(rgb(getComputedStyle(panel.querySelector("[data-rhythm-cumulative-line]")).stroke), background),
      colorScheme: panelStyle.colorScheme,
      text,
      controls,
    };
  });
}

test("the only headline and chart follow the GitHub year, including zero and all years", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  // A returning reader can still have the original, commit-only calendar cached.
  const modules = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/build-rhythm-calendar.mjs")) modules.push(url.search);
  });
  await open(page);
  expect(modules).toHaveLength(1);
  expect(modules[0]).toMatch(/[?&]v=[^&]+/);
  await expect(page.locator("[data-rhythm-year]")).toHaveAttribute("value", String(endYear));
  await expect(page.locator("[data-rhythm-total]")).toHaveCount(1);
  await expect(page.locator("[data-rhythm-readout]")).toBeHidden();
  await expect(page.locator("[data-rhythm-coverage]")).toHaveText(`Updated ${dateLabel(cutoff)}`);
  await expect(
    page.locator("#code-activity-data, [data-rhythm-github-total], [data-rhythm-annual], [data-rhythm-range-start], [data-rhythm-range-end]")
  ).toHaveCount(0);
  await expect(page.locator("[data-build-rhythm-overview]")).not.toContainText(/commits/i);
  for (const { year, contributions } of github.yearly) {
    await choose(page, year);
    expect(contributions).toBe(rangeTotal(year, year));
    await expect(page.locator("[data-rhythm-total]")).toHaveText(contributions.toLocaleString("en-US"));
    await expect(page.locator("[data-rhythm-total-label]")).toHaveText(contributions === 1 ? "contribution" : "contributions");
    await expect(page.locator("[data-rhythm-profile]")).toHaveAttribute(
      "href",
      `https://github.com/DylanTao?tab=overview&from=${year}-01-01&to=${year === endYear ? cutoff : year + "-12-31"}`
    );
    expect(await evidence(page)).toMatchObject({
      rangeStart: year,
      rangeEnd: year,
      rangeTotal: contributions,
      yearTotal: contributions,
      view: "daily",
      sourceCalendar: "github_public_calendar_labels",
    });
  }
  await choose(page, "all");
  await expect(page.locator("[data-rhythm-total]")).toHaveText(sum(points).toLocaleString("en-US"));
  await expect(page.locator("[data-rhythm-profile]")).toHaveAttribute("href", "https://github.com/DylanTao");
  await expect(page.locator("[data-rhythm-chart]")).toBeVisible();
  await expect(page.locator("[data-rhythm-detail-chart]")).toBeHidden();
  expect(errors).toEqual([]);
});

test("the year grid supports a keyboard, dismissal and narrow screens", async ({ page }) => {
  await open(page, { theme: "evening" });
  const toggle = page.locator("[data-rhythm-year]");
  const grid = page.getByRole("group", { name: "Contribution year" });
  await toggle.press("ArrowDown");
  await expect(grid).toBeVisible();
  const active = grid.locator('[aria-pressed="true"]');
  await expect(active).toBeFocused();
  await expect(active).toHaveText(String(endYear));
  await page.keyboard.press("ArrowDown");
  await expect(grid.getByRole("button", { name: String(endYear - 3) })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(grid).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("value", String(endYear));
  await toggle.press("Enter");
  await page.keyboard.press("Tab");
  await expect(grid).toBeHidden();
  await expect(page.locator('[data-rhythm-inspector="detail"]')).toBeFocused();
  await toggle.press("Space");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAccessibleName("Contribution year, All years");
  await expect(toggle).toBeFocused();
  await expect(page.locator("[data-rhythm-total]")).toHaveText(sum(points).toLocaleString("en-US"));
  for (const width of [768, 641, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await toggle.click();
    await expect(active).toHaveText("All years");
    const bounds = await grid.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(await grid.locator("button").evaluateAll((nodes) => nodes.every((n) => n.clientHeight >= 44 && n.clientWidth >= 44))).toBe(true);
    await page.locator("#github-activity-title").click();
    await expect(grid).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  }
  await choose(page, endYear);
  for (const width of [320, 480, 481, 540, 640, 740, 741]) {
    await page.setViewportSize({ width, height: 900 });
    await toggle.click();
    const menuBox = await grid.boundingBox();
    const views = await page.locator(".github-activity-segments").boundingBox();
    if (width <= 740) expect(menuBox.y + menuBox.height).toBeLessThan(views.y);
    else expect(views.y + views.height).toBeLessThan(menuBox.y);
    const step = width > 480 && width <= 740 ? 4 : 3;
    await page.keyboard.press("ArrowDown");
    await expect(grid.getByRole("button", { name: String(endYear - step) })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(active).toBeFocused();
    const options = grid.getByRole("button");
    const last = (await options.count()) - 1;
    const bottom = last - (last % step);
    const topRight = options.nth(step - 1);
    await topRight.press("ArrowUp");
    await expect(topRight).toBeFocused();
    await options.nth(bottom).press("ArrowDown");
    await expect(options.nth(bottom)).toBeFocused();
    // All years fills the rest of the last row. Return to the year above
    // the column we came from, even if the button spans several columns.
    const above = options.nth(bottom - 1);
    await above.press("ArrowDown");
    await expect(options.last()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(options.last()).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(above).toBeFocused();
    await expect(active).toHaveText(String(endYear));
    await page.keyboard.press("Escape");
  }
  await page.setViewportSize({ width: 540, height: 900 });
  await toggle.click();
  await view(page, "weekly");
  await expect(grid).toBeHidden();
});

test("a press follows the outline of the year, the grid choices and chart switches", async ({ page }) => {
  await open(page, { theme: "evening", reduced: true });
  async function press(button) {
    const box = await button.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    const pressed = await button.evaluate((node) => {
      const style = getComputedStyle(node);
      return { flash: style.webkitTapHighlightColor, stroke: style.boxShadow };
    });
    const during = await button.boundingBox();
    await page.mouse.up();
    if (pressed.flash) expect(pressed.flash).toBe("rgba(0, 0, 0, 0)");
    expect(pressed.stroke).toContain("inset");
    expect(pressed.stroke).toContain("2px");
    expect(during).toEqual(box);
  }
  await press(page.locator('[data-rhythm-view="weekly"]'));
  await press(page.locator("[data-rhythm-year]"));
  const first = page.locator("#rhythm-years button").first();
  await press(first);
  await expect(page.locator("#rhythm-years")).toBeHidden();
});

test("a short window keeps the year choices and the updated count below the fixed header", async ({ page }) => {
  await open(page, { theme: "evening", reduced: true });
  const toggle = page.locator("[data-rhythm-year]");
  const grid = page.locator("#rhythm-years");
  const count = page.locator("[data-rhythm-total]");
  for (const [width, height] of [
    [844, 390],
    [667, 375],
    [568, 320],
    [320, 520],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const header = await page.locator(".navbar").first().boundingBox();
    async function visibleBelowHeader(element) {
      const box = await element.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(header.y + header.height + 5);
      expect(box.y + box.height).toBeLessThanOrEqual(height - 5);
    }
    await toggle.click();
    await visibleBelowHeader(grid);
    await visibleBelowHeader(count);
    await expect(page.locator("#back-to-top")).toBeHidden();
    await page.keyboard.press("End");
    await expect(grid.getByRole("button", { name: "All years" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(count).toHaveText(sum(points).toLocaleString("en-US"));
    await expect(toggle).toBeFocused();
    await visibleBelowHeader(toggle);
    await visibleBelowHeader(count);
    await toggle.press("ArrowUp");
    await visibleBelowHeader(grid);
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await visibleBelowHeader(toggle);
    await choose(page, endYear);
  }
});

test("the selected year stays clear of the next keyboard target", async ({ page }) => {
  await preparePage(page);
  await page.setViewportSize({ width: 390, height: 940 });
  for (const look of ["realistic", "pencil", "silkscreen"]) {
    await page.goto(publicRouteUrl("/github-activity/") + "?look=" + look, { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-art-style", look);
    await expect(page.locator("[data-github-activity]")).toHaveAttribute("data-state", "ready");
    const picker = page.locator("[data-rhythm-year]");
    const grid = page.locator("#rhythm-years");
    await picker.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    const selected = grid.locator('[aria-pressed="true"]');
    const target = grid.locator("button:focus");
    await expect(selected).toHaveText(String(endYear));
    await expect(target).toHaveText(String(endYear - 1));
    const gap = await grid.evaluate((menu) => {
      const option = menu.querySelector(":focus");
      const focus = getComputedStyle(option);
      return (
        option.getBoundingClientRect().left -
        parseFloat(focus.outlineWidth) -
        parseFloat(focus.outlineOffset) -
        menu.querySelector('[aria-pressed="true"]').getBoundingClientRect().right
      );
    });
    expect(gap).toBeGreaterThanOrEqual(2);
    if (look === "pencil") await expect(selected).not.toHaveCSS("background-image", "none");
    else if (look === "silkscreen") {
      const paper = await grid.evaluate((menu) => getComputedStyle(menu).backgroundColor);
      await expect(selected).toHaveCSS("color", paper);
      await expect(selected).not.toHaveCSS("background-color", paper);
    }
    await page.keyboard.press("Enter");
    await expect(picker).toHaveAccessibleName("Contribution year, " + (endYear - 1));
  }
});

test("the last cumulative year has room beside its neighbour on narrow screens", async ({ page }) => {
  await open(page, { reduced: true });
  await choose(page, "all");
  for (const width of [320, 350, 390, 481, 540, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await settled(page);
    // The labels are redrawn a frame after the width changes, and one replaced while it is being measured
    // reads as zero. Wait for the chart drawn at this width, then read it in one step.
    const chart = page.locator("[data-rhythm-chart]");
    await expect.poll(() => chart.evaluate((svg) => Math.abs(svg.viewBox.baseVal.width - svg.getBoundingClientRect().width))).toBeLessThan(0.01);
    const labels = await chart.evaluate((svg) =>
      [...svg.querySelectorAll("text")]
        .filter((n) => /^\d{4}$/.test(n.textContent))
        .map((n) => {
          const { left, right } = n.getBoundingClientRect();
          return { year: Number(n.textContent), anchor: n.getAttribute("text-anchor"), left, right };
        })
    );
    expect(labels[0].year).toBe(Number(github.starts_on.slice(0, 4)));
    expect(labels.at(-1).year).toBe(endYear);
    expect(new Set(labels.map(({ anchor }) => anchor)).size).toBe(1);
    if (width === 320 && endYear - labels[0].year === 9)
      expect(labels.map(({ year }) => year)).toEqual([endYear - 9, endYear - 6, endYear - 3, endYear]);
    for (let i = 1; i < labels.length; i++) {
      expect(labels[i].left - labels[i - 1].right, width + " px, before " + labels[i].year).toBeGreaterThanOrEqual(8);
    }
  }
});

test("only deliberate inspections of active dates can play a reply", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.replies = [];
    document.addEventListener("rhythm:inspect", ({ detail }) => window.replies.push(detail.beats));
  });
  const inspector = page.locator('[data-rhythm-inspector="detail"]');
  const replies = () => page.evaluate(() => window.replies);
  const active = page.locator('[data-rhythm-slot][data-evidence="recorded"]').first();
  await inspector.scrollIntoViewIfNeeded();
  const box = await active.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await inspector.click({ position: { x: 2, y: 2 } });
  expect(await replies()).toEqual([]);
  await page.mouse.click(x, y);
  expect(await replies()).toEqual([
    await active.evaluate((mark) => {
      const slots = Array.from(mark.parentElement.children);
      return slots.slice(slots.indexOf(mark), slots.indexOf(mark) + 3).map((slot) => slot.dataset.evidence === "recorded");
    }),
  ]);
  await inspector.press("Home");
  const atStart = await replies();
  await inspector.press("Home");
  await inspector.press("ArrowUp");
  expect(await replies()).toEqual(atStart);
});

test("invalid or incomplete GitHub data never falls back to commits", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  for (const calendar of [
    { ...github, daily: github.daily.slice(1) },
    { ...github, yearly: github.yearly.slice(1) },
    { ...github, daily: [1 + github.daily[0], ...github.daily.slice(1)] },
  ]) {
    await open(page, { calendar });
    await expect(page.locator("[data-github-activity]")).toHaveAttribute("data-state", "unavailable");
    await expect(page.locator("[data-build-rhythm-overview]")).toBeHidden();
    await expect(page.locator("[data-personal-code-unavailable]")).toBeVisible();
    await page.unroute(publicRouteUrl("/github-activity/"));
  }
  expect(errors).toEqual([]);
});

test("all four themes keep readable chart states and preserve the selected history", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await open(page, { theme: "evening" });
  await choose(page, "2024");
  await view(page, "weekly");
  const inspector = page.locator('[data-rhythm-inspector="detail"]');
  await inspector.focus();
  await page.keyboard.press("End");
  const before = await evidence(page),
    history = await page.locator("[data-rhythm-cumulative-line]").getAttribute("d"),
    geometry = await page
      .locator("[data-rhythm-slot]")
      .evaluateAll((nodes) => nodes.map((node) => ["x", "y", "width", "height"].map((name) => node.getAttribute(name))));
  const palettes = [];
  for (const mode of ["morning", "noon", "afternoon", "evening"]) {
    await page.locator("#theme-toggle").click();
    await page.locator(`#theme-menu [data-theme-mode-option="${mode}"]`).click();
    await page.keyboard.press("Escape"); // The comparison menu stays open until explicitly dismissed.
    await expect(page.locator("html")).toHaveAttribute("data-theme-mode", mode);
    await expect(page.locator("html")).not.toHaveClass(/\btransition\b/);
    // The root's timeout can expire before a busy browser finishes the
    // controls' color transitions. Measure the settled rendered palette.
    await expect
      .poll(() =>
        page.locator("[data-build-rhythm-overview]").evaluate((panel) => {
          for (const node of panel.querySelectorAll("button, select")) getComputedStyle(node).color;
          return panel.getAnimations({ subtree: true }).filter((animation) => animation.playState === "running" || animation.pending).length;
        })
      )
      .toBe(0);
    const palette = await panelPalette(page);
    palettes.push(palette);
    expect(palette.colorScheme).toBe(mode === "evening" ? "dark" : "light");
    expect(Math.hypot(...palette.background.map((channel, index) => channel - palette.pageBackground[index]))).toBeLessThan(80);
    expect(palette.ink).toEqual(palette.primary);
    expect(palette.inkContrast).toBeGreaterThanOrEqual(3);
    for (const label of palette.text) expect(label.contrast, `${mode}: ${label.text}`).toBeGreaterThanOrEqual(4.5);
    for (const control of palette.controls.filter((node) => !["history", "detail"].includes(node.control))) {
      expect(control.borderContrast, `${mode}: ${control.control} boundary`).toBeGreaterThanOrEqual(3);
    }
    expect(await evidence(page)).toEqual(before);
    expect(await page.locator("[data-rhythm-cumulative-line]").getAttribute("d")).toBe(history);
    expect(
      await page
        .locator("[data-rhythm-slot]")
        .evaluateAll((nodes) => nodes.map((node) => ["x", "y", "width", "height"].map((name) => node.getAttribute(name))))
    ).toEqual(geometry);
    await page.locator("[data-rhythm-view=daily]").hover();
    await page.locator("[data-rhythm-view=daily]").evaluate(async (node) => {
      getComputedStyle(node).backgroundColor;
      // A hover animation replaced by a newer one (the glass press and hover motion) is cancelled,
      // which rejects its promise; the poll below checks the settled colours either way.
      await Promise.all(node.getAnimations().map((animation) => animation.finished.catch(() => {})));
    });
    await expect
      .poll(async () => {
        const hover = await panelPalette(page);
        return Math.min(...hover.text.map((node) => node.contrast));
      })
      .toBeGreaterThanOrEqual(4.5);
    await page.keyboard.press("Tab");
    for (const target of ["[data-rhythm-year]", "[data-rhythm-view='weekly']", "[data-rhythm-inspector='detail']"]) {
      await page.locator(target).focus();
      await expect(page.locator(target)).toBeFocused();
      const focus = (await panelPalette(page)).controls.find((node) => node.focusVisible);
      expect(focus, `${mode}: ${target} keyboard focus`).toBeTruthy();
      expect(focus.outlineStyle).toBe("solid");
      expect(focus.outlineWidth).toBeGreaterThanOrEqual(2);
      expect(focus.outlineContrast).toBeGreaterThanOrEqual(3);
    }
    await page.mouse.move(0, 0);
    await page.locator("[data-rhythm-inspector='detail']").evaluate((node) => node.blur());
    await testInfo.attach(`rhythm-${mode}-selected-weekly`, {
      body: await page.locator("[data-build-rhythm-overview]").screenshot(),
      contentType: "image/png",
    });
  }
  expect(new Set(palettes.map((palette) => palette.background.join(","))).size).toBe(4);
  expect(new Set(palettes.map((palette) => palette.ink.join(","))).size).toBe(4);
  await testInfo.attach("four-theme-contrast", { body: JSON.stringify(palettes, null, 2), contentType: "application/json" });
  expect(errors).toEqual([]);
});

test("a hidden activity plot resumes at its own size without invalid SVG cells", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const url = publicRouteUrl("/github-activity/");
  const response = await page.request.get(url);
  expect(response.ok()).toBe(true);
  const html = (await response.text()).replace(
    "</head>",
    '<style id="hold-plots">[data-rhythm-chart],[data-rhythm-detail-chart]{display:none!important}</style></head>'
  );
  await page.route(url, (r) => r.fulfill({ contentType: "text/html", body: html }));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-build-rhythm-overview]")).toHaveAttribute("data-state", "ready");
  const history = page.locator("[data-rhythm-chart]");
  const detail = page.locator("[data-rhythm-detail-chart]");
  await expect(detail.locator("[data-rhythm-slot]")).toHaveCount(0);
  await page.locator('[data-rhythm-view="cumulative"]').click();
  await expect(page.locator(".build-rhythm-chart:visible")).toHaveCount(0);
  await page.locator("#hold-plots").evaluate((css) => (css.textContent = "[data-rhythm-detail-chart]{display:none!important}"));
  await expect.poll(() => history.evaluate((el) => el.viewBox.baseVal.width)).toBeGreaterThan(50);
  await expect(detail.locator("[data-rhythm-slot]")).toHaveCount(0);
  await page.locator("#hold-plots").evaluate((css) => css.remove());
  await view(page, "daily");
  await expect.poll(() => detail.locator("[data-rhythm-slot]").count()).toBeGreaterThan(360);
  const height = await detail.evaluate((el) => {
    const next = Math.ceil(el.getBoundingClientRect().height) + 40;
    el.style.setProperty("height", next + "px", "important");
    return next;
  });
  await expect.poll(() => detail.evaluate((el) => el.viewBox.baseVal.height)).toBeCloseTo(height, 0);
  expect(
    await detail
      .locator("[data-rhythm-slot]")
      .evaluateAll((cells) => cells.every((cell) => Number(cell.getAttribute("width")) > 0 && Number(cell.getAttribute("height")) > 0))
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("wide calendars use the full detail width while keeping square dates and one fixed slot", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await page.setViewportSize({ width: 1920, height: 1000 });
  await open(page, { reduced: true });
  const stage = page.locator(".build-rhythm-plot-stage");
  const bounds = await documentBox(stage);
  const marks = await page.locator("[data-rhythm-detail-chart]").evaluate((svg) => {
    const cells = [...svg.querySelectorAll("[data-rhythm-slot]")];
    return {
      width: svg.viewBox.baseVal.width,
      rightmost: Math.max(...cells.map((node) => Number(node.getAttribute("x")) + Number(node.getAttribute("width")))),
      square: cells.every((node) => node.getAttribute("width") === node.getAttribute("height")),
    };
  });
  expect(marks.rightmost).toBeGreaterThanOrEqual(marks.width * 0.97);
  expect(marks.rightmost).toBeLessThanOrEqual(marks.width);
  expect(marks.square).toBe(true);
  expect(bounds.height).toBe(168);
  await view(page, "weekly");
  expect(await documentBox(stage)).toEqual(bounds);
  await view(page, "daily");
  expect(await documentBox(stage)).toEqual(bounds);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await testInfo.attach("wide-calendar-fit", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  expect(errors).toEqual([]);
});

test("a different year rebases the total and the cumulative chart together", async ({ page }) => {
  await open(page);
  await view(page, "cumulative");
  for (const year of [2019, 2020, 2024, endYear]) {
    await choose(page, year);
    const total = rangeTotal(year, year);
    await expect(page.locator("[data-rhythm-total]")).toHaveText(total.toLocaleString("en-US"));
    const line = page.locator("[data-rhythm-cumulative-line]");
    await expect(line).toHaveAttribute("data-first-date", year + "-01-01");
    await expect(line).toHaveAttribute("data-endpoint-value", String(total));
    await expect(line).toHaveAttribute("data-last-date", year === endYear ? cutoff : year + "-12-31");
  }
});

test("the cumulative path conserves exact dates and totals without annual resets or a forecast", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await open(page);
  await choose(page, "all");
  const line = page.locator("[data-rhythm-cumulative-line]");
  await expect(line).toHaveAttribute("data-first-date", "2017-01-01");
  await expect(line).toHaveAttribute("data-last-date", cutoff);
  await expect(line).toHaveAttribute("data-recorded-days", String(points.length));
  await expect(line).toHaveAttribute("data-basis", "selected-range-recorded");
  const path = await line.getAttribute("d");
  expect((path.match(/M/g) ?? []).length).toBe(1);
  const coordinates = [...path.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)].map((match) => ({ x: Number(match[1]), y: Number(match[2]) }));
  expect(coordinates).toHaveLength(points.length);
  const plot = await page.locator('[data-rhythm-inspector="history"]').evaluate((node) => ({
    left: Number(node.getAttribute("x")),
    top: Number(node.getAttribute("y")),
    width: Number(node.getAttribute("width")),
    height: Number(node.getAttribute("height")),
    maximum: Number(node.ownerSVGElement.dataset.yMaximum),
  }));
  let accumulated = 0;
  points.forEach((point, index) => {
    accumulated += point.count;
    const fraction = (Date.parse(point.date) - Date.parse("2017-01-01")) / (Date.UTC(endYear + 1, 0, 1) - Date.parse("2017-01-01"));
    expect(coordinates[index].x).toBeCloseTo(plot.left + fraction * plot.width, 2);
    expect(coordinates[index].y).toBeCloseTo(plot.top + plot.height - (accumulated / plot.maximum) * plot.height, 2);
  });
  expect(coordinates.at(-1).x).toBeLessThan(plot.left + plot.width);
  const inspector = page.locator('[data-rhythm-inspector="history"]');
  await inspector.focus();
  await page.keyboard.press("End");
  await expect(page.locator("[data-rhythm-history-readout]")).toContainText(dateLabel(cutoff));
  await expect(page.locator("[data-rhythm-history-readout]")).toContainText(`${sum(points).toLocaleString("en-US")} contributions so far`);
  await page.keyboard.press("ArrowRight");
  expect((await evidence(page)).historySelectedDate).toBe(cutoff);
  expect(errors).toEqual([]);
});

test("Daily, Weekly and Cumulative share a fixed plot", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await open(page);
  const stage = page.locator(".build-rhythm-plot-stage"),
    history = page.locator(".build-rhythm-toolbar");
  // Locator screenshots scroll. Compare document coordinates so scroll cannot
  // masquerade as a layout shift on the shorter laptop viewport.
  const before = await documentBox(stage),
    historyBefore = await documentBox(history);
  const daily = await stage.screenshot();
  await view(page, "weekly");
  const weekly = await stage.screenshot();
  expect(screenshotDiffRatio(daily, weekly)).toBeGreaterThan(0.025);
  expect(await documentBox(stage)).toEqual(before);
  expect(await documentBox(history)).toEqual(historyBefore);
  await expect(page.locator("[data-rhythm-slot]")).toHaveCount(Math.ceil((yearDays + new Date(Date.UTC(endYear, 0, 1)).getUTCDay()) / 7));
  const inspector = page.locator('[data-rhythm-inspector="detail"]');
  await inspector.focus();
  await page.keyboard.press("End");
  await expect(page.locator("[data-rhythm-readout]")).toContainText(display(sum(latestWeekPoints)));
  await expect(page.locator("[data-rhythm-readout]")).toContainText(dateLabel(cutoff));
  await view(page, "cumulative");
  expect(await documentBox(stage)).toEqual(before);
  await expect(page.locator("[data-rhythm-detail-chart]")).toBeHidden();
  await view(page, "daily");
  expect(await documentBox(stage)).toEqual(before);
  await expect(page.locator("[data-rhythm-slot]")).toHaveCount(yearDays);
  await testInfo.attach("concept-a-daily-detail", { body: daily, contentType: "image/png" });
  await testInfo.attach("concept-a-weekly-detail", { body: weekly, contentType: "image/png" });
  expect(errors).toEqual([]);
});

test("keyboard explorers distinguish verified zero, missing dates, leap day and the exact cutoff", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await open(page);
  await choose(page, "all");
  const historyInspector = page.locator('[data-rhythm-inspector="history"]');
  await historyInspector.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await settled(page);
  await expect(page.locator("[data-rhythm-year]")).toHaveAttribute("value", "2017");
  const inspector = page.locator('[data-rhythm-inspector="detail"]');
  await inspector.focus();
  await page.keyboard.press("Home");
  await expect(page.locator("[data-rhythm-readout]")).toContainText("Jan 1, 2017");
  await expect(page.locator("[data-rhythm-readout]")).toContainText("0 contributions");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("[data-rhythm-readout]")).toContainText("Jan 1, 2017");
  await choose(page, "2020");
  await expect(page.locator('[data-rhythm-slot][data-date="2020-02-29"]')).toHaveAttribute("data-evidence", "zero");
  await choose(page, endYear);
  await inspector.focus();
  await page.keyboard.press("End");
  await expect(page.locator("[data-rhythm-readout]")).toContainText(dateLabel(cutoff));
  await expect(page.locator("[data-rhythm-readout]")).toContainText(display(cutoffCount));
  if (nextDate.startsWith(String(endYear))) {
    await page.keyboard.press("ArrowDown");
    const future = nextDate > (await page.evaluate(() => new Date().toISOString().slice(0, 10)));
    await expect(page.locator("[data-rhythm-readout]")).toContainText(future ? "Future date" : "No data");
    await expect(page.locator(`[data-rhythm-slot][data-date="${nextDate}"]`)).toHaveAttribute("data-evidence", future ? "future" : "unverified");
  }
  // Exercise the future-day state even if the live snapshot reaches December 31.
  const yearEnd = `${endYear}-12-31`;
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
  );
  const expected = yearEnd <= cutoff ? (cutoffCount ? "recorded" : "zero") : yearEnd > today ? "future" : "unverified";
  await expect(page.locator(`[data-rhythm-slot][data-date="${yearEnd}"]`)).toHaveAttribute("data-evidence", expected);
  expect(errors).toEqual([]);
});

test("interrupted range changes retarget from the painted frame and update counts atomically", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  // Install before application timers exist, keeping real Date for snapshot admission.
  // After the page settles, freeze Date before pausing.
  // A fixed one-second pause target can be in the past after a busy CI round trip.
  const instant = new Date("2026-10-23T08:00:00Z");
  await page.clock.install();
  await open(page);
  await view(page, "cumulative");
  await page.locator("[data-rhythm-chart]").scrollIntoViewIfNeeded();
  // Control animation time: two real RAFs can exceed the whole 220 ms transition on a busy runner.
  await page.clock.setFixedTime(instant);
  await page.clock.pauseAt(instant);
  await page.clock.setSystemTime(instant);
  await page.locator('#rhythm-years [value="all"]').evaluate((option) => option.click());
  await page.clock.runFor(32);
  const result = await page.evaluate(() => {
    const change = (value) => document.querySelector(`#rhythm-years [value="${value}"]`).click();
    const painted = window.getCommitOverviewEvidence();
    change("2024");
    const retargeted = window.getCommitOverviewEvidence();
    change("2025");
    change("all");
    return { painted, retargeted, latest: window.getCommitOverviewEvidence() };
  });
  expect(result.painted.historyTransitioning).toBe(true);
  expect(result.retargeted.historyTransform).toEqual(result.painted.historyTransform);
  expect(result.retargeted.rangeTotal).toBe(rangeTotal(2024, 2024));
  expect(result.retargeted.summary).toContain(rangeTotal(2024, 2024).toLocaleString("en-US"));
  expect(result.latest.rangeTotal).toBe(sum(points));
  expect(result.latest.summary).toContain(sum(points).toLocaleString("en-US"));
  await page.clock.runFor(300);
  await settled(page);
  expect(await evidence(page)).toMatchObject({ rangeStart: 2017, rangeEnd: endYear, view: "cumulative", transitioning: false });
  expect((await evidence(page)).retargets).toBeGreaterThanOrEqual(3);
  await expect(page.locator("[data-rhythm-cumulative-line]")).toHaveCount(1);
  await expect(page.locator(".build-rhythm-plot-stage svg")).toHaveCount(2);
  await expect(page.locator("[data-rhythm-year] svg[aria-hidden=true]")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("hit testing follows the actual rendered detail marks during interrupted motion", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await open(page);
  await page.locator("[data-rhythm-detail-chart]").scrollIntoViewIfNeeded();
  const inspected = await page.evaluate(async () => {
    document.querySelector('[data-rhythm-view="weekly"]').click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    document.querySelector('[data-rhythm-view="daily"]').click();
    const mark = document.querySelector('[data-rhythm-slot][data-key$="-09-27"]');
    const svg = document.querySelector("[data-rhythm-detail-chart]");
    const p = svg.createSVGPoint();
    p.x = Number(mark.getAttribute("x")) + Number(mark.getAttribute("width")) / 2;
    p.y = Number(mark.getAttribute("y")) + Number(mark.getAttribute("height")) / 2;
    const expected = [...document.querySelectorAll("[data-rhythm-slot]")]
      .findLast(
        (node) =>
          p.x >= Number(node.getAttribute("x")) &&
          p.x <= Number(node.getAttribute("x")) + Number(node.getAttribute("width")) &&
          p.y >= Number(node.getAttribute("y")) &&
          p.y <= Number(node.getAttribute("y")) + Number(node.getAttribute("height"))
      )
      .getAttribute("data-date");
    const screen = p.matrixTransform(svg.getScreenCTM());
    document
      .querySelector('[data-rhythm-inspector="detail"]')
      .dispatchEvent(new PointerEvent("pointerdown", { clientX: screen.x, clientY: screen.y }));
    return { ...window.getCommitOverviewEvidence(), expected };
  });
  expect(inspected.selectedDate).toBe(inspected.expected);
  const sourceValue = points.find((day) => day.date === inspected.expected)?.count;
  expect(inspected.readout).toContain(sourceValue === undefined ? dateLabel(inspected.expected) : display(sourceValue));
  await settled(page);
  expect(errors).toEqual([]);
});

test("reduced motion is immediate and the exact table follows the selected year", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await open(page, { reduced: true });
  await page.locator('[data-rhythm-view="weekly"]').click();
  expect((await evidence(page)).transitioning).toBe(false);
  const rows = page.locator("[data-rhythm-table-body] tr");
  await expect(rows).toHaveCount(0);
  await page.locator("[data-rhythm-method] > summary").click();
  await page.locator("[data-rhythm-records] > summary").click();
  const table = page.getByRole("region", { name: "Daily GitHub contributions" });
  await expect(table).toHaveAttribute("tabindex", "0");
  for (const year of [endYear, 2020, 2019, "all"]) {
    await choose(page, year);
    const expected = points.filter((p) => year === "all" || p.date.startsWith(String(year)));
    await expect(rows).toHaveCount(expected.length);
    expect(await rows.evaluateAll((rs) => rs.map((row) => [row.cells[0].textContent, row.cells[1].textContent]))).toEqual(
      expected.map((p) => [p.date, p.count.toLocaleString("en-US")])
    );
    expect((await evidence(page)).transitioning).toBe(false);
  }
  expect(errors).toEqual([]);
});

test("touch inspects exact dates in both half-year blocks and narrow layouts keep every control", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 1000 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage(),
      errors = collectRuntimeErrors(page);
    await open(page, { reduced: true });
    await expect(page.locator("[data-rhythm-detail-chart]")).toHaveAttribute("data-calendar-blocks", "2");
    for (const [date, count] of [
      [`${endYear}-02-03`, null],
      [cutoff, cutoffCount],
    ]) {
      const mark = page.locator(`[data-rhythm-slot][data-date="${date}"]`);
      await mark.scrollIntoViewIfNeeded();
      const box = await mark.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.locator("[data-rhythm-readout]")).toContainText(count === null ? dateLabel(date) : display(count));
    }
    for (const width of [320, 350, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await settled(page);
      for (const control of await page.locator("[data-rhythm-view], [data-rhythm-year]").all()) {
        const bounds = await control.boundingBox();
        expect(bounds.height).toBeGreaterThanOrEqual(44);
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      expect((await evidence(page)).plotHeight).toBe(220);
    }
    for (const width of [540, 580, 640, 641]) {
      await page.setViewportSize({ width, height: 1000 });
      const chart = page.locator("[data-rhythm-detail-chart]");
      await expect(chart).toHaveAttribute("data-calendar-blocks", width <= 640 ? "2" : "1");
      await expect
        .poll(() =>
          chart.evaluate((svg) => {
            const bounds = svg.getBoundingClientRect();
            const bottom = Math.max(...Array.from(svg.querySelectorAll("[data-rhythm-slot]"), (node) => node.getBoundingClientRect().bottom));
            return (bottom - bounds.top) / bounds.height;
          })
        )
        .toBeGreaterThan(0.7);
    }
    await page.setViewportSize({ width: 320, height: 1000 });
    await expect(page.locator("[data-rhythm-detail-chart]")).toHaveAttribute("data-calendar-blocks", "2");
    for (const mode of ["weekly", "daily"]) {
      await view(page, mode);
      const clipped = await page.locator("[data-build-rhythm-overview]").evaluate((overview) =>
        [...overview.querySelectorAll("svg text")].some((node) => {
          const box = node.getBBox();
          return box.x < -0.5 || box.x + box.width > node.ownerSVGElement.viewBox.baseVal.width + 0.5;
        })
      );
      expect(clipped, `${mode} labels are clipped on mobile`).toBe(false);
    }
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
