const { test, expect } = require("@playwright/test");
const { preparePage, collectRuntimeErrors, screenshotDiffRatio } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

test("reading: site search goes straight to a paper result without diverting a title search", async ({ page }) => {
  page.setDefaultTimeout(15000);
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/projects/what-happened-and-why/"), { waitUntil: "domcontentloaded" });
  const opener = page.locator("#search-toggle");
  const dialog = page.getByRole("dialog", { name: "Search site" });
  const input = dialog.getByRole("textbox", { name: "Search site" });
  const first = dialog.locator("ninja-action .ninja-title").first();
  await opener.click();
  for (const [query, title] of [
    ["physion++", "Physion++"],
    ["physion", "Physion"],
    ["hotspot", "HotSpot"],
    ["proactive feedback", "Proactive feedback"],
    ["authorship line", "The Authorship Line"],
    ["breaking the mold", "Breaking the Mold"],
    ["roadmap", "Roadmap"],
    ["designweaver", "DesignWeaver"],
    ["what happened", "What Happened and Why?"],
    ["undo", "What Happened and Why?"],
    ["chair prompts", "Chair prompts"],
    ["no legs", "No legs (P42)"],
    ["P42", "No legs (P42)"],
    ["p-value", "Study plots"],
    ["significance", "Study plots"],
    ["ergonomics", "Design dimensions"],
    ["image similarity", "Changes across rounds"],
    ["heatmaps", "Session heatmaps"],
    ["novelty", "Novelty and fit"],
    ["fit to the brief", "Novelty and fit"],
  ]) {
    await input.fill(query);
    await expect(first, query).toHaveText(title);
  }
  await input.press("Enter");
  await expect(page).toHaveURL(/\/projects\/designweaver\/#ratings$/);
  await expect(page.locator("#ratings")).toBeInViewport();
  for (const [query, title, anchor] of [
    ["heatmaps", "Session heatmaps", "heatmaps"],
    ["ergonomics", "Design dimensions", "dw-dimensions-title"],
    ["image similarity", "Changes across rounds", "iterations"],
    ["p-value", "Study plots", "results"],
    ["chair prompts", "Chair prompts", "chairs"],
  ]) {
    await opener.click();
    await input.fill(query);
    await expect(first).toHaveText(title);
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page.locator("#" + anchor)).toBeInViewport();
  }
  // Radio choices don't change the URL. The second search repeats the same hash.
  for (let pass = 0; pass < 2; pass++) {
    await page.locator("#chair-p3").click();
    await expect(page.locator("#dw-chair-3")).toBeChecked();
    await opener.click();
    await input.fill("no legs");
    await expect(first).toHaveText("No legs (P42)");
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/#chair-p42$/);
    await expect(page.locator("#dw-chair-42")).toBeChecked();
    const prompt = page.locator("#dw-phrase-42 q");
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText(/no legs/i);
  }
  for (const [query, title, path] of [
    ["timing and content", "Proactive feedback", "/publications/proactive-design-feedback/"],
    ["physion++", "Physion++", "/publications/physion-plus-plus/"],
    ["authorship line", "The Authorship Line", "/publications/the-authorship-line/"],
    ["roadmap", "Roadmap", "/roadmap/"],
  ]) {
    await opener.click();
    await input.fill(query);
    await expect(first).toHaveText(title);
    await input.press("Enter");
    await expect(page).toHaveURL(publicRouteUrl(path));
  }
  expect(errors).toEqual([]);
});

const paletteScript = /\/assets\/js\/search\/ninja-keys\.min\.js(?:\?|$)/;

test("reading: site search offers links and retries a failed module without reloading", async ({ page }) => {
  await preparePage(page, "noon");
  // Make the second request outlast the initial recovery timer. A
  // deliberate retry still needs to open search on the first tap.
  let first = true;
  await page.route(paletteScript, async (route) => {
    if (first) {
      first = false;
      return route.abort("failed");
    }
    await new Promise((resolve) => setTimeout(resolve, 1800));
    await route.continue();
  });
  await page.goto(publicRouteUrl("/projects/what-happened-and-why/"), { waitUntil: "domcontentloaded" });
  const fallback = page.locator("#search-recovery");
  await page.locator("#search-toggle").click();
  await expect(fallback).toBeVisible();
  await expect(fallback.getByRole("link", { name: "publications" })).toHaveAttribute("href", /\/publications\/$/);
  await fallback.getByRole("button", { name: "Try again" }).click();
  const input = page.locator("#site-search").getByRole("textbox", { name: "Search site" });
  await expect(input).toBeFocused();
  await expect(fallback).toBeHidden();
  await input.fill("no legs");
  await expect(page.locator("ninja-action .ninja-title").first()).toHaveText("No legs (P42)");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/projects\/designweaver\/#chair-p42$/);
  await expect(page.locator("#chair-p42")).toBeInViewport();
  await expect(page.locator("#dw-chair-42")).toBeChecked();
});

test("reading: site search never steals focus after a slow request is dismissed", async ({ page }) => {
  await preparePage(page, "noon");
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(paletteScript, async (route) => {
    await held;
    await route.continue();
  });
  const opener = page.locator("#search-toggle");
  const fallback = page.locator("#search-recovery");
  try {
    await page.goto(publicRouteUrl("/projects/designweaver/"), { waitUntil: "commit" });
    await expect(opener).toBeEnabled();
    await page.keyboard.press("Control+k");
    await expect(fallback).toBeVisible();
    await fallback.getByRole("button", { name: "Try again" }).click();
    await expect(fallback.locator("[data-search-retry]")).toHaveAttribute("aria-busy", "true");
    await page.keyboard.press("Escape");
    await expect(fallback).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();
    await page.keyboard.press("Escape");
  } finally {
    release();
  }
  await page.waitForLoadState("domcontentloaded");
  await page.evaluate(() => document.querySelector("ninja-keys").updateComplete);
  await expect(page.locator("#site-search")).toBeHidden();
  await expect(fallback).toBeHidden();
  await opener.click();
  await expect(page.locator("#site-search")).toBeVisible();
});

test("blog: changing the audience switches the drawing and opening together without moving the essay", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/blog/2026/science-communication-is-kindness/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  const exercise = page.getByRole("group", { name: "Who’s listening?" });
  const designer = exercise.getByRole("radio", { name: "A designer" });
  const team = exercise.getByRole("radio", { name: "The tool’s developers" });
  const drawing = exercise.locator(".talk-mugs");
  const log = exercise.locator(".talk-log");
  const source = page.locator("#markdown-content").getByRole("link", { name: "What Happened and Why?" });
  const sourceTop = () => source.evaluate((link) => link.getBoundingClientRect().top + window.scrollY);
  await expect(source).toHaveAttribute("href", /\/projects\/what-happened-and-why\/$/);
  await expect(designer).toBeChecked();
  await expect(drawing).toBeVisible();
  await expect(log).toBeHidden();
  await expect(designer).toHaveAccessibleDescription(/three different handles/);
  const before = await sourceTop();
  await designer.press("ArrowRight");
  await expect(team).toBeChecked();
  await expect(team).toBeFocused();
  await expect(team).toHaveAccessibleDescription(/three image requests/);
  await expect(drawing).toBeHidden();
  await expect(log).toBeVisible();
  await expect(log.locator("li")).toHaveText(["Generate", "Generate", "Generate"]);
  expect(Math.abs((await sourceTop()) - before)).toBeLessThan(1);
  await exercise.locator("label").first().click();
  await expect(designer).toBeChecked();
  await expect(drawing).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(team).toBeHidden();
  await expect(drawing).toBeVisible();
  await expect(log).toBeVisible();
  expect(errors).toEqual([]);
});

test("details: the interface figure keeps its aspect ratio and the same width as the results", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.goto(publicRouteUrl("/projects/designweaver/"));
  const spread = page.locator(".paper-interface");
  await spread.scrollIntoViewIfNeeded();
  const geometry = await spread.evaluate(async (element) => {
    const image = element.querySelector("img");
    await image.decode();
    const summary = document.querySelector(".dw-results").getBoundingClientRect();
    return {
      loaded: image.complete && image.naturalWidth > 0,
      ratio: image.width / image.height,
      original: image.naturalWidth / image.naturalHeight,
      widthDifference: Math.abs(summary.width - element.getBoundingClientRect().width),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(geometry.loaded).toBe(true);
  expect(Math.abs(geometry.ratio - geometry.original)).toBeLessThan(0.02);
  expect(geometry.widthDifference).toBeLessThan(1);
  expect(geometry.overflow).toBeLessThanOrEqual(1);
  await spread.screenshot({ path: testInfo.outputPath("paper-interface.png") });
  expect(errors).toEqual([]);
});

test("details: copy feedback waits for success and explains a clipboard refusal", async ({ page }) => {
  await preparePage(page, "noon");
  await page.addInitScript(() => {
    window.copyAllowed = false;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          await new Promise((resolve) => setTimeout(resolve, 120));
          if (!window.copyAllowed) throw new DOMException("Clipboard denied", "NotAllowedError");
          window.copiedText = text;
        },
      },
    });
  });
  await page.goto(publicRouteUrl("/blog/2026/website-redesign-ai-agent/"));
  const wrapper = page.locator(".code-display-wrapper").first();
  const button = wrapper.locator("button.copy");
  await button.click();
  await expect(wrapper.locator('[role="status"]')).toContainText("Couldn’t copy");
  await expect(button).toHaveAccessibleName("Retry copying code");
  await page.evaluate(() => {
    window.copyAllowed = true;
  });
  await button.click();
  await expect(wrapper.locator('[role="status"]')).toHaveText("Copied");
  expect(await page.evaluate(() => window.copiedText.length)).toBeGreaterThan(0);
  await expect(button).toBeEnabled();
});

test("details: project expansion can be interrupted without losing keyboard focus", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/projects/"));
  const card = page.locator("[data-project-card]").first();
  const trigger = card.locator("[data-project-card-trigger]");
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(card).toHaveAttribute("data-project-card-state", "collapsed");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card.locator("[data-project-card-primary-action]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest("[data-project-card]")).length))
    .toBe(0);
  expect(errors).toEqual([]);
});

test("details: an opened project card keeps its row, stays inside the page, and hands back the reader's place", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/projects/"));
  await page.evaluate(() => document.fonts.ready);
  // Keep duh's own pointer target out of the clicks below.
  await page.evaluate(() => document.querySelector(".duh-companion")?.style.setProperty("display", "none"));
  const cards = page.locator(".projects [data-project-card]");
  const card = cards.nth(2);
  const trigger = card.locator("[data-project-card-trigger]");
  await card.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  // The card's box and the scroll offset in one read, so a page in motion cannot skew the comparison.
  const place = () =>
    card.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, pageY: box.y + scrollY, scrollY };
    });
  // A settled run has finished its scroll as well: two frames later the page has not moved.
  const drift = () =>
    page.evaluate(() => {
      const start = scrollY;
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(Math.abs(scrollY - start)))));
    });
  // Real pointer clicks at a fixed point, checked against what lies there, without Playwright's
  // actionability retries: a card lifting under the pointer reads as "not stable", and each retry
  // scrolls the target into view (smoothly, as this page scrolls) while the click lands, moving the
  // reader's place in the middle of the measurement.
  const clickAt = async (target, offset) => {
    const point = await target.evaluate((node, at) => {
      const box = node.getBoundingClientRect();
      const x = box.left + (at ? at.x : box.width / 2);
      const y = box.top + (at ? at.y : box.height / 2);
      const hit = document.elementFromPoint(x, y);
      return { x, y, hit: Boolean(hit && node.contains(hit)) };
    }, offset ?? null);
    expect(point.hit, "the click point lies on its target").toBe(true);
    await page.mouse.click(point.x, point.y);
  };
  const before = await place();
  const scrollBefore = before.scrollY;
  // Watch every frame of the change for a page that grows sideways.
  await page.evaluate(() => {
    window.__cardFrames = { overflow: 0, frames: 0, sampling: true };
    const sample = () => {
      window.__cardFrames.frames += 1;
      if (document.documentElement.scrollWidth > innerWidth + 1) window.__cardFrames.overflow += 1;
      if (window.__cardFrames.sampling) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await clickAt(trigger, { x: 12, y: 12 });
  await expect(card).toHaveAttribute("data-project-card-state", "expanded");
  const settled = () => cards.evaluateAll((items) => items.reduce((count, item) => count + item.getAnimations({ subtree: true }).length, 0));
  await expect.poll(settled).toBe(0);
  expect(await drift(), "the page was still scrolling after the cards settled").toBeLessThan(1);
  const open = await place();
  const columns = await card.evaluate((node) => getComputedStyle(node.parentElement).gridTemplateColumns.split(" ").length);
  // It opens in its own row (in page coordinates: a tall card on a phone may scroll once to show
  // its actions); a card at the end of a row grows back toward the row's start.
  // Within a few pixels (Linux text metrics land a sub-pixel row 2 px off); a row is hundreds tall.
  expect(Math.abs(open.pageY - before.pageY), "opened card left its row").toBeLessThan(3);
  if (columns >= 2) expect(Math.abs(open.x + open.width - (before.x + before.width)) < 2 || Math.abs(open.x - before.x) < 2).toBe(true);
  const geometry = await card.evaluate((node) => {
    const box = node.getBoundingClientRect();
    // On a phone the copy keeps its own box under the picture. From 768 px an open card lays its parts on one
    // grid (December 9, _sass/_glass.scss): the copy's wrapper steps aside (display: contents, no box) and the
    // copy starts at the card's top, beside the picture.
    const copy = node.querySelector(".project-card-body");
    const body = copy.getClientRects().length ? copy.getBoundingClientRect() : box;
    const picture = node.querySelector(".project-card-media").getBoundingClientRect();
    const close = node.querySelector("[data-project-card-close]").getBoundingClientRect();
    const links = Array.from(node.querySelectorAll("a[href]")).filter(
      (link) => link.getClientRects().length && /Read project page|Visit project site/.test(link.textContent)
    );
    const coversPicture = close.left < picture.right && close.right > picture.left && close.top < picture.bottom && close.bottom > picture.top;
    return {
      closeRight: box.right - close.right,
      closeTop: close.top - body.top,
      closeSize: Math.min(close.width, close.height),
      coversPicture,
      projectLinks: links.length,
    };
  });
  // The close button sits where the plus was, at the top of the copy, never over the picture; the
  // page link appears once.
  expect(geometry.coversPicture).toBe(false);
  expect(geometry.closeSize).toBeGreaterThanOrEqual(44);
  expect(geometry.closeRight).toBeGreaterThanOrEqual(0);
  expect(geometry.closeRight).toBeLessThan(24);
  expect(geometry.closeTop).toBeGreaterThanOrEqual(0);
  expect(geometry.closeTop).toBeLessThan(24);
  expect(geometry.projectLinks).toBe(1);
  // The story beside the picture is ordinary text: pointing at it does not land on the preview button.
  const storyPoint = await card.locator(".card-text").evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.matches("[data-project-card-trigger]"), storyPoint)).toBe(false);

  // A second card opened mid-flight continues from where the first run left everything.
  await cards.nth(0).evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const jump = await page.evaluate(async () => {
    const items = Array.from(document.querySelectorAll(".projects [data-project-card]"));
    items[0].querySelector("[data-project-card-trigger]").click();
    await new Promise((resolve) => setTimeout(resolve, 140));
    const before = items.map((item) => item.getBoundingClientRect());
    items[1].querySelector("[data-project-card-trigger]").click();
    const after = items.map((item) => item.getBoundingClientRect());
    return Math.max(...after.map((box, i) => Math.hypot(box.x - before[i].x, box.y - before[i].y)));
  });
  expect(jump, "cards jumped when a run was interrupted").toBeLessThan(1);
  await expect.poll(settled).toBe(0);
  await page.keyboard.press("Escape");
  await expect(cards.nth(1)).toHaveAttribute("data-project-card-state", "collapsed");
  await expect.poll(settled).toBe(0);
  const frames = await page.evaluate(() => {
    window.__cardFrames.sampling = false;
    return window.__cardFrames;
  });
  expect(frames.frames).toBeGreaterThan(10);
  expect(frames.overflow, "a gliding card widened the page").toBe(0);

  // Closing the first card from where it opened returns the reader to the same scroll position.
  await card.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const home = await page.evaluate(() => scrollY);
  await clickAt(trigger, { x: 12, y: 12 });
  await expect.poll(settled).toBe(0);
  expect(await drift(), "the page was still scrolling after the card opened").toBeLessThan(1);
  await clickAt(card.locator("[data-project-card-close]"));
  await expect(card).toHaveAttribute("data-project-card-state", "collapsed");
  await expect(trigger).toBeFocused();
  // The way back rides the closing card's clock: once it settles, the reader is home.
  await expect.poll(settled).toBe(0);
  expect(Math.round(await page.evaluate(() => scrollY)), "closing did not hand back the reader's place").toBe(Math.round(home));
  expect(await drift(), "the page was still scrolling after the card closed").toBeLessThan(1);
  await page.screenshot({ path: testInfo.outputPath("project-card-closed.png") });
  expect(scrollBefore).toBeGreaterThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("reading: inspection lens, direct materials, and a responsive explanation", async ({ page }, testInfo) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/projects/designweaver/"));
  const frame = page.locator(".research-lens").first();
  await frame.scrollIntoViewIfNeeded();
  await expect(page.locator(".research-lens + .research-lens__open").first()).toHaveAttribute("href", /tool_design_all_features/);
  await expect(page.getByRole("link", { name: "Read PDF" })).toHaveAttribute("href", /arxiv\.org\/pdf\/2502.09867$/);
  if (testInfo.project.name !== "mobile-390") {
    await frame.locator("img").hover();
    await expect(frame.locator(".research-lens__glass")).toBeVisible();
    await page.mouse.move(1, 1);
    await expect(frame.locator(".research-lens__glass")).toBeHidden();
  }
  const resources = page.locator(".paper-figures a");
  await expect(resources).toHaveCount(6);
  for (const link of await resources.all()) await expect(link).toBeVisible();
  const originals = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /tool_design_all_features\.jpg/.test(r.name)));
  expect(originals).toEqual([]);
  await expect(page.locator(".paper-opening .paper-actions").getByRole("link")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test("reading: project preview supports focus and Escape; comparison responds to keyboard", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "evening");
  await page.goto(publicRouteUrl("/projects/website-revamp/"));
  const link = page.locator('.project-detail p a[href$="/projects/la-jolla/"]').first();
  await link.focus();
  const preview = page.locator("#project-link-preview");
  await expect(preview).toBeVisible();
  await expect(link).toHaveAttribute("aria-describedby", "project-link-preview");
  await expect.poll(() => preview.locator("img").evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
  const compare = page.locator("[data-compare]");
  await compare.scrollIntoViewIfNeeded();
  const range = compare.getByRole("slider");
  await range.focus();
  await range.press("Home");
  await expect(range).toHaveAttribute("aria-valuetext", "0% after");
  const before = await compare.locator(".image-compare__images").screenshot();
  await range.press("End");
  await expect(range).toHaveAttribute("aria-valuetext", "100% after");
  expect(screenshotDiffRatio(before, await compare.locator(".image-compare__images").screenshot())).toBeGreaterThan(0.05);
  expect(errors).toEqual([]);
});

test("reading: one type family and aligned articles; every project keeps its original color", async ({ page }) => {
  await preparePage(page, "noon");
  for (const route of ["/projects/designweaver/", "/blog/2026/research-skills-starter-pack/"]) {
    await page.goto(publicRouteUrl(route));
    const result = await page.evaluate(() => {
      const post = document.querySelector(".project-detail, .blog-post");
      const h = post.querySelector("h1");
      // The title aligns with the reading column (the first body paragraph); the article
      // itself stays wider so figures can extend symmetrically past the text.
      const prose = post.querySelector("article > p, #markdown-content > p");
      return {
        font: getComputedStyle(h).fontFamily,
        size: parseFloat(getComputedStyle(h).fontSize),
        h: h.getBoundingClientRect().x,
        prose: prose.getBoundingClientRect().x,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(result.font).toContain("Inter");
    expect(result.size).toBeGreaterThanOrEqual(34);
    expect(result.size).toBeLessThanOrEqual(route === "/projects/designweaver/" ? 52 : 44);
    expect(Math.abs(result.h - result.prose)).toBeLessThan(2);
    expect(result.overflow).toBeLessThanOrEqual(1);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/projects/"));
  const filters = () =>
    page.locator(".project-card-media img").evaluateAll((images) => [...new Set(images.map((img) => getComputedStyle(img).filter))]);
  const card = page.locator("[data-site-experiment-grid] .project-card").first();
  await card.scrollIntoViewIfNeeded();
  await page.mouse.move(1, 1);
  await expect.poll(filters).toEqual(["none"]);
  // The first experiment is the website revamp's deck, which holds the other cards; use its own link.
  await card.locator(":scope > .card .project-card-direct-link").focus();
  await expect.poll(filters).toEqual(["none"]);
  await page.locator("body").click({ position: { x: 1, y: 1 }, force: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(filters).toEqual(["none"]);
});

test("reading: paper walkthrough keeps the original intact and citation readable without a disclosure", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          if (!window.copyAllowed) throw new DOMException("Clipboard denied", "NotAllowedError");
          window.copied = text;
        },
      },
    });
  });
  for (const slug of ["designweaver", "what-happened-and-why"]) {
    await page.goto(publicRouteUrl("/projects/" + slug + "/"));
    const original = page.locator(".paper-tour__art svg");
    const artwork = await original.evaluate((node) => node.outerHTML);
    const layout = await original.evaluate(async (node) => {
      await document.fonts.ready;
      const box = node.getBoundingClientRect();
      const view = node.viewBox.baseVal;
      const article = node.closest("article").getBoundingClientRect();
      // Compare the letters at the drawing's own size. A phone draws them five or six pixels tall, where
      // Linux rounds every letter to a whole pixel and a word can come out a tenth wider or narrower.
      const style = node.getAttribute("style");
      node.setAttribute("style", `${style ?? ""};width:${view.width}px;max-width:none;height:auto`);
      const distortion = [...node.querySelectorAll("text[textLength]")].map((label) => {
        const natural = label.cloneNode(true);
        natural.removeAttribute("textLength");
        label.after(natural);
        const ratio = label.textLength.baseVal.value / natural.getComputedTextLength();
        natural.remove();
        return Math.abs(1 - ratio);
      });
      if (style === null) node.removeAttribute("style");
      else node.setAttribute("style", style);
      return {
        widthError: Math.abs(box.width - article.width),
        heightError: Math.abs(box.height - (box.width * view.height) / view.width),
        stretch: Math.max(...distortion),
      };
    });
    expect(layout.widthError).toBeLessThan(1);
    expect(layout.heightError).toBeLessThan(1);
    expect(layout.stretch).toBeLessThan(0.075);
    const play = page.locator("[data-tour-play]");
    const steps = page.locator(".paper-tour ol button");
    await expect(steps).toHaveCount(3);
    await expect(page.locator(".paper-story article details")).toHaveCount(0);
    await expect(page.locator("#abstract p")).toBeVisible();
    await expect(page.locator("#bibtex pre")).toBeVisible();
    await play.click();
    await expect(steps.first()).toHaveAttribute("aria-pressed", "true");
    await expect(steps.nth(1)).toHaveAttribute("aria-pressed", "true", { timeout: 6500 });
    await play.click();
    await expect(play).toHaveText("Resume");
    await play.click();
    await expect(steps.nth(1)).toHaveAttribute("aria-pressed", "true");
    await steps.last().press("Space");
    await expect(steps.last()).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".paper-tour__guide")).toBeVisible();
    await expect(page.locator('.paper-tour [aria-pressed="true"]')).toHaveCount(1);
    expect(await original.evaluate((node) => node.outerHTML)).toBe(artwork);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(play).toBeHidden();
    await steps.last().press("Enter");
    await expect(page.locator(".paper-tour__guide")).toBeHidden();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const button = page.locator("[data-copy-bibtex]");
    await button.click();
    await expect(page.locator("#bibtex [role=status]")).toContainText("Text selected");
    const bib = await page.locator("#bibtex pre").textContent();
    expect(await page.evaluate(() => window.getSelection().toString())).toBe(bib);
    await page.evaluate(() => {
      window.copyAllowed = true;
    });
    await button.click();
    await expect(page.locator("#bibtex [role=status]")).toHaveText("Copied");
    expect(await page.evaluate(() => window.copied)).toBe(bib);
  }
  expect(errors).toEqual([]);
});

test("reading: word chart keeps the original unbroken through motion and keyboard comparisons", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/projects/designweaver/"));
  const edits = page.locator(".dw-edits");
  await expect(edits.locator("ol li")).toHaveCount(3);
  await expect(edits.locator("q")).toContainText("18 inches");
  await edits.scrollIntoViewIfNeeded();
  await expect(edits).toHaveAttribute("data-paper-view", "");
  const chart = page.locator(".dw-time");
  const artwork = chart.locator(".dw-time__art img");
  await chart.scrollIntoViewIfNeeded();
  await artwork.evaluate((img) => img.decode());
  await expect(artwork).toHaveAttribute("src", /fig8\.png$/);
  await expect(artwork).toHaveCSS("animation-name", "none");
  await expect(chart.locator("polyline")).toHaveCount(0);
  const axis = await chart.evaluate((el) => {
    const image = el.querySelector("img").getBoundingClientRect();
    const plot = el.querySelector(".dw-time__plot").getBoundingClientRect();
    return [
      ((plot.left - image.left) * 865) / image.width,
      ((plot.right - image.left) * 865) / image.width,
      ((plot.top - image.top) * 538) / image.height,
      ((plot.bottom - image.top) * 538) / image.height,
    ];
  });
  axis.forEach((value, i) => expect(value).toBeCloseTo([72, 847, 15, 477][i], 0));
  const slider = chart.getByRole("slider");
  await slider.focus();
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", /0 minutes, about 0 words .* 0 with DesignWeaver/);
  await slider.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", /16 minutes, about 36 words .* 53 with DesignWeaver/);
  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuetext", /15.5 minutes, about 16 words .* 68 with DesignWeaver/);
  const offset = await chart.evaluate((el) => {
    const plot = el.querySelector(".dw-time__plot").getBoundingClientRect();
    return [...el.querySelectorAll(".dw-time__cursor i")].map((marker) => {
      const b = marker.getBoundingClientRect();
      return [(b.x + b.width / 2 - plot.x) / plot.width, 100 * (1 - (b.y + b.height / 2 - plot.y) / plot.height)];
    });
  });
  offset.forEach(([time, words], i) => {
    expect(time).toBeCloseTo(31 / 32, 1);
    expect(words).toBeCloseTo([16, 68][i], 0);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(edits.locator(".draw").first()).toHaveCSS("animation-name", "none");
  await expect(artwork).toHaveCSS("animation-name", "none");
  await page.reload();
  await chart.scrollIntoViewIfNeeded();
  await expect(slider).toHaveAttribute("aria-valuetext", /10 minutes, about 16 words .* 66 with DesignWeaver/);
  await expect(chart).not.toHaveAttribute("data-paper-view", "");
  expect(errors).toEqual([]);
});

test.describe("paper handouts", () => {
  test.use({ javaScriptEnabled: false });
  test("reading: all prompts and statistics survive printing with scripts off", async ({ page }) => {
    await page.goto(publicRouteUrl("/projects/designweaver/"));
    const stats = page.locator(".dw-plot small:visible");
    const prompts = page.locator(".dw-results__phrase:visible");
    const controls = page.locator(".dw-plot input");
    await expect(prompts).toHaveCount(2);
    await expect(stats).toHaveCount(0);
    await expect(page.locator(".dw-plot__test:visible")).toHaveCount(17);
    await controls.first().check();
    await expect(stats).toHaveCount(15);
    await page.emulateMedia({ media: "print" });
    await expect(stats).toHaveCount(49);
    await expect(page.locator(".dw-map__window img:visible")).toHaveCount(9);
    await expect(page.locator(".dw-map__controls")).toBeHidden();
    await expect(prompts).toHaveCount(10);
    const runs = await prompts.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { top, bottom } = node.getBoundingClientRect();
        return { top, bottom };
      })
    );
    for (let i = 1; i < runs.length; i++) expect(runs[i].top).toBeGreaterThanOrEqual(runs[i - 1].bottom);
    await expect(controls.first()).toBeHidden();
    await expect(page.locator("#top")).toBeHidden();
    await expect(page.locator("#bibtex pre")).toBeVisible();
    await expect(page.locator(".dw-plot__track").first()).toHaveCSS("print-color-adjust", "exact");
    await page.emulateMedia({ media: "screen" });
    await expect(controls.first()).toBeChecked();
    await expect(prompts).toHaveCount(2);
    await expect(stats).toHaveCount(15);
    await page.goto(publicRouteUrl("/projects/what-happened-and-why/"));
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("#top")).toBeHidden();
    await expect(page.locator(".trace-episode__history")).toBeVisible();
    await expect(page.locator(".trace-joint svg")).toBeVisible();
    await expect(page.locator("#bibtex pre")).toBeVisible();
  });
});

test("reading: study charts keep the published numbers, brackets and CSV in agreement", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "evening");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/projects/designweaver/"));
  for (const id of ["dw-language", "chairs", "iterations", "heatmaps", "ratings"]) {
    const link = page.locator(`#results + .paper-pair a[href="#${id}"]`);
    await link.press("Enter");
    const target = page.locator("#" + id);
    await expect(target).toBeInViewport();
    expect((await target.boundingBox()).y).toBeGreaterThan(65);
  }
  const charts = page.locator(".dw-plot");
  await expect(charts).toHaveCount(4);
  const rows = charts.locator(".dw-plot__row");
  await expect(rows).toHaveCount(17);
  const originals = charts.locator("[data-original]");
  expect(await originals.evaluateAll((links) => links.map((link) => Number(link.dataset.original)))).toEqual([7, 9, 10, 11, 12, 14, 15, 16, 17, 17]);
  const geometry = await originals.evaluateAll(async (links) =>
    Promise.all(
      links.map(async (link) => {
        const img = link.querySelector("img");
        img.loading = "eager";
        await img.decode();
        const window = img.parentElement.getBoundingClientRect();
        const image = img.getBoundingClientRect();
        return [
          img.currentSrc.endsWith("fig" + link.dataset.original + ".png"),
          window.width,
          window.height,
          Math.abs(image.width / image.height - img.naturalWidth / img.naturalHeight),
        ];
      })
    )
  );
  for (const [same, w, h, error] of geometry) {
    expect(same).toBe(true);
    expect(w).toBeGreaterThan(100);
    expect(h).toBeGreaterThan(55);
    expect(error).toBeLessThan(0.01);
  }
  await expect(charts.locator("em")).toHaveCount(3);
  const tests = page.locator(".dw-plot:not(.dw-plot--survey) .dw-plot__test");
  await expect(tests).toHaveCount(10);
  expect(await tests.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node, "::before").borderBottomStyle))).toEqual([
    ...Array(9).fill("solid"),
    "dashed",
  ]);
  const gap = await page
    .locator("#chairs")
    .evaluate((el) => el.getBoundingClientRect().top - el.previousElementSibling.getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(32);
  const heading = await page.locator("#chairs").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(heading).toBeLessThanOrEqual(20);
  await expect(page.locator(".dw-plate__window").first()).toHaveCSS("mix-blend-mode", "screen");
  for (const [id, p] of [
    ["novelty", ".002"],
    ["brief", ".059"],
    ["satisfaction", ".5790"],
    ["expectation", ".1314"],
  ]) {
    const cell = page.locator("#dw-" + id + " .dw-plot__test");
    await expect(cell).toContainText("p = " + p);
    await expect(cell.locator("em")).toHaveCount(id === "novelty" ? 0 : 1);
  }
  const csv = await page.getByRole("link", { name: /Download all 17/ }).getAttribute("href");
  const response = await page.request.get(new URL(csv, page.url()).href);
  expect(response.ok()).toBe(true);
  const data = (await response.text())
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(","));
  expect(data).toHaveLength(17);
  await expect(rows.locator("small:visible")).toHaveCount(0);
  for (const box of await charts.getByRole("checkbox").all()) await box.press("Space");
  await expect(rows.locator("small:visible")).toHaveCount(49);
  const plotted = await rows.evaluateAll((nodes) =>
    nodes.map((row) => {
      const track = row.querySelector(".dw-plot__track")?.getBoundingClientRect();
      const markers = Array.from(row.querySelectorAll(".dw-plot__track i"), (el) => el.getBoundingClientRect());
      const values = markers.map((marker) => 1 + 6 * ((marker.x + marker.width / 2 - track.x) / track.width));
      const [a, b] = markers;
      return {
        label: row.querySelector(".dw-plot__label strong").textContent.trim(),
        means: [...row.querySelectorAll(".dw-plot__mean")].map((node) => node.querySelector(".sr-only").nextSibling.textContent.trim()),
        values,
        separate: !track || Math.abs(a.x - b.x) >= a.width - 1 || Math.abs(a.y - b.y) >= a.height - 1,
        overflow: row.scrollWidth - row.clientWidth,
        test: row.querySelector(".dw-plot__test").textContent,
        stats: [...row.querySelectorAll("small")].map((node) => node.innerText),
      };
    })
  );
  plotted.forEach(({ label, means, values, separate, overflow, test: result, stats }) => {
    const [, , , , a, sdA, b, sdB, u, op, p, source] = data.find((row) => row[0] === '"' + label + '"');
    expect(means).toEqual([a, b]);
    expect(source).toMatch(/^https:\/\/arxiv.org\/html\/2502\.09867v2#S6/);
    values.forEach((value, i) => expect(value).toBeCloseTo(Number(means[i]), 1));
    expect(result.replace(/\s/g, "")).toContain("p" + (op === "lt" ? "<" : "=") + p.slice(1));
    expect(stats).toEqual(["SD " + sdA, "SD " + sdB, ...(u ? ["U " + u] : [])]);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(separate, "means remain distinguishable for " + label).toBeTruthy();
  });
  const counts = await page.locator(".dw-dimensions__row").evaluateAll((nodes) => nodes.map((node) => node.querySelectorAll("circle").length));
  expect(counts).toEqual([22, 12, 6, 4, 4]);
  expect(errors).toEqual([]);
});

test("reading: appendix maps keep the two sessions in register and the published pixels intact", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "evening");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/projects/designweaver/#heatmaps"));
  const figure = page.locator(".dw-map");
  const panels = figure.locator(".dw-map__window");
  await expect(panels).toHaveCount(9);
  await expect(figure).toHaveAttribute("data-current", "image");
  if (page.viewportSize().width === 390) {
    const summary = await page.locator(".dw-plot--iterations").boundingBox();
    expect(summary.height).toBeLessThan(800);
  }
  const heights = [await figure.evaluate((el) => el.offsetHeight)];
  const image = page.locator("#dw-image button");
  const prompt = page.locator("#dw-prompt button");
  const edit = page.locator("#dw-edit button");
  await prompt.hover();
  await expect(figure).toHaveAttribute("data-current", "prompt");
  await expect(figure.locator("#map-prompt")).toBeVisible();
  await expect(figure.locator("#map-edit")).toBeHidden();
  await prompt.click();
  await image.hover();
  await expect(figure).toHaveAttribute("data-current", "prompt");
  await expect(prompt).toHaveAttribute("aria-pressed", "true");
  heights.push(await figure.evaluate((el) => el.offsetHeight));
  await edit.press("Space");
  await expect(figure).toHaveAttribute("data-current", "edit");
  await expect(figure.locator("#map-edit")).toContainText("Source archive");
  await expect(figure.locator("#map-edit .dw-map__original")).toHaveAttribute("href", /fig16.png$/);
  await expect(edit).toHaveAttribute("aria-pressed", "true");
  heights.push(await figure.evaluate((el) => el.offsetHeight));
  expect(new Set(heights).size).toBe(1);
  await edit.press("Escape");
  await expect(edit).toHaveAttribute("aria-pressed", "false");
  await figure.getByRole("button", { name: "Images", exact: true }).press("Enter");
  await expect(figure).toHaveAttribute("data-current", "image");
  await expect(figure.locator(".dw-map__window:visible")).toHaveCount(3);
  const bounds = await panels.evaluateAll(async (nodes) =>
    Promise.all(
      nodes.map(async (panel) => {
        const image = panel.querySelector("img");
        image.loading = "eager";
        await image.decode();
        const art = image.getBoundingClientRect(),
          box = panel.getBoundingClientRect();
        const dx = image.naturalWidth / art.width,
          dy = image.naturalHeight / art.height;
        return [
          image.getAttribute("src"),
          (box.left - art.left) * dx,
          (box.top - art.top) * dy,
          box.width * dx,
          box.height * dy,
          getComputedStyle(image).filter,
        ];
      })
    )
  );
  bounds.forEach(([url, x, y, w, h, filter], i) => {
    expect(url).toContain(["fig20.png", "fig21.png", "edit-distance.png"][Math.floor(i / 3)]);
    for (const [v, t] of [
      [x, [10, 598, 1266][i % 3]],
      [y, 32],
      [w, 524],
      [h, 523],
    ])
      expect(Math.abs(v - t)).toBeLessThan(1);
    expect(filter).toBe("none");
  });
  const crosshairs = async (x, y) => {
    const positions = await figure.locator(".dw-map__window:visible").evaluateAll((nodes) =>
      nodes.map((node) => {
        const { width, height, left, top } = node.getBoundingClientRect();
        const dot = node.querySelector("i").getBoundingClientRect();
        return [(dot.x + dot.width / 2 - left) / width, (dot.y + dot.height / 2 - top) / height];
      })
    );
    for (const [a, b] of positions) {
      expect(a).toBeCloseTo(x, 2);
      expect(b).toBeCloseTo(y, 2);
    }
  };
  const early = figure.getByRole("button", { name: "Early and late" });
  await early.press("Enter");
  await expect(early).toHaveAttribute("aria-pressed", "true");
  await crosshairs(0.82, 0.18);
  const same = figure.getByRole("button", { name: "Same moment" });
  await same.press("Space");
  await crosshairs(0.5, 0.5);
  await expect(early).toHaveAttribute("aria-pressed", "false");
  await same.press("Escape");
  await expect(figure).not.toHaveAttribute("data-highlight", "");
  await page.emulateMedia({ media: "print" });
  await expect(figure.locator(".dw-map__window:visible")).toHaveCount(9);
  await expect(figure.locator(".dw-map__switch")).toBeHidden();
  expect(errors).toEqual([]);
});
