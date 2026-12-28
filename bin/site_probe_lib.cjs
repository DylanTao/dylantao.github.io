// Shared pieces of the page-speed probes (bin/measure_first_seconds.cjs, bin/measure_css_coverage.cjs):
// the pages they visit, how they start Chromium on each system, the hosts they never call, and the
// small pure functions that turn screencast frames and CSS coverage into numbers.
// The pure functions are tested in test/site-probe-lib.test.mjs.

// One page of each kind a visitor reads. The paths are the public ones in test/visual/public-routes.js.
const ROUTES = {
  home: { path: "/", label: "Home" },
  post: { path: "/blog/2026/specialists-generalists-ai-distributed-cognition/", label: "Blog post" },
  blog: { path: "/blog/", label: "Blog index" },
  publications: { path: "/publications/", label: "Publications" },
  cv: { path: "/cv/", label: "CV" },
  project: { path: "/projects/designweaver/", label: "Project (DesignWeaver)" },
};

// A measuring visit must not reach Analytics. Blocked inside the browser, so no request leaves it.
const BLOCKED_URLS = ["*google-analytics.com*", "*analytics.google.com*", "*googletagmanager.com*", "*doubleclick.net*", "*plausible.io*"];

/**
 * Chromium arguments for how a page is drawn. Headless Chromium has no WebGL on macOS without a flag
 * (measured December 10, 2026 on an Apple M6 with Chrome for Testing 145).
 * gpu: "hardware"  the machine's GPU.
 *      "software"  SwiftShader for every drawing call, a page's own compositing included. The 3D home runs,
 *                  slowly; an ordinary page also pays, about 2 to 3 s before its first paint on that machine.
 *      "none"      no flag: headless Chromium composites pages on the processor and has no WebGL. This is how
 *                  a reading page behaves on a machine whose GPU the browser will not use.
 */
function launchArgs(gpu = "hardware", platform = process.platform) {
  if (gpu === "software") return ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
  if (gpu === "none") return [];
  if (platform === "win32") return ["--use-angle=d3d11", "--ignore-gpu-blocklist"];
  if (platform === "darwin") return ["--use-angle=metal"];
  return [];
}

/** --name=value and --flag arguments as an object. */
function parseArgs(argv) {
  return Object.fromEntries(
    argv.map((a) => {
      const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
      return m ? [m[1], m[2] ?? true] : [a, true];
    })
  );
}

function median(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
}

/**
 * Picks, for every tick, the newest frame shown at that moment.
 * frames: [{ t }] in page milliseconds, any order. ticks: [ms]. Returns an index into frames per tick, or -1
 * when no frame had been shown yet. A screencast sends a frame only when the picture changes, so the newest
 * earlier frame is what the screen showed.
 */
function framesAtTicks(frames, ticks) {
  const order = frames.map((f, i) => [f.t, i]).sort((a, b) => a[0] - b[0]);
  return ticks.map((tick) => {
    let chosen = -1;
    for (const [t, i] of order) {
      if (t > tick) break;
      chosen = i;
    }
    return chosen;
  });
}

// A tick before the first screenshot tells us nothing about the pixels
// on screen. Preserve that interval alongside the observed blank samples.
function openingSamples(cells, limit) {
  const ticks = cells.filter((c) => c.tick <= limit);
  const seen = ticks.filter((c) => c.frame >= 0);
  return {
    firstPicture: cells.find((c) => c.frame >= 0 && c.blank === false)?.tick ?? null,
    unobserved: ticks.length - seen.length,
    blankFrames: seen.length ? seen.filter((c) => c.blank).length : null,
  };
}

/**
 * Share of sampled pixels that sit within `tolerance` of the picture's commonest colour.
 * A frame is called blank when this is at least 0.995. data is RGBA.
 */
function flatShare({ data, width, height }, { step = 2, tolerance = 6 } = {}) {
  const counts = new Map();
  const samples = [];
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
      counts.set(key, (counts.get(key) || 0) + 1);
      samples.push(i);
    }
  let top = 0;
  let topKey = 0;
  for (const [key, n] of counts)
    if (n > top) {
      top = n;
      topKey = key;
    }
  const r = ((topKey >> 10) & 31) * 8 + 4;
  const g = ((topKey >> 5) & 31) * 8 + 4;
  const b = (topKey & 31) * 8 + 4;
  let near = 0;
  for (const i of samples)
    if (Math.abs(data[i] - r) <= tolerance + 4 && Math.abs(data[i + 1] - g) <= tolerance + 4 && Math.abs(data[i + 2] - b) <= tolerance + 4) near++;
  return samples.length ? near / samples.length : 1;
}

/** Share of sampled pixels where two same-sized pictures differ by more than `threshold` in a channel. */
function changedShare(a, b, { step = 2, threshold = 24 } = {}) {
  if (a.width !== b.width || a.height !== b.height) return 1;
  let changed = 0;
  let total = 0;
  for (let y = 0; y < a.height; y += step)
    for (let x = 0; x < a.width; x += step) {
      const i = (y * a.width + x) * 4;
      total++;
      if (
        Math.abs(a.data[i] - b.data[i]) > threshold ||
        Math.abs(a.data[i + 1] - b.data[i + 1]) > threshold ||
        Math.abs(a.data[i + 2] - b.data[i + 2]) > threshold
      )
        changed++;
    }
  return total ? changed / total : 0;
}

/**
 * First tick from which the picture stays within `limit` of the last picture.
 * shares: changedShare against the last picture, one per tick. Returns the tick's index, or -1.
 */
function settledIndex(shares, limit = 0.1) {
  let index = -1;
  for (let i = shares.length - 1; i >= 0; i--) {
    if (shares[i] > limit) break;
    index = i;
  }
  return index;
}

/** Merges [{ start, end }] ranges that touch or overlap; returns them sorted. */
function unionRanges(ranges) {
  const sorted = ranges.map((r) => ({ start: r.start, end: r.end })).sort((a, b) => a.start - b.start);
  const out = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else out.push(r);
  }
  return out;
}

/** The parts of [0, length) that no range covers. */
function complementRanges(ranges, length) {
  const out = [];
  let at = 0;
  for (const r of unionRanges(ranges)) {
    if (r.start > at) out.push({ start: at, end: r.start });
    at = Math.max(at, r.end);
  }
  if (at < length) out.push({ start: at, end: length });
  return out;
}

/**
 * Names the family a CSS rule belongs to from its selector: the first class name up to its first
 * hyphen or underscore (".home-hero__title" is "home"), a look or theme attribute, or the kind of
 * rule when it has no class. It is a naming convention read back, not a source map.
 */
function ruleFamily(selector) {
  const s = selector.trim();
  if (/^@font-face/i.test(s)) return "(font-face)";
  if (/^(from|to|\d+(\.\d+)?%)(\s*,\s*(from|to|\d+(\.\d+)?%))*$/i.test(s)) return "(keyframes)";
  const cls = s.match(/\.(-?[A-Za-z][A-Za-z0-9]*)/);
  if (cls) return cls[1].toLowerCase();
  const attr = s.match(/\[(data-[a-z0-9-]+)/i);
  if (attr) return `[${attr[1].toLowerCase()}]`;
  if (/^:root|^html|^body/i.test(s)) return "(root, html, body)";
  return "(elements)";
}

/**
 * Splits stylesheet text into innermost blocks and sums their bytes per family, separately for the
 * blocks inside `usedRanges` and outside them. Returns { used: Map, unused: Map, usedBytes, unusedBytes }.
 * What is not inside any innermost block (at-rule wrappers, comments, white space) is counted as "(wrappers)".
 */
function familiesByUse(text, usedRanges) {
  const used = unionRanges(usedRanges);
  const isUsed = (start, end) => {
    // A coverage range is one style rule, so a block is used when a range covers its start.
    let lo = 0;
    let hi = used.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (used[mid].end <= start) lo = mid + 1;
      else if (used[mid].start >= end) hi = mid - 1;
      else return true;
    }
    return false;
  };
  const out = { used: new Map(), unused: new Map(), usedBytes: 0, unusedBytes: 0 };
  const add = (map, family, bytes) => map.set(family, (map.get(family) || 0) + bytes);
  const block = /([^{}]+)\{([^{}]*)\}/g;
  let covered = 0;
  for (let m = block.exec(text); m; m = block.exec(text)) {
    // The match starts after the previous "}" or an at-rule's "{". What precedes the selector inside it can
    // only be a statement that ends in ";" (@import, @charset) or a comment.
    const raw = m[1];
    const comment = raw.lastIndexOf("*/");
    const selector = raw.slice(Math.max(raw.lastIndexOf(";") + 1, comment < 0 ? 0 : comment + 2));
    const start = m.index + (raw.length - selector.length);
    const end = m.index + m[0].length;
    const bytes = Buffer.byteLength(text.slice(start, end));
    covered += bytes;
    const family = ruleFamily(selector);
    if (isUsed(start, end)) {
      add(out.used, family, bytes);
      out.usedBytes += bytes;
    } else {
      add(out.unused, family, bytes);
      out.unusedBytes += bytes;
    }
  }
  const rest = Buffer.byteLength(text) - covered;
  add(out.unused, "(wrappers)", rest);
  out.unusedBytes += rest;
  return out;
}

module.exports = {
  ROUTES,
  BLOCKED_URLS,
  launchArgs,
  parseArgs,
  median,
  framesAtTicks,
  openingSamples,
  flatShare,
  changedShare,
  settledIndex,
  unionRanges,
  complementRanges,
  ruleFamily,
  familiesByUse,
};
