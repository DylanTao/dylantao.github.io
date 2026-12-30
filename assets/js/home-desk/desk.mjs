// The homepage desk. At rest the hero's right column is flat, as it always was, with a dried coffee
// ring on the slips and no mug. Hovering the portrait turns it into a record (assets/js/home.js) and
// starts loading the mug, unseen. Clicking the record plays it and opens the desk: the column tips back
// (_sass/_home-desk.scss), the record lies on a turntable, the player is a sleeve beside it, the slips
// are paper, and about half a second later the mug is set down on its ring. Closing lifts the mug away
// and lays the column flat; the ring stays. (Sirui, December 6, 2026: "transition a bit more from a flat
// 2d, into a bit more 3d table with an actual coffee mug ... and a vinyl player, and card be 2d paper
// piece on the desk, but also make sure that it is not too overwhelm"; December 7: "intially, we still
// just have coffee stain, and only when ppl click vynl disk to start palying we entering 3d, and see
// the coffee mug? that feel more natural than a weird coffee mug hanging there".)
//
// This module only reads the record player's state (its console's `hidden`, the stage's data
// attributes, including data-record-beat: rest, preview or open); home.js stays the owner of the player.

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
const crossFade = () => reduced.matches && !window.siteMotion?.paused && navigator.webdriver !== true;

// The mug's arrival with the desk: it waits for the desk to start tipping and the sleeve to arrive,
// then comes down from above its ring, turned a few degrees, and settles with a hair of overshoot
// (a spring at 0.75 of critical damping overshoots about 3 px from 110 px). Leaving, it lifts and fades.
const ARRIVE = { delay: 520, drop: 110, turn: -4, fadeIn: 140, settle: 700, zeta: 0.75, omega: 10.3 };
const LEAVE = { rise: 60, time: 260 };
// The mug's click area, in mug radii from the centre of its ring: how far it reaches up, left, right
// and below. Sized for the squat barrel mug (1.8 R tall, handle 1.67 R to the right) with a little
// room; if the mug's form changes, change these (mug-physics.mjs FORM holds its shape).
const HIT = Object.freeze({ up: 1.84, left: 1.12, right: 1.74, below: 0.92 });
const STILL_FADE = 200;
const RETURN_MS = 320;

if (stage && spot && button && canvas && tilting.length) start();

function start() {
  let recallDuh = null,
    visitCentre = null;
  let mug = null,
    loading = null,
    failed = false,
    mugUp = false,
    tracking = 0,
    trackUntil = 0,
    press = null,
    pendingTap = null,
    measuredOpen = false,
    lastEvidence = null,
    // { since } while the desk is open.
    open = null,
    // { kind: "in" | "out", start, still } while the mug is arriving with the desk or leaving with it.
    arrival = null,
    shown = false,
    carried = false,
    lastSetDown = -Infinity;

  stage.classList.add("has-desk");
  button.hidden = true;
  const openAngle = () => parseFloat(getComputedStyle(stage).getPropertyValue("--desk-angle")) || 30;

  const playerOpen = () =>
    Boolean(recordConsole) && !recordConsole.hidden && stage.dataset.deskMode !== "3d" && (stage.dataset.recordCardCount || "0") === "0";
  const radius = () => parseFloat(getComputedStyle(stage).getPropertyValue("--desk-mug-radius")) || 60;
  // Where the model is not fetched (reduced motion, less data, a page under test) or cannot run, the
  // drawn mug in the button stands in for it.
  const drawingOnly = () => failed || reduced.matches || navigator.webdriver === true || Boolean(navigator.connection?.saveData);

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
    // The mug turns about its own foot as it is set down.
    canvas.style.transformOrigin = `${CANVAS.origin[0] * CANVAS.width}px ${CANVAS.origin[1] * CANVAS.height}px`;
    mug?.resize(CANVAS.width, CANVAS.height, CANVAS.origin);
  }

  function setPivots() {
    const pivot = stage.clientHeight * 0.94;
    // Measure all the blocks before a custom property can invalidate layout.
    const offsets = tilting.map((element) => pivot - element.offsetTop + "px");
    tilting.forEach((element, i) => setStyle(element, "--desk-pivot", offsets[i]));
  }

  // How far the desk has tipped, read from what is actually on screen so the mug turns with it.
  function tilt() {
    const transform = getComputedStyle(tilting[tilting.length - 1]).transform;
    if (!transform || transform === "none") return 0;
    const m = new DOMMatrixReadOnly(transform);
    return clamp((Math.atan2(m.m23, m.m22) * 180) / Math.PI / openAngle(), 0, 1);
  }

  // The mug's offset from its ring, its turn and its opacity at this moment of its arrival or leaving.
  function arrivalPose(now = performance.now()) {
    if (!arrival) return { dy: 0, turn: 0, opacity: shown ? 1 : 0, done: true };
    const elapsed = now - arrival.start;
    if (arrival.kind === "out") {
      // From wherever it was (it may still have been coming down): up and away.
      const t = clamp(elapsed / LEAVE.time, 0, 1),
        eased = t * t * (3 - 2 * t),
        from = arrival.from;
      return { dy: from.dy - LEAVE.rise * eased, turn: from.turn * (1 - eased), opacity: from.opacity * (1 - t), done: t >= 1 };
    }
    if (arrival.from) {
      // Called back while it was leaving: it settles from where it was.
      const t = clamp(elapsed / RETURN_MS, 0, 1),
        eased = 1 - (1 - t) ** 3,
        from = arrival.from;
      return { dy: from.dy * (1 - eased), turn: from.turn * (1 - eased), opacity: from.opacity + (1 - from.opacity) * eased, done: t >= 1 };
    }
    if (arrival.still) {
      const t = clamp(elapsed / STILL_FADE, 0, 1);
      return { dy: 0, turn: 0, opacity: t, done: t >= 1 };
    }
    if (elapsed < 0) return { dy: -ARRIVE.drop, turn: ARRIVE.turn, opacity: 0, done: false };
    const s = elapsed / 1000,
      { zeta, omega } = ARRIVE,
      damped = omega * Math.sqrt(1 - zeta * zeta),
      decay = Math.exp(-zeta * omega * s),
      remaining = decay * (Math.cos(damped * s) + ((zeta * omega) / damped) * Math.sin(damped * s));
    const done = elapsed >= ARRIVE.settle;
    return {
      dy: done ? 0 : -ARRIVE.drop * remaining,
      turn: done ? 0 : ARRIVE.turn * clamp(remaining, 0, 1),
      opacity: clamp(elapsed / ARRIVE.fadeIn, 0, 1),
      done,
    };
  }

  // Styles are written only when they change: every write sends the browser to work out the stage's
  // style again, and while the mug is in the hand this runs every frame.
  const written = new WeakMap();
  function setStyle(element, name, value) {
    let seen = written.get(element);
    if (!seen) written.set(element, (seen = {}));
    if (seen[name] === value) return;
    seen[name] = value;
    if (name.startsWith("--")) element.style.setProperty(name, value);
    else element.style[name] = value;
  }

  function place() {
    const view = tilt(),
      r = radius(),
      frame = stage.getBoundingClientRect(),
      at = spot.getBoundingClientRect(),
      x = at.left + at.width / 2 - frame.left,
      y = at.top + at.height / 2 - frame.top;
    const pose = arrivalPose();
    if (arrival && pose.done) {
      shown = arrival.kind === "in";
      arrival = null;
      if (!shown) button.hidden = true;
    }
    // How far the mug is down on its ring (0 in the air or away, 1 standing): its contact shadow.
    setStyle(stage, "--desk-mug-down", (pose.opacity * clamp(1 + pose.dy / ARRIVE.drop, 0, 1)).toFixed(3));
    const turn = pose.turn ? ` rotate(${pose.turn.toFixed(2)}deg)` : "";
    // The canvases are placed through the stage's custom properties, not their inline style: mug.mjs
    // copies the mug canvas's inline style onto the spill canvas under it, and the spilled coffee must
    // stay on the desk while the mug alone comes down onto it or lifts away (_home-desk.scss).
    setStyle(stage, "--desk-mug-x", (x - CANVAS.origin[0] * CANVAS.width).toFixed(2) + "px");
    setStyle(stage, "--desk-mug-y", (y - CANVAS.origin[1] * CANVAS.height).toFixed(2) + "px");
    setStyle(stage, "--desk-mug-dy", pose.dy.toFixed(2) + "px");
    setStyle(stage, "--desk-mug-turn", pose.turn.toFixed(2) + "deg");
    setStyle(stage, "--desk-mug-opacity", mug ? pose.opacity.toFixed(3) : "0");
    // Keep a stationary target on hover. Once picked up, follow the projected mug
    // without stretching its button over the record controls or the puddle below it.
    const held = mugUp && mug ? mug.screenBounds() : null;
    const up = r * (HIT.up + 0.12 * view);
    const left = held ? held.left - 4 : -r * HIT.left;
    const top = held ? held.top - 4 : -up;
    setStyle(button, "transform", `translate(${(x + left).toFixed(2)}px, ${(y + top + pose.dy).toFixed(2)}px)${turn}`);
    setStyle(button, "opacity", pose.opacity.toFixed(3));
    setStyle(button, "width", (held ? held.width + 8 : r * (HIT.left + HIT.right)).toFixed(1) + "px");
    setStyle(button, "height", (held ? held.height + 8 : up + r * HIT.below).toFixed(1) + "px");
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

  // Recheck the computed colour at each lift, including during a theme
  // transition. Only a changed colour needs a readback. Cache transparency
  // separately so the ground may still fall back to a different body colour.
  const samples = new WeakMap();
  let probe;
  function colourOf(element, fallback) {
    if (!element) return fallback;
    const css = getComputedStyle(element).backgroundColor;
    if (!css) return fallback;
    const previous = samples.get(element);
    if (previous?.css === css) return previous.rgb ?? fallback;
    if (!probe) {
      const swatch = document.createElement("canvas");
      swatch.width = swatch.height = 1;
      probe = swatch.getContext("2d", { willReadFrequently: true });
      if (!probe) return fallback;
    }
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    const rgb = a < 128 ? null : [r / 255, g / 255, b / 255];
    samples.set(element, { css, rgb });
    return rgb ?? fallback;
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
    // A measurement inside place() may already have scheduled the next frame.
    if (!tracking && (time < trackUntil || arrival)) tracking = requestAnimationFrame(track);
  }

  function follow(ms = 1300) {
    if (ms > 0) trackUntil = Math.max(trackUntil, performance.now() + ms);
    if (!tracking) tracking = requestAnimationFrame(track);
  }

  // The mug comes with the open desk: once the desk has started to tip and the model is ready (or the
  // drawing stands in for it). Reduced motion, paused motion or a page under test: it fades in with
  // the desk, in place.
  function arrive() {
    if (!open || shown || arrival?.kind === "in") return;
    if (!mug && !drawingOnly()) return;
    const still = isStill();
    if (arrival?.kind === "out") {
      arrival = { kind: "in", start: performance.now(), from: arrivalPose(), still: false };
      button.hidden = false;
      follow(RETURN_MS + 200);
      return;
    }
    arrival = { kind: "in", start: Math.max(performance.now(), open.since + (still ? 0 : ARRIVE.delay)), still };
    button.hidden = false;
    follow(ARRIVE.delay + ARRIVE.settle + 200);
  }

  // A lost window can miss both pointerup and pointercancel. The grab may
  // also be newer than the last frame the renderer reported.
  function cancelPickup() {
    const interrupted = press;
    if (press) clearTimeout(press.timer);
    press = null;
    pendingTap = null;
    if (interrupted && button.hasPointerCapture?.(interrupted.id)) button.releasePointerCapture(interrupted.id);
    if (interrupted?.grabbed || lastEvidence?.held || mug?.peeking) mug?.putDown();
  }

  function leave() {
    recallDuh?.();
    cancelPickup();
    const now = arrivalPose();
    shown = false;
    if (now.opacity < 0.01 || isStill()) {
      arrival = null;
      button.hidden = true;
      place();
      return;
    }
    arrival = { kind: "out", start: performance.now(), from: now };
    follow(LEAVE.time + 200);
  }

  function sync() {
    setPivots();
    const nowOpen = playerOpen();
    if (stage.dataset.deskMode === "3d") recallDuh?.();
    if (!nowOpen && !mugUp) measuredOpen = false;
    sizeCanvas();
    measureDesk();
    stage.classList.toggle("is-desk-open", nowOpen);
    if (nowOpen && !open) {
      open = { since: performance.now() };
      if (!drawingOnly()) void ensureMug();
      arrive();
    } else if (!nowOpen && open) {
      open = null;
      leave();
    }
    follow();
  }

  function onMug(evidence) {
    const empty = evidence.volume <= 0.004;
    if (!lastEvidence || lastEvidence.drink !== evidence.drink || lastEvidence.volume <= 0.004 !== empty) {
      button.setAttribute("aria-label", empty ? "Lift the empty mug" : `Lift the mug, ${evidence.drink}`);
    }
    // Leave the frame that creates the desk film to the simulation. A
    // short flight still has the synchronous sound path on contact.
    const firstDrop = evidence.drops > 0 && !lastEvidence?.drops;
    lastEvidence = evidence;
    // A click turns the cup all the way over. Start its sound buffer after
    // the first lift frame, which already measures the desk. For a free
    // drag, wait for a stream, beyond a drip or the nine beads from Duh.
    const pouring = (mugUp && evidence.peeking && evidence.volume > 0.1) || evidence.drops >= 12;
    if (shown && !arrival && pouring && !firstDrop) window.siteSound?.preparePour?.();
    if (evidence.held || evidence.peeking) carried = true;
    // Follow actual changes, including a single drag while paused. A stationary
    // mug can stay in the air indefinitely without forcing layout on each frame.
    const up = evidence.held || evidence.peeking || evidence.lift > 9;
    if (up !== mugUp) {
      mugUp = up;
      // The settled desk retains its canvas and pivots. Re-read the sleeve
      // and slips on every lift, before changing the pressed state.
      if (up && measuredOpen && shown && !arrival && playerOpen()) {
        measureDesk();
        follow(0);
      } else sync();
    } else if (up) follow(0);
    const pressed = String(evidence.held || evidence.peeking);
    if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed);
    const coffee = evidence.volume.toFixed(3),
      spilled = evidence.spilled.toFixed(3);
    if (stage.dataset.mugCoffee !== coffee) stage.dataset.mugCoffee = coffee;
    if (stage.dataset.mugSpilled !== spilled) stage.dataset.mugSpilled = spilled;
  }

  function ensureMug() {
    if (mug) return Promise.resolve(mug);
    if (!loading) {
      loading = Promise.all([
        import(new URL("../three.module.min.js", import.meta.url).href),
        import(new URL("./mug.mjs?v=still-20261230", import.meta.url).href),
      ])
        .then(([THREE, { createDeskMug, DRINKS }]) => {
          sizeCanvas();
          // One surprise per visit. Keep the same cup when the desk closes,
          // the hour changes, or the visitor comes back from the house.
          const drinks = Object.keys(DRINKS);
          mug = createDeskMug({
            recipe: drinks[Math.floor(Math.random() * drinks.length)],
            THREE,
            canvas,
            radius: radius(),
            minute: window.siteTime?.preview ?? window.siteTime?.minute ?? clockMinute(),
            still: isStill(),
            fade: crossFade(),
            onChange: onMug,
            // The mug meeting the desk after it was carried, and coffee landing on it: a stream while
            // it pours, single drops at its ends (filtered in sound()).
            onSound: sound,
          });
          mug.resize(CANVAS.width, CANVAS.height, CANVAS.origin);
          measureDesk();
          stage.classList.add("has-desk-mug");
          // Ready while the desk is open: it arrives now or replaces the drawing.
          arrive();
          place();
          follow();
          return mug;
        })
        .catch((error) => {
          // No WebGL, or the module failed: the drawn mug stands in, and it simply cannot be picked up.
          console.warn("The desk mug stays a drawing:", error?.message || error);
          failed = true;
          loading = null;
          arrive();
          return null;
        });
    }
    return loading;
  }

  // What the mug reports, made quiet (Sirui, December 7: "coffee mug moving ... sounds is anoying"):
  // no tick as it leaves the desk, a set-down only after it was really carried and at most once in
  // 400 ms, nothing while it arrives with the desk or leaves with it; coffee pouring and dripping as
  // they come. The mug stands at the right of the column, so its sounds sit a little to the right.
  function sound(kind, strength, material) {
    if (arrival || !shown) return;
    if (kind === "land") {
      if (strength <= 0.1) return;
      const now = performance.now();
      if (!carried || now - lastSetDown < 400) return;
      carried = false;
      lastSetDown = now;
    }
    window.siteSound?.gesture?.(kind, strength, 0.4, material);
  }

  function clockMinute() {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  // A drag or a long press belongs to the finger from the moment it starts,
  // even when Save Data or reduced motion starts us with the drawing.
  const tapRadius = 6;
  function carry(hand) {
    if (press !== hand) return;
    if (!hand.carrying) {
      hand.carrying = true;
      clearTimeout(hand.timer);
    }
    if (!mug) return;
    if (!hand.grabbed) {
      hand.grabbed = true;
      mug.grab();
    }
    // The renderer takes offsets from the initial press. Only replay the
    // current position, never a queue of moves after the finger has gone.
    if (hand.dx !== undefined) mug.drag(hand.dx, hand.dy);
  }
  button.addEventListener("pointerdown", (event) => {
    if (event.button || press || !open || !playerOpen()) return;
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    pendingTap = null;
    const hand = { id: event.pointerId, x: event.clientX, y: event.clientY, grabbed: false, carrying: false };
    press = hand;
    hand.timer = setTimeout(() => carry(hand), 190);
    void ensureMug().then((ready) => {
      if (ready && hand.carrying && !hand.grabbed) carry(hand);
    });
  });
  button.addEventListener("pointermove", (event) => {
    if (!press || event.pointerId !== press.id) return;
    const dx = event.clientX - press.x,
      dy = event.clientY - press.y;
    if (!press.carrying && Math.hypot(dx, dy) <= tapRadius) return;
    press.dx = dx;
    press.dy = dy;
    carry(press);
  });
  const lift = (event) => {
    if (!press || event.pointerId !== press.id) return;
    const hand = press;
    clearTimeout(hand.timer);
    press = null;
    if (hand.grabbed) mug.release();
    else if (!hand.carrying && event.type === "pointerup" && Math.hypot(event.clientX - hand.x, event.clientY - hand.y) <= tapRadius) toggle();
  };
  button.addEventListener("pointerup", lift);
  button.addEventListener("pointercancel", lift);
  button.addEventListener("lostpointercapture", lift);
  function toggle() {
    // A first tap on the drawing can outlive the visit that requested it.
    // Keep the loaded mug for next time, but leave it on its ring.
    if (!open) return;
    const tap = { visit: open };
    pendingTap = tap;
    void ensureMug().then((ready) => {
      if (pendingTap !== tap) return;
      pendingTap = null;
      if (!ready || open !== tap.visit || !playerOpen() || document.hidden) return;
      if (ready.peeking) ready.putDown();
      else ready.peek();
    });
  }
  // Keyboard and assistive activation arrive as a click with no pointer behind it.
  button.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    toggle();
  });
  // Pointer capture does not move keyboard focus. Give the mug the first
  // Escape before the player's document listener closes the whole desk.
  addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      // A released tap waiting on the drawing has nothing to put down.
      // Retire it and let the same Escape reach the player.
      pendingTap = null;
      if (!press && !(event.target === button && mug?.peeking)) return;
      event.preventDefault();
      event.stopPropagation();
      cancelPickup();
    },
    true
  );
  function interruptPickup() {
    if (!open) return;
    cancelPickup();
    mug?.setHover(false);
  }
  addEventListener("blur", interruptPickup);
  addEventListener("pagehide", interruptPickup);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) interruptPickup();
  });
  button.addEventListener("pointerenter", () => mug?.setHover(true));
  button.addEventListener("pointerleave", () => mug?.setHover(false));

  // The desk follows the player.
  if (recordConsole) new MutationObserver(sync).observe(recordConsole, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(sync).observe(stage, { attributes: true, attributeFilter: ["data-desk-mode", "data-record-card-count"] });
  // The mug is fetched once the record is shown (hover intent, focus or a first tap) and not before,
  // so it is ready by the time the desk opens. Not fetched on its own for a visitor who asked for
  // reduced motion or less data, or for a page under test (which asks through
  // window.homeDesk.ensureMug); picking the mug up always fetches it.
  new MutationObserver(() => {
    if ((stage.dataset.recordBeat || "rest") !== "rest" && !drawingOnly()) void ensureMug();
  }).observe(stage, { attributes: true, attributeFilter: ["data-record-beat"] });
  function recall() {
    recallDuh?.();
  }
  addEventListener("resize", recall);
  // A font or look change can move scrollY while scroll anchoring keeps
  // the mug perfectly still. Only actual travel of the desk ends a visit.
  function deskMoved() {
    if (!visitCentre) return;
    const at = spot.getBoundingClientRect();
    if (Math.hypot(at.left + at.width / 2 - visitCentre.x, at.top + at.height / 2 - visitCentre.y) > 2) recall();
  }
  addEventListener("scroll", deskMoved, { passive: true });
  addEventListener("pagehide", recall);
  document.addEventListener("visibilitychange", recall);
  addEventListener("resize", sync);
  // A hue or paper change need not resize the desk.
  addEventListener("siteArtChange", measureDesk);
  addEventListener("siteThemeChange", measureDesk);
  addEventListener("siteTimeChange", (event) => mug?.setMinute(event.detail?.preview ?? event.detail?.minute ?? clockMinute()));
  const restill = () => {
    recallDuh?.();
    mug?.setStill(isStill(), crossFade());
  };
  addEventListener("siteMotionChange", restill);
  reduced.addEventListener?.("change", restill);

  sync();
  place();
  // Fonts and images settle the layout after the first paint.
  addEventListener("load", () => sync(), { once: true });
  window.homeDesk = {
    // The mug hears about itself every frame only in brief; asked here, it measures everything.
    evidence: () => ({
      ...(mug ? mug.evidence() : lastEvidence),
      open: playerOpen(),
      tilt: tilt(),
      ready: Boolean(mug),
      shown,
      arriving: arrival?.kind || null,
    }),
    // The existing page companion owns picking up, focus and recall. Convert
    // its client coordinates once, against the same centre as the WebGL camera.
    receiveDuh({ from, home, page, finish, ...motion }) {
      if (!shown || !mug || !playerOpen() || recallDuh || arrival) return null;
      const at = spot.getBoundingClientRect();
      const cx = at.left + at.width / 2,
        cy = at.top + at.height / 2;
      const local = (p) => ({ x: p.x - cx, y: p.y - cy });
      recallDuh = mug.receiveDuh({
        ...motion,
        cy,
        from: local(from),
        home: local(home),
        page: (state, x, y, k) => page(state, cx + x, cy + y, k),
        finish() {
          recallDuh = visitCentre = null;
          finish();
        },
      });
      if (recallDuh) visitCentre = { x: cx, y: cy };
      return recallDuh;
    },
    ensureMug,
  };
}
