// Radio buttons own the two lasting selections, including without JavaScript.
// Previewing a prompt never changes which chair is checked.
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
  strip.addEventListener("focusout", clear);
  strip.addEventListener("change", clear);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") clear();
  });
}
