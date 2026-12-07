// The homepage desk. While the record player is closed the hero's right column is flat, as it always
// was. When it opens (hover, focus or tap on the portrait: assets/js/home.js), the column tips back
// into a desk (_sass/_home-desk.scss): the portrait is the record on a turntable, the player is a
// sleeve beside it, the slips are paper. A mug stands on the coffee ring the whole time (mug.mjs); it
// is seen from straight above while the page is flat and from the front once the desk is open, and
// picking it up opens the desk too. (Sirui, December 6, 2026: "transition a bit more from a flat 2d,
// into a bit more 3d table with an actual coffee mug ... and a vinyl player, and card be 2d paper
// piece on the desk, but also make sure that it is not too overwhelm".)
//
// This module only reads the record player's state (its console's `hidden`, the stage's data
// attributes); home.js stays the owner of the player.

const stage = document.querySelector("[data-home-artifact-stage]");
const recordConsole = stage?.querySelector("[data-home-record-console]");
const spot = stage?.querySelector("[data-home-desk-mug-spot]");
const button = stage?.querySelector("[data-home-desk-mug]");
const canvas = stage?.querySelector("[data-home-desk-mug-canvas]");
const tilting = stage ? [...stage.querySelectorAll("[data-home-desk-tilt]")] : [];
const plinth = stage?.querySelector(".home-turntable");
const mat = stage?.querySelector(".home-desk-mat");
const slips = stage ? [...stage.querySelectorAll(".home-artifact-card")] : [];

// The desk's tilt when open comes from --desk-angle in _home-desk.scss (30 degrees, less on a phone).
// The mug's canvas reaches wider to its left, where it pours, and down past the desk's front edge,
// where spilled coffee drips off. A phone gets a smaller one.
const WIDE = { width: 460, height: 480, origin: [0.65, 0.45] };
const NARROW = { width: 340, height: 420, origin: [0.62, 0.42] };
let CANVAS = WIDE;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const isStill = () => reduced.matches || Boolean(window.siteMotion?.paused) || navigator.webdriver === true;
// A visitor who asked for reduced motion sees a spill fade in where it comes to rest.
const crossFade = () => reduced.matches && navigator.webdriver !== true;

if (stage && spot && button && canvas && tilting.length) start();

function start() {
  let mug = null,
    loading = null,
    mugUp = false,
    tracking = 0,
    trackUntil = 0,
    press = null,
    measuredOpen = false,
    lastEvidence = null;

  stage.classList.add("has-desk");
  button.hidden = false;
  const openAngle = () => parseFloat(getComputedStyle(stage).getPropertyValue("--desk-angle")) || 30;

  const playerOpen = () =>
    Boolean(recordConsole) && !recordConsole.hidden && stage.dataset.deskMode !== "3d" && (stage.dataset.recordCardCount || "0") === "0";
  const radius = () => parseFloat(getComputedStyle(stage).getPropertyValue("--desk-mug-radius")) || 60;

  // Every tilting block turns about the same line across the stage, near its front edge.
  // The canvas: wide on a wide column, smaller on a phone. Resized only when that changes.
  function sizeCanvas() {
    const next = stage.clientWidth < 560 ? NARROW : WIDE;
    if (next === CANVAS && canvas.style.width) return;
    CANVAS = next;
    canvas.width = CANVAS.width;
    canvas.height = CANVAS.height;
    canvas.style.width = CANVAS.width + "px";
    canvas.style.height = CANVAS.height + "px";
    mug?.resize(CANVAS.width, CANVAS.height, CANVAS.origin);
  }

  function setPivots() {
    const pivot = stage.clientHeight * 0.94;
    for (const element of tilting) element.style.setProperty("--desk-pivot", pivot - element.offsetTop + "px");
  }

  // How far the desk has tipped, read from what is actually on screen so the mug turns with it.
  function tilt() {
    const transform = getComputedStyle(tilting[tilting.length - 1]).transform;
    if (!transform || transform === "none") return 0;
    const m = new DOMMatrixReadOnly(transform);
    return clamp((Math.atan2(m.m23, m.m22) * 180) / Math.PI / openAngle(), 0, 1);
  }

  function place() {
    const view = tilt(),
      r = radius(),
      frame = stage.getBoundingClientRect(),
      at = spot.getBoundingClientRect(),
      x = at.left + at.width / 2 - frame.left,
      y = at.top + at.height / 2 - frame.top;
    canvas.style.transform = `translate(${(x - CANVAS.origin[0] * CANVAS.width).toFixed(2)}px, ${(y - CANVAS.origin[1] * CANVAS.height).toFixed(2)}px)`;
    // The button covers the mug as drawn (seen from the front and above, a little lower once the desk
    // is open), reaching up to it while it is off the desk, so its focus ring stays around it.
    const up = r * (1.66 + 0.12 * view) + Math.max(0, lastEvidence?.lift || 0);
    button.style.transform = `translate(${(x - r * 1.12).toFixed(2)}px, ${(y - up).toFixed(2)}px)`;
    button.style.width = (r * 2.75).toFixed(1) + "px";
    button.style.height = (up + r * 0.92).toFixed(1) + "px";
    mug?.setView(view, true);
    // Once the desk is fully open, what it looks like on screen is measured for the spill.
    if (view > 0.98 && !measuredOpen) {
      measuredOpen = true;
      measureDesk();
    }
    return view;
  }

  // Where an element lies on the desk before the desk tips (its layout box, transforms aside).
  function layoutBox(element) {
    let x = 0,
      y = 0;
    for (let e = element; e; e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
  }

  // A computed background colour as sRGB 0..1, or the fallback for a transparent one.
  function colourOf(element, fallback) {
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const css = element ? getComputedStyle(element).backgroundColor : "";
    if (!probe || !css) return fallback;
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return a < 128 ? fallback : [r / 255, g / 255, b / 255];
  }

  // The desk around the mug for its spill: the paper slips, the desk's edges and the turntable, in
  // desk pixels from the point the mug stands on, and the colours under the canvas.
  function measureDesk() {
    if (!mug) return;
    const at = layoutBox(spot),
      moved = getComputedStyle(spot).transform,
      shift = new DOMMatrixReadOnly(moved === "none" ? undefined : moved);
    const sx = at.x + at.w / 2 + shift.e,
      sz = at.y + at.h / 2 + shift.f;
    const desk = {
      slips: slips.map((slip) => {
        const box = layoutBox(slip),
          turn = parseFloat(getComputedStyle(slip).rotate) || 0;
        return { x: box.x - sx, z: box.y - sz, w: box.w, d: box.h, angle: (turn * Math.PI) / 180 };
      }),
      ground: colourOf(mat, null) || colourOf(document.body, [0.95, 0.93, 0.9]),
      paper: colourOf(slips[0], [0.96, 0.96, 0.95]),
    };
    if (mat) {
      const box = layoutBox(mat);
      desk.front = box.y + box.h - sz;
      desk.left = box.x - sx;
      desk.right = box.x + box.w - sx;
    }
    if (tilt() > 0.98) {
      // On screen, the open desk shows this much depth per pixel of desk (measured over the slips).
      const lastSlip = slips[slips.length - 1];
      if (lastSlip && lastSlip !== slips[0]) {
        const first = slips[0].getBoundingClientRect(),
          last = lastSlip.getBoundingClientRect(),
          span = layoutBox(lastSlip).y + lastSlip.offsetHeight - layoutBox(slips[0]).y;
        if (span > 40) desk.foreshorten = (last.bottom - first.top) / span;
      }
      // Coffee runs up to the turntable and the record's sleeve and no further (it would run under
      // them, out of sight).
      const s = spot.getBoundingClientRect(),
        f = desk.foreshorten || 0.85,
        mx = s.left + s.width / 2,
        my = s.top + s.height / 2;
      desk.walls = [plinth, recordConsole]
        .filter((element) => element && !element.hidden && element.offsetWidth)
        .map((element, i) => {
          const r = element.getBoundingClientRect();
          return { left: r.left - mx, right: r.right - mx, front: (r.bottom - my) / f - 3, back: i ? (r.top - my) / f : undefined };
        });
    }
    mug.setDesk(desk);
  }

  function track(time) {
    tracking = 0;
    place();
    if (time < trackUntil || mugUp) tracking = requestAnimationFrame(track);
  }

  function follow(ms = 1300) {
    trackUntil = performance.now() + ms;
    if (!tracking) tracking = requestAnimationFrame(track);
  }

  function sync() {
    setPivots();
    const open = playerOpen();
    if (!open && !mugUp) measuredOpen = false;
    sizeCanvas();
    measureDesk();
    stage.classList.toggle("is-desk-open", open);
    stage.classList.toggle("is-mug-held", mugUp && stage.dataset.deskMode !== "3d");
    follow();
  }

  function onMug(evidence) {
    lastEvidence = evidence;
    // A hover only raises the mug a few pixels; the desk opens when it is really picked up.
    const up = evidence.held || evidence.peeking || evidence.lift > 9;
    if (up !== mugUp) {
      mugUp = up;
      button.setAttribute("aria-pressed", String(evidence.held || evidence.peeking));
      sync();
    }
    stage.dataset.mugCoffee = evidence.volume.toFixed(3);
    stage.dataset.mugSpilled = evidence.spilled.toFixed(3);
  }

  function ensureMug() {
    if (mug) return Promise.resolve(mug);
    if (!loading) {
      loading = Promise.all([import(new URL("../three.module.min.js", import.meta.url).href), import(new URL("./mug.mjs", import.meta.url).href)])
        .then(([THREE, { createDeskMug }]) => {
          sizeCanvas();
          mug = createDeskMug({
            THREE,
            canvas,
            radius: radius(),
            minute: window.siteTime?.preview ?? window.siteTime?.minute ?? clockMinute(),
            still: isStill(),
            fade: crossFade(),
            onChange: onMug,
            // The mug leaving and meeting the desk, and coffee landing on it: a stream while it
            // pours, single drops at its ends.
            onSound: sound,
          });
          mug.resize(CANVAS.width, CANVAS.height, CANVAS.origin);
          measureDesk();
          place();
          stage.classList.add("has-desk-mug");
          return mug;
        })
        .catch((error) => {
          // No WebGL, or the module failed: the drawn mug stays, and it simply cannot be picked up.
          console.warn("The desk mug stays a drawing:", error?.message || error);
          loading = null;
          return null;
        });
    }
    return loading;
  }

  // The mug stands at the right of the column, so its sounds sit a little to the right.
  function sound(kind, strength, material) {
    window.siteSound?.gesture?.(kind, strength, 0.4, material);
  }

  function clockMinute() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  // Picking up: a short press or a key shows the base and puts the mug back; holding or dragging keeps it in the hand.
  button.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, grabbed: false, timer: 0 };
    const mine = press;
    void ensureMug().then((ready) => {
      if (!ready || press !== mine) return;
      mine.timer = setTimeout(() => {
        if (press !== mine || mine.grabbed) return;
        mine.grabbed = true;
        ready.grab();
      }, 190);
    });
  });
  button.addEventListener("pointermove", (event) => {
    if (!press || event.pointerId !== press.id || !mug) return;
    const dx = event.clientX - press.x,
      dy = event.clientY - press.y;
    if (!press.grabbed && Math.hypot(dx, dy) > 6) {
      clearTimeout(press.timer);
      press.grabbed = true;
      mug.grab();
    }
    if (press.grabbed) mug.drag(dx, dy);
  });
  const lift = (event) => {
    if (!press || event.pointerId !== press.id) return;
    clearTimeout(press.timer);
    const grabbed = press.grabbed;
    press = null;
    void ensureMug().then((ready) => {
      if (!ready) return;
      if (grabbed) ready.release();
      else if (event.type === "pointerup") toggle(ready);
    });
  };
  button.addEventListener("pointerup", lift);
  button.addEventListener("pointercancel", lift);
  function toggle(ready) {
    if (lastEvidence?.peeking) ready.putDown();
    else ready.peek();
  }
  // Keyboard and assistive activation arrive as a click with no pointer behind it.
  button.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    void ensureMug().then((ready) => ready && toggle(ready));
  });
  button.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && lastEvidence?.peeking) mug?.putDown();
  });
  button.addEventListener("pointerenter", () => {
    if (mug) mug.setHover(true);
    else wake();
  });
  button.addEventListener("pointerleave", () => mug?.setHover(false));

  // The desk follows the player.
  if (recordConsole) new MutationObserver(sync).observe(recordConsole, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(sync).observe(stage, { attributes: true, attributeFilter: ["data-desk-mode", "data-record-card-count"] });
  addEventListener("resize", sync);
  addEventListener("siteTimeChange", (event) => mug?.setMinute(event.detail?.preview ?? event.detail?.minute ?? clockMinute()));
  const restill = () => mug?.setStill(isStill(), crossFade());
  addEventListener("siteMotionChange", restill);
  reduced.addEventListener?.("change", restill);

  // The mug is drawn in CSS until its model is ready. The model (and Three.js with it) waits for a
  // first sign of interest or a quiet moment, and is not fetched on its own for a visitor who asked
  // for reduced motion or less data, or for a page under test (which asks through
  // window.homeDesk.ensureMug); picking the mug up always fetches it.
  function wake() {
    if (reduced.matches || navigator.webdriver === true || navigator.connection?.saveData) return;
    void ensureMug();
  }
  stage.addEventListener("pointerenter", wake, { once: true });
  stage.addEventListener("focusin", wake, { once: true });
  stage.addEventListener("touchstart", wake, { once: true, passive: true });
  if (matchMedia("(hover: hover)").matches) {
    const idle = window.requestIdleCallback || ((run) => setTimeout(run, 1800));
    const whenQuiet = () => idle(wake, { timeout: 4000 });
    if (document.readyState === "complete") whenQuiet();
    else addEventListener("load", whenQuiet, { once: true });
  }

  sync();
  place();
  // Fonts and images settle the layout after the first paint.
  addEventListener("load", () => sync(), { once: true });
  window.homeDesk = { evidence: () => ({ ...lastEvidence, open: playerOpen(), tilt: tilt(), ready: Boolean(mug) }), ensureMug };
}
