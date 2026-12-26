// Keep the numbered figures and all three maps available without scripting.
// With scripting, one shared view follows the histograms until a reader pins it.
const map = document.querySelector(".dw-map");
const plate = document.querySelector(".dw-plot--iterations");
if (map && plate) {
  const switcher = map.querySelector(".dw-map__switch");
  const choices = [...switcher.querySelectorAll("button")];
  const rows = [...map.querySelectorAll(".dw-map__row")];
  const status = map.querySelector(".dw-map__status");
  const triggers = [];
  let pinned = null;

  function preview(metric) {
    const current = pinned || metric;
    map.dataset.current = current;
    for (const row of rows) row.inert = row.id !== "map-" + current;
    for (const button of triggers) {
      button.toggleAttribute("data-current", button.dataset.map === current);
      button.setAttribute("aria-pressed", String(button.dataset.map === pinned));
    }
  }

  function pin(metric) {
    pinned = pinned === metric ? null : metric;
    preview(metric);
    status.textContent = pinned ? choices.find((b) => b.dataset.map === pinned).textContent + " pinned" : "";
  }

  for (const choice of choices) {
    const metric = choice.dataset.map;
    const plot = plate.querySelector("#dw-" + metric);
    const link = plot.querySelector(".dw-plate__original");
    const button = document.createElement("button");
    button.type = "button";
    button.className = link.className;
    button.dataset.map = metric;
    button.dataset.original = link.dataset.original;
    const name = plot.querySelector("strong").textContent;
    button.setAttribute("aria-label", "Pin " + name.toLowerCase() + " heatmap. " + link.getAttribute("aria-label").split(". ").slice(1).join(". "));
    button.append(...link.childNodes);
    link.replaceWith(button);
    // Retain a direct link to the full image beside its corresponding map.
    link.className = "dw-map__original";
    link.textContent = "Histogram " + link.dataset.original;
    link.removeAttribute("data-original");
    map.querySelector("#map-" + metric + " .dw-map__text").append(" · ", link);
    for (const trigger of [choice, button]) {
      triggers.push(trigger);
      trigger.setAttribute("aria-controls", "map-" + metric);
      trigger.addEventListener("focus", () => preview(metric));
      trigger.addEventListener("click", () => {
        pin(metric);
        if (trigger === button && pinned && map.getBoundingClientRect().top > innerHeight - 150) {
          map.scrollIntoView({ block: "center" });
        }
      });
    }
    for (const target of [plot, choice]) {
      target.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") preview(metric);
      });
    }
  }
  preview("image");
  switcher.hidden = false;
  const hint = plate.querySelector("[data-dw-hint]");
  if (matchMedia("(hover: none)").matches) hint.textContent = "Tap a plot to pin its heatmap. Tap again to release.";
  hint.hidden = false;

  // The maps contain pixels, not raw cell values. Mark the same relative
  // pair of rounds in each without inventing an interpolated readout.
  const controls = map.querySelector(".dw-map__controls");
  const pairs = controls.querySelectorAll("button");
  let selected = null;
  function show(x, y) {
    map.style.setProperty("--x", x + "%");
    map.style.setProperty("--y", y + "%");
    map.toggleAttribute("data-highlight", true);
  }
  function restore() {
    if (selected) show(selected.dataset.x, selected.dataset.y);
    else map.removeAttribute("data-highlight");
  }
  function select(choice) {
    selected = selected === choice ? null : choice;
    pairs.forEach((button) => button.setAttribute("aria-pressed", String(button === selected)));
    restore();
  }
  controls.hidden = false;
  pairs.forEach((button) => button.addEventListener("click", () => select(button)));
  for (const group of [plate, map]) {
    group.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (map.hasAttribute("data-highlight")) select(null);
      else if (pinned) pin(pinned);
    });
  }
  for (const panel of map.querySelectorAll(".dw-map__window")) {
    const inspect = (event) => {
      const { left, top, width, height } = panel.getBoundingClientRect();
      show(((event.clientX - left) * 100) / width, ((event.clientY - top) * 100) / height);
    };
    panel.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse") inspect(event);
    });
    panel.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") restore();
    });
    panel.addEventListener("click", (event) => {
      if (event.pointerType !== "mouse") {
        select(null);
        inspect(event);
      }
    });
  }
}
