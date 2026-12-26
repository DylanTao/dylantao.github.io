// The hidden listening page (_pages/sound-lab.md): every interface and object sound the site can make,
// each with a button, a sentence saying when a visitor hears it, and its measured numbers; "before" and
// "after" side by side for every sound the December 2026 restraint passes changed. The old parameters
// live in sound-lab.mjs and nowhere on an ordinary page.
//
// The volume slider at the top is the site's shared level: it reads window.siteSound.evidence().volume
// (or localStorage "site-sound-volume" before site-sound.mjs has loaded), sets it with
// window.siteSound.setVolume(0..1), and follows the "siteSoundChange" event (detail.volume). This page's
// own output applies the level the way engine.mjs does: MASTER.gain * volume ** 1.5.
import { MASTER, buildGraph, schedule } from "./engine.mjs";
import { createGestureFoley } from "./gesture-foley.mjs";
import { TUNINGS, engineNotes } from "./sound-lab.mjs";
import { play as scoreOf } from "./score.mjs";

const VOLUME_KEY = "site-sound-volume";
const RECORD = "../../audio/desk-records/a-tugboat-for-two.mp3";

// name: the measured row in report.json; when: one plain sentence; changed: has a "before".
const SOUNDS = [
  {
    id: "latch",
    label: "Press (retired)",
    when: "The old button sound and its softer December 7 version now play only here.",
    changed: true,
    run: (f) => f.play("latch"),
  },
  {
    id: "land-ceramic-0.3",
    label: "Mug set down",
    when: "Putting the coffee mug back on the homepage desk.",
    changed: true,
    run: (f) => f.play("land", 0.3, 0.4, "ceramic"),
  },
  { id: "pour-0.8", label: "Pour", when: "Tipping the mug until coffee pours (held for two seconds here).", changed: true, held: ["pour", 0.8, 2] },
  { id: "drip", label: "Drip", when: "The last drops after a pour.", changed: true, run: (f) => f.play("drip", 0.6, 0.4) },
  {
    id: "record",
    label: "Record start and stop",
    when: "A homepage record starting, playing two seconds and pausing. After: in over 350 ms, out over 220 ms.",
    changed: true,
    record: true,
  },
  {
    id: "detent",
    label: "Style step",
    when: "The first step in a run of Style changes. Silent while music plays.",
    changed: true,
    run: (f) => f.play("detent", 0.5),
  },
  {
    id: "rail",
    label: "Slider rub",
    when: "Dragging the Style or Volume slider. Silent while music plays.",
    changed: true,
    held: ["rail", 0.5, 0.6],
  },
  { id: "pet", label: "Companion touch", when: "Touching the little companion.", run: (f) => f.play("pet", 0.5) },
  { id: "drag", label: "Companion drag", when: "Dragging the companion across the page.", held: ["drag", 0.5, 0.6] },
  { id: "throw", label: "Companion throw", when: "Letting go of the companion mid-swing.", run: (f) => f.play("throw", 0.6) },
  { id: "land-soft-0.3", label: "Companion lands soft", when: "The companion landing on text.", run: (f) => f.play("land", 0.3, 0, "soft") },
  { id: "land-hard-0.3", label: "Companion lands hard", when: "The companion landing on an edge.", run: (f) => f.play("land", 0.3, 0, "hard") },
  { id: "engine-tap", label: "Lab tap", when: "Only with ?sound-lab=1: a press, in the hour's key.", changed: true, event: ["tap", {}] },
  { id: "engine-open", label: "Lab open", when: "Only with ?sound-lab=1: a card or panel opening.", changed: true, event: ["open", {}] },
  { id: "engine-close", label: "Lab close", when: "Only with ?sound-lab=1: a card or panel closing.", changed: true, event: ["close", {}] },
  {
    id: "engine-switch-on",
    label: "Lab switch",
    when: "Only with ?sound-lab=1: a switch turned on.",
    changed: true,
    event: ["switch", { on: true }],
  },
  {
    id: "engine-point-2",
    label: "Lab point",
    when: "Only with ?sound-lab=1: pointing at a navigation link.",
    changed: true,
    event: ["point", { index: 2 }],
  },
];

const root = document.querySelector("[data-sound-lab]");
const measured = JSON.parse(document.getElementById("sound-lab-measurements")?.textContent || "{}");
let context = null;
let preview = null;
let record = null;

function storedVolume() {
  const shared = window.siteSound?.evidence?.().volume;
  if (Number.isFinite(shared)) return shared;
  try {
    const value = localStorage.getItem(VOLUME_KEY);
    if (value !== null && Number.isFinite(+value)) return Math.min(1, Math.max(0, +value));
  } catch {
    // Private mode: full volume, as the site assumes.
  }
  return 1;
}

function applyVolume(volume) {
  preview?.graph?.master.gain.setTargetAtTime(MASTER.gain * volume ** 1.5, context.currentTime, 0.018);
}

function stopPreview() {
  const last = preview;
  preview = null;
  if (!last) return;
  last.notice.textContent = "";
  clearInterval(last.timer);
  if (!last.graph) return;
  // Fade the whole comparison, including the room's tail. A record's own
  // 350/220 ms envelope remains untouched when it plays to completion.
  const { master } = last.graph;
  const now = context.currentTime;
  const level = master.gain.value;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(level, now);
  master.gain.linearRampToValueAtTime(0, now + 0.015);
  last.source?.stop(now + 0.015);
  setTimeout(() => master.disconnect(), 80);
}

async function loadRecord() {
  const response = await fetch(new URL(RECORD, import.meta.url));
  if (!response.ok) throw new Error("Record unavailable");
  return context.decodeAudioData(await response.arrayBuffer());
}

function playRecord(graph, buffer, which) {
  const source = context.createBufferSource(),
    gain = context.createGain(),
    now = context.currentTime + 0.02,
    length = 2.5;
  source.buffer = buffer;
  source.connect(gain).connect(graph.dry);
  if (which === "after") {
    // As site-sound.mjs installFades: in over 350 ms, out over 220 ms before the pause.
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 0.35);
    gain.gain.setValueAtTime(1, now + length - 0.22);
    gain.gain.linearRampToValueAtTime(0, now + length);
  }
  source.start(now, 14);
  source.stop(now + length);
  return source;
}

async function play(sound, which, notice) {
  stopPreview();
  const next = { notice };
  preview = next;
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    context ??= new Context({ latencyHint: "interactive" });
    if (context.state !== "running") await context.resume();
    if (preview !== next) return;
    // Share a pending download, but only the latest press may start a source.
    if (sound.record)
      record ??= loadRecord().catch((error) => {
        record = null;
        throw error;
      });
    const buffer = sound.record ? await record : null;
    if (preview !== next) return;

    // Keep one context. Each audition gets a fresh limiter and room so the
    // previous sound cannot compress the opening of the next one.
    const graph = buildGraph(context);
    next.graph = graph;
    graph.master.gain.value = MASTER.gain * storedVolume() ** 1.5;
    if (sound.record) {
      next.source = playRecord(graph, buffer, which);
    } else if (sound.event) {
      const [event, detail] = sound.event;
      const mode = document.documentElement.dataset.themeMode || "noon";
      schedule(graph, engineNotes(event, scoreOf(event, mode, detail), which));
    } else {
      const voice = createGestureFoley(graph, { tuning: TUNINGS[which] });
      if (!sound.held) return sound.run(voice);
      const [kind, strength, seconds] = sound.held,
        until = performance.now() + seconds * 1000;
      next.timer = setInterval(() => {
        if (performance.now() > until) return clearInterval(next.timer);
        voice.play(kind, strength, 0.2);
      }, 1000 / 60);
    }
  } catch {
    if (preview === next) notice.textContent = " The preview couldn’t play. Try again.";
  }
}

// Peak and RMS in dBFS, centroid, share above 2 kHz, time to fall 40 dB, attack.
const numbers = (row) =>
  row
    ? `${row.peakDb} peak · ${row.rmsDb} RMS · ${row.centroidHz} Hz · ${row.above2kPct}% > 2 kHz · ${row.fall40Ms} ms fall · ${row.attackMs} ms rise`
    : "";

function button(text, sound, which, notice) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = "sound-lab-play";
  element.dataset.which = which;
  element.textContent = text;
  element.setAttribute("aria-label", `${text}: ${sound.label}`);
  element.addEventListener("click", () => void play(sound, which, notice));
  return element;
}

function render() {
  const list = root.querySelector("[data-sound-lab-list]");
  for (const sound of SOUNDS) {
    const item = document.createElement("li");
    item.className = "sound-lab-row";
    const text = document.createElement("div");
    text.className = "sound-lab-text";
    const name = document.createElement("strong");
    name.textContent = sound.label;
    const when = document.createElement("span");
    when.textContent = ` ${sound.when}`;
    text.append(name, when);
    const data = measured[sound.id];
    if (data) {
      const after = document.createElement("small");
      after.textContent = (sound.changed ? "After: " : "") + numbers(data.after);
      text.append(after);
      if (sound.changed && data.before) {
        const before = document.createElement("small");
        before.textContent = `Before: ${numbers(data.before)}`;
        text.append(before);
      }
    }
    const notice = document.createElement("span");
    notice.setAttribute("role", "status");
    text.append(notice);
    const buttons = document.createElement("div");
    buttons.className = "sound-lab-buttons";
    if (sound.changed) buttons.append(button("Before", sound, "before", notice), button("After", sound, "after", notice));
    else buttons.append(button("Play", sound, "after", notice));
    item.append(text, buttons);
    list.append(item);
  }
}

function bindVolume() {
  const slider = root.querySelector("[data-sound-lab-volume]"),
    readout = root.querySelector("[data-sound-lab-volume-value]");
  const show = (volume) => {
    const percent = Math.round(volume * 100);
    slider.value = String(percent);
    slider.style.setProperty("--fill", `${percent}%`);
    slider.setAttribute("aria-valuetext", `${percent} percent`);
    readout.textContent = String(percent);
  };
  show(storedVolume());
  slider.addEventListener("input", () => {
    const volume = Number(slider.value) / 100;
    if (window.siteSound?.setVolume) window.siteSound.setVolume(volume);
    else
      try {
        localStorage.setItem(VOLUME_KEY, String(volume));
      } catch {
        // The level still applies to this page.
      }
    applyVolume(volume);
    show(volume);
  });
  window.addEventListener("siteSoundChange", ({ detail }) => {
    if (!Number.isFinite(detail?.volume)) return;
    applyVolume(detail.volume);
    show(detail.volume);
  });
}

if (root) {
  render();
  bindVolume();
  window.addEventListener("pagehide", stopPreview);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPreview();
  });
}
