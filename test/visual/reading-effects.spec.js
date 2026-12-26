const { test, expect } = require("@playwright/test");
const { preparePage, collectRuntimeErrors, screenshotDiffRatio } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

test("reading: site search goes straight to a paper result without diverting a title search", async ({ page }) => {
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
    ["designweaver", "DesignWeaver"],
    ["what happened", "What Happened and Why?"],
    ["undo", "What Happened and Why?"],
    ["chair prompts", "Chair prompts"],
    ["no legs", "Chair prompts"],
    ["p-value", "Study plots"],
    ["significance", "Study plots"],
    ["ergonomics", "Design dimensions"],
    ["image similarity", "Changes across rounds"],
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
    ["ergonomics", "Design dimensions", "dw-dimensions-title"],
    ["image similarity", "Changes across rounds", "iterations"],
    ["p-value", "Study plots", "results"],
    ["no legs", "Chair prompts", "chairs"],
  ]) {
    await opener.click();
    await input.fill(query);
    await expect(first).toHaveText(title);
    await input.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page.locator("#" + anchor)).toBeInViewport();
  }
  expect(errors).toEqual([]);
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
      const distortion = [...node.querySelectorAll("text[textLength]")].map((label) => {
        const natural = label.cloneNode(true);
        natural.removeAttribute("textLength");
        label.after(natural);
        const ratio = label.textLength.baseVal.value / natural.getComputedTextLength();
        natural.remove();
        return Math.abs(1 - ratio);
      });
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

test("reading: word chart uses the traced medians, draws once and supports keyboard comparisons", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "noon");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(publicRouteUrl("/projects/designweaver/"));
  const edits = page.locator(".dw-edits");
  await expect(edits.locator("ol li")).toHaveCount(3);
  await expect(edits.locator("q")).toContainText("18 inches");
  await edits.scrollIntoViewIfNeeded();
  await expect(edits).toHaveAttribute("data-paper-view", "");
  const chart = page.locator(".dw-time[data-paper-chart]");
  const lines = chart.locator("polyline");
  await expect(lines).toHaveCount(2);
  await expect(chart).not.toHaveAttribute("data-paper-view", "");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart).toHaveAttribute("data-paper-view", "");
  await expect(lines.first()).toHaveCSS("animation-name", "dw-trace");
  const points = await lines.evaluateAll((nodes) => nodes.map((line) => Array.from(line.points, (p) => [p.x, 80 - p.y])));
  for (const series of points) {
    expect(series).toHaveLength(33);
    expect(series[0]).toEqual([0, 0]);
    expect(series[32][0]).toEqual(32);
  }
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
      return [(b.x + b.width / 2 - plot.x) / plot.width, 80 * (1 - (b.y + b.height / 2 - plot.y) / plot.height)];
    });
  });
  offset.forEach(([time, words], i) => {
    expect(time).toBeCloseTo(31 / 32, 1);
    expect(words).toBeCloseTo(points[i][31][1], 0);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(edits.locator(".draw").first()).toHaveCSS("animation-name", "none");
  await expect(lines.first()).toHaveCSS("animation-name", "none");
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

test("reading: study charts keep the published numbers, notches and CSV in agreement", async ({ page }) => {
  const errors = collectRuntimeErrors(page);
  await preparePage(page, "evening");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(publicRouteUrl("/projects/designweaver/"));
  for (const id of ["dw-language", "chairs", "iterations", "ratings"]) {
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
  await expect(charts.locator("path")).toHaveCount(20);
  await expect(charts.locator("em")).toHaveCount(3);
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
      const track = row.querySelector(".dw-plot__track").getBoundingClientRect();
      const [low, high] = Array.from(row.querySelectorAll(".dw-plot__scale > span"), (n) => Number(n.textContent));
      const markers = Array.from(row.querySelectorAll(".dw-plot__track i"), (el) => el.getBoundingClientRect());
      const values = markers.map((marker) => low + ((marker.x + marker.width / 2 - track.x) / track.width) * (high - low));
      const [a, b] = markers;
      return {
        values,
        separate: Math.abs(a.x - b.x) >= a.width - 1 || Math.abs(a.y - b.y) >= a.height - 1,
        overflow: row.scrollWidth - row.clientWidth,
        test: row.querySelector(".dw-plot__test").innerText,
        stats: [...row.querySelectorAll("small")].map((node) => node.innerText),
      };
    })
  );
  plotted.forEach(({ values, separate, overflow, test: result, stats }, i) => {
    const [, , , , a, sdA, b, sdB, u, op, p, source] = data[i];
    expect(source).toMatch(/^https:\/\/arxiv.org\/html\/2502\.09867v2#S6/);
    expect(values[0]).toBeCloseTo(Number(a), 1);
    expect(values[1]).toBeCloseTo(Number(b), 1);
    expect(result.replace(/\s/g, "")).toContain("p" + (op === "lt" ? "<" : "=") + p.slice(1));
    expect(stats).toEqual(["SD " + sdA, "SD " + sdB, ...(u ? ["U " + u] : [])]);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(separate, "means remain distinguishable for " + data[i][0]).toBeTruthy();
  });
  const counts = await page.locator(".dw-dimensions__row").evaluateAll((nodes) => nodes.map((node) => node.querySelectorAll("circle").length));
  expect(counts).toEqual([22, 12, 6, 4, 4]);
  expect(errors).toEqual([]);
});
