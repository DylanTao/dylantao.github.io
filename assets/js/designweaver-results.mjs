// Radio buttons own the two lasting selections, including without JavaScript.
// Previewing a prompt never changes which chair is checked.
const strips = new Map();
for (const strip of document.querySelectorAll(".dw-results__strip")) {
  let preview;
  function clear() {
    preview?.removeAttribute("data-preview");
    strip.removeAttribute("data-preview");
    preview = null;
  }
  for (const choice of strip.querySelectorAll(".dw-results__pick")) {
    function show() {
      clear();
      if (choice.checked) return;
      preview = choice;
      preview.setAttribute("data-preview", "");
      strip.setAttribute("data-preview", "");
    }
    choice.labels[0].addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") show();
    });
    choice.addEventListener("focus", show);
  }
  // Keep the preview readable when the pointer moves from photo to text.
  strip.addEventListener("pointerleave", clear);
  strip.addEventListener("focusout", (event) => {
    // Keep a preview's link alive between pointerdown and click.
    if (!strip.contains(event.relatedTarget)) clear();
  });
  strip.addEventListener("change", clear);
  strips.set(strip, clear);
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") strips.forEach((clear) => clear());
});

// Only deliberate links change history. Previews and radio choices stay local.
function follow(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target?.matches(".dw-results__chair")) return;
  strips.get(target.closest(".dw-results__strip"))?.();
  target.control.checked = true;
}
follow(location.hash);
window.addEventListener("hashchange", () => follow(location.hash));
// Following the same fragment twice does not fire hashchange.
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="#chair-p"]');
  if (!link) return;
  const back = document.querySelector(".dw-results__return");
  if (back) back.hidden = !link.closest("#boundaries-heading");
  follow(link.hash);
});

// The inset and the outline use one rectangle in the published figure.
// Keep the original picture, its alternative text and the pointer lens.
const guide = document.querySelector(".dw-inspect");
if (guide) {
  const figure = guide.parentElement.querySelector("figure");
  const image = figure.querySelector("img");
  const buttons = [...guide.querySelectorAll("button")];
  const detail = guide.querySelector(".dw-inspect__detail");
  const notes = detail.querySelectorAll("p");
  const crop = detail.querySelector(".dw-inspect__crop");
  const context = crop.getContext("2d");
  const outline = document.createElement("span");
  outline.className = "dw-inspect__outline";
  outline.hidden = true;
  figure.append(outline);
  const tiles = new Map();
  function refresh() {
    if (detail.hidden) return;
    const selected = guide.querySelector('[aria-pressed="true"]');
    const tile = tiles.get(selected);
    // A late response after switching panels must never replace a different crop.
    if (tile?.naturalWidth) context.drawImage(tile, 0, 0, crop.width, crop.height);
    else if (image.naturalWidth) {
      const [x, y, w, h] = selected.dataset.crop.split(" ").map(Number);
      context.drawImage(image, (-x * crop.width) / w, (-y * crop.height) / h, (100 * crop.width) / w, (100 * crop.height) / h);
    }
  }
  image.addEventListener("load", refresh);
  function inspect(button) {
    buttons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    const index = buttons.indexOf(button);
    detail.hidden = outline.hidden = !index;
    if (!index) return;
    const [x, y, w, h] = button.dataset.crop.split(" ").map(Number);
    Object.assign(outline.style, { left: x + "%", top: y + "%", width: w + "%", height: h + "%" });
    // Use the decoded preview while the requested detail loads. Leave the
    // page's responsive image and the full-resolution link alone.
    crop.width = 984;
    crop.height = Math.round((crop.width * image.getAttribute("height") * h) / (image.getAttribute("width") * w));
    if (!tiles.has(button)) {
      const tile = new Image();
      tiles.set(button, tile);
      tile.onload = refresh;
      tile.src = new URL(`../img/project_pics/designweaver/interface-${button.dataset.tile}.webp`, import.meta.url);
    }
    refresh();
    notes.forEach((note, i) => (note.hidden = i !== index - 1));
  }
  for (const button of buttons) button.addEventListener("click", () => inspect(button));
  guide.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || detail.hidden) return;
    inspect(buttons[0]);
    buttons[0].focus({ preventScroll: true });
  });
  if (context) guide.hidden = false;
}
