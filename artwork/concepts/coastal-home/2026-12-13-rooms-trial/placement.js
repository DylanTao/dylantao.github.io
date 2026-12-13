function fitPlaces(event) {
  if (!places.open) return;
  const sheet = places.querySelector("nav");
  if (!fullscreen.mode) {
    if (event.type === "scroll") return;
    const hero = places.closest(".home-hero");
    const copy = hero.querySelector(".home-hero-copy").getBoundingClientRect();
    const attached = ui.getBoundingClientRect();
    const desk = hero.querySelector("[data-home-desk-scene]").getBoundingClientRect();
    places.dataset.placement = "below";
    sheet.style.setProperty("--map-span", Math.max(attached.width, attached.right - copy.left) + "px");
    sheet.style.maxHeight = "";
    if (event.type === "toggle") {
      const header = document.getElementById("navbar").getBoundingClientRect();
      const need = sheet.getBoundingClientRect().bottom + 12 - window.innerHeight;
      const inset = Math.max(0, header.bottom) + 5;
      const peek = sheet.getBoundingClientRect().top + 165 - window.innerHeight;
      const shift = Math.max(peek, Math.min(desk.top - inset, Math.max(0, need)));
      if (shift) window.scrollBy({ top: shift, behavior: "instant" });
    }
    return;
  }
  places.dataset.placement = "above";
  const above = ui.getBoundingClientRect().top - 12;
  sheet.style.maxHeight = Math.max(44, Math.min(window.innerHeight * 0.65, above)) + "px";
}
