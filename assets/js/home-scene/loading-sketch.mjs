// The loading sketch's page side: one canvas over the empty scene, drawn by a worker when the
// browser can hand it an OffscreenCanvas (so model parsing never stalls the pen, and the drawings
// are fetched and decoded off the main thread) and on the main thread otherwise. The controller
// reports each loading stage and, where it can, the per-segment progress the loading bar shows;
// the pen draws only what that finished work allows. The drawings come from loading-sketch.json
// (an index with the coast view) and one file per room, of which a load fetches only the room it
// arrives in; bin/build_loading_sketch.cjs traces them from the scene's own views.
import { createSketchEngine, loadSketches } from "./loading-sketch-core.mjs?v=pen-motion-20261228";

const SKETCHES = new URL("../../models/home/loading-sketch.json?v=garden-arrival-20261120", import.meta.url);
const STAGES = new Set(["home", "coast", "room", "lighting", "first-frame", "ready"]);
// The scene already takes input when these transitions start. The delay and
// fade (ms) belong to the drawing, the reveal to the live canvas underneath.
const spring = "var(--spring-gentle-duration, 760ms) var(--spring-gentle, ease) 240ms";
const handoffs = {
  realistic: { reveal: spring, delay: 820, fade: 560 },
  // Stamp in the colour and lift the lines on twos, at twelve changes a second.
  cosmic: { reveal: "500ms steps(6, end) 80ms", delay: 500, fade: 250, ease: "steps(3, end)" },
  "field-guide": { reveal: "480ms ease-out 140ms", delay: 640, fade: 680 },
  pencil: { reveal: spring, delay: 1500, fade: 1700 },
  paint: { reveal: "920ms ease-out 60ms", delay: 520, fade: 830 },
  thermal: { reveal: "640ms ease-in 100ms", delay: 620, fade: 350 },
  // The room has its own five pulls. Show the first immediately and release
  // the underdrawing in time with the first three inks, one every 240 ms.
  silkscreen: { reveal: "0ms", delay: 0, fade: 720, ease: "steps(3, end)" },
};
// The breakfast camera follows the walk to the counter, while the kitchen
// drawing looks into the nook. A long graphite overprint doubles the sink and
// table. Give the two views complementary opacity on this moving shot.
const breakfast = { reveal: "480ms ease-in-out 120ms", delay: 120, fade: 480, ease: "ease-in-out" };

// Where the sun stands in the opening mark: the share of today's daylight already gone, or null
// at night for a crescent moon.
function daylightNow(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === "hour").value) + Number(parts.find((p) => p.type === "minute").value) / 60;
    return hour >= 6.5 && hour < 18.75 ? (hour - 6.5) / 12.25 : null;
  } catch {
    return 0.55;
  }
}

export function createLoadingSketch(container, { reduced = false, timeZone = "America/Los_Angeles", onDispose } = {}) {
  const style = getComputedStyle(container);
  // Ink follows the page theme; the pen's nib and the resting wash are warm amber (paler on dark themes).
  const colors = () => {
    const ink = style.getPropertyValue("--home-ink").trim() || style.color,
      [r = 0, g = 0, b = 0] = (style.color.match(/\d+(\.\d+)?/g) || []).map(Number),
      darkTheme = 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
    const medium = window.siteArt?.look || "realistic";
    const worldInk = style.getPropertyValue(darkTheme ? "--world-lamp" : "--world-ink").trim();
    return { medium, dark: darkTheme, ink: worldInk || ink, accent: darkTheme ? "#f2b45f" : "#d2812c" };
  };
  const measure = () => {
    const rect = container.getBoundingClientRect();
    return { width: Math.max(1, rect.width), height: Math.max(1, rect.height), dpr: Math.min(2, devicePixelRatio || 1) };
  };
  const options = { ...measure(), ...colors(), reduced, daylight: daylightNow(timeZone) };
  // What the page has said so far, replayed into a fallback engine if the worker cannot draw.
  const said = { stages: [], fills: {} };
  let canvas = null,
    worker = null,
    engine = null,
    loader = null,
    frame = 0,
    fadeTimer = 0,
    reported = -Infinity,
    disposed = false,
    ended = false,
    cover = null,
    priorTransition = "",
    roomCalls = 0;

  function makeCanvas() {
    const next = document.createElement("canvas");
    next.className = "home-world-sketch";
    next.setAttribute("aria-hidden", "true");
    next.dataset.sketchVersion = "2";
    if (canvas) canvas.replaceWith(next);
    else container.append(next);
    canvas = next;
    return next;
  }

  // The pen's own account, for tests and evidence: the drawing, the share finished work allows,
  // the share drawn, and the drawings still on their way.
  function report(state) {
    if (!canvas || !state) return;
    canvas.dataset.sketchDrawing = state.drawing || "";
    canvas.dataset.sketchAllowed = String(state.allowed);
    canvas.dataset.sketchDrawn = String(state.drawn);
    canvas.dataset.sketchStrokes = String(state.strokes);
    canvas.dataset.sketchResting = String(Boolean(state.resting));
    canvas.dataset.sketchPending = (state.pending || []).join(" ");
  }

  function wake() {
    if (frame || disposed || !engine) return;
    frame = requestAnimationFrame(function run(time) {
      frame = 0;
      if (disposed || !engine) return;
      const more = engine.tick(time);
      if (!more || time - reported > 250) {
        reported = time;
        report({ ...engine.state(), pending: loader?.pending() ?? [] });
      }
      if (more) frame = requestAnimationFrame(run);
    });
  }

  // Drawing here: also the fallback when a worker cannot run the module or draw (a transferred
  // canvas is lost to the page, so the fallback starts on a fresh one and replays what was said).
  function drawHere() {
    if (disposed || ended || engine) return true;
    worker?.terminate();
    worker = null;
    const target = makeCanvas(),
      context = target.getContext("2d");
    if (!context) return false;
    target.width = Math.round(options.width * options.dpr);
    target.height = Math.round(options.height * options.dpr);
    engine = createSketchEngine(context, options);
    engine.progress(said.fills);
    for (const [stage, room] of said.stages) engine.stage(stage, room);
    loader = loadSketches(SKETCHES, {
      onIndex: (index) => engine?.focus(index.focus),
      onDrawing: (id, drawing, plan) => {
        if (disposed || !engine || engine.has(id)) return;
        engine.add(id, drawing, plan);
        wake();
      },
    });
    loader.want("outside");
    for (const [, room] of said.stages) loader.want(room);
    wake();
    return true;
  }

  function send(message) {
    if (worker) return worker.postMessage(message);
    if (!engine) return;
    if (message.type === "stage") {
      loader?.want(message.room);
      engine.stage(message.stage, message.room);
    } else if (message.type === "progress") engine.progress(message.fills);
    else if (message.type === "finish") engine.finish();
    else if (message.type === "motion") engine.setReduced(message.reduced);
    else if (message.type === "colors") engine.colors(message.ink, message.accent, message.medium);
    else if (message.type === "resize") {
      canvas.width = Math.round(message.width * message.dpr);
      canvas.height = Math.round(message.height * message.dpr);
      engine.resize(message.width, message.height, message.dpr);
    }
    wake();
  }

  const first = makeCanvas();
  if ("transferControlToOffscreen" in first && typeof Worker === "function") {
    try {
      let module = false;
      worker = new Worker(new URL("./loading-sketch-worker.mjs?v=pen-motion-20261228", import.meta.url), {
        get type() {
          module = true;
          return "module";
        },
      });
      if (!module) throw new Error("module workers unavailable");
      const offscreen = first.transferControlToOffscreen();
      worker.onmessage = ({ data: message }) => {
        if (message.type === "state" || message.type === "settled") report(message.state);
        else if (message.type === "unsupported") drawHere();
      };
      worker.onerror = () => drawHere();
      worker.postMessage({ type: "init", canvas: offscreen, options, url: SKETCHES.href }, [offscreen]);
    } catch {
      worker?.terminate();
      worker = null;
    }
  }
  if (!worker && !drawHere()) {
    canvas.remove();
    return null;
  }

  const resizeObserver = new ResizeObserver(() => {
    const next = measure();
    if (Math.abs(next.width - options.width) < 1 && Math.abs(next.height - options.height) < 1) return;
    Object.assign(options, next);
    send({ type: "resize", ...next });
  });
  resizeObserver.observe(container);
  const themeChanged = () => {
    Object.assign(options, colors());
    send({ type: "colors", ink: options.ink, accent: options.accent, medium: options.medium });
  };
  window.addEventListener("siteThemeChange", themeChanged);
  window.addEventListener("siteArtChange", themeChanged);

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(fadeTimer);
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    window.removeEventListener("siteThemeChange", themeChanged);
    window.removeEventListener("siteArtChange", themeChanged);
    worker?.postMessage({ type: "dispose" });
    worker = null;
    engine = null;
    canvas.remove();
    if (cover) {
      cover.style.transition = priorTransition;
      cover.style.opacity = "";
    }
    onDispose?.();
  }

  return {
    setReduced(value) {
      if (disposed || options.reduced === value) return;
      options.reduced = value;
      if (ended && value) dispose();
      else send({ type: "motion", reduced: value });
    },
    // A loading stage ("home", "coast", "room", "lighting", "first-frame", "ready") with the room
    // the visitor will arrive in once it is known. The earlier drawing ids are still understood:
    // "outside" when the coast begins, "overview" when the rooms do, then the occupied room.
    stage(name, room = null) {
      let stage = name;
      if (!STAGES.has(name)) {
        if (name === "outside") stage = "coast";
        else if (name === "overview") stage = "room";
        else {
          room = name;
          stage = roomCalls++ ? "first-frame" : "lighting";
        }
      }
      said.stages.push([stage, room]);
      send({ type: "stage", stage, room });
    },
    // The loading bar's per-segment fills (house, coast, room, sirui, view), each 0 to 1.
    progress(fills) {
      for (const [key, value] of Object.entries(fills || {})) if (Number.isFinite(value)) said.fills[key] = Math.max(said.fills[key] || 0, value);
      send({ type: "progress", fills: { ...said.fills } });
    },
    // The render stays transparent under the sketch until the hand-off.
    cover(element) {
      cover = element;
      priorTransition = element.style.transition;
      element.style.opacity = "0";
    },
    // The pen finishes over the first live frame. CSS runs each medium's
    // transition so a paused page clock cannot hold the scene behind it.
    finish() {
      if (disposed || ended) return;
      if (options.reduced) {
        dispose();
        return;
      }
      ended = true;
      send({ type: "finish" });
      const medium = window.siteArt?.look || options.medium;
      const walking = medium === "pencil" && container.dataset.activity === "breakfast";
      const { reveal, delay, fade, ease = "var(--md-lite-easing-standard, ease)" } = walking ? breakfast : handoffs[medium] || handoffs.realistic;
      if (cover) {
        cover.style.transition = `opacity ${reveal}`;
        cover.style.opacity = "1";
      }
      // Graphite on the white sheet is laid into it; chalk by night stays as it is, and the rising
      // paper takes the chalk lines in.
      if (medium === "pencil" && !options.dark && !walking) canvas.style.mixBlendMode = "multiply";
      canvas.style.transition = `opacity ${fade}ms ${ease} ${delay}ms`;
      canvas.style.opacity = "0";
      canvas.addEventListener("transitionend", dispose, { once: true });
      fadeTimer = setTimeout(dispose, delay + fade + 400);
    },
    dispose,
  };
}
