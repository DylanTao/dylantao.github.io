// The Find your way map, its Drawn as line and the bar's arrivals (W8). Notes: bin/build_home_map.mjs.

const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const REASONS = {
  "data-world-cliff-lift": "The lift connects the beach and the speakeasy",
  "data-world-ladder": "The library ladder is beside you: roll it along the shelves",
};

// The phone lays rooms out in pairs. Read the visible rows only on a key press,
// so hidden rooms, uneven last rows and a change in orientation all count.
function rowNeighbour(cells, from, direction) {
  const origin = from.getBoundingClientRect();
  const vertical = direction === "up" || direction === "down";
  const sign = direction === "up" || direction === "left" ? -1 : 1;
  let next = null,
    distance = Infinity,
    offset = Infinity;
  for (const cell of cells) {
    if (cell === from || cell.hidden || cell.disabled) continue;
    const box = cell.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const x = box.left - origin.left,
      y = box.top - origin.top;
    const ahead = sign * (vertical ? y : x);
    const across = Math.abs(vertical ? x : y);
    if (ahead < 1 || (!vertical && across >= 1)) continue;
    if (ahead < distance || (ahead === distance && across < offset)) {
      next = cell;
      distance = ahead;
      offset = across;
    }
  }
  return next;
}

function bindPanelPlacement(ui, stage, listen) {
  const places = ui.querySelector("[data-world-places]");
  const lab = ui.querySelector("[data-world-lab]");
  function fitPanel(opened) {
    const panel = places.open ? places : lab;
    if (!panel.open || (opened && opened !== panel)) return;
    const isMap = panel === places;
    const sheet = panel.querySelector(isMap ? "nav" : ".home-world-panel");
    if (stage.classList.contains("is-world-immersive")) {
      if (!isMap) return;
      places.dataset.placement = "above";
      sheet.style.maxHeight = `${Math.max(44, Math.min(window.innerHeight * 0.65, ui.getBoundingClientRect().top - 12))}px`;
      return;
    }

    const desk = stage.querySelector("[data-home-desk-scene]").getBoundingClientRect();
    const header = document.getElementById("navbar")?.getBoundingClientRect();
    const inset = Math.max(0, header?.bottom || 0) + 6;
    const bottom = window.innerHeight - 10;
    if (isMap) {
      const copy = stage.closest(".home-hero").querySelector(".home-hero-copy").getBoundingClientRect();
      const bar = ui.getBoundingClientRect();
      places.dataset.placement = "below";
      sheet.style.setProperty("--map-span", `${Math.max(bar.width, bar.right - copy.left)}px`);
      sheet.style.setProperty("--map-gap", `${Math.max(0, copy.bottom - bar.bottom)}px`);
    } else if (opened) sheet.scrollTop = 0;
    const top = sheet.getBoundingClientRect().top;
    const available = Math.max(112, Math.floor(bottom - inset - (top - desk.top)));
    if (isMap) sheet.style.maxHeight = `min(var(--room-tray), ${available}px)`;
    else sheet.style.setProperty("--lab-height", `${available}px`);

    // Move only as far as necessary on opening. On short screens the picture
    // shrinks, so it sometimes needs to come back down from behind the header.
    if (opened) {
      const shift = Math.max(Math.min(0, desk.top - inset), sheet.getBoundingClientRect().bottom - bottom);
      if (shift) window.scrollBy({ top: shift, behavior: "instant" });
    } else if (panel.contains(document.activeElement)) {
      const focus = document.activeElement.getBoundingClientRect();
      if (focus.top < inset || focus.bottom > bottom) document.activeElement.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }

  // Fit a panel in the step that opens it. The toggle event comes a task later, and the page was drawn
  // in between: the map flashed up too narrow, or where it last stood.
  const openings = new MutationObserver((changes) => changes.forEach(({ target }) => fitPanel(target)));
  for (const panel of [places, lab]) openings.observe(panel, { attributes: true, attributeFilter: ["open"] });
  listen(window, "resize", () => fitPanel());
  return openings;
}

export function bindWorldMenu(ui, { stage, listen, hint }) {
  const openings = bindPanelPlacement(ui, stage, listen);
  const map = ui.querySelector("[data-world-map]");
  const crafts = ui.querySelectorAll("[data-world-craft]");
  const caption = ui.querySelector("[data-world-map-caption]");
  const cells = map ? [...map.querySelectorAll("[data-world-destination]")] : [];
  const cellOf = new Map(cells.map((cell) => [cell.dataset.worldDestination, cell]));
  const boxes = map ? new Map([...map.querySelectorAll("[data-map-box]")].map((box) => [box.dataset.mapBox, box])) : new Map();
  const locations = map?.querySelector("[data-world-locations]");
  const viewedName = locations?.querySelector("[data-map-view]");
  const occupiedName = locations?.querySelector("[data-map-occupied]");
  const viewLabel = locations?.querySelector("[data-map-view-label]");
  const dot = document.createElement("span");
  dot.className = "home-world-map-sirui";
  dot.setAttribute("aria-hidden", "true");
  let rest = "",
    viewed = null,
    sirui = null;

  const nameOf = (cell) => cell.querySelector(".home-world-map-name")?.textContent.trim() || cell.textContent.trim();
  const lineOf = (cell) => document.getElementById(cell.getAttribute("aria-describedby"))?.textContent.trim() || "";
  function say(cell) {
    if (!caption) return;
    const text = cell ? `${nameOf(cell)} · ${lineOf(cell)}` : rest;
    if (caption.textContent !== text) caption.textContent = text;
    caption.toggleAttribute("data-describing", Boolean(cell));
  }
  const focusedCell = () => (map?.contains(document.activeElement) ? document.activeElement.closest("[data-world-destination]") : null);

  if (map) {
    listen(map, "pointerover", (event) => {
      const cell = event.target.closest?.("[data-world-destination]");
      if (cell) say(cell);
    });
    listen(map, "pointerleave", () => say(focusedCell()));
    listen(map, "focusin", (event) => say(event.target.closest?.("[data-world-destination]")));
    listen(map, "focusout", (event) => {
      if (!map.contains(event.relatedTarget)) say(null);
    });
    // Arrows step over hidden or disabled neighbours.
    listen(map, "keydown", (event) => {
      const direction = KEYS[event.key];
      const from = event.target.closest?.("[data-world-destination]");
      if (!direction || !from || event.altKey || event.ctrlKey || event.metaKey) return;
      let next = from;
      if (getComputedStyle(from).getPropertyValue("--room-order").trim() === "rows") {
        next = rowNeighbour(cells, from, direction);
      } else {
        for (let guard = 0; guard < cells.length; guard++) {
          const id = next.dataset[`map${direction[0].toUpperCase()}${direction.slice(1)}`];
          next = id && cellOf.get(id);
          if (!next || (!next.hidden && !next.disabled)) break;
        }
      }
      event.preventDefault();
      event.stopPropagation();
      if (next && next !== from) {
        next.focus({ preventScroll: true });
        // Arrow keys follow the house across levels, even when the list is taller than the sheet.
        const sheet = map.closest("nav");
        const bounds = sheet.getBoundingClientRect();
        const top = Math.max(bounds.top, locations?.getBoundingClientRect().bottom || 0);
        const rect = next.getBoundingClientRect();
        if (rect.top < top + 4) sheet.scrollTop += rect.top - top - 4;
        else if (rect.bottom > bounds.bottom - 4) sheet.scrollTop += rect.bottom - bounds.bottom + 4;
      }
    });
  }

  const rooms = ui.querySelector("[data-world-places]");
  const drawn = ui.querySelector("[data-world-drawn]");
  const picker = drawn?.querySelector("[data-look-picker]");
  const pickerOpen = () => rooms.open && !picker.hidden;
  const drawnName = drawn?.querySelector("[data-art-name]");
  let slider = null,
    mounting = null,
    disposed = false;
  const art = () => window.siteArt;
  const lookName = (id) => art()?.worlds.find((world) => world.id === id)?.name;
  function showLook(id = art()?.look) {
    const name = lookName(id);
    if (name && drawnName && drawnName.textContent !== name) drawnName.textContent = name;
    // The native toggle event can arrive after a same-task look change.
    if (!pickerOpen()) slider?.setOpen(false);
    slider?.show(id);
  }
  function mountSlider() {
    if (mounting || !drawn) return mounting;
    // The page's own module URL: one instance.
    const script = document.querySelector('script[type="module"][src*="/assets/js/site-media.mjs"]');
    if (!script || !art()) return (mounting = Promise.resolve(null));
    mounting = import(script.src)
      .then(({ mountStyleSlider }) => {
        if (disposed) return null;
        slider = mountStyleSlider(drawn);
        slider.show(art().look);
        slider.setOpen(pickerOpen());
        return slider;
      })
      .catch(() => null);
    return mounting;
  }
  const toggle = drawn?.querySelector("[data-world-drawn-toggle]");
  if (toggle && picker) {
    listen(rooms, "toggle", () => slider?.setOpen(pickerOpen()));
    listen(toggle, "click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      picker.hidden = !open;
      if (open)
        mountSlider().then(() => {
          if (pickerOpen()) slider?.slider.focus({ preventScroll: true });
        });
      slider?.setOpen(pickerOpen());
    });
    listen(toggle, "pointerenter", mountSlider);
    listen(window, "siteArtChange", (event) => showLook(event.detail?.look));
    showLook();
  }

  const bar = stage?.querySelector("[data-world-immersive-bar]");
  const told = new Set();
  let watch;
  if (bar && typeof MutationObserver === "function") {
    watch = new MutationObserver((records) => {
      for (const record of records) {
        const button = record.target;
        const key = Object.keys(REASONS).find((name) => button.hasAttribute(name));
        if (!key || button.hidden || told.has(key) || bar.hidden) continue;
        told.add(key);
        hint(REASONS[key], 3600);
      }
    });
    watch.observe(bar, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }

  return {
    dispose() {
      disposed = true;
      openings.disconnect();
      watch?.disconnect();
      dot.remove();
      sirui?.removeAttribute("aria-label");
      for (const box of boxes.values()) box.classList.remove("is-sirui", "is-current");
      slider?.dispose();
      slider = null;
      for (const link of crafts) link.hidden = true;
      toggle?.setAttribute("aria-expanded", "false");
      if (picker) picker.hidden = true;
      ui.querySelector("[data-world-places]").open = false;
    },
    sync({ viewed: nextViewed, room, activity }) {
      if (!map) return;
      const siruiCell = cellOf.get(room === "terrace" ? "outside" : room) || null;
      if (locations && (siruiCell !== sirui || nextViewed !== viewed)) {
        const place = cellOf.get(nextViewed);
        const together = place && place === siruiCell;
        viewLabel.textContent = together ? "With Sirui" : "Viewing";
        viewedName.textContent = place ? nameOf(place) : "";
        occupiedName.textContent = siruiCell ? nameOf(siruiCell) : "";
        occupiedName.parentElement.hidden = !siruiCell || together;
        viewedName.parentElement.hidden = !place;
      }
      if (siruiCell !== sirui) {
        sirui?.removeAttribute("aria-label");
        sirui = siruiCell;
        if (sirui) {
          sirui.setAttribute("aria-label", `${nameOf(sirui)}, Sirui is here`);
          sirui.append(dot);
        } else dot.remove();
        for (const [id, box] of boxes) box.classList.toggle("is-sirui", id === sirui?.dataset.worldDestination);
      }
      if (nextViewed !== viewed) {
        viewed = nextViewed;
        for (const link of crafts) link.hidden = link.dataset.worldCraft !== viewed;
        for (const [id, box] of boxes) box.classList.toggle("is-current", id === viewed);
      }
      const where = sirui ? nameOf(sirui) : "";
      const text = activity ? `Sirui · ${activity}${where ? ` · ${where}` : ""}` : "";
      if (text !== rest) {
        rest = text;
        const hovered = map.querySelector("[data-world-destination]:hover");
        say(focusedCell() || hovered);
      }
    },
    // A keyboard choice keeps the sheet open.
    keyboard: (event) => event.detail === 0,
  };
}
