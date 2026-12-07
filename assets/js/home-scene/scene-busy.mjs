// Feedback for work the visitor asked for and is waiting on (Walk while its house loads, a drawn
// look while it prepares). Two parts, both moved only by CSS animations on transform and opacity,
// so the compositor keeps them alive while the page's thread is busy:
//   - the control that was pressed gets aria-busy and a thin line sweeping under its label;
//   - a small pill over the scene (bottom centre) with one plain label and a determinate 2 px line
//     filled by the real work, a slow light travelling along the filled part while a step is pending.
// Reduced motion and the site's paused motion keep the label and the line and drop the sweeps
// (_sass/_coastal-home.scss). The pill itself is aria-hidden: the caller announces once through
// the scene's live region.

// One frame for the busy state to reach the compositor before heavy work starts.
export function afterPaint(callback) {
  requestAnimationFrame(() => setTimeout(callback, 0));
}

export function setBusy(control, busy) {
  if (!control) return;
  if (busy) control.setAttribute("aria-busy", "true");
  else control.removeAttribute("aria-busy");
  control.classList.toggle("is-preparing", Boolean(busy));
}

export function createBusyPill(host) {
  let pill = null,
    fill = null,
    glint = null,
    label = null,
    shown = 0,
    progress = 0,
    hideTimer = 0;
  function ensure() {
    if (pill?.isConnected) return pill;
    pill = document.createElement("div");
    pill.className = "home-world-loading";
    pill.setAttribute("aria-hidden", "true");
    pill.dataset.visible = "false";
    label = document.createElement("span");
    label.className = "home-world-loading-label";
    const track = document.createElement("span");
    track.className = "home-world-loading-track";
    fill = document.createElement("span");
    fill.className = "home-world-loading-fill";
    glint = document.createElement("span");
    glint.className = "home-world-loading-glint";
    track.append(fill, glint);
    pill.append(label, track);
    host.append(pill);
    return pill;
  }
  function set(fraction) {
    progress = Math.max(progress, Math.min(1, Math.max(0, fraction)));
    pill.style.setProperty("--progress", progress.toFixed(3));
  }
  return {
    get active() {
      return shown > 0;
    },
    start(text) {
      ensure();
      clearTimeout(hideTimer);
      progress = 0;
      label.textContent = text;
      pill.style.setProperty("--progress", "0");
      pill.dataset.pending = "true";
      // Shown from this frame; its CSS delays the fade-in a little, so work that finishes within
      // about 150 ms never flashes a loader.
      pill.dataset.visible = "true";
      shown = performance.now();
    },
    progress(fraction, pending = true) {
      if (!shown) return;
      set(fraction);
      pill.dataset.pending = String(Boolean(pending) && progress < 1);
    },
    label(text) {
      if (shown && label.textContent !== text) label.textContent = text;
    },
    // Done: the line completes, then the pill fades. Cancel: it fades where it is.
    finish({ complete = true } = {}) {
      if (!shown) return;
      shown = 0;
      if (complete) set(1);
      pill.dataset.pending = "false";
      pill.dataset.visible = "false";
    },
    dispose() {
      clearTimeout(hideTimer);
      pill?.remove();
    },
  };
}
