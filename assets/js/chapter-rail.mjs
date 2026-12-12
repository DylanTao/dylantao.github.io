// The chapter rail (December 8, 2026): a short column of thin dashes in the right margin, one per
// section, the current one longer and brighter. When the pointer comes near or a link takes focus,
// the dashes become the section titles (CSS: _sass/_chapter-rail.scss). Where there is no margin
// (under 1280 px) the same nav is a small pill at the bottom left that names the current section
// and opens the list.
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
  toggle.append(marks, now);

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

  const compact = window.matchMedia(compactQuery);
  let current = -1;
  let open = false;
  // The pill tucks away while the reader scrolls down through the text themselves (wheel, touch or a
  // scroll key), so it never sits over the line being read. A jump from the rail or a script's scroll
  // does not tuck it; scrolling up, the end of the page, focus or an open list bring it back.
  let tucked = false;
  let lastY = window.scrollY;
  let readerScrolledAt = -Infinity;
  const SCROLL_KEYS = new Set(["ArrowDown", "PageDown", " ", "Spacebar", "End"]);
  const markReaderScroll = () => {
    readerScrolledAt = performance.now();
  };
  const onScrollKey = (event) => {
    if (SCROLL_KEYS.has(event.key) && !nav.contains(event.target)) markReaderScroll();
  };

  const setOpen = (value, { focusToggle = false } = {}) => {
    open = Boolean(value) && compact.matches;
    nav.dataset.open = String(open);
    toggle.setAttribute("aria-expanded", String(open));
    list.hidden = compact.matches && !open;
    if (focusToggle) toggle.focus({ preventScroll: true });
  };

  const setCurrent = (index) => {
    if (index === current) return;
    current = index;
    links.forEach((link, i) => {
      if (i === index) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
      link.parentElement.dataset.state = i < index ? "read" : i === index ? "current" : "ahead";
    });
    Array.from(marks.children).forEach((mark, i) => {
      mark.dataset.state = i < index ? "read" : i === index ? "current" : "ahead";
    });
    nowTitle.textContent = sections[Math.max(0, index)].title;
    nav.dataset.current = String(index);
  };

  const update = () => {
    if (activeIndex) {
      setCurrent(activeIndex());
      nav.dataset.visible = "true";
      return;
    }
    const vh = window.innerHeight;
    const threshold = Math.min(vh * 0.34, 260);
    const atEnd = window.scrollY + vh >= document.documentElement.scrollHeight - 4;
    const held = open || nav.matches(":focus-within");
    const dy = window.scrollY - lastY;
    lastY = window.scrollY;
    if (!compact.matches || held || atEnd || dy < -4) tucked = false;
    else if (dy > 4 && performance.now() - readerScrolledAt < 500) tucked = true;
    nav.dataset.tucked = String(tucked);

    let index = -1;
    sections.forEach((section, i) => {
      if (section.target.getBoundingClientRect().top <= threshold) index = i;
    });
    // At the very end of the page the last short sections can never reach the threshold.
    if (atEnd) {
      const seen = sections.map((section, i) => (section.target.getBoundingClientRect().top < vh * 0.9 ? i : -1)).filter((i) => i >= 0);
      if (seen.length) index = seen[seen.length - 1];
    }
    setCurrent(index);

    const box = watch.getBoundingClientRect();
    const firstTop = sections[0].target.getBoundingClientRect().top;
    // Both forms wait until the first section comes up the screen, so neither sits beside or over the
    // opening (a project's hero and its sticky figure, a post's title block), and leave with the body.
    // A post's margin rail (data-chapter-early) shows from the top: the margin beside a title block is
    // empty, so the first screen gets its map (December 8, 2026).
    const early = nav.dataset.chapterEarly === "true" && !compact.matches;
    const visible = compact.matches ? firstTop < vh * 0.6 && box.bottom > vh * 0.5 : (early || firstTop < vh * 0.85) && box.bottom > vh * 0.4;
    nav.dataset.visible = String(visible || open || nav.matches(":focus-within"));
  };

  let queued = false;
  const request = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };

  toggle.addEventListener("click", () => setOpen(!open));
  nav.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false, { focusToggle: true });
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
      event.preventDefault();
      const target = sections[index].target;
      const wasCompact = compact.matches;
      setOpen(false);
      setCurrent(index);
      target.scrollIntoView({ behavior: motionIsStill() ? "auto" : "smooth", block: "start" });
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
    nav.dataset.mode = compact.matches ? "compact" : "margin";
    setOpen(false);
    request();
  };
  compact.addEventListener("change", onModeChange);
  if (!activeIndex) {
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    window.addEventListener("wheel", markReaderScroll, { passive: true });
    window.addEventListener("touchmove", markReaderScroll, { passive: true });
    window.addEventListener("keydown", onScrollKey);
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
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      window.removeEventListener("wheel", markReaderScroll);
      window.removeEventListener("touchmove", markReaderScroll);
      window.removeEventListener("keydown", onScrollKey);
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
