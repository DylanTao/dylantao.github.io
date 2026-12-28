// Words that follow what is behind the glass (Sirui, December 7, 2026: "kind of glassy feeling as the
// background changes ... Like if it's dark, it will be light. If it's light, it will be dark.").
//
// While a glass sheet is open (the time, style and sound panel, [data-theme-menu]), this looks at what
// lies under it: fifteen points across its face, each walked down through the page's stacked
// backgrounds with elementsFromPoint. Paper and cards give their colour. A picture (a photograph, the
// 3D card, a canvas) is read from its own pixels where the browser allows it.
//
// The sheet then carries three attributes for the stylesheet (_sass/_coastal-media.scss):
//   data-glass-ink="light|dark"   the words: light over a dark backdrop, dark over a light one
//   data-glass-over="paper|mixed|picture|veil"   the scrim inside the glass: thin over paper, stronger over
//       a band of dark and light or a picture, strongest (the veil) when a third or more of what is behind cannot be read
//   data-glass-flip   present when the words are the opposite of the page's own (a dark band by day)
// The ink changes only once the backdrop is clearly on the other side (a band of luminance between
// INK_LIGHT_BELOW and INK_DARK_ABOVE keeps the current ink) and has stayed there for HOLD_MS, so
// scrolling past a thin band never makes the words flicker. The change itself is a 240 ms fade in CSS,
// none with reduced motion or Pause motion.
//
// Cost: one pass is 15 elementsFromPoint calls and their computed backgrounds, well under a
// millisecond. Reading a WebGL canvas costs a few milliseconds (the GPU hands the frame back), so a
// picture is read at most every 700 ms, at 6 x 6 pixels. Passes run only while a sheet is open: on
// scroll (at most one every 90 ms, in an animation frame), on resize, when the hour or the look
// changes, and every 1.2 s for a 3D scene that moves under a still page.

// Relative luminance (WCAG) of the backdrop. Black and white words tie at about 0.18.
export const INK_LIGHT_BELOW = 0.14;
export const INK_DARK_ABOVE = 0.26;
export const HOLD_MS = 140;

const PICTURE_TAGS = new Set(["CANVAS", "VIDEO", "IMG", "IFRAME", "OBJECT", "EMBED"]);

export function channel(v) {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
export function luminance([r, g, b]) {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

// The ink for a backdrop of luminance `l`, given the ink shown now. Unknown backdrops keep it.
export function inkFor(l, current) {
  if (typeof l !== "number" || Number.isNaN(l)) return current;
  if (l < INK_LIGHT_BELOW) return "light";
  if (l > INK_DARK_ABOVE) return "dark";
  return current;
}

// Lay colours over one another, top first, over an opaque base: [r, g, b, a] in 0..255 and 0..1.
export function composite(layers, base) {
  let out = base.slice(0, 3);
  for (let i = layers.length - 1; i >= 0; i--) {
    const [r, g, b, a] = layers[i];
    out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)];
  }
  return out;
}

// What one pass found: the mean luminance of the points that could be read, and whether a picture
// lies under any part of the sheet. When a third or more of the sheet lies over something that cannot
// be read, the few points that can be read do not speak for it: the words keep their ink and the sheet
// takes its veil.
export function summarise(points) {
  const known = points.filter((p) => typeof p.l === "number");
  const picture = points.some((p) => p.picture);
  const enough = known.length > 0 && known.length >= (points.length * 2) / 3;
  const mean = enough ? known.reduce((s, p) => s + p.l, 0) / known.length : null;
  // A band across the sheet (dark under one part, light under another): one ink is over the wrong
  // side somewhere, so the scrim must be as strong as over a picture.
  const mixed = known.some((p) => p.l < INK_LIGHT_BELOW) && known.some((p) => p.l > INK_DARK_ABOVE);
  return { mean, picture, mixed, veil: points.length > 0 && !enough, known: known.length, total: points.length };
}

// The scrim for what a pass found.
export function overFor(found) {
  return found.veil ? "veil" : found.picture ? "picture" : found.mixed ? "mixed" : "paper";
}

// One step of the hold: returns the state to show and the pending change.
export function settle(shown, wanted, pending, now) {
  if (wanted === shown) return { shown, pending: null };
  if (!pending || pending.value !== wanted) return { shown, pending: { value: wanted, since: now } };
  if (now - pending.since >= HOLD_MS) return { shown: wanted, pending: null };
  return { shown, pending };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  const sheets = new Map();
  let probe;
  const colourCache = new Map();
  function parse(str) {
    if (!str || str === "transparent" || str === "rgba(0, 0, 0, 0)") return null;
    let hit = colourCache.get(str);
    if (hit !== undefined) return hit;
    let m = str.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/);
    if (m) hit = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    else if ((m = str.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/)))
      hit = [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]];
    else {
      // Any other colour space: let a 1 px canvas convert it.
      probe ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = "#000";
      probe.fillStyle = str;
      probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      hit = [d[0], d[1], d[2], d[3] / 255];
    }
    if (hit[3] === 0) hit = null;
    if (colourCache.size > 400) colourCache.clear();
    colourCache.set(str, hit);
    return hit;
  }

  // A picture's mean colour where it lies under the sheet, or null when the browser will not say.
  // A WebGL canvas can be read only in the frame it was drawn (the 3D home keeps no drawing buffer),
  // so passes run in an animation frame, and a good reading is kept for four seconds rather than
  // overwritten by an empty one: the words never turn because one reading failed. A picture is read
  // at most every 700 ms; just after opening (`eager`) it is tried every frame until a reading succeeds.
  const pictureCache = new WeakMap();
  let reader;
  function readPicture(el, area, eager = false) {
    const now = performance.now();
    const cached = pictureCache.get(el);
    const kept = (entry) => (entry && now - entry.goodAt < 4000 ? entry.good : null);
    if (cached && (now - cached.goodAt < 700 || (!eager && now - cached.at < 700))) return cached.rgb ?? kept(cached);
    let rgb = null;
    try {
      const box = el.getBoundingClientRect();
      const nw = el.naturalWidth || el.videoWidth || el.width,
        nh = el.naturalHeight || el.videoHeight || el.height;
      const x0 = Math.max(area.left, box.left),
        y0 = Math.max(area.top, box.top),
        x1 = Math.min(area.right, box.right),
        y1 = Math.min(area.bottom, box.bottom);
      if (nw && nh && x1 > x0 && y1 > y0 && (el.tagName !== "IMG" || el.complete)) {
        const sx = ((x0 - box.left) / box.width) * nw,
          sy = ((y0 - box.top) / box.height) * nh,
          sw = ((x1 - x0) / box.width) * nw,
          sh = ((y1 - y0) / box.height) * nh;
        reader ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        reader.canvas.width = reader.canvas.height = 6;
        reader.clearRect(0, 0, 6, 6);
        reader.drawImage(el, sx, sy, sw, sh, 0, 0, 6, 6);
        const d = reader.getImageData(0, 0, 6, 6).data;
        let r = 0,
          g = 0,
          b = 0,
          a = 0;
        for (let i = 0; i < d.length; i += 4) {
          const w = d[i + 3] / 255;
          r += d[i] * w;
          g += d[i + 1] * w;
          b += d[i + 2] * w;
          a += w;
        }
        // A WebGL canvas that keeps no drawing buffer reads as empty: say nothing rather than "black".
        if (a > 4) rgb = [r / a, g / a, b / a];
      }
    } catch {
      rgb = null; // A picture from another origin.
    }
    const entry = { at: now, rgb, good: rgb ?? cached?.good ?? null, goodAt: rgb ? now : (cached?.goodAt ?? -Infinity) };
    pictureCache.set(el, entry);
    return rgb ?? kept(entry);
  }

  function pageBase() {
    return (
      parse(getComputedStyle(document.body).backgroundColor) ||
      parse(getComputedStyle(document.documentElement).backgroundColor) || [255, 255, 255, 1]
    );
  }

  function samplePoint(x, y, sheet, area, base, eager = false) {
    const layers = [];
    for (const el of document.elementsFromPoint(x, y)) {
      if (sheet.contains(el)) continue;
      // The record button and coast handle input for their pictures. The
      // image and canvas ignore pointer events, so they never enter this
      // stack. Count the covered area without reading a live WebGL canvas.
      if (el.id === "home-profile-image-container" || el.classList.contains("footer-coast__scene")) {
        return { picture: true, l: null };
      }
      if (PICTURE_TAGS.has(el.tagName)) {
        const rgb = readPicture(el, area, eager);
        if (!rgb) return { picture: true, l: null };
        return { picture: true, l: luminance(composite(layers, rgb)) };
      }
      const c = parse(getComputedStyle(el).backgroundColor);
      if (!c) continue;
      layers.push(c);
      if (c[3] >= 0.98) break;
    }
    return { picture: false, l: luminance(composite(layers, base)) };
  }

  function pass(sheet, eager = false) {
    const r = sheet.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return null;
    const base = pageBase();
    const points = [];
    const cols = 3,
      rows = 5;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const x = r.left + ((i + 0.5) / cols) * r.width,
          y = r.top + ((j + 0.5) / rows) * r.height;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        points.push(samplePoint(x, y, sheet, r, base, eager));
      }
    return { ...summarise(points), page: luminance(base) > 0.18 ? "light" : "dark" };
  }

  // mode: "open" decides at once from the page's own ink; "settle" (the first 400 ms after opening)
  // takes what it finds without the hold, while the sheet is still fading in; otherwise the hold applies.
  function apply(sheet, state, mode = "", eager = false) {
    const found = pass(sheet, eager);
    if (!found) return;
    const now = performance.now();
    if (mode === "open" || !state.ink) {
      state.ink = inkFor(found.mean, found.page === "light" ? "dark" : "light");
      state.over = overFor(found);
      state.pendingInk = state.pendingOver = null;
    } else if (mode === "settle" || now - state.openedAt < 400) {
      state.ink = inkFor(found.mean, state.ink);
      state.over = overFor(found);
      state.pendingInk = state.pendingOver = null;
    } else {
      const ink = settle(state.ink, inkFor(found.mean, state.ink), state.pendingInk, now);
      const over = settle(state.over, overFor(found), state.pendingOver, now);
      state.ink = ink.shown;
      state.pendingInk = ink.pending;
      state.over = over.shown;
      state.pendingOver = over.pending;
    }
    sheet.dataset.glassInk = state.ink;
    sheet.dataset.glassOver = state.over;
    sheet.toggleAttribute("data-glass-flip", (state.ink === "dark") !== (found.page === "light"));
    // A change still being held needs one more look once the hold has passed.
    if (state.pendingInk || state.pendingOver) {
      clearTimeout(state.again);
      state.again = setTimeout(() => requestAnimationFrame(() => apply(sheet, state)), HOLD_MS + 20);
    }
  }

  // Decide at once, then read for up to eight frames what could not be read at once.
  function decide(sheet, state) {
    apply(sheet, state, "open");
    state.openedAt = performance.now();
    let tries = 0;
    const again = () => {
      if (sheet.hidden) return;
      apply(sheet, state, "settle", true);
      if (state.over === "veil" && ++tries < 8) requestAnimationFrame(again);
    };
    requestAnimationFrame(again);
  }

  let frame = 0,
    last = 0,
    trailing = 0;
  const openSheets = () => [...sheets.entries()].filter(([sheet]) => !sheet.hidden && sheet.isConnected);
  function run() {
    frame = 0;
    last = performance.now();
    for (const [sheet, state] of openSheets()) apply(sheet, state);
  }
  function schedule() {
    if (frame || !openSheets().length) return;
    const wait = 90 - (performance.now() - last);
    if (wait > 0) {
      clearTimeout(trailing);
      trailing = setTimeout(schedule, wait);
      return;
    }
    frame = requestAnimationFrame(run);
  }
  let tick = 0;
  function watch() {
    clearInterval(tick);
    tick = 0;
    if (!openSheets().length) return;
    tick = setInterval(() => {
      if (document.visibilityState === "visible") schedule();
    }, 1200);
  }

  function adopt(sheet) {
    if (sheets.has(sheet)) return;
    const state = { ink: null, over: null, pendingInk: null, pendingOver: null, again: 0, openedAt: -Infinity };
    sheets.set(sheet, state);
    // Opening: decide before the first frame is painted, so the sheet never opens in the wrong ink.
    new MutationObserver(() => {
      if (!sheet.hidden) decide(sheet, state);
      watch();
    }).observe(sheet, { attributes: true, attributeFilter: ["hidden"] });
    if (!sheet.hidden) decide(sheet, state);
  }

  function start() {
    document.querySelectorAll("[data-theme-menu]").forEach(adopt);
    addEventListener("scroll", schedule, { passive: true, capture: true });
    addEventListener("resize", schedule, { passive: true });
    // The hour and the look change the page under an open sheet: decide again at once.
    new MutationObserver(() => {
      for (const [sheet, state] of openSheets()) requestAnimationFrame(() => decide(sheet, state));
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-theme-mode", "data-art-style"] });
    watch();
  }
  // For tests and the lab: what one pass sees under a sheet now, point by point.
  window.siteGlass = { pass, samplePoint, readPicture };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
