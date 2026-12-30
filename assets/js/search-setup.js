const searchTheme = typeof determineComputedTheme === "function" ? determineComputedTheme() : "light";
const ninjaKeys = document.querySelector("ninja-keys");

if (ninjaKeys) {
  if (searchTheme === "dark") {
    ninjaKeys.classList.add("dark");
  } else {
    ninjaKeys.classList.remove("dark");
  }
}

const collapseNavbarIfExpanded = () => {
  const navbarNav = document.getElementById("navbarNav");
  if (!navbarNav || !navbarNav.classList.contains("show")) {
    return;
  }

  const navToggle = document.querySelector('[data-nav-toggle="navbarNav"], .navbar-toggler[aria-controls="navbarNav"]');
  if (navToggle) {
    navToggle.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    return;
  }

  navbarNav.classList.remove("show");
  navbarNav.setAttribute("aria-expanded", "false");
};

// Both the navbar and the palette's own Ctrl/Cmd K use the same modal.
// Subscribe once, including dismissal by backdrop, Escape or a result.
async function setupSearch(dialog) {
  const toggle = document.getElementById("search-toggle");
  const close = dialog.querySelector(".search-modal-close");
  const status = dialog.querySelector('[role="status"]');
  const hint = "Try a name or topic";
  const ready = customElements.whenDefined("ninja-keys").then(() => ninjaKeys.updateComplete);

  window.openSearchModal = async () => {
    collapseNavbarIfExpanded();
    await ready;
    if (!ninjaKeys.visible) {
      toggle?.focus({ preventScroll: true });
      ninjaKeys.open();
    }
  };
  // A newly navigated page can paint the header before this script arrives.
  // Once bound, even an early click waits for the palette to finish loading.
  if (toggle) {
    toggle.addEventListener("click", window.openSearchModal);
    toggle.disabled = false;
  }
  await ready;

  // The vendored component renders one persistent wrapper and signals
  // visibility through its class. It has no public open/close event.
  const root = ninjaKeys.shadowRoot;
  const modal = root.querySelector(".modal");
  const input = root.querySelector("ninja-header").shadowRoot.querySelector("input");
  input.setAttribute("aria-label", "Search site");
  // Chromium puts scrollable regions in the Tab order. The input already
  // navigates this list with arrows, so the next stop should be Close.
  const list = root.querySelector('[part="actions-list"]');
  list.tabIndex = -1;
  const announcement = document.createElement("span");
  announcement.className = "visually-hidden";
  announcement.setAttribute("role", "status");
  status.after(announcement);
  const still = document.createElement("style");
  still.textContent = ".bump { animation: var(--search-motion, zoom-in-zoom-out 0.2s ease) !important; }";
  root.append(still);

  // On mobile the layout viewport can stay full height behind the keyboard.
  const viewport = window.visualViewport;
  function fit() {
    if (!viewport || viewport.scale !== 1) return;
    dialog.style.setProperty("--search-height", `${viewport.height}px`);
    dialog.style.setProperty("--search-offset", `${viewport.offsetTop}px`);
  }
  function syncDialog() {
    if (ninjaKeys.visible === dialog.open) return;
    if (ninjaKeys.visible) {
      status.textContent = hint;
      announcement.textContent = "";
      fit();
      viewport?.addEventListener("resize", fit);
      viewport?.addEventListener("scroll", fit);
      dialog.showModal();
      input.focus({ preventScroll: true });
    } else {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      dialog.close();
    }
  }
  new MutationObserver(syncDialog).observe(modal, { attributeFilter: ["class"] });
  syncDialog();
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    ninjaKeys.close();
  });
  close.addEventListener("click", () => ninjaKeys.close());
  dialog.addEventListener("keydown", (event) => {
    // Committing a word with an input method must not open a result.
    if (event.isComposing || event.keyCode === 229) {
      event.stopPropagation();
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      requestAnimationFrame(() => {
        const selected = Array.from(list.querySelectorAll("ninja-action")).find((item) => item.selected);
        announcement.textContent = selected?.shadowRoot.querySelector(".ninja-title")?.textContent.trim() || "";
      });
    }
  });
  close.addEventListener("keydown", (event) => {
    // Enter here should activate Close, never the highlighted search result.
    if (event.key === "Enter") event.stopPropagation();
  });
  ninjaKeys.addEventListener("change", ({ detail }) => {
    const count = detail.actions.length;
    if (!detail.search.trim()) status.textContent = hint;
    else if (!count) status.textContent = "No results. Try another word.";
    else status.textContent = count === 1 ? "1 result" : `${count} results`;
  });
}

if (ninjaKeys) setupSearch(document.getElementById("site-search"));
