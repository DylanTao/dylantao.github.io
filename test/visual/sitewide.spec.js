const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");
const { attachScreenshot, collectRuntimeErrors, preparePage, screenshotDiffRatio, stabilizeVisuals } = require("./helpers");
const { ALL_SITEWIDE_ROUTES, SITEWIDE_ROUTES, publicRouteUrl } = require("./public-routes");

test("image libraries follow the rendered previews and gallery options", async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "The same HTML is served at every width.");
  // Inspect the document itself. Visual captures stub external scripts.
  for (const path of ["/projects/", "/publications/", "/", "/blog/2024/image-gallery/"]) {
    const response = await request.get(publicRouteUrl(path));
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((match) => new URL(match[1], response.url()).pathname);
    const loads = (name) => scripts.some((src) => src.endsWith("/" + name));
    for (const script of ["masonry.pkgd.min.js", "imagesloaded.pkgd.min.js", "masonry.js"]) {
      expect(loads(script), path + " " + script).toBe(false);
    }
    const hasPreviews = path === "/" || path === "/publications/";
    expect(/<img\b[^>]*\bdata-zoomable\b/i.test(html), path).toBe(hasPreviews);
    if (path !== "/blog/2024/image-gallery/") expect(loads("medium-zoom.min.js"), path).toBe(hasPreviews);
    expect(loads("zoom.js"), path).toBe(loads("medium-zoom.min.js"));
    expect(loads("spotlight.bundle.min.js"), path).toBe(path === "/blog/2024/image-gallery/");
  }
});

test("preview keys remember Escape through opening and return focus to the figure", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "Two widths cover the figure and paper controls.");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  // The CDN is stubbed in CI. Let the real plugin attach to a single picture
  // and hold the transition open until the test sends its completion event.
  await page.addInitScript(() => {
    window.mediumZoom = (selector) => {
      const image = document.querySelector(selector);
      image.classList.add("medium-zoom-image");
      image.addEventListener("click", () => {
        const overlay = document.createElement("div");
        overlay.className = "medium-zoom-overlay";
        const zoom = {
          close() {
            overlay.remove();
            image.dispatchEvent(new CustomEvent("medium-zoom:closed"));
          },
        };
        image.dispatchEvent(new CustomEvent("medium-zoom:open", { detail: { zoom } }));
        document.body.append(overlay);
      });
    };
  });
  await page.goto(publicRouteUrl("/publications/"), { waitUntil: "load" });
  const preview = page.locator("img[data-zoomable].medium-zoom-image");
  const overlay = page.locator(".medium-zoom-overlay");
  const finish = () => preview.evaluate((image) => image.dispatchEvent(new CustomEvent("medium-zoom:opened")));
  await expect(preview).toHaveAccessibleName(/^Enlarge /);
  await expect(page.locator("img[data-zoomable]:not(.medium-zoom-image)[tabindex]")).toHaveCount(0);
  await preview.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(preview).toBeFocused();
  await expect(preview).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(overlay).toHaveCount(1);
  await finish();
  await expect(overlay).toHaveCount(0);
  await expect(preview).toBeFocused();
  await page.keyboard.press("Space");
  await finish();
  await expect(overlay).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(overlay).toHaveCount(0);
  await expect(preview).toBeFocused();
  expect(errors).toEqual([]);
});

test("the coastal portfolio opens at a chapter and prints both halves from that first visit", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    window.print = () => {
      window.printedPlates = [...document.querySelectorAll("#folio .spread img")].filter((img) => img.complete && img.naturalWidth > 0).length;
    };
  });
  await page.goto(publicRouteUrl("/projects/house-in-the-cliff/portfolio/") + "#light", { waitUntil: "domcontentloaded" });
  const spread = page.locator("#folio .spread:visible");
  await expect(spread).toHaveId("light");
  // The rendered scene plates and the drawings share the same in-place viewer.
  await expect(page.locator("#folio .inspect")).toHaveCount(36);
  const plate = spread.locator(".inspect").first();
  await plate.click();
  const viewer = page.getByRole("dialog");
  await expect(viewer).toBeVisible();
  await expect(viewer.locator("img")).toHaveAttribute("src", /coastal-book\/paper\.svg$/);
  await expect(viewer.locator("[data-save][download]")).toHaveAttribute("href", /coastal-book\/paper\.svg$/);
  await viewer.locator("img").click();
  await expect(viewer.locator(".drawing-paper")).toHaveClass(/detail/);
  await viewer.getByRole("button", { name: "Close" }).click();
  await expect(plate).toBeFocused();
  await expect(page).toHaveURL(/#light$/);
  await page.getByRole("button", { name: "Print" }).click();
  // A cold print fetches and decodes the original artwork on every hidden leaf.
  await expect.poll(() => page.evaluate(() => window.printedPlates), { timeout: 45000 }).toBe(36);
  await expect(page.locator("[data-print-status]")).toBeEmpty();
  await page.emulateMedia({ media: "print" });
  await expect(spread).toHaveCount(19);
  await page.emulateMedia({ media: "screen" });
  await expect(spread).toHaveId("light");
  await page.keyboard.press("ArrowLeft");
  await expect(spread).toHaveId("tea");
  await spread.locator(".inspect:visible").first().click();
  await expect(viewer.locator("img")).toHaveAttribute("src", /coastal-book\/(?:afternoon|lantern)\.webp$/);
  await page.keyboard.press("Escape");
  await expect(spread).toHaveId("tea");
  await page.getByRole("link", { name: "Contents", exact: true }).click();
  await expect(page.locator(".index h3")).toHaveText(["Architecture", "Graphics"]);
  await page.locator('.entry[href="#stair"]').click();
  await expect(spread).toHaveId("stair");
  await expect(page.locator("#folio blockquote")).toHaveCount(1);
  const stairQuote = spread.locator(".recto blockquote");
  await expect(stairQuote).toBeVisible();
  await expect(stairQuote.locator("p")).toHaveText("“Too closed here, feel very hard to breathe and too compressed spatially and ugly.”");
  await expect(stairQuote.locator("footer")).toHaveText("Sirui, on the clifftop stair, December 6, 2026");
  await expect(spread.locator(".recto figure")).toBeVisible();
  await page.getByRole("link", { name: "Contents", exact: true }).click();
  await page.locator('.entry[href="#plans"]').click();
  await expect(spread).toHaveId("plans");
  await expect(page).toHaveURL(/#plans$/);
  await expect(page.locator(".turn")).toHaveCount(0);
  await expect(spread.locator("img")).toHaveCount(2);
  const narrow = await page.evaluate(() => matchMedia("(max-width: 850px), (max-height: 620px)").matches);
  await expect(spread.locator(".leaf:visible")).toHaveCount(narrow ? 1 : 2);
  await expect(page.locator(".chapter-rail-link[aria-current]")).toHaveAttribute("href", "#plans");
  await expect(page.locator("#chapters")).toBeHidden();
  if (narrow) {
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(/#plans-facing$/);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(spread.locator(".verso")).toBeVisible();
    await expect(spread.locator(".recto")).toBeHidden();
    await page.keyboard.press("ArrowRight");
  } else {
    await page.locator(".jump").click();
    await expect(page.locator('.chapter-rail-link[href="#plans"]')).toBeFocused();
    await page.locator('.chapter-rail-link[href="#section"]').click();
    await expect(page.locator("#chapters")).toBeHidden();
  }
  await expect(spread).toHaveId("section");
  await expect(spread.locator("figure:visible")).toHaveCount(narrow ? 1 : 2);
  await spread.locator(".inspect").first().click();
  const drawing = page.getByRole("dialog");
  await expect(drawing).toBeVisible();
  await expect(drawing.locator("img")).toHaveAttribute("src", /coastal-book\/section\.svg$/);
  await drawing.locator("[data-detail]").click();
  await expect(drawing.locator("[data-detail]")).toHaveText("Fit");
  expect(await drawing.locator(".drawing-paper").evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(drawing).toBeHidden();
  await expect(spread).toHaveId("section");
  await page.locator('[data-step="1"]').click();
  await expect(spread).toHaveId("setback");
  await expect(spread.locator("figcaption")).toHaveCount(2);
  await page.locator('[data-step="-1"]').click();
  await expect(spread).toHaveId("section");
  await page.keyboard.press("End");
  await expect(spread).toHaveId("twilight");
  await expect(spread.locator("figure:visible")).toHaveCount(narrow ? 1 : 2);
  await expect(page.locator('[data-step="1"]')).toBeDisabled();
  await page.keyboard.press("Home");
  await expect(spread).toHaveId("contents");
  await page.locator('.index .entry[href="#gym"]').click();
  await expect(spread).toHaveId("gym");
  await expect(spread.locator(".recto img")).toHaveAttribute("src", /coastal-book\/gym-rack\.webp$/);
  if (narrow) await page.keyboard.press("ArrowRight");
  await expect(spread.locator(".verso img")).toHaveAttribute("src", /coastal-book\/gym-garden\.webp$/);
  const review = spread.getByRole("link", { name: "Gym design review (PDF)" });
  await expect(review).toBeVisible();
  await expect(review).toHaveAttribute("href", /\/assets\/pdf\/coastal-gym-review\.pdf$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(errors).toEqual([]);
});

test("search stays above the page, fits a short phone viewport and returns focus", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390" && testInfo.project.name !== "desktop-1440");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/blog/2026/build-your-portfolio-website/"), { waitUntil: "domcontentloaded" });
  const opener = page.locator("#search-toggle");
  const dialog = page.getByRole("dialog", { name: "Search site" });
  const input = dialog.getByRole("textbox", { name: "Search site" });
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  const url = page.url();
  await page.waitForFunction(() => typeof document.querySelector("ninja-keys")?.open === "function");
  await page.locator("ninja-keys").evaluate((palette) => {
    const open = palette.open.bind(palette);
    palette.opens = 0;
    palette.open = (...args) => {
      palette.opens++;
      return open(...args);
    };
  });
  await opener.click();
  await expect(input).toBeFocused();
  expect(await dialog.evaluate((element) => element.matches(":modal"))).toBe(true);
  expect(await dialog.locator("ninja-keys").evaluate((palette) => palette.opens)).toBe(1);
  await input.fill("cliff");
  await expect(dialog.locator(".search-modal-footer")).toContainText(/\d+ results/);
  const title = dialog.locator("ninja-action .ninja-title").first();
  await expect(title).toHaveText("The House in the Cliff");
  await input.dispatchEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, isComposing: true, composed: true, bubbles: true });
  await expect(input).toBeFocused();
  await page.keyboard.press("ArrowDown");
  // The footer names the page the arrow reached. Which one ranks second changes with the writing.
  const second = (await dialog.locator("ninja-action .ninja-title").nth(1).innerText()).trim();
  expect(second).toMatch(/\S/);
  expect(second).not.toBe("The House in the Cliff");
  await expect(dialog.locator(".search-modal-footer")).toContainText(second);
  if (testInfo.project.name === "mobile-390") {
    await page.setViewportSize({ width: 390, height: 377 });
    await expect(close).toBeInViewport({ ratio: 0.99 });
    await expect(title).toBeInViewport({ ratio: 0.99 });
    await page.setViewportSize({ width: 320, height: 530 });
    await input.fill("");
    await expect(dialog.locator(".search-modal-footer")).toContainText("Try a name or topic");
    const clipped = await dialog
      .locator("ninja-action .ninja-title")
      .evaluateAll((nodes) => nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.innerText));
    expect(clipped).toEqual([]);
  }
  await input.fill("zzzzxxyyzzzzxxyy");
  await expect(dialog.locator(".search-modal-footer")).toContainText("No results");
  await input.fill("cliff");
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page).toHaveURL(url);
  await page.keyboard.press("Control+k");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

const POSTS_FOLDER = path.resolve(__dirname, "../../_posts");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// One post as the build reads it: its date (front matter, else the file name; without an offset,
// UTC, as on the CI build), the archive's month/day label, its title and the link the archive gives.
function readPost(file) {
  const name = /^(\d{4})-(\d{2})-(\d{2})-(.+)\.(?:md|markdown|html)$/.exec(file);
  if (!name) return null;
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(POSTS_FOLDER, file), "utf8"))?.[1] ?? "";
  const field = (key) => new RegExp(`^${key}:[ \\t]*(.*?)[ \\t]*$`, "m").exec(front)?.[1]?.replace(/^(["'])(.*)\1$/, "$2");
  const stamp = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?\s*(Z|[+-]\d{2}:?\d{2})?$/.exec(field("date") || "") || [
    null,
    name[1],
    name[2],
    name[3],
  ];
  const [, year, month, day, hour = 0, minute = 0, second = 0, zone] = stamp;
  const offset = zone && zone !== "Z" ? (zone[0] === "-" ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2))) : 0;
  const time = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second)) - offset * 60000;
  const date = new Date(time);
  return {
    slug: name[4],
    time,
    year: date.getUTCFullYear(),
    label: `${MONTHS[date.getUTCMonth()]} ${String(date.getUTCDate()).padStart(2, "0")}`,
    title: field("title"),
    permalink: field("permalink") || `/blog/${date.getUTCFullYear()}/${name[4]}/`,
    published: field("published") !== "false",
  };
}

// The posts of the same year written after a pinned one, newest first, as the archive lists them.
// Unpublished and future posts are left out, as the build leaves them out.
function postsNewerThan(slug) {
  const posts = fs.readdirSync(POSTS_FOLDER).map(readPost).filter(Boolean);
  const pinned = posts.find((post) => post.slug === slug);
  if (!pinned) throw new Error(`No post named ${slug} in _posts`);
  return posts
    .filter((post) => post.published && post.year === pinned.year && post.time > pinned.time && post.time <= Date.now())
    .sort((a, b) => b.time - a.time);
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const FUN_PROJECT_ROUTE_IDS = new Set([
  "project-house-in-the-cliff",
  "project-graphics-performance",
  "project-graphics-lab",
  "project-openai-build-week",
  "project-paper-constellation",
  "project-build-rhythm",
  "project-homepage-desk-scene",
  "project-pip",
  "project-la-jolla",
  "project-light-paths",
  "project-hci-spooder-man",
  "project-scholar-lens",
  "project-wall-of-rejection",
  "project-ikea-project-cards",
  "project-website-revamp",
  "project-dogtor-portal",
  "project-not-a-good-driver",
]);
// Children keep their pages (and every fun-project check) but are listed on their parent's page, not the index:
// the Graphics Lab's deck shows them as rows of its record, not as project cards.
const CHILD_PROJECT_ROUTE_IDS = new Set(["project-light-paths", "project-graphics-performance"]);
const INDEXED_FUN_PROJECT_COUNT = FUN_PROJECT_ROUTE_IDS.size - CHILD_PROJECT_ROUTE_IDS.size;

const COASTAL_THEME_MODES = [
  { mode: "morning", label: "Morning", computedTheme: "light" },
  { mode: "noon", label: "Noon", computedTheme: "light" },
  { mode: "afternoon", label: "Afternoon", computedTheme: "light" },
  { mode: "evening", label: "Evening", computedTheme: "dark" },
];

function selectedRouteThemes() {
  const value = process.env.VISUAL_THEMES?.trim();
  if (!value) return ["light", "dark"];

  const themes = [
    ...new Set(
      value
        .split(",")
        .map((theme) => theme.trim())
        .filter(Boolean)
    ),
  ];
  const unknownThemes = themes.filter((theme) => !["light", "dark"].includes(theme));
  if (unknownThemes.length > 0 || themes.length === 0) {
    throw new Error('VISUAL_THEMES must contain "light", "dark", or both.');
  }
  return themes;
}

const SITEWIDE_ROUTE_THEMES = selectedRouteThemes();

test("Silkscreen dates and the current navigation labels keep their ink", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "Full and abbreviated trail labels");
  await preparePage(page, "evening");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/cv/") + "?look=silkscreen", { waitUntil: "domcontentloaded" });
  const dates = page.locator(".cv-date-badge");
  await expect(dates.first()).toBeVisible();
  const print = await dates.evaluateAll((items) =>
    items.map((item) => {
      const style = getComputedStyle(item);
      return style.color !== style.backgroundColor;
    })
  );
  expect(print.every(Boolean)).toBe(true);
  if (testInfo.project.name === "desktop-1440") {
    const current = page.locator(".site-format-link[aria-current]:visible").first();
    await expect(current).toBeVisible();
    const fill = await current.evaluate((el) => getComputedStyle(el, "::before").backgroundColor);
    expect(fill).not.toBe("rgba(0, 0, 0, 0)");
    await expect(current).not.toHaveCSS("color", fill);
  }
  await page.goto(publicRouteUrl("/projects/") + "?look=silkscreen", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => window.SiteDecks.go("website-revamp"));
  const crumb = page.locator("[data-project-deck-trail] li[aria-current] > span");
  const label = crumb.locator("span:visible").first();
  await expect(label).toBeVisible();
  await expect(label).toHaveCSS("color", await crumb.evaluate((el) => getComputedStyle(el).color));
  await expect(label).not.toHaveCSS("color", await crumb.evaluate((el) => getComputedStyle(el).backgroundColor));
});

test("CV preserves semantic sections, native navigation and printable current text", async ({ page, browser }, testInfo) => {
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page);
  await page.goto(publicRouteUrl("/cv/"), { waitUntil: "domcontentloaded" });
  const cv = page.locator(".cv");
  await expect(cv.locator("h2.card-title").first()).toBeVisible();
  await expect(page.locator(".cv-page h1")).toHaveText("CV");
  await expect(cv.locator("h4, h5, h6")).toHaveCount(0);
  expect(await cv.locator("h3.cv-item-title").count()).toBeGreaterThan(10);
  await expect(cv.locator(".cv-entry-meta").first()).toHaveJSProperty("tagName", "P");

  const inspectSections = (root) =>
    root.evaluate(() => {
      const ids = Array.from(document.querySelectorAll("[id]"), (element) => element.id);
      const headings = Array.from(document.querySelectorAll(".cv h2.card-title"));
      const links = Array.from(document.querySelectorAll("[data-cv-section-links] a"));
      return {
        duplicateIds: ids.filter((id, index) => ids.indexOf(id) !== index),
        sectionIds: headings.map((heading) => heading.id),
        linkIds: links.map((link) => decodeURIComponent(link.hash.slice(1))),
        wrongTargets: links.filter((link) => document.getElementById(decodeURIComponent(link.hash.slice(1)))?.tagName !== "H2").length,
      };
    });
  const sections = await inspectSections(page);
  expect(sections.duplicateIds).toEqual([]);
  expect(sections.linkIds).toEqual(sections.sectionIds);
  expect(sections.wrongTargets).toBe(0);
  await expect(cv.getByRole("rowheader", { name: "Email", exact: true })).toHaveAttribute("scope", "row");
  await expect(cv.getByRole("link", { name: "s1tao@ucsd.edu", exact: true })).toHaveAttribute("href", "mailto:s1tao@ucsd.edu");
  await expect(page.getByRole("link", { name: "Open current CV PDF", exact: true })).toHaveAttribute("href", /Sirui_Tao_CV_Public\.pdf$/);

  const compactNavigation = page.viewportSize().width < 992;
  if (compactNavigation) {
    const control = page.locator("[data-cv-mobile-sections]");
    await expect(control).toHaveAttribute("data-cv-enhanced", "");
    expect(await control.evaluate((element) => getComputedStyle(element).position)).toBe("sticky");
    await page.evaluate(() => window.scrollTo({ top: 750, behavior: "instant" }));
    const controlBounds = await control.boundingBox();
    expect(controlBounds.y).toBeGreaterThanOrEqual(60);
    expect(controlBounds.y).toBeLessThan(100);
    await control.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(control).toHaveAttribute("open", "");
    await expectTouchTargets(control.locator("nav a"));
    await control.getByRole("link", { name: "Research Experience", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(control).not.toHaveAttribute("open", "");
    const research = cv.locator("#academia");
    await expect(research).toBeFocused();
    await expect(page).toHaveURL(/#academia$/);
    await expect
      .poll(() =>
        research.evaluate(async (heading) => {
          const startY = window.scrollY;
          for (let frame = 0; frame < 4; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
          if (Math.abs(window.scrollY - startY) >= 1) return false;
          const sections = document.querySelector("[data-cv-mobile-sections]").getBoundingClientRect();
          const bounds = heading.getBoundingClientRect();
          const point = document.elementFromPoint(bounds.left + 8, bounds.top + 8);
          return bounds.top >= sections.bottom && bounds.bottom <= window.innerHeight && heading.contains(point);
        })
      )
      .toBe(true);
  }

  // Reflow changes renderer whitespace; words and punctuation must remain identical.
  const readableText = (text) => text.replace(/\s+/gu, " ").trim();
  const beforePrint = readableText(await cv.innerText());
  await page.emulateMedia({ media: "print" });
  for (const selector of ["#top", ".toc-sidebar-column", "footer", "[data-cv-mobile-sections]", ".cv-pdf-link"]) {
    await expect(page.locator(selector).first()).toBeHidden();
  }
  await expect(cv.locator("#education")).toBeVisible();
  expect(readableText(await cv.innerText())).toBe(beforePrint);
  const printLayout = await page.locator("#main").evaluate((main) => ({
    width: main.getBoundingClientRect().width,
    viewport: window.innerWidth,
    background: getComputedStyle(document.body).backgroundColor,
    entryBreak: getComputedStyle(document.querySelector(".cv .list-group-item")).breakInside,
  }));
  expect(printLayout.width).toBeGreaterThan(printLayout.viewport * 0.95);
  expect(printLayout.background).toBe("rgb(255, 255, 255)");
  expect(printLayout.entryBreak).toBe("avoid");
  await attachScreenshot(page, testInfo, "cv-print", { fullPage: false });
  expect(runtimeErrors).toEqual([]);

  const noScriptContext = await browser.newContext({ viewport: page.viewportSize(), javaScriptEnabled: false, reducedMotion: "reduce" });
  try {
    const noScriptPage = await noScriptContext.newPage();
    await preparePage(noScriptPage);
    await noScriptPage.goto(publicRouteUrl("/cv/"), { waitUntil: "domcontentloaded" });
    const nativeSections = await inspectSections(noScriptPage);
    expect(nativeSections).toEqual(sections);
    expect(readableText(await noScriptPage.locator(".cv").innerText())).toBe(beforePrint);
    const nativeSidebarIds = await noScriptPage
      .locator("#toc-sidebar a")
      .evaluateAll((links) => links.map((link) => decodeURIComponent(link.hash.slice(1))));
    expect(nativeSidebarIds).toEqual(sections.sectionIds);
    if (compactNavigation) {
      const nativeControl = noScriptPage.locator("[data-cv-mobile-sections]");
      await nativeControl.locator("summary").focus();
      await noScriptPage.keyboard.press("Enter");
      await nativeControl.getByRole("link", { name: "Research Experience", exact: true }).focus();
      await noScriptPage.keyboard.press("Enter");
      await expect(noScriptPage).toHaveURL(/#academia$/);
      await expect(noScriptPage.locator("#academia")).toBeFocused();
      const nativeArrival = await noScriptPage.locator("#academia").boundingBox();
      expect(nativeArrival.y).toBeGreaterThanOrEqual(70);
      expect(nativeArrival.y).toBeLessThan(noScriptPage.viewportSize().height / 2);
      expect(await nativeControl.evaluate((element) => getComputedStyle(element).position)).toBe("static");
    } else {
      const nativeLink = noScriptPage.locator("#toc-sidebar").getByRole("link", { name: "Research Experience", exact: true });
      await expect(nativeLink).toBeVisible();
      await nativeLink.focus();
      await noScriptPage.keyboard.press("Enter");
      await expect(noScriptPage).toHaveURL(/#academia$/);
      await expect(noScriptPage.locator("#academia")).toBeFocused();
    }
    await attachScreenshot(noScriptPage, testInfo, "cv-native-no-script", { fullPage: false });
    if (testInfo.project.name === "mobile-390") {
      await noScriptPage.setViewportSize({ width: 320, height: 844 });
      const links = noScriptPage.locator(".cv .table-cv td > a");
      await expectTouchTargets(links);
      const clipped = await links.evaluateAll((nodes) =>
        nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent)
      );
      expect(clipped, "Contact links should fit their own table column").toEqual([]);
    }
  } finally {
    await noScriptContext.close();
  }
});

test("the portfolio guide keeps pasted names intact and the chapter switch clear of the text", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "One reader crosses the phone and tablet breakpoints.");
  const errors = collectRuntimeErrors(page);
  await preparePage(page);
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(publicRouteUrl("/blog/2026/build-your-portfolio-website/"), { waitUntil: "domcontentloaded" });
  const input = page.locator("[data-pg-username]");
  const name = "Ada" + "z".repeat(36);
  await input.fill(name + "b");
  await expect(input).toHaveValue(name + "b");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("[data-pg-name-help]")).toContainText("39");
  const message = page.locator("[data-pg-prompt]").nth(1);
  await expect(message).toContainText("https://your-username.github.io");
  await input.fill(name);
  await expect(input).toHaveAttribute("aria-invalid", "false");
  await expect(message).toContainText(`https://${name.toLowerCase()}.github.io`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await input.fill("two--hyphens");
  await expect(message).toContainText("https://your-username.github.io");
  expect(requests.some((url) => url.toLowerCase().includes(name.toLowerCase()) || url.includes("/blog-post.js"))).toBe(false);

  const rail = page.locator("[data-chapter-rail]");
  for (const width of [320, 360, 375, 390, 410, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await page
      .locator("#markdown-content h2")
      .nth(1)
      .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    const toggle = rail.locator("button");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAccessibleName(/How it works/i);
    const bounds = await toggle.boundingBox();
    const header = await page.locator("#navbar").boundingBox();
    expect(header.height).toBeLessThanOrEqual(72);
    expect(bounds.width).toBeGreaterThanOrEqual(44);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(header.y + header.height);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual((await page.locator(".navbar-actions").boundingBox()).x);
    if (width < 768) {
      const controls = page.locator(
        "#navbar :is(.site-brand-home, .chapter-rail-toggle, .site-format-link, #search-toggle, #theme-toggle, .navbar-toggler)"
      );
      const targets = await controls.evaluateAll((buttons) =>
        buttons.map((button) => {
          const { x, y, width, height } = button.getBoundingClientRect();
          const reachable = [0.1, 0.5, 0.9].every((u) => button.contains(document.elementFromPoint(x + u * width, y + height / 2)));
          return { x, width, height, reachable };
        })
      );
      expect(targets).toHaveLength(7);
      for (const target of targets) {
        expect(target.width).toBeGreaterThanOrEqual(44);
        expect(target.height).toBeGreaterThanOrEqual(44);
        expect(target.x).toBeGreaterThanOrEqual(0);
        expect(target.x + target.width).toBeLessThanOrEqual(width);
        expect(target.reachable, `${width}px target at ${target.x}px`).toBe(true);
      }
    }
    await toggle.click();
    await page.keyboard.press("End");
    await expect(rail.locator("a").last()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(rail.locator("a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test("project chapter rail clears the page and returns keyboard focus to the selected section", async ({ page }, testInfo) => {
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page);
  await page.goto(publicRouteUrl("/projects/designweaver/"), { waitUntil: "domcontentloaded" });
  const rail = page.locator(".chapter-rail");
  const inline = page.viewportSize().width < 1280;
  await expect(rail).toHaveAttribute("data-mode", inline ? "inline" : "margin");
  await expect(page.locator("#navbar .chapter-rail")).toHaveCount(0);
  await expect(rail.locator(".chapter-rail-toggle")).toBeHidden();
  if (inline) {
    await rail.scrollIntoViewIfNeeded();
    const opening = await page.locator(".paper-opening").boundingBox();
    expect((await rail.boundingBox()).y).toBeGreaterThanOrEqual(opening.y + opening.height - 1);
  } else {
    expect(await rail.evaluate((element) => getComputedStyle(element).position)).toBe("fixed");
    await page
      .locator(".project-detail article > h2")
      .nth(1)
      .evaluate((heading) => heading.scrollIntoView({ behavior: "instant", block: "center" }));
    await expect(rail).toHaveAttribute("data-visible", "true");
    const article = await page.locator(".paper-story article").boundingBox();
    const bar = await rail.boundingBox();
    expect(article.x - (bar.x + bar.width)).toBeGreaterThanOrEqual(12);
  }
  const bounds = await rail.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThan(60);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  expect(bounds.y + bounds.height).toBeLessThan(page.viewportSize().height);
  const destination = rail.locator(".chapter-rail-link").nth(1);
  const target = (await destination.getAttribute("href")).slice(1);
  await destination.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(`[id="${target}"]`)).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`#${target}$`));
  await attachScreenshot(page, testInfo, "project-chapter-rail", { fullPage: false });
  expect(runtimeErrors).toEqual([]);
});

// Keep the homepage last: its richer desk surface should not precede the
// lighter-weight route samples in the same Chromium process.
const COASTAL_THEME_ROUTE_SAMPLES = [
  {
    path: "/projects/",
    readySelector: ".projects [data-project-card-grid]",
    surfaceSelector: ".projects [data-project-card] .card",
  },
  {
    path: "/publications/",
    readySelector: "[data-publication-workbench]",
    surfaceSelector: ".scholar-lens-card",
  },
  {
    path: "/blog/",
    readySelector: ".blog-index .header-bar",
    surfaceSelector: ".blog-pinned-card",
  },
  {
    path: "/",
    readySelector: '[data-home-section="start"]',
    // The thesis is an unboxed note; sample the retained research-focus card.
    surfaceSelector: ".home-motion-detail.is-active",
  },
];

async function switchToCoastalThemeMode(page, { mode, computedTheme }) {
  const root = page.locator("html");

  if ((await root.getAttribute("data-theme-mode")) !== mode) {
    await page.locator("#theme-toggle").click();
    await page.locator(`#theme-menu [data-theme-mode-option="${mode}"]`).click();
    // Choices stay open for comparison; this surface sampler explicitly dismisses the menu.
    await page.keyboard.press("Escape");
  }

  await expect(root).toHaveAttribute("data-theme-mode", mode);
  await expect(root).toHaveAttribute("data-theme-setting", mode);
  await expect(root).toHaveAttribute("data-theme", computedTheme);
  await expect(root).not.toHaveClass(/\btransition\b/, { timeout: 3000 });
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter(
                (animation) =>
                  animation.constructor.name === "CSSTransition" &&
                  ["pending", "running"].includes(animation.playState) &&
                  /color$|^(background|fill|stroke|box-shadow|text-shadow|filter)$/.test(animation.transitionProperty)
              ).length
        ),
      { message: `${mode} theme surfaces kept transitioning after html.transition cleared`, timeout: 3000 }
    )
    .toBe(0);
}

async function readSettledCoastalThemeSample(page, surfaceSelector) {
  return page.evaluate(async (selector) => {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));

    const root = document.documentElement;
    const navbar = document.querySelector("#navbar");
    const surface = document.querySelector(selector);
    const footer = document.querySelector("footer");
    if (!navbar || !surface || !footer) throw new Error(`Missing coastal theme sample surface for ${selector}`);

    const rootStyle = getComputedStyle(root);
    const value = (name) => rootStyle.getPropertyValue(name).trim().toLowerCase();
    const computed = (element) => {
      const style = getComputedStyle(element);
      return {
        background: style.backgroundColor,
        border: style.borderTopColor,
        color: style.color,
      };
    };

    const controls = Array.from(document.querySelectorAll("[data-theme-control]"));
    const controlSelections = controls.map((control) => {
      const selected = Array.from(control.querySelectorAll('[data-theme-mode-option][aria-selected="true"]'));
      return {
        activeCount: selected.length,
        activeMode: selected[0]?.getAttribute("data-theme-mode-option") || null,
      };
    });

    return {
      attributes: {
        computedTheme: root.getAttribute("data-theme"),
        mode: root.getAttribute("data-theme-mode"),
        setting: root.getAttribute("data-theme-setting"),
      },
      controlSelections,
      darkIntegrationClass: root.classList.contains("cc--darkmode"),
      semantic: {
        background: value("--global-bg-color"),
        card: value("--global-card-bg-color"),
        footer: value("--global-footer-bg-color"),
        mutedText: value("--global-text-color-light"),
        navigation: value("--global-nav-bg-color"),
        outline: value("--global-outline-color"),
        primary: value("--global-primary-color"),
        primaryContainer: value("--global-primary-container-color"),
        surface: value("--global-surface-color"),
        surfaceContainer: value("--global-surface-container-color"),
        surfaceHigh: value("--global-surface-container-high-color"),
        surfaceLow: value("--global-surface-container-low-color"),
        text: value("--global-text-color"),
      },
      session: {
        manual: window.sessionStorage.getItem("theme-manual"),
        mode: window.sessionStorage.getItem("theme"),
      },
      settledChrome: {
        body: computed(document.body),
        footer: computed(footer),
        navbar: computed(navbar),
        surface: computed(surface),
      },
      // P may begin an opacity/transform transition during these samples.
      // Keep it moving, while checking the color transitions this test owns.
      themeTransitionCount: document
        .getAnimations()
        .filter(
          (animation) =>
            animation.constructor.name === "CSSTransition" &&
            ["pending", "running"].includes(animation.playState) &&
            /color$|^(background|fill|stroke|box-shadow|text-shadow|filter)$/.test(animation.transitionProperty)
        ).length,
      toggleLabels: Array.from(document.querySelectorAll("[data-theme-toggle]"), (toggle) => ({
        ariaLabel: toggle.getAttribute("aria-label"),
        title: toggle.getAttribute("title"),
      })),
      transitioning: root.classList.contains("transition"),
      colorScheme: rootStyle.colorScheme,
    };
  }, surfaceSelector);
}

function changedRoleCount(first, second) {
  return Object.keys(first).filter((role) => JSON.stringify(first[role]) !== JSON.stringify(second[role])).length;
}

// Standalone controls have their own tap area. Links that are part of a sentence
// keep the surrounding text's line height.
async function expectTouchTargets(controls) {
  const sizes = await controls.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { width, height } = node.getBoundingClientRect();
      return { name: node.getAttribute("aria-label") || node.textContent.trim() || node.className, width, height };
    })
  );
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.filter(({ width, height }) => width < 44 || height < 44)).toEqual([]);
}

async function expectMobileChromeInViewport(page, routePath) {
  const viewport = page.viewportSize();
  expect(viewport, `${routePath} has no mobile viewport`).not.toBeNull();

  const chrome = [
    ["brand name", page.locator(".site-brand-name")],
    ["site actions", page.locator(".navbar-actions")],
    ["navigation toggle", page.locator(".navbar-toggler")],
  ];
  const boxes = {};

  for (const [label, locator] of chrome) {
    await expect(locator, `${routePath} hides the mobile ${label}`).toBeVisible();
    const box = await locator.boundingBox();
    expect(box, `${routePath} mobile ${label} has no rendered box`).not.toBeNull();
    expect(box.x, `${routePath} mobile ${label} begins outside the viewport`).toBeGreaterThanOrEqual(-1);
    expect(box.y, `${routePath} mobile ${label} begins above the viewport`).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width, `${routePath} mobile ${label} is clipped horizontally`).toBeLessThanOrEqual(viewport.width + 1);
    expect(box.y + box.height, `${routePath} mobile ${label} is clipped vertically`).toBeLessThanOrEqual(viewport.height + 1);
    boxes[label] = box;
  }

  expect(boxes["brand name"].x + boxes["brand name"].width, `${routePath} mobile brand overlaps site actions`).toBeLessThanOrEqual(
    boxes["site actions"].x + 1
  );
  expect(boxes["site actions"].x + boxes["site actions"].width, `${routePath} mobile actions overlap the navigation toggle`).toBeLessThanOrEqual(
    boxes["navigation toggle"].x + 1
  );
}

async function expectCompactBlogOpening(page) {
  // The chapter list no longer sits above the opening: the pill appears once the reader reaches a section.
  await expect(page.locator(".chapter-rail")).toHaveAttribute("data-mode", "compact");
  await expect(page.locator(".chapter-rail")).toHaveAttribute("data-visible", "false");

  const separators = page.locator(".blog-post .post-meta-separator");
  expect(await separators.count()).toBeGreaterThan(0);
  await expect(separators.first()).toBeHidden();

  const openingParagraph = page.locator(".blog-post #markdown-content > p").first();
  await expect(openingParagraph).toBeVisible();
  const openingBox = await openingParagraph.boundingBox();
  expect(openingBox, "mobile blog opening paragraph has no rendered box").not.toBeNull();
  expect(openingBox.y, "mobile blog chrome delays the opening paragraph too far down").toBeLessThan(780);
}

async function exerciseScrollReveals(page, { selector, visibleClass }) {
  const items = page.locator(selector);
  const count = await items.count();

  for (let index = 0; index < count; index += 1) {
    await items.nth(index).scrollIntoViewIfNeeded();
    await page.waitForTimeout(60);
  }

  await expect(page.locator(`${selector}:not(.${visibleClass})`)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(450);
}

async function getResearchMotionState(stage) {
  return stage.evaluate((element) => {
    let snapshot = null;
    element.addEventListener(
      "research-motion-state",
      (event) => {
        snapshot = event.detail;
      },
      { once: true }
    );
    element.dispatchEvent(new Event("research-motion-request-state"));
    if (!snapshot) throw new Error("research motion did not return a state snapshot");
    return snapshot;
  });
}

async function getNarrowAiChromeGeometry(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      return box ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height } : null;
    };
    const brandName = document.querySelector(".site-brand-name");
    return {
      nav: rect("#navbar"),
      article: rect(".ai-view-page"),
      brandMark: rect(".site-brand-mark"),
      brand: rect(".site-brand"),
      actions: rect(".navbar-actions"),
      toggler: rect(".navbar-toggler"),
      formatLinks: Array.from(document.querySelectorAll(".site-format-link")).map((link) => {
        const box = link.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
      }),
      brandNameVisible: Boolean(brandName && getComputedStyle(brandName).display !== "none"),
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
}

async function getAnchorLandingGeometry(page, targetId) {
  return page.evaluate((id) => {
    const nav = document.getElementById("navbar")?.getBoundingClientRect();
    const target = document.getElementById(id)?.getBoundingClientRect();
    return nav && target ? { navBottom: nav.bottom, targetTop: target.top } : null;
  }, targetId);
}

async function expectStableHumanCounterpart(page, expectedPathAndHash, frameCount = 8) {
  const humanLink = page.locator('[data-site-format="human"]');
  await expect
    .poll(async () => {
      const target = new URL((await humanLink.getAttribute("href")) || "", page.url());
      return `${target.pathname}${target.hash}`;
    })
    .toBe(expectedPathAndHash);

  const samples = await page.evaluate(async (count) => {
    const values = [];
    for (let index = 0; index < count; index += 1) {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
      const link = document.querySelector('[data-site-format="human"]');
      const target = new URL(link?.getAttribute("href") || "", window.location.href);
      values.push(`${target.pathname}${target.hash}`);
    }
    return values;
  }, frameCount);
  expect(samples, `Human counterpart changed during settled scroll frames: ${samples.join(", ")}`).toEqual(
    Array(frameCount).fill(expectedPathAndHash)
  );
}

// The 3D home's build diary (_includes/build-diary.liquid, 2026-10-24): dated entries in chapters, a
// before/after slider for every same-camera pair, side-by-side views for the rest, and a still page under
// automation. The slider answers the keyboard and keeps its value in words for screen readers.
async function exerciseBuildDiary(page, route) {
  const diary = page.locator("[data-build-diary]");
  await expect(diary).toHaveCount(1);
  await expect(page.locator("html")).not.toHaveClass(/cinematic-live/);

  const entries = diary.locator(".build-diary-entry");
  const entryCount = await entries.count();
  expect(entryCount, `${route.path} diary has too few entries`).toBeGreaterThanOrEqual(route.id === "project-homepage-desk-scene" ? 12 : 5);
  expect(
    await entries.evaluateAll((items) => items.every((item) => item.querySelector(".build-diary-title") && item.querySelector(".build-diary-note")))
  ).toBe(true);

  // Chapter links land on real chapters.
  const chapterTargets = await diary
    .locator(".build-diary-chapters a")
    .evaluateAll((links) => links.map((link) => Boolean(document.getElementById(link.getAttribute("href").slice(1)))));
  expect(chapterTargets.length).toBeGreaterThan(1);
  expect(chapterTargets.every(Boolean)).toBe(true);

  const sliders = diary.locator('[data-diary-compare="slider"]');
  const sliderCount = await sliders.count();
  expect(sliderCount).toBeGreaterThan(0);
  await expect(diary.locator('[data-diary-compare="slider"].is-slider')).toHaveCount(sliderCount);
  await expect(diary.locator('[data-diary-compare="pair"].is-slider')).toHaveCount(0);

  if (route.id === "project-house-in-the-cliff") {
    const misaligned = await page.locator(".reading-flow").evaluate((article) => {
      const measure = article.querySelector(".project-case-lede").getBoundingClientRect();
      const paragraphs = article.querySelectorAll(
        ":scope > p, .project-case-summary p, .build-diary-phase-copy p, .build-diary-body p:not(.build-diary-label, .build-diary-status), .build-diary-compare figcaption"
      );
      return [...paragraphs]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width && (Math.abs(rect.left - measure.left) > 1 || Math.abs(rect.width - measure.width) > 1);
        })
        .map((el) => el.textContent.trim().slice(0, 50));
    });
    expect(misaligned).toEqual([]);
    for (const comparison of await sliders.all()) {
      await comparison.scrollIntoViewIfNeeded();
      const frames = comparison.locator("img");
      await expect
        .poll(() =>
          frames.evaluateAll(
            (imgs) => imgs.filter((img) => img.complete && img.naturalWidth && img.clientWidth <= Number(img.getAttribute("width")) + 1).length
          )
        )
        .toBe(2);
    }
  }

  const slider = sliders.first();
  await slider.scrollIntoViewIfNeeded();
  const images = slider.locator("img");
  await expect(images).toHaveCount(2);
  await expect.poll(() => images.evaluateAll((items) => items.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
  expect(await images.evaluateAll((items) => items.every((image) => image.alt.trim().length >= 40))).toBe(true);

  const range = slider.locator('input[type="range"]');
  await expect(range).toBeVisible();
  const rangeBox = await range.boundingBox();
  expect(rangeBox.height, `${route.path} diary slider is shorter than 44px`).toBeGreaterThanOrEqual(44);
  await expect(range).toHaveAttribute("aria-valuetext", "50% before, 50% after");
  await range.focus();
  for (let step = 0; step < 5; step += 1) await range.press("ArrowRight");
  await expect(range).toHaveAttribute("aria-valuetext", "55% before, 45% after");
  await expect(slider).toHaveClass(/is-adjusted/);
  expect(await slider.evaluate((figure) => getComputedStyle(figure).getPropertyValue("--diary-split").trim())).toBe("55%");
  await range.press("End");
  await expect(range).toHaveAttribute("aria-valuetext", "All before");
  const focusRing = await range.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(focusRing, `${route.path} diary slider has no focus outline`).not.toBe("none");

  // The same-camera views overlap in one frame; the before view is cut at the divider, so it reads
  // before on the left and after on the right.
  const overlap = await slider.evaluate((figure) => {
    const [before, after] = figure.querySelectorAll(".build-diary-frame");
    const a = before.getBoundingClientRect();
    const b = after.getBoundingClientRect();
    return { sameTop: Math.abs(a.top - b.top) < 1, sameLeft: Math.abs(a.left - b.left) < 1, clip: getComputedStyle(before).clipPath };
  });
  expect(overlap.sameTop && overlap.sameLeft).toBe(true);
  expect(overlap.clip).toContain("inset");
}

async function exercisePublicRoute(page, route, theme, testInfo) {
  const runtimeErrors = collectRuntimeErrors(page);

  if (route.id === "secret-locked") {
    await page.addInitScript(() => sessionStorage.removeItem("siruiSecretFruitPass"));
  }
  await preparePage(page, theme);
  const response = await page.goto(publicRouteUrl(route.path), { waitUntil: "domcontentloaded" });

  expect(response, `${route.path} did not return a document response`).not.toBeNull();
  expect(response.status(), `${route.path} returned HTTP ${response.status()}`).toBeLessThan(400);

  const readySelector =
    route.id === "github-activity"
      ? "[data-github-activity][data-state='ready'], [data-github-activity][data-state='unavailable']"
      : route.readySelector;
  const ready = page.locator(readySelector).first();
  const content = page.locator(route.contentSelector).first();
  await expect(ready).toBeVisible();
  await expect(content).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  await stabilizeVisuals(page);
  await page.waitForTimeout(350);

  // Structural accessibility baseline. The 2026-10-12 audit found every public route passing at 1440
  // and 390 px: one rendered h1, the skip link as the first Tab stop, and an alt attribute on every image.
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link"), `${route.path} skip link is not the first Tab stop`).toBeFocused();
  await page.evaluate(() => document.activeElement?.blur?.());
  const structure = await page.evaluate(() => ({
    headings: Array.from(document.querySelectorAll("h1")).map((heading) => {
      const box = heading.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && getComputedStyle(heading).visibility !== "hidden" && !heading.closest("[hidden]");
    }),
    imagesWithoutAlt: Array.from(document.querySelectorAll("img:not([alt])")).map((image) => image.getAttribute("src")),
  }));
  expect(structure.headings, `${route.path} should have exactly one rendered h1`).toEqual([true]);
  expect(structure.imagesWithoutAlt, `${route.path} has images without an alt attribute`).toEqual([]);

  // Check the opening before any journey scrolls away from it. In reading
  // position the chapter count deliberately occupies the name's place.
  if (testInfo.project.name === "mobile-390") {
    await expectMobileChromeInViewport(page, route.path);
    if (route.id === "home") {
      await expectTouchTargets(page.locator(".home-btn, .home-text-link, .home-motion-detail-link:visible, .home-motion-credits > summary"));
      await expectTouchTargets(page.locator(".home-lineage-person a, .home-social .contact-icons a, .coastal-miniature figcaption > a"));
    }
    if (route.id === "cv") {
      await expectTouchTargets(page.locator(".cv-pdf-link, .cv-mobile-sections > summary, .cv-item-title > a, .cv-entry-meta.title > a"));
    }
    if (route.id === "publications") {
      await expectTouchTargets(page.locator(".failure-xp-rules summary, .rejection-wall-note summary, .publication-spooder-cta a"));
      await expectTouchTargets(page.locator(".scholar-lens-profile-link, .scholar-lens-controls label, a.publication-lens-chip-venue"));
    }
    if (route.id === "home" || route.id === "publications") {
      await expectTouchTargets(page.locator(".publications .links a.btn:visible, .preview-motion-toggle:visible"));
    }
  }
  const thesis = { home: "#taste", "ai-profile": "#research", "design-lab": "#thesis" }[route.id];
  if (thesis) {
    await expect(page.locator(thesis)).toContainText(/productivity.*learning.*craftsmanship.*friends and colleagues/is);
  }
  if (route.id === "ai-profile") {
    // Text extraction misses punctuation inserted by a pseudo-element.
    const headings = page.locator(".ai-section > h2");
    await expect(headings.first()).toBeVisible();
    const marks = await headings.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node, "::before").content + node.innerText));
    for (const heading of marks) expect(heading).not.toContain("##");
  }

  if (route.id === "publications" || route.id === "home") {
    const featured = route.id === "home";
    const rows = page.locator(".publication-lens-entry[data-publication-key]");
    const bylines = rows.locator(".author");
    await expect(bylines.locator(".publication-author-self")).toHaveCount(featured ? 4 : 7);
    const profiles = await bylines.locator("a").evaluateAll((links) =>
      links.map((link) => {
        const style = getComputedStyle(link);
        return { href: link.href, decoration: style.textDecorationLine, border: style.borderBottomWidth };
      })
    );
    expect(profiles.length).toBeGreaterThan(20);
    for (const profile of profiles) {
      expect(profile.href).toMatch(/^https:\/\//);
      expect(profile.decoration).toBe("none");
      expect(profile.border).toBe("0px");
    }
    if (!featured) {
      await expect(page.locator("#tao2026whw .author a").first()).toHaveAttribute("href", "https://wpmccarthy.com/");
      await expect(page.locator("#li2027authorship .author a")).toHaveCount(4);
    }
    const accepted = ["han2027proactive", ...(featured ? [] : ["li2027authorship"])];
    await expect(rows).toHaveCount(featured ? 4 : 7);
    await expect(rows.locator("[data-publication-citation-chip]")).toHaveCount(featured ? 3 : 5);
    await expect(rows.locator(".publication-lens-chip-status")).toHaveCount(accepted.length);
    for (const key of accepted) {
      const paper = page.locator('.publication-lens-entry[data-publication-key="' + key + '"]');
      await expect(paper.locator(".publication-lens-chip-status")).toHaveText("Accepted");
      await expect(paper.locator("[data-publication-citation-chip]")).toHaveCount(0);
      await expect(paper.locator(".publication-lens-chip-venue")).toHaveText("CHI ’27");
    }
    if (featured) {
      await expect(rows.locator(".publication-lens-chip-venue")).toHaveText(["CHI ’27", "CHI ’25", "CVPR ’25", "NeurIPS ’21"]);
    }
    // The first video frame and the still under it must share the same
    // corners as the surrounding paper and workshop teasers.
    const previews = page.locator(".publication-figure img.preview, .publication-figure video.preview-motion-video, .publication-workshop > img");
    const radii = await previews.evaluateAll((media) => media.map((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius)));
    expect(radii.length).toBeGreaterThan(await rows.count());
    expect(new Set(radii).size).toBe(1);
    expect(radii[0]).toBeGreaterThan(0);
    const misplaced = await page.locator(".publication-lens-entry.has-preview, .publication-workshop").evaluateAll((entries) =>
      entries.flatMap((entry) => {
        const figure = entry.querySelector(":scope > img, :scope > .publication-figure").getBoundingClientRect();
        const summary = entry.querySelector(".publication-summary").getBoundingClientRect();
        const distance = matchMedia("(min-width: 576px)").matches
          ? (figure.top + figure.bottom - summary.top - summary.bottom) / 2
          : (figure.left + figure.right - summary.left - summary.right) / 2;
        return Math.abs(distance) > 1 || summary.right > innerWidth + 1 ? [entry.dataset.publicationKey || "workshop"] : [];
      })
    );
    expect(misplaced).toEqual([]);
    // The Jekyll test checks both cutoff dates with a fixed build clock.
    const workshop = page.locator("aside.publication-workshop");
    if (await workshop.count()) {
      await expect(workshop).toBeVisible();
      await expect(workshop.locator("img")).toHaveAttribute("src", /breaking-the-mold\.png/);
      if (!featured) await expect(page.locator("h2.bibliography:has(+ .publication-workshop)")).toHaveText("2027");
      await expect(workshop.locator(".publication-workshop-title")).toHaveAttribute("href", "https://chiaicreativity.github.io/workshop/");
      const code = workshop.getByRole("link", { name: "Workshop W16", exact: true });
      await expect(code).toHaveAttribute("href", "https://chiaicreativity.github.io/workshop/");
      // The dot between the venue and workshop belongs to the unlinked wrapper.
      expect(await code.evaluate((el) => getComputedStyle(el, "::before").content)).toBe("none");
      const apply = workshop.locator(".publication-workshop-invite a");
      if (await apply.count()) {
        await expect(apply).toHaveAccessibleName("Apply by Feb 5, 2027");
        await expect(apply).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        expect((await apply.boundingBox()).height).toBeGreaterThanOrEqual(44);
      }
      await expect(workshop.locator(".publication-workshop-organizers a")).toHaveCount(12);
      await expect(workshop.locator(".publication-workshop-organizers strong")).toHaveText("Sirui Tao");
      for (const selector of [".title", ".author", ".publication-lens-chip-venue"]) {
        const size = await rows
          .first()
          .locator(selector)
          .evaluate((el) => getComputedStyle(el).fontSize);
        await expect(workshop.locator(selector)).toHaveCSS("font-size", size);
      }
      await expect(rows.locator(".publication-workshop")).toHaveCount(0);
    }
  }
  let githubActivityState = null;
  if (route.id === "home") {
    const sections = await page.locator("[data-home-section]").evaluateAll((nodes) => nodes.map((node) => node.dataset.homeSection));
    expect(sections).toEqual(["start", "taste", "focus", "publications", "updates", "students", "connect"]);
    await expect(page.locator("#taste")).toHaveCount(1);
    await expect(page.locator("#taste").getByRole("complementary", { name: "The social side of craft" })).toBeAttached();
    await expect(page.locator("#focus")).toHaveCount(1);
    await expect(page.locator('#focus [data-research-detail="design"] a')).toHaveAttribute("href", /\/projects\/designweaver\/$/);
    await expect(page.locator("#publications")).toHaveCount(1);
    await expect(page.locator("#focus-details, .home-research-summary")).toHaveCount(0);
    await expect(page.locator("#focus .home-motion-mode")).toHaveCount(3);
    await expect(page.locator("#focus .home-motion-exploring")).toBeAttached();
    await expect(page.locator("#focus .home-motion-credit")).toHaveCount(2);
  }
  if (route.id === "github-activity") {
    githubActivityState = await ready.getAttribute("data-state");
    expect(["ready", "unavailable"]).toContain(githubActivityState);
    if (githubActivityState === "unavailable") {
      await expect(page.locator("[data-personal-code-unavailable]")).toHaveText("Code history is being rebuilt.");
      await expect(page.locator("[data-build-rhythm-overview]")).toBeHidden();
      await expect(page.locator("[data-rhythm-method]")).toBeHidden();
    } else {
      await expect(page.locator("[data-personal-code-unavailable]")).toBeHidden();
      const { year, contributions } = require("../../_data/github_contributions.json").yearly.at(-1);
      await expect(page.locator("[data-rhythm-total]")).toHaveText(contributions.toLocaleString("en-US"));
      await expect(page.locator("[data-rhythm-year]")).toHaveAttribute("value", String(year));
      await expect(page.locator("[data-rhythm-detail-chart]")).toBeVisible();
      await expect(page.locator("[data-rhythm-chart]")).toBeHidden();
      await expect(page.locator("[data-build-rhythm-overview]")).toBeVisible();
      await expect(page.locator("[data-rhythm-cumulative-line]")).toHaveCount(1);
      await expect(page.locator("[data-rhythm-slot]")).toHaveCount((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);
      await expect(page.locator("[data-rhythm-view]")).toHaveCount(3);
      await expect(page.locator("[data-rhythm-chart]")).toHaveCount(1);
      await expect(page.locator("[data-rhythm-detail-chart]")).toHaveCount(1);
      await expect(page.locator('[data-rhythm-inspector][tabindex="0"]')).toHaveCount(2);
    }
  }

  if (route.id === "publications") {
    const guides = page.locator("[data-publication-why-cite]");
    await expect(guides).toHaveCount(7);
    const questions = await guides.locator(".publication-why-cite-title").allTextContents();
    expect(new Set(questions).size).toBe(7);
    for (const guide of await guides.all()) {
      await expect(guide.locator("summary")).toHaveAccessibleName(/\?$/);
      const label = guide.locator(".publication-why-cite-title");
      await expect(label).toBeVisible();
      expect(await label.evaluate((node) => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    }
    await guides.first().locator("summary").click();
    await expect(guides.first()).toHaveAttribute("open", "");
    await expect(guides.first().locator(".publication-why-cite-limit")).toBeVisible();
    for (const [key, slug] of [
      ["tao2026whw", "what-happened-and-why"],
      ["tao2024designweaver", "designweaver"],
    ]) {
      const row = page.locator("#" + key);
      const titleLink = row.locator("[data-entry-title] a");
      await expect(titleLink).toHaveAttribute("href", new RegExp("/projects/" + slug + "/$"));
      await expect(row.locator(".publication-why-cite-more")).toHaveAttribute("href", await titleLink.getAttribute("href"));
      await expect(row.locator(".links")).not.toContainText("Website");
    }
    expect((await page.locator(".wall-of-rejection").boundingBox()).y).toBeGreaterThan((await guides.last().boundingBox()).y);
    await expect(page.getByText("Source-reviewed guide", { exact: true })).toHaveCount(0);
    await guides.first().locator("summary").click();
  }

  if (route.id === "project-designweaver" || route.id === "project-what-happened-and-why") {
    const proposal = route.id === "project-what-happened-and-why";
    const original = page.locator(proposal ? "header.paper-opening svg.hc-teaser" : "header.paper-opening svg.dw-teaser");
    await expect(original).toHaveAccessibleName(proposal ? /from friction to rationale/i : /DesignWeaver teaser/i);
    await expect(original).toBeVisible();
    await expect(page.locator(".paper-tour__tools a")).toHaveAttribute("href", proposal ? /herding_cats_why_what\.png$/ : /designweaver\.png$/);
    await expect(page.locator(".paper-tour li")).toHaveCount(3);
    await expect(page.locator(".paper-story article details")).toHaveCount(0);
    await expect(page.locator("#boundaries-heading")).toContainText(proposal ? "still need to test" : "no significant difference");
    await expect(page.locator(".paper-sources time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator(".project-detail .publications")).toHaveCount(0);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", new RegExp(route.path + "$"));
    const blocks = await page.locator(".paper-story .reading-flow > :is(header,h2,section,table,details,p,div)").evaluateAll((nodes) =>
      nodes
        .filter((n) => n.offsetHeight)
        .map((n) => {
          const { left, width } = n.getBoundingClientRect();
          return [Math.round(left), Math.round(width)];
        })
    );
    expect(blocks.length).toBeGreaterThan(5);
    for (const edges of blocks) expect(edges).toEqual(blocks[0]);
    expect(blocks[0][1]).toBeGreaterThanOrEqual(Math.min(1000, page.viewportSize().width * 0.85));
    for (const format of ["BibTeX", "Citation guide (Markdown)", "RIS"]) {
      await expect(page.getByRole("link", { name: format, exact: true })).toBeVisible();
    }
    const guide = page.locator("#citation-guide");
    await expect(guide).toContainText(proposal ? "Tao et al. (2026)" : "Tao et al. (2025)");
    await expect(guide.locator("a")).toHaveAttribute("href", new RegExp("/ai/papers/" + route.path.split("/")[2] + "\\.md$"));
    await expect(page.locator("#abstract p")).toBeVisible();
    await expect(page.locator(".paper-opening ~ h2").first()).toHaveText("Abstract");
    await expect(page.locator(".paper-opening .paper-mark")).toBeVisible();
    await expect(page.locator(".paper-story article > h2").last()).toHaveText("Cite this paper");
    await expect(page.locator("#bibtex pre")).toBeVisible();
    await expect(page.locator(".paper-reference > p").first()).toContainText("Sirui Tao");
  }

  if (route.id === "publication-context-hotspot") {
    await expect(page.locator("#when-to-cite-heading")).toHaveText(/distance wrong\?$/);
    await expect(page.locator(".publication-context-trust time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator("a.paper-sketch")).toHaveCount(0);
    const details = page.locator(".publication-context-details");
    await expect(details).not.toHaveAttribute("open", "");
    await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");
    await expect(details.getByText("What the paper reports", { exact: true })).toBeVisible();
    await details.locator("summary").click();
    await expect(page.getByText("Source-reviewed citation guide", { exact: true })).toHaveCount(0);
  }

  if (route.id === "roadmap") {
    // The counts are also the no-script filters. Include the ladder and audit in the same denominator.
    expect(await page.locator(".roadmap-tile").count()).toBeGreaterThanOrEqual(4);
    await expect(page.locator(".roadmap-now-card").first()).toBeVisible();
    await expect(page.locator(".roadmap-eyebrow")).toHaveText("Site journal");
    await expect(page.locator(".roadmap-now-dates").first()).toHaveText(/Last check\s*·\s*\w+ \d+/);
    await expect(page.locator(".roadmap-rung")).toHaveCount(4);
    const rows = page.locator(".roadmap-lists .roadmap-row");
    const options = page.locator(".roadmap-tile input");
    const statuses = await options.evaluateAll((nodes) => nodes.map((node) => node.value));
    await expect(options.first()).toBeChecked();
    expect(statuses).toContain("done");
    expect(statuses.at(-1)).toBe("all");
    const allStates = await rows.evaluateAll((nodes) => nodes.map((node) => node.dataset.status));
    const remaining = allStates.filter((status) => ["doing", "open", "waiting", "backlog"].includes(status));
    if (remaining.length) expect(statuses[0]).toBe("remaining");
    const total = allStates.length;
    let sum = 0;
    for (const [index, status] of statuses.entries()) {
      const button = page.locator(`label[for="roadmap-show-${status}"]`);
      if (index === 1) {
        await options.first().press("ArrowRight");
      } else if (index > 1) {
        await button.click();
      }
      await expect(options.nth(index)).toBeChecked();
      const visible = await rows.evaluateAll((nodes) => nodes.filter((node) => node.getClientRects().length).map((node) => node.dataset.status));
      expect(visible.length).toBe(Number(await button.locator(".roadmap-filter-count").textContent()));
      await expect(page.locator(".roadmap-list:visible:not(:has(.roadmap-row:visible))")).toHaveCount(0);
      if (status === "all") {
        expect(visible.length).toBe(total);
        expect(sum).toBe(total);
      } else if (status === "remaining") {
        expect(visible).toEqual(remaining);
      } else {
        expect([...new Set(visible)]).toEqual([status]);
        sum += visible.length;
      }
    }
    await page.locator(".roadmap-tile label").first().click();
  }

  const geometry = await page.evaluate(() => {
    const documentElement = document.documentElement;
    return {
      clientWidth: documentElement.clientWidth,
      scrollHeight: documentElement.scrollHeight,
      scrollWidth: documentElement.scrollWidth,
    };
  });
  const contentBox = await content.boundingBox();

  expect(geometry.scrollWidth - geometry.clientWidth, `${route.path} has horizontal document overflow`).toBeLessThanOrEqual(1);
  expect(geometry.scrollHeight, `${route.path} has no meaningful document height`).toBeGreaterThan(400);
  expect(contentBox, `${route.path} content has no rendered box`).not.toBeNull();
  expect(contentBox.height, `${route.path} content box is unexpectedly short`).toBeGreaterThan(route.minContentHeight ?? 120);
  expect(runtimeErrors, `${route.path} raised browser runtime errors`).toEqual([]);

  if (FUN_PROJECT_ROUTE_IDS.has(route.id)) {
    const hero = page.locator(".project-case-hero").first();
    const copy = hero.locator(":scope > .project-case-copy");
    const media = hero.locator(":scope > .project-case-media");
    const visual = hero.locator(":scope > .project-case-media, :scope > .build-week-boundary-figure, :scope > .pip-studio");
    await expect(hero).toBeVisible();
    await expect(copy).toBeVisible();
    const mediaCount = await media.count();
    const visualCount = await visual.count();

    if (visualCount > 0) {
      await expect(visual).toBeVisible();
      if (mediaCount > 0) {
        const heroImage = media.locator("img").first();
        await expect(heroImage).toHaveJSProperty("complete", true);
        expect(await heroImage.evaluate((image) => image.naturalWidth), `${route.path} hero image did not decode`).toBeGreaterThan(0);
        expect((await heroImage.getAttribute("alt"))?.trim().length, `${route.path} hero image has no useful alt text`).toBeGreaterThan(12);
      }

      const heroGeometry = await hero.evaluate((element) => {
        const copy = element.querySelector(":scope > .project-case-copy");
        const copyBox = copy.getBoundingClientRect();
        const mediaBox = element
          .querySelector(":scope > .project-case-media, :scope > .build-week-boundary-figure, :scope > .pip-studio")
          .getBoundingClientRect();
        return {
          copyBottom: copyBox.bottom,
          copyHeight: copyBox.height,
          copyMaxWidth: Number.parseFloat(getComputedStyle(copy).maxWidth) || null,
          copyTop: copyBox.top,
          copyWidth: copyBox.width,
          mediaBottom: mediaBox.bottom,
          mediaHeight: mediaBox.height,
          mediaTop: mediaBox.top,
          mediaWidth: mediaBox.width,
          heroWidth: element.getBoundingClientRect().width,
        };
      });
      // The opening copy fills the shared reading column (or the hero, when that is narrower),
      // never a half-width grid column beside empty space.
      const readingColumn = Math.min(heroGeometry.heroWidth, heroGeometry.copyMaxWidth ?? heroGeometry.heroWidth);
      expect(heroGeometry.copyWidth).toBeGreaterThan(220);
      expect(heroGeometry.mediaWidth).toBeGreaterThan(220);
      expect(heroGeometry.mediaTop, `${route.path} media overlaps the opening reading column`).toBeGreaterThanOrEqual(heroGeometry.copyBottom - 1);
      expect(heroGeometry.copyWidth, `${route.path} opening reserves an unused second column`).toBeGreaterThan(readingColumn - 2);
    } else {
      const singleChildGeometry = await hero.evaluate((element) => {
        const copy = element.querySelector(":scope > .project-case-copy");
        const copyBox = copy.getBoundingClientRect();
        const heroBox = element.getBoundingClientRect();
        return {
          childCount: element.children.length,
          copyMaxWidth: Number.parseFloat(getComputedStyle(copy).maxWidth) || null,
          copyWidth: copyBox.width,
          heroWidth: heroBox.width,
        };
      });
      const readingColumn = Math.min(singleChildGeometry.heroWidth, singleChildGeometry.copyMaxWidth ?? singleChildGeometry.heroWidth);
      expect(singleChildGeometry.childCount, `${route.path} reserves an empty hero column`).toBe(1);
      expect(singleChildGeometry.copyWidth, `${route.path} single-child hero stays squeezed`).toBeGreaterThan(readingColumn - 2);
    }

    if (route.id === "project-hci-spooder-man") {
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await attachScreenshot(page, testInfo, `${route.id}-${theme}-${testInfo.project.name}-initial`, { fullPage: false });
    }

    const projectActions = page.locator(".project-case-actions a");
    const projectActionBoxes = await projectActions.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { height: box.height, width: box.width };
      })
    );
    expect(projectActionBoxes.length, `${route.path} exposes no project action`).toBeGreaterThan(0);
    expect(
      projectActionBoxes.every((box) => box.height >= 44 && box.width >= 44),
      `${route.path} has a project action smaller than 44px`
    ).toBe(true);

    await projectActions.first().focus();
    const projectActionFocus = await projectActions.first().evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) || 0 };
    });
    expect(projectActionFocus.style, `${route.path} project action focus outline is missing`).not.toBe("none");
    expect(projectActionFocus.width, `${route.path} project action focus outline has no width`).toBeGreaterThan(0);

    const pinnedProvenance = page.locator(".project-case-media .project-story-provenance");
    if ((await pinnedProvenance.count()) > 0) {
      const contrastRatios = await pinnedProvenance.evaluateAll((elements) => {
        const channels = (value) =>
          value
            .match(/[\d.]+/g)
            .slice(0, 3)
            .map(Number);
        const luminance = (value) => {
          const linear = channels(value).map((channel) => {
            const normalized = channel / 255;
            return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
        };

        return elements.map((element) => {
          const foreground = luminance(getComputedStyle(element).color);
          const background = luminance(getComputedStyle(element.closest(".project-case-media")).backgroundColor);
          return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
        });
      });
      expect(
        contrastRatios.every((ratio) => ratio >= 4.5),
        `${route.path} provenance text does not reach 4.5:1 contrast`
      ).toBe(true);
    }
  }

  if (FUN_PROJECT_ROUTE_IDS.has(route.id)) {
    const disclosure = page.locator("details.project-story-disclosure").first();
    const summary = disclosure.locator(":scope > summary");
    await expect(disclosure).toBeVisible();
    await expect(disclosure).not.toHaveAttribute("open", "");
    await summary.scrollIntoViewIfNeeded();

    const summaryGeometry = await summary.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return { height: box.height, width: box.width };
    });
    expect(summaryGeometry.height, `${route.path} disclosure summary is shorter than 44px`).toBeGreaterThanOrEqual(44);
    expect(summaryGeometry.width, `${route.path} disclosure summary has no usable width`).toBeGreaterThan(220);

    await summary.press("Enter");
    await expect(disclosure).toHaveAttribute("open", "");
    await expect(summary).toBeFocused();
    const focusRing = await summary.evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
    });
    expect(focusRing.style, `${route.path} disclosure focus outline is missing`).not.toBe("none");
    expect(focusRing.width, `${route.path} disclosure focus outline has no width`).toBeGreaterThan(0);

    await summary.press("Enter");
    await expect(disclosure).not.toHaveAttribute("open", "");
    await expect(summary).toBeFocused();
    if (route.id === "project-la-jolla" && testInfo.project.name === "mobile-390") {
      const chapters = page.locator("#navbar .chapter-rail-toggle");
      await expect(chapters).toBeVisible();
      await expect(page.locator(".site-brand-name")).toBeHidden();
      await expect(chapters).toBeInViewport({ ratio: 0.99 });
      await expect(page.locator("#navbar .site-brand a").first()).toBeVisible();
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expectMobileChromeInViewport(page, route.path);
    }
  }

  if (["project-build-rhythm", "project-paper-constellation"].includes(route.id)) {
    const story = page.locator(".project-story-beats").first();
    const beats = story.locator(":scope > .project-story-beat");
    const privacyNote = page.locator(".project-story-note--privacy").first();
    if (route.id === "project-build-rhythm") {
      await story.locator("xpath=ancestor::details[1]").evaluate((details) => {
        details.open = true;
      });
    }
    await expect(story).toBeVisible();
    await expect(beats).toHaveCount(3);
    await expect(privacyNote).toBeVisible();

    const beatBoxes = await beats.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top, width: box.width };
      })
    );
    expect(
      beatBoxes.every((box) => box.width >= 220),
      `${route.path} story beats are squeezed`
    ).toBe(true);
    expect(
      beatBoxes.every((box, index) => index === 0 || box.top >= beatBoxes[index - 1].top),
      `${route.path} story beats do not preserve source order`
    ).toBe(true);
    expect(beatBoxes[1].top).toBeGreaterThanOrEqual(beatBoxes[0].bottom);
    expect(beatBoxes[2].top).toBeGreaterThanOrEqual(beatBoxes[1].bottom);

    const measure = await privacyNote.evaluate((element) => {
      const articleBox = element.closest("article").getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return { articleLeft: articleBox.left, articleRight: articleBox.right, left: box.left, right: box.right, width: box.width };
    });
    expect(measure.width, `${route.path} privacy note is squeezed`).toBeGreaterThanOrEqual(220);
    expect(measure.left).toBeGreaterThanOrEqual(measure.articleLeft - 1);
    expect(measure.right).toBeLessThanOrEqual(measure.articleRight + 1);
  }

  if (route.id === "project-openai-build-week") {
    const story = page.locator("[data-openai-build-week-story]");
    const storySteps = story.locator("[data-build-week-step]");
    const receipts = page.locator(".build-week-receipts > li");
    const constellationImages = page.locator(".build-week-constellation-pair img");

    await expect(story).toHaveAttribute("data-state", "ready");
    await expect(storySteps).toHaveCount(6);
    await expect(receipts).toHaveCount(7);
    await expect(constellationImages).toHaveCount(2);
    await storySteps.nth(3).evaluate((step) => {
      const targetTop = window.innerHeight * 0.22;
      window.scrollBy({ top: step.getBoundingClientRect().top - targetTop, behavior: "instant" });
    });
    await expect.poll(() => story.getAttribute("data-active-chapter")).toBe("constellation");
    await constellationImages.first().scrollIntoViewIfNeeded();
    await expect
      .poll(() => constellationImages.evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0)), {
        message: "Build Week constellation evidence did not decode",
      })
      .toBe(true);
    expect(
      await story.evaluate((element) => element.scrollWidth - element.clientWidth),
      "Build Week story overflows its own canvas"
    ).toBeLessThanOrEqual(1);
  }

  if (route.id === "project-build-rhythm") {
    const questions = page.locator(".build-rhythm-questions").first();
    const questionRows = questions.locator(":scope > li");
    const reproduce = page.locator(".site-experiment-reproduce").first();
    await expect(questionRows).toHaveCount(2);
    await expect(questionRows.locator("h3")).toHaveCount(2);
    await expect(reproduce).toBeVisible();
    const boxes = await questionRows.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top, width: box.width };
      })
    );
    expect(
      boxes.every((box) => box.width >= 220),
      "Build Rhythm question rows are squeezed"
    ).toBe(true);
    expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom);

    const reproduceMeasure = await reproduce.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const paragraphBox = element.querySelector("p:not(.project-case-kicker)").getBoundingClientRect();
      return { width: box.width, paragraphWidth: paragraphBox.width };
    });
    expect(reproduceMeasure.width, "Build Rhythm reproduction prose is too wide").toBeLessThanOrEqual(800);
    expect(reproduceMeasure.paragraphWidth, "Build Rhythm reproduction paragraph is too wide").toBeLessThanOrEqual(800);
  }

  if (["project-wall-of-rejection", "project-dogtor-portal"].includes(route.id)) {
    const steps = page.locator("ol.project-storyboard > li");
    await expect(steps).toHaveCount(4);
    const rows = await steps.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
    if (page.viewportSize().width < 600) {
      expect(new Set(rows).size).toBe(4);
    } else {
      expect(rows[0]).toBe(rows[1]);
      expect(rows[2]).toBe(rows[3]);
      expect(rows[2]).toBeGreaterThan(rows[0]);
    }
  }
  if (route.id === "project-paper-constellation") {
    const comparison = page.locator(".paper-constellation-evidence-pair").first();
    await expect(comparison).toHaveAttribute("data-desktop-checkpoint", "e2a5fbd0e6cfd745f3c1b86586c036923ab508c9");
    await expect(comparison).toHaveAttribute("data-desktop-capture-date", "2026-12-29");
    await expect(comparison).toHaveAttribute("data-desktop-source-viewport", "1440x1000");
    await expect(comparison).toHaveAttribute("data-desktop-device-pixel-ratio", "1");
    await expect(comparison).toHaveAttribute("data-desktop-theme", "light");
    await expect(comparison).toHaveAttribute("data-desktop-view", "constellation-active");
    await expect(comparison).toHaveAttribute("data-desktop-state", "no-paper-pinned");
    await expect(comparison).toHaveAttribute("data-desktop-artifact-size", "978x908");
    await expect(comparison).toHaveAttribute("data-mobile-checkpoint", "e2a5fbd0e6cfd745f3c1b86586c036923ab508c9");
    await expect(comparison).toHaveAttribute("data-mobile-capture-date", "2026-12-29");
    await expect(comparison).toHaveAttribute("data-mobile-source-viewport", "390x1000");
    await expect(comparison).toHaveAttribute("data-mobile-theme", "light");
    await expect(comparison).toHaveAttribute("data-mobile-view", "constellation-active");
    await expect(comparison).toHaveAttribute("data-mobile-state", "no-paper-pinned");
    await expect(comparison).toHaveAttribute("data-mobile-artifact-size", "360x270");

    const figures = comparison.locator(":scope > figure");
    await expect(figures).toHaveCount(2);
    const images = figures.locator("img");
    await expect(images).toHaveCount(2);
    const expectedImagePaths = [
      "assets/img/project_pics/paper-constellation/paper-constellation-desktop-1440-light-2026-12-29.png",
      "assets/img/project_pics/paper-constellation/paper-constellation-mobile-trail-390-light-2026-12-29.png",
    ].map((path) => new URL(path, publicRouteUrl("/")).pathname);
    expect(await images.evaluateAll((elements) => elements.map((element) => new URL(element.src).pathname))).toEqual(expectedImagePaths);
    await expect.poll(() => images.evaluateAll((elements) => elements.every((element) => element.complete && element.naturalWidth > 0))).toBe(true);
    const mobileImageBox = await images.nth(1).boundingBox();
    expect(mobileImageBox, "mobile Paper Constellation evidence image has no rendered box").not.toBeNull();
    expect(mobileImageBox.width, "mobile Paper Constellation evidence is upscaled past its source width").toBeLessThanOrEqual(361);

    const figureBoxes = await figures.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top };
      })
    );
    expect(figureBoxes[1].top, "Paper Constellation evidence should stack in reading order").toBeGreaterThan(figureBoxes[0].bottom);
  }

  if (route.id === "project-scholar-lens") {
    const trace = page.locator("[data-scholar-story-trace]");
    const steps = trace.locator(":scope > .scholar-story-trace-steps > .scholar-story-trace-step");
    const annualBars = trace.locator(".scholar-story-year-bar");

    await expect(trace).toBeVisible();
    await expect(trace).toHaveAttribute("data-bibliography-key", "tao2024designweaver");
    await expect(trace).toHaveAttribute("data-lifetime-sync", /^\d{4}-\d{2}-\d{2}$/);
    await expect(trace).toHaveAttribute("data-annual-snapshot", /^\d{4}-\d{2}-\d{2}$/);
    await expect(steps).toHaveCount(3);
    await expect(steps.locator(":scope .scholar-story-trace-label svg")).toHaveCount(3);
    expect(await annualBars.count(), "Scholar Lens trace exposes no dated annual contribution").toBeGreaterThan(0);

    const traceValues = await trace.evaluate((element) => ({
      annualSnapshot: element.dataset.annualSnapshot,
      displayedLifetime: Number.parseInt(element.querySelector(".scholar-story-citation-cue strong")?.textContent || "", 10),
      lifetimeCitations: Number.parseInt(element.dataset.lifetimeCitations || "", 10),
      lifetimeSync: element.dataset.lifetimeSync,
    }));
    expect(traceValues.displayedLifetime).toBe(traceValues.lifetimeCitations);
    expect(traceValues.lifetimeSync >= traceValues.annualSnapshot, "Lifetime sync predates the annual snapshot").toBe(true);

    const stepBoxes = await steps.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top, width: box.width };
      })
    );
    expect(
      stepBoxes.every((box) => box.width >= 220),
      "Scholar Lens evidence cues are squeezed"
    ).toBe(true);
    expect(stepBoxes[1].top).toBeGreaterThan(stepBoxes[0].bottom);
    expect(stepBoxes[2].top).toBeGreaterThan(stepBoxes[1].bottom);

    const evidenceHero = page.locator('.project-case-media[data-evidence-kind="responsive-runtime-crop"]');
    const evidenceImage = evidenceHero.locator("img");
    await expect(evidenceHero).toHaveAttribute("data-evidence-source-commit", "497b222662fa198ad5e6a43d2727cdb06ec3babf");
    await expect(evidenceHero).toHaveAttribute("data-evidence-desktop-source-viewport", "1440x1000");
    await expect(evidenceHero).toHaveAttribute("data-evidence-mobile-source-viewport", "390x1000");
    await expect(evidenceHero).toHaveAttribute("data-evidence-theme", "light");
    await expect(evidenceHero).toHaveAttribute("data-evidence-theme-mode", "noon");
    await expect(evidenceHero).toHaveAttribute("data-evidence-interaction", "keyboard-focus-on-designweaver-title-link");
    await expect(evidenceHero).toHaveAttribute("data-evidence-browser", "Chromium 145.0.7632.6");
    await expect(evidenceImage).toHaveAttribute("alt", "DesignWeaver highlighted in Scholar Lens's responsive publication and citation view");
    await expect(evidenceHero.locator('source[media="(max-width: 767px)"]')).toHaveAttribute(
      "srcset",
      /scholar-lens-designweaver-497b22266-390-light\.png/
    );
    await expect
      .poll(() => evidenceImage.evaluate((image) => new URL(image.currentSrc).pathname))
      .toMatch(testInfo.project.name === "mobile-390" ? /497b22266-390-light\.png$/ : /497b22266-1440-light\.png$/);
  }

  if (route.id === "project-hci-spooder-man") {
    const carousel = page.locator("[data-spooder-image-carousel]");
    const stage = carousel.locator(".hci-spooder-gallery-stage");
    const arrows = carousel.locator(".hci-spooder-gallery-arrow");
    const thumbs = carousel.locator("[data-spooder-image-thumb]");
    const slides = carousel.locator("[data-spooder-image-slide]");
    await expect(stage).toBeVisible();
    await expect(arrows).toHaveCount(2);
    await expect(thumbs).toHaveCount(9);
    await expect(slides).toHaveCount(9);

    const controlSizes = await carousel.locator(".hci-spooder-gallery-arrow, [data-spooder-image-thumb]").evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { height: box.height, width: box.width };
      })
    );
    expect(
      controlSizes.every((size) => size.height >= 44 && size.width >= 44),
      "Spooder carousel controls need 44px targets"
    ).toBe(true);

    await arrows.first().focus();
    await expect(arrows.first()).toBeFocused();
    const focusRing = await arrows.first().evaluate((element) => {
      const style = getComputedStyle(element);
      return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
    });
    expect(focusRing.style).not.toBe("none");
    expect(focusRing.width).toBeGreaterThan(0);

    await stage.focus();
    await stage.press("ArrowRight");
    await expect(thumbs.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(slides.nth(1)).toHaveAttribute("aria-hidden", "false");
    await stage.press("Home");
    await expect(thumbs.first()).toHaveAttribute("aria-current", "true");

    const viewportWidth = page.viewportSize()?.width ?? 0;
    const backToTop = page.locator("#back-to-top");
    const backToTopTarget = viewportWidth <= 575 ? page.locator(".mobile-back-to-top") : backToTop;
    await expect(backToTop).toHaveCount(1);
    await expect(backToTopTarget).toBeVisible();
    const backToTopSize = await backToTopTarget.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return { height: box.height, width: box.width };
    });
    expect(backToTopSize.height).toBeGreaterThanOrEqual(44);
    expect(backToTopSize.width).toBeGreaterThanOrEqual(44);

    if (viewportWidth <= 767) {
      await expect(backToTop).toHaveCSS("visibility", "hidden");
      await expect(backToTop).toHaveCSS("pointer-events", "none");
      await expect(backToTop).toHaveCSS("opacity", "0");
      await expect(slides.first().locator("img")).toHaveCSS("object-fit", "contain");

      const activeThumbIsInsideScroller = async (thumb) =>
        thumb.evaluate((element) => {
          const thumbBox = element.getBoundingClientRect();
          const scrollerBox = element.parentElement.getBoundingClientRect();
          return thumbBox.left >= scrollerBox.left - 1 && thumbBox.right <= scrollerBox.right + 1;
        });

      await stage.press("End");
      await expect(thumbs.last()).toHaveAttribute("aria-current", "true");
      await expect.poll(() => activeThumbIsInsideScroller(thumbs.last())).toBe(true);

      await stage.press("Home");
      await expect.poll(() => activeThumbIsInsideScroller(thumbs.first())).toBe(true);
      await thumbs.first().focus();
      await thumbs.first().press("End");
      await expect(thumbs.last()).toBeFocused();
      await expect.poll(() => activeThumbIsInsideScroller(thumbs.last())).toBe(true);

      const promptCopy = page.locator("[data-spooder-copy-prompt]").first();
      await page.evaluate(() => {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async () => {
              throw new Error("exercise selection fallback");
            },
          },
        });
        document.execCommand = () => true;
      });
      await promptCopy.scrollIntoViewIfNeeded();
      await promptCopy.focus();
      await promptCopy.press("Enter");
      await expect(promptCopy).toBeFocused();
      await expect(promptCopy).toHaveText("Copied");
    }

    await attachScreenshot(page, testInfo, `${route.id}-${theme}-${testInfo.project.name}-interaction`, { fullPage: false });
  }

  if (route.id === "project-ikea-project-cards") {
    const figure = page.locator(".site-experiment-evidence-figure");
    const image = figure.locator("img");
    await expect(image).toHaveAttribute("src", /\/assets\/img\/project_pics\/site-experiments\/ikea-card-expanded\.png$/);
    await expect(image).toHaveAttribute(
      "alt",
      "Projects index with Paper Constellation expanded beside Build Rhythm while other project cards remain visible"
    );
    const caption = figure.locator("figcaption");
    await expect(caption).toContainText("One preview opens in place; the surrounding collection remains readable.");
    await expect(caption.locator(".project-story-provenance")).toContainText("asset checkpoint b51609f0d");
    expect(
      await image.evaluate((element) => ({
        complete: element.complete,
        naturalHeight: element.naturalHeight,
        naturalWidth: element.naturalWidth,
      }))
    ).toEqual({ complete: true, naturalHeight: 650, naturalWidth: 1200 });

    const anatomy = page.locator(".ikea-state-anatomy");
    const stateFrames = anatomy.locator(":scope .ikea-state-frame");
    await expect(anatomy).toHaveAttribute("data-evidence-kind", "annotated-current-state-anatomy");
    await expect(anatomy).toHaveAttribute("data-runtime-contract", "2026-10-17-spring");
    await expect(stateFrames).toHaveCount(3);
    await expect(anatomy.locator("figcaption")).toContainText("it remains readable with reduced motion");
    const stateBoxes = await stateFrames.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, top: box.top, width: box.width };
      })
    );
    // On a tablet the reading grid lines this figure up with the text, so the three frames share 651 px and take 199 each.
    expect(
      stateBoxes.every((box) => box.width >= 195),
      `IKEA state anatomy is squeezed: ${JSON.stringify(stateBoxes)}`
    ).toBe(true);
    if (testInfo.project.name === "mobile-390") {
      expect(stateBoxes[1].top).toBeGreaterThan(stateBoxes[0].bottom);
      expect(stateBoxes[2].top).toBeGreaterThan(stateBoxes[1].bottom);
    } else {
      expect(Math.max(...stateBoxes.map((box) => box.top)) - Math.min(...stateBoxes.map((box) => box.top))).toBeLessThanOrEqual(2);
    }
  }

  if (route.id === "project-designweaver") {
    await expect(page.locator("h2 #dw-scaffold-title")).toBeVisible();
    const scaffold = page.locator("[data-dw-scaffold]");
    await expect(scaffold.locator('[data-dw-tag][aria-pressed="true"]').first()).toBeEnabled();
    await expect(scaffold.locator('[data-dw-tag][aria-pressed="false"]').first()).toBeEnabled();
  }

  if (["project-context-aware-encoding", "project-graphhscn"].includes(route.id)) {
    const image = page.locator(".project-case-hero .project-case-media img");
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute("src", /-teaser\.png/);
    await expect(image).toHaveAttribute("alt", /.+/);
    const shape = await image.evaluate(async (el) => {
      await el.decode();
      return [el.naturalWidth / el.naturalHeight, el.clientWidth / el.clientHeight];
    });
    for (const ratio of shape) expect(ratio).toBeCloseTo(16 / 9, 1);
    const example = page.locator(".route-example");
    const choices = example.getByRole("radio");
    const answers = route.id === "project-graphhscn" ? ["Seven edges", "Three edges"] : ["Library guide", "Opening hours", "Friday entry"];
    await expect(choices).toHaveCount(answers.length);
    await expect(example.getByRole("img")).toHaveAccessibleName(/.+/);
    const height = (await example.boundingBox()).height;
    for (const [index, label] of answers.entries()) {
      if (index) await choices.nth(index - 1).press("ArrowRight");
      await expect(choices.nth(index)).toBeChecked();
      await expect(choices.nth(index)).toHaveAccessibleDescription(new RegExp(label));
      const explanation = example.locator("figcaption > span:visible");
      await expect(explanation).toHaveCount(1);
      await expect(explanation).toContainText(label);
      expect(Math.abs((await example.boundingBox()).height - height)).toBeLessThan(1);
    }
    await choices.first().check();
  }

  if (route.id === "project-homepage-desk-scene") {
    const comparison = page.locator(".desk-scene-evidence-pair").first();
    await comparison.scrollIntoViewIfNeeded();
    const eras = comparison.locator(":scope > .desk-scene-comparison-era");
    await expect(eras).toHaveCount(2);
    expect(await eras.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-desk-comparison-era")))).toEqual([
      "june-exact-commit-replay",
      "july-current",
    ]);

    const june = eras.nth(0);
    await expect(june).toHaveAttribute("data-source-commit", "588e365090e883323d836f5da023f7d40632f096");
    await expect(june).toHaveAttribute("data-source-commit-date", "2026-06-21");
    await expect(june).toHaveAttribute("data-capture-date", "2026-07-16");
    await expect(june).toHaveAttribute("data-capture-viewport", "1440x1000");
    await expect(june).toHaveAttribute("data-capture-theme", "light");
    await expect(june).toHaveAttribute("data-capture-rubric", "default-representation-view");
    await expect(june).toHaveAttribute("data-capture-state", "yellow-submarine-stopped-zero-discoveries");
    await expect(june).toHaveAttribute("data-capture-sequence", "2d-then-mode-switch-only");
    await expect(june).toHaveAttribute("data-capture-device-pixel-ratio", "1");
    await expect(june).toHaveAttribute("data-capture-browser", "Chromium 145.0.7632.6");
    await expect(june).toHaveAttribute("data-model-provenance", "GPT-5.5/xhigh");
    await expect(june.locator(".project-story-provenance")).toContainText("Source 588e36509 · captured July 16");

    const july = eras.nth(1);
    await expect(july).toHaveAttribute("data-capture-date", "2026-07-16");
    await expect(july).toHaveAttribute("data-capture-source", "8fc9bf7d3");
    await expect(july).toHaveAttribute("data-scene-checkpoint", "1b07cea4c");
    await expect(july).toHaveAttribute("data-capture-viewport", "1440x1000");
    await expect(july).toHaveAttribute("data-capture-theme", "light");
    await expect(july).toHaveAttribute("data-capture-rubric", "default-representation-view");
    await expect(july).toHaveAttribute("data-capture-state", "yellow-submarine-stopped-zero-discoveries");
    await expect(july).toHaveAttribute("data-capture-device-pixel-ratio", "3");
    await expect(july).toHaveAttribute("data-webgl-buffer-cap", "near-2x");
    await expect(july).toHaveAttribute("data-model-provenance", "GPT-5.6 Sol/ultra");
    await expect(july.locator(".project-story-provenance")).toContainText("Runtime source 8fc9bf7d3 · accepted scene 1b07cea4c");

    const figures = comparison.locator("[data-desk-evidence-mode]");
    await expect(figures).toHaveCount(4);
    expect(await figures.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-desk-evidence-mode")))).toEqual([
      "2d",
      "3d",
      "2d",
      "3d",
    ]);

    const images = figures.locator("img");
    await expect(images).toHaveCount(4);
    const expectedImagePaths = [
      "assets/img/project_pics/site-experiments/homepage-desk-588e36509-2d-2026-07-16.png",
      "assets/img/project_pics/site-experiments/homepage-desk-588e36509-3d-2026-07-16.png",
      "assets/img/project_pics/site-experiments/homepage-desk-2d-2026-07-16.png",
      "assets/img/project_pics/site-experiments/homepage-desk-3d-2026-07-16.png",
    ].map((path) => new URL(path, publicRouteUrl("/")).pathname);
    expect(await images.evaluateAll((elements) => elements.map((element) => new URL(element.src).pathname))).toEqual(expectedImagePaths);
    expect(await images.evaluateAll((elements) => elements.map((element) => element.alt))).toEqual([
      "Exact replay of commit 588e36509 in the light-theme 2D homepage view, with Sirui's portrait, research slips, and a coffee-stain desk cue",
      "Exact replay of commit 588e36509 in the light-theme 3D homepage view, where a small desk-room stage occupies the right half while a black backdrop obscures much of the page",
      "July 16 homepage capture in the light-theme 2D desk representation with Sirui's portrait, paper research slips, Yellow Submarine queued and stopped, and no discovered record cards",
      "July 16 homepage capture in the light-theme 3D desk representation showing the reciprocal cliff room, onsen, lounge chair, record player, welcome note, and ocean window, with Yellow Submarine stopped and no discoveries",
    ]);
    await expect.poll(() => images.evaluateAll((elements) => elements.every((element) => element.complete && element.naturalWidth > 0))).toBe(true);
    expect(
      await images.evaluateAll((elements) =>
        elements.map((element) => ({
          naturalHeight: element.naturalHeight,
          naturalWidth: element.naturalWidth,
        }))
      )
    ).toEqual([
      { naturalHeight: 1000, naturalWidth: 1440 },
      { naturalHeight: 1000, naturalWidth: 1440 },
      { naturalHeight: 1000, naturalWidth: 1440 },
      { naturalHeight: 1000, naturalWidth: 1440 },
    ]);

    const eraBoxes = await eras.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top };
      })
    );
    const figureBoxes = await figures.evaluateAll((elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top };
      })
    );
    expect(eraBoxes[1].top, "evidence eras should follow the article's reading order").toBeGreaterThan(eraBoxes[0].bottom);
    expect(figureBoxes[1].top, "June 3D should follow June 2D").toBeGreaterThan(figureBoxes[0].bottom);
    expect(figureBoxes[3].top, "July 3D should follow July 2D").toBeGreaterThan(figureBoxes[2].bottom);
  }

  if (route.id === "project-homepage-desk-scene" || route.id === "project-house-in-the-cliff") {
    await exerciseBuildDiary(page, route);
  }

  if (route.id === "secret-locked") {
    await expect(ready).toContainText("locked.");
    await expect(ready.locator("h1")).toHaveText("locked.");
    await expect(page.locator("#sirui-crack-map")).toBeHidden();
  }

  if (route.id === "blog-archive-2026") {
    const archiveRows = page.locator(".archive table tr");
    // The October 23 reflection leads the explicit 2026 fixture; retain every
    // older row in chronological order with compact month/day dates. Posts
    // written after it stand above the fixture, newest first, each as its own
    // _posts file dates, titles and links it: a new post no longer breaks the
    // fixture, and a missing, extra or misplaced one still fails.
    const newer = postsNewerThan("when-the-website-talks-back");
    await expect(archiveRows.locator("th")).toHaveText([
      ...newer.map((post) => post.label),
      "Oct 23",
      "Oct 16",
      "Jul 05",
      "Jul 05",
      "May 23",
      "May 20",
      "May 13",
      "Apr 27",
      "Apr 23",
      "Mar 04",
    ]);
    for (const [index, post] of newer.entries()) {
      await expect(archiveRows.nth(index).getByRole("link", { name: post.title, exact: true })).toHaveAttribute(
        "href",
        new RegExp(`${escapeRegExp(post.permalink)}$`)
      );
    }
    const fixture = newer.length;
    await expect(archiveRows.nth(fixture).getByRole("link", { name: "When the website talks back", exact: true })).toHaveAttribute(
      "href",
      /\/blog\/2026\/when-the-website-talks-back\/$/
    );
    await expect(
      archiveRows.nth(fixture + 1).getByRole("link", { name: "Got to hold an Emmy at the Design Lab retreat!", exact: true })
    ).toHaveAttribute("href", /\/blog\/2026\/design-lab-retreat-emmy\/$/);
    await expect(archiveRows.nth(fixture + 2).getByRole("link", { name: "technical papers i want to remember", exact: true })).toBeVisible();
    await expect(
      archiveRows.nth(fixture + 3).getByRole("link", { name: "specialists, generalists, and AI as distributed cognition", exact: true })
    ).toBeVisible();
    await expect(archiveRows.last().getByRole("link", { name: "an afternoon with don norman", exact: true })).toBeVisible();
  }

  if (testInfo.project.name === "mobile-390") {
    if (route.id === "blog-research-skills") {
      const bridge = page.getByRole("link", { name: "section 3", exact: true });
      const heading = page.getByRole("heading", { name: "3. Learn to write research clearly", exact: true });
      await expect(bridge).toHaveAttribute("href", "#" + (await heading.getAttribute("id")));
    }
    if (route.id === "blog-distributed-cognition") {
      await expectCompactBlogOpening(page);
    }
    if (route.id === "blog-page-2") {
      await expect(page.locator(".featured-posts")).toHaveCount(0);
    }
    if (route.id === "cv") {
      const sections = page.locator("[data-cv-mobile-sections]");
      await expect(sections).toBeVisible();
      await expect(sections).not.toHaveAttribute("open", "");
      await sections.locator("summary").click();
      expect(await sections.locator("a").count()).toBeGreaterThan(4);
      await sections.locator("summary").click();
    }
    if (route.id === "publications") {
      const paperTop = await page.locator(".publication-list-column").evaluate((element) => element.getBoundingClientRect().top);
      const lensTop = await page.locator(".publication-lens-column").evaluate((element) => element.getBoundingClientRect().top);
      expect(paperTop, "mobile publications should place papers before the Scholar lens").toBeLessThan(lensTop);
    }
    if (route.id === "ai-profile") {
      await expect(page.locator("[data-publication-key]")).toHaveCount(7);
      await expect(page.locator('.site-format-link[aria-current="page"]')).toHaveText("AI");
    }
    if (route.id === "github-activity") {
      if (githubActivityState === "ready") {
        for (const width of [320, 350, 390]) {
          await page.setViewportSize({ width, height: 1000 });
          const layout = await page.locator("[data-build-rhythm-overview]").evaluate((node) => {
            const box = node.getBoundingClientRect();
            return {
              left: box.left,
              right: box.right,
              overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              controls: [...node.querySelectorAll("[data-rhythm-view]")].map((button) => {
                const bounds = button.getBoundingClientRect();
                return { left: bounds.left, right: bounds.right, height: bounds.height };
              }),
            };
          });
          expect(layout.overflow, `${width}px Build Rhythm overflows`).toBeLessThanOrEqual(1);
          expect(layout.left).toBeGreaterThanOrEqual(0);
          expect(layout.right).toBeLessThanOrEqual(width);
          expect(layout.controls).toHaveLength(3);
          expect(layout.controls.every((box) => box.left >= 0 && box.right <= width + 1 && box.height >= 44)).toBe(true);
        }
      } else {
        for (const width of [320, 350, 390]) {
          await page.setViewportSize({ width, height: 1000 });
          const awaitingGeometry = await page.locator(".github-activity-unavailable").evaluate((element) => {
            const bounds = element.getBoundingClientRect();
            return {
              left: bounds.left,
              right: bounds.right,
              clientWidth: document.documentElement.clientWidth,
              scrollWidth: document.documentElement.scrollWidth,
            };
          });
          expect(awaitingGeometry.scrollWidth - awaitingGeometry.clientWidth, `${width}px awaiting page overflows`).toBeLessThanOrEqual(1);
          expect(awaitingGeometry.left).toBeGreaterThanOrEqual(0);
          expect(awaitingGeometry.right).toBeLessThanOrEqual(width);
        }
      }
      await page.setViewportSize({ width: 390, height: 1000 });
    }
  }

  await attachScreenshot(page, testInfo, `${route.id}-${theme}-${testInfo.project.name}`, { fullPage: false });

  if (route.id === "projects-index") {
    const shelves = page.getByRole("navigation", { name: "Browse fun projects" });
    await expect(page.locator(".craft-skip")).toHaveAttribute("href", "#fun");
    const shortcuts = await shelves.locator("li a").evaluateAll((links) => links.map((link) => link.href));
    const expected = ALL_SITEWIDE_ROUTES.filter((item) => FUN_PROJECT_ROUTE_IDS.has(item.id)).map((item) => publicRouteUrl(item.path));
    expect(shortcuts.sort()).toEqual(expected.sort());
    for (const [name, slug] of [
      ["Worlds", "la-jolla"],
      ["Interfaces", "p"],
    ]) {
      const summary = shelves.locator("summary").filter({ hasText: name });
      await summary.press("Enter");
      const link = shelves.locator('a[href$="/projects/' + slug + '/"]');
      await expect(link).toBeVisible();
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await summary.press("Space");
      await expect(link).toBeHidden();
    }
    const edition = page.locator('.projects a[href$="/projects/house-in-the-cliff/portfolio/"]');
    await expect(edition).toHaveCount(1);
    await expect(page.locator(".project-category-heading").locator(edition)).toHaveCount(0);
    await expect(page.locator('[data-project-card-slug="house-in-the-cliff"] a[href$="/portfolio/"]')).toHaveCount(1);
    for (const slug of ["context-aware-encoding", "graphhscn"]) {
      const illustration = page.locator(`.project-card-media img[src*="/${slug}/${slug}-teaser.png"]`);
      await expect(illustration).toHaveCount(1);
      await expect(illustration).toHaveAttribute("alt", /.+/);
    }
    // Every fun project keeps its icon in the page; the ones inside a closed deck are drawn when it opens.
    const icons = page.locator(".projects [data-project-card-icon]");
    await expect(icons).toHaveCount(INDEXED_FUN_PROJECT_COUNT);
    expect(await icons.evaluateAll((elements) => elements.every((element) => element.getAttribute("aria-hidden") === "true"))).toBe(true);
    const iconsDrawn = () =>
      icons.evaluateAll((elements) =>
        elements
          .filter((element) => element.getClientRects().length)
          .every((element) => {
            const box = element.getBoundingClientRect();
            return box.width >= 24 && box.width <= 36 && box.height >= 24 && box.height <= 36;
          })
      );
    expect(await iconsDrawn()).toBe(true);

    const driverCard = page.locator("[data-project-card]", {
      has: page.getByRole("heading", { name: "Not A Good Driver", exact: true }),
    });
    await expect(driverCard.locator("[data-project-card-origin]")).toHaveCount(1);
    await expect(driverCard.locator("[data-project-card-evolution]")).toHaveCount(0);
    await expect(page.locator("[data-project-card-evolution]")).toHaveCount(INDEXED_FUN_PROJECT_COUNT - 1);

    // The site experiments are one deck, the website revamp; it opens in place into its projects. Wide screens
    // (at least 992 px) start with it open (2026-10-19); narrower ones open it with a click.
    const revamp = page.locator("[data-project-deck='website-revamp']");
    await revamp.scrollIntoViewIfNeeded();
    if (page.viewportSize().width < 992) {
      await expect(revamp).toHaveAttribute("data-project-deck-state", "closed");
      await revamp.locator(":scope > .card [data-project-deck-trigger]").click({ position: { x: 12, y: 12 } });
    }
    await expect(revamp).toHaveAttribute("data-project-deck-state", "open");
    await expect(page.locator("[data-project-deck-trail]")).toBeVisible();
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              document
                .querySelector("[data-project-deck-stage]")
                .getAnimations({ subtree: true })
                .filter((animation) => animation.playState !== "finished").length
          ),
        { message: "deck motion did not settle" }
      )
      .toBe(0);
    expect(await iconsDrawn()).toBe(true);

    const card = revamp.locator(":scope > [data-project-deck-children] [data-project-card]:not([data-project-deck])").first();
    const trigger = card.locator("[data-project-card-trigger]");
    const panel = card.locator("[data-project-card-panel]");
    const primaryAction = card.locator("[data-project-card-primary-action]");
    const closeButton = card.locator("[data-project-card-close]");
    const story = card.locator("[data-project-card-story]");

    await expect(story).toBeHidden();

    await card.scrollIntoViewIfNeeded();
    // The direct project link sits above the full-card preview button. Click
    // the image corner, where a visitor can open the expanding preview.
    await trigger.click({ position: { x: 12, y: 12 } });
    await expect(card).toHaveAttribute("data-project-card-state", "expanded");
    await expect(panel).toBeVisible();
    await expect(primaryAction).toBeVisible();
    await expect(story).toBeVisible();
    await expect(story.locator("[data-project-card-origin] .project-card-story-label")).toHaveText("Why it began");
    await expect(story.locator("[data-project-card-evolution] .project-card-story-label")).toHaveText("What changed");
    await expect
      .poll(() => card.evaluate((element) => element.getAnimations({ subtree: true }).length), {
        message: `${testInfo.project.name} project preview did not settle`,
      })
      .toBe(0);

    const expandedGeometry = await card.evaluate((element) => {
      const cardBounds = element.getBoundingClientRect();
      const actionBounds = element.querySelector("[data-project-card-primary-action]")?.getBoundingClientRect();
      const closeBounds = element.querySelector("[data-project-card-close]")?.getBoundingClientRect();
      const panelElement = element.querySelector("[data-project-card-panel]");
      const surface = element.querySelector(".card");
      const storyBeatBounds = Array.from(element.querySelectorAll(".project-card-story-beat")).map((beat) => beat.getBoundingClientRect());
      return {
        actionHeight: actionBounds?.height ?? 0,
        actionWidth: actionBounds?.width ?? 0,
        cardLeft: cardBounds.left,
        cardRight: cardBounds.right,
        closeHeight: closeBounds?.height ?? 0,
        closeWidth: closeBounds?.width ?? 0,
        documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        panelAnimationName: panelElement ? getComputedStyle(panelElement).animationName : null,
        storyBeatWidths: storyBeatBounds.map((box) => box.width),
        surfaceClipPath: surface ? getComputedStyle(surface).clipPath : null,
      };
    });
    expect(expandedGeometry.actionHeight).toBeGreaterThanOrEqual(44);
    expect(expandedGeometry.actionWidth).toBeGreaterThan(80);
    expect(expandedGeometry.cardLeft).toBeGreaterThanOrEqual(-1);
    expect(expandedGeometry.cardRight).toBeLessThanOrEqual(page.viewportSize().width + 1);
    expect(expandedGeometry.closeHeight).toBeGreaterThanOrEqual(44);
    expect(expandedGeometry.closeWidth).toBeGreaterThanOrEqual(44);
    expect(expandedGeometry.documentOverflow).toBeLessThanOrEqual(1);
    expect(expandedGeometry.panelAnimationName).toBe("none");
    expect(expandedGeometry.storyBeatWidths.every((width) => width >= 200)).toBe(true);
    expect(expandedGeometry.surfaceClipPath).toBe("none");

    await card.evaluate((element) => {
      const navBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom || 0;
      const cardTop = element.getBoundingClientRect().top;
      window.scrollBy({ top: cardTop - navBottom - 12, behavior: "instant" });
    });
    await attachScreenshot(page, testInfo, `projects-index-expanded-${theme}-${testInfo.project.name}`, { fullPage: false });

    await closeButton.evaluate((button) => button.click());
    await expect(card).toHaveAttribute("data-project-card-state", "collapsed");
    await expect(panel).toBeHidden();
    await expect.poll(() => card.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
    expect(runtimeErrors, `${route.path} project preview raised browser runtime errors`).toEqual([]);
  }

  if (theme === "light" && route.fullPage && ["desktop-1440", "mobile-390"].includes(testInfo.project.name)) {
    if (route.id === "home") {
      await exerciseScrollReveals(page, { selector: ".home-reveal", visibleClass: "home-visible" });
    }
    if (route.id === "publications") {
      await exerciseScrollReveals(page, {
        selector: ".publications ol.bibliography > li.site-reveal",
        visibleClass: "site-visible",
      });
    }
    if (route.id === "projects-index") {
      // Cards inside a closed deck are revealed with their level, not by scrolling.
      await exerciseScrollReveals(page, {
        selector: ".projects .card.site-reveal:not([hidden] *):not(.is-folded *)",
        visibleClass: "site-visible",
      });
    }
    await attachScreenshot(page, testInfo, `${route.id}-light-${testInfo.project.name}-full-page`, { fullPage: true });
  }
}

test("Build Week story exposes a complete reduced-motion view", async ({ page }, testInfo) => {
  test.skip(
    !["desktop-1440", "mobile-390"].includes(testInfo.project.name),
    "one desktop and one mobile viewport cover the reduced-motion story contract"
  );

  const runtimeErrors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparePage(page, "light");
  const response = await page.goto(publicRouteUrl("/projects/openai-build-week/"), { waitUntil: "domcontentloaded" });
  expect(response).not.toBeNull();
  expect(response.status()).toBeLessThan(400);

  const story = page.locator("[data-openai-build-week-story]");
  await expect(story).toHaveAttribute("data-state", "ready");
  await expect(story).toHaveAttribute("data-active-chapter", "all");
  await expect(story.locator("[data-build-week-step]")).toHaveCount(6);
  await expect(story.locator("[data-build-week-chapter]")).toHaveCount(6);
  expect(await story.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);

  await page.evaluate(() => window.scrollTo(0, 0));
  await attachScreenshot(page, testInfo, `openai-build-week-hero-${testInfo.project.name}`, { fullPage: false });
  await story.scrollIntoViewIfNeeded();
  await attachScreenshot(page, testInfo, `openai-build-week-reduced-${testInfo.project.name}`, { fullPage: false });
  expect(runtimeErrors, "Build Week reduced-motion view raised browser runtime errors").toEqual([]);
});

for (const route of SITEWIDE_ROUTES) {
  test(`public route: ${route.id}`, async ({ page, context }, testInfo) => {
    for (const [index, theme] of SITEWIDE_ROUTE_THEMES.entries()) {
      const themePage = index === 0 ? page : await context.newPage();
      await exercisePublicRoute(themePage, route, theme, testInfo);
      // Headless pages can both remain visible and render their coastal worlds.
      // Release each completed theme before opening the next one; keep the
      // failing/current page open for Playwright's error screenshot and trace.
      if (index < SITEWIDE_ROUTE_THEMES.length - 1) await themePage.close();
    }
  });
}

test("Wall of Rejection capture state remains exactly reproducible", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one exact 700x1000 source viewport covers the archived Wall state");

  await page.setViewportSize({ width: 700, height: 1000 });
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  const response = await page.goto(publicRouteUrl("/publications/#wall-of-rejection-title"), { waitUntil: "domcontentloaded" });
  expect(response).not.toBeNull();
  expect(response.status()).toBeLessThan(400);

  const wall = page.locator(".wall-of-rejection");
  const highlights = wall.locator('[data-rejection-view-button][data-rejection-view-target="highlights"]');
  await expect(wall).toBeVisible();
  await highlights.click();
  await expect(highlights).toHaveAttribute("aria-pressed", "true");

  const visibleCards = wall.locator("[data-rejection-card]:visible");
  await expect(visibleCards).toHaveCount(5);
  const chi = wall.locator('[data-rejection-card][data-rejection-source-id="chi-rejection"]:visible');
  await chi.click();
  await expect(chi).toHaveAttribute("aria-expanded", "true");
  await expect(chi).toHaveClass(/rejection-badge-pinned/);

  const receipt = wall.locator("[data-rejection-receipt-tray]");
  await expect(receipt).toBeVisible();
  await expect(receipt).toHaveClass(/rejection-receipt-tray-pinned/);
  await expect(receipt).toContainText("CHI 2026 did not accept this paper");
  await expect(wall.locator(".rejection-xp-panel")).toContainText("38 / 50 XP");
  await expect(wall.locator("[data-rejected-title], [data-draft], [data-collaborator-note], [data-future-venue]")).toHaveCount(0);
  expect(await wall.innerText()).not.toMatch(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);

  await attachScreenshot(page, testInfo, "wall-of-rejection-dd801b99-700-noon-highlights-chi-open", { locator: wall });
  expect(runtimeErrors, "Wall exact capture state raised browser runtime errors").toEqual([]);
});

test("coastal time modes settle coherently across representative human routes", async ({ page }, testInfo) => {
  test.setTimeout(180000);
  test.skip(
    !["desktop-1440", "mobile-390"].includes(testInfo.project.name),
    "one desktop and one mobile viewport cover the sitewide time-mode contract"
  );

  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "morning");

  for (const route of COASTAL_THEME_ROUTE_SAMPLES) {
    const response = await page.goto(publicRouteUrl(route.path), { waitUntil: "domcontentloaded" });
    expect(response, `${route.path} did not return a document response`).not.toBeNull();
    expect(response.status(), `${route.path} returned HTTP ${response.status()}`).toBeLessThan(400);
    await expect(page.locator(route.readySelector).first()).toBeVisible();
    await expect(page.locator(route.surfaceSelector).first()).toBeAttached();
    await stabilizeVisuals(page);

    const samples = {};
    for (const theme of COASTAL_THEME_MODES) {
      await switchToCoastalThemeMode(page, theme);
      const first = await readSettledCoastalThemeSample(page, route.surfaceSelector);
      await page.waitForTimeout(80);
      const repeated = await readSettledCoastalThemeSample(page, route.surfaceSelector);

      expect(repeated, `${route.path} ${theme.mode} chrome or surface kept changing after theme settlement`).toEqual(first);
      expect(first.transitioning, `${route.path} ${theme.mode} retained html.transition`).toBe(false);
      expect(first.themeTransitionCount, `${route.path} ${theme.mode} retained a running color transition`).toBe(0);
      expect(first.attributes).toEqual({
        computedTheme: theme.computedTheme,
        mode: theme.mode,
        setting: theme.mode,
      });
      expect(first.session).toEqual({ manual: "true", mode: theme.mode });
      expect(first.colorScheme).toBe(theme.computedTheme);
      expect(first.darkIntegrationClass).toBe(theme.computedTheme === "dark");
      expect(first.controlSelections.length, `${route.path} has no time-mode control`).toBeGreaterThan(0);
      expect(
        first.controlSelections.every((selection) => selection.activeCount === 1 && selection.activeMode === theme.mode),
        `${route.path} ${theme.mode} left a theme control in a mixed state`
      ).toBe(true);
      expect(first.toggleLabels.length).toBe(first.controlSelections.length);
      expect(
        first.toggleLabels.every(
          ({ ariaLabel, title }) =>
            ariaLabel === `Change theme. Current theme: ${theme.label}. Time of day, style and sound` && title === "Time of day, style and sound"
        ),
        `${route.path} ${theme.mode} left stale theme-control labels`
      ).toBe(true);
      expect(Object.values(first.semantic).every(Boolean), `${route.path} ${theme.mode} has an empty semantic color role`).toBe(true);
      expect(first.settledChrome.body.background).not.toBe("rgba(0, 0, 0, 0)");
      expect(first.settledChrome.navbar.background).not.toBe("rgba(0, 0, 0, 0)");
      expect(first.settledChrome.surface.background).not.toBe("rgba(0, 0, 0, 0)");
      expect(first.settledChrome.footer.background).not.toBe("rgba(0, 0, 0, 0)");
      samples[theme.mode] = first;
      if (route.path === "/projects/" && theme.mode === "afternoon") {
        await attachScreenshot(page, testInfo, `coastal-projects-afternoon-${testInfo.project.name}`, { fullPage: false });
      }
      if (route.path === "/") {
        await attachScreenshot(page, testInfo, `coastal-home-${theme.mode}-${testInfo.project.name}`, { fullPage: false });
      }
    }

    for (const [earlier, later] of [
      ["morning", "noon"],
      ["noon", "afternoon"],
    ]) {
      const earlierSample = samples[earlier];
      const laterSample = samples[later];
      expect(
        changedRoleCount(earlierSample.semantic, laterSample.semantic),
        `${route.path} ${earlier} and ${later} need meaningfully different semantic color roles`
      ).toBeGreaterThanOrEqual(8);
      expect(
        changedRoleCount(earlierSample.settledChrome, laterSample.settledChrome),
        `${route.path} ${earlier} and ${later} need visibly different settled surfaces and chrome`
      ).toBeGreaterThanOrEqual(3);
      expect(earlierSample.semantic.background).not.toBe(laterSample.semantic.background);
      expect(earlierSample.semantic.primary).not.toBe(laterSample.semantic.primary);
      expect(earlierSample.settledChrome.navbar).not.toEqual(laterSample.settledChrome.navbar);
      expect(earlierSample.settledChrome.surface).not.toEqual(laterSample.settledChrome.surface);
    }
  }

  expect(runtimeErrors, "sitewide coastal time-mode matrix raised browser runtime errors").toEqual([]);
});

test("sun arc moves the time of day, hands it back to the clock, and pauses motion sitewide", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one viewport covers the control's behavior");
  const runtimeErrors = collectRuntimeErrors(page);
  await page.clock.install({ time: new Date("2026-10-13T13:20:00-07:00") });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const root = page.locator("html");
  const now = page.locator("#theme-menu [data-sun-now]");
  const motion = page.locator("#theme-menu [data-motion-toggle]");
  const reducedQuery = () => page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  await expect(root).toHaveAttribute("data-theme-mode", "noon");

  await page.locator("#theme-toggle").click();
  const knob = page.locator("#theme-menu [data-sun-knob]");
  await expect(knob).toBeFocused();
  await expect(knob).toHaveAttribute("aria-valuetext", "Noon, 1:20 pm");
  await expect(now).toHaveAttribute("aria-pressed", "true");

  // Keys: eight hours later is evening, and the site follows the chosen hour, not the clock.
  for (let step = 0; step < 8; step++) await knob.press("PageUp");
  await expect(knob).toHaveAttribute("aria-valuetext", "Evening, 9:20 pm");
  await expect(root).toHaveAttribute("data-theme-mode", "evening");
  await expect(now).toHaveAttribute("aria-pressed", "false");
  expect(await root.evaluate((element) => element.style.getPropertyValue("--site-sky"))).toMatch(/^\d+ \d+ \d+$/);

  // Pointer: drag the sun over to the morning side of the day arc.
  const box = await page.locator("#theme-menu [data-sun-arc]").boundingBox();
  const point = (x, y) => [box.x + (x / 240) * box.width, box.y + (y / 124) * box.height];
  await page.mouse.move(...point(196, 99));
  await page.mouse.down();
  await page.mouse.move(...point(120, 18), { steps: 6 });
  await page.mouse.move(...point(45, 40), { steps: 6 });
  await page.mouse.up();
  await expect(root).toHaveAttribute("data-theme-mode", "morning");
  await expect(knob).toHaveAttribute("aria-valuetext", /^Morning, /);

  // Pause motion: every reduced-motion query now matches, and the choice survives a reload.
  await motion.click();
  await expect(motion).toHaveAttribute("aria-checked", "true");
  await expect(root).toHaveAttribute("data-motion", "paused");
  expect(await reducedQuery()).toBe(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(root).toHaveAttribute("data-motion", "paused");
  await expect(root).toHaveAttribute("data-theme-mode", "morning");
  await page.locator("#theme-toggle").click();
  await motion.click();
  await expect(root).not.toHaveAttribute("data-motion", "paused");
  expect(await reducedQuery()).toBe(false);

  // Now hands the time back to the clock.
  await now.click();
  await expect(root).toHaveAttribute("data-theme-mode", "noon");
  await expect(now).toHaveAttribute("aria-pressed", "true");
  expect(runtimeErrors).toEqual([]);
});

test("Now keeps following the clock through dusk and a new page", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name));
  const runtimeErrors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-10-19T18:22:00-07:00"));
  await page.goto(publicRouteUrl("/publications/"), { waitUntil: "domcontentloaded" });
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme-mode", "afternoon");
  await page.evaluate(() => {
    const menu = document.querySelector("#theme-menu");
    // Now can be chosen before the last key's delayed commit.
    menu.querySelector("[data-sun-knob]").dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", bubbles: true }));
    menu.querySelector("[data-sun-now]").click();
  });
  await page.waitForTimeout(400);
  await expect(page.locator("#theme-menu [data-sun-now]")).toHaveAttribute("aria-pressed", "true");
  await page.clock.setFixedTime(new Date("2026-10-19T18:23:00-07:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(root).toHaveAttribute("data-theme-mode", "evening");
  await expect(root).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => ["theme", "theme-manual", "site-time"].map((key) => sessionStorage.getItem(key)))).toEqual([null, null, null]);
  // A session carried over from the previous loader can still contain yesterday's automatic mode.
  await page.evaluate(() => sessionStorage.setItem("theme", "afternoon"));
  await page.goto(publicRouteUrl("/blog/"), { waitUntil: "domcontentloaded" });
  await expect(root).toHaveAttribute("data-theme-mode", "evening");
  await page.evaluate(() => setThemeSetting("morning"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(root).toHaveAttribute("data-theme-mode", "morning");
  expect(runtimeErrors).toEqual([]);
});

test("all project cards disclose and recover their stories", async ({ page }, testInfo) => {
  test.setTimeout(180000);
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "desktop and mobile exercise every expandable story");

  const runtimeErrors = collectRuntimeErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preparePage(page, "light");
  const response = await page.goto(publicRouteUrl("/projects/"), { waitUntil: "domcontentloaded" });
  expect(response).not.toBeNull();
  expect(response.status()).toBeLessThan(400);
  await stabilizeVisuals(page);

  // Decks (the website revamp, the 3D home, the Graphics Lab) disclose their story as the banner of the
  // level they open; every other card previews in place inside its level (2026-10-18).
  const cards = page.locator(".projects [data-project-card]").filter({ has: page.locator("[data-project-card-story]") });
  await expect(cards).toHaveCount(INDEXED_FUN_PROJECT_COUNT);
  await expect(page.locator(".projects [data-project-card-origin]")).toHaveCount(INDEXED_FUN_PROJECT_COUNT);
  await expect(page.locator(".projects [data-project-card-evolution]")).toHaveCount(INDEXED_FUN_PROJECT_COUNT - 1);
  await expect(page.locator(".projects [data-project-card-state='expanded']")).toHaveCount(0);
  const decks = page.locator(".projects [data-project-deck]");
  await expect(decks).toHaveCount(3);

  for (let index = 0; index < 3; index += 1) {
    const deck = decks.nth(index);
    const slug = await deck.getAttribute("data-project-deck");
    const parent = await deck.getAttribute("data-project-deck-parent");
    await page.evaluate((target) => window.SiteDecks.go(target || ""), parent);
    const surface = deck.locator(":scope > .card");
    const deckTrigger = surface.locator("[data-project-deck-trigger]");
    await deckTrigger.scrollIntoViewIfNeeded();
    await deckTrigger.focus();
    await deckTrigger.press("Enter");
    await expect(deck, `${slug} deck did not open`).toHaveAttribute("data-project-deck-state", "open");
    await expect(deckTrigger).toHaveAttribute("aria-expanded", "true");
    const notes = surface.getByRole("button", { name: "Project notes", exact: true });
    if (page.viewportSize().width < 768) {
      await expect(notes).toHaveAttribute("aria-expanded", "false");
      await expect(surface.locator("[data-project-card-story]")).toBeHidden();
      await expect(deck.locator(":scope > [data-project-deck-children]")).toBeInViewport();
      await notes.press("Enter");
      await expect(notes).toHaveAttribute("aria-expanded", "true");
    } else {
      await expect(notes).toBeHidden();
    }
    await expect(surface.locator(":scope [data-project-card-origin]")).toBeVisible();
    await expect(surface.locator("[data-project-card-primary-action]")).toBeVisible();
    await expect(page.locator(`[data-project-deck-trail] li[aria-current] .project-trail-full`)).toHaveText(
      (await surface.locator(".card-title").innerText()).trim()
    );
    const closeDeck = surface.locator("[data-project-deck-close]");
    const closeBox = await closeDeck.boundingBox();
    expect(closeBox.width, `${slug} close action is narrower than 44px`).toBeGreaterThanOrEqual(44);
    expect(closeBox.height, `${slug} close action is shorter than 44px`).toBeGreaterThanOrEqual(44);
    await closeDeck.focus();
    await closeDeck.press("Enter");
    await expect(deck, `${slug} deck did not close`).toHaveAttribute("data-project-deck-state", "closed");
    await expect(deckTrigger, `${slug} did not return focus to its deck`).toBeFocused();
    await expect(surface.locator(".card-title")).toBeInViewport();
  }

  const previews = page.locator(".projects [data-project-card]:not([data-project-deck])").filter({ has: page.locator("[data-project-card-story]") });
  await expect(previews).toHaveCount(INDEXED_FUN_PROJECT_COUNT - 3);
  for (let index = 0; index < INDEXED_FUN_PROJECT_COUNT - 3; index += 1) {
    const card = previews.nth(index);
    await page.evaluate((target) => window.SiteDecks.go(target || ""), await card.getAttribute("data-project-deck-parent"));
    const title = (await card.locator(".card-title").innerText()).trim();
    const trigger = card.locator("[data-project-card-trigger]");
    const panel = card.locator("[data-project-card-panel]");
    const primaryAction = card.locator("[data-project-card-primary-action]");
    const closeButton = card.locator("[data-project-card-close]");
    const story = card.locator("[data-project-card-story]");
    const origin = story.locator("[data-project-card-origin]");
    const evolution = story.locator("[data-project-card-evolution]");

    if (title === "Scholar Lens") {
      const image = card.locator(".project-card-img");
      await image.evaluate((element) => element.decode());
      const responsiveEvidence = await image.evaluate((element) => ({
        currentPath: new URL(element.currentSrc).pathname,
        naturalHeight: element.naturalHeight,
        naturalWidth: element.naturalWidth,
      }));
      if (testInfo.project.name === "mobile-390") {
        expect(responsiveEvidence.currentPath).toMatch(/scholar-lens-designweaver-497b22266-390-light\.png$/);
        expect(responsiveEvidence).toMatchObject({ naturalHeight: 270, naturalWidth: 360 });
      } else {
        expect(responsiveEvidence.currentPath).toMatch(/scholar-lens-designweaver-497b22266-1440-light\.png$/);
        expect(responsiveEvidence).toMatchObject({ naturalHeight: 900, naturalWidth: 1440 });
      }
    }

    await card.scrollIntoViewIfNeeded();
    await trigger.focus();
    await expect(trigger, `${title} preview trigger cannot receive focus`).toBeFocused();
    await trigger.press("Enter");

    await expect(card, `${title} did not expand`).toHaveAttribute("data-project-card-state", "expanded");
    await expect(page.locator(".projects [data-project-card-state='expanded']")).toHaveCount(1);
    await expect(panel).toBeVisible();
    await expect(story).toBeVisible();
    await expect(primaryAction).toBeVisible();
    await expect(primaryAction, `${title} keyboard expansion did not advance focus`).toBeFocused();
    await expect(origin.locator(".project-card-story-label")).toHaveText("Why it began");
    expect((await origin.locator("p:last-child").innerText()).trim().length, `${title} origin story is too slight`).toBeGreaterThan(30);

    if (title === "Not A Good Driver") {
      await expect(evolution).toHaveCount(0);
    } else {
      await expect(evolution).toHaveCount(1);
      await expect(evolution.locator(".project-card-story-label")).toHaveText("What changed");
      expect((await evolution.locator("p:last-child").innerText()).trim().length, `${title} evolution story is too slight`).toBeGreaterThan(30);
    }

    await expect
      .poll(() => card.evaluate((element) => element.getAnimations({ subtree: true }).length), {
        message: `${title} expanded preview did not settle`,
      })
      .toBe(0);

    const geometry = await card.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const action = element.querySelector("[data-project-card-primary-action]")?.getBoundingClientRect();
      const close = element.querySelector("[data-project-card-close]")?.getBoundingClientRect();
      const storyBeats = Array.from(element.querySelectorAll(".project-card-story-beat"));
      return {
        actionHeight: action?.height ?? 0,
        actionWidth: action?.width ?? 0,
        cardLeft: bounds.left,
        cardRight: bounds.right,
        closeHeight: close?.height ?? 0,
        closeWidth: close?.width ?? 0,
        documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        clippedStoryBeats: storyBeats.filter((beat) => beat.scrollWidth > beat.clientWidth + 1 || beat.scrollHeight > beat.clientHeight + 1).length,
        storyBeatWidths: storyBeats.map((beat) => beat.getBoundingClientRect().width),
      };
    });
    expect(geometry.actionHeight, `${title} primary action is shorter than 44px`).toBeGreaterThanOrEqual(44);
    expect(geometry.actionWidth, `${title} primary action is narrower than 44px`).toBeGreaterThanOrEqual(44);
    expect(geometry.closeHeight, `${title} close action is shorter than 44px`).toBeGreaterThanOrEqual(44);
    expect(geometry.closeWidth, `${title} close action is narrower than 44px`).toBeGreaterThanOrEqual(44);
    expect(geometry.cardLeft, `${title} expands left of the viewport`).toBeGreaterThanOrEqual(-1);
    expect(geometry.cardRight, `${title} expands right of the viewport`).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
    expect(geometry.documentOverflow, `${title} expansion creates horizontal overflow`).toBeLessThanOrEqual(1);
    expect(geometry.clippedStoryBeats, `${title} clips expanded story copy`).toBe(0);
    expect(
      geometry.storyBeatWidths.every((width) => width >= 200),
      `${title} expanded story is squeezed`
    ).toBe(true);

    await closeButton.focus();
    await expect(closeButton).toBeFocused();
    await closeButton.press("Enter");
    await expect(card, `${title} did not close`).toHaveAttribute("data-project-card-state", "collapsed");
    await expect(page.locator(".projects [data-project-card-state='expanded']")).toHaveCount(0);
    await expect(panel).toBeHidden();
    await expect(trigger, `${title} did not restore focus to its preview trigger`).toBeFocused();
  }

  expect(runtimeErrors, "project-card expansion raised browser runtime errors").toEqual([]);
});

test("all fun stories fit a high-DPR scaled canvas", async ({ browser }, testInfo) => {
  test.setTimeout(180000);
  test.skip(testInfo.project.name !== "desktop-1440", "one Chromium context covers the high-DPR effective viewport");

  const routes = ALL_SITEWIDE_ROUTES.filter((route) => FUN_PROJECT_ROUTE_IDS.has(route.id));
  expect(routes).toHaveLength(FUN_PROJECT_ROUTE_IDS.size);

  // A 720x500 CSS viewport at DPR 2 retains a 1440x1000 pixel canvas while
  // independently exercising the compact responsive layout.
  const context = await browser.newContext({
    deviceScaleFactor: 2,
    locale: "en-US",
    screen: { width: 1440, height: 1000 },
    timezoneId: "America/Los_Angeles",
    viewport: { width: 720, height: 500 },
  });
  const page = await context.newPage();
  const runtimeErrors = collectRuntimeErrors(page);

  try {
    await preparePage(page, "light");
    for (const route of routes) {
      const response = await page.goto(publicRouteUrl(route.path), { waitUntil: "domcontentloaded" });
      expect(response, `${route.path} has no response at the scaled viewport`).not.toBeNull();
      expect(response.status(), `${route.path} failed at the scaled viewport`).toBeLessThan(400);
      await expect(page.locator(route.readySelector).first()).toBeVisible();
      await page.evaluate(async () => {
        if (document.fonts?.ready) await document.fonts.ready;
      });
      await stabilizeVisuals(page);

      const geometry = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        devicePixelRatio: window.devicePixelRatio,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(geometry.clientWidth).toBe(720);
      expect(geometry.devicePixelRatio).toBe(2);
      expect(geometry.scrollWidth - geometry.clientWidth, `${route.path} overflows at the scaled viewport`).toBeLessThanOrEqual(1);

      const hero = page.locator(".project-case-hero").first();
      const copy = hero.locator(":scope > .project-case-copy");
      const media = hero.locator(":scope > .project-case-media");
      await expect(copy).toBeVisible();
      if ((await media.count()) > 0) {
        await expect(media).toBeVisible();
        const order = await hero.evaluate((element) => {
          const copyBox = element.querySelector(":scope > .project-case-copy")?.getBoundingClientRect();
          const mediaBox = element.querySelector(":scope > .project-case-media")?.getBoundingClientRect();
          return copyBox && mediaBox ? { copyTop: copyBox.top, mediaTop: mediaBox.top } : null;
        });
        expect(order, `${route.path} has no measurable hero at the scaled viewport`).not.toBeNull();
        expect(order.mediaTop, `${route.path} puts media before its story at the scaled viewport`).toBeGreaterThan(order.copyTop);
      }

      expect(runtimeErrors, `${route.path} raised errors at DPR 2`).toEqual([]);
      runtimeErrors.length = 0;
    }
  } finally {
    await context.close();
  }
});

test("all fun stories reflow at 200% root text size", async ({ page }, testInfo) => {
  test.setTimeout(180000);
  test.skip(testInfo.project.name !== "desktop-1440", "one desktop context covers text-only 200% reflow");

  const routes = ALL_SITEWIDE_ROUTES.filter((route) => FUN_PROJECT_ROUTE_IDS.has(route.id));
  expect(routes).toHaveLength(FUN_PROJECT_ROUTE_IDS.size);
  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");

  for (const route of routes) {
    const response = await page.goto(publicRouteUrl(route.path), { waitUntil: "domcontentloaded" });
    expect(response, `${route.path} has no response at 200% root text size`).not.toBeNull();
    expect(response.status(), `${route.path} failed at 200% root text size`).toBeLessThan(400);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect(page.locator(route.readySelector).first()).toBeVisible();
    await page.evaluate(async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await stabilizeVisuals(page);

    const geometry = await page.evaluate(() => {
      const root = document.documentElement;
      const textElements = Array.from(
        document.querySelectorAll(
          ".project-case-copy h1, .project-case-copy p, .project-detail article > p, .project-detail article > h2, .project-case-summary p, .project-story-beat h3, .project-story-beat p, .scholar-story-trace h3, .scholar-story-trace p, .project-story-note h2, .project-story-note p, .site-experiment-reproduce h2, .site-experiment-reproduce p, .site-experiment-evidence-figure figcaption"
        )
      ).filter((element) => element.getClientRects().length > 0 && !element.matches(".sr-only, .visually-hidden"));
      const controls = Array.from(document.querySelectorAll(".project-case-actions a, details.project-story-disclosure > summary")).filter(
        (element) => element.getClientRects().length > 0
      );
      return {
        clippedText: textElements
          .filter((element) => {
            const style = getComputedStyle(element);
            const clips = (value) => ["auto", "clip", "hidden", "scroll"].includes(value);
            return (
              (clips(style.overflowX) && element.scrollWidth > element.clientWidth + 1) ||
              (clips(style.overflowY) && element.scrollHeight > element.clientHeight + 1)
            );
          })
          .map((element) => element.textContent.replace(/\s+/g, " ").trim().slice(0, 80)),
        controlSizes: controls.map((element) => {
          const box = element.getBoundingClientRect();
          return { height: box.height, width: box.width };
        }),
        fontSize: Number.parseFloat(getComputedStyle(root).fontSize),
        overflow: Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth,
        textCount: textElements.length,
      };
    });

    expect(geometry.fontSize, `${route.path} did not receive 200% root text`).toBe(32);
    expect(geometry.overflow, `${route.path} overflows with 200% root text`).toBeLessThanOrEqual(1);
    expect(geometry.textCount, `${route.path} exposes too little story text for a reflow check`).toBeGreaterThan(5);
    expect(geometry.clippedText, `${route.path} clips text at 200%: ${geometry.clippedText.join(" | ")}`).toEqual([]);
    expect(geometry.controlSizes.length, `${route.path} exposes no story controls at 200%`).toBeGreaterThan(1);
    expect(
      geometry.controlSizes.every((box) => box.height >= 44 && box.width >= 44),
      `${route.path} has an undersized control at 200% root text`
    ).toBe(true);
    expect(runtimeErrors, `${route.path} raised errors at 200% root text`).toEqual([]);
    runtimeErrors.length = 0;
  }
});

test("Human focus and AI research keep reciprocal format context", async ({ page, browser }, testInfo) => {
  test.setTimeout(120000);
  test.skip(testInfo.project.name !== "desktop-1440", "one browser covers the reciprocal format journey");

  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  const humanFocusUrl = new URL(publicRouteUrl("/"));
  humanFocusUrl.hash = "#focus";
  const aiResearchUrl = new URL(publicRouteUrl("/ai/"));
  aiResearchUrl.hash = "#research";

  await page.addInitScript(() => {
    window.__formatArrivalTargets = [];
    window.addEventListener("home-active-section-change", () => {
      queueMicrotask(() => {
        if (location.hash !== "#focus") return;
        const link = document.querySelector('[data-site-format="ai"]');
        if (link) window.__formatArrivalTargets.push(new URL(link.getAttribute("href"), location.href).href);
      });
    });
  });

  await page.goto(humanFocusUrl.href, { waitUntil: "domcontentloaded" });
  const focusAiLink = page.locator('[data-site-format="ai"]');
  await expect.poll(async () => new URL((await focusAiLink.getAttribute("href")) || "", page.url()).href).toBe(aiResearchUrl.href);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#focus")).toBeInViewport({ ratio: 0.5 });
  const arrivalTargets = await page.evaluate(() => window.__formatArrivalTargets);
  await testInfo.attach("human-focus-arrival-targets", {
    body: Buffer.from(JSON.stringify({ arrivalTargets, performanceBenchmark: false }, null, 2)),
    contentType: "application/json",
  });
  expect(arrivalTargets.length).toBeGreaterThan(0);
  expect(arrivalTargets.every((target) => target === aiResearchUrl.href)).toBe(true);
  await expect(focusAiLink).toHaveAttribute("rel", /(?:^|\s)alternate(?:\s|$)/);
  await focusAiLink.focus();
  await expect(focusAiLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(aiResearchUrl.href);
  // The URL commits before DOMContentLoaded. Chromium then handles the #research fragment, whose section cannot take
  // focus, and moves focus back to <body>. Focusing earlier raced that (CI d684c7eb2), so wait for the page to load.
  await page.waitForLoadState("load");

  const researchHumanLink = page.locator('[data-site-format="human"]');
  await expect.poll(async () => new URL((await researchHumanLink.getAttribute("href")) || "", page.url()).href).toBe(humanFocusUrl.href);
  await expect(researchHumanLink).toHaveAttribute("rel", /(?:^|\s)alternate(?:\s|$)/);
  await attachScreenshot(page, testInfo, "ai-research-reciprocal-format-desktop-1440", { fullPage: false });
  await researchHumanLink.focus();
  await expect(researchHumanLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(humanFocusUrl.href);
  await page.goBack();
  await expect(page).toHaveURL(aiResearchUrl.href);
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="human"]').getAttribute("href")) || "", page.url()).href)
    .toBe(humanFocusUrl.href);

  const noScriptContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const noScriptPage = await noScriptContext.newPage();
  try {
    await noScriptPage.goto(humanFocusUrl.href, { waitUntil: "domcontentloaded" });
    const noScriptAiLink = noScriptPage.locator('[data-site-format="ai"]');
    const noScriptAiTarget = new URL((await noScriptAiLink.getAttribute("href")) || "", noScriptPage.url());
    expect(noScriptAiTarget.pathname).toBe(new URL(publicRouteUrl("/ai/")).pathname);
    expect(noScriptAiTarget.hash).toBe("");
    await noScriptAiLink.click();
    await expect(noScriptPage).toHaveURL(publicRouteUrl("/ai/"));
  } finally {
    await noScriptContext.close();
  }

  expect(runtimeErrors).toEqual([]);
});

test("Human and AI formats keep stable, auditable route counterparts", async ({ page, browser }, testInfo) => {
  test.setTimeout(420000);
  test.skip(testInfo.project.name !== "desktop-1440", "one browser covers deterministic format routing and narrow chrome");

  await preparePage(page, "light");
  const routeTargets = [
    { route: "/", hash: "", alternate: true },
    { route: "/publications/", hash: "#publications", alternate: true },
    { route: "/projects/designweaver/", hash: "#designweaver", alternate: true },
    { route: "/projects/", hash: "#projects", alternate: true },
    { route: "/projects/what-happened-and-why/", hash: "#what-happened-and-why", alternate: true },
    { route: "/projects/house-in-the-cliff/", hash: "#project-house-in-the-cliff", alternate: true },
    { route: "/blog/", hash: "#writing", alternate: true },
    { route: "/blog/2026/research-skills-starter-pack/", hash: "#writing", alternate: true },
    { route: "/cv/", hash: "#cv", alternate: true },
  ];

  for (const { route, hash, alternate } of routeTargets) {
    await page.goto(publicRouteUrl(route), { waitUntil: "domcontentloaded" });
    const expectedHuman = new URL(publicRouteUrl(route));
    const humanLink = page.locator('[data-site-format="human"]');
    const aiLink = page.locator('[data-site-format="ai"]');
    const humanTarget = new URL((await humanLink.getAttribute("href")) || "", page.url());
    const aiTarget = new URL((await aiLink.getAttribute("href")) || "", page.url());

    await expect(humanLink).toHaveAttribute("aria-current", "page");
    expect(humanTarget.pathname).toBe(expectedHuman.pathname);
    expect(humanTarget.search).toBe(expectedHuman.search);
    expect(humanTarget.hash).toBe(expectedHuman.hash);
    expect(aiTarget.pathname).toBe(new URL(publicRouteUrl("/ai/")).pathname);
    expect(aiTarget.hash).toBe(hash);
    if (alternate) {
      await expect(aiLink).toHaveAttribute("rel", /(?:^|\s)alternate(?:\s|$)/);
    } else {
      await expect(aiLink).not.toHaveAttribute("rel", /(?:^|\s)alternate(?:\s|$)/);
    }
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-section="publications"]').scrollIntoViewIfNeeded();
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="ai"]').getAttribute("href")) || "", page.url()).hash)
    .toBe("#publications");
  expect(new URL(page.url()).hash, "manual homepage reading should not synthesize a URL hash").toBe("");

  await page.evaluate(() => {
    window.location.hash = "#focus";
  });
  await expect(page).toHaveURL(/#focus$/);
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="ai"]').getAttribute("href")) || "", page.url()).hash)
    .toBe("#research");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#focus")).toBeInViewport({ ratio: 0.5 });
  await page.mouse.move(page.viewportSize().width / 2, page.viewportSize().height / 3);
  const publicationsScroll = await page.locator("#publications").evaluate((section) => {
    const navbarBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom || 0;
    return section.getBoundingClientRect().top - navbarBottom - 12;
  });
  await page.mouse.wheel(0, publicationsScroll);
  await expect(page.locator("#publications")).toBeInViewport();
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="ai"]').getAttribute("href")) || "", page.url()).hash)
    .toBe("#publications");
  expect(new URL(page.url()).hash, "intentional reading keeps the explicit URL while updating its counterpart").toBe("#focus");

  // A newer hash supersedes pending arrival callbacks; native history then
  // restores each section without letting an older transition retake context.
  await page.evaluate(() => {
    window.location.hash = "#connect";
    window.location.hash = "#publications";
  });
  await expect(page).toHaveURL(/#publications$/);
  await expect(page.locator("#publications")).toBeInViewport();
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="ai"]').getAttribute("href")) || "", page.url()).hash)
    .toBe("#publications");
  await page.goBack();
  await expect(page).toHaveURL(/#connect$/);
  await expect(page.locator("#connect")).toBeInViewport();
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="ai"]').getAttribute("href")) || "", page.url()).hash)
    .toBe("#sources");
  await page.goForward();
  await expect(page).toHaveURL(/#publications$/);
  await expect(page.locator("#publications")).toBeInViewport();
  await expect
    .poll(async () => new URL((await page.locator('[data-site-format="ai"]').getAttribute("href")) || "", page.url()).hash)
    .toBe("#publications");

  await page.goto(publicRouteUrl("/ai/"), { waitUntil: "domcontentloaded" });
  const aiCounterparts = [
    { hash: "#identity", human: "/", alternate: true },
    { hash: "#research", human: "/#focus", alternate: true },
    { hash: "#projects", human: "/projects/", alternate: true },
    { hash: "#project-designweaver", human: "/projects/designweaver/", alternate: true },
    { hash: "#project-house-in-the-cliff", human: "/projects/house-in-the-cliff/", alternate: true },
    { hash: "#publications", human: "/publications/", alternate: true },
    { hash: "#designweaver", human: "/projects/designweaver/", alternate: true },
    { hash: "#writing", human: "/blog/", alternate: true },
    { hash: "#cv", human: "/cv/", alternate: true },
    { hash: "#routes", human: "/", alternate: false },
    { hash: "#sources", human: "/", alternate: false },
    { hash: "#not-real", human: "/", alternate: false },
  ];

  for (const { hash, human, alternate } of aiCounterparts) {
    const expectedHuman = new URL(publicRouteUrl(human));
    const expectedPathAndHash = `${expectedHuman.pathname}${expectedHuman.hash}`;
    await page.evaluate((nextHash) => {
      window.location.hash = nextHash;
    }, hash);
    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    const humanLink = page.locator('[data-site-format="human"]');
    if (hash === "#not-real") {
      await expect
        .poll(async () => {
          const target = new URL((await humanLink.getAttribute("href")) || "", page.url());
          return `${target.pathname}${target.hash}`;
        })
        .toBe(expectedPathAndHash);
    } else {
      await expectStableHumanCounterpart(page, expectedPathAndHash);
    }
    const humanTarget = new URL((await humanLink.getAttribute("href")) || "", page.url());
    expect(humanTarget.pathname).toBe(expectedHuman.pathname);
    expect(humanTarget.hash).toBe(expectedHuman.hash);
    if (alternate) {
      await expect(humanLink).toHaveAttribute("rel", /(?:^|\s)alternate(?:\s|$)/);
    } else {
      await expect(humanLink).not.toHaveAttribute("rel", /(?:^|\s)alternate(?:\s|$)/);
    }
  }

  await page.evaluate(() => {
    window.location.hash = "#research";
  });
  await expect(page).toHaveURL(/#research$/);
  await expectStableHumanCounterpart(page, `${new URL(publicRouteUrl("/")).pathname}#focus`);
  await page.evaluate(() => {
    window.location.hash = "#publications";
  });
  await expect(page).toHaveURL(/#publications$/);
  await expectStableHumanCounterpart(page, new URL(publicRouteUrl("/publications/")).pathname);
  await page.goBack();
  await expect(page).toHaveURL(/#research$/);
  await expectStableHumanCounterpart(page, `${new URL(publicRouteUrl("/")).pathname}#focus`);
  await page.goForward();
  await expect(page).toHaveURL(/#publications$/);
  await expectStableHumanCounterpart(page, new URL(publicRouteUrl("/publications/")).pathname);

  await page.goto(publicRouteUrl("/ai/"), { waitUntil: "domcontentloaded" });
  const desktopResearchLink = page.locator('[data-ai-nav-link="research"]');
  await desktopResearchLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ai\/#research$/);
  await expect(page.locator("#research")).toBeFocused();
  await expect
    .poll(async () => {
      const landing = await getAnchorLandingGeometry(page, "research");
      if (!landing) return false;
      const gap = landing.targetTop - landing.navBottom;
      return gap >= 8 && gap <= 24;
    })
    .toBe(true);

  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(publicRouteUrl("/ai/#projects"), { waitUntil: "domcontentloaded" });
  await expect(page.locator(".ai-jump-nav")).toHaveCount(0);
  await expect(page.locator("[data-project-slug]")).toHaveCount(23);
  const houseRecord = page.locator('[data-project-slug="house-in-the-cliff"]');
  await expect(houseRecord).toHaveCount(1);
  await expect(houseRecord.locator('a[href$="/projects/house-in-the-cliff/"]')).toHaveText("Human project page");
  await expect(houseRecord.locator('a[href$="/ai/projects/house-in-the-cliff.md"]')).toHaveText("Machine-readable Markdown");
  await expect(page.locator('#project-website-revamp a[href$="/projects/website-revamp/"]')).toHaveText("Human project page");
  await expect(page.locator('#writing a[href$="/blog/"]')).toHaveText("Human writing index");
  await expect(page.locator('#cv a[href$="/cv/"]')).toHaveText("Current human CV");
  await expect(page.locator('#cv a[href$="/assets/json/resume.json"]')).toHaveText("Current JSON Resume");
  await expect(page.locator('#cv a[href$="/assets/pdf/Sirui_Tao_CV_Public.pdf"]')).toHaveText("Current PDF");
  await expect(page.locator("#cv")).toContainText("The web CV, JSON Resume, and PDF share the same current public record.");

  const aiHeaderLinks = page.locator("#navbarNav [data-ai-nav-link]");
  await expect(aiHeaderLinks).toHaveCount(7);
  const headerTargetsAreMachineLocal = await aiHeaderLinks.evaluateAll((links) =>
    links.every((link) => {
      const target = new URL(link.href);
      return target.pathname === window.location.pathname && Boolean(target.hash);
    })
  );
  expect(headerTargetsAreMachineLocal).toBe(true);
  await expect(page.locator('[data-ai-nav-link="projects"]')).toHaveAttribute("aria-current", "location");
  await expect(page.locator('[data-site-format="human"]')).toHaveAttribute("href", /\/projects\/$/);

  const navbarToggle = page.locator(".navbar-toggler");
  const mobileNavigation = page.locator("#navbarNav");
  await navbarToggle.click();
  await expect(navbarToggle).toHaveAttribute("aria-expanded", "true");
  await expect(mobileNavigation).toHaveClass(/show/);
  const sourcesHeaderLink = page.locator('[data-ai-nav-link="sources"]');
  await sourcesHeaderLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ai\/#sources$/);
  await expect(page.locator("#sources")).toHaveClass(/site-anchor-arrival/);
  await expect(mobileNavigation).toBeHidden();
  await expect(navbarToggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator('[data-site-format="human"]')).toHaveAttribute("href", /\/$/);
  await expect(page.locator("#sources")).toBeFocused();
  await expect
    .poll(async () => {
      const landing = await getAnchorLandingGeometry(page, "sources");
      if (!landing) return false;
      const gap = landing.targetTop - landing.navBottom;
      return gap >= 8 && gap <= 24;
    })
    .toBe(true);
  const sourcesLanding = await getAnchorLandingGeometry(page, "sources");
  expect(sourcesLanding.targetTop).toBeGreaterThanOrEqual(sourcesLanding.navBottom + 8);
  expect(sourcesLanding.targetTop).toBeLessThanOrEqual(sourcesLanding.navBottom + 24);

  await page.goBack();
  await expect(page).toHaveURL(/\/ai\/#projects$/);
  await expect(mobileNavigation).toBeHidden();
  await expect(navbarToggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator('[data-site-format="human"]')).toHaveAttribute("href", /\/projects\/$/);
  await expect
    .poll(async () => {
      const landing = await getAnchorLandingGeometry(page, "projects");
      if (!landing) return false;
      const gap = landing.targetTop - landing.navBottom;
      return gap >= 8 && gap <= 24;
    })
    .toBe(true);

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(publicRouteUrl("/ai/"), { waitUntil: "domcontentloaded" });
  await page.locator("#sources").evaluate((section) => {
    const navbarBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom || 0;
    const targetTop = section.getBoundingClientRect().top;
    window.scrollBy({ top: targetTop - navbarBottom - 12, behavior: "instant" });
  });
  await expect(page.locator('[data-ai-nav-link="sources"]')).toHaveAttribute("aria-current", "location");
  expect(new URL(page.url()).hash, "manual reading should not pollute browser history with synthetic hashes").toBe("");
  await expect(page.locator('[data-site-format="human"]')).toHaveAttribute("href", /\/$/);

  const widths = [320, 350, 375, 384, 390, 410, 420];
  await page.goto(publicRouteUrl("/ai/"), { waitUntil: "domcontentloaded" });
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    const geometry = await getNarrowAiChromeGeometry(page);
    expect(geometry.scrollWidth - geometry.clientWidth, `${width}px JavaScript page overflows`).toBeLessThanOrEqual(1);
    expect(geometry.article.top, `${width}px article is occluded by fixed navigation`).toBeGreaterThanOrEqual(geometry.nav.bottom - 1);
    expect(geometry.brandMark).not.toBeNull();
    expect(geometry.brandNameVisible).toBe(width >= 375);
    expect(geometry.brand.right, `${width}px brand overlaps format controls`).toBeLessThanOrEqual(geometry.actions.left - 2);
    expect(Math.abs(geometry.actions.top + geometry.actions.height / 2 - (geometry.toggler.top + geometry.toggler.height / 2))).toBeLessThanOrEqual(
      1
    );
    for (const box of geometry.formatLinks) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
    }
    if ([320, 384, 390].includes(width)) {
      await attachScreenshot(page, testInfo, `ai-format-switch-${width}`, { fullPage: false });
    }
  }

  const noScriptContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const noScriptPage = await noScriptContext.newPage();
  try {
    await noScriptPage.goto(publicRouteUrl("/ai/"), { waitUntil: "domcontentloaded" });
    await expect(noScriptPage.locator(".ai-jump-nav")).toHaveCount(0);
    const noScriptNavigation = noScriptPage.locator(".ai-noscript-nav");
    await expect(noScriptNavigation).toBeVisible();
    await expect(noScriptNavigation).toHaveAccessibleName("AI profile sections");
    const noScriptHeaderLinks = noScriptPage.locator("#navbarNav [data-ai-nav-link]");
    await expect(noScriptHeaderLinks.first()).toBeHidden();
    const expectedHeaderHashes = ["#identity", "#research", "#projects", "#publications", "#writing", "#cv", "#sources"];
    const expectedNoScriptHashes = ["#identity", "#research", "#projects", "#publications", "#writing", "#cv", "#routes", "#sources"];
    await expect(noScriptHeaderLinks).toHaveCount(expectedHeaderHashes.length);
    const noScriptJumpLinks = noScriptNavigation.locator("a");
    await expect(noScriptJumpLinks).toHaveCount(expectedNoScriptHashes.length);
    for (let index = 0; index < expectedHeaderHashes.length; index += 1) {
      const link = noScriptHeaderLinks.nth(index);
      await expect(link).toHaveAttribute("href", new RegExp(`${expectedHeaderHashes[index]}$`));
    }
    for (let index = 0; index < expectedNoScriptHashes.length; index += 1) {
      await expect(noScriptJumpLinks.nth(index)).toHaveAttribute("href", expectedNoScriptHashes[index]);
      expect(await noScriptPage.locator(expectedNoScriptHashes[index]).count()).toBe(1);
    }
    const humanHomePath = new URL(publicRouteUrl("/")).pathname;
    const noScriptHumanHref = new URL((await noScriptPage.locator('[data-site-format="human"]').getAttribute("href")) || "", noScriptPage.url());
    expect(noScriptHumanHref.pathname).toBe(humanHomePath);

    for (const width of widths) {
      await noScriptPage.setViewportSize({ width, height: 900 });
      await noScriptPage.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      const geometry = await getNarrowAiChromeGeometry(noScriptPage);
      expect(geometry.scrollWidth - geometry.clientWidth, `${width}px no-JavaScript page overflows`).toBeLessThanOrEqual(1);
      expect(geometry.article.top, `${width}px no-JavaScript article is occluded`).toBeGreaterThanOrEqual(geometry.nav.bottom - 1);
      expect(geometry.brandNameVisible).toBe(width >= 375);
      expect(geometry.brand.right, `${width}px no-JavaScript brand overlaps format controls`).toBeLessThanOrEqual(geometry.actions.left - 2);
      expect(Math.abs(geometry.actions.top + geometry.actions.height / 2 - (geometry.toggler.top + geometry.toggler.height / 2))).toBeLessThanOrEqual(
        1
      );
      for (const box of geometry.formatLinks) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.right).toBeLessThanOrEqual(width);
      }
    }

    await noScriptPage.setViewportSize({ width: 390, height: 900 });
    await noScriptJumpLinks.last().click();
    await expect(noScriptPage).toHaveURL(/\/ai\/#sources$/);
    await expect(noScriptPage.locator("#sources")).toBeVisible();

    const noScriptResearchUrl = new URL(publicRouteUrl("/ai/"));
    noScriptResearchUrl.hash = "research";
    await noScriptPage.goto(noScriptResearchUrl.toString(), { waitUntil: "domcontentloaded" });
    const noScriptLanding = await getAnchorLandingGeometry(noScriptPage, "research");
    expect(noScriptLanding.targetTop).toBeGreaterThanOrEqual(noScriptLanding.navBottom - 1);
  } finally {
    await noScriptContext.close();
  }
});

test("no-JavaScript AI hash routes keep current state neutral", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one browser proves the server-rendered no-JavaScript state");

  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  try {
    const researchUrl = new URL(publicRouteUrl("/ai/"));
    researchUrl.hash = "research";
    const response = await page.goto(researchUrl.toString(), { waitUntil: "domcontentloaded" });

    expect(response, "the no-JavaScript AI route did not return a document response").not.toBeNull();
    expect(response.status(), `the no-JavaScript AI route returned HTTP ${response.status()}`).toBeLessThan(400);
    await expect(page.locator("#research")).toBeVisible();
    await expect(page.locator("#navbarNav .nav-item.active")).toHaveCount(0);
    await expect(page.locator("#navbarNav [data-ai-nav-link][aria-current]")).toHaveCount(0);
    await expect(page.locator('.ai-route-grid a[href$="/news/"]')).not.toHaveAttribute("rel", /alternate/);
  } finally {
    await context.close();
  }
});

test("head alternates are scoped to equivalent machine-readable documents", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one browser covers the document-equivalence matrix");

  for (const path of ["/llms.txt", "/llms-full.txt"]) {
    const profile = await page.request.get(publicRouteUrl(path));
    expect(profile.ok()).toBe(true);
    const text = await profile.text();
    expect(text).toMatch(/productivity.*learning.*craftsmanship.*friends and colleagues/is);
    expect(text).not.toContain("home-thread-mark");
  }

  const cases = [
    { route: "/", expected: [["text/plain", "/llms.txt"]] },
    { route: "/ai/", expected: [["text/plain", "/llms-full.txt"]] },
    { route: "/publications/", expected: [["application/json", "/ai/publications.json"]] },
    {
      route: "/projects/designweaver/",
      expected: [
        ["text/markdown", "/ai/papers/designweaver.md"],
        ["application/x-bibtex", "/ai/papers/designweaver.bib"],
        ["application/x-research-info-systems", "/ai/papers/designweaver.ris"],
      ],
    },
    { route: "/projects/house-in-the-cliff/", expected: [] },
    { route: "/blog/2026/research-skills-starter-pack/", expected: [] },
    { route: "/cv/", expected: [["application/json", "/assets/json/resume.json"]] },
  ];
  const machineTypes = new Set(["text/plain", "application/json", "text/markdown", "application/x-bibtex", "application/x-research-info-systems"]);

  for (const entry of cases) {
    await page.goto(publicRouteUrl(entry.route), { waitUntil: "domcontentloaded" });
    const alternates = await page.locator('head link[rel~="alternate"]').evaluateAll((links) =>
      links.map((link) => ({
        type: link.getAttribute("type") || "",
        pathname: new URL(link.href).pathname,
      }))
    );
    const machineAlternates = alternates.filter((link) => machineTypes.has(link.type));
    expect(machineAlternates, `${entry.route} advertises an over-broad machine alternate`).toHaveLength(entry.expected.length);
    for (const [type, pathnameSuffix] of entry.expected) {
      expect(machineAlternates.some((link) => link.type === type && link.pathname.endsWith(pathnameSuffix))).toBe(true);
    }
  }
});

test("home connect note links to the revamp story and Build Rhythm without numbers", async ({ page }, testInfo) => {
  const runtimeErrors = collectRuntimeErrors(page);
  for (const theme of ["noon", "evening"]) {
    await preparePage(page, theme);
    await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    await stabilizeVisuals(page);

    const note = page.locator(".home-connect-note");
    await note.scrollIntoViewIfNeeded();
    await expect(note).toBeVisible();
    const links = note.locator("a");
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute("href", /\/projects\/website-revamp\/$/);
    await expect(links.nth(1)).toHaveAttribute("href", /\/github-activity\/$/);
    await expect(note).not.toContainText(/\d/);
    await attachScreenshot(page, testInfo, `home-connect-note-${theme}-${testInfo.project.name}`, { locator: note });
  }
  expect(runtimeErrors).toEqual([]);
});

test("mobile back-to-top control yields the reading surface to an inline footer link", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "the fixed control only risks narrow-screen prose");

  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/projects/paper-constellation/"), { waitUntil: "domcontentloaded" });
  await stabilizeVisuals(page);
  await page.locator(".site-experiment-reproduce").scrollIntoViewIfNeeded();

  const floatingControl = page.locator("#back-to-top");
  const footerControl = page.locator(".mobile-back-to-top");
  await expect(floatingControl).toBeHidden();
  await expect(footerControl).toBeVisible();
  await expect(footerControl).toHaveAttribute("href", "#top");
  await expect(footerControl).toHaveAccessibleName("Back to top");
  const target = await footerControl.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return { height: box.height, width: box.width };
  });
  expect(target.height).toBeGreaterThanOrEqual(44);
  expect(target.width).toBeGreaterThanOrEqual(44);
  expect(runtimeErrors).toEqual([]);
});

test("Build Rhythm exact-value table remains readable and keyboard accessible at narrow widths", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "one browser covers the compact table widths");
  const errors = collectRuntimeErrors(page);
  const cutoff = require("../../_data/github_contributions.json").through;
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/github-activity/"), { waitUntil: "domcontentloaded" });
  const activity = page.locator("[data-github-activity]");
  await expect(activity).toHaveAttribute("data-state", /^(ready|unavailable)$/);
  if ((await activity.getAttribute("data-state")) === "unavailable") {
    await expect(page.locator("[data-personal-code-unavailable]")).toHaveText("Code history is being rebuilt.");
    return;
  }
  await page.locator("[data-rhythm-year]").click();
  await page.locator(`#rhythm-years button[value="${cutoff.slice(0, 4)}"]`).click();
  await page.locator("[data-rhythm-method] > summary").click();
  await page.locator("[data-rhythm-records] > summary").click();
  const table = page.locator(".build-rhythm-table-wrap");
  await expect(table).toHaveAccessibleName("Daily GitHub contributions");
  await expect(table.locator("thead th")).toHaveText(["Date", "Contributions"]);
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const box = await table.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await page.locator("[data-rhythm-records] > summary").focus();
    await page.keyboard.press("Tab");
    await expect(table).toBeFocused();
    expect(await table.evaluate((node) => parseFloat(getComputedStyle(node).outlineWidth))).toBeGreaterThanOrEqual(2);
    await expect(table.locator("tbody tr").last()).toContainText(cutoff);
  }
  expect(errors).toEqual([]);
});

test("home research motion responds locally and keeps a reduced-motion still", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "representative semantic-motion checkpoint");

  const runtimeErrors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  const response = await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  expect(response).not.toBeNull();
  expect(response.status()).toBeLessThan(400);

  const stage = page.locator("[data-research-motion]");
  const canvas = page.locator("[data-research-motion-canvas]");
  await stage.scrollIntoViewIfNeeded();
  await expect(canvas).toBeVisible();
  await expect.poll(async () => (await getResearchMotionState(stage)).visible).toBe(true);
  await expect(stage).toHaveAttribute("data-motion-energy", "resting");
  await attachScreenshot(page, testInfo, "research-motion-resting-desktop-1440", { locator: stage });

  await page.locator('[data-research-mode="evaluate"]').click();
  await expect(page.locator("[data-research-motion-readout]")).toHaveText("Evaluate");
  await expect(stage).toHaveAttribute("data-motion-energy", "engaged");
  await page.mouse.move(2, 2);
  await expect(stage).toHaveAttribute("data-motion-energy", "resting", { timeout: 2400 });

  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;

  await page.mouse.move(centerX, box.y - 24);
  await page.waitForTimeout(120);
  const outsideState = await getResearchMotionState(stage);
  expect(outsideState.active, "a pointer 24px above the canvas must not engage motion").toBe(false);
  expect(outsideState.targetIntent, "nearby section space must not act like canvas input").toBe(0);
  expect(outsideState.kineticEnergy).toBeLessThanOrEqual(outsideState.maxInteractionIntent);
  await expect(stage).toHaveAttribute("data-motion-energy", "resting");

  const edgeDepths = [1 / box.width, 0.04, 0.1];
  const edgeStates = [];
  for (const depth of edgeDepths) {
    await page.mouse.move(box.x + box.width * depth, centerY);
    await page.waitForTimeout(60);
    const edgeState = await getResearchMotionState(stage);
    expect(edgeState.targetIntent).toBeGreaterThanOrEqual(0);
    expect(edgeState.targetIntent).toBeLessThanOrEqual(edgeState.maxInteractionIntent);
    expect(edgeState.kineticEnergy).toBeLessThanOrEqual(edgeState.maxInteractionIntent);
    edgeStates.push(edgeState);
  }
  expect(edgeStates[0].targetIntent, "the first inner pixel should not jump to full intent").toBeLessThan(0.1);
  expect(edgeStates[1].targetIntent).toBeGreaterThan(edgeStates[0].targetIntent);
  expect(edgeStates[2].targetIntent).toBeGreaterThan(edgeStates[1].targetIntent);
  expect(edgeStates[2].targetIntent).toBeCloseTo(edgeStates[2].maxInteractionIntent, 5);

  await page.mouse.move(centerX, centerY);
  await expect(stage).toHaveAttribute("data-motion-energy", "engaged");
  await expect.poll(async () => (await getResearchMotionState(stage)).kineticEnergy).toBeGreaterThanOrEqual(0.69);
  const centerState = await getResearchMotionState(stage);
  expect(centerState.active).toBe(true);
  expect(centerState.targetIntent).toBeCloseTo(centerState.maxInteractionIntent, 5);
  expect(centerState.kineticEnergy).toBeGreaterThanOrEqual(centerState.maxInteractionIntent - 0.03);
  expect(centerState.targetIntent).toBeLessThanOrEqual(0.72);
  expect(centerState.kineticEnergy).toBeLessThanOrEqual(centerState.maxInteractionIntent);
  expect(
    await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest(".pip-companion")), [centerX, centerY]),
    "P must leave the interactive research canvas available to the pointer"
  ).toBe(false);
  await attachScreenshot(page, testInfo, "research-motion-engaged-desktop-1440", { locator: stage });

  await page.mouse.move(centerX, box.y - 24);
  const directExitState = await getResearchMotionState(stage);
  expect(directExitState.active).toBe(false);
  expect(directExitState.targetIntent).toBe(0);
  expect(directExitState.kineticEnergy).toBeLessThanOrEqual(directExitState.maxInteractionIntent);
  await expect
    .poll(async () => (await getResearchMotionState(stage)).intent, { message: "pointer intent should decay after leaving the canvas" })
    .toBeLessThan(0.02);
  await expect.poll(async () => (await getResearchMotionState(stage)).kineticEnergy).toBeLessThan(0.02);
  await expect(stage).toHaveAttribute("data-motion-energy", "resting");

  await page.mouse.move(box.x + box.width * 0.1, centerY);
  await expect.poll(async () => (await getResearchMotionState(stage)).kineticEnergy).toBeGreaterThanOrEqual(0.69);
  const reengagedState = await getResearchMotionState(stage);
  expect(reengagedState.active).toBe(true);
  expect(reengagedState.targetIntent).toBeCloseTo(reengagedState.maxInteractionIntent, 5);
  expect(reengagedState.intent).toBeGreaterThanOrEqual(reengagedState.maxInteractionIntent - 0.03);
  expect(reengagedState.kineticEnergy).toBeGreaterThanOrEqual(reengagedState.maxInteractionIntent - 0.03);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect
    .poll(async () => getResearchMotionState(stage))
    .toMatchObject({
      active: false,
      targetIntent: 0,
      intent: 0,
      kineticEnergy: 0,
      visible: false,
      running: false,
    });

  await stage.scrollIntoViewIfNeeded();
  await expect
    .poll(async () => getResearchMotionState(stage))
    .toMatchObject({
      active: false,
      targetIntent: 0,
      intent: 0,
      kineticEnergy: 0,
      visible: true,
      running: true,
    });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage).toHaveAttribute("data-motion-energy", "resting");
  await expect.poll(async () => getResearchMotionState(stage)).toMatchObject({ reducedMotion: true, running: false, kineticEnergy: 0 });
  await page.waitForTimeout(180);
  const stillBefore = await canvas.screenshot();
  await page.waitForTimeout(260);
  const stillAfter = await canvas.screenshot();
  expect(screenshotDiffRatio(stillAfter, stillBefore), "reduced motion should render a stable still composition").toBeLessThan(0.0001);
  await attachScreenshot(page, testInfo, "research-motion-reduced-desktop-1440", { locator: stage });
  expect(runtimeErrors, "research motion raised browser runtime errors").toEqual([]);
});

test("opening a project inside a stack clears the pinned trail", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/projects/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.SiteDecks.go("website-revamp"));
  const trail = page.locator("[data-project-deck-trail]");
  const card = page
    .locator(
      "[data-project-deck='website-revamp'] > [data-project-deck-children] > .project-card-grid > [data-project-card]:not([data-project-deck])"
    )
    .first();
  const trigger = card.locator("[data-project-card-trigger]");
  await trigger.focus();
  await card.evaluate((element) => window.scrollBy({ top: element.getBoundingClientRect().top - 65, behavior: "instant" }));
  await page.keyboard.press("Enter");
  await expect(card).toHaveAttribute("data-project-card-state", "expanded");
  await expect
    .poll(async () => {
      const [label, pill] = await Promise.all([card.locator(".card-title").boundingBox(), trail.boundingBox()]);
      return label.y - pill.y - pill.height;
    })
    .toBeGreaterThan(0);
  await expect(card.locator(".card-title")).toBeInViewport();
  expect(errors).toEqual([]);
});

test("projects nest the site experiments under the website revamp, newest first at every level", async ({ page }, testInfo) => {
  await preparePage(page, "light");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/projects/"), { waitUntil: "domcontentloaded" });

  // One deck at the top of the experiments: the website revamp, holding everything else (2026-10-18).
  const root = page.locator("[data-site-experiment-grid]");
  await expect(root).toBeVisible();
  await expect(root.locator(":scope > [data-project-card]")).toHaveCount(1);
  const revamp = root.locator(":scope > [data-project-deck='website-revamp']");
  await expect(revamp.locator(":scope > .card h4.card-title")).toHaveText("Vibe-Coding a Research Portfolio");
  await expect(revamp).toHaveAttribute("data-project-deck-size", "11");

  // Its face names what it holds, the 3D home's branch first, each name a link to its page (2026-10-19: Sirui
  // could not find the graphics work two closed decks down).
  const revampInside = revamp.locator(":scope > .card [data-project-deck-inside]");
  // The 3D home's build-diary pages (2026-10-24) are its newest children, so they lead its branch.
  await expect(revampInside.locator("a")).toHaveText(["The 3D home", "The house", "Graphics Lab", "Performance", "Light Paths", "La Jolla"]);
  await expect(revampInside.getByRole("link", { name: "Performance", exact: true })).toHaveAttribute("href", /\/projects\/graphics-performance\/$/);
  await expect(revampInside.locator(".project-deck-inside-more")).toHaveText("and 9 more");

  // Wide screens start with the revamp open and leave the address alone; narrower ones open it with a click.
  if (page.viewportSize().width >= 992) {
    await expect(revamp).toHaveAttribute("data-project-deck-state", "open");
    await expect(page).not.toHaveURL(/#deck\//);
    await expect(revampInside).toBeVisible();
  } else {
    await expect(revamp).toHaveAttribute("data-project-deck-state", "closed");
    await expect(revampInside).toBeVisible();
    await revamp.locator(":scope > .card [data-project-deck-trigger]").click({ position: { x: 12, y: 12 } });
    await expect(revamp).toHaveAttribute("data-project-deck-state", "open");
    await expect(page).toHaveURL(/#deck\/website-revamp$/);
  }
  const cards = revamp.locator(":scope > [data-project-deck-children] > .project-card-grid > [data-project-card]");
  await expect(cards).toHaveCount(11);
  await expect(cards.locator(":scope > .card h5.card-title")).toHaveCount(11);
  expect(await cards.locator(":scope > .card .card-title").allTextContents()).toEqual([
    "A little La Jolla",
    "duh & P, a Little Company",
    "Scaffolding for Taste — OpenAI Build Week",
    "Paper Constellation",
    "Build Rhythm",
    "The Desk That Learned Depth",
    "HCI Spooder-Man",
    "Scholar Lens",
    "Wall of Rejection",
    "The IKEA Card Experiment",
    "Dogtor's Hidden Portal",
  ]);

  // The level's pictures load once it opens.
  const images = cards.locator(":scope > .card .project-card-media img");
  await expect(images).toHaveCount(11);
  await expect.poll(() => images.evaluateAll((list) => list.every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  const ikeaCard = cards.filter({ has: page.getByRole("heading", { name: "The IKEA Card Experiment", exact: true }) });
  await expect(ikeaCard).toHaveCount(1);
  const ikeaImage = ikeaCard.locator(".project-card-media img");
  await expect(ikeaImage).toHaveAttribute("src", /\/assets\/img\/project_pics\/site-experiments\/ikea-card-expanded\.png$/);
  expect(
    await ikeaImage.evaluate((element) => ({
      complete: element.complete,
      naturalHeight: element.naturalHeight,
      naturalWidth: element.naturalWidth,
    }))
  ).toEqual({ complete: true, naturalHeight: 650, naturalWidth: 1200 });
  await attachScreenshot(page, testInfo, `projects-site-experiments-${testInfo.project.name}`, { fullPage: true });

  // The 3D home holds the Graphics Lab, and the lab holds every indexed experiment of its record
  // (_data/design_records/graphics-lab.yml), grouped by system, plus one card for the performance write-up; the
  // deck and each group name their own count, so the check follows the record as it grows.
  const desk = cards.filter({ has: page.getByRole("heading", { name: "The Desk That Learned Depth", exact: true }) });
  await expect(desk.locator(":scope > .card [data-project-deck-inside] a")).toHaveText(["Graphics Lab", "Performance", "Light Paths", "The house"]);
  await desk.locator(":scope > .card [data-project-deck-trigger]").click({ position: { x: 12, y: 12 } });
  await expect(page.locator("[data-project-deck-trail] li .project-trail-full")).toHaveText([
    "Site experiments",
    "Vibe-Coding a Research Portfolio",
    "The Desk That Learned Depth",
  ]);
  const lab = page.locator("[data-project-deck='graphics-lab']");
  await expect(lab.locator(":scope > .card h6.card-title")).toHaveText("Graphics Lab");
  // The lab's face names its record's groups, each linked to its group on the lab page, and its write-up.
  const labInside = lab.locator(":scope > .card [data-project-deck-inside] a");
  await expect(labInside.first()).toHaveAttribute("href", /\/projects\/graphics-lab\/#lab-group-light-transport$/);
  await expect(labInside.last()).toHaveText("Performance");
  await expect(labInside.last()).toHaveAttribute("href", /\/projects\/graphics-performance\/$/);
  await lab.locator(":scope > .card [data-project-deck-trigger]").click({ position: { x: 12, y: 12 } });
  await expect(page).toHaveURL(/#deck\/graphics-lab$/);
  if (page.viewportSize().width < 768) {
    const stops = page.locator("[data-project-deck-trail] .project-trail-short");
    await expect(stops).toHaveText(["All", "Portfolio", "3D home", "Lab"]);
    await expect(stops.first()).toBeVisible();
    expect(await stops.evaluateAll((labels) => labels.every(({ parentElement: el }) => el.scrollWidth <= el.clientWidth))).toBe(true);
  }
  const labSize = Number(await lab.getAttribute("data-project-deck-size"));
  const writeUps = lab.locator(".lab-card[data-where='page']");
  await expect(writeUps).toHaveCount(1);
  await expect(writeUps).toHaveAttribute("href", /\/projects\/graphics-performance\/$/);
  expect(labSize - 1, "the lab deck counts its experiments").toBeGreaterThanOrEqual(19);
  await expect(lab.locator(":scope > .card .project-deck-count")).toHaveText(`${labSize - 1} experiments`);
  await expect(lab.locator(".lab-card")).toHaveCount(labSize);
  const labGroups = await lab.locator(".lab-deck-group").evaluateAll((groups) =>
    groups.map((group) => ({
      said: Number(group.querySelector(".lab-deck-group-label span")?.textContent),
      cards: group.querySelectorAll(".lab-card").length,
    }))
  );
  expect(labGroups.length, "the experiments are grouped by system").toBeGreaterThanOrEqual(5);
  expect(labGroups.every((group) => group.cards > 0 && group.cards === group.said)).toBe(true);
  await expect(lab.locator(".lab-card", { hasText: "Light paths through the onsen" })).toHaveAttribute("href", /\/projects\/light-paths\/$/);
  await attachScreenshot(page, testInfo, `projects-graphics-lab-deck-${testInfo.project.name}`, { fullPage: false });

  // The trail walks back up; Escape goes up one level and the deck that closed keeps focus.
  await page.locator("[data-project-deck-crumb='website-revamp']").click();
  await expect(page).toHaveURL(/#deck\/website-revamp$/);
  await expect(cards).toHaveCount(11);
  await page.keyboard.press("Escape");
  await expect(revamp).toHaveAttribute("data-project-deck-state", "closed");
  await expect(revamp.locator(":scope > .card [data-project-deck-trigger]")).toBeFocused();
  await expect(page.locator("[data-project-deck-trail]")).toBeHidden();
});

// The field mounts within 600 px of the viewport (paper-research-field.js).
// Start with a short window to allow for font and line-wrap differences before revealing
// the field at the full desktop size. Check the actual clearance below.
const researchFieldPendingViewport = { width: 1440, height: 640 };
const researchFieldPastLookAhead = (target) =>
  target.locator("[data-paper-research-field]").evaluate((field) => field.getBoundingClientRect().top - (window.innerHeight + 600));

test("Research Focus Paper field stays semantic, bounded, pausable, and optional", async ({ page, browser }, testInfo) => {
  test.setTimeout(300000);
  test.skip(testInfo.project.name !== "desktop-1440", "one desktop browser covers the single-context progressive-enhancement contract");

  const fallbackContext = await browser.newContext({ viewport: researchFieldPendingViewport });
  const fallbackPage = await fallbackContext.newPage();
  const fallbackErrors = collectRuntimeErrors(fallbackPage);
  await fallbackPage.addInitScript(() => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...args) {
      if (type === "webgl2" && this.closest?.("[data-paper-research-field]")) return null;
      return originalGetContext.call(this, type, ...args);
    };
  });

  let fallbackGeometry;
  try {
    await preparePage(fallbackPage, "light");
    await fallbackPage.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    const fallbackField = fallbackPage.locator("[data-paper-research-field]");
    // The field mounts only as the reader scrolls toward it.
    expect(await researchFieldPastLookAhead(fallbackPage)).toBeGreaterThan(150);
    await expect(fallbackField).toHaveAttribute("data-paper-shader-state", "pending");
    await fallbackPage.setViewportSize({ width: 1440, height: 1000 });
    await fallbackField.scrollIntoViewIfNeeded();
    await expect(fallbackField).toHaveAttribute("data-paper-shader-state", "fallback");
    await expect(fallbackPage.locator("[data-research-motion-canvas]")).toBeVisible();
    await expect(fallbackPage.locator("[data-research-mode]")).toHaveCount(3);
    fallbackGeometry = await fallbackPage.locator("[data-research-motion]").evaluate((stage) => {
      const box = stage.getBoundingClientRect();
      const semanticCanvas = stage.querySelector("[data-research-motion-canvas]").getBoundingClientRect();
      return {
        height: box.height,
        semanticHeight: semanticCanvas.height,
        semanticWidth: semanticCanvas.width,
        width: box.width,
      };
    });
    expect(fallbackErrors).toEqual([]);
  } finally {
    await fallbackContext.close();
  }

  const runtimeErrors = collectRuntimeErrors(page);
  const viewport = page.viewportSize();
  await page.setViewportSize(researchFieldPendingViewport);
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
  const field = page.locator("[data-paper-research-field]");
  const stage = page.locator("[data-research-motion]");
  // Below the first screen, nothing mounts until the reader scrolls toward the field.
  expect(await researchFieldPastLookAhead(page)).toBeGreaterThan(150);
  await expect(field).toHaveAttribute("data-paper-shader-state", "pending");
  expect(await page.evaluate(() => window.__siruiPaperResearchField.getState().contextCount)).toBe(0);
  await page.setViewportSize(viewport);
  await stage.scrollIntoViewIfNeeded();
  await expect(field).toHaveAttribute("data-paper-shader-state", "ready");
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField?.getState().inViewport)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField?.getState().currentSpeed)).toBeGreaterThan(0);

  const readyGeometry = await stage.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const semanticCanvas = element.querySelector("[data-research-motion-canvas]").getBoundingClientRect();
    return {
      height: box.height,
      semanticHeight: semanticCanvas.height,
      semanticWidth: semanticCanvas.width,
      width: box.width,
    };
  });
  for (const key of Object.keys(fallbackGeometry)) {
    expect(Math.abs(readyGeometry[key] - fallbackGeometry[key]), `Research Focus ${key} shifted after shader initialization`).toBeLessThanOrEqual(1);
  }

  const designState = await page.evaluate(() => window.__siruiPaperResearchField.getState());
  expect(designState.contextCount).toBe(1);
  expect(designState.canvasPixels).toBeGreaterThan(0);
  expect(designState.canvasPixels).toBeLessThanOrEqual(480000);
  await expect(field.locator("canvas")).toHaveCount(1);
  await page.locator('[data-research-mode="evaluate"]').click();
  const evaluateState = await page.evaluate(() => window.__siruiPaperResearchField.getState());
  expect(evaluateState.mode).toBe("evaluate");
  expect(evaluateState.uniforms).not.toEqual(designState.uniforms);
  expect(evaluateState.currentSpeed).toBeLessThan(designState.currentSpeed);
  await page.locator('[data-research-mode="situated"]').click();
  const situatedState = await page.evaluate(() => window.__siruiPaperResearchField.getState());
  expect(situatedState.mode).toBe("situated");
  expect(situatedState.uniforms.spreading).toBeGreaterThan(evaluateState.uniforms.spreading);
  expect(situatedState.uniforms.scale).toBeGreaterThan(evaluateState.uniforms.scale);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField.getState().currentSpeed)).toBe(0);
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField.getState().running)).toBe(false);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await stage.scrollIntoViewIfNeeded();
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField.getState().currentSpeed)).toBeGreaterThan(0);

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField.getState().inViewport)).toBe(false);
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField.getState().currentSpeed)).toBe(0);
  await expect.poll(() => page.evaluate(() => window.__siruiPaperResearchField.getState().running)).toBe(false);

  await stage.scrollIntoViewIfNeeded();
  const beforeLoss = await stage.boundingBox();
  await field.locator("canvas").evaluate((canvas) => canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext());
  await expect(field).toHaveAttribute("data-paper-shader-state", "fallback");
  await expect(field).toHaveAttribute("data-paper-shader-contexts", "0");
  await expect(page.locator("[data-research-motion-canvas]")).toBeVisible();
  const afterLoss = await stage.boundingBox();
  expect(Math.abs(afterLoss.width - beforeLoss.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(afterLoss.height - beforeLoss.height)).toBeLessThanOrEqual(1);
  expect(runtimeErrors).toEqual([]);

  await page.goto(publicRouteUrl("/projects/build-rhythm/"), { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-paper-research-field]")).toHaveCount(0);
  expect(
    await page.evaluate(() => performance.getEntriesByType("resource").filter((entry) => entry.name.includes("paper-research-field.js")).length)
  ).toBe(0);

  const reducedContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const reducedPage = await reducedContext.newPage();
  try {
    await reducedPage.emulateMedia({ reducedMotion: "reduce", contrast: "more" });
    await preparePage(reducedPage, "light");
    await reducedPage.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });
    const reducedField = reducedPage.locator("[data-paper-research-field]");
    await reducedField.scrollIntoViewIfNeeded();
    await expect(reducedField).toHaveAttribute("data-paper-shader-state", "still");
    const reducedState = await reducedPage.evaluate(() => window.__siruiPaperResearchField.getState());
    expect(reducedState.contextCount).toBe(1);
    expect(reducedState.currentSpeed).toBe(0);
    expect(reducedState.running).toBe(false);
    expect(await reducedField.evaluate((element) => getComputedStyle(element).opacity)).toBe("0.2");
    await reducedPage.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
    expect(await reducedField.evaluate((element) => getComputedStyle(element).display)).toBe("none");
  } finally {
    await reducedContext.close();
  }
});

test("the desk's coffee ring rests on the top slip clear of its words, stays whole, and settles in only for people", async ({ page }, testInfo) => {
  test.skip(!["desktop-1440", "mobile-390"].includes(testInfo.project.name), "one desktop and one phone viewport cover the stain");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  const stack = page.locator(".home-artifact-stack.has-coffee-stain");
  const read = () =>
    stack.evaluate(async (node) => {
      const stain = getComputedStyle(node, "::before");
      const wet = getComputedStyle(node, "::after");
      const card = node.querySelector(".home-artifact-card");
      const box = node.getBoundingClientRect();
      const column = node.parentElement.getBoundingClientRect();
      // Inspect the actual generated alpha mask, including deposits and drops, rather
      // than assuming an annulus. Transparent padding is not a clipping boundary.
      const size = parseFloat(stain.width);
      const left = box.right - parseFloat(stain.right) - size,
        top = box.top + parseFloat(stain.top);
      const matrix = new DOMMatrixReadOnly(stain.transform === "none" ? undefined : stain.transform);
      const cx = left + size / 2 + matrix.e,
        cy = top + size / 2 + matrix.f;
      const words = [];
      for (const text of node.querySelectorAll(".home-artifact-copy > *")) {
        const range = document.createRange();
        range.selectNodeContents(text);
        words.push(...range.getClientRects());
      }
      const image = new Image();
      image.src = stain.backgroundImage.slice(5, -2);
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let crossed = false,
        minX = Infinity,
        maxX = -Infinity,
        inside = 0,
        clear = 0,
        alphaFingerprint = 2166136261;
      for (let y = 0; y < canvas.height; y++)
        for (let x = 0; x < canvas.width; x++) {
          const alpha = pixels[(y * canvas.width + x) * 4 + 3];
          alphaFingerprint = Math.imul(alphaFingerprint ^ alpha, 16777619);
          if (Math.hypot(x - canvas.width / 2, y - canvas.height / 2) < canvas.width * 0.22) {
            inside++;
            if (alpha < 8) clear++;
          }
          if (alpha < 8) continue;
          const lx = ((x + 0.5) / canvas.width) * size - size / 2,
            ly = ((y + 0.5) / canvas.height) * size - size / 2;
          const px = cx + matrix.a * lx + matrix.c * ly,
            py = cy + matrix.b * lx + matrix.d * ly;
          minX = Math.min(minX, px);
          maxX = Math.max(maxX, px);
          if (words.some((r) => px >= r.left - 1 && px <= r.right + 1 && py >= r.top - 1 && py <= r.bottom + 1)) crossed = true;
        }
      return {
        painted: stain.backgroundImage.startsWith('url("data:image/png'),
        onTop: Number(stain.zIndex) > Number(getComputedStyle(card).zIndex),
        // One dried ring: no wet layer, and no mask sweeping it open.
        wetLayer: wet.content !== "none" && wet.content !== "normal",
        unmasked: !(stain.maskImage || stain.webkitMaskImage || "").includes("gradient"),
        multiplied: stain.mixBlendMode === "multiply",
        clearOfWords: words.length > 0 && !crossed,
        animation: stain.animationName,
        pointerEvents: stain.pointerEvents,
        iterations: stain.animationIterationCount,
        drying: node.getAttribute("data-coffee-stain-drying"),
        seed: node.dataset.coffeeStainSeed,
        insideColumn: minX >= column.left - 1 && maxX <= column.right + 1,
        clearCenter: clear / inside,
        rasterSize: canvas.width,
        alphaFingerprint: alphaFingerprint >>> 0,
        transform: stain.transform,
        source: node.dataset.coffeeStainSource,
      };
    });
  await page.goto(publicRouteUrl("/?coffeeSeed=52"));
  await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
  // Where the mug stood: on the top slip, multiplied into it, never across its words.
  expect(await read()).toMatchObject({
    painted: true,
    onTop: true,
    wetLayer: false,
    unmasked: true,
    multiplied: true,
    clearOfWords: true,
    insideColumn: true,
    seed: "52",
    drying: null,
    animation: "none",
    pointerEvents: "none",
    source: "procedural",
  });
  expect((await read()).clearCenter).toBeGreaterThan(0.98);
  expect((await read()).rasterSize).toBeGreaterThanOrEqual(1024);
  expect((await read()).rasterSize).toBeLessThanOrEqual(1536);
  const placementNames = ["--home-coffee-stain-rotation", "--home-coffee-stain-x", "--home-coffee-stain-y", "--home-coffee-stain-scale"];
  const placement = await stack.evaluate((node, names) => names.map((n) => node.style.getPropertyValue(n)), placementNames);
  // The slips leave the ring least room on a narrow phone and on the smallest laptop with two columns.
  const viewport = page.viewportSize();
  for (const width of [viewport.width < 768 ? 320 : 992, viewport.width]) {
    await page.setViewportSize({ ...viewport, width });
    for (const rotation of [-24, 0, 24])
      for (const x of [-0.3, 0.45]) {
        await stack.evaluate(
          (node, { rotation, x }) => {
            node.style.setProperty("--home-coffee-stain-rotation", rotation + "deg");
            node.style.setProperty("--home-coffee-stain-x", x + "rem");
            node.style.setProperty("--home-coffee-stain-y", ".2rem");
            node.style.setProperty("--home-coffee-stain-scale", "1.06");
          },
          { rotation, x }
        );
        expect(await read(), `${width}px wide, turned ${rotation} degrees, ${x}rem across`).toMatchObject({ clearOfWords: true, insideColumn: true });
      }
  }
  await stack.evaluate((node, { names, values }) => names.forEach((name, i) => node.style.setProperty(name, values[i])), {
    names: placementNames,
    values: placement,
  });
  const replay = await stack.evaluate((node) => getComputedStyle(node).getPropertyValue("--home-coffee-stain-image"));
  await page.waitForTimeout(350);
  expect(await stack.evaluate((node) => getComputedStyle(node).getPropertyValue("--home-coffee-stain-image"))).toBe(replay);
  await page.reload();
  await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
  expect(await stack.evaluate((node) => getComputedStyle(node).getPropertyValue("--home-coffee-stain-image"))).toBe(replay);
  for (const seed of ["7", "31", "103"]) {
    await page.goto(publicRouteUrl("/?coffeeSeed=" + seed));
    await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
    expect(await read()).toMatchObject({ clearOfWords: true, insideColumn: true });
    expect((await read()).clearCenter).toBeGreaterThan(0.98);
    expect(await stack.evaluate((node) => getComputedStyle(node).getPropertyValue("--home-coffee-stain-image"))).not.toBe(replay);
  }
  await page.goto(publicRouteUrl("/?coffeeSeed=52"));
  await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
  await attachScreenshot(page, testInfo, `home-coffee-ring-${testInfo.project.name}`, { locator: stack });
  const pigmentRequest = await page.evaluate(
    () => performance.getEntriesByType("resource").find((entry) => entry.name.includes("/coffee-deposit-"))?.name
  );
  expect(pigmentRequest).toBeUndefined();
  // Failed or indefinitely delayed legacy images cannot affect the primary
  // pigment: ordinary visits do not request them at all.
  let legacyRequests = 0;
  await page.route("**/coffee-deposit-*.webp", (route) => {
    legacyRequests++;
    return route.abort();
  });
  await page.goto(publicRouteUrl("/?coffeeSeed=52"));
  await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
  expect(await read()).toMatchObject({ source: "procedural", clearOfWords: true, insideColumn: true });
  expect(legacyRequests).toBe(0);
  await page.unroute("**/coffee-deposit-*.webp");
  // The timer backstop services a starved idle scheduler. A null async encoder
  // also retains the same locally generated pigment via the Canvas PNG path.
  await page.addInitScript(() => {
    if (location.search.includes("coffeeIdleFixture")) {
      window.requestIdleCallback = () => 1;
      window.cancelIdleCallback = () => {};
      HTMLCanvasElement.prototype.toBlob = function (done) {
        done(null);
      };
    }
    if (location.search.includes("coffeeCanvasFixture"))
      HTMLCanvasElement.prototype.toBlob = function () {
        throw new Error("retained Canvas failure fixture");
      };
  });
  await page.goto(publicRouteUrl("/?coffeeSeed=52&coffeeIdleFixture=1"));
  await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
  expect(await read()).toMatchObject({ source: "procedural", clearOfWords: true, insideColumn: true });
  // A failed Canvas encoder can still use the retained complete raster as a
  // last resort; that path is explicit and is not counted as generation.
  await page.goto(publicRouteUrl("/?coffeeSeed=52&coffeeCanvasFixture=1"));
  await expect(stack).toHaveAttribute("data-coffee-stain-source", "raster-fallback", { timeout: 20000 });
  expect(await read()).toMatchObject({ source: "raster-fallback", rasterSize: 512, clearOfWords: true, insideColumn: true });
  // A person sees the mark settle in once the slips are in view...
  await page.goto(publicRouteUrl("/?coffeeSeed=52&cinematic=live"));
  await stack.scrollIntoViewIfNeeded();
  await expect(stack).toHaveAttribute("data-coffee-stain-drying", "true", { timeout: 20000 });
  expect(await read()).toMatchObject({ animation: "home-coffee-stain-settle", iterations: "1", wetLayer: true });
  const footprint = (await read()).transform;
  await page.waitForTimeout(100);
  expect((await read()).transform).toBe(footprint);
  await page.waitForTimeout(3400);
  await expect(stack).toHaveAttribute("data-coffee-stain-settled", "true");
  expect(await read()).toMatchObject({ animation: "none", wetLayer: false });
  // Global pause settles the deposit immediately and resume must not replay it.
  await page.goto(publicRouteUrl("/?coffeeSeed=52&cinematic=live"));
  await stack.scrollIntoViewIfNeeded();
  await expect(stack).toHaveAttribute("data-coffee-stain-drying", "true", { timeout: 20000 });
  await page.evaluate(() => window.siteMotion.setPaused(true));
  await expect(stack).toHaveAttribute("data-coffee-stain-settled", "true");
  expect(await read()).toMatchObject({ animation: "none", wetLayer: false });
  await page.evaluate(() => window.siteMotion.setPaused(false));
  expect(await read()).toMatchObject({ animation: "none", wetLayer: false });
  // ...unless they prefer stillness; a theme change repaints it for the evening desk.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/?coffeeSeed=52&cinematic=live"));
  await expect(stack).toHaveAttribute("data-coffee-stain-ready", "true", { timeout: 20000 });
  expect(await read()).toMatchObject({ drying: null, animation: "none" });
  const light = await stack.evaluate((node) => getComputedStyle(node).getPropertyValue("--home-coffee-stain-image"));
  const lightAlpha = (await read()).alphaFingerprint;
  // theme.js declares setThemeSetting as a top-level binding, not a window property.
  await page.evaluate(() => setThemeSetting("evening"));
  await expect.poll(() => stack.evaluate((node) => getComputedStyle(node).getPropertyValue("--home-coffee-stain-image"))).not.toBe(light);
  expect((await read()).alphaFingerprint).toBe(lightAlpha);
  expect(errors).toEqual([]);
});

test("a failed 3D load leaves a visible explanation and a reachable switch", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-390", "One narrow Graphite noir visit exercises the loading card and its fallback.");
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "light");
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  await page.route("**/home-scene/controller.mjs*", async (route) => {
    await pending;
    await route.fulfill({ contentType: "text/javascript", body: "throw Error('Interrupted scene load')" });
  });
  const three = page.locator('[data-home-desk-mode="3d"]');
  try {
    await page.goto(publicRouteUrl("/") + "?look=pencil", { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-art-style", "pencil");
    await three.press("Enter");
    const full = page.locator("[data-world-fullscreen]");
    await expect(full).toBeVisible();
    for (const width of [390, 576, 600]) {
      await page.setViewportSize({ width, height: 900 });
      const box = await full.boundingBox();
      const row = await page.locator(".home-world-status").boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
    }
    // The scene's controls do nothing until its code arrives, so none can take the keyboard yet: a press made while
    // loading is never lost. The switch that opened it keeps the focus.
    await expect(full).toBeDisabled();
    await full.evaluate((button) => button.focus());
    await expect(three).toBeFocused();
  } finally {
    finish();
  }
  await expect(page.locator('[data-home-desk-mode="2d"]')).toHaveAttribute("aria-pressed", "true");
  const notice = page.locator(".home-world-welcome[role=status]");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveText("3D stopped. Try again.");
  await expect(three).toBeFocused();
  expect(await page.evaluate(() => sessionStorage.getItem("sirui-scene-mode"))).toBe("2d");
  expect(errors).toEqual([]);
});

test("desk mode switch keeps two reachable controls and no origin speck", async ({ page }, testInfo) => {
  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/"), { waitUntil: "domcontentloaded" });

  // The at-rest origin glint beside 2D/3D was retired on 2026-10-12 (it read as a stray speck).
  const switcher = page.locator("[data-home-desk-mode-switch]");
  await expect(switcher).toBeVisible();
  await expect(switcher.locator(".widget-origin-link, [data-origin-cue]")).toHaveCount(0);

  const geometry = await page.evaluate(() => {
    const modeSwitcher = document.querySelector("[data-home-desk-mode-switch]");
    const controls = Array.from(modeSwitcher?.querySelectorAll("[data-home-desk-mode]") ?? []);
    const rects = controls.map((control) => control.getBoundingClientRect());
    const centers = rects.map((rect) => rect.top + rect.height / 2);
    return {
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      modeTargets: rects.map((rect) => ({ height: rect.height, width: rect.width })),
      sameRow: centers.length === 2 && Math.max(...centers) - Math.min(...centers) <= 2,
    };
  });

  expect(geometry.documentOverflow).toBeLessThanOrEqual(0);
  expect(geometry.modeTargets).toHaveLength(2);
  // The mode switch uses the same thumb-sized targets as the header.
  for (const target of geometry.modeTargets) {
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
  }
  expect(geometry.sameRow).toBe(true);

  if (page.viewportSize().width >= 992) {
    // Reproduce the first HTML chunk without depending on network timing.
    const travel = await switcher.evaluate((control) => {
      const media = control.closest(".home-hero-media");
      const partial = media.cloneNode(false);
      partial.classList.remove("has-desk");
      partial.append(control.closest(".home-world-heading").cloneNode(true));
      partial.style.cssText = `position:absolute;visibility:hidden;width:${media.getBoundingClientRect().width}px`;
      media.after(partial);
      const offset = (column) =>
        column.querySelector("[data-home-desk-mode-switch]").getBoundingClientRect().top - column.getBoundingClientRect().top;
      const distance = Math.abs(offset(partial) - offset(media));
      partial.remove();
      return distance;
    });
    expect(travel).toBeLessThan(1);
  }

  const threeD = switcher.locator('[data-home-desk-mode="3d"]');
  await threeD.focus();
  await expect(threeD).toBeFocused();

  await attachScreenshot(page, testInfo, `desk-mode-switch-${testInfo.project.name}`, { fullPage: false });
});

// Keep this last: unlocking starts the secret route's Three/WebGL work.
test("secret checkpoint tells the truth, contains focus, and survives a refresh", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-1440", "representative hidden-route journey checkpoint");

  await page.addInitScript(() => {
    window.__siruiGeolocationRequests = 0;
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: async ({ name }) => (name === "geolocation" ? { state: "prompt" } : { state: "denied" }),
      },
    });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (_success, error) => {
          window.__siruiGeolocationRequests += 1;
          error?.({ code: 1, message: "test prompt" });
        },
      },
    });
  });

  await preparePage(page, "light");
  await page.goto(publicRouteUrl("/blog/"), { waitUntil: "domcontentloaded" });

  const trigger = page.locator("#sirui-secret-dog");
  const dialog = page.locator("#sirui-secret-dialog");
  const close = page.locator("#sirui-secret-close");
  const mango = page.locator('[data-sirui-fruit="mango"]');
  const banana = page.locator('[data-sirui-fruit="banana"]');
  const origin = page.locator("[data-sirui-secret-origin]");

  await expect(origin).toBeHidden();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/sirui-secret-dialog-open/);
  await expect(mango).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(banana).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("body")).not.toHaveClass(/sirui-secret-dialog-open/);

  await trigger.click();
  // Dispatch synchronously so Playwright does not absorb the deliberately delayed
  // route transition into click auto-waiting on a loaded CI runner.
  await mango.evaluate((button) => button.click());
  const status = page.locator("#sirui-secret-status");
  await expect(status).toContainText("mango is on Sirui's list.");
  expect(await status.textContent()).not.toMatch(/guess|correct/i);
  await expect(origin).toBeVisible();
  await expect(origin.getByRole("link", { name: "Read how this portal began" })).toHaveAttribute("href", /\/projects\/dogtor-portal\/$/);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/\/blog\/?$/);
  await expect(origin).toBeVisible();

  await trigger.click();
  await mango.click();
  await page.waitForURL(/sirui-research-thoughts\/?$/);
  await expect(page.locator("#sirui-crack-map")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#sirui-sharpen-location")).toHaveText("use precise location");
  await expect(page.locator("#sirui-sharpen-location")).toBeVisible();
  await page.waitForTimeout(650);
  expect(await page.evaluate(() => window.__siruiGeolocationRequests)).toBe(0);
  await page.locator("#sirui-sharpen-location").click();
  await expect.poll(() => page.evaluate(() => window.__siruiGeolocationRequests)).toBe(1);
  const storedPass = await page.evaluate(() => JSON.parse(sessionStorage.getItem("siruiSecretFruitPass")));
  expect(storedPass.fruit).toBe("mango");
  expect(storedPass.unlockedAt).toBeGreaterThan(0);

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("#sirui-crack-map")).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => sessionStorage.getItem("siruiSecretFruitPass"))).not.toBeNull();
});
