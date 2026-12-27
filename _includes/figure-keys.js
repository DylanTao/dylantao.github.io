// The plugin attaches to the pictures on DOMContentLoaded at document level.
// At window level only successful attachments have the zoom class.
window.addEventListener("DOMContentLoaded", () => {
  for (const image of document.querySelectorAll("img[data-zoomable].medium-zoom-image")) {
    const link = image.closest("a[href],button,[role=button]");
    const control = link || image;
    const label = image.alt ? "Enlarge " + image.alt : "Enlarge image";
    function enable() {
      if (link) return;
      image.tabIndex = 0;
      image.setAttribute("role", "button");
      image.setAttribute("aria-label", label);
    }
    enable();
    if (!link) {
      image.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) image.click();
      });
    }
    image.addEventListener("medium-zoom:open", ({ detail: { zoom } }) => {
      let returnFocus = document.activeElement === control;
      // The library copies the source twice, including its keyboard attributes.
      if (!link) {
        image.removeAttribute("tabindex");
        image.removeAttribute("role");
        image.removeAttribute("aria-label");
      }
      let opened = false,
        dismiss = false;
      function key(event) {
        if (event.key !== "Escape" && event.key !== "Tab" && event.key !== "Enter" && event.key !== " ") return;
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        returnFocus = true;
        // close() is ignored while the opening transition is running.
        if (opened) zoom.close();
        else dismiss = true;
      }
      window.addEventListener("keydown", key, true);
      image.addEventListener(
        "medium-zoom:opened",
        () => {
          opened = true;
          if (dismiss) {
            queueMicrotask(() => zoom.close());
            return;
          }
          const overlay = document.querySelector(".medium-zoom-overlay");
          if (overlay && returnFocus) {
            overlay.tabIndex = -1;
            overlay.setAttribute("role", "button");
            overlay.setAttribute("aria-label", "Close enlarged image");
            overlay.focus({ preventScroll: true });
          }
        },
        { once: true }
      );
      image.addEventListener(
        "medium-zoom:closed",
        () => {
          window.removeEventListener("keydown", key, true);
          enable();
          if (returnFocus) control.focus({ preventScroll: true });
        },
        { once: true }
      );
    });
  }
});
