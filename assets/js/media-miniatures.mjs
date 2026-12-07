import { waveform } from "./coastal-control-art.mjs";

const svgNS = "http://www.w3.org/2000/svg";
const looks = ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal"];
// The Style strip is the house itself in each look: six stills of one view at one hour, rendered by
// the scene (bin/capture_style_strip.cjs). The colour is each still's average, as that script
// reports it, and holds the strip until the still has arrived.
const stills = {
  realistic: "#b0895b",
  cosmic: "#a88e8c",
  "field-guide": "#b4ae9b",
  pencil: "#f0efed",
  paint: "#d2a178",
  thermal: "#c73942",
};
const still = (look) => new URL("../img/media-controls/looks/" + look + ".webp", import.meta.url).href;
const rails = new WeakMap();
let sequence = 0;

function node(tag, attributes) {
  const element = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}
function mount(rail, position) {
  const prefix = "coastal-plate-" + ++sequence + "-";
  const volume = rail.hasAttribute("data-volume-rail");
  const dimensions = {
    viewBox: volume ? "0 0 612 66" : "0 0 612 204",
    preserveAspectRatio: "xMidYMid slice",
    "aria-hidden": "true",
    focusable: "false",
  };
  const surface = node("svg", dimensions),
    lens = node("svg", dimensions);
  const defs = node("defs", {}),
    frame = node("g", { id: prefix + "frame" });
  const first = node("use", {}),
    second = node("use", {});
  frame.append(first, second);
  surface.append(defs, frame);
  lens.append(node("use", { href: "#" + prefix + "frame" }));
  rail.querySelector(".coastal-slider-scene").append(surface);
  rail.querySelector(".coastal-slider-lens").append(lens);
  const state = { prefix, volume, defs, first, second, position, target: null, frame: 0, drawn: new Set() };
  rails.set(rail, state);
  // The other looks are fetched once the open panel has shown the chosen one, so the lens never
  // slides onto a blank.
  if (!volume) setTimeout(() => looks.forEach((look) => (new Image().src = still(look))), 400);
  return state;
}

function impression(s, index) {
  const key = looks[index],
    id = s.prefix + key;
  if (!s.drawn.has(index)) {
    const group = node("g", { id });
    if (s.volume) group.innerHTML = waveform(key);
    else
      group.append(
        node("rect", { width: 612, height: 204, fill: stills[key] }),
        node("image", { href: still(key), width: 612, height: 204, preserveAspectRatio: "none" })
      );
    s.defs.append(group);
    s.drawn.add(index);
  }
  return "#" + id;
}

function show(rail, s, position) {
  const lo = Math.floor(position),
    hi = Math.ceil(position),
    t = position - lo;
  const base = impression(s, lo);
  if (s.first.getAttribute("href") !== base) s.first.setAttribute("href", base);
  if (hi !== lo) {
    const overlay = impression(s, hi);
    if (s.second.getAttribute("href") !== overlay) s.second.setAttribute("href", overlay);
    s.second.setAttribute("opacity", String(t * t * (3 - 2 * t)));
  } else s.second.setAttribute("opacity", "0");
  if (!s.volume) rail.style.setProperty("--u", position / (looks.length - 1));
  s.position = position;
}

// The strip and the lens over it draw the very same source.
// A pointer moves continuously between stops; keyboard selection settles from
// the last visible position, including an interrupted change or reversal.
export function drawMiniature(rail, value, direct = false) {
  const n = Math.max(0, Math.min(looks.length - 1, value));
  const s = rails.get(rail) || mount(rail, n);
  if (n === s.target && !direct) return;
  cancelAnimationFrame(s.frame);
  s.target = n;
  rail.dataset.plate = looks[Math.round(n)];
  if (direct || s.position === n || window.siteMotion?.paused || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    show(rail, s, n);
    return;
  }
  const from = s.position,
    start = performance.now();
  function slide(now) {
    const t = Math.min(1, (now - start) / 310);
    show(rail, s, from + (n - from) * t * t * (3 - 2 * t));
    if (t < 1) s.frame = requestAnimationFrame(slide);
  }
  s.frame = requestAnimationFrame(slide);
}
