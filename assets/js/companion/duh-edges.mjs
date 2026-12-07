import { DUH_LIMB } from "./duh-limbs.mjs";

// Edges Duh can hang from or sit on, found by measurement rather than by class names: an element
// at least 120 by 60 px that shows a border, a background, a shadow or an image, plus the top bar.
// Geometry is pure and testable; collectDuhBoxes() is the one place that reads the DOM, and the
// page calls it only when the page settles, on resize and when a scroll ends.
export const DUH_HOLD = Object.freeze({ minWidth: 120, minHeight: 60, inset: 20, sample: 12, reach: 58, sitReach: 46 });

// The space Duh's body and legs need when it hangs below an edge, or sits on one.
export function hangZone(x, y) {
  return { left: x - 31, right: x + 31, top: y + 9, bottom: y + DUH_LIMB.hang + 30 + 16 };
}
export function sitZone(x, y) {
  return { left: x - 31, right: x + 31, top: y - 62, bottom: y - 1 };
}
// The dangling legs reach a little way down the front of the box.
export function sitLegsZone(x, y) {
  return { left: x - 15, right: x + 15, top: y, bottom: y + 17 };
}
const hits = (a, r, pad) => a.right > r.left - pad && a.left < r.right + pad && a.bottom > r.top - pad && a.top < r.bottom + pad;
export function zoneClear(zone, obstacles, pad = 3) {
  return !obstacles.some((r) => hits(zone, r, pad));
}

// boxes: [{ rect, fixed, bar, picture, id }]; obstacles: text lines, controls and pictures.
// Returns edges as runs of clear positions: { kind: "hang" | "sit", y, x1, x2, fixed, id, bar }.
export function findDuhEdges(boxes, obstacles, view) {
  const edges = [];
  const minX = view.left + 34,
    maxX = view.left + view.width - 34;
  for (const box of boxes) {
    const r = box.rect;
    const kinds = box.bar ? ["hang"] : ["hang", "sit"];
    for (const kind of kinds) {
      const y = kind === "hang" ? r.bottom : r.top;
      const inset = box.bar ? 60 : DUH_HOLD.inset;
      const left = Math.max(minX, r.left + inset),
        right = Math.min(maxX, r.right - inset);
      if (right < left) continue;
      // Hanging off the bottom of the screen or sitting above its top is not somewhere to be put.
      if (kind === "hang" && y + DUH_LIMB.hang + 46 > view.top + view.height) continue;
      if (kind === "sit" && y - 62 < view.top + (view.barBottom || 0)) continue;
      // Another box under the body blocks it, unless it is a panel the whole body sits inside.
      const inside = (r, z) => r.left <= z.left && r.right >= z.right && r.top <= z.top && r.bottom >= z.bottom;
      // What is inside the edge's own box is below a sitter and above a hanger, never under the body.
      const outside = obstacles.filter((o) => !inside(r, o));
      const free = (zone) => zoneClear(zone, outside) && !boxes.some((b) => b !== box && !b.bar && hits(zone, b.rect, 0) && !inside(b.rect, zone));
      // Dangling feet may cross a picture that fills the box, never its text or controls.
      const area = (q) => Math.max(0, q.right - q.left) * Math.max(0, q.bottom - q.top);
      const legBlockers = obstacles.filter((o) => !(inside(r, o) && area(o) > 0.3 * area(r)));
      let run = null;
      const n = Math.max(1, Math.floor((right - left) / DUH_HOLD.sample));
      for (let i = 0; i <= n; i++) {
        const x = left + ((right - left) * i) / n;
        const clear = kind === "hang" ? free(hangZone(x, y)) : free(sitZone(x, y)) && (box.picture || zoneClear(sitLegsZone(x, y), legBlockers));
        if (clear) {
          if (!run) run = { kind, y, x1: x, x2: x, fixed: Boolean(box.fixed), id: box.id, bar: Boolean(box.bar) };
          run.x2 = x;
        } else if (run) {
          edges.push(run);
          run = null;
        }
      }
      if (run) edges.push(run);
    }
  }
  return edges;
}

// Where Duh would hold on if let go at (x, y): the nearest edge within reach, and the pose there.
export function nearestHold(edges, x, y, { offsetY = 0 } = {}) {
  let best = null;
  for (const edge of edges) {
    const ey = edge.y - (edge.fixed ? 0 : offsetY);
    const hx = Math.min(edge.x2, Math.max(edge.x1, x));
    const ideal = edge.kind === "hang" ? { x: hx, y: ey + DUH_LIMB.hang } : { x: hx, y: ey - 21 };
    const dx = Math.abs(x - hx),
      dy = y - ideal.y;
    const reach = edge.kind === "hang" ? DUH_HOLD.reach : DUH_HOLD.sitReach;
    // Hands can reach up; a sitter can drop onto the edge from above more easily than climb onto it.
    if (dx > 34) continue;
    if (edge.kind === "hang" && (dy < -reach || dy > reach * 0.6)) continue;
    if (edge.kind === "sit" && (dy < -reach || dy > 22)) continue;
    const d = Math.hypot(dx, dy * 0.8);
    if (!best || d < best.d) best = { edge, kind: edge.kind, x: hx, y: ey, ideal, d };
  }
  return best;
}

// Colour alpha from a computed CSS colour (rgb(), rgba() or color(srgb ... / a)).
export function cssAlpha(value = "") {
  if (!value || value === "transparent") return 0;
  const slash = value.match(/\/\s*([\d.]+%?)\s*\)/);
  if (slash) return slash[1].endsWith("%") ? parseFloat(slash[1]) / 100 : parseFloat(slash[1]);
  const rgba = value.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)/);
  return rgba ? parseFloat(rgba[1]) : 1;
}

export function looksBoxy(style, tag) {
  if (/^(img|canvas|video|picture)$/i.test(tag)) return true;
  if (style.visibility === "hidden" || parseFloat(style.opacity) < 0.2) return false;
  if (
    style.backgroundImage &&
    style.backgroundImage !== "none" &&
    !/^linear-gradient\(\s*(rgba?\([^)]*,\s*0\)|transparent)/.test(style.backgroundImage)
  )
    return true;
  if (cssAlpha(style.backgroundColor) > 0.04) return true;
  if (style.boxShadow && style.boxShadow !== "none") return true;
  const border = ["Top", "Right", "Bottom", "Left"].filter(
    (s) => parseFloat(style[`border${s}Width`]) > 0 && cssAlpha(style[`border${s}Color`]) > 0.05
  );
  return border.length >= 2;
}

// The DOM read: candidate boxes near the viewport, plus the top bar. Returns boxes and a count.
export function collectDuhBoxes(doc, view) {
  const started = performance.now();
  const boxes = [];
  let measured = 0;
  const near = (r) => r.bottom > view.top - 40 && r.top < view.top + view.height + 40 && r.right > 0 && r.left < view.left + view.width;
  const bar = [...doc.querySelectorAll("body > header, header.header, nav.navbar, header")].find((node) => {
    const r = node.getBoundingClientRect();
    if (r.top > 1 || r.height < 30 || r.height > 160 || r.width < view.width * 0.6) return false;
    const position = getComputedStyle(node).position;
    return position === "fixed" || position === "sticky";
  });
  if (bar) {
    const r = bar.getBoundingClientRect();
    boxes.push({ rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, fixed: true, bar: true, id: "bar", node: bar });
  }
  const candidates = doc.querySelectorAll(
    "#main div, #main section, #main article, #main aside, #main figure, #main img, #main picture, #main canvas, #main video, #main a, #main button, #main li, #main blockquote"
  );
  for (const node of candidates) {
    if (measured > 900) break;
    measured++;
    const r = node.getBoundingClientRect();
    if (r.width < DUH_HOLD.minWidth || r.height < DUH_HOLD.minHeight || !near(r)) continue;
    if (r.width > view.width * 0.92) continue;
    if (node.closest(".duh-companion,[aria-hidden='true'] [aria-hidden='true'],[data-duh-no-hold]")) continue;
    const style = getComputedStyle(node);
    if (style.position === "fixed" || !looksBoxy(style, node.tagName)) continue;
    // One box per outline: a wrapper with the same rectangle as its child adds nothing.
    if (
      boxes.some(
        (b) =>
          Math.abs(b.rect.left - r.left) < 3 &&
          Math.abs(b.rect.right - r.right) < 3 &&
          Math.abs(b.rect.top - r.top) < 3 &&
          Math.abs(b.rect.bottom - r.bottom) < 3
      )
    )
      continue;
    boxes.push({
      rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
      fixed: false,
      picture: /^(img|canvas|video|picture)$/i.test(node.tagName),
      id: boxes.length,
      node,
    });
    if (boxes.length > 60) break;
  }
  return { boxes, measured, ms: performance.now() - started };
}

// The last word before holding on: look at what is really under the body (headings made of spans,
// controls and pictures included), with a handful of hit tests. Returns null when clear, or a reason.
export function inkUnder(doc, zone, ignore) {
  const interactive = "a,button,input,select,textarea,summary,label,[role='button'],[contenteditable='true']";
  const seen = new Set();
  for (let i = 0; i <= 4; i++)
    for (let j = 0; j <= 2; j++) {
      const x = zone.left + ((zone.right - zone.left) * i) / 4,
        y = zone.top + ((zone.bottom - zone.top) * j) / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
      for (const node of doc.elementsFromPoint(x, y).slice(0, 5)) {
        if (seen.has(node) || node === doc.body || node === doc.documentElement || ignore?.contains(node)) continue;
        seen.add(node);
        if (node.closest(".duh-companion")) continue;
        if (node.matches(interactive)) return "control";
        if (/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(node.tagName)) return "picture";
        for (const child of node.childNodes) {
          if (child.nodeType !== 3 || !child.textContent.trim()) continue;
          const range = doc.createRange();
          range.selectNodeContents(child);
          for (const r of range.getClientRects()) if (hits(zone, r, 2)) return "text";
        }
      }
    }
  return null;
}
