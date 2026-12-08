// The panel's Style chooser and Volume meter.
//
// Style is a slider with one detent per look, in the order of the one list in assets/js/theme.js
// (window.siteArt.worlds). Above it a small pixel picture of the same view of the house shows the look
// under the thumb (assets/js/look-pixels.mjs), and the look's name stands in the panel's Style line.
// One tab stop: Left/Right and Up/Down move one look, Home and End go to the ends. Drag, or tap a
// detent. The name and the picture follow the thumb at once; the look itself, which cross-fades the
// page, is applied when the thumb settles: on release, or 300 ms after the last key.
//
// Volume is the chosen look's music drawn as a waveform whose filled part is the level, with a slim
// handle. A native range underneath keeps touch, keyboard and speech input; it reaches 16 px into the
// panel's padding on each side so its 44 px thumb centres exactly on the drawn level. While music
// plays and the panel is open, the filled bars swell with the music, more and more tightly as the
// volume rises (pulseDepth and pulseTimes in site-media-keys.mjs).
import { waveformLevels } from "./coastal-control-art.mjs";
import {
  follow,
  nearestStop,
  pulseDepth,
  pulseTarget,
  pulseTimes,
  stopAfterKey,
  tempoPulse,
  trackPosition,
  volumeAfterKey,
  volumePercent,
  volumeText,
} from "./site-media-keys.mjs";

const art = window.siteArt;
const panels = [...document.querySelectorAll("[data-site-media]")];
const scene = document.querySelector("[data-home-desk-scene]");
const stage = scene?.closest("[data-home-artifact-stage]");
const absoluteMute = new URLSearchParams(location.search).get("sound") === "0";
const svgNS = "http://www.w3.org/2000/svg";
const reducedMotion = () => window.siteMotion?.paused || matchMedia("(prefers-reduced-motion: reduce)").matches;

// What a look needs before it is shown. Today nothing heavy, so it resolves at once; font loading for
// each look belongs here. Hovering or focusing an option for 150 ms asks for it ahead of a choice.
const prepared = new Map();
export function prepareLook(id) {
  if (!prepared.has(id)) prepared.set(id, Promise.resolve(id));
  return prepared.get(id);
}
if (art) art.prepareLook = prepareLook;

// Choosing a look cross-fades the page once (about 260 ms) where view transitions exist and motion is
// allowed (_sass/_coastal-media.scss, html.look-crossfading). The 3D home dissolves between looks on
// its own once the new look is ready, after this fade: one fade at a time, not two stacked.
let lookTransition = null;
function applyLook(id) {
  const root = document.documentElement;
  const live = /[?&]cinematic=live(?:&|$)/.test(location.search);
  if (!document.startViewTransition || reducedMotion() || document.visibilityState === "hidden" || (navigator.webdriver && !live)) {
    art.set(id);
    return;
  }
  lookTransition?.skipTransition();
  root.classList.add("look-crossfading");
  try {
    const transition = document.startViewTransition(() => art.set(id));
    lookTransition = transition;
    const done = () => {
      if (lookTransition !== transition) return;
      lookTransition = null;
      root.classList.remove("look-crossfading");
    };
    transition.ready.catch(() => {});
    transition.finished.then(done, done);
  } catch {
    root.classList.remove("look-crossfading");
    art.set(id);
  }
}

let choosing = 0;
async function chooseLook(id) {
  if (!art.worlds.some((world) => world.id === id) || id === art.look) return;
  const ticket = ++choosing;
  // A slow preparation never holds the choice for long.
  await Promise.race([prepareLook(id), new Promise((resolve) => setTimeout(resolve, 400))]);
  if (ticket !== choosing) return;
  applyLook(id);
}

function shownLook() {
  const filmed = stage?.classList.contains("is-world-immersive") && stage.classList.contains("is-world-visit");
  return { filmed, look: art.publicId((filmed && scene.dataset.drawing) || art.look) };
}

// The waveform, merged to bars about 6 px apart so the filled part reads as a meter.
const waveCache = new Map();
function drawWave(rail, look) {
  const width = rail.getBoundingClientRect().width;
  if (!width) return;
  const count = Math.max(24, Math.min(72, Math.round(width / 6)));
  const key = look + ":" + count;
  if (rail.dataset.wave === key) return;
  rail.dataset.wave = key;
  if (!waveCache.has(key)) {
    const levels = waveformLevels(look, count),
      pitch = 612 / count,
      bar = pitch * 0.56;
    let d = "";
    levels.forEach((level, i) => {
      const half = 4 + level * 28,
        x = i * pitch + (pitch - bar) / 2;
      d += "M" + x.toFixed(2) + " " + (33 - half).toFixed(2) + "h" + bar.toFixed(2) + "v" + (2 * half).toFixed(2) + "h-" + bar.toFixed(2) + "Z";
    });
    waveCache.set(key, d);
  }
  for (const svg of rail.querySelectorAll(".coastal-volume-wave")) {
    let path = svg.querySelector("path");
    if (!path) {
      path = document.createElementNS(svgNS, "path");
      path.setAttribute("fill", "currentColor");
      svg.append(path);
    }
    path.setAttribute("d", waveCache.get(key));
  }
}

function showLevel(panel, percent) {
  const rail = panel.querySelector("[data-volume-rail]");
  const range = panel.querySelector("[data-volume-slider]");
  const text = volumeText(percent);
  rail.style.setProperty("--u", String(percent / 100));
  rail.toggleAttribute("data-off", percent <= 0);
  if (range.valueAsNumber !== percent) range.value = String(percent);
  range.setAttribute("aria-valuetext", text);
  panel.querySelector("[data-volume-name]").toggleAttribute("data-off", percent <= 0);
  panel.querySelector("[data-volume-number]").textContent = text;
}

// ---- The Style slider ----------------------------------------------------------------------------

// The pictures are drawn the first time a panel opens (or the visitor reaches for its button), not
// with every page.
let pixelModule = null;
const loadPixels = () => (pixelModule ||= import("./look-pixels.mjs"));
const make = (tag, className) => {
  const element = document.createElement(tag);
  element.className = className;
  return element;
};

// Builds the slider inside a panel's [data-look-picker] for `stops` ({ id, name }, in order) and
// returns its controller. The live panel passes the looks in window.siteArt.worlds; a proof sheet may
// pass looks that are drawn but not built yet (chooserStops in look-pixels.mjs): they are shown and
// never applied, since chooseLook only applies a look that exists.
export function mountStyleSlider(panel, stops = art.worlds.map(({ id, name }) => ({ id, name }))) {
  const group = panel.querySelector("[data-look-picker]");
  const nameText = panel.querySelector("[data-art-name]");
  const label = panel.querySelector("[data-look-row] .coastal-media-line > span[id]");
  const count = stops.length;
  const frame = make("span", "coastal-look-window");
  const canvas = make("canvas", "coastal-look-pixels");
  const slider = make("div", "coastal-look-slider");
  const rail = make("span", "coastal-look-rail");
  const thumb = make("span", "coastal-look-thumb");
  frame.setAttribute("aria-hidden", "true");
  frame.append(canvas);
  slider.setAttribute("role", "slider");
  slider.tabIndex = 0;
  if (label) slider.setAttribute("aria-labelledby", label.id);
  else slider.setAttribute("aria-label", "Style");
  slider.setAttribute("aria-orientation", "horizontal");
  slider.setAttribute("aria-valuemin", "0");
  slider.setAttribute("aria-valuemax", String(count - 1));
  rail.setAttribute("aria-hidden", "true");
  thumb.setAttribute("aria-hidden", "true");
  const marks = stops.map((stop, i) => {
    const mark = make("span", "coastal-look-stop");
    mark.setAttribute("aria-hidden", "true");
    mark.dataset.lookStop = stop.id;
    mark.style.setProperty("--at", String(count > 1 ? i / (count - 1) : 0.5));
    return mark;
  });
  slider.append(rail, ...marks, thumb);
  group.replaceChildren(frame, slider);

  let index = -1,
    drag = null,
    settle = 0,
    intent = 0,
    animation = 0,
    columns = 0,
    scale = 4,
    pictures = null,
    ranks = null,
    image = null,
    context = null,
    dissolve = null,
    drawnOnce = false,
    open = false;

  // ---- The picture: one art pixel per canvas pixel, scaled up by CSS in whole pixels ----
  function fit(pixels) {
    const available = group.clientWidth;
    if (!available) return false;
    const nextScale = available >= 72 * 4 ? 4 : 3;
    const nextColumns = Math.min(pixels.SCENE.width, Math.floor(available / nextScale));
    if (pictures && nextColumns === columns && nextScale === scale) return false;
    columns = nextColumns;
    scale = nextScale;
    canvas.width = columns;
    canvas.height = pixels.SCENE.height;
    canvas.style.width = columns * scale + "px";
    canvas.style.height = pixels.SCENE.height * scale + "px";
    frame.style.setProperty("--px", scale + "px");
    context = canvas.getContext("2d");
    image = context.createImageData(columns, pixels.SCENE.height);
    ranks = pixels.dissolveOrder(columns, pixels.SCENE.height);
    dissolve = pixels.dissolve;
    pictures = stops.map((stop) => pixels.lookPicture(stop.id, columns));
    return true;
  }
  function paint(from, to, amount) {
    if (!image) return;
    dissolve(image, from, to, ranks, amount);
    context.putImageData(image, 0, 0);
  }
  const blank = () => ({ data: new Uint8ClampedArray(image.data.length) });
  const shown = () => ({ data: image.data.slice() });
  // While dragging, the picture between two looks is a mosaic of both, by one fixed order of 2 x 2
  // blocks, so a drag back and forth over the same stretch shows the same mosaic.
  function scrub(at) {
    if (!pictures) return;
    cancelAnimationFrame(animation);
    if (reducedMotion()) {
      const near = pictures[nearestStop(at, count)];
      return paint(near, near, 1);
    }
    const low = Math.floor(at),
      high = Math.min(count - 1, low + 1);
    paint(pictures[low], pictures[high], at - low);
  }
  // A step, a tap or a release: the picture turns into the look block by block in about a fifth of a
  // second. With reduced motion, Pause motion or a closed panel it changes at once.
  function fizzleTo(i, from) {
    if (!pictures) return;
    cancelAnimationFrame(animation);
    const target = pictures[i];
    if (reducedMotion() || !open) return paint(target, target, 1);
    const start = performance.now(),
      before = from || shown();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 220);
      paint(before, target, 1 - (1 - t) * (1 - t));
      if (t < 1) animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  }
  async function dress() {
    const pixels = await loadPixels();
    if (!open || !fit(pixels)) return;
    if (drawnOnce) {
      if (!drag) paint(pictures[index], pictures[index], 1);
      return;
    }
    drawnOnce = true;
    // The first time, the picture arrives block by block.
    fizzleTo(index, blank());
  }

  // ---- The thumb, the name and what is announced ----
  function place(at, glide = false) {
    slider.toggleAttribute("data-gliding", glide);
    slider.style.setProperty("--u", String(count > 1 ? at / (count - 1) : 0.5));
  }
  function choose(i, user = false) {
    if (i === index) return false;
    index = i;
    const stop = stops[i];
    slider.setAttribute("aria-valuenow", String(i));
    slider.setAttribute("aria-valuetext", stop.name);
    if (nameText) nameText.textContent = stop.name;
    marks.forEach((mark, n) => mark.toggleAttribute("data-current", n === i));
    if (user) {
      const u = count > 1 ? i / (count - 1) : 0.5;
      window.siteSound?.gesture("detent", u, (u - 0.5) * 0.7);
      // A pause on a look fetches what it needs before it is applied.
      clearTimeout(intent);
      intent = setTimeout(() => prepareLook(stop.id), 150);
    }
    return true;
  }
  const settleOn = (delay) => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      settle = 0;
      chooseLook(stops[index].id);
    }, delay);
  };

  // ---- Keyboard: one look per press, applied 300 ms after the last ----
  slider.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = stopAfterKey(index, event.key, count);
    if (next === null) return;
    event.preventDefault();
    if (next === index) return;
    choose(next, event.isTrusted);
    place(next, true);
    fizzleTo(next);
    settleOn(300);
  });

  // ---- Pointer: drag along the track, or tap a detent ----
  const ends = () => {
    const first = marks[0].getBoundingClientRect(),
      last = marks[count - 1].getBoundingClientRect();
    return [first.left + first.width / 2, last.left + last.width / 2];
  };
  // The thumb goes to the pointer, and the picture to the look under it.
  function jumpTo(x, span, user) {
    const at = trackPosition(x, span[0], span[1], count),
      near = nearestStop(at, count);
    choose(near, user);
    place(at, true);
    fizzleTo(near);
  }
  let tapped = -Infinity;
  slider.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button > 0) return;
    clearTimeout(settle);
    settle = 0;
    drag = { id: event.pointerId, span: ends(), x: event.clientX, time: event.timeStamp, moved: false, touch: event.pointerType === "touch" };
    try {
      slider.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer cannot be captured; the drag still follows it over the track.
    }
    slider.focus({ preventScroll: true });
    // A mouse or pen moves the thumb at once. A finger waits until it is clear that the touch is not
    // the start of a scroll, so a scroll that begins on the track never flicks the look.
    if (!drag.touch) jumpTo(event.clientX, drag.span, event.isTrusted);
  });
  slider.addEventListener("pointermove", (event) => {
    if (!drag) {
      // A pause over a detent fetches that look's needs.
      if (event.pointerType === "mouse") {
        const span = ends(),
          near = nearestStop(trackPosition(event.clientX, span[0], span[1], count), count);
        clearTimeout(intent);
        intent = setTimeout(() => prepareLook(stops[near].id), 150);
      }
      return;
    }
    if (event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 3) return;
    drag.moved = true;
    const at = trackPosition(event.clientX, drag.span[0], drag.span[1], count);
    choose(nearestStop(at, count), event.isTrusted);
    place(at);
    scrub(at);
    // The thumb rubs its rail, as the volume's handle does.
    const dt = event.timeStamp - drag.time;
    if (dt >= 16) {
      window.siteSound?.gesture("rail", Math.min(1, Math.abs(dx) / Math.max(16, dt)), (at / Math.max(1, count - 1) - 0.5) * 0.7);
      drag.x = event.clientX;
      drag.time = event.timeStamp;
    }
  });
  // How a hold ends: "up" (released where it is; a finger that never moved taps the detent under it),
  // "lost" (the capture went away: settle where the thumb is) or "cancel" (the finger chose to scroll
  // the panel instead: the look stays as it was).
  const release = (event, how) => {
    if (!drag || event.pointerId !== drag.id) return;
    const held = drag;
    drag = null;
    if (held.moved) window.siteSound?.gesture("rest");
    if (how === "cancel") {
      show(shownLook().look);
      return;
    }
    if (how === "up" && held.touch && !held.moved) {
      tapped = event.timeStamp;
      jumpTo(event.clientX, held.span, event.isTrusted);
    } else {
      place(index, true);
      fizzleTo(index);
    }
    settleOn(0);
  };
  slider.addEventListener("pointerup", (event) => release(event, "up"));
  slider.addEventListener("pointercancel", (event) => release(event, "cancel"));
  slider.addEventListener("lostpointercapture", (event) => release(event, "lost"));
  slider.addEventListener("pointerleave", () => clearTimeout(intent));
  // Some touch browsers cancel the pointer of a finger that taps without moving; the touch itself
  // still ends, so a short, still touch is a tap on the detent under it.
  let touchStart = null;
  slider.addEventListener(
    "touchstart",
    (event) => (touchStart = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY, at: event.timeStamp } : null),
    { passive: true }
  );
  slider.addEventListener(
    "touchend",
    (event) => {
      const touch = event.changedTouches[0];
      if (!touchStart || !touch || drag || event.timeStamp - tapped < 600) return (touchStart = null);
      const still = Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y) < 8 && event.timeStamp - touchStart.at < 500;
      touchStart = null;
      if (!still) return;
      jumpTo(touch.clientX, ends(), true);
      settleOn(0);
    },
    { passive: true }
  );

  // ---- From outside: the look changed, or the panel opened or closed ----
  function show(id) {
    if (drag || settle) return;
    const i = Math.max(
      0,
      stops.findIndex((stop) => stop.id === id)
    );
    const changed = choose(i);
    place(i, open && changed);
    if (changed) fizzleTo(i);
  }
  function setOpen(next) {
    if (open === next) return;
    open = next;
    if (open) dress();
    else {
      cancelAnimationFrame(animation);
      if (pictures) paint(pictures[index], pictures[index], 1);
    }
  }
  if (window.ResizeObserver)
    new ResizeObserver(() => {
      if (open && pixelModule) dress();
    }).observe(group);
  choose(0);
  place(0);
  return { show, setOpen, slider, stops };
}

// ---- The volume's pulse --------------------------------------------------------------------------

// One loop for every open panel, running only while music plays, a panel is open, the tab is shown
// and motion is allowed. It reads the music's level from the sound engine when it can
// (siteSound.musicLevel, an analyser on the music bus) and otherwise follows the house tempo.
const music = { on: false, volume: 1 };
let pulseFrame = 0,
  pulseLast = 0,
  pulseEnvelope = 0,
  pulsePeak = 0;
const openWaves = () =>
  panels.filter((panel) => !panel.closest("[data-theme-menu]").hidden).map((panel) => panel.querySelector(".coastal-volume-wave.is-filled"));
function pulseWanted() {
  return music.on && music.volume > 0 && !reducedMotion() && document.visibilityState === "visible" && openWaves().length > 0;
}
function stopPulse() {
  cancelAnimationFrame(pulseFrame);
  pulseFrame = 0;
  pulseEnvelope = 0;
  for (const panel of panels) panel.querySelector(".coastal-volume-wave.is-filled")?.style.removeProperty("transform");
}
function pulse(now) {
  if (!pulseWanted()) return stopPulse();
  const seconds = Math.min(0.1, Math.max(0, (now - pulseLast) / 1000));
  pulseLast = now;
  const percent = volumePercent(music.volume);
  const level = window.siteSound?.musicLevel?.();
  let target;
  if (typeof level === "number") {
    pulsePeak = Math.max(level, pulsePeak * Math.exp(-seconds / 4));
    target = pulseTarget(level, pulsePeak);
  } else target = tempoPulse(now / 1000);
  const { rise, fall } = pulseTimes(percent);
  pulseEnvelope = follow(pulseEnvelope, target, seconds, rise, fall);
  const swell = "scaleY(" + (1 + pulseDepth(percent) * pulseEnvelope).toFixed(4) + ")";
  for (const wave of openWaves()) wave.style.transform = swell;
  pulseFrame = requestAnimationFrame(pulse);
}
function updatePulse() {
  if (!pulseWanted()) return stopPulse();
  if (pulseFrame) return;
  pulseLast = performance.now();
  pulseFrame = requestAnimationFrame(pulse);
}

if (art && panels.length) {
  const sliders = new Map();
  function reflect() {
    const { filmed, look } = shownLook();
    const index = Math.max(
      0,
      art.worlds.findIndex((world) => world.id === look)
    );
    const world = art.worlds[index];
    const sound = window.siteSound?.evidence();
    let stored = null;
    try {
      stored = localStorage.getItem("site-sound-volume");
    } catch {
      // Storage is optional.
    }
    const percent = volumePercent(sound?.volume ?? stored ?? 1);
    music.on = Boolean(sound?.musicOn);
    music.volume = percent / 100;
    for (const panel of panels) {
      const open = !panel.closest("[data-theme-menu]").hidden;
      const slider = sliders.get(panel);
      slider.show(world.id);
      slider.setOpen(open);
      const rail = panel.querySelector("[data-volume-rail]");
      if (!rail.hasAttribute("data-moving")) showLevel(panel, percent);
      const film = filmed && scene.getFilmPlayback?.();
      const title = sound?.recordTitle || (film ? "The Door Is Open" : world.music);
      panel.querySelector("[data-art-piece]").textContent = title;
      if (open) {
        drawWave(rail, world.id);
        const sleeve = [...panel.querySelectorAll("template[data-recording]")].find((entry) => entry.dataset.recording === title);
        const cover = panel.querySelector("[data-media-cover]");
        if (sleeve && cover.getAttribute("src") !== sleeve.dataset.cover) cover.src = sleeve.dataset.cover;
        cover.hidden = !sleeve;
      }
    }
    updatePulse();
  }
  // A native range can change before a finger has chosen to tap or scroll.
  // WebKit even cancels the pointer during a stationary tap. The touch contact
  // itself lasts until the finger lifts or the browser actually cancels it.
  function listenToRange(slider, change) {
    let finger = null;
    let direction = null;
    const passive = { passive: true };
    const apply = (event) => change(slider.valueAsNumber, event);
    const movedFinger = (event) => Array.from(event.changedTouches).find((point) => point.identifier === finger?.identifier);
    const directionAt = (point) => {
      const across = Math.abs(point.clientX - finger.clientX);
      const down = Math.abs(point.clientY - finger.clientY);
      if (Math.max(across, down) < 6) return null;
      return across > down ? "horizontal" : "vertical";
    };
    function start(event) {
      if (finger) return;
      finger = event.changedTouches[0];
      direction = null;
    }
    function move(event) {
      const point = movedFinger(event);
      if (!point || direction) return;
      direction = directionAt(point);
      if (direction === "horizontal") apply(event);
    }
    function end(event) {
      const point = movedFinger(event);
      if (!point) return;
      const scrolling = (direction ?? directionAt(point)) === "vertical";
      finger = null;
      if (scrolling) reflect();
      else if (direction !== "horizontal") apply(event);
    }
    function cancel(event) {
      if (!movedFinger(event)) return;
      finger = null;
      reflect();
    }
    slider.addEventListener("touchstart", start, passive);
    slider.addEventListener("touchmove", move, passive);
    slider.addEventListener("touchend", end, passive);
    slider.addEventListener("touchcancel", cancel, passive);
    slider.addEventListener("input", (event) => {
      if (!finger || direction === "horizontal") apply(event);
    });
  }
  for (const panel of panels) {
    sliders.set(panel, mountStyleSlider(panel));
    // A panel that has to scroll shows its glass scrollbar while it scrolls (_sass/_coastal-media.scss).
    const menu = panel.closest("[data-theme-menu]");
    let scrolled = 0;
    menu.addEventListener(
      "scroll",
      () => {
        menu.classList.add("is-scrolling");
        clearTimeout(scrolled);
        scrolled = setTimeout(() => menu.classList.remove("is-scrolling"), 700);
      },
      { passive: true }
    );
    const rail = panel.querySelector("[data-volume-rail]");
    const range = rail.querySelector("input");
    // While a pointer holds the handle the fill and handle follow it in the same frame; a level set
    // from the keyboard or from elsewhere eases over 120 ms (_sass/_coastal-media.scss).
    let held = null;
    const stop = () => {
      if (held) window.siteSound?.gesture("rest");
      held = null;
      rail.removeAttribute("data-moving");
    };
    range.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary) return;
      held = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp };
      rail.setAttribute("data-moving", "");
    });
    function glide(point, time) {
      if (!held) return;
      const dx = point.clientX - held.x,
        dy = point.clientY - held.y,
        dt = time - held.at;
      if (dt < 16 || Math.abs(dx) < 1 || Math.abs(dy) > Math.abs(dx)) return;
      const force = Math.min(1, Math.abs(dx) / Math.max(16, dt));
      const pan = (range.valueAsNumber / Number(range.max) - 0.5) * 0.7;
      window.siteSound?.gesture("rail", force, pan);
      held.x = point.clientX;
      held.y = point.clientY;
      held.at = time;
    }
    range.addEventListener("pointermove", (event) => {
      if (held?.id === event.pointerId && event.pointerType !== "touch") glide(event, event.timeStamp);
    });
    range.addEventListener(
      "touchmove",
      (event) => {
        if (event.touches.length === 1) glide(event.touches[0], event.timeStamp);
      },
      { passive: true }
    );
    range.addEventListener("pointercancel", (event) => {
      if (event.pointerType !== "touch") stop();
    });
    window.addEventListener("pointerup", stop);
    range.addEventListener("touchend", stop, { passive: true });
    range.addEventListener("touchcancel", stop, { passive: true });
    window.addEventListener("blur", stop);
    range.addEventListener("blur", stop);
    range.addEventListener("keydown", (event) => {
      if (event.key === "Escape") stop();
      const next = volumeAfterKey(range.valueAsNumber, event.key);
      if (next === null || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      showLevel(panel, next);
      window.siteSound?.setVolume(next / 100);
    });
    if (absoluteMute) {
      panel.querySelector("[data-volume-row]").hidden = true;
      panel.querySelector("[data-media-footer]").hidden = true;
      panel.querySelector("[data-effects-row]").hidden = true;
    }
    listenToRange(range, (level, event) => {
      showLevel(panel, level);
      if (event.isTrusted) window.siteSound?.setVolume(level / 100);
    });
    new MutationObserver(reflect).observe(panel.closest("[data-theme-menu]"), { attributes: true, attributeFilter: ["hidden"] });
    if (window.ResizeObserver) new ResizeObserver(() => drawWave(rail, shownLook().look)).observe(rail);
  }
  if (stage && scene) {
    const observer = new MutationObserver(reflect);
    observer.observe(scene, { attributes: true, attributeFilter: ["data-drawing"] });
    observer.observe(stage, { attributes: true, attributeFilter: ["class"] });
  }
  window.addEventListener("siteArtChange", reflect);
  window.addEventListener("siteSoundChange", reflect);
  // The pulse stops for Pause motion, reduced motion and a hidden tab, and comes back after them.
  window.addEventListener("siteMotionChange", updatePulse);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", updatePulse);
  document.addEventListener("visibilitychange", updatePulse);
  // Reaching for the panel's button starts fetching the pictures.
  for (const toggle of document.querySelectorAll("[data-theme-toggle]")) {
    toggle.addEventListener("pointerenter", loadPixels, { once: true });
    toggle.addEventListener("focus", loadPixels, { once: true });
  }
  reflect();
}
