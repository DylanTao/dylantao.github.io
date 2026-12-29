// The chapter rail (December 8, 2026): a short column of section links in the left margin, one per
// section, the current one longer and brighter. When the pointer comes near or a link takes focus,
// the dashes become the section titles (CSS: _sass/_chapter-rail.scss). Where there is no margin
// (under 1280 px), the reading page borrows the space beside the orange in the top bar. The book
// keeps its own compact control, independent of page scroll. Paper stories label the sections
// in the left margin or below the opening when there is no space in the margin.
//
// It takes a list of sections and something to watch, so other long pages (the portfolio book
// planned for later) can use it:
//
//   import { createChapterRail, collectSections } from "./chapter-rail.mjs";
//   const rail = createChapterRail({ sections: collectSections(article), watch: article, mount: nav });
//
// Without a mount it makes its own <nav> and puts it before `watch`. Pages that render
// `_includes/chapter_rail.liquid` are wired by the auto-start at the bottom of this file.

const SKIPPED = new Set(["bibtex", "references", "citation"]);
const COMPACT_QUERY = "(max-width: 1279.98px)";
let railCount = 0;

const normalize = (text) => (text || "").trim().replace(/\s+/g, " ");

const slugify = (text) =>
  normalize(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section";

/** Sections of a reading page: its direct h2 children (or `selector`), each given an id if it has none. */
export function collectSections(root, { selector = ":scope > h2", skip = SKIPPED } = {}) {
  if (!root) return [];
  const used = new Set(Array.from(document.querySelectorAll("[id]"), (element) => element.id));
  return Array.from(root.querySelectorAll(selector))
    .filter((heading) => {
      const title = normalize(heading.textContent);
      return title && !skip.has(title.toLowerCase()) && !heading.closest("[data-chapter-skip]");
    })
    .map((heading) => {
      if (!heading.id) {
        const base = slugify(heading.textContent);
        let id = base;
        for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
        heading.id = id;
        used.add(id);
      }
      return { id: heading.id, title: normalize(heading.dataset.chapterTitle || heading.textContent), target: heading };
    });
}

const motionIsStill = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.getAttribute("data-motion") === "paused";

/**
 * Build a chapter rail.
 * @param {object} options
 * @param {{id: string, title: string, target: Element}[]} options.sections  the chapters, in reading order
 * @param {Element} options.watch     the reading body: the rail shows while it is on screen
 * @param {Element} [options.mount]   an existing empty <nav> to fill (else one is made before `watch`)
 * @param {string}  [options.label]   the nav's accessible name
 * @param {string}  [options.compactQuery]  the media query for the pill form
 * @param {() => number} [options.activeIndex]  paginated readers own the links and call update() on each turn
 */
export function createChapterRail({ sections, watch, mount, label = "Chapters", compactQuery = COMPACT_QUERY, activeIndex }) {
  if (!sections?.length || !watch) return null;
  railCount += 1;
  const listId = `chapter-rail-list-${railCount}`;

  const nav = mount || document.createElement("nav");
  nav.classList.add("chapter-rail");
  nav.setAttribute("aria-label", nav.getAttribute("aria-label") || label);
  nav.replaceChildren();
  nav.hidden = false;
  nav.dataset.visible = "false";
  nav.dataset.open = "false";
  nav.style.setProperty("--chapter-count", String(sections.length));

  // The pill's button: only shown in the compact form (display: none in the margin, so it is not a tab stop there).
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "chapter-rail-toggle";
  toggle.setAttribute("aria-controls", listId);
  toggle.setAttribute("aria-expanded", "false");
  const marks = document.createElement("span");
  marks.className = "chapter-rail-pill-marks";
  marks.setAttribute("aria-hidden", "true");
  sections.forEach(() => marks.appendChild(document.createElement("i")));
  const now = document.createElement("span");
  now.className = "chapter-rail-now";
  const nowLabel = document.createElement("span");
  nowLabel.className = "sr-only";
  nowLabel.textContent = `${label}: `;
  const nowTitle = document.createElement("span");
  nowTitle.className = "chapter-rail-now-title";
  nowTitle.textContent = sections[0].title;
  now.append(nowLabel, nowTitle);
  const position = document.createElement("span");
  position.className = "chapter-rail-position";
  position.setAttribute("aria-hidden", "true");
  position.textContent = `1/${sections.length}`;
  toggle.append(marks, position, now);

  const list = document.createElement("ol");
  list.className = "chapter-rail-list";
  list.id = listId;
  const links = sections.map((section, index) => {
    const item = document.createElement("li");
    item.className = "chapter-rail-item";
    const link = document.createElement("a");
    link.className = "chapter-rail-link";
    link.href = `#${section.id}`;
    link.dataset.chapterIndex = String(index);
    const mark = document.createElement("span");
    mark.className = "chapter-rail-mark";
    mark.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "chapter-rail-label";
    text.textContent = section.title;
    link.append(mark, text);
    item.appendChild(link);
    list.appendChild(item);
    return link;
  });
  nav.append(toggle, list);
  if (!mount) watch.parentNode.insertBefore(nav, watch);

  const readingPage = !activeIndex && nav.hasAttribute("data-chapter-rail");
  const paperOpening = readingPage && watch.matches(".paper-story > article") && watch.querySelector(":scope > .paper-opening");
  const compact = window.matchMedia(paperOpening ? `${compactQuery}, (max-width: 79.99rem)` : compactQuery);
  const inline = () => paperOpening && compact.matches;
  // Keep one set of links. On reading pages only, the compact nav shares the name's grid cell.
  // Leave a marker so widening the window restores the original reading and tab order.
  const brand = readingPage && !paperOpening && document.querySelector("#navbar .site-brand");
  const home = document.createComment("chapter rail");
  if (brand || paperOpening) nav.before(home);
  let current = -1;
  let open = false;
  let revealPending = false;
  let landingLine;
  // The pill tucks away while the reader scrolls down through the text themselves (wheel, touch or a
  // scroll key), so it never sits over the line being read. A jump from the rail or a script's scroll
  // does not tuck it; scrolling up, the end of the page, focus or an open list bring it back.
  let tucked = false;
  let lastY = window.scrollY;
  let readerScrolledAt = -Infinity;
  const SCROLL_KEYS = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Spacebar", "Home", "End"]);
  const markReaderScroll = () => {
    readerScrolledAt = performance.now();
  };
  const onScrollKey = (event) => {
    // Tabbing must reach the chapter button even after a downward wheel or Page Down.
    if (brand && tucked && event.key === "Tab") {
      tucked = false;
      lastY = window.scrollY;
      nav.dataset.tucked = "false";
    }
    if (SCROLL_KEYS.has(event.key) && !nav.contains(event.target)) markReaderScroll();
  };

  const setOpen = (value, { focusToggle = false } = {}) => {
    open = Boolean(value) && compact.matches && !inline();
    nav.dataset.open = String(open);
    toggle.setAttribute("aria-expanded", String(open));
    list.hidden = compact.matches && !open && !inline();
    if (open) {
      const selected = links[Math.max(0, current)];
      list.scrollTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
    }
    if (focusToggle) toggle.focus({ preventScroll: true });
  };

  const setCurrent = (index) => {
    if (index === current) return;
    current = index;
    revealPending = true;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
      link.parentElement.dataset.state = i < index ? "read" : i === index ? "current" : "ahead";
    });
    Array.from(marks.children).forEach((mark, i) => {
      mark.dataset.state = i < index ? "read" : i === index ? "current" : "ahead";
    });
    const shown = Math.max(0, index);
    nowTitle.textContent = sections[shown].title;
    position.textContent = `${shown + 1}/${sections.length}`;
    nav.dataset.current = String(index);
    if (paperOpening) nav.style.setProperty("--chapter-current", String(shown));
  };

  // A long chapter list can exceed the height of a short desktop window.
  // Move just the rail, and never shift a link out from under a reader.
  const revealChapter = () => {
    if (!revealPending || compact.matches || nav.matches(":focus-within, :hover")) return;
    revealPending = false;
    if (nav.scrollHeight <= nav.clientHeight) return;
    const bounds = nav.getBoundingClientRect();
    const row = links[Math.max(0, current)].getBoundingClientRect();
    if (row.top < bounds.top) nav.scrollTop += Math.floor(row.top - bounds.top);
    else if (row.bottom > bounds.bottom) nav.scrollTop += Math.ceil(row.bottom - bounds.bottom);
  };

  const update = () => {
    if (inline()) return;
    if (activeIndex) {
      setCurrent(activeIndex());
      nav.dataset.visible = "true";
      return;
    }
    const vh = window.innerHeight;
    // On short screens the document's scroll padding plus the heading's
    // margin can put a jump below the usual reading line. Allow for rounding.
    if (landingLine === undefined) {
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = parseFloat(getComputedStyle(sections[0].target).scrollMarginTop) || 0;
      landingLine = padding + margin + 1;
    }
    const threshold = Math.min(Math.max(vh * 0.34, landingLine), vh * 0.6, 260);
    const y = window.scrollY;
    const atEnd = y + vh >= document.documentElement.scrollHeight - 4;
    const held = open || nav.matches(":focus-within");
    const box = watch.getBoundingClientRect();
    const firstTop = sections[0].target.getBoundingClientRect().top;
    const line = atEnd ? vh * 0.9 : threshold;
    // Headings are in document order. Stop at the first unread one, before changing the DOM.
    let index = paperOpening || firstTop <= line ? 0 : -1;
    while (index >= 0 && index + 1 < sections.length && sections[index + 1].target.getBoundingClientRect().top <= line) index++;
    setCurrent(index);
    revealChapter();

    // Accumulate small trackpad movements. A script jump after the reader stops resets the origin.
    const dy = y - lastY;
    const recent = performance.now() - readerScrolledAt < 500;
    if (!compact.matches || held || atEnd || firstTop >= vh * 0.6) {
      tucked = false;
      lastY = y;
    } else if (Math.abs(dy) > 4 || !recent) {
      if (dy < -4) tucked = false;
      else if (dy > 4 && recent) tucked = true;
      lastY = y;
    }
    if (nav.dataset.tucked !== String(tucked)) nav.dataset.tucked = String(tucked);

    // Both forms wait until the first section comes up the screen, so neither sits beside or over the
    // opening (a project's hero and its sticky figure, a post's title block), and leave with the body.
    // Paper stories and posts with data-chapter-early have room for a map from the first screen.
    const early = !compact.matches && (readingPage || nav.dataset.chapterEarly === "true");
    const visible = compact.matches ? firstTop < vh * 0.6 && box.bottom > vh * 0.5 : (early || firstTop < vh * 0.85) && box.bottom > vh * 0.4;
    const shown = String(visible || held);
    if (nav.dataset.visible !== shown) nav.dataset.visible = shown;
  };

  let queued = false;
  const request = () => {
    if (queued || inline()) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };
  const onResize = () => {
    revealPending = true;
    landingLine = undefined;
    request();
  };

  toggle.addEventListener("click", () => setOpen(!open));
  nav.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false, { focusToggle: true });
    } else if (open && ["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const from = links.indexOf(event.target);
      const step = event.key === "ArrowUp" ? -1 : 1;
      const next = from < 0 ? Math.max(0, current) : (from + step + links.length) % links.length;
      links[event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : next].focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (open && !nav.contains(event.target)) setOpen(false);
  });
  nav.addEventListener("focusout", (event) => {
    if (open && !nav.contains(event.relatedTarget)) setOpen(false);
    request();
  });
  nav.addEventListener("focusin", request);

  links.forEach((link, index) => {
    link.addEventListener("click", (event) => {
      if (activeIndex) {
        setOpen(false);
        return;
      }
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const target = sections[index].target;
      const wasCompact = compact.matches;
      setOpen(false);
      // Follow the headings during a smooth jump. Setting the paper marker to the destination
      // up front would send it back to the starting row on the very next scroll event.
      if (!paperOpening) setCurrent(index);
      const still = paperOpening ? "instant" : "auto";
      target.scrollIntoView({ behavior: motionIsStill() ? still : "smooth", block: "start" });
      if (window.SiteMotion?.markAnchorArrival) window.SiteMotion.markAnchorArrival(target, { focus: true });
      else {
        if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
      if (history.pushState) history.pushState(null, "", `#${sections[index].id}`);
      if (wasCompact) nav.dataset.visible = "true";
    });
  });

  const onModeChange = () => {
    const focused = (brand || paperOpening) && nav.contains(document.activeElement);
    const focusedLink = links.indexOf(document.activeElement);
    nav.dataset.mode = inline() ? "inline" : compact.matches ? "compact" : "margin";
    if (inline()) {
      paperOpening.after(nav);
      nav.dataset.visible = "true";
      nav.dataset.tucked = "false";
      setCurrent(-1);
    } else if (brand && compact.matches) {
      brand.append(nav);
    } else if (brand || paperOpening) {
      home.after(nav);
    }
    setOpen(false);
    // Moving a nav between parents drops focus. Preserve the reader's place on resize.
    if (focused) {
      nav.dataset.visible = "true";
      nav.dataset.tucked = "false";
      const focusTarget = brand && compact.matches ? toggle : links[focusedLink >= 0 ? focusedLink : Math.max(0, current)];
      focusTarget.focus({ preventScroll: true });
    }
    request();
  };
  compact.addEventListener("change", onModeChange);
  if (!activeIndex) {
    nav.addEventListener("pointerleave", request);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", onResize);
    if (!paperOpening) {
      window.addEventListener("wheel", markReaderScroll, { passive: true });
      window.addEventListener("touchmove", markReaderScroll, { passive: true });
      window.addEventListener("keydown", onScrollKey);
    }
  }
  onModeChange();
  update();

  return {
    nav,
    update,
    setOpen,
    get current() {
      return current;
    },
    destroy() {
      compact.removeEventListener("change", onModeChange);
      nav.removeEventListener("pointerleave", request);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("wheel", markReaderScroll);
      window.removeEventListener("touchmove", markReaderScroll);
      window.removeEventListener("keydown", onScrollKey);
      if (brand || paperOpening) {
        home.after(nav);
        home.remove();
      }
      nav.replaceChildren();
      nav.hidden = true;
    },
  };
}

// Auto-start: <nav data-chapter-rail data-chapter-source="CSS selector" hidden></nav> from _includes/chapter_rail.liquid.
function start() {
  document.querySelectorAll("nav[data-chapter-rail]").forEach((nav) => {
    if (nav.dataset.chapterRailReady) return;
    const source = document.querySelector(nav.dataset.chapterSource || "#markdown-content");
    const sections = collectSections(source);
    if (sections.length < Number(nav.dataset.chapterMin || 2)) return;
    nav.dataset.chapterRailReady = "true";
    createChapterRail({ sections, watch: source, mount: nav, label: nav.getAttribute("aria-label") || "Chapters" });
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
