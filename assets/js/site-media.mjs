// The panel's Style chooser and Volume meter.
//
// Style is a slider with one detent per look, in the order of the one list in assets/js/theme.js
// (window.siteArt.worlds). Above it a picture of his house from the sea, rendered by the 3D home in the
// look under the thumb (assets/img/media-controls/looks/, made by bin/capture_look_pictures.cjs), and
// the look's name stands in the panel's Style line. One tab stop: Left/Right and Up/Down move one look,
// Home and End go to the ends. Drag, or tap a detent. The name and the picture follow the thumb at
// once; the look itself, which cross-fades the page, is applied when the thumb settles: on release, or
// 300 ms after the last key.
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
// The panel's glass: words that follow what is behind it (light over dark, dark over light).
import "./glass-ink.mjs";

const art = window.siteArt;
const panels = [...document.querySelectorAll("[data-site-media]")];
const scene = document.querySelector("[data-home-desk-scene]");
const stage = scene?.closest("[data-home-artifact-stage]");
const absoluteMute = new URLSearchParams(location.search).get("sound") === "0";
const svgNS = "http://www.w3.org/2000/svg";
const reducedMotion = () => window.siteMotion?.paused || matchMedia("(prefers-reduced-motion: reduce)").matches;

// A pause at a detent and the final selection share the same requests. Prepare
// both title and label before the fade. CSS chooses the Latin subset for "Aa".
const lookFaces = new Map([
  ["field-guide", ['600 1em "Newsreader"']],
  ["silkscreen", ['400 1em "Big Shoulders Display"']],
  ["pencil", ['400 1em "Graphite Sketch"', '400 1em "Architects Daughter"']],
  ["cosmic", ['italic 800 1em "Barlow Condensed"', '600 1em "Shantell Sans"']],
  ["paint", ['600 1em "Fraunces"']],
  ["thermal", ['400 1em "B612 Mono"']],
]);
const prepared = new Map();
// Retrying fonts.load on the same failed CSS face just returns its rejected
// promise. On the next request replace only that subset, in its original sheet
// so the URL, weight range and any other subsets stay intact.
function resetFailedFaces(fonts) {
  const failed = Array.from(document.fonts).filter(
    (face) => face.status === "error" && fonts.some((font) => font.includes('"' + face.family.replace(/["']/g, "") + '"'))
  );
  if (!failed.length) return;
  for (const sheet of document.styleSheets) {
    if (!sheet.href || new URL(sheet.href).origin !== location.origin) continue;
    try {
      const rules = sheet.cssRules;
      for (let i = 0; i < rules.length; i++) {
        const rule = rules[i];
        if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
        if (!failed.some((face) => face.family === rule.style.fontFamily && face.unicodeRange === rule.style.unicodeRange)) continue;
        sheet.insertRule(rule.cssText, i + 1);
        sheet.deleteRule(i);
      }
    } catch {
      // An inaccessible or read-only sheet can still use the fallback.
    }
  }
}
export function prepareLook(id) {
  const fonts = lookFaces.get(id);
  if (!fonts || !document.fonts?.load) return Promise.resolve(id);
  if (!prepared.has(id)) {
    const ready = Promise.resolve()
      .then(() => {
        resetFailedFaces(fonts);
        return Promise.all(fonts.map((font) => document.fonts.load(font, "Aa")));
      })
      .catch(() => [])
      .then((faces) => {
        // Missing CSS or an unavailable font leaves the fallback usable. Allow a later retry.
        if (!faces.length || faces.some((group) => !group.length)) prepared.delete(id);
        return id;
      });
    prepared.set(id, ready);
  }
  return prepared.get(id);
}
if (art) art.prepareLook = prepareLook;

// Keep the old page visible while a live house prepares its next settled picture.
// Both pictures belong to the root transition, including the glass above the house.
let lookTransition = null;
function canCrossfade() {
  const live = /[?&]cinematic=live(?:&|$)/.test(location.search);
  return document.startViewTransition && !reducedMotion() && !document.hidden && (!navigator.webdriver || live);
}
function applyLook(id, current, panel, reveal) {
  const publish = () => {
    if (!current()) return;
    art.set(id);
    if (panel.hasAttribute("data-world-drawn")) {
      panel.dispatchEvent(new CustomEvent("world:look", { bubbles: true, detail: { look: id } }));
    }
  };
  const commit = () => (reveal ? reveal(publish) : publish());
  const root = document.documentElement;
  if (!current() || !canCrossfade()) {
    commit();
    return;
  }
  lookTransition?.skipTransition();
  root.classList.add("look-crossfading");
  try {
    const transition = document.startViewTransition(commit);
    lookTransition = transition;
    const done = () => {
      if (lookTransition !== transition) return;
      lookTransition = null;
      root.classList.remove("look-crossfading");
    };
    transition.ready.catch(() => {});
    transition.finished.then(done, done);
    return transition.updateCallbackDone;
  } catch {
    root.classList.remove("look-crossfading");
    commit();
  }
}

let choosing = 0;
async function chooseLook(id, ticket, panel) {
  const previous = art.look;
  if (ticket !== choosing || !art.worlds.some((world) => world.id === id) || (id === previous && id === shownLook().look)) return;
  // A slow preparation never holds the choice for long.
  await Promise.race([prepareLook(id), new Promise((resolve) => setTimeout(resolve, 400))]);
  const current = () => ticket === choosing && art.look === previous;
  if (!current()) return;
  const fade = canCrossfade();
  const reveal = await scene?.stagePageLook?.(id, current, fade);
  if (reveal === false) return;
  return applyLook(id, current, panel, reveal);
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

// The pictures: one view of the house, one hour, each rendered by the 3D home in its own look, so a
// picture shows what that look really draws (Sirui, December 7, 2026: "fior each style, its own
// unqiue ilsltuaiton styel is best"). Each is 736 x 216, twice the window, for 2x screens. None comes
// with the page: the first time a panel opens, the picture under the thumb is fetched first and the
// other looks' pictures after it when data use allows and the panel is still open.
// A module version doesn't carry over to relative image URLs. Use the individual
// build hashes for both the selected picture and the six low-priority requests.
const previews = document.querySelector("script[data-look-previews]");
const pictureUrl = (id) =>
  previews?.getAttribute("data-preview-" + id) || new URL("../img/media-controls/looks/" + id + ".webp", import.meta.url).href;
const fetchedPictures = new Map();
function fetchPictures(shown, ids, open) {
  // The picture on screen is already loaded; the others are fetched quietly behind it.
  if (!fetchedPictures.has(shown)) fetchedPictures.set(shown, null);
  const network = navigator.connection;
  if (!open || document.hidden || network?.saveData || network?.metered || matchMedia("(prefers-reduced-data: reduce)").matches) return;
  for (const id of ids) {
    if (fetchedPictures.has(id)) continue;
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "low";
    image.src = pictureUrl(id);
    fetchedPictures.set(id, image);
  }
}
const make = (tag, className) => {
  const element = document.createElement(tag);
  element.className = className;
  return element;
};

// Builds the slider inside a panel's [data-look-picker] for `stops` ({ id, name }, in order) and
// returns its controller. The live panel passes the looks in window.siteArt.worlds; a look gets its
// detent once it is built and its picture has been captured.
export function mountStyleSlider(panel, stops = art.worlds.map(({ id, name }) => ({ id, name }))) {
  const group = panel.querySelector("[data-look-picker]");
  const nameText = panel.querySelector("[data-art-name]");
  const label = panel.querySelector("[data-look-row] .coastal-media-line > span[id]");
  const count = stops.length;
  const ids = stops.map((stop) => stop.id);
  // A decode can finish after <details> closes but before its toggle event.
  const warmOthers = (shown) => fetchPictures(shown, ids, open && !panel.closest?.("details:not([open])"));
  const frame = make("span", "coastal-look-window");
  // Two layers, so a new picture can fade in over the one it replaces.
  const layers = [0, 1].map(() => {
    const layer = make("img", "coastal-look-picture");
    layer.alt = "";
    layer.width = 736;
    layer.height = 216;
    layer.decoding = "async";
    layer.draggable = false;
    return layer;
  });
  const slider = make("div", "coastal-look-slider");
  const rail = make("span", "coastal-look-rail");
  const thumb = make("span", "coastal-look-thumb");
  // The picture repeats what the slider's value already says, so it is decoration.
  frame.setAttribute("aria-hidden", "true");
  frame.append(...layers);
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
    preparing = null,
    intent = 0,
    open = false,
    pictured = null,
    ticket = 0;

  // ---- The picture: the look under the thumb, faded in over the last one in about 180 ms ----
  // A hidden slider tracks the active look without decoding a picture for every change.
  function picture() {
    const id = stops[index]?.id;
    if (!open || !id || id === pictured) return;
    pictured = id;
    // The later layer is on top. If it shows a picture, that picture stays underneath, whole, and the
    // other layer comes on top for the new one; if it never appeared (its file was still on the way),
    // the new picture simply takes its place.
    let over = frame.lastElementChild;
    if (over.hasAttribute("data-shown")) {
      for (const fade of over.getAnimations?.() || []) fade.finish();
      over = frame.firstElementChild;
      frame.append(over);
    }
    const under = frame.firstElementChild;
    over.removeAttribute("data-shown");
    const mine = ++ticket;
    over.src = pictureUrl(id);
    over.decode().then(
      () => {
        if (mine !== ticket) return;
        over.setAttribute("data-shown", "");
        if (open && !reducedMotion() && over.animate) over.animate({ opacity: [0, 1] }, { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" });
        warmOthers(id);
      },
      () => {
        if (mine !== ticket) return;
        // Retry this preview when the visitor reopens the panel. Leave the
        // selected look alone and never loop on a broken image while open.
        // WebKit can keep a failed request when assigned the same URL again.
        over.removeAttribute("src");
        pictured = null;
        // A look without a picture shows the bare window, never another look's picture.
        under.removeAttribute("data-shown");
        warmOthers(id);
      }
    );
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
    picture();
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
    // Invalidate the last wait as soon as a key moves, even back to the
    // current look. The 300 ms keyboard pause belongs to the new choice.
    slider.removeAttribute("aria-busy");
    const request = ++choosing;
    settle = setTimeout(async () => {
      settle = 0;
      preparing = { request, from: art.look };
      // A cached choice should never blink a loading indicator.
      const wait = setTimeout(() => {
        if (request === choosing) slider.setAttribute("aria-busy", "true");
      }, 200);
      try {
        await chooseLook(stops[index].id, request, panel);
      } finally {
        clearTimeout(wait);
        if (preparing?.request === request) {
          preparing = null;
          slider.removeAttribute("aria-busy");
          if (request === choosing) show(shownLook().look);
        }
      }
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
  }
  let touchStart = null;
  slider.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button > 0) return;
    ++choosing;
    slider.removeAttribute("aria-busy");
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
    // Consume this contact only. A second tap can arrive before a slow look is ready.
    if (held.touch && (held.moved || how === "up")) touchStart = null;
    if (held.moved) window.siteSound?.gesture("rest");
    if (how === "cancel") {
      show(shownLook().look);
      return;
    }
    if (how === "up" && held.touch && !held.moved) {
      jumpTo(event.clientX, held.span, event.isTrusted);
    } else place(index, true);
    settleOn(0);
  };
  slider.addEventListener("pointerup", (event) => release(event, "up"));
  slider.addEventListener("pointercancel", (event) => release(event, "cancel"));
  slider.addEventListener("lostpointercapture", (event) => release(event, "lost"));
  slider.addEventListener("pointerleave", () => clearTimeout(intent));
  // Some touch browsers cancel the pointer of a finger that taps without moving; the touch itself
  // still ends, so a short, still touch is a tap on the detent under it.
  const passive = { passive: true };
  const moved = (touch) =>
    !touch || touch.identifier !== touchStart.id || Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y) >= 8;
  slider.addEventListener(
    "touchstart",
    (event) => {
      const touch = event.touches[0];
      touchStart = event.touches.length === 1 ? { id: touch.identifier, x: touch.clientX, y: touch.clientY, at: event.timeStamp } : null;
    },
    passive
  );
  // Once a scroll starts, returning to the same detent does not make it a tap.
  slider.addEventListener(
    "touchmove",
    (event) => {
      if (touchStart && (event.touches.length !== 1 || moved(event.touches[0]))) touchStart = null;
    },
    passive
  );
  slider.addEventListener("touchcancel", () => (touchStart = null), passive);
  slider.addEventListener(
    "touchend",
    (event) => {
      const touch = event.changedTouches[0];
      const tap = touchStart && !drag && !event.touches.length && !moved(touch) && event.timeStamp - touchStart.at < 500;
      touchStart = null;
      if (!tap) return;
      jumpTo(touch.clientX, ends(), true);
      settleOn(0);
    },
    passive
  );

  // ---- From outside: the look changed, or the panel opened or closed ----
  function show(id) {
    // A sound or panel update during preparation still reports the old page.
    if (drag || settle || (preparing?.request === choosing && preparing.from === id)) return;
    const i = Math.max(
      0,
      stops.findIndex((stop) => stop.id === id)
    );
    const changed = choose(i);
    place(i, open && changed);
  }
  function setOpen(next) {
    if (open === next) return;
    open = next;
    if (!open) return;
    if (pictured !== stops[index]?.id) {
      // A film or the other slider changed looks while this one was closed.
      for (const layer of layers) {
        for (const fade of layer.getAnimations?.() || []) fade.finish();
        layer.removeAttribute("data-shown");
      }
      picture();
    } else if (frame.lastElementChild.hasAttribute("data-shown")) {
      // The first image may have finished after the panel closed.
      warmOthers(pictured);
    }
  }
  function dispose() {
    // The house can go away during a key pause or an in-flight choice.
    // A newer selection from the page's own slider still belongs to the visitor.
    clearTimeout(intent);
    clearTimeout(settle);
    if (preparing?.request === choosing) ++choosing;
    ++ticket;
    drag = null;
    frame.remove();
    slider.remove();
  }
  choose(0);
  place(0);
  return { show, setOpen, slider, stops, dispose };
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
  function reflectLevel(percent) {
    music.volume = percent / 100;
    for (const panel of panels) {
      if (!panel.querySelector("[data-volume-rail]").hasAttribute("data-moving")) showLevel(panel, percent);
    }
    updatePulse();
  }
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
    reflectLevel(percent);
    for (const panel of panels) {
      const open = !panel.closest("[data-theme-menu]").hidden;
      const slider = sliders.get(panel);
      slider.show(world.id);
      slider.setOpen(open);
      const rail = panel.querySelector("[data-volume-rail]");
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
  window.addEventListener("siteSoundChange", ({ detail }) => {
    // The range updates on every step. Its level changes the pulse, never the waveform or album.
    if (detail?.volumeOnly) reflectLevel(volumePercent(detail.volume));
    else reflect();
  });
  // The pulse stops for Pause motion, reduced motion and a hidden tab, and comes back after them.
  window.addEventListener("siteMotionChange", updatePulse);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", updatePulse);
  document.addEventListener("visibilitychange", updatePulse);
  reflect();
}
