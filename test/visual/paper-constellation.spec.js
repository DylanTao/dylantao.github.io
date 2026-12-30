const { test, expect } = require("@playwright/test");
const { attachScreenshot, collectRuntimeErrors, preparePage, stabilizeVisuals } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

test("paper links stay in HTML and the wall has room in both views", async ({ page }) => {
  await openConstellation(page);
  const workbench = page.locator("[data-publication-workbench]");
  const wall = page.locator(".wall-of-rejection");
  const workshop = page.locator("[data-constellation-workshop]:visible");
  const workshopInList = page.locator("aside.publication-workshop");
  await expect(workshop).toHaveCount(1);
  await expect(workshop).toHaveAccessibleName(/Breaking the Mold.*CHI 2027 workshop/);
  await expect(workshop).not.toHaveAttribute("data-publication-key");
  await expect(page.locator('[data-scholar-stat="papers"]')).toHaveText("7");
  const detail = page.locator('[data-constellation-detail-paper="workshop"]');
  await workshop.press("Enter");
  await expect(detail).toBeVisible();
  await expect(detail.locator(".paper-constellation-peer")).toHaveCount(4);
  await expect(detail).toContainText("After CHI ’26 rejected the first draft, I revised it for UIST ’26. That version was rejected too.");
  const externalLink = detail.getByRole("link", { name: /Workshop site/ });
  await expect(externalLink).toHaveAttribute("href", "https://chiaicreativity.github.io/workshop/");
  if (await workshopInList.count()) {
    await expect(externalLink).toHaveAttribute("href", await workshopInList.locator(".publication-workshop-title").getAttribute("href"));
  }
  await expect(page.locator('[data-edge-target="workshop"].paper-constellation-edge-active')).toHaveCount(12);
  await expect(externalLink).toHaveAttribute("rel", "noopener noreferrer");
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();
  await expect(workshop).toBeFocused();
  await expect(page.locator("[data-workshop-link]")).toHaveCount(4);
  for (const surface of ["desktop", "mobile"]) {
    const nodes = page.locator("[data-constellation-" + surface + "] [data-constellation-future]");
    await expect(nodes.and(page.locator('[data-work-status="ongoing"]'))).toHaveCount(7);
    await expect(nodes.and(page.locator('[data-work-status="planned"]'))).toHaveCount(2);
  }
  const gap = async () => {
    const box = await workbench.boundingBox();
    return (await wall.boundingBox()).y - box.y - box.height;
  };
  expect(await gap()).toBeGreaterThanOrEqual(36);
  await expect(page.locator(".paper-constellation-year-label")).toHaveText(["2027", "2026", "2025", "2023", "2021"]);
  await page.locator('[data-publication-view-button="list"]').click();
  expect(await gap()).toBeGreaterThanOrEqual(36);
  const catalog = await (await page.request.get(publicRouteUrl("/ai/publications.json"))).json();
  expect(catalog.connections).toHaveLength(4);
  const entries = page.locator(".publication-lens-entry[data-publication-key]");
  await expect(entries).toHaveCount(catalog.papers.length);
  for (const paper of catalog.papers) {
    const path = paper.links.citation_page_path;
    const row = entries.and(page.locator(`[data-publication-key="${paper.key}"]`));
    const article = page.locator(`[data-constellation-detail-paper="${paper.key}"]`);
    await expect(row.locator("[data-entry-title] a")).toHaveAttribute("href", path);
    await expect(article.locator("h3 a")).toHaveAttribute("href", path);
    const primary = article.locator(".paper-constellation-detail-actions a").first();
    await expect(primary).toHaveText("Paper page");
    await expect(primary).toHaveAttribute("href", path);
    if (paper.links.pdf) await expect(article.getByText("PDF", { exact: true })).toHaveAttribute("href", paper.links.pdf);
    const peers = catalog.connections.filter((pair) => [pair.earlier, pair.later].includes(paper.key));
    await expect(article.locator("a.paper-constellation-peer:not([data-workshop-link])")).toHaveCount(peers.length);
    expect((await page.request.get(path)).headers()["content-type"]).toContain("text/html");
  }
});

test("a pinned paper survives hover, keyboard preview, and the return from a year", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Desktop chart and map");
  await openConstellation(page, "dark");
  const map = page.locator("[data-constellation-desktop]");
  const paper = (key) => map.locator(`[data-publication-key="${key}"]`);
  const pin = paper("tao2024designweaver");
  const peer = paper("bear2021physion");
  const stats = page.locator("[data-scholar-active-year]");
  const total = Number(await page.locator('[data-scholar-stat="citations"]').innerText());
  const percent = async (node) =>
    Number(((100 * Number(await node.getAttribute("data-publication-citations"))) / total).toFixed(1)) + "% of " + total + " citations";
  await pin.hover();
  await expect(stats).toContainText(await percent(pin));
  await pin.click();
  await peer.hover();
  await expect(stats).toContainText(await percent(peer));
  await expect(peer.locator("[data-paper-share-for]")).toBeVisible();
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-constellation-detail-paper="tao2024designweaver"]')).toBeVisible();
  await page.mouse.move(1, 1);
  await expect(stats).toContainText(await percent(pin));
  await peer.focus();
  await expect(stats).toContainText(await percent(peer));
  await paper("han2027proactive").focus();
  await expect(stats).toContainText("Not indexed yet");
  await page.locator("[data-scholar-year-bar]").last().focus();
  await page.locator("[data-constellation-clear]").focus();
  await expect(stats).toContainText(await percent(pin));
  await page.keyboard.press("Escape");
  await expect(stats).toHaveText("All papers");
});
const PUBLICATIONS_URL = publicRouteUrl("/publications/");

test("the project opens the map directly and history restores each publication view", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page);
  await page.goto(publicRouteUrl("/projects/paper-constellation/"));
  await page.getByRole("link", { name: "Explore the constellation" }).click();
  const map = page.locator("#paper-constellation-view");
  const list = page.locator("#publication-list-view");
  const toggle = page.locator('[data-publication-view-button="list"]');
  await expect(page).toHaveURL(PUBLICATIONS_URL + "#paper-constellation");
  await expect(map).toBeVisible();
  await expect(toggle).toBeInViewport();
  await toggle.click();
  await expect(page).toHaveURL(PUBLICATIONS_URL);
  await expect(list).toBeVisible();
  await page.goBack();
  await expect(map).toBeVisible();
  await page.goForward();
  await expect(list).toBeVisible();
  await page.locator('[data-publication-view-button="constellation"]').click();
  await page.reload();
  await expect(map).toBeVisible();
  await page.evaluate(() => (location.hash = "publication-list-view"));
  await expect(list).toBeVisible();
  await expect(map).toBeHidden();
  expect(errors).toEqual([]);
});

test("reading starts: two sourced pairs highlight the graph and retain direct links", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await openConstellation(page);
  const starts = page.locator("[data-reading-start]");
  await expect(starts).toHaveCount(2);
  await expect(starts.first().locator("summary span")).toHaveText("DesignWeaver · What Happened and Why?");
  await expect(starts.nth(1).locator("summary span")).toHaveText("Physion · Physion++");
  const mobileKey = page.locator(".paper-constellation-mobile-rail-key");
  if (await mobileKey.isVisible()) {
    const note = await page.locator(".paper-constellation-mobile-future-field > header").boundingBox();
    expect((await mobileKey.boundingBox()).y).toBeGreaterThanOrEqual(note.y + note.height - 1);
  }
  await starts.first().locator("summary").click();
  await expect(starts.first().locator("li a")).toHaveText(["DesignWeaver", "What Happened and Why?"]);
  await expect(starts.first()).toContainText("not a direct system extension");
  await expect(page.locator("[data-constellation-desktop] .paper-constellation-node-active")).toHaveCount(2);
  await starts.nth(1).locator("summary").click();
  await expect(starts.first()).not.toHaveAttribute("open", "");
  await expect(starts.nth(1).locator("li a")).toHaveText(["Physion", "Physion++"]);
  for (const link of await starts.nth(1).locator("li a").all()) {
    const response = await page.request.get(await link.getAttribute("href"));
    expect(response.status()).toBe(200);
  }
  await page.locator(".reading-starts").screenshot({ path: testInfo.outputPath("reading-starts.png") });
  await starts.nth(1).locator("summary").click();
  await expect(page.locator(".paper-constellation-node-active")).toHaveCount(0);
  expect(errors).toEqual([]);
});

const MAP_WIDTHS = [1440, 1280, 1024, 900, 850, 821];

test("mirrored curves stay behind titles and separate outside the rings", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "One sweep includes the narrow desktop boundary");
  await openConstellation(page);
  const map = page.locator("[data-constellation-desktop]");
  await page.evaluate(() => document.fonts.ready);
  for (const width of MAP_WIDTHS) {
    await page.setViewportSize({ width, height: 1000 });
    const issues = await map.evaluate((root) => {
      const texts = [
        ...root.querySelectorAll(
          ".paper-constellation-paper-copy strong,.paper-constellation-paper-copy small:not([data-paper-share-for]),.paper-constellation-draft > span"
        ),
      ].flatMap((label) => {
        const range = document.createRange();
        range.selectNodeContents(label);
        return Array.from(range.getClientRects(), (r) => ({ t: label.textContent.trim(), r }));
      });
      const visible = [...root.querySelectorAll("[data-constellation-edge]")].filter((path) => getComputedStyle(path).display !== "none");
      const curves = visible.map((path) => {
        const length = path.getTotalLength();
        const matrix = path.getScreenCTM();
        const points = Array.from({ length: 241 }, (_, i) => path.getPointAtLength((i * length) / 240).matrixTransform(matrix));
        return { id: path.dataset.edgeSource + " to " + path.dataset.edgeTarget, p: points };
      });
      const issues = new Set();
      if (curves.length !== 20) issues.add("expected 20 overview paths, saw " + curves.length);
      if (visible.some((path) => path.hasAttribute("data-focus-edge") || path.dataset.edgeTarget === "workshop"))
        issues.add("focus-only path in overview");
      const dist = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
      const layer = root.querySelector(".paper-constellation-node-layer");
      if (+getComputedStyle(layer).zIndex <= +getComputedStyle(root.querySelector(".paper-constellation-lines")).zIndex)
        issues.add("line layer above titles");
      for (const copy of root.querySelectorAll(".paper-constellation-paper-copy")) {
        const mask = getComputedStyle(copy, "::before");
        if (!mask.maskImage.includes("radial-gradient(") || mask.backgroundColor === "rgba(0, 0, 0, 0)" || mask.pointerEvents !== "none")
          issues.add("missing title backing or blocked interaction");
        for (const label of copy.querySelectorAll("strong,small")) {
          const style = getComputedStyle(label);
          if (style.textShadow !== "none" || parseFloat(style.webkitTextStrokeWidth) !== 0) issues.add("outlined title or year");
        }
      }
      if (getComputedStyle(root.querySelector(".paper-constellation-edge-extends")).strokeDasharray !== "none") issues.add("broken extension");
      for (const [i, { id, p }] of curves.entries()) {
        for (const axis of ["x", "y"]) {
          if (Math.abs(p[120][axis] - (p[0][axis] + p.at(-1)[axis]) / 2) > 0.4) issues.add(id + " asymmetric");
          const forward = Math.sign(p.at(-1)[axis] - p[0][axis]);
          if (p.some((pt, j) => j && (pt[axis] - p[j - 1][axis]) * forward < -0.01)) issues.add(id + " doubles back");
        }
        for (const pt of p) {
          if (dist(pt, p[0]) < 23 || dist(pt, p.at(-1)) < 19) continue;
          for (const other of curves.slice(0, i)) {
            if (other.p.some((q) => dist(pt, q) < 1.8)) issues.add(id + " touches " + other.id);
          }
        }
      }
      const names = texts;
      for (const [i, { t, r }] of names.entries()) {
        for (const peer of names.slice(0, i)) {
          if (t !== peer.t && r.right + 8 > peer.r.left && r.left - 8 < peer.r.right && r.top < peer.r.bottom && r.bottom > peer.r.top)
            issues.add(t + " crowds " + peer.t);
        }
      }
      return [...issues];
    });
    expect.soft(issues, String(width)).toEqual([]);
  }
});

test("the twelve workshop paths appear on selection and clear unrelated dots", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "One sweep includes the narrow desktop boundary");
  await openConstellation(page);
  const map = page.locator("[data-constellation-desktop]");
  const workshop = map.locator("[data-constellation-workshop]");
  // A straight horizontal or vertical SVG path can have a zero-sized bounding box on one axis.
  const visibleRoutes = () =>
    map.locator('[data-edge-target="workshop"]').evaluateAll((paths) => paths.filter((path) => getComputedStyle(path).display !== "none").length);
  await page.evaluate(() => document.fonts.ready);
  for (const width of MAP_WIDTHS) {
    await page.mouse.move(1, 1);
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(visibleRoutes).toBe(0);
    await workshop.click();
    await expect(workshop).toHaveAttribute("aria-pressed", "true");
    await expect.poll(visibleRoutes).toBe(12);
    // Sample settled positions. Entry transforms must not leave a path crossing a dot.
    const result = await map.evaluate(async (root) => {
      const opening = root.getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations !== Infinity);
      await Promise.allSettled(opening.map((animation) => animation.finished));
      const dots = Array.from(root.querySelectorAll("[data-constellation-node-id]"), (node) => {
        const marker = node.querySelector(
          ".paper-constellation-paper-core,.paper-constellation-diamond,.paper-constellation-future-mark,.paper-constellation-draft i"
        );
        const box = marker.getBoundingClientRect();
        return { id: node.dataset.constellationNodeId, x: box.x + box.width / 2, y: box.y + box.height / 2, r: Math.min(box.width, box.height) / 2 };
      });
      const sources = [];
      const issues = [];
      for (const path of root.querySelectorAll('[data-edge-target="workshop"]')) {
        const source = path.dataset.edgeSource;
        const style = getComputedStyle(path);
        if (style.display === "none" || +style.opacity === 0 || style.visibility !== "visible") issues.push(source + " hidden");
        const halfStroke = parseFloat(style.strokeWidth) / 2;
        sources.push(source);
        const matrix = path.getScreenCTM();
        const length = path.getTotalLength();
        const points = Array.from({ length: 481 }, (_, i) => path.getPointAtLength((i * length) / 480).matrixTransform(matrix));
        for (const dot of dots) {
          const distance = (p) => Math.hypot(p.x - dot.x, p.y - dot.y);
          if (dot.id === source || dot.id === "workshop") {
            if (distance(dot.id === source ? points[0] : points.at(-1)) > dot.r) issues.push(source + " misses " + dot.id);
          } else if (points.some((p) => distance(p) < dot.r + halfStroke)) issues.push(source + " crosses " + dot.id);
        }
      }
      return { sources: sources.sort(), markers: dots.filter(({ r }) => r > 0).length, issues };
    });
    expect.soft(result, String(width)).toEqual({
      sources: [
        "draft-1",
        "draft-2",
        "future-major-01",
        "future-major-02",
        "future-minor-01",
        "future-minor-02",
        "future-minor-03",
        "future-minor-07",
        "han2027proactive",
        "li2027authorship",
        "tao2024designweaver",
        "tao2026whw",
      ],
      markers: 19,
      issues: [],
    });
    await page.keyboard.press("Escape");
    await expect.poll(visibleRoutes).toBe(0);
  }
});

test("tracing a revision or the four related projects reveals only their connections", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Desktop trace controls");
  await openConstellation(page);
  const map = page.locator("[data-constellation-desktop]");
  const family = map.locator(".paper-constellation-family");
  const series = map.locator(".paper-constellation-design-family");
  const bounds = await series.boundingBox();
  await series.click({ position: { x: bounds.width * 0.29, y: bounds.height * 0.12 } });
  await expect(series).toHaveAttribute("aria-pressed", "true");
  const contour = series.locator("path").first();
  await expect(contour).not.toHaveCSS("stroke-dasharray", "none");
  expect(await contour.evaluate((path) => Number(getComputedStyle(path).strokeOpacity))).toBeLessThan(0.4);
  await page.keyboard.press("Escape");
  await series.press("Enter");
  await expect(series).toHaveAttribute("aria-pressed", "true");
  await expect(contour).toHaveCSS("stroke-dasharray", "none");
  await expect(contour).toHaveCSS("stroke-opacity", "1");
  await expect(map.locator(".paper-constellation-node-active[data-constellation-future]")).toHaveCount(3);
  await page.keyboard.press("Escape");
  const first = map.locator('[data-trace-group="draft-1"]');
  const second = map.locator('[data-trace-group="draft-2"]');
  const active = map.locator(".paper-constellation-edge-active");
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(active).toHaveCount(4);
  await expect(active.and(map.locator('[data-edge-target="future-minor-01"]'))).toHaveCount(1);
  await second.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await expect(active).toHaveCount(4);
  await expect(active.and(map.locator('[data-edge-target^="future-major-"]'))).toHaveCount(2);
  await family.click();
  await expect(second).toHaveAttribute("aria-pressed", "false");
  await expect(family).toHaveAttribute("aria-pressed", "true");
  await expect(active).toHaveCount(7);
  await expect(active.and(map.locator('[data-edge-target="future-minor-03"]'))).toHaveCount(4);
  await expect(map.locator(".paper-constellation-node-active[data-constellation-future]")).toHaveCount(4);
  await expect(page.locator("[data-constellation-detail]")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(family).toHaveAttribute("aria-pressed", "false");
  await expect(active).toHaveCount(0);
});

test("question marks trace back to earlier papers without opening a project", async ({ page }, testInfo) => {
  const mobile = testInfo.project.name === "mobile-390";
  test.skip(!mobile && testInfo.project.name !== "desktop-1440", "Both map layouts");
  await openConstellation(page);
  const map = page.locator(mobile ? "[data-constellation-mobile]" : "[data-constellation-desktop]");
  const question = (id) => map.locator(`[data-trace-question][data-trace-group="${id}"]`);
  const active = map.locator(".paper-constellation-edge-active");
  const first = question("future-major-01");
  const paper = map.locator('[data-constellation-paper][data-publication-key="tao2024designweaver"]');
  const earlier = map.locator('.paper-constellation-node-related[data-constellation-node-id="tao2024designweaver"]');
  const url = page.url();
  await expect(map.locator("[data-trace-question]")).toHaveCount(9);
  await expect(map.locator("[data-constellation-future] :is(a,img,[title],[data-publication-key])")).toHaveCount(0);
  for (const mark of await map.locator("[data-trace-question]").all()) {
    await mark.focus();
    await expect(mark).toHaveAttribute("aria-description", /^This work builds on (DesignWeaver|What Happened and Why\?|Proactive feedback)/);
    await expect(active).not.toHaveCount(0);
    await expect(map.locator(".paper-constellation-node-active [data-trace-question]")).toHaveCount(1);
    await expect(active.and(map.locator('[data-edge-target="workshop"]'))).toHaveCount(0);
  }
  await question("future-minor-07").focus();
  await expect(active).toHaveCount(1);
  await expect(active).toHaveAttribute("data-edge-source", "tao2026whw");
  await question("future-minor-05").focus();
  for (const id of ["tao2024designweaver", "tao2026whw", "han2027proactive", "future-minor-03", "future-minor-04"]) {
    await expect(map.locator(`.paper-constellation-node-related[data-constellation-node-id="${id}"]`)).toHaveCount(1);
  }
  await expect(map.locator('.paper-constellation-node-related[data-constellation-node-id="future-minor-06"]')).toHaveCount(0);
  if (!mobile) {
    await paper.press("Enter");
    await first.hover();
    await expect(earlier).toHaveCount(1);
    await expect(paper).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-constellation-detail]")).toBeVisible();
    await page.mouse.move(2, 2);
    await expect(earlier).toHaveCount(0);
    await expect(paper).toHaveAttribute("aria-pressed", "true");
    await first.press("Enter");
  } else {
    await first.tap();
  }
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-constellation-detail]")).toBeHidden();
  await expect(active).toHaveCount(5);
  for (const id of ["draft-1", "draft-2", "future-major-01", "future-minor-02", "future-minor-03"]) {
    await expect(active.and(map.locator(`[data-edge-target="${id}"]`))).toHaveCount(1);
  }
  await expect(earlier).toHaveCount(1);
  expect(page.url()).toBe(url);
  if (mobile) {
    await first.tap();
  } else {
    await page.keyboard.press("Escape");
    await expect(active).toHaveCount(0);
    await first.click();
    await page.setViewportSize({ width: 390, height: 1000 });
    const twin = page.locator('[data-constellation-mobile] [data-trace-group="future-major-01"]');
    await expect(twin).toHaveAttribute("aria-pressed", "true");
    await twin.click();
  }
  await expect(first).toHaveAttribute("aria-pressed", "false");
  await expect(active).toHaveCount(0);
});

async function openConstellation(page, theme = "light") {
  await preparePage(page, theme);
  await page.goto(PUBLICATIONS_URL, { waitUntil: "networkidle" });

  const listPanel = page.locator('[data-publication-view-panel="list"]');
  const constellationPanel = page.locator('[data-publication-view-panel="constellation"]');
  const switcher = page.locator("[data-publication-view-switcher]");

  await expect(switcher).toBeVisible();
  await expect(listPanel).toBeVisible();
  await expect(constellationPanel).toBeHidden();
  await switcher.locator('[data-publication-view-button="constellation"]').click();
  await expect(listPanel).toBeHidden();
  await expect(constellationPanel).toBeVisible();
  await expect(page.locator("[data-publication-workbench]")).toHaveAttribute("data-publication-view", "constellation");

  return { constellationPanel, listPanel, switcher };
}

test("Back to top leaves the final Scholar year reachable in both publication views", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "One browser covers the widths with a side column");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparePage(page, "dark");
  await page.goto(PUBLICATIONS_URL, { waitUntil: "networkidle" });
  const button = page.locator("#back-to-top");
  const lastYear = page.locator("[data-scholar-year-bar]").last();
  await expect(button).toHaveAttribute("aria-hidden", "true");
  await expect(button).toHaveCSS("pointer-events", "none");
  for (const view of ["list", "constellation"]) {
    if (view === "constellation") await page.locator('[data-publication-view-button="constellation"]').click();
    for (const width of [1280, 992, 1440, ...(view === "constellation" ? [821, 991] : [])]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => window.scrollTo({ top: 15, behavior: "instant" }));
      await expect(button).toHaveAttribute("aria-hidden", "false");
      const gap = await page
        .locator(".publication-sidebar")
        .evaluate((side) => document.querySelector("#back-to-top").getBoundingClientRect().left - side.getBoundingClientRect().right);
      expect(gap, view + " at " + width).toBeGreaterThanOrEqual(0);
      if (width === 1280 && view === "list") {
        await expect(lastYear).toBeVisible();
        expect(
          await lastYear.evaluate((year) => {
            const box = year.getBoundingClientRect();
            return year.contains(document.elementFromPoint(box.right - 6, box.bottom - 9));
          })
        ).toBe(true);
      }
    }
  }
  await button.focus();
  await button.press("Enter");
  await expect(button).toHaveAttribute("aria-hidden", "true");
  await expect(button).toHaveCSS("pointer-events", "none");
});

test("the last paper opens below the navbar without moving the map or adding a nested scroll", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "One laptop window checks both projections");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openConstellation(page, "dark");
  await page.evaluate(() => document.fonts.ready);
  const rail = page.locator("[data-publication-sidebar]");
  const totals = rail.locator(".scholar-lens-stats");
  for (const spatial of [false, true]) {
    if (spatial) await page.getByRole("button", { name: "3D view", exact: true }).click();
    const point = page.locator(
      spatial ? '[data-space-id="bear2021physion"]' : '[data-constellation-desktop] [data-publication-key="bear2021physion"]'
    );
    await expect(point).toBeVisible();
    await point.evaluate((node) => scrollTo({ top: scrollY + node.getBoundingClientRect().bottom - innerHeight + 130, behavior: "instant" }));
    const before = await point.boundingBox();
    await point.click();
    const inspector = rail.locator(spatial ? "[data-space-card]" : "[data-constellation-detail]");
    await expect(inspector).toBeVisible();
    await inspector.locator("img:visible").evaluate((image) => image.decode());
    await expect(inspector).toBeInViewport({ ratio: 1 });
    const nav = await page.locator("#navbar").boundingBox();
    expect((await inspector.boundingBox()).y).toBeGreaterThanOrEqual(nav.y + nav.height);
    expect(Math.abs((await point.boundingBox()).y - before.y)).toBeLessThan(1);
    await expect(rail).toHaveCSS("overflow-y", "visible");
    await expect(rail.locator(".scholar-lens-controls")).toBeVisible();
    await expect(totals).toBeHidden();
    await inspector.getByRole("button", { name: spatial ? "Close card" : "Clear selection" }).click();
    await expect(inspector).toBeHidden();
    await expect(totals).toBeVisible();
  }
});

test("zoom to connections preserves the overview, keyboard access and the filtered mobile trail", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one resizing window exercises the map and its handoff to the mobile list");
  const errors = collectRuntimeErrors(page);
  await openConstellation(page);
  const map = page.locator("[data-constellation-desktop]");
  const zoom = page.locator("[data-constellation-zoom]");
  const paper = (key) => map.locator('[data-constellation-paper][data-publication-key="' + key + '"]');
  const designWeaver = paper("tao2024designweaver");
  const layout = () =>
    map.evaluate((root) => ({
      positions: Array.from(root.querySelectorAll("[data-constellation-node-id]"), (node) => [node.offsetLeft, node.offsetTop, node.hidden]),
      curves: Array.from(root.querySelectorAll("[data-constellation-edge]"), (edge) => edge.getAttribute("d")),
    }));
  await page.evaluate(() => document.fonts.ready);
  const original = await layout();
  const rail = page.locator("[data-publication-sidebar]");
  const inspector = rail.locator("[data-constellation-detail]");
  const scholar = rail.locator(".scholar-lens-card");
  await expect(scholar).toBeVisible();
  await expect(inspector).toBeHidden();
  await designWeaver.hover();
  await expect(inspector).toBeHidden();
  const railLeft = (await scholar.boundingBox()).x;
  await expect(zoom).toBeHidden();
  await designWeaver.press("Enter");
  await expect(inspector).toBeVisible();
  await expect(rail).toHaveCSS("overflow-y", "visible");
  await expect(inspector).not.toContainText(/citations/i);
  await expectFittedTeaser(inspector.locator("article:visible .constellation-teaser"));
  await expect(inspector.locator("article:visible .paper-constellation-peer:visible")).toHaveCount(0);
  const selectedBox = await inspector.boundingBox();
  expect(Math.abs(selectedBox.x - railLeft)).toBeLessThan(2);
  expect(selectedBox.x).toBeGreaterThan((await map.boundingBox()).x + (await map.boundingBox()).width - 1);
  expect((await scholar.boundingBox()).y).toBeGreaterThanOrEqual(selectedBox.y + selectedBox.height);
  await expect(zoom).toHaveAccessibleName("Zoom to connections");
  await zoom.press("Space");
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await expect(zoom).toHaveAccessibleName("Show full map");
  await expect(inspector.locator("article:visible .paper-constellation-peer:visible")).toHaveCount(3);
  await expect(map.locator("[data-constellation-paper]:visible")).toHaveCount(3);
  await expect(map.locator("[data-constellation-future] .paper-constellation-future-mark:visible")).toHaveCount(1);
  await expect(map.locator('[data-constellation-node-id="future-minor-03"] .paper-constellation-future-mark')).toBeVisible();
  await expect(map.locator('[data-constellation-node-id="draft-1"]')).toBeVisible();
  await expect(map.locator('[data-constellation-node-id="draft-2"]')).toBeHidden();
  await expect(paper("li2027authorship")).toBeVisible();
  await expect(paper("tao2026whw")).toBeVisible();
  await expect(paper("han2027proactive")).toBeHidden();
  await expect(map.locator("[data-constellation-workshop]")).toBeVisible();
  expect((await layout()).curves.filter(Boolean)).toHaveLength(5);
  const visiblePeers = await map.locator("[data-constellation-edge]").evaluateAll((paths) =>
    paths
      .filter((path) => path.getAttribute("d") && getComputedStyle(path).display !== "none")
      .map((path) => path.dataset.edgeTarget)
      .sort()
  );
  expect(visiblePeers).toEqual(["draft-1", "future-minor-03", "li2027authorship", "tao2026whw", "workshop"]);

  for (const width of [1440, 850]) {
    await page.setViewportSize({ width, height: 1000 });
    const fits = await map.evaluate((root) => {
      const box = root.getBoundingClientRect();
      const items = Array.from(
        root.querySelectorAll(".paper-constellation-paper-copy,.paper-constellation-future-mark,.paper-constellation-paper-core"),
        (el) => el.getBoundingClientRect()
      ).filter((r) => r.width);
      return items.every(
        (r, i) =>
          r.left >= box.left &&
          r.right <= box.right &&
          r.top >= box.top &&
          r.bottom <= box.bottom &&
          items.slice(i + 1).every((s) => r.right <= s.left || s.right <= r.left || r.bottom <= s.top || s.bottom <= r.top)
      );
    });
    expect(fits, "visible labels and markers must fit the map without touching at " + width).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await zoom.click();
  expect(await layout()).toEqual(original);
  await expect(designWeaver).toHaveAttribute("aria-pressed", "true");
  await zoom.click();
  await page.keyboard.press("Escape");
  await expect(designWeaver).toBeFocused();
  await expect(zoom).toBeHidden();
  await expect(map.locator(".paper-constellation-node-active")).toHaveCount(0);
  expect(await layout()).toEqual(original);

  // The returning question mark lands under a stationary pointer. Escape
  // clears the map until the visitor actually moves the pointer again.
  await designWeaver.press("Enter");
  const question = map.locator('[data-trace-group="future-major-01"]');
  await map.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  const target = await question.boundingBox();
  await designWeaver.press("+");
  await expect(question).toBeHidden();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await page.keyboard.press("Escape");
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(designWeaver).toBeFocused();
  await expect(zoom).toBeHidden();
  await expect(map.locator(".paper-constellation-node-active")).toHaveCount(0);
  expect(await layout()).toEqual(original);
  await page.mouse.move(target.x + target.width / 2 + 2, target.y + target.height / 2);
  await expect(map.locator(".paper-constellation-node-active [data-trace-question]")).toHaveCount(1);

  await designWeaver.click();
  await map.click({ position: { x: 9, y: 9 } });
  await expect(designWeaver).toHaveAttribute("aria-pressed", "false");
  await designWeaver.click();
  await zoom.click();
  await map.locator("[data-constellation-edge].paper-constellation-edge-active").first().dispatchEvent("click");
  await expect(zoom).toBeHidden();
  expect(await layout()).toEqual(original);

  await designWeaver.click();
  await zoom.click();
  await page.locator('input[name="publication-role-filter"][value="first-author"]').check();
  await expect(paper("li2027authorship")).toBeHidden();
  await expect(map.locator("[data-constellation-paper]:visible")).toHaveCount(2);
  await paper("tao2026whw").press("Enter");
  await expect(paper("tao2026whw")).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(zoom).toBeHidden();
  await expect(map).not.toHaveAttribute("data-constellation-zoomed", "");
  const mobile = page.locator("[data-constellation-mobile]");
  const selected = mobile.locator('[data-constellation-paper][data-publication-key="tao2026whw"]');
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  await expect(mobile.locator('[data-constellation-paper][data-publication-key="li2027authorship"]')).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(selected).toBeFocused();
  await expect(selected).toHaveAttribute("aria-pressed", "false");
  expect(errors).toEqual([]);
});

test("Paper Constellation projects the bibliography, filters accessibly, and keeps selection recoverable", async ({ page, context }, testInfo) => {
  const runtimeErrors = collectRuntimeErrors(page);
  const { constellationPanel } = await openConstellation(page, "light");
  const viewportWidth = page.viewportSize()?.width || 1440;
  const activeSurface = viewportWidth <= 820 ? page.locator("[data-constellation-mobile]") : page.locator("[data-constellation-desktop]");

  await expect(page.locator("[data-constellation-desktop] [data-constellation-paper]")).toHaveCount(7);
  await expect(page.locator("[data-constellation-mobile] [data-constellation-paper]")).toHaveCount(7);
  await expect(page.locator("[data-constellation-desktop] [data-constellation-future]")).toHaveCount(9);
  await expect(page.locator("[data-constellation-mobile] [data-constellation-future]")).toHaveCount(9);
  await expect(page.locator("[data-constellation-desktop] [data-constellation-edge]")).toHaveCount(32);
  await expect(page.locator("[data-constellation-mobile] [data-constellation-mobile-edge]")).toHaveCount(20);
  await expect(page.locator("[data-constellation-mobile-rail]")).toHaveCount(3);
  await expect(page.locator("[data-constellation-mobile-membership]")).toHaveCount(7);
  await expect(activeSurface).toBeVisible();

  if (viewportWidth <= 820) {
    const mobilePaperOrder = await page.locator("[data-constellation-mobile] [data-constellation-paper]").evaluateAll((papers) =>
      papers.map((paper) => ({
        key: paper.dataset.publicationKey,
        year:
          paper
            .querySelector("small")
            ?.textContent.trim()
            .match(/^\d{4}/)?.[0] || "",
      }))
    );
    expect(mobilePaperOrder).toEqual([
      { key: "han2027proactive", year: "2027" },
      { key: "li2027authorship", year: "2027" },
      { key: "tao2026whw", year: "2026" },
      { key: "wang2025hotspot", year: "2025" },
      { key: "tao2024designweaver", year: "2025" },
      { key: "tung2023physion++", year: "2023" },
      { key: "bear2021physion", year: "2021" },
    ]);

    await expect
      .poll(() =>
        page.locator("[data-constellation-mobile-edge]").evaluateAll((paths) =>
          paths.map((path) => ({
            d: path.getAttribute("d") || "",
            length: path.getTotalLength(),
          }))
        )
      )
      .toEqual(
        expect.arrayContaining(
          Array.from({ length: 20 }, () => expect.objectContaining({ d: expect.stringMatching(/^M /), length: expect.any(Number) }))
        )
      );

    const mobileGeometry = await page.locator("[data-constellation-mobile]").evaluate((surface) => ({
      rails: Array.from(surface.querySelectorAll("[data-constellation-mobile-rail]")).map((path) => ({
        length: path.getTotalLength(),
        opacity: Number.parseFloat(getComputedStyle(path).opacity),
        stroke: getComputedStyle(path).stroke,
      })),
      edges: Array.from(surface.querySelectorAll("[data-constellation-mobile-edge]")).map((path) => path.getTotalLength()),
      memberships: Array.from(surface.querySelectorAll("[data-constellation-mobile-membership]")).map((path) => path.getTotalLength()),
      papers: Array.from(surface.querySelectorAll("[data-constellation-paper]")).map((button) => ({
        height: button.getBoundingClientRect().height,
        copyWidth: button.querySelector(".paper-constellation-mobile-copy")?.getBoundingClientRect().width || 0,
      })),
    }));
    expect(mobileGeometry.rails).toHaveLength(3);
    expect(mobileGeometry.rails.every((rail) => rail.length > 1 && rail.opacity > 0 && rail.stroke !== "none")).toBe(true);
    expect(mobileGeometry.edges).toHaveLength(20);
    expect(mobileGeometry.edges.every((length) => length > 1)).toBe(true);
    expect(mobileGeometry.memberships).toHaveLength(7);
    expect(mobileGeometry.memberships.every((length) => length > 1)).toBe(true);
    expect(mobileGeometry.papers).toHaveLength(7);
    expect(mobileGeometry.papers.every((paper) => paper.height >= 44 && paper.copyWidth >= 220)).toBe(true);
  }

  // The at-rest origin glint was retired on 2026-10-12; no publication widget carries one.
  await expect(page.locator(".widget-origin-link")).toHaveCount(0);

  await page.locator('input[name="publication-role-filter"][value="first-author"]').check();
  const filteredNodes = page.locator("[data-constellation-node-id].paper-constellation-node-filtered");
  await expect(filteredNodes).toHaveCount(10); // Five coauthored papers, each on both surfaces.
  await expect(filteredNodes.locator("[data-constellation-paper]:enabled")).toHaveCount(0);
  await expect(filteredNodes.locator('[data-constellation-paper]:not([tabindex="-1"])')).toHaveCount(0);
  expect(await filteredNodes.evaluateAll((nodes) => nodes.every((node) => node.getAttribute("aria-hidden") === "true"))).toBe(true);

  await page.locator('input[name="publication-role-filter"][value="all"]').check();
  await expect(page.locator(".paper-constellation-node-filtered")).toHaveCount(0);

  if (viewportWidth >= 992) {
    const workbench = page.locator("[data-publication-workbench]");
    const physion = activeSurface.locator('[data-constellation-node-id="bear2021physion"]');
    const physionPlus = activeSurface.locator('[data-constellation-node-id="tung2023physion++"]');
    const physionYearBar = page.locator('[data-scholar-year-bar][data-year="2024"]');
    await page.mouse.move(0, 0);
    await physionYearBar.evaluate((bar) => bar.focus({ preventScroll: true }));
    await expect(physionYearBar).toBeFocused();
    await expect(physion).toHaveClass(/paper-constellation-node-active/);
    await expect(physionPlus).toHaveClass(/paper-constellation-node-related/);
    await expect(workbench).toHaveAttribute("data-active-publication", "bear2021physion");

    await page.locator('[data-publication-view-button="constellation"]').focus();
    await expect(page.locator(".paper-constellation-node-active")).toHaveCount(0);
    await expect.poll(() => workbench.getAttribute("data-active-publication")).toBeNull();
  }

  const designWeaver = activeSurface.locator('[data-constellation-paper][data-publication-key="tao2024designweaver"]');
  const designWeaverEntry = page.locator('.publication-lens-entry[data-publication-key="tao2024designweaver"]');
  const designWeaverCitationChip = designWeaverEntry.locator("[data-publication-citation-chip]");
  const designWeaverCitationYearBars = page.locator('[data-scholar-year-bar][data-year-papers*="tao2024designweaver:"]');
  const designWeaverDetail = page.locator('[data-constellation-detail-paper="tao2024designweaver"]');

  if (testInfo.project.name === "desktop-1440") {
    await designWeaver.hover();
    await expect(designWeaver.locator("..")).toHaveClass(/paper-constellation-node-active/);
    await expect(activeSurface.locator('[data-constellation-node-id="future-minor-03"]')).toHaveClass(/paper-constellation-node-related/);
    await expect(designWeaverDetail).toBeHidden();
    const years = page.locator("[data-scholar-year-bar]");
    const counts = await years.evaluateAll((bars) =>
      bars.map((bar) => ({
        label: Number(bar.querySelector("[data-year-total-label]").innerText),
        share: Number(bar.dataset.paperShare || 0),
      }))
    );
    expect(counts.length).toBeGreaterThan(0);
    for (const year of counts) expect(year.label).toBe(year.share);
    await expect(page.locator("[data-scholar-active-year]")).toContainText("DesignWeaver");
    await page.mouse.move(0, 0);
    await expect(page.locator("[data-scholar-active-year]")).toHaveText("All papers");
    expect(
      await years.evaluateAll((bars) =>
        bars.every((bar) => Number(bar.querySelector("[data-year-total-label]").innerText) === Number(bar.dataset.visibleTotal))
      )
    ).toBe(true);
    await expect(page.locator(".paper-constellation-node-active")).toHaveCount(0);
    await expect(designWeaverEntry).not.toHaveClass(/publication-lens-linked/);
  }

  await designWeaver.click();
  await expect(designWeaver).toHaveAttribute("aria-pressed", "true");
  await expect(designWeaverDetail).toBeVisible();
  await designWeaver.click();
  await expect(designWeaver).toHaveAttribute("aria-pressed", "false");
  await expect(designWeaverDetail).toBeHidden();
  await expect(designWeaver).toBeFocused();

  await designWeaver.click();
  const clearSelection = page.locator("[data-constellation-clear]");
  await expect(clearSelection).toBeVisible();
  await clearSelection.click();
  await expect(designWeaver).toHaveAttribute("aria-pressed", "false");
  await expect(designWeaverDetail).toBeHidden();
  await expect(designWeaver).toBeFocused();
  await expect(page.locator("[data-constellation-detail-dock] > [data-constellation-detail]")).toHaveCount(1);

  await page.mouse.move(0, 0);
  await page.locator('[data-publication-view-button="constellation"]').focus();
  await designWeaver.focus();
  await expect(designWeaver).toBeFocused();
  await expect(designWeaver.locator("..")).toHaveClass(/paper-constellation-node-active/);
  await expect(activeSurface.locator('[data-constellation-node-id="future-minor-03"]')).toHaveClass(/paper-constellation-node-related/);
  await expect(designWeaverEntry).toHaveClass(/publication-lens-linked/);
  await expect(designWeaverCitationChip).toHaveClass(/publication-lens-citation-linked/);
  await expect
    .poll(() =>
      designWeaverCitationYearBars.evaluateAll((bars) => bars.length > 0 && bars.every((bar) => bar.classList.contains("scholar-lens-year-linked")))
    )
    .toBe(true);
  await designWeaver.press("Enter");
  await expect(designWeaver).toHaveAttribute("aria-pressed", "true");
  await expect(designWeaverDetail).toBeVisible();
  await expect(page.locator("[data-publication-workbench]")).toHaveAttribute("data-active-publication", "tao2024designweaver");

  if (viewportWidth <= 820) {
    const detail = page.locator("[data-constellation-detail]");
    await expect.poll(() => detail.evaluate((panel) => panel.parentElement?.dataset.constellationDetailSlot || "")).toBe("tao2024designweaver");
    const placement = await page
      .locator('[data-constellation-mobile-paper-row][data-constellation-node-id="tao2024designweaver"]')
      .evaluate((row) => {
        const button = row.querySelector("[data-constellation-paper]").getBoundingClientRect();
        const panel = row.querySelector("[data-constellation-detail]").getBoundingClientRect();
        return { buttonBottom: button.bottom, panelTop: panel.top };
      });
    expect(placement.panelTop).toBeGreaterThanOrEqual(placement.buttonBottom - 1);
  }

  await page.keyboard.press("Escape");
  await expect(page.locator('[data-constellation-detail-paper="tao2024designweaver"]')).toBeHidden();
  await expect(page.locator("[data-constellation-detail]")).toBeHidden();
  await expect(designWeaver).toBeFocused();
  await expect(page.locator("[data-constellation-detail-dock] > [data-constellation-detail]")).toHaveCount(1);
  await expect(page.locator(".paper-constellation-node-active")).toHaveCount(0);
  await expect(designWeaverEntry).not.toHaveClass(/publication-lens-linked/);
  await expect(designWeaverCitationChip).not.toHaveClass(/publication-lens-citation-linked/);
  await expect(page.locator(".scholar-lens-year-linked")).toHaveCount(0);

  const renderedFutureNodes = await page.locator("[data-constellation-desktop] [data-constellation-future]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: node.dataset.constellationNodeId,
      thread: node.dataset.constellationThread,
      text: node.innerText.replace(/\s+/g, " ").trim(),
      label: node.querySelector("button[type='button'][data-trace-question]")?.getAttribute("aria-label"),
      controls: node.querySelectorAll("a, button, input, select, textarea, [tabindex]").length,
    }))
  );
  expect(renderedFutureNodes).toHaveLength(9);
  expect(renderedFutureNodes.filter((node) => node.id.startsWith("future-major-"))).toHaveLength(2);
  expect(renderedFutureNodes.filter((node) => node.id.startsWith("future-minor-"))).toHaveLength(7);
  expect(renderedFutureNodes.filter((node) => node.thread === "design")).toHaveLength(3);
  expect(renderedFutureNodes.filter((node) => node.thread === "evaluate")).toHaveLength(2);
  expect(renderedFutureNodes.filter((node) => node.thread === "situate")).toHaveLength(4);
  for (const node of renderedFutureNodes) {
    expect(node.id).toMatch(/^future-(major|minor)-\d{2}$/);
    expect(node.thread).toMatch(/^(design|evaluate|situate)$/);
    expect(node.text).toBe("?");
    expect(node.label).toMatch(/^Trace question [1-9]\. (Ongoing|Planned) work on the (Design|Evaluate|Situate) thread\.$/);
    expect(node.controls).toBe(1);
  }
  await expect(page.locator("[data-constellation-desktop] .paper-constellation-rejection-tags")).toHaveCount(0);

  const mobileFutureNodes = await page.locator("[data-constellation-mobile] [data-constellation-future]").evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: node.dataset.constellationNodeId,
      thread: node.dataset.constellationThread,
      text: node.innerText.replace(/\s+/g, " ").trim(),
      label: node.querySelector("button[type='button'][data-trace-question]")?.getAttribute("aria-label"),
      controls: node.querySelectorAll("a, button, input, select, textarea, [tabindex]").length,
    }))
  );
  expect(mobileFutureNodes).toEqual(renderedFutureNodes);
  await expect(page.locator("[data-constellation-mobile] .paper-constellation-mobile-rejection-callout")).toHaveCount(0);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `${testInfo.project.name} Paper Constellation has horizontal overflow`).toBeLessThanOrEqual(1);

  await stabilizeVisuals(page);
  await attachScreenshot(page, testInfo, `paper-constellation-light-${testInfo.project.name}`, {
    locator: constellationPanel,
  });

  const darkPage = await context.newPage();
  try {
    const darkRuntimeErrors = collectRuntimeErrors(darkPage);
    const darkView = await openConstellation(darkPage, "dark");
    await stabilizeVisuals(darkPage);
    await attachScreenshot(darkPage, testInfo, `paper-constellation-dark-${testInfo.project.name}`, {
      locator: darkView.constellationPanel,
    });
    expect(darkRuntimeErrors, "dark Paper Constellation raised browser runtime errors").toEqual([]);
  } finally {
    await darkPage.close();
  }

  expect(runtimeErrors, "Paper Constellation raised browser runtime errors").toEqual([]);
});

async function chooseCoastalMode(page, mode) {
  const root = page.locator("html");
  if ((await root.getAttribute("data-theme-mode")) !== mode) {
    await page.locator("#theme-toggle").click();
    await page.locator(`#theme-menu [data-theme-mode-option="${mode}"]`).click();
    await page.keyboard.press("Escape");
  }
  await expect(root).toHaveAttribute("data-theme-mode", mode);
  await page.mouse.move(0, 0);
}

test("paper labels share the map surface and thread colors stay distinct through the day", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "The desktop map overlays titles on links");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openConstellation(page, "morning");
  const map = page.locator("[data-constellation-desktop]");
  const daylight = new Set();
  for (const mode of ["morning", "noon", "afternoon", "evening"]) {
    await chooseCoastalMode(page, mode);
    const ink = await map.evaluate((surface) => {
      const sheet = getComputedStyle(surface).backgroundColor;
      const labels = [...surface.querySelectorAll(".paper-constellation-paper-copy, .paper-constellation-draft > span")];
      const mismatch = labels.filter((label) => {
        const mask = getComputedStyle(label, "::before");
        return mask.backgroundColor !== sheet || Number(mask.opacity) > 0.7;
      });
      const colors = ["design", "evaluate", "situate"].map(
        (name) => getComputedStyle(surface.querySelector(`.paper-constellation-thread-line.paper-constellation-tone-${name}`)).stroke
      );
      return { colors, count: labels.length, mismatch: mismatch.map((label) => label.textContent.trim()) };
    });
    expect(ink.count).toBeGreaterThanOrEqual(10);
    expect(ink.mismatch, mode).toEqual([]);
    expect(new Set(ink.colors).size, mode).toBe(3);
    if (mode !== "evening") daylight.add(ink.colors[0]);
  }
  expect(daylight.size).toBe(1);
  await page.evaluate(() => (document.documentElement.dataset.artStyle = "silkscreen"));
  await expect(
    map.locator(".paper-constellation-paper:not(.paper-constellation-format-short-form) .paper-constellation-paper-core").first()
  ).toHaveCSS("border-radius", "50%");
  await expect(map.locator(".paper-constellation-format-short-form .paper-constellation-paper-core").first()).toHaveCSS("border-radius", "28%");
});

function measureLinkContrast(surface, spatial) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const parseColor = (value) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "rgba(0, 0, 0, 0)";
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  };
  const resolveToken = (token) => {
    const probe = document.createElement("i");
    probe.style.color = `var(${token})`;
    surface.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  };
  const linear = (channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (color) => 0.2126 * linear(color[0]) + 0.7152 * linear(color[1]) + 0.0722 * linear(color[2]);
  const contrast = (first, second) => {
    const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (lighter + 0.05) / (darker + 0.05);
  };
  const backgrounds = (
    spatial ? [getComputedStyle(surface).backgroundColor] : [resolveToken("--global-card-bg-color"), resolveToken("--global-bg-color")]
  ).map(parseColor);
  const roles = spatial
    ? [["edge", '.space-links path:not([d=""])']]
    : [
        ["rail", "[data-constellation-mobile-rail]"],
        ["edge", "[data-constellation-mobile-edge]"],
        ["membership", "[data-constellation-mobile-membership]"],
      ];

  return roles.flatMap(([role, selector]) =>
    Array.from(surface.querySelectorAll(selector)).map((element, index) => {
      const style = getComputedStyle(element);
      const stroke = parseColor(style.stroke);
      const effectiveAlpha = (stroke[3] / 255) * Number.parseFloat(style.opacity || "1") * Number.parseFloat(style.strokeOpacity || "1");
      const ratios = backgrounds.map((background) => {
        const composited = stroke
          .slice(0, 3)
          .map((channel, channelIndex) => channel * effectiveAlpha + background[channelIndex] * (1 - effectiveAlpha));
        return contrast(composited, background);
      });
      return {
        index,
        minContrast: Math.min(...ratios),
        opacity: effectiveAlpha,
        role,
        stroke: style.stroke,
      };
    })
  );
}

test("unselected 3D links clear 3:1 as the light changes without a redraw", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "The spatial view is available on larger screens");
  const errors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openConstellation(page, "morning");
  await page.getByRole("button", { name: "3D view", exact: true }).click();
  const space = page.locator("[data-space]");
  await expect(space.locator("[data-space-id]")).toHaveCount(19);
  for (const mode of ["morning", "noon", "afternoon", "evening"]) {
    await chooseCoastalMode(page, mode);
    await expect(space).not.toHaveClass(/is-tracing/);
    for (const look of ["realistic", "cosmic", "silkscreen", "field-guide", "pencil", "thermal", "paint"]) {
      await page.evaluate((style) => (document.documentElement.dataset.artStyle = style), look);
      const links = await space.evaluate(measureLinkContrast, true);
      expect(links).toHaveLength(20);
      const faintest = Math.min(...links.map((edge) => edge.minContrast));
      expect(faintest, mode + " / " + look).toBeGreaterThanOrEqual(3);
    }
  }
  expect(errors).toEqual([]);
});

test("mobile constellation information strokes clear 3:1 in every coastal mode", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "the mobile trail exposes rails, graph edges, and secondary memberships together");

  const runtimeErrors = collectRuntimeErrors(page);
  const { constellationPanel } = await openConstellation(page, "morning");
  await expect(page.locator("[data-paper-constellation]")).toHaveClass(/paper-constellation-entered/);

  for (const mode of ["morning", "noon", "afternoon", "evening"]) {
    await chooseCoastalMode(page, mode);
    await expect
      .poll(() =>
        page
          .locator("[data-constellation-mobile-rail], [data-constellation-mobile-edge], [data-constellation-mobile-membership]")
          .evaluateAll(
            (elements) => elements.length === 3 + 20 + 7 && elements.every((element) => Number.parseFloat(getComputedStyle(element).opacity) >= 0.899)
          )
      )
      .toBe(true);

    const contrastEvidence = await page.locator("[data-constellation-mobile]").evaluate(measureLinkContrast, false);

    expect(contrastEvidence.filter((item) => item.role === "rail")).toHaveLength(3);
    expect(contrastEvidence.filter((item) => item.role === "edge")).toHaveLength(20);
    expect(contrastEvidence.filter((item) => item.role === "membership")).toHaveLength(7);
    for (const evidence of contrastEvidence) {
      expect(evidence.opacity, `${mode} ${evidence.role} ${evidence.index} has no visible composited stroke`).toBeGreaterThan(0);
      expect(
        evidence.minContrast,
        `${mode} ${evidence.role} ${evidence.index} (${evidence.stroke} at ${evidence.opacity.toFixed(3)} opacity)`
      ).toBeGreaterThanOrEqual(3);
    }
    await attachScreenshot(page, testInfo, `paper-constellation-stroke-contrast-${mode}-mobile-390`, { locator: constellationPanel });
  }

  expect(runtimeErrors, "coastal constellation contrast checks raised browser runtime errors").toEqual([]);
});

test("mobile trail recomputes at DPR2 with 200% root text reflow", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one custom DPR2 context covers the mobile breakpoint");

  const context = await browser.newContext({
    deviceScaleFactor: 2,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    viewport: { width: 720, height: 1000 },
  });
  const page = await context.newPage();
  const runtimeErrors = collectRuntimeErrors(page);

  const readGeometry = () =>
    page.locator("[data-constellation-mobile]").evaluate((surface) => {
      const paths = (selector) =>
        Array.from(surface.querySelectorAll(selector)).map((path) => ({
          d: path.getAttribute("d") || "",
          length: path.getTotalLength(),
        }));
      const graph = surface.querySelector("[data-constellation-mobile-graph]");
      const trail = surface.querySelector("[data-constellation-mobile-trail]");
      const trailRect = trail.getBoundingClientRect();
      const viewBox = graph.viewBox.baseVal;

      return {
        copyWidths: Array.from(surface.querySelectorAll(".paper-constellation-mobile-copy")).map((copy) => copy.getBoundingClientRect().width),
        edgePaths: paths("[data-constellation-mobile-edge]"),
        futureCount: surface.querySelectorAll("[data-constellation-future]").length,
        futureControlCount: surface.querySelectorAll(
          "[data-constellation-future] a, [data-constellation-future] button, [data-constellation-future] [tabindex]"
        ).length,
        graphFitsTrail: Math.abs(viewBox.width - trailRect.width) <= 1 && Math.abs(viewBox.height - trailRect.height) <= 1,
        membershipPaths: paths("[data-constellation-mobile-membership]"),
        paperTargets: Array.from(surface.querySelectorAll("[data-constellation-paper]")).map((button) => {
          const rect = button.getBoundingClientRect();
          return { height: rect.height, width: rect.width };
        }),
        railPaths: paths("[data-constellation-mobile-rail]"),
      };
    });

  const pathsAreReady = (state) =>
    state.graphFitsTrail &&
    state.railPaths.length === 3 &&
    state.edgePaths.length === 20 &&
    state.membershipPaths.length === 7 &&
    [...state.railPaths, ...state.edgePaths, ...state.membershipPaths].every((path) => path.d.startsWith("M ") && path.length > 1);

  try {
    const { constellationPanel } = await openConstellation(page, "light");
    const mobileSurface = page.locator("[data-constellation-mobile]");

    await expect(mobileSurface).toBeVisible();
    await expect(page.locator("[data-constellation-desktop]")).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.devicePixelRatio)).toBe(2);
    await expect.poll(async () => pathsAreReady(await readGeometry())).toBe(true);

    const initialGeometry = await readGeometry();

    // Change the settled layout so ResizeObserver must redraw paths from the
    // newly measured anchors rather than merely validating initial geometry.
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect.poll(() => page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize))).toBe(32);
    await expect
      .poll(async () => {
        const current = await readGeometry();
        return pathsAreReady(current) && current.edgePaths.some((path, index) => path.d !== initialGeometry.edgePaths[index]?.d);
      })
      .toBe(true);

    const zoomedGeometry = await readGeometry();
    expect(zoomedGeometry.paperTargets).toHaveLength(7);
    expect(zoomedGeometry.paperTargets.every((target) => target.height >= 44)).toBe(true);
    expect(zoomedGeometry.copyWidths).toHaveLength(7);
    expect(zoomedGeometry.copyWidths.every((width) => width >= 220)).toBe(true);
    expect(zoomedGeometry.futureCount).toBe(9);
    expect(zoomedGeometry.futureControlCount).toBe(9);

    const designWeaverRow = mobileSurface.locator('[data-constellation-mobile-paper-row][data-constellation-node-id="tao2024designweaver"]');
    const designWeaver = designWeaverRow.locator("[data-constellation-paper]");

    await designWeaver.focus();
    await expect(designWeaver).toBeFocused();
    await designWeaver.press("Enter");
    await expect(page.locator('[data-constellation-detail-paper="tao2024designweaver"]')).toBeVisible();

    const placement = await designWeaverRow.evaluate((row) => {
      const button = row.querySelector("[data-constellation-paper]");
      const detail = row.querySelector("[data-constellation-detail]");
      const slot = row.querySelector("[data-constellation-detail-slot]");
      const buttonRect = button.getBoundingClientRect();
      const detailRect = detail.getBoundingClientRect();

      return {
        buttonBottom: buttonRect.bottom,
        detailInSelectedSlot: detail.parentElement === slot,
        panelTop: detailRect.top,
      };
    });
    expect(placement.detailInSelectedSlot).toBe(true);
    expect(placement.panelTop).toBeGreaterThanOrEqual(placement.buttonBottom - 1);
    expect(placement.panelTop - placement.buttonBottom).toBeLessThanOrEqual(2);
    await expect.poll(async () => pathsAreReady(await readGeometry())).toBe(true);

    const visibleDetailTargetHeights = await page
      .locator("[data-constellation-detail] a, [data-constellation-detail] button")
      .evaluateAll((elements) =>
        elements.filter((element) => element.getClientRects().length > 0).map((element) => element.getBoundingClientRect().height)
      );
    expect(visibleDetailTargetHeights.length).toBeGreaterThan(0);
    expect(visibleDetailTargetHeights.every((height) => height >= 44)).toBe(true);

    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      const body = document.body;
      const surface = document.querySelector("[data-constellation-mobile]");
      const trail = document.querySelector("[data-constellation-mobile-trail]");
      const visibleControls = Array.from(surface.querySelectorAll("a, button")).filter((control) => control.getClientRects().length > 0);

      return {
        clippedCopies: Array.from(surface.querySelectorAll(".paper-constellation-mobile-copy")).filter(
          (copy) => copy.scrollWidth > copy.clientWidth + 1
        ).length,
        documentOverflow: Math.max(root.scrollWidth, body.scrollWidth) - root.clientWidth,
        outOfBoundsControls: visibleControls.filter((control) => {
          const rect = control.getBoundingClientRect();
          return rect.left < -1 || rect.right > root.clientWidth + 1;
        }).length,
        surfaceOverflow: surface.scrollWidth - surface.clientWidth,
        trailOverflow: trail.scrollWidth - trail.clientWidth,
      };
    });
    expect(overflow.documentOverflow).toBeLessThanOrEqual(1);
    expect(overflow.surfaceOverflow).toBeLessThanOrEqual(1);
    expect(overflow.trailOverflow).toBeLessThanOrEqual(1);
    expect(overflow.clippedCopies).toBe(0);
    expect(overflow.outOfBoundsControls).toBe(0);

    await stabilizeVisuals(page);
    await attachScreenshot(page, testInfo, "paper-constellation-dpr2-root-text-200", {
      locator: constellationPanel,
    });

    await page.keyboard.press("Escape");
    await expect(page.locator('[data-constellation-detail-paper="tao2024designweaver"]')).toBeHidden();
    await expect(designWeaver).toBeFocused();
    await expect
      .poll(() =>
        page.locator("[data-constellation-detail]").evaluate((panel) => panel.parentElement?.hasAttribute("data-constellation-detail-dock"))
      )
      .toBe(true);
    await expect.poll(async () => pathsAreReady(await readGeometry())).toBe(true);

    expect(runtimeErrors, "DPR2 and 200% root-text constellation raised runtime errors").toEqual([]);
  } finally {
    await context.close();
  }
});

test("Paper List is the complete no-JavaScript publication view", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one browser verifies the deterministic no-JavaScript contract");

  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 1000 } });
  const page = await context.newPage();
  try {
    await page.goto(PUBLICATIONS_URL, { waitUntil: "networkidle" });
    await expect(page.locator("[data-publication-view-switcher]")).toBeHidden();
    await expect(page.locator('[data-publication-view-panel="list"]')).toBeVisible();
    await expect(page.locator('[data-publication-view-panel="constellation"]')).toBeHidden();
    await expect(page.locator(".publications ol.bibliography > li")).toHaveCount(7);
    await expect(page.locator(".publications")).toContainText("DesignWeaver");
    await expect(page.locator(".publications")).toContainText("Physion");
  } finally {
    await context.close();
  }
});

test("reduced motion reveals the settled constellation without transitional state", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "desktop and mobile verify the reduced-motion state");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await openConstellation(page, "light");
  await expect(page.locator("[data-paper-constellation]")).toHaveClass(/paper-constellation-entered/);
  const viewportWidth = page.viewportSize()?.width || 1440;
  const activeSurface = viewportWidth <= 820 ? page.locator("[data-constellation-mobile]") : page.locator("[data-constellation-desktop]");
  const motionState = await activeSurface.evaluate((map) => {
    const node = map.querySelector(".paper-constellation-node-position, .paper-constellation-mobile-paper-row");
    const edge = map.querySelector(".paper-constellation-edge");
    const membership = map.querySelector(".paper-constellation-mobile-membership");
    return {
      edgeOpacity: Number.parseFloat(getComputedStyle(edge).opacity),
      edgeTransition: getComputedStyle(edge).transitionDuration,
      nodeOpacity: Number.parseFloat(getComputedStyle(node).opacity),
      nodeTransition: getComputedStyle(node).transitionDuration,
      membershipTransition: membership ? getComputedStyle(membership).transitionDuration : "0s",
    };
  });
  expect(motionState.nodeOpacity).toBe(1);
  expect(motionState.edgeOpacity).toBeGreaterThan(0);
  expect(motionState.nodeTransition).toBe("0s");
  expect(motionState.edgeTransition).toBe("0s");
  expect(motionState.membershipTransition).toBe("0s");
});

async function expectFittedTeaser(image) {
  const frame = await image.evaluate(async (el) => {
    await el.decode();
    const css = getComputedStyle(el);
    const inset = parseFloat(css.paddingLeft);
    const w = el.clientWidth - 2 * inset;
    const h = el.clientHeight - 2 * inset;
    const radius = parseFloat(css.borderTopLeftRadius);
    return {
      radius,
      inset,
      // A rounded box with a smaller, square-cornered image inside it
      // will have a different aspect ratio from the original artwork.
      gap: Math.abs(h - (w * el.naturalHeight) / el.naturalWidth),
    };
  });
  expect(frame.gap).toBeLessThan(1);
  expect(frame.radius).toBeGreaterThan(0);
  expect(frame.inset).toBeGreaterThanOrEqual(frame.radius * (1 - Math.SQRT1_2));
  return frame.radius;
}

test("semantic zoom on a paper reveals its figure and context without navigating", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Desktop map");
  await openConstellation(page);
  const map = page.locator("[data-constellation-desktop]");
  const button = map.locator('[data-publication-key="tao2024designweaver"]');
  const image = button.locator(".constellation-figure");
  const url = page.url();
  await button.dblclick();
  await expect(image).toBeVisible();
  await image.evaluate((el) => el.decode());
  await expect(map.locator(".constellation-relation")).toHaveCount(3);
  await expect(map.locator(".constellation-relation").filter({ hasText: "Shared question" })).toHaveCount(2);
  await button.press("-");
  await expect(image).toHaveCount(0);
  await button.press("=");
  await expect(image).toBeVisible();
  await map.locator(".constellation-lens:visible").click();
  await expect(image).toHaveCount(0);
  await button.dispatchEvent("wheel", { deltaY: -35 });
  await expect(image).toBeVisible();
  await button.dispatchEvent("wheel", { deltaY: 35 });
  await expect(image).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  expect(page.url()).toBe(url);
  await page.keyboard.press("Escape");
  await expect(map.locator(".constellation-lens:visible")).toHaveCount(0);
  await page.setViewportSize({ width: 850, height: 1000 });
  for (const paper of await map.locator("[data-constellation-paper]").all()) {
    await paper.press("=");
    const preview = paper.locator(".constellation-figure");
    await expectFittedTeaser(preview);
    await expect(map.locator('.constellation-lens[aria-pressed="true"]')).toHaveCount(1);
    const safe = await preview.evaluate((el) => {
      const root = el.closest("[data-constellation-desktop]");
      const box = root.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const peers = root.querySelectorAll(".paper-constellation-paper-copy,.constellation-relation,.paper-constellation-future-mark");
      return (
        r.width > 100 &&
        r.width < box.width / 3 &&
        root.querySelector(".constellation-lens[aria-pressed=true]").getBoundingClientRect().left >= r.right + 4 &&
        r.top >= box.top &&
        r.bottom <= box.bottom &&
        r.left >= box.left &&
        r.right <= box.right &&
        Array.from(peers).every((peer) => {
          const p = peer.getBoundingClientRect();
          return !p.width || p.left >= r.right || p.right <= r.left || p.top >= r.bottom || p.bottom <= r.top;
        })
      );
    });
    expect(safe, await paper.getAttribute("data-publication-key")).toBe(true);
    await page.keyboard.press("Escape");
  }
});

test("3D traces a thread without hiding or moving other papers", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "Rotates the desktop view and returns to the phone trail");
  const modules = [];
  page.on("request", (r) => {
    if (r.url().includes("constellation-space.mjs")) modules.push(r.url());
  });
  await openConstellation(page);
  expect(modules).toHaveLength(0);
  const url = page.url(),
    space = page.locator("[data-space]"),
    card = page.locator("[data-constellation-detail-dock] [data-space-card]");
  await page.getByRole("button", { name: "3D view" }).press("Enter");
  await expect(space).toBeVisible();
  await expect(space.locator("[data-space-id]")).toHaveCount(19);
  await expect(space.locator("path.space-bundle")).toHaveCount(2);
  await expect(page.locator("#paper-constellation-future-note")).toContainText("research thread");
  await expect(space.locator("path.space-bundle").first()).not.toHaveCSS("fill", "none");
  await expect(space.locator("path.space-bundle").first()).not.toHaveCSS("stroke-dasharray", "none");
  expect(modules).toHaveLength(1);
  const unknowns = space.locator('[data-space-id^="future-"]');
  await expect(unknowns).toHaveText(Array(9).fill("?"));
  const origin = space.locator('[data-space-id="future-major-01"]');
  await origin.focus();
  const branches = space.locator('path[stroke-width="2"]:not([d=""])');
  await expect(branches).toHaveCount(5);
  await expect(origin).toHaveAttribute("aria-description", /DesignWeaver/);
  await expect(space.locator('[data-space-id="bear2021physion"]')).toHaveClass(/space-muted/);
  const positions = () =>
    space.locator("[data-space-id]").evaluateAll((buttons) => buttons.map((b) => [b.dataset.spaceId, b.style.left, b.style.top]));
  const original = await positions();
  const muted = space.locator(".space-muted");
  const physion = space.locator('[data-space-id="bear2021physion"]');
  const allPoints = space.locator("[data-space-id]:visible");
  await origin.press("Enter");
  await expect(allPoints).toHaveCount(19);
  expect(await positions()).toEqual(original);
  await expect(physion).toHaveClass(/space-muted/);
  await expect(space.locator("polygon")).toBeVisible();
  await expect(space.locator("path.space-bundle")).toHaveCount(2);
  const surface = await space.boundingBox();
  expect((await card.boundingBox()).x).toBeGreaterThanOrEqual(surface.x + surface.width);
  await expect(card).toContainText("Work in progress");
  await expect(card).not.toContainText(/Question \d|Draws on|Leads to|Research emphasis/);
  await expect(card).toContainText("DesignWeaver");
  await expect(branches).toHaveCount(5);
  await expect(physion).toHaveCSS("opacity", "0.26");
  await expect(space.locator(".space-percent")).toHaveText(["66%", "25%", "9%"]);
  await expect(space.locator('[data-space-id="tao2024designweaver"]')).toBeVisible();
  await physion.hover();
  await expect(physion).not.toHaveClass(/space-muted/);
  await expect(card).toContainText("Work in progress");
  await space.hover({ position: { x: 14, y: 14 } });
  await expect(physion).toHaveClass(/space-muted/);
  await expect(branches).toHaveCount(5);
  await physion.click();
  await expect(card.locator("h3")).toHaveText("Physion");
  await expect(origin).toHaveClass(/space-muted/);
  await expectFittedTeaser(card.locator("img"));
  await expect(allPoints).toHaveCount(19);
  expect(await positions()).toEqual(original);
  await card.getByRole("link").first().press("Escape");
  await expect(physion).toBeFocused();
  await expect(muted).toHaveCount(0);
  await expect(card).toBeHidden();
  await origin.click();
  await space.click({ position: { x: 14, y: 14 } });
  await expect(card).toBeHidden();
  await expect(muted).toHaveCount(0);
  expect(new Set(await unknowns.evaluateAll((ns) => ns.map((n) => n.getAttribute("aria-label")))).size).toBe(9);
  await page.evaluate(() => document.fonts.ready);
  await page.setViewportSize({ width: 850, height: 950 });
  const totals = page.locator("[data-publication-sidebar] .scholar-lens-stats");
  expect(await totals.evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length)).toBe(2);
  await expect(space.getByRole("slider")).toHaveCount(0);
  await expect(page.locator(".paper-constellation-legend-halo")).toBeVisible();
  const haloSizes = await space.evaluate((surface) => {
    const bands = [];
    for (const paper of document.querySelectorAll("[data-constellation-desktop] [data-constellation-paper]")) {
      const mark = surface.querySelector('[data-space-id="' + paper.dataset.publicationKey + '"] i');
      const band = paper.className.match(/paper-constellation-citation-(\w+)/)[1];
      const ring = getComputedStyle(mark, "::after");
      bands.push([band, mark.dataset.citationBand || "none", parseFloat(ring.borderLeftWidth)]);
    }
    return bands;
  });
  expect(haloSizes).toHaveLength(7);
  for (const [band, actual, width] of haloSizes) {
    expect(actual).toBe(band);
    expect(width).toBe({ none: 0, low: 2, medium: 3, high: 4 }[band]);
  }
  const reset = space.locator("[data-space-reset]");
  await expect(reset).toBeHidden();
  await space.press("ArrowRight");
  await space.press("ArrowUp");
  await expect(space.locator("[data-orbit-status]")).toHaveText("1° rotation, 18° tilt");
  await reset.click();
  await expect(space).toBeFocused();
  await expect(reset).toBeHidden();
  // One-degree steps should move the projection continuously even when papers pass each other.
  const sweep = await space.evaluate(async (el) => {
    const points = () => Array.from(el.querySelectorAll("[data-space-id]"), (n) => n.getBoundingClientRect());
    const floor = el.querySelector("polygon");
    const marks = Array.from(el.querySelectorAll("[data-space-id] i"));
    const outlines = Array.from(el.querySelectorAll(".space-bundle"));
    const ids = [".paper-constellation-design-family", ".paper-constellation-family"].map(
      (selector) => new Set(document.querySelector(selector).dataset.traceGroup.split(" "))
    );
    const misses = [],
      merged = [];
    // The marker centres can all be correct while the two envelopes overlap
    // between them. Check the actual paths, even when a turn softens the fill.
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(el.clientWidth / 2);
    canvas.height = Math.ceil(el.clientHeight / 2);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.scale(0.5, 0.5);
    function checkThreads(degree) {
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      ctx.globalCompositeOperation = "source-over";
      ctx.fill(new Path2D(outlines[0].getAttribute("d")), "evenodd");
      ctx.globalCompositeOperation = "source-in";
      ctx.fill(new Path2D(outlines[1].getAttribute("d")), "evenodd");
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 127) {
          merged.push(degree);
          break;
        }
      }
      const origin = el.querySelector("svg").getBoundingClientRect();
      for (const mark of marks) {
        const { x, y, width, height } = mark.getBoundingClientRect();
        const center = new DOMPoint(x + width / 2 - origin.x, y + height / 2 - origin.y);
        const id = mark.parentElement.dataset.spaceId;
        outlines.forEach((outline, i) => {
          if (outline.isPointInFill(center) !== ids[i].has(id)) misses.push({ degree, id, i });
        });
      }
    }
    checkThreads(0);
    const before = floor.getAttribute("points");
    const origin = points();
    let turned = false;
    let prev = origin,
      peak = 0,
      overlaps = 0;
    for (let i = 1; i <= 360; i++) {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
      await new Promise(requestAnimationFrame);
      const now = points();
      if (i % 10 === 0) checkThreads(i);
      if (i === 90) turned = floor.getAttribute("points") !== before;
      now.forEach((a, j) => {
        peak = Math.max(peak, Math.hypot(a.x - prev[j].x, a.y - prev[j].y));
        for (const b of now.slice(0, j))
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) overlaps++;
      });
      prev = now;
    }
    // The keyboard debounce starts a final layout, then the browser glides
    // the labels into that layout. Sample the completed turn even on a busy GPU.
    const deadline = performance.now() + 2000;
    while (!el.querySelector("svg .is-settling")) {
      if (performance.now() > deadline) throw new Error("The full turn never settled");
      await new Promise(requestAnimationFrame);
    }
    await Promise.all(Array.from(el.querySelectorAll("[data-space-id]")).flatMap((mark) => mark.getAnimations().map((a) => a.finished)));
    const drift = Math.max(...points().map((p, i) => Math.hypot(p.x - origin[i].x, p.y - origin[i].y)));
    return { peak, overlaps, drift, misses, merged, stable: turned && floor === el.querySelector("polygon") };
  });
  expect(sweep.stable).toBe(true);
  expect(sweep.misses).toEqual([]);
  expect(sweep.merged).toEqual([]);
  for (const path of await space.locator("path.space-bundle").all()) await expect(path).toHaveCSS("opacity", "1");
  expect(sweep.drift).toBeLessThan(1);
  expect(sweep.peak).toBeLessThan(12);
  expect(sweep.overlaps).toBe(0);
  const collisions = await space.evaluate(async (el) => {
    const bad = [];
    const press = (key) => el.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey: true }));
    for (const angle of [90, -90, 0]) {
      press("Home");
      for (let step = 0; step < Math.abs(angle); step += 10) press(angle < 0 ? "ArrowLeft" : "ArrowRight");
      await new Promise((r) => requestAnimationFrame(r));
      const boxes = Array.from(el.querySelectorAll("[data-space-id]"), (b) => b.getBoundingClientRect());
      for (const [i, x] of boxes.entries())
        for (const y of boxes.slice(i + 1)) {
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push(angle);
        }
    }
    return bad;
  });
  expect(collisions).toEqual([]);
  await space.locator('[data-space-id="workshop"]').press("Enter");
  await expect(allPoints).toHaveCount(19);
  await expect(muted).toHaveCount(6);
  await expect(branches).toHaveCount(12);
  // Let the floor projection show position, but meet the visible workshop
  // diamond even if it had to move clear of another label.
  const miss = await space.evaluate((el) => {
    const mark = el.querySelector(".diamond").getBoundingClientRect();
    const svg = el.querySelector("svg").getBoundingClientRect();
    return Math.max(
      ...Array.from(el.querySelectorAll('path[stroke-width="2"]:not([d=""])'), (path) => {
        const p = path.getPointAtLength(path.getTotalLength());
        return Math.hypot(p.x + svg.x - mark.x - mark.width / 2, p.y + svg.y - mark.y - mark.height / 2);
      })
    );
  });
  expect(miss).toBeLessThan(1);
  const eventSite = card.getByRole("link", { name: /Workshop site/ });
  await expect(eventSite).toHaveAttribute("href", "https://chiaicreativity.github.io/workshop/");
  await expect(eventSite).toHaveAttribute("rel", "noopener noreferrer");
  await page.keyboard.press("Escape");
  await space.locator('[data-space-id="future-minor-07"]').press("Enter");
  await expect(card).toContainText("What Happened and Why?");
  await expect(card.locator("a,img")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await space.locator('[data-space-id="future-minor-02"]').press("Enter");
  await expect(card).toContainText("Proactive feedback");
  await expect(card).toContainText("What Happened and Why?");
  await expect(space.locator(".space-bundle")).toHaveCount(2);
  const activeLines = await branches.count();
  const camera = space.locator("polygon");
  const home = await camera.getAttribute("points");
  await space.scrollIntoViewIfNeeded();
  const bounds = await space.boundingBox();
  await page.mouse.move(bounds.x + 15, bounds.y + 80);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 205, bounds.y + 390, { steps: 9 });
  await expect(camera).not.toHaveAttribute("points", home);
  await expect(branches).toHaveCount(activeLines);
  await expect(physion).toHaveClass(/space-muted/);
  await page.mouse.up();
  await expect(allPoints).toHaveCount(19);
  await reset.click();
  await expect(camera).toHaveAttribute("points", home);
  await expect(card).toBeVisible();
  await expect(branches).toHaveCount(activeLines);
  await page.keyboard.press("Escape");
  const focus = space.locator('[data-space-id="future-minor-03"]');
  await focus.press("Enter");
  await expect(card).toContainText("DesignWeaver");
  await expect(card.locator("a,img")).toHaveCount(0);
  await expect(allPoints).toHaveCount(19);
  const seen = await space.locator("[data-space-id]:visible:not(.space-muted)").evaluateAll((ns) => ns.map((n) => n.dataset.spaceId).sort());
  expect(seen).toEqual([
    "draft-1",
    "draft-2",
    "future-major-01",
    "future-major-02",
    "future-minor-02",
    "future-minor-03",
    "future-minor-04",
    "han2027proactive",
    "tao2024designweaver",
    "tao2026whw",
  ]);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(focus).toBeFocused();
  await space.locator('[data-space-id="tao2024designweaver"]').click();
  await expectFittedTeaser(card.locator("img"));
  await expect(space.locator(".space-percent")).toHaveText(["78%", "18%", "4%"]);
  // None of DesignWeaver's five highlighted links should appear to
  // connect to an unrelated marker at the default viewing angle.
  const falseLinks = await space.evaluate((el) => {
    const svg = el.querySelector("svg").getBoundingClientRect();
    const others = Array.from(el.querySelectorAll(".space-muted i"), (node) => node.getBoundingClientRect());
    return Array.from(el.querySelectorAll('path[stroke-width="2"]:not([d=""])')).filter((path) => {
      const length = path.getTotalLength();
      for (let s = 0; s <= length; s += 3) {
        const p = path.getPointAtLength(s);
        if (others.some((r) => Math.hypot(p.x + svg.left - r.left - r.width / 2, p.y + svg.top - r.top - r.height / 2) < 14)) return true;
      }
      return false;
    }).length;
  });
  expect(falseLinks).toBe(0);
  await expect(card.getByRole("link", { name: "PDF" })).toBeVisible();
  await card.getByRole("button", { name: "Close card" }).click();
  await expect(card).toBeHidden();
  expect(page.url()).toBe(url);
  await origin.press("Enter");
  await page.locator("[data-space-mode] button").first().click();
  await expect(card).toBeHidden();
  await page.getByRole("button", { name: "3D view" }).click();
  await expect(muted).toHaveCount(0);
  await origin.press("Enter");
  await expect(card).toBeVisible();
  await page.locator('[data-publication-view-button="list"]').click();
  await expect(card).toBeHidden();
  await page.locator('[data-publication-view-button="constellation"]').click();
  await expect(muted).toHaveCount(0);
  await origin.press("Enter");
  await expect(card).toBeVisible();
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(card).toBeHidden();
  await expect(space).toBeHidden();
  await expect(page.locator("[data-constellation-mobile]")).toBeVisible();
});
