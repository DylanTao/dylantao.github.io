// The "Find your way" map: the house as a visitor first sees it, from the sea, drawn as a doll's house.
//
//   node bin/build_home_map.mjs           writes _includes/home/world_map.liquid
//   node bin/build_home_map.mjs --check   fails if that partial is not what the data gives today
//
// Everything that says where a room or a place is comes from the house's own data, read fresh each run:
// the rooms and their models (assets/models/home/manifest.json `rooms`, each room's .glb bounds), the
// places (`walk.places`, with their `bounds` where they have them), the two views (`views`), and the
// terrace's seaward edge (`terrace.region`). What a script cannot judge (the names of the levels, the
// menu's wording, plain lines for places the routine never visits, the cliff's outline) is in
// bin/home-map-finish.json. The routine (`weekday`, `activities`) supplies what Sirui does in a room.
//
// The drawing: the x axis is the house seen from the sea (north on the left, south on the right; the
// scene's +x is north and the sea is -z), the rows are levels from the clifftop down, and the last row
// is what stands in front of the glass. A room's cell spans its model's width; a place's spans its
// bounds; rooms that sit behind one another on a level are nudged apart along the row (least squares,
// order kept), never stacked. The map is HTML buttons over one SVG of hairlines, so every cell is a real
// button and the drawing reflows with the sheet.
//
// At run time assets/js/home-scene/world-menu.mjs (kept short: it counts against the first-scene budget)
// keeps the map current: the place on view is filled (aria-pressed, from the controller), Sirui is a dot
// in his room, and the caption says what he is doing, or, while a cell is hovered or focused, that
// place's plain line and whether Walk starts there. Arrow keys follow data-map-left/right/up/down. It
// also folds the page's Style slider (mountStyleSlider, assets/js/site-media.mjs) into "Drawn as", and
// gives each context button of the bar (Dive, Ride lift, Roll ladder) a one-time reason in the hint.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OUTPUT = "_includes/home/world_map.liquid";

// Drawn geometry, in the SVG's units: x runs 0..1000 across the map's width, y is pixels.
export const GEOMETRY = { width: 1000, top: 8, row: 52, cell: 44, pad: 24, gap: 8, minCell: 96, maxCell: 132, sea: 216, height: 224 };

// ---- Reading the house ------------------------------------------------------------------------

// World-space bounds of a glTF binary's meshes (accessor min/max through each node's transform).
export function glbBounds(bytes) {
  const length = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + length).toString("utf8"));
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  const multiply = (a, b) => {
    const out = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return out;
  };
  const local = (node) => {
    if (node.matrix) return node.matrix;
    const [x, y, z, w] = node.rotation || [0, 0, 0, 1];
    const [sx, sy, sz] = node.scale || [1, 1, 1];
    const [tx, ty, tz] = node.translation || [0, 0, 0];
    return [
      (1 - 2 * (y * y + z * z)) * sx,
      2 * (x * y + z * w) * sx,
      2 * (x * z - y * w) * sx,
      0,
      2 * (x * y - z * w) * sy,
      (1 - 2 * (x * x + z * z)) * sy,
      2 * (y * z + x * w) * sy,
      0,
      2 * (x * z + y * w) * sz,
      2 * (y * z - x * w) * sz,
      (1 - 2 * (x * x + y * y)) * sz,
      0,
      tx,
      ty,
      tz,
      1,
    ];
  };
  const visit = (index, parent) => {
    const node = json.nodes[index];
    const matrix = multiply(parent, local(node));
    if (node.mesh != null)
      for (const primitive of json.meshes[node.mesh].primitives) {
        const accessor = json.accessors[primitive.attributes.POSITION];
        for (let corner = 0; corner < 8; corner++) {
          const v = [0, 1, 2].map((axis) => (corner & (1 << axis) ? accessor.max[axis] : accessor.min[axis]));
          for (let r = 0; r < 3; r++) {
            const value = matrix[r] * v[0] + matrix[4 + r] * v[1] + matrix[8 + r] * v[2] + matrix[12 + r];
            min[r] = Math.min(min[r], value);
            max[r] = Math.max(max[r], value);
          }
        }
      }
    for (const child of node.children || []) visit(child, matrix);
  };
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const index of json.scenes[json.scene || 0].nodes) visit(index, identity);
  return { min, max };
}

const inside = (a, b) => [0, 1, 2].every((axis) => a.min[axis] >= b.min[axis] - 0.05 && a.max[axis] <= b.max[axis] + 0.05);

// Every destination of the menu, in the house's own words: rooms, places and views.
export function destinationsOf(manifest, finish, roomBounds) {
  const labels = finish.labels || {};
  const places = manifest.walk?.places || {};
  const roomIds = new Set(manifest.rooms.map((room) => room.id));
  const list = [];
  for (const room of manifest.rooms) {
    const bounds = roomBounds[room.id];
    list.push({
      id: room.id,
      kind: "room",
      label: labels[room.id] || room.label,
      floor: room.floor ?? bounds?.min[1] ?? 0,
      center: room.target,
      bounds,
    });
  }
  // A place without bounds of its own takes the lit region of the same name when it stands inside it
  // (the ocean baths, the listening bar); the clifftop's "garden" region is not the workout garden.
  const groups = manifest.installationReceivers?.groups || {};
  const contains = (box, point) =>
    box && !Array.isArray(box) && [0, 1, 2].every((axis) => point[axis] >= box.min[axis] && point[axis] <= box.max[axis]);
  for (const [id, place] of Object.entries(places)) {
    if (roomIds.has(id)) continue;
    const bounds = place.bounds || (contains(groups[id], place.position) ? groups[id] : null);
    list.push({
      id,
      kind: "place",
      label: labels[id] || place.label,
      floor: place.position[1],
      center: bounds ? bounds.min.map((v, i) => (v + bounds.max[i]) / 2) : place.position,
      bounds,
    });
  }
  for (const [id, view] of Object.entries(manifest.views || {})) {
    const source = finish.extentFrom?.[id] && manifest[finish.extentFrom[id]];
    let bounds = null;
    if (source?.center && source?.size) {
      const half = [source.size[0] / 2, 0, source.size[1] / 2];
      bounds = {
        min: [source.center[0] - half[0], source.center[1], source.center[2] - half[2]],
        max: [source.center[0] + half[0], source.center[1], source.center[2] + half[2]],
      };
    }
    list.push({ id, kind: "view", label: labels[id] || id, floor: view.target[1], center: bounds ? source.center : view.target, bounds });
  }
  return list;
}

// ---- Laying it out ------------------------------------------------------------------------------

// Least-squares placement of intervals along a line, order kept, no overlap, inside [lo, hi]: centres
// as near the wanted ones as the widths allow. Pool-adjacent-violators on the centres less the running
// widths gives the unbounded answer; for one common box, clipping that answer is still the best one.
export function packRow(items, gap, lo = -Infinity, hi = Infinity) {
  const offsets = [];
  let run = 0;
  items.forEach((item, i) => {
    if (i) run += items[i - 1].width / 2 + gap + item.width / 2;
    offsets.push(run);
  });
  const blocks = [];
  items.forEach((item, i) => {
    blocks.push({ sum: item.want - offsets[i], count: 1 });
    while (blocks.length > 1 && blocks.at(-2).sum / blocks.at(-2).count > blocks.at(-1).sum / blocks.at(-1).count) {
      const last = blocks.pop();
      blocks.at(-1).sum += last.sum;
      blocks.at(-1).count += last.count;
    }
  });
  const shifts = [];
  for (const block of blocks) for (let k = 0; k < block.count; k++) shifts.push(block.sum / block.count);
  const first = items.length ? lo + items[0].width / 2 : 0;
  const last = items.length ? hi - items.at(-1).width / 2 - offsets.at(-1) : 0;
  return items.map((item, i) => ({ ...item, at: Math.min(Math.max(shifts[i], first), Math.max(first, last)) + offsets[i] }));
}

// A monotone map from true positions to drawn ones, through the points one level was given.
export function warpFrom(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  return (value) => {
    if (!sorted.length) return value;
    if (value <= sorted[0][0]) return sorted[0][1] + (value - sorted[0][0]);
    if (value >= sorted.at(-1)[0]) return sorted.at(-1)[1] + (value - sorted.at(-1)[0]);
    const i = sorted.findIndex((point) => point[0] >= value);
    const [a, b] = [sorted[i - 1], sorted[i]];
    return a[1] + ((value - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1]);
  };
}

export function levelOf(destination, levels, frontZ) {
  const front = levels.find((level) => level.front);
  const depth = destination.bounds ? (destination.bounds.min[2] + destination.bounds.max[2]) / 2 : destination.center[2];
  if (front && destination.floor < front.below && depth < frontZ) return front.id;
  return levels.filter((level) => !level.front).find((level) => destination.floor >= level.from)?.id ?? levels.at(-1).id;
}

// Rooms' own words for what happens in them: the weekday routine from the morning on, each activity once.
export function routineLines(manifest) {
  const order = [...manifest.weekday].sort((a, b) => ((a[0] - 360 + 1440) % 1440) - ((b[0] - 360 + 1440) % 1440));
  const lines = {};
  for (const [, id] of order) {
    const activity = manifest.activities[id];
    if (!activity) continue;
    const list = (lines[activity.room] ||= []);
    const words = activity.label.charAt(0).toLowerCase() + activity.label.slice(1);
    if (!list.includes(words)) list.push(words);
  }
  const join = (words) => (words.length < 2 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);
  const sentence = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  return Object.fromEntries(Object.entries(lines).map(([room, words]) => [room, sentence(join(words))]));
}

export function layoutMap(manifest, finish, roomBounds) {
  const G = GEOMETRY;
  const levels = finish.levels;
  const frontZ = manifest.terrace?.region?.max?.[2] ?? 0;
  const all = destinationsOf(manifest, finish, roomBounds);
  const overview = all.find((d) => d.id === "overview");
  const drawn = all.filter((d) => d !== overview);
  // A place whose box lies inside a room's box is cut out of the room (the tea garden is in the
  // kitchen's model, below its floor), so the room's cell spans only what is left.
  for (const room of drawn.filter((d) => d.kind === "room" && d.bounds)) {
    const cut = drawn.filter((d) => d.kind !== "room" && d.bounds && inside(d.bounds, room.bounds));
    let [lo, hi] = [room.bounds.min[0], room.bounds.max[0]];
    for (const place of cut) {
      if (place.bounds.min[0] - lo < hi - place.bounds.max[0]) lo = Math.max(lo, place.bounds.max[0]);
      else hi = Math.min(hi, place.bounds.min[0]);
    }
    room.span = [lo, hi];
  }
  for (const d of drawn) {
    d.level = levelOf(d, levels, frontZ);
    // Seen from the sea, north (+x) is on the left: the map's coordinate is -x.
    if (d.span) d.extent = [-d.span[1], -d.span[0]];
    else if (d.bounds) d.extent = [-d.bounds.max[0], -d.bounds.min[0]];
    else d.extent = [-d.center[0], -d.center[0]];
  }
  // One scale for the whole house: its true width across the map. A cell is never narrower than a
  // name needs nor wider than a few names. The fullest level is laid out first, as near the truth as
  // its cells allow; the others follow the same stretch of the axis, so what is above a room stays
  // above it.
  const lo = Math.min(...drawn.map((d) => d.extent[0])),
    hi = Math.max(...drawn.map((d) => d.extent[1]));
  const scale = (G.width - 2 * G.pad) / (hi - lo);
  const unit = (s) => G.pad + (s - lo) * scale;
  // On a level with room to spare every cell is at least a few names wide; on the fullest one, the
  // cells share the width evenly at least, so the narrowest name decides where the sheet becomes a list.
  const room = G.width - 2 * G.pad;
  const rowItems = levels.map((level) => {
    const own = drawn.filter((d) => d.level === level.id);
    const least = Math.min(G.maxCell, Math.max(G.minCell, (room - G.gap * (own.length - 1)) / Math.max(1, own.length)));
    return own
      .map((d) => ({
        d,
        truth: unit((d.extent[0] + d.extent[1]) / 2),
        width: Math.min(G.maxCell, Math.max(least, (d.extent[1] - d.extent[0]) * scale)),
      }))
      .sort((a, b) => a.truth - b.truth || a.d.id.localeCompare(b.d.id));
  });
  const fill = (items) => items.reduce((sum, item) => sum + item.width + G.gap, -G.gap);
  // A level whose cells cannot all stand at their own width gives up the width above a name's first.
  for (const items of rowItems) {
    const over = fill(items) - room;
    const spare = items.reduce((sum, item) => sum + item.width - G.minCell, 0);
    if (over > 0 && spare > 0) for (const item of items) item.width -= (item.width - G.minCell) * Math.min(1, over / spare);
  }
  const fullest = rowItems.reduce((best, items, i) => (fill(items) > fill(rowItems[best]) ? i : best), 0);
  const place = (items, warp) =>
    packRow(
      items.map((item) => ({ ...item, want: warp(item.truth) })),
      G.gap,
      G.pad,
      G.width - G.pad
    );
  const placed = [];
  placed[fullest] = place(rowItems[fullest], (v) => v);
  const warp = warpFrom(placed[fullest].map((item) => [item.truth, item.at]));
  rowItems.forEach((items, i) => {
    if (i !== fullest) placed[i] = place(items, warp);
  });
  const lines = { ...routineLines(manifest), ...(finish.lines || {}) };
  const walkPlaces = manifest.walk?.places || {};
  const cells = [];
  placed.forEach((items, r) => {
    items.forEach((item, i) => {
      cells.push({
        id: item.d.id,
        label: item.d.label,
        kind: item.d.kind,
        level: levels[r].id,
        row: r,
        index: i,
        x: +(item.at - item.width / 2).toFixed(1),
        w: +item.width.toFixed(1),
        y: G.top + r * G.row,
        line: lines[item.d.id] || "",
        walk: true,
        outdoor: item.d.kind !== "room",
        truth: +item.truth.toFixed(1),
      });
    });
  });
  // Whole home stands at the clifftop's north end, as the map's own title.
  if (overview) {
    const top = Math.max(
      0,
      placed.findIndex((items) => items.length)
    );
    const taken = cells.filter((cell) => cell.row === top).reduce((lo, cell) => Math.min(lo, cell.x), G.width);
    const w = Math.min(G.maxCell, taken - G.pad - G.gap);
    cells.push({
      id: "overview",
      label: overview.label,
      kind: "view",
      level: levels[top].id,
      row: top,
      index: -1,
      x: G.pad,
      w: +Math.max(G.minCell, w).toFixed(1),
      y: G.top + top * G.row,
      line: lines.overview || "",
      walk: false,
      outdoor: false,
      whole: true,
    });
  }
  // Reading order and tab order: levels from the top, north to south along each.
  cells.sort((a, b) => a.row - b.row || a.x - b.x);
  for (const cell of cells) cell.walk = cell.walk && (cell.kind !== "place" || Boolean(walkPlaces[cell.id]));
  return { cells: withNeighbours(cells), levels: levels.map((level, r) => ({ ...level, y: G.top + r * G.row })), scale };
}

// Arrow keys: left and right along a level; up and down to the cell on the next level whose middle is
// nearest, skipping empty levels.
export function withNeighbours(cells) {
  const rows = [...new Set(cells.map((cell) => cell.row))].sort((a, b) => a - b);
  const byRow = new Map(rows.map((row) => [row, cells.filter((cell) => cell.row === row).sort((a, b) => a.x - b.x)]));
  const mid = (cell) => cell.x + cell.w / 2;
  const nearest = (list, cell) => list.reduce((best, other) => (Math.abs(mid(other) - mid(cell)) < Math.abs(mid(best) - mid(cell)) ? other : best));
  return cells.map((cell) => {
    const row = byRow.get(cell.row);
    const i = row.indexOf(cell);
    const r = rows.indexOf(cell.row);
    return {
      ...cell,
      left: row[i - 1]?.id ?? null,
      right: row[i + 1]?.id ?? null,
      up: r > 0 ? nearest(byRow.get(rows[r - 1]), cell).id : null,
      down: r < rows.length - 1 ? nearest(byRow.get(rows[r + 1]), cell).id : null,
    };
  });
}

// ---- Drawing it ---------------------------------------------------------------------------------

const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pct = (value) => `${+((value / GEOMETRY.width) * 100).toFixed(2)}%`;

export function renderMap(layout, finish) {
  const G = GEOMETRY;
  const { cells, levels } = layout;
  const ground = G.top + G.row - (G.row - G.cell) / 2;
  const entrance = cells.find((cell) => cell.id === "entrance");
  const hall = cells.find((cell) => cell.id === "arrival-hall");
  const svg = [];
  // The cliff: the ground line under the clifftop, the rock falling to the water at each end.
  const north = finish.cliff.north.map(([x, y]) => `${x},${y}`).join(" ");
  const south = finish.cliff.south.map(([x, y]) => `${x},${y}`).join(" ");
  const gapAt = entrance ? [entrance.x - 4, entrance.x + entrance.w + 4] : null;
  svg.push(`<polyline class="home-world-map-rock" points="${north}"/>`, `<polyline class="home-world-map-rock" points="${south}"/>`);
  if (gapAt) {
    svg.push(`<line class="home-world-map-ground" x1="0" y1="${ground}" x2="${gapAt[0].toFixed(1)}" y2="${ground}"/>`);
    svg.push(`<line class="home-world-map-ground" x1="${gapAt[1].toFixed(1)}" y1="${ground}" x2="1000" y2="${ground}"/>`);
  } else svg.push(`<line class="home-world-map-ground" x1="0" y1="${ground}" x2="1000" y2="${ground}"/>`);
  // Levels, faintly ruled.
  for (const level of levels.slice(2))
    svg.push(`<line class="home-world-map-rule" x1="0" y1="${level.y - (G.row - G.cell) / 2}" x2="1000" y2="${level.y - (G.row - G.cell) / 2}"/>`);
  // The stair from the clifftop entrance down to the arrival hall, drawn behind the cells it passes.
  if (entrance && hall) {
    const x0 = entrance.x + entrance.w / 2,
      x1 = hall.x + hall.w / 2,
      y0 = entrance.y + G.cell,
      y1 = hall.y;
    const steps = 6,
      points = [];
    for (let s = 0; s <= steps; s++) {
      const x = x0 + ((x1 - x0) * s) / steps,
        y = y0 + ((y1 - y0) * s) / steps;
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      if (s < steps) points.push(`${(x0 + ((x1 - x0) * (s + 1)) / steps).toFixed(1)},${y.toFixed(1)}`);
    }
    svg.push(`<polyline class="home-world-map-stair" points="${points.join(" ")}"/>`);
  }
  // The water, with two small swells.
  svg.push(`<path class="home-world-map-sea" d="M0 ${G.sea} H1000 M380 ${G.sea + 5} q10 -3 20 0 t20 0 M560 ${G.sea + 5} q10 -3 20 0 t20 0"/>`);
  // The locator (narrow sheets): each cell as a rectangle, lit by the controller.
  for (const cell of cells)
    if (!cell.whole)
      svg.push(
        `<rect class="home-world-map-box" data-map-box="${cell.id}" x="${cell.x}" y="${cell.y}" width="${cell.w}" height="${G.cell}" rx="3"/>`
      );

  const out = [];
  out.push(
    `{%- comment -%} Generated by bin/build_home_map.mjs from assets/models/home/manifest.json and bin/home-map-finish.json. Do not edit: run node bin/build_home_map.mjs. {%- endcomment -%}`
  );
  out.push(`<div class="home-world-map" data-world-map>`);
  out.push(`<div class="home-world-locator" data-world-locations>`);
  out.push(`<p><span data-map-view-label>Viewing</span><strong data-map-view></strong></p>`);
  out.push(
    `<svg class="home-world-map-drawing" viewBox="0 0 ${G.width} ${G.height}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${svg.join("")}</svg>`
  );
  out.push(`<p><span>Sirui</span><strong data-map-occupied></strong></p>`);
  out.push(`</div>`);
  out.push(`<div class="home-world-map-levels" data-world-destinations>`);
  levels.forEach((level, r) => {
    const own = cells.filter((cell) => cell.row === r);
    if (!own.length) return;
    out.push(`<div class="home-world-map-level" role="group" aria-labelledby="home-world-map-level-${level.id}">`);
    out.push(`<p class="home-world-map-level-name" id="home-world-map-level-${level.id}">${escape(level.name)}</p>`);
    for (const cell of own) {
      const attributes = [
        `type="button"`,
        `class="home-world-map-cell${cell.whole ? " is-whole" : ""}${cell.outdoor ? " is-outdoor" : ""}"`,
        `data-world-destination="${cell.id}"`,
        `aria-pressed="false"`,
        `aria-describedby="home-world-map-line-${cell.id}"`,
        cell.left && `data-map-left="${cell.left}"`,
        cell.right && `data-map-right="${cell.right}"`,
        cell.up && `data-map-up="${cell.up}"`,
        cell.down && `data-map-down="${cell.down}"`,
        `style="--x: ${pct(cell.x)}; --w: ${pct(cell.w)}; --r: ${cell.row}"`,
        cell.id === "arrival-hall" ? "hidden" : "",
      ].filter(Boolean);
      out.push(`<button ${attributes.join(" ")}><span class="home-world-map-name">${escape(cell.label)}</span></button>`);
    }
    out.push(`</div>`);
  });
  out.push(`</div>`);
  // One plain line per cell, for its description and for the caption under the map.
  out.push(`<div hidden>`);
  for (const cell of cells) {
    const walk = cell.walk ? " In full screen, Walk starts here." : "";
    const stop = /[.…!?]$/.test(cell.line) ? "" : ".";
    out.push(`<span id="home-world-map-line-${cell.id}" data-map-walk="${cell.walk}">${escape(cell.line)}${stop}${walk}</span>`);
  }
  out.push(`</div>`);
  out.push(`</div>`);
  return out.join("\n") + "\n";
}

// ---- Running it ---------------------------------------------------------------------------------

export function loadHouse(root = ROOT) {
  const manifest = JSON.parse(readFileSync(path.join(root, "assets/models/home/manifest.json"), "utf8"));
  const finish = JSON.parse(readFileSync(path.join(root, "bin/home-map-finish.json"), "utf8"));
  const roomBounds = Object.fromEntries(
    manifest.rooms.map((room) => [room.id, glbBounds(readFileSync(path.join(root, "assets/models/home", room.file)))])
  );
  return { manifest, finish, roomBounds };
}

export function buildMap(root = ROOT) {
  const { manifest, finish, roomBounds } = loadHouse(root);
  const layout = layoutMap(manifest, finish, roomBounds);
  return { layout, partial: renderMap(layout, finish) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { layout, partial } = buildMap();
  const target = path.join(ROOT, OUTPUT);
  if (process.argv.includes("--check")) {
    let current = "";
    try {
      current = readFileSync(target, "utf8").replace(/\r\n/g, "\n");
    } catch {
      /* missing */
    }
    if (current !== partial) {
      console.error(`${OUTPUT} is stale: run node bin/build_home_map.mjs`);
      process.exit(1);
    }
    console.log(`${OUTPUT} matches the house (${layout.cells.length} cells)`);
  } else {
    writeFileSync(target, partial);
    for (const cell of layout.cells)
      console.log(
        `${String(cell.row)} ${cell.level.padEnd(9)} ${cell.id.padEnd(15)} x ${String(cell.x).padStart(6)} w ${String(cell.w).padStart(5)} (true ${cell.truth ?? "-"})`
      );
    console.log(`wrote ${OUTPUT}: ${partial.length} bytes, ${layout.cells.length} cells`);
  }
}
