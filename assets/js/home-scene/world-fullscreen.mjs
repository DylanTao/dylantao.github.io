// Full screen for the 3D home: the stage (the scene, its controls and a way back to the page) fills
// the screen. Browsers with the Fullscreen API get real full screen. The rest (iPhone Safari) get
// the same layout in the top layer as a manual popover, so the page's own stacking and transforms
// cannot clip it, and the browser's back gesture closes it instead of leaving the site. Escape, the
// Back button, F on the scene and leaving 3D all return the visitor to the page where they were.
//
// Walking (walk-controls.mjs) can capture the mouse with the Pointer Lock API. Then the first Escape
// only frees the mouse and the next one leaves full screen: in real full screen the page asks for
// Escape through the Keyboard Lock API while the mouse is captured (Chromium), so the browser no
// longer releases both at once (holding Escape still leaves); where the browser frees the mouse
// itself, the Escape it used is not taken as a second one.

export const FULLSCREEN_HISTORY_KEY = "siruiWorldFullscreen";
const LABEL = "Sirui’s coastal home, full screen";

export function createWorldFullscreen({ stage, scene, ui, win = globalThis.window, onChange = () => {} }) {
  const doc = stage.ownerDocument;
  const root = doc.documentElement;
  const enterButton = ui.querySelector("[data-world-fullscreen]");
  const bar = stage.querySelector("[data-world-immersive-bar]");
  const exitButton = bar?.querySelector("[data-world-exit]");
  // Walking hints sit below the actions. Room hints sit above the controls.
  // Either bar can wrap, and neither depends on the size of the hint.
  const barSize =
    bar && win.ResizeObserver
      ? new win.ResizeObserver((entries) => {
          if (bar.hidden) return;
          for (const entry of entries) {
            const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
            scene.style.setProperty(entry.target === bar ? "--world-bar-height" : "--world-controls-height", height + "px");
          }
        })
      : null;
  const mediaDock = stage.querySelector("[data-world-media-dock]");
  let mediaPlace = null;
  const fullscreenElement = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
  const requestNative = stage.requestFullscreen ?? stage.webkitRequestFullscreen;
  const exitNative = doc.exitFullscreen ?? doc.webkitExitFullscreen;
  const nativeAllowed = typeof requestNative === "function" && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true) !== false;
  const listeners = [];
  let mode = null,
    scrollY = 0,
    stageAria = null,
    backTimer = 0,
    pointerReleasedAt = -Infinity;
  const now = () => win.performance?.now?.() ?? Date.now();
  const keyboard = () => win.navigator?.keyboard;
  // The mouse is captured by something inside the full-screen view (the walk's mouse look).
  const pointerLocked = () => {
    const element = doc.pointerLockElement;
    return Boolean(element && stage.contains(element));
  };

  function on(target, type, fn, options) {
    target?.addEventListener(type, fn, options);
    listeners.push(() => target?.removeEventListener(type, fn, options));
  }

  function show(next) {
    const changed = mode !== next;
    mode = next;
    stage.dataset.worldFullscreen = next;
    if (stage.classList.contains("is-world-immersive")) {
      if (changed) onChange(next);
      return;
    }
    stageAria = { role: stage.getAttribute("role"), modal: stage.getAttribute("aria-modal"), label: stage.getAttribute("aria-label") };
    stage.classList.add("is-world-immersive");
    root.classList.add("is-world-immersive");
    const media = doc.querySelector?.(".theme-mode-control-nav");
    if (media && mediaDock) {
      mediaPlace = doc.createComment("Site appearance control");
      media.before(mediaPlace);
      mediaDock.append(media);
    }
    if (bar) bar.hidden = false;
    barSize?.observe(bar, { box: "border-box" });
    barSize?.observe(ui, { box: "border-box" });
    stage.setAttribute("role", "dialog");
    stage.setAttribute("aria-modal", "true");
    stage.setAttribute("aria-label", LABEL);
    // The scene takes the keyboard at once (arrows look around); Escape or Back leave.
    (scene.querySelector("canvas.home-desk-corner-canvas") ?? exitButton)?.focus({ preventScroll: true });
    // Consumers resize their drawing buffers here. The immersive layout must
    // already exist, or a reduced-motion scene can clear its only composed
    // frame at the old size and then wait for an observer that has not fired.
    if (changed) onChange(next);
  }

  function restoreAttribute(name, value) {
    if (value == null) stage.removeAttribute(name);
    else stage.setAttribute(name, value);
  }

  function hide() {
    if (!mode) return;
    const was = mode;
    mode = null;
    clearTimeout(backTimer);
    backTimer = 0;
    if (pointerLocked()) doc.exitPointerLock?.();
    Promise.resolve(keyboard()?.unlock?.()).catch(() => {});
    if (was === "popover") {
      try {
        stage.hidePopover();
      } catch {
        /* Already closed by the browser. */
      }
      stage.removeAttribute("popover");
    }
    stage.classList.remove("is-world-immersive");
    root.classList.remove("is-world-immersive");
    if (mediaPlace && mediaDock?.firstElementChild) {
      const media = mediaDock.firstElementChild;
      const menu = media.querySelector("[data-theme-menu]");
      if (menu) menu.hidden = true;
      media.querySelector("[data-theme-toggle]")?.setAttribute("aria-expanded", "false");
      mediaPlace.replaceWith(media);
      mediaPlace = null;
    }
    delete stage.dataset.worldFullscreen;
    barSize?.disconnect();
    if (barSize) {
      scene.style.removeProperty("--world-bar-height");
      scene.style.removeProperty("--world-controls-height");
    }
    if (bar) bar.hidden = true;
    restoreAttribute("role", stageAria?.role);
    restoreAttribute("aria-modal", stageAria?.modal);
    restoreAttribute("aria-label", stageAria?.label);
    if (Math.abs(win.scrollY - scrollY) > 1) {
      try {
        win.scrollTo({ top: scrollY, behavior: "instant" });
      } catch {
        win.scrollTo(0, scrollY);
      }
    }
    // Focus returns to the control that opened full screen, without moving the page.
    if (enterButton && !enterButton.closest("[hidden], [inert]")) enterButton.focus({ preventScroll: true });
    onChange(null);
  }

  function mountFallback() {
    if (typeof stage.showPopover === "function") {
      stage.setAttribute("popover", "manual");
      try {
        stage.showPopover();
        show("popover");
      } catch {
        stage.removeAttribute("popover");
        show("fixed");
      }
    } else show("fixed");
  }

  function showFallback() {
    mountFallback();
    try {
      const state = win.history.state;
      // Reload or Forward can leave a marked entry with the room closed.
      // Stacking two of them would consume the first Back without closing it.
      if (state?.[FULLSCREEN_HISTORY_KEY]) return;
      win.history.pushState(
        state && typeof state === "object" ? { ...state, [FULLSCREEN_HISTORY_KEY]: true } : { [FULLSCREEN_HISTORY_KEY]: true },
        ""
      );
    } catch {
      /* A sandboxed page may refuse history entries; Escape and Back still work. */
    }
  }

  function enter() {
    if (mode) return;
    scrollY = win.scrollY;
    if (!nativeAllowed) {
      showFallback();
      return;
    }
    // The request must start inside the click or key press that asked for it.
    let request;
    try {
      request = requestNative.call(stage, { navigationUI: "hide" });
    } catch (error) {
      request = Promise.reject(error);
    }
    show("native");
    Promise.resolve(request).catch(() => {
      // Refused (a frame without permission, a busy browser): keep the same layout without it.
      if (mode === "native" && fullscreenElement() !== stage) showFallback();
    });
  }

  function exit() {
    if (!mode || backTimer) return;
    if (mode === "native") {
      if (fullscreenElement() === stage && typeof exitNative === "function") {
        // The fullscreenchange that follows restores the page.
        Promise.resolve(exitNative.call(doc)).catch(hide);
        return;
      }
      hide();
      return;
    }
    if (win.history.state?.[FULLSCREEN_HISTORY_KEY]) {
      // Going back pops the entry this view added, and popstate restores the page.
      backTimer = setTimeout(hide, 600);
      win.history.back();
      return;
    }
    hide();
  }

  on(enterButton, "click", enter);
  on(exitButton, "click", exit);
  for (const type of ["fullscreenchange", "webkitfullscreenchange"])
    on(doc, type, () => {
      const element = fullscreenElement();
      if (mode === "native" && element !== stage) hide();
      // A late grant after the visitor already left: give the screen back.
      else if (element === stage && mode !== "native") Promise.resolve(exitNative?.call(doc)).catch(() => {});
    });
  for (const type of ["fullscreenerror", "webkitfullscreenerror"])
    on(doc, type, () => {
      if (mode === "native" && fullscreenElement() !== stage) showFallback();
    });
  // A cold Back from a craft restores the room in a new document, but
  // the fallback's history entry already exists. Reuse it so the next
  // Back closes the view. Reload and live cache restores skip this event.
  on(scene, "coastal:restore-room", () => {
    if (mode || fullscreenElement() || !win.history.state?.[FULLSCREEN_HISTORY_KEY]) return;
    scrollY = win.scrollY;
    mountFallback();
  });
  on(win, "popstate", () => {
    if (mode && mode !== "native" && !win.history.state?.[FULLSCREEN_HISTORY_KEY]) hide();
  });
  on(win, "pageshow", () => {
    if (mode === "native" && fullscreenElement() !== stage) hide();
  });
  // Escape leaves full screen in every mode (the browser handles it first in real full screen), and
  // takes precedence over the scene's own Escape, which returns inside. With the mouse captured, the
  // first Escape only frees it.
  on(
    stage,
    "keydown",
    (event) => {
      if (!mode || event.key !== "Escape" || event.isComposing) return;
      // One press closes one layer. Leave the browser's long Escape intact.
      if (event.repeat) {
        event.stopPropagation();
        return;
      }
      if (mediaDock?.querySelector("[data-theme-menu]:not([hidden])")) {
        event.preventDefault();
        event.stopPropagation();
        const toggle = mediaDock.querySelector("[data-theme-toggle]");
        toggle?.click();
        toggle?.focus({ preventScroll: true });
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (pointerLocked()) {
        doc.exitPointerLock?.();
        return;
      }
      const places = stage.querySelector("[data-world-places][open]");
      if (places) {
        places.open = false;
        places.querySelector("summary")?.focus({ preventScroll: true });
        return;
      }
      // The browser freed the mouse with this same key press and passed it on.
      if (now() - pointerReleasedAt < 300) return;
      exit();
    },
    true
  );
  on(doc, "pointerlockchange", () => {
    if (pointerLocked()) {
      if (mode === "native") Promise.resolve(keyboard()?.lock?.(["Escape"])).catch(() => {});
    } else {
      pointerReleasedAt = now();
      Promise.resolve(keyboard()?.unlock?.()).catch(() => {});
    }
  });
  on(scene, "keydown", (event) => {
    if (event.target?.tagName !== "CANVAS" || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.key !== "f" && event.key !== "F") return;
    event.preventDefault();
    if (event.repeat) return;
    if (mode) exit();
    else enter();
  });
  // Keyboard focus stays inside the full screen view while it is open.
  on(doc, "focusin", (event) => {
    if (mode && !stage.contains(event.target)) exitButton?.focus({ preventScroll: true });
  });

  return {
    enter,
    exit,
    get mode() {
      return mode;
    },
    dispose() {
      hide();
      listeners.splice(0).forEach((off) => off());
    },
  };
}
