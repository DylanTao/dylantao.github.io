// A triangular base represents the balance of the three questions. Years
// lift the plane. The placements are editorial judgements, not study data.

// A screen-space outline follows each thread through the orbit. Sample only
// the area occupied by its markers and links. Neighbouring papers cut into
// the field so a point passing in front never appears to join the thread.
const step = 8;
const cut = 0.32;
function threadField(family, visible) {
  const members = visible.filter((m) => family.ids.has(m.id));
  if (members.length < 2) return null;
  const margin = 8 * step; // Empty border beyond the largest member radius.
  const xs = members.map((m) => m.x);
  const ys = members.map((m) => m.y);
  const x0 = Math.floor(Math.min(...xs) / step) * step - margin;
  const y0 = Math.floor(Math.min(...ys) / step) * step - margin;
  const cols = Math.ceil((Math.max(...xs) - x0 + margin) / step) + 1;
  const rows = Math.ceil((Math.max(...ys) - y0 + margin) / step) + 1;
  const field = new Float32Array(cols * rows);

  function stamp(a, b, r, exclude = false) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const length2 = dx * dx + dy * dy;
    const first = Math.max(0, Math.ceil((Math.min(a.x, b.x) - r - x0) / step));
    const last = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x) + r - x0) / step));
    const start = Math.max(0, Math.ceil((Math.min(a.y, b.y) - r - y0) / step));
    const end = Math.min(rows - 1, Math.floor((Math.max(a.y, b.y) + r - y0) / step));
    for (let j = start; j <= end; j++) {
      for (let i = first; i <= last; i++) {
        const u = i * step + x0 - a.x,
          v = j * step + y0 - a.y;
        const t = length2 ? Math.max(0, Math.min(1, (u * dx + v * dy) / length2)) : 0;
        const d2 = ((u - dx * t) ** 2 + (v - dy * t) ** 2) / (r * r);
        if (d2 >= 1) continue;
        const k = j * cols + i;
        const value = (1 - d2) ** 2;
        if (exclude) field[k] = Math.min(field[k], 1 - value);
        else field[k] += value * (1 - field[k]);
      }
    }
  }
  // Each fork spans a triangle. Rasterize only its interior, leaving the
  // rounded edge to the stamps. A flood fill would pop when branches touch.
  function fillFork(a, b, c) {
    const first = Math.ceil((Math.min(a.y, b.y, c.y) - y0) / step);
    const end = Math.ceil((Math.max(a.y, b.y, c.y) - y0) / step);
    const sides = [
      [a, b],
      [b, c],
      [c, a],
    ];
    for (let j = first; j < end; j++) {
      const y = y0 + j * step;
      let left = Infinity,
        right = -Infinity;
      for (const [u, v] of sides) {
        if (u.y > y === v.y > y) continue;
        const x = u.x + ((y - u.y) * (v.x - u.x)) / (v.y - u.y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      if (left < right) field.fill(1, j * cols + Math.ceil((left - x0) / step), j * cols + Math.ceil((right - x0) / step));
    }
  }
  for (const m of members) stamp(m, m, m.draft ? 40 : 54);
  // Bridge the open questions above a fork with a common crown. These
  // strokes contribute to the wash only, never to the relationship lines.
  const tips = members.filter((m) => m.future);
  let middle;
  if (tips.length > 1) {
    middle = {
      x: tips.reduce((sum, p) => sum + p.x, 0) / tips.length,
      y: tips.reduce((sum, p) => sum + p.y, 0) / tips.length,
    };
    for (const tip of tips) stamp(tip, middle, 56);
    for (const parent of members.filter((m) => m.draft)) stamp(middle, parent, 46);
  }
  for (const { a, b } of family.edges) {
    const start = members.find((m) => m.id === a);
    const end = members.find((m) => m.id === b);
    if (!start || !end) continue;
    stamp(start, end, 40);
    if (middle && (start.draft || start.future)) fillFork(start, end, middle);
  }
  for (const m of visible) if (!family.ids.has(m.id)) stamp(m, m, 66, true);

  return { members, field, x0, y0, cols, rows };
}

// The two fields share a screen grid. Reserve an empty strip where the two
// compete, so even the space between markers can belong to only one thread.
function separateThreads(a, b) {
  if (!a || !b) return;
  // A neutral band just under half the cutoff leaves about one grid
  // cell of air between touching outlines at this sampling resolution.
  const gap = 0.145;
  const dx = (a.x0 - b.x0) / step,
    dy = (a.y0 - b.y0) / step;
  const x0 = Math.max(0, -dx),
    x1 = Math.min(a.cols, b.cols - dx);
  const y0 = Math.max(0, -dy),
    y1 = Math.min(a.rows, b.rows - dy);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = x + y * a.cols,
        j = x + dx + (y + dy) * b.cols;
      const delta = (a.field[i] - b.field[j]) * 0.5;
      a.field[i] = Math.min(a.field[i], cut + delta - gap);
      b.field[j] = Math.min(b.field[j], cut - delta - gap);
    }
  }
}

function threadOutline(sample) {
  if (!sample) return "";
  const { field, x0, y0, cols, rows } = sample;
  // Each grid edge has a stable number. Pair crossings inside each cell
  // and walk them as closed quadratic curves, including any cutouts.
  const points = new Map(),
    next = new Map(),
    back = new Map();
  function link(a, b) {
    for (const [i, j] of [
      [a, b],
      [b, a],
    ])
      (next.has(i) ? back : next).set(i, j);
  }
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i;
      const a = field[k],
        b = field[k + 1],
        c = field[k + cols + 1],
        d = field[k + cols];
      const nw = a >= cut,
        ne = b >= cut,
        se = c >= cut,
        sw = d >= cut;
      if (nw === ne && ne === se && se === sw) continue;
      const x = x0 + i * step,
        y = y0 + j * step;
      const top = 2 * k,
        right = top + 3,
        bottom = top + cols * 2,
        left = top + 1;
      const side = [];
      if (nw !== ne) {
        points.set(top, [x + (step * (cut - a)) / (b - a), y]);
        side.push(top);
      }
      if (ne !== se) {
        points.set(right, [x + step, y + (step * (cut - b)) / (c - b)]);
        side.push(right);
      }
      if (se !== sw) side.push(bottom);
      if (sw !== nw) {
        points.set(left, [x, y + (step * (cut - a)) / (d - a)]);
        side.push(left);
      }
      if (side.length === 4) {
        if (a + b + c + d >= 4 * cut !== nw) side.push(side.shift());
        link(side[2], side[3]);
      }
      link(side[0], side[1]);
    }
  }
  let path = "";
  for (const start of next.keys()) {
    let last = -1,
      edge = start;
    const curve = [];
    do {
      curve.push(points.get(edge));
      const other = next.get(edge) === last ? back.get(edge) : next.get(edge);
      next.delete(edge);
      last = edge;
      edge = other;
    } while (edge !== start);
    const round = (n) => Math.round(n * 10) / 10;
    const midpoint = ([x, y], [u, v]) => round((x + u) / 2) + "," + round((y + v) / 2);
    path += "M" + midpoint(curve.at(-1), curve[0]);
    for (let i = 0; i < curve.length; i++) {
      const [x, y] = curve[i];
      path += "Q" + round(x) + "," + round(y) + " " + midpoint(curve[i], curve[(i + 1) % curve.length]);
    }
    path += "Z";
  }
  return path;
}

export function mountSpace(surface, map, connectedState, dock) {
  const weights = {
    tao2024designweaver: [78, 18, 4],
    li2027authorship: [84, 9, 7],
    han2027proactive: [46, 50, 4],
    tao2026whw: [17, 74, 9],
    wang2025hotspot: [18, 9, 73],
    bear2021physion: [6, 80, 14],
    "tung2023physion++": [7, 61, 32],
    workshop: [46, 36, 18],
    "draft-1": [71, 24, 5],
    "draft-2": [61, 32, 7],
    "future-major-01": [66, 25, 9],
    "future-major-02": [52, 43, 5],
    "future-minor-01": [83, 10, 7],
    "future-minor-02": [10, 46, 44],
    "future-minor-07": [18, 73, 9],
    "future-minor-03": [33, 32, 35],
    "future-minor-04": [27, 34, 39],
    "future-minor-05": [29, 21, 50],
    "future-minor-06": [23, 24, 53],
  };
  const svg = surface.querySelector("svg");
  const legend = surface.querySelector("[data-space-names]");
  const output = dock.querySelector("[data-space-card]");
  const status = surface.querySelector("[data-orbit-status]");
  const reset = surface.querySelector("[data-space-reset]");
  const edgeData = [...map.querySelectorAll("[data-constellation-edge]")].map((edge) => ({
    edge,
    a: edge.dataset.edgeSource,
    b: edge.dataset.edgeTarget,
    dash: edge.classList.contains("paper-constellation-edge-bridge")
      ? "5 5"
      : edge.classList.contains("paper-constellation-edge-future")
        ? "1 5"
        : "none",
  }));
  const nodes = new Map();
  const make = (tag, parent, copy) => {
    const el = document.createElement(tag);
    if (copy) el.textContent = copy;
    parent.append(el);
    return el;
  };
  const shape = (type, attrs, parent = svg) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  };
  const grid = shape("g", {}),
    links = shape("g", { class: "space-links" });
  const axes = ["Design", "Evaluate", "Situate"];
  const inks = axes.map((k) => "var(--constellation-" + k.toLowerCase() + ")");
  const families = [
    [".paper-constellation-design-family", inks[0]],
    [".paper-constellation-family", inks[2]],
  ].map(([selector, ink]) => {
    const ids = new Set(map.querySelector(selector).dataset.traceGroup.split(" "));
    return { ink, ids, edges: edgeData.filter(({ a, b }) => ids.has(a) && ids.has(b)) };
  });
  for (const family of families) for (const edge of family.edges) edge.family = family;
  let selected = null,
    selection = null,
    angle = 0;
  let question = 0;
  for (const el of map.querySelectorAll("[data-constellation-node-id]")) {
    const id = el.dataset.constellationNodeId,
      values = weights[id];
    if (!values) continue;
    const copy = el.querySelector(".paper-constellation-paper-copy"),
      future = el.hasAttribute("data-constellation-future"),
      draft = id.startsWith("draft-");
    const label = future ? "?" : draft ? el.querySelector("span").textContent.trim() : copy.querySelector("strong").textContent;
    const meta = future
      ? el.dataset.workStatus === "planned"
        ? "Planned"
        : "Ongoing"
      : draft
        ? "Rejected draft"
        : copy.querySelector("small").textContent;
    const article = document.querySelector('[data-constellation-detail-paper="' + id + '"]');
    const button = make("button", legend);
    button.type = "button";
    button.dataset.spaceId = id;
    button.setAttribute("aria-controls", output.id);
    const ink = inks[values.indexOf(Math.max(...values))];
    button.style.setProperty("--ink", ink);
    const title = label === "?" ? axes[values.indexOf(Math.max(...values))] + " · Question " + ++question : label;
    button.setAttribute("aria-label", title + " · " + meta + " · Focus connections");
    const origins = el.querySelector("[data-trace-question]")?.getAttribute("aria-description");
    const balance = axes.map((axis, i) => axis + " " + values[i] + "%").join(", ");
    button.setAttribute("aria-description", [origins, "Estimated emphasis. " + balance + "."].filter(Boolean).join(" "));
    const symbol = make("i", button, future ? "?" : "");
    const brief = !!el.querySelector(".paper-constellation-format-short-form");
    symbol.className = id === "workshop" ? "diamond" : future ? el.dataset.workStatus : draft ? "rejected" : brief ? "brief" : "paper";
    // Use the same live Scholar bands as the 2D map, independent of depth.
    const band = el.querySelector("[data-constellation-paper]")?.className.match(/paper-constellation-citation-(low|medium|high)\b/)?.[1];
    if (band) symbol.dataset.citationBand = band;
    if (future && families.some(({ ids }) => ids.has(id))) symbol.classList.add("series");
    if (label !== "?") make("span", button, label);
    const year = meta.match(/20\d\d/)?.[0];
    // Carry the slight time offset within each group into the rotating view.
    const row = Number.parseFloat(el.style.getPropertyValue("--node-y"));
    const height = future
      ? 1.21 - (row - 6) * 0.014
      : draft
        ? 0.69 - (row - 50) * 0.019
        : ({ 2021: 0, 2023: 0.23, 2025: 0.43, 2026: 0.62, 2027: 0.82 }[year] ?? 0.82);
    const floor = [(values[1] - values[0]) * 0.00866, (values[0] + values[1]) * 0.005 - values[2] * 0.01];
    nodes.set(id, {
      el,
      id,
      button,
      ink,
      label,
      origins,
      values,
      meta,
      article,
      height,
      floor,
      thread: future && families.find(({ ids }) => ids.has(id)),
      draft,
      future,
    });
    button.onclick = () => select(id);
  }
  for (const edge of edgeData) edge.path = shape("path", { "stroke-dasharray": edge.dash, "stroke-linecap": "round" }, links);
  function closeCard() {
    const button = nodes.get(selected)?.button;
    select(null);
    button?.focus({ preventScroll: true });
    // Returning keyboard focus should not immediately preview the dismissed thread.
    highlight(null);
  }
  function select(id) {
    selected = selected === id ? null : id;
    selection = selected ? connectedState([selected]) : null;
    const n = nodes.get(selected);
    output.replaceChildren();
    output.hidden = !n;
    if (n) {
      const close = make("button", output, "×");
      close.type = "button";
      close.setAttribute("aria-label", "Close card");
      close.onclick = closeCard;
      if (n.label === "?") {
        make("h3", output, n.meta === "Planned" ? "Planned work" : "Work in progress");
      } else {
        if (!n.draft) make("small", output, n.id === "workshop" ? n.meta + " · Co-organizer" : n.meta);
        make("h3", output, n.label);
      }
      if (n.future && n.origins) make("p", output, n.origins);
      if (n.draft) {
        make(
          "p",
          output,
          n.id === "draft-1" ? "I developed this draft from DesignWeaver." : "I revised the CHI draft for UIST. Both drafts informed the workshop."
        );
      }
      const preview = n.article?.querySelector(".constellation-teaser");
      const image = preview?.src || n.el.querySelector("[data-space-preview]")?.dataset.spacePreview;
      if (image) {
        const img = make("img", output);
        img.alt = preview?.alt || "";
        img.src = image;
      }
      const summary = n.article?.querySelector("p:not([class])")?.textContent;
      if (summary) make("p", output, summary);
      for (const a of n.article?.querySelectorAll(".paper-constellation-detail-actions a[href]") || []) {
        const link = make("a", output, a.textContent.trim());
        link.href = a.href;
        if (a.target === "_blank") {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
      }
    }
    // A pin changes emphasis only. Keep even a mid-orbit layout intact.
    for (const m of nodes.values()) m.button.setAttribute("aria-pressed", String(m === n));
    highlight(null, true);
  }
  // Build the drawing once. The projected coordinates never participate in label layout.
  const base = [
    [-Math.sqrt(3) / 2, 0.5],
    [Math.sqrt(3) / 2, 0.5],
    [0, -1],
  ];
  const ground = shape("polygon", { fill: "currentColor", "fill-opacity": 0.036, stroke: "currentColor", "stroke-opacity": 0.22 }, grid);
  const lattice = shape("path", { stroke: "currentColor", "stroke-opacity": 0.115 }, grid);
  const guides = base.map((_, i) => {
    const axis = shape("path", { stroke: inks[i], "stroke-opacity": 0.44, "stroke-dasharray": "1 6", "stroke-linecap": "round" }, grid);
    const foot = shape("circle", { r: 3.5, fill: inks[i] }, grid);
    const label = shape("text", { fill: inks[i], "text-anchor": "middle" }, grid);
    label.textContent = axes[i];
    const percent = shape("text", { fill: inks[i], "text-anchor": "middle", class: "space-percent" }, grid);
    return { axis, foot, label, percent };
  });
  const stems = shape("g", {}),
    leaders = shape("g", {});
  for (const m of nodes.values()) {
    m.stem = shape("path", { stroke: m.ink, "stroke-dasharray": "2 4" }, stems);
    m.shadow = shape("ellipse", { fill: m.ink, rx: 4, ry: 2 }, stems);
    m.leader = shape("path", { stroke: m.ink, "stroke-opacity": 0.55 }, leaders);
    m.anchor = shape("circle", { fill: m.ink, r: 3 }, leaders);
  }
  const pair = ({ x, y }) => x.toFixed(2) + "," + y.toFixed(2);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const place = (el, p) => {
    el.setAttribute("cx", p.x);
    el.setAttribute("cy", p.y);
  };
  const radians = Math.PI / 180;
  const homeTilt = 17;
  let tilt = homeTilt,
    previous = null,
    hot = null;
  function highlight(id, force = false) {
    if (!force && hot === id) return;
    hot = id;
    const preview = hot && hot !== selected ? connectedState([hot]) : selection;
    const point = nodes.get(hot ?? selected);
    surface.classList.toggle("is-tracing", !!preview);
    for (const [i, guide] of guides.entries()) {
      const value = point ? point.values[i] + "%" : "";
      if (guide.percent.textContent !== value) guide.percent.textContent = value;
    }
    for (const m of nodes.values()) {
      const active = m.id === hot || m.id === selected;
      const muted = !!preview && !active && !preview.related.has(m.id);
      m.button.classList.toggle("space-muted", muted);
      m.leader.setAttribute("opacity", muted ? 0.12 : 1);
      m.anchor.setAttribute("fill-opacity", muted ? 0.12 : 1);
      m.stem.setAttribute("opacity", active ? 0.55 : preview ? 0.025 : 0.085);
      m.shadow.setAttribute("opacity", active ? 0.92 : preview ? 0.075 : 0.23);
      m.shadow.setAttribute("rx", active ? 8 : 4);
      m.shadow.setAttribute("ry", active ? 4 : 2);
    }
    for (const family of families) {
      family.path?.classList.toggle("is-traced", family.ids.has(hot ?? selected));
    }
    for (const e of edgeData) {
      const active = preview?.activeEdges.has(e.edge);
      // The workshop has many shared questions. Reveal just the relevant
      // connections while leaving the rest of the timeline in context.
      if (e.b === "workshop") e.path.setAttribute("d", active ? e.segment : "");
      const emphasis = preview ? 0 : e.family?.emphasis || 0;
      const direct = preview?.active.has(e.a) || preview?.active.has(e.b);
      e.path.setAttribute("stroke", active ? point.ink : nodes.get(e.a).ink);
      // Let the sheet follow the hour without reading computed styles during
      // a turn. As an outline folds away its own links rise to 90% opacity.
      const rest = "var(--constellation-link-opacity, 0.53)";
      const idle = emphasis ? `calc(${rest} + (0.9 - ${rest}) * ${emphasis})` : rest;
      e.path.style.opacity = active ? (direct ? 1 : 0.86) : preview ? 0.065 : idle;
      e.path.setAttribute("stroke-width", active ? 2 : 1.25 + emphasis * 0.8);
    }
    reset.hidden = wrap(angle) === 0 && tilt === homeTilt;
  }
  for (const m of nodes.values()) {
    m.button.addEventListener("pointerenter", () => {
      if (!drag) highlight(m.id);
    });
    m.button.addEventListener("pointerleave", () => highlight(null));
    m.button.addEventListener("focus", () => highlight(m.id));
    m.button.addEventListener("blur", () => highlight(null));
  }
  // Use last frame's separation as a starting point. Neighbouring labels slide
  // past each other, while a leader retains the point's exact perspective position.
  function arrange(boxes, bounds, motion) {
    const threadGap = clamp((bounds.right - bounds.left - 210) / 14, 22, 52);
    for (const b of boxes) {
      b.oldX = b.x;
      b.oldY = b.y;
      b.lo = bounds.left + b.half;
      b.hi = bounds.right - b.half;
      b.top = bounds.top + (b.thread ? 37 : 19);
      b.bottom = bounds.bottom - b.below;
      if (motion) {
        // Bound screen travel in pixels per degree, even if two labels exchange depth.
        const step = b.button ? 7.5 * motion : Infinity;
        b.lo = Math.max(b.lo, b.x - step);
        b.hi = Math.min(b.hi, b.x + step);
        b.top = Math.max(b.top, b.y - step);
        b.bottom = Math.min(b.bottom, b.y + step);
        const spring = Math.min(0.8, 0.26 + motion * 0.024);
        b.x += (b.p.x - b.x) * spring;
        b.y += (b.p.y - b.y) * spring;
      } else {
        b.x = b.p.x;
        b.y = b.p.y;
      }
      b.x = clamp(b.x, b.lo, b.hi);
      b.y = clamp(b.y, b.top, b.bottom);
    }
    for (let pass = 0; pass < 64; pass++) {
      let error = 0;
      for (let i = 0; i < boxes.length; i++) {
        const a = boxes[i];
        a.x = clamp(a.x, a.lo, a.hi);
        a.y = clamp(a.y, a.top, a.bottom);
        for (let j = 0; j < i; j++) {
          const b = boxes[j];
          const dx = a.x - b.x,
            dy = a.y - b.y + (a.below - b.below) * 0.5;
          // Leave daylight between the two outlines when space permits.
          const gap = a.thread && b.thread && a.thread !== b.thread ? threadGap : 0;
          const ox = a.half + b.half + 4 + gap - Math.abs(dx),
            oy = (a.below + b.below) * 0.5 + 24 + gap - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          error = Math.max(error, Math.min(ox, oy));
          const horizontal = ox < oy;
          const key = horizontal ? "x" : "y",
            lo = horizontal ? "lo" : "top",
            hi = horizontal ? "hi" : "bottom";
          const sign = (horizontal ? dx : dy) < 0 ? -1 : 1;
          const d = horizontal ? ox : oy;
          const first = sign > 0 ? a : b,
            second = sign > 0 ? b : a;
          const use = Math.min(Math.max(0, first[hi] - first[key]), Math.max(d / 2, d - (second[key] - second[lo])));
          first[key] += use;
          second[key] -= Math.min(d - use, Math.max(0, second[key] - second[lo]));
        }
      }
      if (error < 0.05) return;
    }
    // When a strand turns edge-on, project the remaining collisions onto
    // free box edges. During a drag reserve the prior seats of points that
    // are still waiting so no label has to jump to another row.
    const clear = (b, x, y, p) => Math.abs(x - p.x) >= b.half + p.half + 1 || y >= p.y + p.below + 20 || p.y >= y + b.below + 20;
    if (boxes.every((b, i) => boxes.slice(0, i).every((p) => clear(b, b.x, b.y, p)))) return;
    const waiting = motion ? boxes.filter((b) => b.button).map((b) => ({ ...b, x: b.oldX, y: b.oldY })) : [];
    const placed = [];
    for (const b of boxes) {
      if (motion && b.button) waiting.shift();
      const obstacles = placed.concat(waiting);
      const fits = (x, y) => obstacles.every((p) => clear(b, x, y, p));
      if (!fits(b.x, b.y)) {
        const xs = [b.x, b.lo, b.hi],
          ys = [b.y, b.top, b.bottom];
        for (const p of obstacles) {
          xs.push(p.x - b.half - p.half - 2, p.x + b.half + p.half + 2);
          ys.push(p.y - b.below - 21, p.y + p.below + 21);
        }
        let best = Infinity;
        if (motion && b.button) {
          xs.push(b.oldX);
          ys.push(b.oldY);
        }
        for (const x of xs) {
          if (x < b.lo || x > b.hi) continue;
          for (const y of ys) {
            if (y < b.top || y > b.bottom) continue;
            const distance = (x - b.p.x) ** 2 + (y - b.p.y) ** 2;
            if (distance < best && fits(x, y)) {
              b.x = x;
              b.y = y;
              best = distance;
            }
          }
        }
      }
      placed.push(b);
    }
  }
  function render(settled = false) {
    const w = surface.clientWidth,
      h = surface.clientHeight;
    if (!w || !h) return;
    // Equivalent turns must start the collision solver with identical coordinates.
    const yaw = wrap(angle) * radians,
      pitch = tilt * radians,
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      up = Math.sin(pitch),
      flat = Math.cos(pitch);
    // Perspective orbit around the midpoint of the time axis. Keep the
    // horizon level. Foreshortening applies to both position and apparent size.
    const radius = Math.min((w - 88) * 0.467, (h - 102) * 0.525);
    const rise = (h - 164) * 0.62;
    function projectRaw([x, z], t) {
      const side = (x * c - z * s) * radius,
        forward = (x * s + z * c) * radius,
        above = (t - 0.61) * rise;
      const depth = (forward * flat + above * up) / Math.max(1, radius);
      const k = 5.7 / (5.7 - depth);
      return { x: w / 2 + k * side, y: (h - 54) * 0.5 + k * (forward * up - above * flat), depth, k };
    }
    // Fit the enclosing prism as the near corner swings towards the viewer.
    const raw = base.flatMap((p) => [projectRaw(p, 0), projectRaw(p, 1.21)]);
    const xs = raw.map((p) => p.x),
      ys = raw.map((p) => p.y);
    const lo = Math.min(...ys),
      hi = Math.max(...ys);
    const scale = Math.min(1, (h - 118) / (hi - lo), (w - 76) / (Math.max(...xs) - Math.min(...xs)));
    const center = (h - 54) / 2;
    const offset = clamp(0, 30 - center - (lo - center) * scale, h - 83 - center - (hi - center) * scale);
    function project(p, t) {
      const point = projectRaw(p, t);
      const mid = w / 2;
      return { ...point, x: mid + (point.x - mid) * scale, y: center + (point.y - center) * scale + offset };
    }
    const visible = [];
    for (const m of nodes.values()) {
      const hidden = m.el.classList.contains("paper-constellation-node-filtered");
      m.button.hidden = hidden;
      m.button.setAttribute("aria-pressed", String(m.id === selected));
      m.p = project(m.floor, m.height);
      m.base = project(m.floor, 0);
      m.stem.style.display = m.shadow.style.display = m.anchor.style.display = m.leader.style.display = hidden ? "none" : "";
      if (!hidden) visible.push(m);
    }
    const bounds = { left: 9, right: w - 9, top: 12, bottom: h - 63 };
    const key = w + "/" + h + "/" + visible.map((m) => m.id).join(" ");
    const motion = !settled && previous?.key === key ? Math.hypot(angle - previous.angle, tilt - previous.tilt) : 0;
    previous = { key, angle, tilt };
    const floors = base.map((p) => project(p, 0));
    ground.setAttribute("points", floors.map(pair).join(" "));
    let lines = "";
    for (const [i, p] of floors.entries()) {
      const { axis, foot, label } = guides[i];
      axis.setAttribute("d", "M" + pair(p) + "L" + pair(project(base[i], 1.19)));
      place(foot, p);
      const outer = project(
        base[i].map((v) => v * 1.15),
        0
      );
      label.setAttribute("x", clamp(outer.x, 42, w - 42));
      label.setAttribute("y", clamp(outer.y + 18, 24, h - 60));
      for (const f of [0.25, 0.5, 0.75]) {
        const cut = (j) =>
          project(
            base[i].map((v, a) => v + f * (base[(i + j) % 3][a] - v)),
            0
          );
        lines += "M" + pair(cut(1)) + "L" + pair(cut(2));
      }
    }
    lattice.setAttribute("d", lines);
    for (const m of visible) {
      m.half = Math.ceil(m.button.offsetWidth / 2);
      m.below = m.button.offsetHeight - 19;
    }
    const labels = guides.map(({ label }) => ({
      half: Math.ceil(label.getComputedTextLength() / 2) + 2,
      below: 22,
      p: { x: +label.getAttribute("x"), y: +label.getAttribute("y") },
      x: +label.getAttribute("x"),
      y: +label.getAttribute("y"),
    }));
    // Keep the floor labels clear of titles, even when the rear corner is edge-on.
    arrange([...visible, ...labels], bounds, motion && motion < 28 ? motion : 0);
    labels.forEach(({ x, y }, i) => {
      guides[i].label.setAttribute("x", x);
      guides[i].label.setAttribute("y", y);
      guides[i].percent.setAttribute("x", x);
      guides[i].percent.setAttribute("y", y + 17);
    });
    // At a shallow angle a corner can land inside the lettering. Fade the
    // small dot through the label margin without shifting the projection.
    floors.forEach(({ x, y }, i) => {
      let opacity = 1;
      for (const label of labels) {
        const gap = Math.max(Math.abs(x - label.x) - label.half, label.y - 13 - y, y - label.y - label.below);
        opacity = Math.min(opacity, clamp((gap - 3) / 8, 0, 1));
      }
      guides[i].foot.setAttribute("opacity", opacity);
    });
    // Bend crowded links around visible markers with a single arc. Work
    // along the normal to the chord. At fraction t a quadratic reaches
    // 4t(1-t) of its midpoint offset. A small bias separates coincident
    // workshop and research paths. Limit curvature changes during a drag.
    function segment(a, b, edge) {
      const p = a.point,
        q = b.point;
      const length = Math.hypot(q.x - p.x, q.y - p.y);
      if (length < 1) return "";
      const ux = (q.x - p.x) / length,
        uy = (q.y - p.y) / length;
      const limit = Math.min(44, length * 0.16);
      const obstacles = [];
      for (const other of visible) {
        if (other === a || other === b) continue;
        const dx = other.point.x - p.x,
          dy = other.point.y - p.y;
        const t = (ux * dx + uy * dy) / length,
          d = ux * dy - uy * dx;
        if (t <= 0 || t >= 1 || Math.abs(d) > limit + 25) continue;
        obstacles.push({ d, factor: 4 * t * (1 - t) });
      }
      let best = Infinity,
        bend = 0;
      const sign = edge.b === "workshop" ? -1 : 1;
      if (obstacles.length)
        for (let i = 0; i <= 12; i++) {
          const offset = (sign * (i % 2 ? 1 : -1) * Math.ceil(i / 2) * limit) / 6;
          let cost = offset * offset * (sign * offset >= 0 ? 0.022 : 0.05);
          for (const { d, factor } of obstacles) cost += Math.max(0, 23 - Math.abs(d - factor * offset)) ** 2;
          if (cost < best) {
            best = cost;
            bend = offset;
          }
          if (best === 0) break;
        }
      if (motion && motion < 28 && edge.bend !== undefined) bend = clamp(bend, edge.bend - motion, edge.bend + motion);
      edge.bend = bend;
      const mid = { x: (p.x + q.x) * 0.5 - 2 * uy * bend, y: (p.y + q.y) * 0.5 + 2 * ux * bend };
      return "M" + pair(p) + "Q" + pair(mid) + " " + pair(q);
    }
    const fields = families.map((family) => threadField(family, visible));
    separateThreads(...fields);
    for (const [i, family] of families.entries()) {
      family.path ??= shape("path", { class: "space-bundle", stroke: family.ink, fill: family.ink, "fill-rule": "evenodd" }, grid);
      // As the labels lag behind their points in a crowded turn, shift
      // emphasis from the outline to the actual projected connections.
      // Average across the group so one passing label cannot flash it off.
      const members = fields[i]?.members;
      const shift = motion && members ? Math.sqrt(members.reduce((sum, m) => sum + (m.x - m.p.x) ** 2 + (m.y - m.p.y) ** 2, 0) / members.length) : 0;
      const t = clamp((shift - 42) / 56, 0, 1);
      family.emphasis = t * t * (3 - 2 * t);
      family.path.style.opacity = 1 - family.emphasis;
      family.path.setAttribute("d", threadOutline(fields[i]));
    }
    for (const m of visible) {
      m.button.style.left = m.x.toFixed(2) + "px";
      m.button.style.top = m.y.toFixed(2) + "px";
      m.button.style.setProperty("--depth", clamp(m.p.k, 0.72, 1.27).toFixed(3));
      m.button.style.setProperty("--layer", Math.round(4 + 2 * m.p.depth));
      const distance = Math.hypot(m.x - m.p.x, m.y - m.p.y);
      // At an occlusion the true point carries the colour. Let the label
      // yield gradually rather than trailing a line across the whole map.
      const transfer = motion ? clamp((distance - 60) / 46, 0, 1) : 0;
      // Draw links to the visible mark, even where a label has yielded.
      // Move their endpoints back to the projected point as it takes over.
      m.point = { x: m.x + (m.p.x - m.x) * transfer, y: m.y + (m.p.y - m.y) * transfer };
      if (transfer) m.button.style.setProperty("--visibility", 1 - transfer);
      else m.button.style.removeProperty("--visibility");
      m.button.style.pointerEvents = transfer > 0.8 ? "none" : "";
      m.leader.setAttribute("d", distance > 10 && transfer < 1 ? "M" + pair(m.p) + "L" + pair(m) : "");
      m.leader.setAttribute("stroke-opacity", 0.5 * (1 - transfer));
      m.anchor.setAttribute("opacity", clamp((distance - 22) / 8, 0, 1));
      m.anchor.setAttribute("r", 3 + transfer * 6);
      if (settled === true && Number.isFinite(m.oldX) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const x = m.oldX - m.x,
          y = m.oldY - m.y;
        const travel = Math.hypot(x, y);
        if (travel > 1) {
          const from = travel > 78 ? { opacity: 0 } : { translate: x + "px " + y + "px" };
          m.glide = m.button.animate([from, { translate: "0 0" }], { duration: 170, easing: "ease-out" });
        }
      }
      place(m.anchor, m.p);
      m.stem.setAttribute("d", "M" + pair(m.p) + "L" + pair(m.base));
      place(m.shadow, m.base);
    }
    links.classList.toggle("is-settling", settled === true);
    for (const e of edgeData) {
      const a = nodes.get(e.a),
        b = nodes.get(e.b);
      e.segment = a && b && !a.button.hidden && !b.button.hidden ? segment(a, b, e) : "";
      if (e.b !== "workshop") e.path.setAttribute("d", e.segment);
    }
    highlight(hot, true);
  }
  let frame = 0,
    settleTimer = 0,
    drag = null;
  // Resolve the final drawing from the camera alone. This also returns a
  // complete revolution to the exact same layout, independent of drag speed.
  function settle() {
    clearTimeout(settleTimer);
    if (surface.hidden) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    render(true);
  }
  const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;
  function cancelGlides() {
    for (const m of nodes.values()) {
      m.glide?.cancel();
      m.glide = null;
    }
  }
  function rotate(deg, pitch = tilt) {
    cancelGlides();
    clearTimeout(settleTimer);
    if (!drag) settleTimer = setTimeout(settle, 165);
    angle = deg;
    tilt = clamp(pitch, -18, 72);
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        render();
      });
  }
  function describeView() {
    status.textContent = Math.round(wrap(angle)) + "° rotation, " + Math.round(tilt) + "° tilt";
  }
  function resetView() {
    cancelGlides();
    clearTimeout(settleTimer);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous = null;
    angle = 0;
    tilt = homeTilt;
    highlight(null);
    render();
    describeView();
  }
  reset.onclick = () => {
    resetView();
    surface.focus({ preventScroll: true });
  };
  surface.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === "Home") {
      event.preventDefault();
      resetView();
      return;
    }
    const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: -1, ArrowUp: 1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = delta * (event.shiftKey ? 10 : 1);
    if (event.key === "ArrowUp" || event.key === "ArrowDown") rotate(angle, tilt + step);
    else rotate(angle + step);
    describeView();
  });
  function dismiss(ev) {
    if (ev.key === "Escape" && selected) {
      ev.stopPropagation();
      closeCard();
    }
  }
  surface.addEventListener("keydown", dismiss);
  output.addEventListener("keydown", dismiss);
  surface.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest("button,a")) return;
    highlight(null);
    drag = { x: e.clientX, y: e.clientY, angle, tilt, moved: false };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointermove", (e) => {
    if (!drag || !surface.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    rotate(drag.angle + (dx * 360) / Math.max(640, surface.clientWidth), drag.tilt + dy * 0.22);
  });
  surface.addEventListener("pointerup", (e) => {
    if (drag && !drag.moved && selected) select(null);
    if (drag?.moved) settle();
    drag = null;
  });
  surface.addEventListener("lostpointercapture", () => {
    if (drag?.moved) settle();
    drag = null;
  });
  new ResizeObserver(() => render()).observe(surface);
  render();
  return {
    clear: () => select(null),
    refresh() {
      previous = null;
      if (nodes.get(selected)?.el.classList.contains("paper-constellation-node-filtered")) select(null);
      render();
    },
  };
}
