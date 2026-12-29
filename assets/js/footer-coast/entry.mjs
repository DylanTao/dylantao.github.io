// No renderer or model is fetched until the footer is approaching the viewport.
document.querySelectorAll("[data-footer-coast]").forEach((host) => {
  const guide = host.closest("[data-coast-explorer]")?.querySelector("[data-coast-guide]");
  if (guide) {
    const marker = document.createElement("div");
    marker.className = "coast-place-marker";
    marker.setAttribute("aria-hidden", "true");
    marker.hidden = true;
    host.querySelector(".footer-coast__scene").append(marker);
    guide.querySelectorAll("details").forEach((place) => {
      place.addEventListener("toggle", () => {
        const selected = guide.querySelector("details[open]");
        host.dataset.selectedPlace = selected?.dataset.coastPlace || "";
        host.dispatchEvent(new Event("coast:place"));
      });
    });
  }
  // Match the still to the site theme without starting WebGL or downloading a model.
  const preview = host.querySelector("[data-coast-preview]");
  const syncPreview = () => {
    const root = document.documentElement;
    const selected = root.dataset.themeMode || (root.dataset.theme === "dark" ? "evening" : "noon");
    const theme = ["morning", "noon", "afternoon", "evening"].includes(selected) ? selected : "noon";
    preview?.querySelectorAll("[data-coast-view]").forEach((image) => {
      const attribute = image.tagName === "SOURCE" ? "srcset" : "src";
      const url = `${preview.dataset.coastPreview}${image.dataset.coastView}-${theme}.webp?v=${preview.dataset.coastPreviewVersion}`;
      if (image.getAttribute(attribute) !== url) image.setAttribute(attribute, url);
    });
  };
  syncPreview();
  const themeObserver = new MutationObserver(syncPreview);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme-mode", "data-theme"] });
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) themeObserver.disconnect();
  });
  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    try {
      const [{ mountCoast }, places] = await Promise.all([
        import(host.dataset.coastModule || new URL("./scene.mjs", import.meta.url).href),
        guide && host.dataset.placeModule ? import(host.dataset.placeModule).catch(() => null) : null,
      ]);
      await mountCoast(host, { createPlaceGuide: places?.createPlaceGuide });
    } catch {
      host.dataset.state = "fallback";
    }
  };
  // Something on the page is on its way to the sea (orange-roll.mjs): start before the footer nears.
  host.addEventListener("coast:wake", start, { once: true });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: "450px 0px" }
    );
    observer.observe(host);
  } else start();
});
