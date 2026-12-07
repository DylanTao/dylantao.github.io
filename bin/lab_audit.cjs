// node bin/lab_audit.cjs <outPrefix> --route=<path> [--w=1440] [--h=1000] [--mode=morning|noon|afternoon|evening] [--look=<id>]
//   [--touch] [--base=http://127.0.0.1:4101/al-folio/] [--css=<file>] [--live] [--shots] [--robot]
//
// Measures one page in one state against the checkable rules recorded in WEBSITE_DESIGN_HEURISTICS.md
// (and the WCAG 2.2 rules they lean on): type census, contrast measured on rendered pixels, target size,
// overflow, line measure, motion, accent share, images, keyboard focus and headings. Writes
// <outPrefix>.json (everything) and <outPrefix>.md (a digest, worst first) and prints one line per check.
// Its numbers are prompts for a person to look, not a pass mark: open the screenshot or a crop before
// calling any row a problem. bin/lab_audit_matrix.cjs runs many states and combines them.
//
// The page is loaded as a visitor sees it (navigator.webdriver hidden, as bin/lab_page.cjs --visitor);
// --robot leaves webdriver visible. --mode forces the time-of-day palette through sessionStorage
// ("theme" + "theme-manual", read by determineThemeSetting in assets/js/theme.js); --look adds ?look=<id>.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const L = require("./lab_audit_lib.cjs");

// Every number the checks use, in one place.
const THRESHOLDS = {
  smallTextPx: 12, // type: text under this size is listed
  trackedCapsEm: 0.04, // type: uppercase with letter-spacing over this is a "tracked capital label"
  capsMinLetters: 3, // type: all-caps source text needs this many letters to count
  contrastNormal: 4.5, // WCAG 1.4.3 normal text
  contrastLarge: 3, // WCAG 1.4.3 large text
  largePx: 24, // large text size
  largeBoldPx: 18.66, // large text size when weight >= 700
  readingAdvisory: 7, // advisory: reading paragraphs under this ratio (WCAG 1.4.6 AAA)
  readingMinChars: 80, // a p/li in main/article with this many characters counts as reading text
  busyDecileContrast: 1.6, // background deciles differing by more than this contrast make a busy background
  sampleTarget: 400, // pixels sampled per text element (stride chosen to reach about this many)
  minTextAlpha: 0.05, // text whose effective alpha is below this is skipped as unmeasurable (gradient or clipped fill)
  targetMin: 24, // WCAG 2.5.8 minimum target
  touchTarget: 44, // advisory touch target with --touch
  touchGap: 8, // advisory: distinct small touch targets closer than this
  inlineLinkOtherChars: 10, // an inline link is "in a sentence" when its block has this many other characters
  overflowTolerance: 1, // px past the viewport before an element counts as overflowing
  measureMinLines: 3, // measure: only paragraphs with at least this many lines
  measureMax: 80, // measure: characters per line over this is listed
  measureMin: 40, // measure: under this is listed, on widths >= measureMinWidth
  measureMinWidth: 1024,
  loopSeconds: 5, // motion: infinite loops longer than this need a pause control (WCAG 2.2.2)
  animationCountAfterMs: 3000, // motion: count running animations this long after load
  accentMaxShare: 0.05, // accent: identity orange share of one viewport slice
  accent: { hueTol: 12, minSat: 0.5, minL: 0.4, maxL: 0.75 },
  imageOversize: 3, // images: natural width over displayed width by this factor
  imageOversizeMinNatural: 600,
  focusTabs: 60, // focus: Tab presses
  focusSettleMs: 260, // focus: wait for focus transitions
  focusPixelDelta: 40, // focus: a pixel channel change this large counts as changed
  focusPixelShare: 0.01, // focus: this share of changed pixels in the padded box counts as a visible indicator
  settleMs: 1200,
  tileSettleMs: 700, // ordinary screenshot: wait per tile so scroll-triggered states finish before shot and style read
  scrollStepMs: 150,
};

const ROUTES = {
  home: "",
  publications: "publications/",
  projects: "projects/",
  blog: "blog/",
  cv: "cv/",
  post: "blog/2026/when-the-website-talks-back/",
  designweaver: "projects/designweaver/",
  "build-rhythm": "projects/build-rhythm/",
};

function parseArgs(argv) {
  const pos = [],
    opt = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
    if (m) opt[m[1]] = m[2] ?? true;
    else pos.push(a);
  }
  return { pos, opt };
}

async function launch() {
  return chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
}

// One context per (viewport, touch, mode): the mode lives in sessionStorage set before page scripts run.
async function makeContext(browser, o) {
  const ctx = await browser.newContext({
    viewport: { width: o.w, height: o.h },
    deviceScaleFactor: 1,
    colorScheme: o.mode === "evening" ? "dark" : "light",
    hasTouch: Boolean(o.touch),
    isMobile: Boolean(o.touch),
  });
  if (!o.robot)
    await ctx.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    });
  if (o.mode)
    await ctx.addInitScript((mode) => {
      try {
        sessionStorage.setItem("theme", mode);
        sessionStorage.setItem("theme-manual", "true");
      } catch (e) {}
    }, o.mode);
  if (o.css) await ctx.route(/\/assets\/css\/main\.css/, (route) => route.fulfill({ path: o.css, contentType: "text/css; charset=utf-8" }));
  if (o.live) {
    const types = {
      js: "text/javascript",
      mjs: "text/javascript",
      svg: "image/svg+xml",
      png: "image/png",
      webp: "image/webp",
      json: "application/json",
      mp3: "audio/mpeg",
      jpg: "image/jpeg",
    };
    await ctx.route(/\/al-folio\/assets\/.*\.(js|mjs|svg|png|webp|json|mp3|jpg)(\?.*)?$/, (route) => {
      const url = new URL(route.request().url());
      const file = path.join(process.env.SITE_ROOT || path.resolve(__dirname, ".."), decodeURIComponent(url.pathname.replace(/^\/al-folio\//, "")));
      const ext = file.split(".").pop().toLowerCase();
      if (!fs.existsSync(file)) return route.continue();
      const head = Buffer.alloc(3);
      const fd = fs.openSync(file, "r");
      fs.readSync(fd, head, 0, 3, 0);
      fs.closeSync(fd);
      if (head.toString() === "---") return route.continue();
      return route.fulfill({ path: file, contentType: types[ext] });
    });
  }
  return ctx;
}

// ---------- in-page collectors (run inside the browser; self-contained) ----------

function pageCollect(T) {
  const sx = window.scrollX,
    sy = window.scrollY;
  const vw = window.innerWidth,
    vh = window.innerHeight;
  const docW = Math.max(document.documentElement.scrollWidth, vw);
  const docH = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0, vh);

  // Colour strings (any CSS colour space) to [r,g,b,a] in sRGB 0-255, alpha 0-1.
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  const colorCache = new Map();
  function rgba(str) {
    if (colorCache.has(str)) return colorCache.get(str);
    let out = null;
    let m = str.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      out = [+m[1], +m[2], +m[3], a];
    } else if ((m = str.match(/^color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/))) {
      let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      out = [m[1], m[2], m[3]].map((v) => Math.max(0, Math.min(255, Math.round(parseFloat(v) * 255)))).concat([a]);
    } else {
      // oklch/oklab/lab/color-mix results: let the canvas convert. Alpha is read separately so
      // premultiplication does not round the colour away.
      let alpha = 1;
      const am = str.match(/\/\s*([\d.]+%?)\s*\)$/);
      if (am) alpha = am[1].endsWith("%") ? parseFloat(am[1]) / 100 : parseFloat(am[1]);
      const opaque = str.replace(/\/\s*[\d.]+%?\s*\)$/, ")");
      cx.clearRect(0, 0, 1, 1);
      cx.fillStyle = "#000";
      cx.fillStyle = opaque;
      cx.fillRect(0, 0, 1, 1);
      const d = cx.getImageData(0, 0, 1, 1).data;
      out = [d[0], d[1], d[2], (d[3] / 255) * alpha];
    }
    colorCache.set(str, out);
    return out;
  }

  const selCache = new Map();
  function sel(el) {
    if (!el || el.nodeType !== 1) return "";
    if (selCache.has(el)) return selCache.get(el);
    const parts = [];
    let e = el;
    for (let depth = 0; e && e.nodeType === 1 && depth < 3; depth++) {
      let s = e.tagName.toLowerCase();
      if (e.id && /^[A-Za-z][\w-]*$/.test(e.id)) {
        parts.unshift(s + "#" + e.id);
        break;
      }
      const cls = Array.from(e.classList)
        .filter((c) => /^[A-Za-z_][\w-]*$/.test(c))
        .slice(0, 2);
      if (cls.length) s += "." + cls.join(".");
      parts.unshift(s);
      if (e === document.body) break;
      e = e.parentElement;
    }
    const out = parts.join(" > ");
    selCache.set(el, out);
    return out;
  }

  // Visible area of an element after every clipping ancestor, in document coordinates.
  const clipCache = new Map();
  function clipRect(el) {
    if (!el || el === document.documentElement || el === document.body || el.nodeType !== 1) return { l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
    if (clipCache.has(el)) return clipCache.get(el);
    const parent = clipRect(el.parentElement);
    const cs = getComputedStyle(el);
    let out = parent;
    const clips = cs.overflowX !== "visible" || cs.overflowY !== "visible" || (cs.clip && cs.clip !== "auto") || /inset\((50|100)%/.test(cs.clipPath);
    if (cs.position === "fixed") out = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 };
    if (clips) {
      const r = el.getBoundingClientRect();
      if (/inset\((50|100)%/.test(cs.clipPath) || (cs.clip && cs.clip.startsWith("rect(0"))) out = { l: 0, t: 0, r: 0, b: 0 };
      else
        out = {
          l: Math.max(out.l, cs.overflowX !== "visible" ? r.left + sx : -1e9),
          t: Math.max(out.t, cs.overflowY !== "visible" ? r.top + sy : -1e9),
          r: Math.min(out.r, cs.overflowX !== "visible" ? r.right + sx : 1e9),
          b: Math.min(out.b, cs.overflowY !== "visible" ? r.bottom + sy : 1e9),
        };
    }
    clipCache.set(el, out);
    return out;
  }
  function clipped(rect, el) {
    const c = clipRect(el);
    const l = Math.max(rect.left + sx, c.l, 0),
      t = Math.max(rect.top + sy, c.t, 0),
      r = Math.min(rect.right + sx, c.r, docW),
      b = Math.min(rect.bottom + sy, c.b, docH);
    if (r - l < 1 || b - t < 1) return null;
    return { x: l, y: t, w: r - l, h: b - t };
  }
  const visOpts = { opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true };
  function opacityChain(el) {
    const list = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const o = parseFloat(getComputedStyle(e).opacity);
      if (o < 1) list.push(o);
    }
    return list;
  }
  const blockDisplays = /^(block|flex|grid|list-item|table|table-cell|flow-root)/;
  function blockOf(el) {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (blockDisplays.test(getComputedStyle(e).display)) return e;
    }
    return document.body;
  }

  // ---- text nodes: type census and contrast inputs ----
  const texts = [];
  const elements = new Map(); // parent element -> contrast entry
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let n;
  let skippedHidden = 0;
  while ((n = walker.nextNode())) {
    const raw = n.nodeValue;
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = n.parentElement;
    if (!el || el.closest("script,style,noscript,template,head")) continue;
    if (!el.checkVisibility(visOpts)) {
      skippedHidden++;
      continue;
    }
    if (text.length < 2 && el.closest('[aria-hidden="true"]')) continue;
    range.selectNodeContents(n);
    const rects = [];
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const c = clipped(r, el);
      if (c) rects.push(c);
    }
    if (!rects.length) {
      skippedHidden++;
      continue;
    }
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    const ls = cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing) / size;
    const isSvg = el instanceof SVGElement;
    const colorStr = isSvg ? cs.fill : cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color;
    let entry = elements.get(el);
    if (!entry) {
      // Reading text: a p or li of 80+ characters in main/article, reached from the text through inline elements only.
      let reading = el.closest("main,article") ? el.closest("p,li") : null;
      if (reading) for (let e = el; e && e !== reading; e = e.parentElement) if (getComputedStyle(e).display !== "inline") reading = null;
      entry = {
        sel: sel(el),
        tag: el.tagName.toLowerCase(),
        size,
        weight: Number(cs.fontWeight) || 400,
        color: isSvg && !/^(rgb|color|#|oklch|oklab|lab|lch|hsl|hwb)/.test(cs.fill) ? [0, 0, 0, 0] : rgba(colorStr),
        opacities: opacityChain(el),
        shadow: cs.textShadow !== "none",
        blend: cs.mixBlendMode !== "normal",
        reading: Boolean(reading && reading.textContent.replace(/\s+/g, " ").trim().length >= T.readingMinChars),
        text: "",
        rects: [],
      };
      elements.set(el, entry);
    }
    entry.text += (entry.text ? " " : "") + text;
    entry.rects.push(...rects);
    const block = blockOf(el);
    texts.push({
      text: text.slice(0, 120),
      len: text.length,
      size,
      weight: Number(cs.fontWeight) || 400,
      lh: cs.lineHeight,
      ls: Math.round(ls * 1000) / 1000,
      tt: cs.textTransform,
      family: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      sel: sel(el),
      block: sel(block),
      y: Math.round(rects[0].y),
    });
  }
  // Kept on the page so the screenshot pass can re-read colour and opacity at the scroll position where each
  // element is photographed (scroll-driven states, such as dimmed inactive cards, change them).
  window.__labEls = Array.from(elements.keys());
  window.__labStyle = (el) => {
    const cs = getComputedStyle(el);
    const isSvg = el instanceof SVGElement;
    const str = isSvg ? cs.fill : cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color;
    return { color: isSvg && !/^(rgb|color|#|oklch|oklab|lab|lch|hsl|hwb)/.test(str) ? [0, 0, 0, 0] : rgba(str), opacities: opacityChain(el) };
  };
  const contrast = Array.from(elements.values()).map((e, idx) => ({
    ...e,
    idx,
    top: Math.min(...e.rects.map((r) => r.y)),
    text: e.text.slice(0, 160),
  }));

  // ---- targets ----
  const interactiveSel = 'a[href],button,summary,input:not([type="hidden"]),select,textarea,[role="button"],[tabindex]:not([tabindex="-1"])';
  const targets = [];
  for (const el of document.querySelectorAll(interactiveSel)) {
    if (!el.checkVisibility(visOpts)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const c = clipped(r, el.parentElement || el);
    if (!c) continue;
    const cs = getComputedStyle(el);
    const own = (el.textContent || "").replace(/\s+/g, " ").trim();
    let inline = false;
    if (el.tagName === "A" && cs.display === "inline") {
      const block = blockOf(el.parentElement);
      const blockText = (block.textContent || "").replace(/\s+/g, " ").trim();
      inline = blockText.length - own.length >= T.inlineLinkOtherChars;
    }
    targets.push({
      sel: sel(el),
      label: (el.getAttribute("aria-label") || own || el.getAttribute("title") || el.getAttribute("alt") || "").slice(0, 60),
      x: r.left + sx,
      y: r.top + sy,
      w: r.width,
      h: r.height,
      inline,
      fixed: cs.position === "fixed",
    });
  }

  // ---- overflow ----
  const offenders = [];
  const ownScroll = [];
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > vw + T.overflowTolerance) {
      const c = clipRect(el.parentElement || el);
      if (c.r > vw + T.overflowTolerance && el.checkVisibility(visOpts)) offenders.push(el);
    }
    const cs = getComputedStyle(el);
    if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      const exempt = /^(PRE|CODE)$/.test(el.tagName) || el.querySelector("table") || el.hasAttribute("tabindex");
      if (!exempt) ownScroll.push({ sel: sel(el), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, y: Math.round(r.top + sy) });
    }
  }
  const deepest = offenders.filter((el) => !offenders.some((o) => o !== el && el.contains(o)));
  const overflow = {
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: vw,
    offenders: deepest.slice(0, 40).map((el) => {
      const r = el.getBoundingClientRect();
      return { sel: sel(el), right: Math.round(r.right), width: Math.round(r.width), y: Math.round(r.top + sy) };
    }),
    offenderCount: deepest.length,
    ownScroll,
  };

  // ---- measure ----
  const measure = [];
  for (const p of document.querySelectorAll("main p, article p")) {
    if (!p.checkVisibility(visOpts)) continue;
    const text = p.textContent.replace(/\s+/g, " ").trim();
    if (!text) continue;
    range.selectNodeContents(p);
    const tops = Array.from(range.getClientRects())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => r.top + r.height / 2);
    const size = parseFloat(getComputedStyle(p).fontSize);
    measure.push({
      sel: sel(p),
      text: text.slice(0, 60),
      len: text.length,
      tops,
      tol: size * 0.6,
      y: Math.round(p.getBoundingClientRect().top + sy),
    });
  }

  // ---- motion ----
  const allTransitions = new Map();
  let willChange = 0;
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (cs.transitionProperty.split(",").some((p) => p.trim() === "all") && cs.transitionDuration.split(",").some((d) => parseFloat(d) > 0)) {
      const k = el.tagName.toLowerCase() + (el.classList[0] ? "." + el.classList[0] : "");
      allTransitions.set(k, (allTransitions.get(k) || 0) + 1);
    }
    if (cs.willChange && cs.willChange !== "auto") willChange++;
  }
  const loops = new Map();
  for (const a of document.getAnimations()) {
    const timing = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
    if (timing.iterations !== Infinity) continue;
    const name = a.animationName || a.id || a.constructor.name;
    const dur = typeof timing.duration === "number" ? timing.duration : 0;
    const k = name + "|" + dur;
    const target = a.effect && a.effect.target;
    const cur = loops.get(k) || { name, durationMs: dur, count: 0, states: {}, sample: target ? sel(target) : "" };
    cur.count++;
    cur.states[a.playState] = (cur.states[a.playState] || 0) + 1;
    loops.set(k, cur);
  }
  const motion = {
    transitionAll: Array.from(allTransitions, ([sel, count]) => ({ sel, count })).sort((a, b) => b.count - a.count),
    transitionAllTotal: Array.from(allTransitions.values()).reduce((a, b) => a + b, 0),
    loops: Array.from(loops.values()).sort((a, b) => b.count - a.count),
    willChange,
  };

  // ---- images ----
  const images = [];
  for (const img of document.querySelectorAll("img")) {
    const r = img.getBoundingClientRect();
    const cs = getComputedStyle(img);
    images.push({
      sel: sel(img),
      src: (img.currentSrc || img.src || "").split("/").slice(-2).join("/").slice(0, 80),
      hasAlt: img.hasAttribute("alt"),
      alt: (img.getAttribute("alt") || "").slice(0, 40),
      natural: img.naturalWidth,
      shown: Math.round(r.width),
      visible: img.checkVisibility(visOpts) && r.width > 0,
      complete: img.complete,
      dims: img.hasAttribute("width") && img.hasAttribute("height"),
      aspect: cs.aspectRatio,
      y: Math.round(r.top + sy),
    });
  }

  // ---- headings ----
  const headings = [];
  for (const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')) {
    const level = /^H\d$/.test(h.tagName) ? Number(h.tagName[1]) : Number(h.getAttribute("aria-level") || 2);
    const text = (h.textContent || "").replace(/\s+/g, " ").trim();
    const label = h.getAttribute("aria-label") || Array.from(h.querySelectorAll("img[alt]"), (i) => i.alt).join(" ");
    headings.push({ level, text: text.slice(0, 80), empty: !text && !label, visible: h.checkVisibility(visOpts), sel: sel(h) });
  }
  const idCounts = new Map();
  for (const el of document.querySelectorAll("[id]")) idCounts.set(el.id, (idCounts.get(el.id) || 0) + 1);
  const duplicateIds = Array.from(idCounts)
    .filter(([, c]) => c > 1)
    .map(([id, count]) => ({ id, count }));

  return {
    vw,
    vh,
    docW,
    docH,
    themeMode: document.documentElement.dataset.themeMode || null,
    artStyle: document.documentElement.dataset.artStyle || null,
    texts,
    skippedHidden,
    contrast,
    targets,
    overflow,
    measure,
    motion,
    images,
    headings,
    duplicateIds,
  };
}

// Inside the page: what the focused element looks like now (for comparison with its blurred self).
function pageFocusState() {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return null;
  const pick = (cs) =>
    [
      cs.outlineStyle,
      cs.outlineWidth,
      cs.outlineColor,
      cs.outlineOffset,
      cs.boxShadow,
      cs.borderTopColor,
      cs.borderBottomColor,
      cs.borderTopWidth,
      cs.backgroundColor,
      cs.backgroundImage,
      cs.color,
      cs.textDecorationLine,
      cs.textDecorationColor,
      cs.transform,
      cs.filter,
      cs.opacity,
    ].join("|");
  const read = () => {
    const styles = [pick(getComputedStyle(el)), pick(getComputedStyle(el, "::before")), pick(getComputedStyle(el, "::after"))];
    for (const child of Array.from(el.children).slice(0, 4)) styles.push(pick(getComputedStyle(child)));
    return styles.join("#");
  };
  el.__labPick = read;
  el.setAttribute("data-lab-focus", "1");
  const r = el.getBoundingClientRect();
  let sel = el.tagName.toLowerCase();
  if (el.id) sel += "#" + el.id;
  else if (el.classList.length) sel += "." + Array.from(el.classList).slice(0, 2).join(".");
  const p = el.parentElement;
  if (p && !el.id) sel = p.tagName.toLowerCase() + (p.classList[0] ? "." + p.classList[0] : "") + " > " + sel;
  const inView = r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0;
  let covered = null;
  if (inView) {
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)),
      cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
      let bar = hit;
      while (bar && bar !== document.body && !/fixed|sticky/.test(getComputedStyle(bar).position)) bar = bar.parentElement;
      const bs = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.classList[0] ? "." + e.classList[0] : "");
      covered = bar && bar !== document.body ? "fixed/sticky " + bs(bar) : bs(hit);
    }
  }
  return {
    sel,
    label: (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50),
    styles: read(),
    rect: { x: r.left, y: r.top, w: r.width, h: r.height },
    inView,
    covered,
  };
}

// ---------- screenshots and pixels ----------

// The whole page, stitched from viewport-sized tiles taken while scrolling. Playwright's fullPage capture
// grows the viewport to the page height, which changes vh units and fires resize handlers, so the layout
// it photographs is not the one measured (on home at 390px the footer moved about 40px). Small fixed
// elements (bars, floating buttons: under 40% of the viewport high) are hidden in tiles after the first so
// they do not cover the content beneath them; large fixed backdrops stay. Sticky elements are pinned in place.
// Document y of every 40th sized element: compared before measuring and after the screenshots, so a
// layout that moved between them is reported (page.layoutDrift, px) instead of silently misplacing samples.
function layoutProbe() {
  const out = [];
  const all = document.body.querySelectorAll("*");
  for (let i = 0; i < all.length; i += 40) {
    const r = all[i].getBoundingClientRect();
    out.push(r.width || r.height ? Math.round(r.top + scrollY) : -1);
  }
  return out;
}

async function fullShot(page, w, h, opts = {}) {
  const vp = page.viewportSize();
  const width = Math.min(Math.ceil(w), vp.width);
  const height = Math.ceil(h);
  const out = new PNG({ width, height });
  for (let y = 0; y < height; y += vp.height) {
    const top = Math.min(y, Math.max(0, height - vp.height));
    const actual = await page.evaluate(
      async ({ top, hide, pin }) => {
        // Sticky elements are pinned to their place in the flow (position: relative with no offset takes the
        // same space), so a stuck table-of-contents or section bar does not cover what lies under it in later
        // tiles and its own text is photographed where it was measured.
        if (pin && !document.getElementById("lab-audit-pin-sticky")) {
          for (const el of document.body.querySelectorAll("*"))
            if (getComputedStyle(el).position === "sticky") el.setAttribute("data-lab-sticky", "");
          const st = document.createElement("style");
          st.id = "lab-audit-pin-sticky";
          st.textContent =
            "[data-lab-sticky]{position:relative !important;top:auto !important;bottom:auto !important;left:auto !important;right:auto !important}";
          document.head.appendChild(st);
        }
        if (hide && !document.getElementById("lab-audit-hide-fixed")) {
          for (const el of document.body.querySelectorAll("*")) {
            const cs = getComputedStyle(el);
            if (cs.position === "fixed" && el.getBoundingClientRect().height < innerHeight * 0.4) el.setAttribute("data-lab-fixed", "");
          }
          const st = document.createElement("style");
          st.id = "lab-audit-hide-fixed";
          st.textContent = "[data-lab-fixed]{visibility:hidden !important;opacity:0 !important}";
          document.head.appendChild(st);
        }
        window.scrollTo({ top, left: 0, behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return window.scrollY;
      },
      { top, hide: y > 0 && !opts.dry, pin: !opts.dry }
    );
    // the first pass waits for scroll-triggered transitions (THRESHOLDS.tileSettleMs) and reads styles after the shot
    await page.waitForTimeout(opts.dry ? 150 : opts.settle || 60);
    if (opts.dry) continue;
    const t = PNG.sync.read(await page.screenshot({ clip: { x: 0, y: 0, width, height: vp.height }, timeout: 60000 }));
    if (opts.onTile) await opts.onTile(y, Math.min(vp.height, height - y));
    // paste the rows this tile is responsible for: from y to the next tile
    const srcY = y - actual;
    const rows = Math.min(vp.height - srcY, height - y);
    if (rows > 0 && srcY >= 0) PNG.bitblt(t, out, 0, srcY, Math.min(t.width, width), rows, 0, y);
  }
  await page.evaluate(() => {
    document.getElementById("lab-audit-hide-fixed")?.remove();
    document.getElementById("lab-audit-pin-sticky")?.remove();
    for (const el of document.querySelectorAll("[data-lab-sticky]")) el.removeAttribute("data-lab-sticky");
    for (const el of document.querySelectorAll("[data-lab-fixed]")) el.removeAttribute("data-lab-fixed");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  });
  await page.waitForTimeout(100);
  if (opts.dry) return null;
  return { buf: PNG.sync.write(out), png: out };
}

function samplePixels(png, rects, target) {
  let area = 0;
  for (const r of rects) area += r.w * r.h;
  const stride = Math.max(1, Math.floor(Math.sqrt(area / target)));
  const px = [];
  for (const r of rects) {
    const x0 = Math.max(0, Math.floor(r.x)),
      y0 = Math.max(0, Math.floor(r.y));
    const x1 = Math.min(png.width, Math.ceil(r.x + r.w)),
      y1 = Math.min(png.height, Math.ceil(r.y + r.h));
    for (let y = y0 + (stride >> 1); y < y1; y += stride)
      for (let x = x0 + (stride >> 1); x < x1; x += stride) {
        const i = (y * png.width + x) * 4;
        px.push([png.data[i], png.data[i + 1], png.data[i + 2]]);
      }
  }
  return px;
}

const TRANSPARENT_CSS = `*, *::before, *::after, *::first-letter, *::first-line, *::marker, *::placeholder {
  color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important;
  caret-color: transparent !important; text-decoration-color: transparent !important; transition: none !important; }
svg text, svg tspan { fill: transparent !important; stroke: transparent !important; }`;

function measureContrast(png, entries, T) {
  const rows = [];
  let skippedTransparent = 0,
    unsampled = 0,
    measured = 0;
  for (const e of entries) {
    const alpha = L.effectiveAlpha(e.color[3], e.opacities);
    if (alpha < T.minTextAlpha) {
      skippedTransparent++;
      continue;
    }
    const px = samplePixels(png, e.rects, T.sampleTarget);
    if (!px.length) {
      unsampled++;
      continue;
    }
    measured++;
    const bg = L.medianColor(px);
    const lums = px.map((p) => L.luminance(p));
    const order = lums.map((l, i) => i).sort((a, b) => lums[a] - lums[b]);
    const dark = px[order[Math.round(0.1 * (order.length - 1))]];
    const light = px[order[Math.round(0.9 * (order.length - 1))]];
    const fgOver = (b) => L.composite(e.color, alpha, b);
    const ratio = L.contrastRatio(fgOver(bg), bg);
    const ratioDark = L.contrastRatio(fgOver(dark), dark);
    const ratioLight = L.contrastRatio(fgOver(light), light);
    const large = L.isLargeText(e.size, e.weight, T);
    const need = large ? T.contrastLarge : T.contrastNormal;
    const spread = L.contrastRatio(dark, light);
    const worst = Math.min(ratioDark, ratioLight);
    const busy = spread > T.busyDecileContrast && worst < need;
    const fail = ratio < need;
    const advisory = !fail && e.reading && ratio < T.readingAdvisory;
    if (!fail && !busy && !advisory) continue;
    const ys = e.rects.map((r) => r.y);
    const box = e.rects.reduce(
      (a, r) => ({ l: Math.min(a.l, r.x), t: Math.min(a.t, r.y), r: Math.max(a.r, r.x + r.w), b: Math.max(a.b, r.y + r.h) }),
      { l: 1e9, t: 1e9, r: -1e9, b: -1e9 }
    );
    rows.push({
      kind: fail ? "fail" : busy ? "busy" : "reading<7",
      ratio: Math.round(ratio * 100) / 100,
      worstDecile: Math.round(worst * 100) / 100,
      need,
      large,
      fg: L.hex(e.color.slice(0, 3)),
      alpha: Math.round(alpha * 100) / 100,
      bg: L.hex(bg),
      size: e.size,
      weight: e.weight,
      text: e.text.slice(0, 60),
      sel: e.sel,
      y: Math.round(Math.min(...ys)),
      box: { x: Math.round(box.l), y: Math.round(box.t), w: Math.round(box.r - box.l), h: Math.round(box.b - box.t) },
      busy,
      shadow: e.shadow,
      blend: e.blend,
      dimmed: e.opacities.length > 0, // an ancestor has opacity < 1: often a scroll or hover state, look before believing

      count: 1,
    });
  }
  // dedupe on selector + colours
  const map = new Map();
  for (const r of rows) {
    const k = r.kind + "|" + r.sel + "|" + r.fg + "|" + r.bg;
    const cur = map.get(k);
    if (cur) {
      cur.count++;
      if (r.ratio < cur.ratio) Object.assign(cur, { ...r, count: cur.count });
    } else map.set(k, r);
  }
  const all = Array.from(map.values()).sort((a, b) => a.ratio / a.need - b.ratio / b.need);
  return { measured, skippedTransparent, unsampled, rows: all };
}

function accentShare(png, sliceH, opts) {
  const slices = [];
  for (let y0 = 0; y0 < png.height; y0 += sliceH) {
    const y1 = Math.min(png.height, y0 + sliceH);
    let hit = 0,
      total = 0;
    for (let y = y0; y < y1; y += 2)
      for (let x = 0; x < png.width; x += 2) {
        const i = (y * png.width + x) * 4;
        total++;
        if (L.isBrandOrange(png.data[i], png.data[i + 1], png.data[i + 2], opts)) hit++;
      }
    slices.push({ y: y0, share: total ? hit / total : 0 });
  }
  const max = slices.reduce((a, s) => (s.share > a.share ? s : a), { y: 0, share: 0 });
  return {
    max: Math.round(max.share * 10000) / 10000,
    maxY: max.y,
    slices: slices.map((s) => ({ y: s.y, share: Math.round(s.share * 10000) / 10000 })),
  };
}

function pixelChange(a, b, delta) {
  const w = Math.min(a.width, b.width),
    h = Math.min(a.height, b.height);
  let changed = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * a.width + x) * 4,
        j = (y * b.width + x) * 4;
      if (
        Math.abs(a.data[i] - b.data[j]) > delta ||
        Math.abs(a.data[i + 1] - b.data[j + 1]) > delta ||
        Math.abs(a.data[i + 2] - b.data[j + 2]) > delta
      )
        changed++;
    }
  return w * h ? changed / (w * h) : 0;
}

async function focusAudit(page, T) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const s = window.getSelection();
    if (s) s.removeAllRanges();
  });
  await page.waitForTimeout(200);
  const rows = [];
  const seen = new Set();
  for (let i = 0; i < T.focusTabs; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(T.focusSettleMs);
    const st = await page.evaluate(pageFocusState);
    if (!st) break;
    const key = st.sel + "|" + st.label + "|" + Math.round(st.rect.x) + "," + Math.round(st.rect.y + (await page.evaluate(() => scrollY)));
    if (seen.has(key)) break;
    seen.add(key);
    const vp = page.viewportSize();
    const pad = 8;
    const clip = {
      x: Math.max(0, st.rect.x - pad),
      y: Math.max(0, st.rect.y - pad),
      width: 0,
      height: 0,
    };
    clip.width = Math.min(vp.width, st.rect.x + st.rect.w + pad) - clip.x;
    clip.height = Math.min(vp.height, st.rect.y + st.rect.h + pad) - clip.y;
    let focusedShot = null;
    if (st.inView && clip.width >= 2 && clip.height >= 2) focusedShot = PNG.sync.read(await page.screenshot({ clip }));
    // Blur it and look again: the element stays the sequential focus starting point, so the next Tab moves on.
    const unfocused = await page.evaluate(() => {
      const el = document.querySelector("[data-lab-focus]");
      if (!el) return null;
      el.blur();
      return true;
    });
    await page.waitForTimeout(T.focusSettleMs);
    const after = unfocused
      ? await page.evaluate(() => {
          const el = document.querySelector("[data-lab-focus]");
          const s = el ? el.__labPick() : null;
          if (el) el.removeAttribute("data-lab-focus");
          return s;
        })
      : null;
    let pixel = null;
    if (focusedShot) pixel = pixelChange(focusedShot, PNG.sync.read(await page.screenshot({ clip })), T.focusPixelDelta);
    rows.push({
      sel: st.sel,
      label: st.label,
      inView: st.inView,
      covered: st.covered,
      pixelShare: pixel === null ? null : Math.round(pixel * 1000) / 1000,
      styleChanged: after === null ? null : after !== st.styles,
    });
  }
  return rows;
}

// ---------- the audit ----------

async function auditPage(ctx, o) {
  const T = THRESHOLDS;
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message.slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200));
  });
  const url = o.base + o.route + (o.look ? (o.route.includes("?") ? "&" : "?") + "look=" + encodeURIComponent(o.look) : "");
  const started = Date.now();
  await page.goto(url, { waitUntil: "load", timeout: 90000 });
  const loadedAt = Date.now();
  await page.waitForTimeout(T.settleMs);
  // animations running at the top, a fixed time after load
  const wait = T.animationCountAfterMs - (Date.now() - loadedAt);
  if (wait > 0) await page.waitForTimeout(wait);
  const runningAfterLoad = await page.evaluate(() => {
    const by = {};
    let running = 0;
    for (const a of document.getAnimations()) {
      if (a.playState !== "running") continue;
      running++;
      const k = a.constructor.name;
      by[k] = (by[k] || 0) + 1;
    }
    return { running, by };
  });
  // scroll through once so lazy images and reveals settle
  await page.evaluate(async (stepMs) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.max(200, Math.round(innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await sleep(stepMs);
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await sleep(stepMs * 2);
    window.scrollTo(0, 0);
  }, T.scrollStepMs);
  await page.waitForTimeout(T.settleMs);
  await page.evaluate(() => document.fonts && document.fonts.ready);
  // A dry pass of the tile capture: some pages grow or shift when the bottom is first reached (home at
  // 390px moved its footer 18px), so let that happen before anything is measured.
  const dry = await page.evaluate(() => document.documentElement.scrollHeight);
  await fullShot(page, 1, dry, { dry: true });
  await page.waitForTimeout(T.settleMs);
  const probeBefore = await page.evaluate(layoutProbe);

  const d = await page.evaluate(pageCollect, T);

  // ordinary screenshot: accent share (and saved with --shots)
  const restyled = new Map();
  const ordinary = await fullShot(page, d.docW, d.docH, {
    settle: T.tileSettleMs,
    onTile: async (y, rows) => {
      const idx = d.contrast.filter((e) => e.top >= y && e.top < y + rows).map((e) => e.idx);
      if (!idx.length) return;
      const got = await page.evaluate((idx) => idx.map((i) => window.__labStyle(window.__labEls[i])), idx);
      idx.forEach((i, k) => restyled.set(i, got[k]));
    },
  });
  let restyledCount = 0;
  for (const e of d.contrast) {
    const r = restyled.get(e.idx);
    if (!r) continue;
    const before = L.effectiveAlpha(e.color[3], e.opacities);
    if (Math.abs(before - L.effectiveAlpha(r.color[3], r.opacities)) > 0.02 || r.color.some((v, i) => Math.abs(v - e.color[i]) > 2)) restyledCount++;
    e.color = r.color;
    e.opacities = r.opacities;
  }
  if (o.shots) fs.writeFileSync(o.outPrefix + ".png", ordinary.buf);
  const accent = accentShare(ordinary.png, d.vh, T.accent);
  ordinary.png = null;

  // text made transparent: contrast on pixels
  await page.addStyleTag({ content: TRANSPARENT_CSS }).then((h) => h.evaluate((n) => (n.id = "lab-audit-transparent")));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(150);
  const bare = await fullShot(page, d.docW, d.docH);
  await page.evaluate(() => document.getElementById("lab-audit-transparent")?.remove());
  const probeAfter = await page.evaluate(layoutProbe);
  const layoutDrift = Math.max(0, ...probeBefore.map((v, i) => (probeAfter[i] === undefined ? 0 : Math.abs(v - probeAfter[i]))));
  const contrast = measureContrast(bare.png, d.contrast, T);
  bare.png = null;

  const focus = await focusAudit(page, T);
  await page.close();

  const result = analyse(d, { restyledCount, layoutDrift, contrast, accent, focus, runningAfterLoad, errors, url, o, ms: Date.now() - started });
  fs.writeFileSync(o.outPrefix + ".json", JSON.stringify(result, null, 1));
  fs.writeFileSync(o.outPrefix + ".md", digest(result));
  return result;
}

function analyse(d, x) {
  const T = THRESHOLDS;
  const { o } = x;
  // type census
  const bySize = new Map(),
    pairs = new Set();
  for (const t of d.texts) {
    const s = Math.round(t.size * 100) / 100;
    const cur = bySize.get(s) || { size: s, chars: 0, nodes: 0, sample: t.text.slice(0, 50), sel: t.sel };
    cur.chars += t.len;
    cur.nodes++;
    bySize.set(s, cur);
    pairs.add(s + "/" + t.weight);
  }
  const small = d.texts.filter((t) => t.size < T.smallTextPx);
  const capsRe = new RegExp("[A-Z]");
  const tracked = d.texts.filter((t) => {
    const letters = t.text.replace(/[^A-Za-z]/g, "");
    const sourceCaps = letters.length >= T.capsMinLetters && letters === letters.toUpperCase() && capsRe.test(letters);
    return (t.tt === "uppercase" || sourceCaps) && t.ls > T.trackedCapsEm;
  });
  const type = {
    sizes: Array.from(bySize.values()).sort((a, b) => b.chars - a.chars),
    distinctSizes: bySize.size,
    sizeWeightPairs: pairs.size,
    small: small.map((t) => ({ sel: t.sel, text: t.text.slice(0, 60), size: t.size, y: t.y })),
    tracked: tracked.map((t) => ({ sel: t.sel, text: t.text.slice(0, 60), size: t.size, ls: t.ls, y: t.y })),
    families: Array.from(new Set(d.texts.map((t) => t.family))),
    textNodes: d.texts.length,
    skippedHidden: d.skippedHidden,
  };

  // targets
  const tg = d.targets;
  const small24 = [];
  for (const t of tg) {
    if (t.inline) continue;
    if (t.w >= T.targetMin && t.h >= T.targetMin) continue;
    // WCAG 2.5.8 spacing exception: a 24px circle on its centre touches no other target
    const cx = t.x + t.w / 2,
      cy = t.y + t.h / 2,
      rad = T.targetMin / 2;
    const crowded = tg.some((u) => {
      if (u === t) return false;
      const nx = Math.max(u.x, Math.min(cx, u.x + u.w)),
        ny = Math.max(u.y, Math.min(cy, u.y + u.h));
      return Math.hypot(nx - cx, ny - cy) < rad;
    });
    small24.push({ sel: t.sel, label: t.label, w: Math.round(t.w), h: Math.round(t.h), y: Math.round(t.y), spacingExempt: !crowded });
  }
  let touch44 = [],
    touchPairs = [];
  if (o.touch) {
    touch44 = tg
      .filter((t) => !t.inline && (t.w < T.touchTarget || t.h < T.touchTarget))
      .map((t) => ({ sel: t.sel, label: t.label, w: Math.round(t.w), h: Math.round(t.h), y: Math.round(t.y) }));
    const smallT = tg.filter((t) => t.w < T.touchTarget || t.h < T.touchTarget);
    for (let i = 0; i < smallT.length; i++)
      for (let j = i + 1; j < smallT.length; j++) {
        const a = smallT[i],
          b = smallT[j];
        const contains = (p, q) => p.x <= q.x && p.y <= q.y && p.x + p.w >= q.x + q.w && p.y + p.h >= q.y + q.h;
        if (contains(a, b) || contains(b, a)) continue;
        const gx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
        const gy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
        const gap = Math.hypot(gx, gy);
        if (gap < T.touchGap)
          touchPairs.push({ a: a.label || a.sel, b: b.label || b.sel, gap: Math.round(gap * 10) / 10, y: Math.round(Math.min(a.y, b.y)) });
      }
  }
  const targets = {
    total: tg.length,
    under24: small24.filter((t) => !t.spacingExempt),
    under24SpacingExempt: small24.filter((t) => t.spacingExempt),
    touch44,
    touchPairs,
  };

  // measure
  const measureRows = d.measure
    .map((m) => {
      const lines = L.countLines(m.tops, m.tol);
      return { sel: m.sel, text: m.text, lines, cpl: lines ? Math.round((m.len / lines) * 10) / 10 : 0, y: m.y };
    })
    .filter((m) => m.lines >= T.measureMinLines);
  const cpls = measureRows.map((m) => m.cpl);
  const measure = {
    paragraphs: measureRows.length,
    p10: cpls.length ? L.quantile(cpls, 0.1) : null,
    median: cpls.length ? L.quantile(cpls, 0.5) : null,
    p90: cpls.length ? L.quantile(cpls, 0.9) : null,
    tooLong: measureRows.filter((m) => m.cpl > T.measureMax),
    tooShort: d.vw >= T.measureMinWidth ? measureRows.filter((m) => m.cpl < T.measureMin) : [],
  };

  // motion
  // Every infinite loop runs past loopSeconds, so each needs a pause control (WCAG 2.2.2) unless it is not motion.
  const motion = { ...d.motion, runningAfterLoad: x.runningAfterLoad };

  // images
  const imgs = d.images;
  const images = {
    total: imgs.length,
    missingAlt: imgs.filter((i) => !i.hasAlt),
    oversized: imgs.filter((i) => i.visible && i.natural > T.imageOversizeMinNatural && i.shown > 0 && i.shown < i.natural / T.imageOversize),
    noDims: imgs.filter((i) => !i.dims && (!i.aspect || i.aspect === "auto")),
  };

  // focus
  const focusRows = x.focus;
  const focus = {
    tabbed: focusRows.length,
    // No indicator: neither the pixels in the padded box nor the compared styles changed between focused and blurred.
    noIndicator: focusRows.filter((f) => f.inView && f.pixelShare !== null && f.pixelShare < T.focusPixelShare && f.styleChanged !== true),
    styleOnly: focusRows.filter((f) => f.inView && f.pixelShare !== null && f.pixelShare < T.focusPixelShare && f.styleChanged === true),
    outOfView: focusRows.filter((f) => !f.inView),
    covered: focusRows.filter((f) => f.covered),
    rows: focusRows,
  };

  // headings
  const hs = d.headings;
  const skipped = [];
  let prev = 0;
  for (const h of hs) {
    if (prev && h.level > prev + 1) skipped.push({ from: prev, to: h.level, text: h.text });
    prev = h.level;
  }
  const headings = {
    outline: hs,
    h1: hs.filter((h) => h.level === 1).length,
    skipped,
    empty: hs.filter((h) => h.empty),
    duplicateIds: d.duplicateIds,
  };

  const overflow = { ...d.overflow, pageOverflow: d.overflow.scrollWidth > d.overflow.innerWidth + T.overflowTolerance };

  const counts = {
    contrastFail: x.contrast.rows.filter((r) => r.kind === "fail").reduce((a, r) => a + r.count, 0),
    contrastBusy: x.contrast.rows.filter((r) => r.kind === "busy").reduce((a, r) => a + r.count, 0),
    reading7: x.contrast.rows.filter((r) => r.kind === "reading<7").reduce((a, r) => a + r.count, 0),
    smallText: type.small.length,
    tracked: type.tracked.length,
    sizes: type.distinctSizes,
    pairs: type.sizeWeightPairs,
    targets24: targets.under24.length,
    touch44: targets.touch44.length,
    touchPairs: targets.touchPairs.length,
    overflow: overflow.pageOverflow ? overflow.offenderCount : 0,
    ownScroll: overflow.ownScroll.length,
    measureLong: measure.tooLong.length,
    measureShort: measure.tooShort.length,
    transitionAll: motion.transitionAllTotal,
    loops: motion.loops.reduce((a, l) => a + l.count, 0),
    running3s: x.runningAfterLoad.running,
    accentMax: x.accent.max,
    imgNoAlt: images.missingAlt.length,
    imgOversized: images.oversized.length,
    imgNoDims: images.noDims.length,
    focusNone: focus.noIndicator.length,
    focusHidden: focus.outOfView.length + focus.covered.length,
    h1: headings.h1,
    headingSkips: headings.skipped.length,
    dupIds: headings.duplicateIds.length,
  };

  return {
    state: { route: o.route, url: x.url, w: d.vw, h: d.vh, mode: o.mode || null, look: o.look || null, touch: Boolean(o.touch) },
    observed: { themeMode: d.themeMode, artStyle: d.artStyle, modeOk: !o.mode || d.themeMode === o.mode, lookOk: !o.look || d.artStyle === o.look },
    page: { docW: d.docW, docH: d.docH, layoutDrift: x.layoutDrift, restyledAtTile: x.restyledCount, ms: x.ms, errors: x.errors.slice(0, 20) },
    thresholds: T,
    counts,
    type,
    contrast: x.contrast,
    targets,
    overflow,
    measure,
    motion,
    accent: x.accent,
    images,
    focus,
    headings,
  };
}

function summaryLines(r) {
  const c = r.counts;
  const s = r.state;
  return [
    `state      ${s.route || "(home)"} ${s.w}x${s.h} mode=${r.observed.themeMode}${r.observed.modeOk ? "" : " (WANTED " + s.mode + ")"} look=${r.observed.artStyle}${
      r.observed.lookOk ? "" : " (WANTED " + s.look + ")"
    }${s.touch ? " touch" : ""} page=${r.page.docH}px drift=${r.page.layoutDrift}px restyled=${r.page.restyledAtTile} ${Math.round(r.page.ms / 1000)}s`,
    `type       ${c.sizes} sizes, ${c.pairs} size/weight pairs, ${c.smallText} texts under ${THRESHOLDS.smallTextPx}px, ${c.tracked} tracked capital labels`,
    `contrast   ${c.contrastFail} failing, ${c.contrastBusy} busy-background, ${c.reading7} reading text under 7:1 (measured ${r.contrast.measured}, ${r.contrast.skippedTransparent} unmeasurable fills)`,
    `targets    ${c.targets24} under 24px` + (s.touch ? `, ${c.touch44} under 44px, ${c.touchPairs} close pairs` : ""),
    `overflow   page ${r.overflow.scrollWidth}/${r.overflow.innerWidth}, ${c.overflow} offenders, ${c.ownScroll} own horizontal scrollers`,
    `measure    ${r.measure.paragraphs} paragraphs, median ${r.measure.median ?? "-"} cpl, ${c.measureLong} over ${THRESHOLDS.measureMax}, ${c.measureShort} under ${THRESHOLDS.measureMin}`,
    `motion     ${c.transitionAll} transition:all, ${c.loops} infinite loops, ${r.motion.willChange} will-change, ${c.running3s} running at 3s`,
    `accent     max orange share ${(c.accentMax * 100).toFixed(2)}% at y=${r.accent.maxY}`,
    `images     ${r.images.total} img, ${c.imgNoAlt} no alt, ${c.imgOversized} oversized, ${c.imgNoDims} no dimensions`,
    `focus      ${r.focus.tabbed} tabbed, ${c.focusNone} no visible change, ${r.focus.outOfView.length} out of view, ${r.focus.covered.length} covered`,
    `headings   ${c.h1} h1, ${c.headingSkips} skipped levels, ${r.headings.empty.length} empty, ${c.dupIds} duplicate ids`,
  ];
}

function mdTable(rows, cols) {
  if (!rows.length) return "_none_\n";
  const esc = (v) =>
    String(v ?? "")
      .replace(/\|/g, "\\|")
      .replace(/\n/g, " ");
  return (
    [
      "| " + cols.map((c) => c[0]).join(" | ") + " |",
      "|" + cols.map(() => "---").join("|") + "|",
      ...rows.map((r) => "| " + cols.map((c) => esc(c[1](r))).join(" | ") + " |"),
    ].join("\n") + "\n"
  );
}

function digest(r) {
  const T = THRESHOLDS;
  const out = [];
  const s = r.state;
  out.push(`# Audit ${s.route || "(home)"} ${s.w}x${s.h} ${r.observed.themeMode} ${r.observed.artStyle}${s.touch ? " touch" : ""}`);
  out.push("");
  out.push("Numbers are prompts to look, not a pass mark. " + r.state.url);
  out.push("");
  out.push("```");
  out.push(...summaryLines(r));
  out.push("```");
  if (r.page.errors.length) out.push("", "Page errors: " + r.page.errors.slice(0, 5).join(" / "));
  out.push("", `## Contrast (failures first; ratio over median background, worst decile beside it)`, "");
  out.push(
    mdTable(r.contrast.rows.slice(0, 60), [
      ["kind", (x) => x.kind],
      ["ratio", (x) => x.ratio],
      ["worst decile", (x) => x.worstDecile],
      ["need", (x) => x.need],
      ["fg", (x) => x.fg + (x.alpha < 1 ? "@" + x.alpha : "")],
      ["bg", (x) => x.bg],
      ["px", (x) => x.size + "/" + x.weight],
      ["text", (x) => x.text],
      ["selector", (x) => x.sel],
      ["y", (x) => x.y],
      ["n", (x) => x.count],
      ["notes", (x) => [x.shadow && "text-shadow", x.blend && "blend", x.busy && "busy", x.dimmed && "opacity<1"].filter(Boolean).join(" ")],
    ])
  );
  out.push(`## Text under ${T.smallTextPx}px`, "");
  out.push(
    mdTable(r.type.small.slice(0, 40), [
      ["px", (x) => x.size],
      ["text", (x) => x.text],
      ["selector", (x) => x.sel],
      ["y", (x) => x.y],
    ])
  );
  out.push(`## Tracked capital labels (letter-spacing over ${T.trackedCapsEm}em)`, "");
  out.push(
    mdTable(r.type.tracked.slice(0, 40), [
      ["px", (x) => x.size],
      ["em", (x) => x.ls],
      ["text", (x) => x.text],
      ["selector", (x) => x.sel],
    ])
  );
  out.push(`## Type sizes (${r.type.distinctSizes} sizes, ${r.type.sizeWeightPairs} size/weight pairs; families ${r.type.families.join(", ")})`, "");
  out.push(
    mdTable(r.type.sizes, [
      ["px", (x) => x.size],
      ["chars", (x) => x.chars],
      ["nodes", (x) => x.nodes],
      ["sample", (x) => x.sample],
      ["selector", (x) => x.sel],
    ])
  );
  out.push(`## Targets under ${T.targetMin}px (not inline, not spacing-exempt)`, "");
  out.push(
    mdTable(r.targets.under24, [
      ["w x h", (x) => x.w + "x" + x.h],
      ["label", (x) => x.label],
      ["selector", (x) => x.sel],
      ["y", (x) => x.y],
    ])
  );
  if (r.targets.under24SpacingExempt.length) out.push(`${r.targets.under24SpacingExempt.length} more under ${T.targetMin}px are spacing-exempt.`, "");
  if (s.touch) {
    out.push(`## Touch: under ${T.touchTarget}px (advisory)`, "");
    out.push(
      mdTable(r.targets.touch44.slice(0, 40), [
        ["w x h", (x) => x.w + "x" + x.h],
        ["label", (x) => x.label],
        ["selector", (x) => x.sel],
        ["y", (x) => x.y],
      ])
    );
    out.push(`## Touch: small targets closer than ${T.touchGap}px`, "");
    out.push(
      mdTable(r.targets.touchPairs.slice(0, 30), [
        ["gap", (x) => x.gap],
        ["a", (x) => x.a],
        ["b", (x) => x.b],
        ["y", (x) => x.y],
      ])
    );
  }
  out.push(`## Overflow (scrollWidth ${r.overflow.scrollWidth} vs ${r.overflow.innerWidth})`, "");
  out.push(
    mdTable(r.overflow.offenders, [
      ["selector", (x) => x.sel],
      ["right", (x) => x.right],
      ["width", (x) => x.width],
      ["y", (x) => x.y],
    ])
  );
  if (r.overflow.ownScroll.length)
    out.push(
      "Own horizontal scrollers:",
      "",
      mdTable(r.overflow.ownScroll, [
        ["selector", (x) => x.sel],
        ["scroll/client", (x) => x.scrollWidth + "/" + x.clientWidth],
        ["y", (x) => x.y],
      ])
    );
  out.push(
    `## Measure (${r.measure.paragraphs} paragraphs; p10 ${r.measure.p10}, median ${r.measure.median}, p90 ${r.measure.p90} characters per line)`,
    ""
  );
  out.push(
    mdTable(
      [...r.measure.tooLong, ...r.measure.tooShort],
      [
        ["cpl", (x) => x.cpl],
        ["lines", (x) => x.lines],
        ["text", (x) => x.text],
        ["selector", (x) => x.sel],
      ]
    )
  );
  out.push(
    `## Motion (${r.motion.runningAfterLoad.running} running 3 s after load: ${JSON.stringify(r.motion.runningAfterLoad.by)}; will-change ${r.motion.willChange})`,
    ""
  );
  out.push("Infinite loops:", "");
  out.push(
    mdTable(r.motion.loops, [
      ["name", (x) => x.name],
      ["ms", (x) => Math.round(x.durationMs)],
      ["count", (x) => x.count],
      ["states", (x) => JSON.stringify(x.states)],
      ["sample", (x) => x.sample],
    ])
  );
  out.push("transition: all:", "");
  out.push(
    mdTable(r.motion.transitionAll.slice(0, 25), [
      ["selector", (x) => x.sel],
      ["count", (x) => x.count],
    ])
  );
  out.push(
    `## Accent: max brand-orange share ${(r.accent.max * 100).toFixed(2)}% at y=${r.accent.maxY} (rule of thumb under ${T.accentMaxShare * 100}%)`,
    ""
  );
  out.push(`## Images (${r.images.total})`, "");
  const imgCols = [
    ["src", (x) => x.src],
    ["natural/shown", (x) => x.natural + "/" + x.shown],
    ["alt", (x) => (x.hasAlt ? JSON.stringify(x.alt) : "MISSING")],
    ["y", (x) => x.y],
  ];
  out.push("Missing alt:", "", mdTable(r.images.missingAlt, imgCols));
  out.push("Oversized download:", "", mdTable(r.images.oversized, imgCols));
  out.push("No width/height or aspect-ratio:", "", mdTable(r.images.noDims.slice(0, 30), imgCols));
  out.push(`## Focus (${r.focus.tabbed} Tab stops)`, "");
  out.push(
    mdTable(
      [...r.focus.noIndicator, ...r.focus.outOfView, ...r.focus.covered.filter((f) => f.inView)],
      [
        ["selector", (x) => x.sel],
        ["label", (x) => x.label],
        ["changed px", (x) => x.pixelShare],
        ["style changed", (x) => x.styleChanged],
        ["in view", (x) => x.inView],
        ["covered by", (x) => x.covered || ""],
      ]
    )
  );
  out.push(`## Headings (${r.headings.h1} h1; ${r.headings.skipped.length} skips; ${r.headings.duplicateIds.length} duplicate ids)`, "");
  out.push(
    "```",
    ...r.headings.outline.map((h) => "  ".repeat(h.level - 1) + "h" + h.level + " " + (h.text || "(empty)") + (h.visible ? "" : " [hidden]")),
    "```"
  );
  if (r.headings.duplicateIds.length) out.push("Duplicate ids: " + r.headings.duplicateIds.map((d) => d.id + " x" + d.count).join(", "));
  return out.join("\n") + "\n";
}

function resolveRoute(r) {
  return Object.prototype.hasOwnProperty.call(ROUTES, r) ? ROUTES[r] : r.replace(/^\//, "");
}

module.exports = { THRESHOLDS, ROUTES, resolveRoute, launch, makeContext, auditPage, summaryLines, digest, mdTable };

if (require.main === module) {
  (async () => {
    const { pos, opt } = parseArgs(process.argv.slice(2));
    const outPrefix = pos[0];
    if (!outPrefix || opt.route === undefined) {
      console.error(
        "usage: node bin/lab_audit.cjs <outPrefix> --route=<path> [--w=1440] [--h=1000] [--mode=noon] [--look=realistic] [--touch] [--shots]"
      );
      process.exit(2);
    }
    fs.mkdirSync(path.dirname(path.resolve(outPrefix)), { recursive: true });
    const o = {
      w: Number(opt.w || 1440),
      h: Number(opt.h || 1000),
      mode: opt.mode || null,
      look: opt.look || null,
      touch: Boolean(opt.touch),
      css: opt.css,
      live: Boolean(opt.live),
      robot: Boolean(opt.robot),
      base: opt.base || "http://127.0.0.1:4101/al-folio/",
      route: resolveRoute(opt.route === true ? "" : opt.route),
      shots: Boolean(opt.shots),
      outPrefix,
    };
    const browser = await launch();
    try {
      const ctx = await makeContext(browser, o);
      const r = await auditPage(ctx, o);
      console.log(summaryLines(r).join("\n"));
      console.log("wrote", outPrefix + ".json", outPrefix + ".md");
    } finally {
      await browser.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
