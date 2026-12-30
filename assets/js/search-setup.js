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
  const recovery = document.getElementById("search-recovery");
  const retry = recovery?.querySelector("[data-search-retry]");
  let loaded = false;
  let retrying = false;
  let pending;
  function cancelRequest() {
    clearTimeout(pending);
    pending = undefined;
  }
  function open() {
    cancelRequest();
    if (!ninjaKeys.visible) {
      toggle?.focus({ preventScroll: true });
      ninjaKeys.open();
    }
  }
  function offerRoutes() {
    cancelRequest();
    toggle?.focus({ preventScroll: true });
    recovery.showModal();
  }
  window.openSearchModal = () => {
    collapseNavbarIfExpanded();
    if (loaded) return open();
    // An interrupted module download leaves whenDefined pending indefinitely.
    if (pending === undefined) pending = recovery ? setTimeout(offerRoutes, 1500) : 0;
  };
  // A deliberate retry stays in this dialog until it succeeds or the
  // visitor dismisses it. The original 1.5 s timer no longer applies.
  function finishRetry() {
    retrying = false;
    retry.removeAttribute("aria-busy");
    retry.removeAttribute("aria-disabled");
    retry.textContent = loaded ? "Open search" : "Try again";
  }
  recovery?.addEventListener("close", finishRetry);
  retry?.addEventListener("click", async () => {
    if (loaded) {
      recovery.close();
      open();
      return;
    }
    const provider = document.getElementById("search-provider");
    if (!provider || retrying) return;
    retrying = true;
    retry.setAttribute("aria-busy", "true");
    retry.setAttribute("aria-disabled", "true");
    retry.textContent = "Loading…";
    try {
      // Join any slow download. Only change the URL for a rejected module.
      await import(provider.src).catch(() => {
        if (!retrying || loaded) return;
        const next = new URL(provider.src);
        next.searchParams.set("retry", Date.now());
        return import(next.href);
      });
    } catch {
      if (retrying && !loaded) finishRetry();
    }
  });
  if (toggle) {
    toggle.addEventListener("click", window.openSearchModal);
    toggle.disabled = false;
  }
  // Hand Ctrl/Cmd K back to the component once it can respond.
  const early = new AbortController();
  const options = { capture: true, signal: early.signal };
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") cancelRequest();
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        event.stopPropagation();
        if (!recovery?.open) window.openSearchModal();
      }
    },
    options
  );
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!toggle?.contains(event.target)) cancelRequest();
    },
    options
  );
  window.addEventListener(
    "pagehide",
    () => {
      cancelRequest();
      if (recovery?.open) recovery.close();
    },
    options
  );
  await customElements.whenDefined("ninja-keys");
  await ninjaKeys.updateComplete;
  early.abort();
  loaded = true;
  if (retrying && recovery.open) {
    recovery.close();
    open();
  } else if (pending !== undefined) open();
  if (retry) {
    recovery.querySelector("strong").textContent = "Search is ready";
    finishRetry();
  }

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
      if (recovery?.open) recovery.close();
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
