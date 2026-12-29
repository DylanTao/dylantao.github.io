// A triangular base represents the balance of the three questions. Years
// lift the plane. The placements are editorial judgements, not study data.
export function mountSpace(surface, map) {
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
    "future-minor-03": [33, 32, 35],
    "future-minor-04": [27, 34, 39],
    "future-minor-05": [29, 21, 50],
    "future-minor-06": [23, 24, 53],
  };
  const svg = surface.querySelector("svg");
  const legend = surface.querySelector("[data-space-names]");
  const output = surface.querySelector("[data-space-card]");
  const turn = surface.querySelector("input");
  const reset = surface.querySelector("[data-space-reset]");
  const edgeData = [...map.querySelectorAll("[data-constellation-edge]")].map((edge) => ({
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
    links = shape("g", {});
  const axes = ["Design", "Evaluate", "Situate"];
  const inks = axes.map((k) => "var(--constellation-" + k.toLowerCase() + ")");
  const families = [
    [".paper-constellation-design-family", inks[0]],
    [".paper-constellation-family", inks[2]],
  ].map(([selector, ink]) => {
    const ids = new Set(map.querySelector(selector).dataset.traceGroup.split(" "));
    return { ink, ids, edges: edgeData.filter(({ a, b }) => ids.has(a) && ids.has(b)) };
  });
  let selected = null,
    angle = 0,
    cardLeft = false;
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
    const ink = inks[values.indexOf(Math.max(...values))];
    button.style.setProperty("--ink", ink);
    const title = label === "?" ? axes[values.indexOf(Math.max(...values))] + " · Question " + ++question : label;
    button.setAttribute("aria-label", title + " · " + meta + " · Focus connections");
    const symbol = make("i", button, future ? "?" : "");
    const brief = !!el.querySelector(".paper-constellation-format-short-form");
    symbol.className = id === "workshop" ? "diamond" : future ? el.dataset.workStatus : draft ? "rejected" : brief ? "brief" : "paper";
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
      values,
      id,
      button,
      ink,
      title,
      meta,
      article,
      height,
      floor,
      draft,
      future,
    });
    button.onclick = () => select(id);
  }
  for (const edge of edgeData) edge.path = shape("path", { "stroke-dasharray": edge.dash, "stroke-linecap": "round" }, links);
  function select(id) {
    selected = selected === id ? null : id;
    const n = nodes.get(selected);
    output.replaceChildren();
    output.hidden = !n;
    if (n) {
      cardLeft = n.x > surface.clientWidth / 2;
      const close = make("button", output, "×");
      close.type = "button";
      close.setAttribute("aria-label", "Close card");
      close.onclick = () => {
        select(null);
        n.button.focus({ preventScroll: true });
      };
      make("small", output, n.id === "workshop" ? n.meta + " · Co-organizer" : n.meta);
      make("h3", output, n.title);
      const image = n.el.querySelector("[data-space-preview]")?.dataset.spacePreview;
      if (image) {
        const img = make("img", output);
        img.alt = "";
        img.src = image;
      }
      const summary = n.article?.querySelector("p:not([class])")?.textContent;
      if (summary) make("p", output, summary);
      const qualifier = n.article?.querySelector(".paper-constellation-detail-qualifier")?.textContent.trim();
      if (qualifier) make("p", output, qualifier);
      if (n.future || n.draft) {
        for (const [from, to, heading] of [
          ["b", "a", "Draws on"],
          ["a", "b", "Leads to"],
        ]) {
          const peers = edgeData
            .filter((e) => e[from] === n.id)
            .map((e) => nodes.get(e[to])?.title)
            .filter(Boolean);
          if (!peers.length) continue;
          make("div", output, heading).className = "space-caption";
          for (const peer of peers) make("div", output, peer);
        }
      }
      make("div", output, "Research emphasis").className = "space-caption";
      const bar = make("div", output);
      bar.className = "space-bar";
      for (const [i, weight] of n.values.entries()) {
        const band = make("span", bar);
        band.style.flex = weight;
        band.style.background = inks[i];
      }
      make(
        "small",
        output,
        axes
          .map((k, i) => ({ k, w: n.values[i] }))
          .sort((a, b) => b.w - a.w)
          .map((o) => o.k)
          .join(" · ")
      );
      for (const a of n.article?.querySelectorAll(".paper-constellation-detail-actions a[href]") || []) {
        const link = make("a", output, a.textContent.trim());
        link.href = a.href;
      }
    }
    render();
  }
  function render() {
    const w = surface.clientWidth,
      h = surface.clientHeight;
    if (w === 0 || h === 0) return;
    const n = nodes.get(selected);
    const close = new Set([selected]);
    if (n)
      for (const e of edgeData) {
        if (e.a === selected) close.add(e.b);
        if (e.b === selected) close.add(e.a);
      }
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const project = ([x, z], t) => {
      const X = x * c - z * s,
        Z = x * s + z * c;
      return { x: w * (0.5 + 0.435 * X), y: h * (0.8 - 0.54 * t + 0.113 * Z), depth: Z };
    };
    const focus = n ? project(n.floor, n.height) : null;
    const side = cardLeft && n;
    output.classList.toggle("on-left", side);
    const cardW = n ? output.offsetWidth + 35 : 0;
    const minX = side ? cardW : 0,
      maxX = n && !side ? w - cardW : w;
    const base = [
        [-0.866, 0.5],
        [0.866, 0.5],
        [0, -1],
      ],
      cornersAtBase = base.map((p) => project(p, 0));
    const pair = ({ x, y }) => x.toFixed(1) + "," + y.toFixed(1);
    const join = (a, b) => {
      const dx = (b.x - a.x) * 0.18,
        dy = (b.y - a.y) * 0.46;
      return "M" + pair(a) + "C" + pair({ x: a.x + dx, y: a.y + dy }) + " " + pair({ x: b.x - dx, y: b.y - dy }) + " " + pair(b);
    };
    grid.replaceChildren();
    if (!n) {
      // One floor and three dotted axes give depth without a stack of wire boxes.
      shape(
        "polygon",
        {
          points: cornersAtBase.map(pair).join(" "),
          fill: "currentColor",
          "fill-opacity": 0.035,
          stroke: "currentColor",
          "stroke-opacity": 0.19,
        },
        grid
      );
      cornersAtBase.forEach((low, i) => {
        const high = project(base[i], 1.22);
        shape(
          "path",
          { d: "M" + pair(low) + "L" + pair(high), stroke: inks[i], "stroke-opacity": 0.4, "stroke-dasharray": "1 7", "stroke-linecap": "round" },
          grid
        );
        shape("circle", { cx: low.x, cy: low.y, r: 3.5, fill: inks[i] }, grid);
        const label = shape("text", { x: low.x, y: low.y + 24, fill: inks[i], "text-anchor": "middle" }, grid);
        label.textContent = axes[i];
      });
    }
    const points = [...nodes.values()].map((m) => {
      const p = project(m.floor, m.height);
      const near = !n || close.has(m.id);
      const hidden = !near || m.el.classList.contains("paper-constellation-node-filtered");
      m.button.hidden = hidden;
      m.button.setAttribute("aria-pressed", String(m === n));
      m.button.style.setProperty("--depth", (0.89 + 0.15 * p.depth).toFixed(3));
      m.button.style.zIndex = m === n ? 8 : Math.round(4 + 2 * p.depth);
      const x = n ? (minX + maxX) / 2 + (p.x - focus.x) * 1.55 : p.x;
      const y = n ? h * 0.48 + (p.y - focus.y) * 1.39 : p.y;
      return Object.assign(m, { x, y, hidden });
    });
    const visible = points.filter((m) => !m.hidden);
    for (const m of visible) {
      m.half = Math.max(22, m.button.offsetWidth / 2) + 5;
      m.below = m.button.offsetHeight - 11;
    }
    // Keep tap areas and labels apart while preserving their projected order.
    for (let pass = 0; pass < 42; pass++) {
      if (!n)
        for (const m of visible)
          for (const c of cornersAtBase) {
            if (Math.abs(m.x - c.x) > m.half + 35) continue;
            if (m.y + m.below > c.y + 5 && m.y < c.y + 49) m.y = m.y < c.y + 26 ? c.y + 5 - m.below : c.y + 49;
          }
      for (let i = 0; i < visible.length; i++) {
        const a = visible[i];
        for (let j = 0; j < i; j++) {
          const b = visible[j],
            dx = a.x - b.x,
            dy = a.y - b.y;
          const ox = a.half + b.half - Math.abs(dx),
            oy = 26 + (dy < 0 ? a : b).below - Math.abs(dy);
          if (ox <= 0 || oy <= 0) continue;
          const key = ox < oy ? "x" : "y";
          const jump = (key === "x" ? Math.sign(dx) || 1 : Math.sign(dy) || 1) * Math.min(ox, oy) * 0.55;
          a[key] += jump;
          b[key] -= jump;
        }
      }
      for (const m of visible) {
        m.x = Math.min(maxX - m.half - 5, Math.max(minX + m.half + 5, m.x));
        m.y = Math.min(h - 54 - m.below, Math.max(42, m.y));
      }
    }
    // A near edge-on projection can compress a whole row into one column.
    // Give any residual collisions the closest free slot along a box edge.
    const placed = n ? [] : cornersAtBase.map(({ x, y }) => ({ x, y: y + 28, half: 35, below: 7 }));
    for (const m of visible.sort((a, b) => Number(b === n) - Number(a === n))) {
      const fits = (x, y) => placed.every((p) => Math.abs(x - p.x) >= m.half + p.half - 4 || y >= p.y + p.below + 19 || y + m.below + 19 <= p.y);
      if (!fits(m.x, m.y)) {
        const xs = [m.x],
          ys = [m.y];
        for (const p of placed) {
          xs.push(p.x - p.half - m.half, p.x + p.half + m.half);
          ys.push(p.y - m.below - 24, p.y + p.below + 24);
        }
        let best = Infinity;
        const x0 = m.x,
          y0 = m.y;
        for (const x of xs) {
          if (x < minX + m.half || x > maxX - m.half) continue;
          for (const y of ys) {
            if (y < 38 || y > h - 52 - m.below) continue;
            const cost = (x - x0) ** 2 + (y - y0) ** 2;
            if (cost < best && fits(x, y)) {
              best = cost;
              m.x = x;
              m.y = y;
            }
          }
        }
      }
      placed.push(m);
    }
    if (!n)
      for (const family of families) {
        const d = family.edges
          .map(({ a, b }) => {
            const from = nodes.get(a),
              to = nodes.get(b);
            return from.hidden || to.hidden ? "" : join(from, to);
          })
          .join("");
        if (d) shape("path", { class: "space-bundle", d, stroke: family.ink }, grid);
      }
    for (const m of visible) {
      m.button.style.left = m.x + "px";
      m.button.style.top = m.y + "px";
    }
    for (const e of edgeData) {
      const a = nodes.get(e.a),
        b = nodes.get(e.b);
      const show = a && b && !a.hidden && !b.hidden && (n ? e.a === selected || e.b === selected : e.b !== "workshop");
      e.path.setAttribute("d", show ? join(a, b) : "");
      e.path.setAttribute("stroke", n ? n.ink : a.ink);
      e.path.setAttribute("opacity", n ? 0.78 : 0.47);
    }
    reset.disabled = !n && angle === 0;
  }
  let frame = 0;
  function rotate(deg) {
    turn.value = String(deg);
    angle = (Number(turn.value) * Math.PI) / 180;
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        render();
      });
  }
  turn.oninput = () => rotate(turn.value);
  reset.onclick = () => {
    rotate(0);
    select(null);
  };
  surface.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && selected) {
      ev.stopPropagation();
      const button = nodes.get(selected).button;
      select(null);
      button.focus({ preventScroll: true });
    }
  });
  let drag;
  surface.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("button,a,input,[data-space-card]")) return;
    drag = { x: e.clientX, angle: +turn.value };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointermove", (e) => {
    if (drag && surface.hasPointerCapture(e.pointerId)) rotate(drag.angle + (e.clientX - drag.x) * 0.45);
  });
  surface.addEventListener("pointerup", (e) => {
    if (drag && Math.abs(drag.x - e.clientX) < 4 && selected) select(null);
    drag = null;
  });
  surface.addEventListener("pointercancel", () => (drag = null));
  new ResizeObserver(render).observe(surface);
  render();
  return () => {
    if (nodes.get(selected)?.el.classList.contains("paper-constellation-node-filtered")) select(null);
    else render();
  };
}
