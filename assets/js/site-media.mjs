// The panel's Style chooser and Volume meter.
//
// Style is a radio group of the six looks, each a small picture of the same view of the house in that
// look, named under it. The names and ids come from the one list in assets/js/theme.js
// (window.siteArt.worlds). One tab stop; arrows move and choose; Home and End go to the ends.
//
// Volume is the chosen look's music drawn as a waveform whose filled part is the level, with a slim
// handle. A native range underneath keeps touch, keyboard and speech input; it reaches 16 px into the
// panel's padding on each side so its 44 px thumb centres exactly on the drawn level.
import { waveformLevels } from "./coastal-control-art.mjs";
import { lookStill } from "./media-miniatures.mjs";
import { radioAfterKey, volumeAfterKey, volumePercent, volumeText } from "./site-media-keys.mjs";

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
async function chooseLook(id, trusted) {
  if (!art.worlds.some((world) => world.id === id)) return;
  const ticket = ++choosing;
  if (trusted && id !== art.look) {
    const index = art.worlds.findIndex((world) => world.id === id),
      u = index / (art.worlds.length - 1);
    window.siteSound?.gesture("detent", u, (u - 0.5) * 0.7);
  }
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

function buildPicker(panel) {
  const group = panel.querySelector("[data-look-picker]");
  const count = art.worlds.length;
  art.worlds.forEach((world, index) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "coastal-look";
    option.setAttribute("role", "radio");
    option.setAttribute("aria-checked", "false");
    option.setAttribute("aria-posinset", String(index + 1));
    option.setAttribute("aria-setsize", String(count));
    option.tabIndex = -1;
    option.dataset.look = world.id;
    const picture = document.createElement("span");
    picture.className = "coastal-look-picture";
    picture.setAttribute("aria-hidden", "true");
    picture.style.backgroundColor = lookStill(world.id).color;
    const name = document.createElement("span");
    name.className = "coastal-look-name";
    name.textContent = world.name;
    option.append(picture, name);
    group.append(option);
  });
  const options = () => [...group.querySelectorAll("[role=radio]")];
  group.addEventListener("click", (event) => {
    const option = event.target.closest("[role=radio]");
    if (!option) return;
    options().forEach((each) => (each.tabIndex = each === option ? 0 : -1));
    chooseLook(option.dataset.look, event.isTrusted);
  });
  group.addEventListener("keydown", (event) => {
    const list = options();
    const current = list.indexOf(document.activeElement);
    if (current < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const columns = Math.max(1, Math.round(group.getBoundingClientRect().width / Math.max(1, list[0].getBoundingClientRect().width)));
    const next = radioAfterKey(current, event.key, list.length, Math.min(columns, list.length));
    if (next === null) return;
    event.preventDefault();
    list.forEach((option, i) => (option.tabIndex = i === next ? 0 : -1));
    list[next].focus();
    chooseLook(list[next].dataset.look, event.isTrusted);
  });
  // A pause on an option fetches what that look needs.
  let pending = 0;
  const intend = (event) => {
    const option = event.target.closest?.("[role=radio]");
    clearTimeout(pending);
    if (option) pending = setTimeout(() => prepareLook(option.dataset.look), 150);
  };
  group.addEventListener("pointerover", intend);
  group.addEventListener("focusin", intend);
  group.addEventListener("pointerleave", () => clearTimeout(pending));
}

// The pictures load the first time the panel opens, not with every page.
function dressPictures(panel) {
  if (panel.hasAttribute("data-dressed")) return;
  panel.setAttribute("data-dressed", "");
  for (const option of panel.querySelectorAll(".coastal-look")) {
    option.querySelector(".coastal-look-picture").style.backgroundImage = 'url("' + lookStill(option.dataset.look).src + '")';
  }
}

if (art && panels.length) {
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
    for (const panel of panels) {
      panel.querySelector("[data-art-name]").textContent = world.name;
      const group = panel.querySelector("[data-look-picker]");
      for (const option of group.querySelectorAll("[role=radio]")) {
        const chosen = option.dataset.look === world.id;
        option.setAttribute("aria-checked", String(chosen));
        if (!group.contains(document.activeElement)) option.tabIndex = chosen ? 0 : -1;
      }
      const rail = panel.querySelector("[data-volume-rail]");
      if (!rail.hasAttribute("data-moving")) showLevel(panel, percent);
      const film = filmed && scene.getFilmPlayback?.();
      const title = sound?.recordTitle || (film ? "The Door Is Open" : world.music);
      panel.querySelector("[data-art-piece]").textContent = title;
      if (!panel.closest("[data-theme-menu]").hidden) {
        dressPictures(panel);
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
    buildPicker(panel);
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
  reflect();
}
