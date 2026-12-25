// Ordinary visits play the authored house recordings after opt-in. The
// instrument lab keeps the synthesized gestures in the current hour's key.
import { createSound } from "./engine.mjs";
import { createGestureFoley } from "./gesture-foley.mjs";
import { createCoastalMusic, isCoastalRecording } from "./coastal-music.mjs";

const PRESSABLE = "a[href], button, summary, [role='button'], [role='option'], [role='tab']";
// Rule 1 (gesture-foley.mjs): the thing that starts music is silent. An element with
// data-sound="none", or inside one, makes no press latch, no tap and no open or close cue. The
// controls below start, stop, pause, seek or change a recording, so they are silent whether or not
// their markup carries the attribute yet: the music is the answer to the click.
export const SILENT_CONTROLS = [
  "[data-sound='none']",
  // Sound and FX in the time, style and sound panel.
  "[data-sound-toggle]",
  "[data-effects-toggle]",
  // The homepage record player: the vinyl opener and the album card's transport.
  "[data-home-record-open]",
  "[data-home-record-play]",
  "[data-home-record-prev]",
  "[data-home-record-next]",
  // The 3D home: its record, the house film and the boat (both scored), and the film's transport.
  "[data-world-listening-spin]",
  "[data-world-visit-start]",
  "[data-world-visit-play]",
  "[data-world-visit-prior]",
  "[data-world-visit-next]",
].join(", ");
export const isSilentControl = (element) => Boolean(element?.closest?.(SILENT_CONTROLS));
const SWITCH = "[role='switch'], input[type='checkbox']";
const ROWS = [
  // The navigation's links, left to right, are a rising scale.
  { row: ".navbar-nav", item: ".nav-link" },
  // The theme panel's four hours.
  { row: ".theme-stops", item: ".theme-option" },
];

export function createSiteSound({
  root = document,
  view = globalThis,
  audioContext = null,
  instrumentLab = false,
  recordSelected = () => false,
  musicEnabled = () => false,
  effectsEnabled = () => true,
} = {}) {
  const mode = () => root.documentElement.dataset.themeMode || "noon";
  const sound = createSound({ mode, audioContext });
  const effectsAudible = () => effectsEnabled() && sound.on && !root.hidden;
  const musicAudible = () => musicEnabled() && sound.on && !root.hidden && !recordSelected();
  const effect = (name, detail) => effectsAudible() && sound.play(name, detail);
  const reduced = view.matchMedia?.("(prefers-reduced-motion: reduce)");
  const listeners = [];
  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    listeners.push(() => target.removeEventListener(type, handler, options));
  };
  let coastal = null;
  let gestures = null;
  // When the recorded score last answered a click with a motif (rule 4: one gesture, one sound).
  let cuedAt = -Infinity;
  let syncCoast = null;
  let pointed = null,
    lastPoint = 0,
    lastArrive = 0,
    arrived = null,
    scrolled = false,
    lastMode = mode(),
    expanding = null,
    sections = null;

  function point(target) {
    for (const { row, item } of ROWS) {
      const element = target.closest?.(item),
        container = element?.closest(row);
      if (!container) continue;
      const now = performance.now();
      if (element === pointed || now - lastPoint < 70) return;
      pointed = element;
      lastPoint = now;
      const items = [...container.querySelectorAll(item)].filter((candidate) => candidate.offsetParent !== null);
      effect("point", { index: Math.max(0, items.indexOf(element)), of: items.length });
      return;
    }
    pointed = null;
  }

  function bindInstrument() {
    listen(root, "pointerover", (event) => event.pointerType === "mouse" && point(event.target), { passive: true });
    listen(root, "focusin", (event) => event.target.matches?.(":focus-visible") && point(event.target));
    // A press: a knock, unless the control makes its own sound (a switch, something that opens).
    listen(
      root,
      "pointerdown",
      (event) => {
        const control = event.target.closest?.(PRESSABLE);
        if (!control || control.matches(SWITCH) || control.matches("summary, [aria-expanded]") || isSilentControl(control)) return;
        effect("tap");
      },
      { passive: true, capture: true }
    );
    // A switch speaks after its own handler has flipped it.
    listen(root, "click", (event) => {
      const control = event.target.closest?.(SWITCH);
      if (control) effect("switch", { on: control.getAttribute("aria-checked") === "true" || control.checked === true });
    });
    // Things that open: a control that says so (aria-expanded), read before and after its click.
    listen(
      root,
      "click",
      (event) => {
        const control = event.target.closest?.("[aria-expanded]");
        expanding = control && !isSilentControl(control) ? { control, was: control.getAttribute("aria-expanded") } : null;
      },
      { capture: true }
    );
    listen(root, "click", () => {
      const pending = expanding;
      expanding = null;
      if (!pending) return;
      // Some controls flip in a later task (a transition's start); give them one.
      setTimeout(() => {
        const now = pending.control.getAttribute("aria-expanded");
        if (now !== pending.was) effect(now === "true" ? "open" : "close");
      }, 0);
    });
    // A <details> element's toggle does not bubble, so it is caught on the way down.
    listen(
      root,
      "toggle",
      (event) => event.target instanceof view.HTMLDetailsElement && !isSilentControl(event.target) && effect(event.target.open ? "open" : "close"),
      { capture: true }
    );
    // The hour changing key.
    listen(view, "siteThemeChange", () => {
      const next = mode();
      if (next === lastMode) return;
      lastMode = next;
      effect("hour");
    });
    // A thrown row coming to rest (shelf.mjs).
    listen(root, "shelf:rest", () => effect("land", { force: 0.35 }));
    // The homepage's sections arrive as the page scrolls: one soft bar each, never on load and
    // never the same section twice running.
    listen(view, "scroll", () => (scrolled = true), { passive: true, once: true });
    const marked = [...root.querySelectorAll("[data-home-section]")];
    if (marked.length && view.IntersectionObserver) {
      sections = new view.IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting || !scrolled || entry.target === arrived) continue;
            const now = performance.now();
            if (now - lastArrive < 900) continue;
            lastArrive = now;
            arrived = entry.target;
            effect("arrive", { index: marked.indexOf(entry.target) });
          }
        },
        { threshold: 0.35 }
      );
      for (const section of marked) sections.observe(section);
      listeners.push(() => sections.disconnect());
    }
  }

  function bindCoastal() {
    // This preview uses a separate rendering clock. The public soundtrack follows
    // actual visitor playback and never a lab pose or an authored test still.
    const params = new URLSearchParams(view.location.search);
    const scene = root.querySelector("[data-home-desk-scene]");
    const stage = scene?.closest("[data-home-artifact-stage]");
    if (params.get("scene-lab") === "1") return;
    coastal ??= createCoastalMusic(sound.graph);
    const recordingFor = (look) => view.siteArt?.worlds?.find((world) => world.id === look)?.recording || look;
    const pageLook = () => recordingFor(view.siteArt?.look || "realistic");
    const look = () => {
      const style = recordingFor(scene?.dataset.drawing);
      return visible3D() && isCoastalRecording(style) ? style : pageLook();
    };
    const visible3D = () => stage?.dataset.deskMode === "3d" && scene.getAttribute("aria-hidden") !== "true";
    const rect = scene?.getBoundingClientRect();
    let visible = rect && rect.bottom > 0 && rect.top < view.innerHeight;
    let arrival = false;
    let scrollAt = -Infinity;
    const onRail = () => stage?.classList.contains("is-world-visit");
    const filmClock = () => scene.getFilmPlayback?.();
    const recordClock = () => scene.getListeningPlayback?.();
    const liftNeedle = () => scene.finishListeningRecord?.();
    // Sound and Volume are explicit choices, including when the visitor keeps the picture still.
    const cuesAllowed = () => musicAudible() && effectsAudible() && !reduced?.matches && !view.siteMotion?.paused;
    const available = () => musicAudible() && visible && visible3D();
    syncCoast = (seek, explicit = false) => {
      if (!musicAudible()) coastal.pause({ hard: recordSelected() });
      else if (!visible3D() || !visible) coastal.select(pageLook(), { explicit });
      else if (scene.dataset.sceneState !== "ready") coastal.pause();
      else if (onRail()) coastal.playFilm(filmClock, seek === true);
      else if (recordClock()) coastal.playRecord(recordClock, liftNeedle);
      else coastal.select(look(), { explicit });
    };
    if (stage) {
      const observer = new view.MutationObserver(syncCoast);
      observer.observe(scene, { attributes: true, attributeFilter: ["data-scene-state", "data-drawing", "aria-hidden"] });
      observer.observe(stage, { attributes: true, attributeFilter: ["data-desk-mode", "class"] });
      listeners.push(() => observer.disconnect());
    }
    if (scene && view.IntersectionObserver) {
      const exposure = new view.IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        syncCoast();
      });
      exposure.observe(scene);
      listeners.push(() => exposure.disconnect());
    }
    listen(root, "coastal:score", ({ detail }) => {
      if (detail?.kind !== "film" || !isCoastalRecording(recordingFor(detail.look))) return;
      if (detail.action === "stop" || detail.action === "pause") coastal.pause();
      else syncCoast(detail.action === "seek");
    });
    listen(view, "siteMotionChange", syncCoast);
    listen(view, "siteArtChange", syncCoast);
    if (scene) listen(scene, "coastal:record", syncCoast);
    if (reduced?.addEventListener) listen(reduced, "change", syncCoast);
    const cue = (type, selected = look()) => {
      if (cuesAllowed() && !onRail()) {
        cuedAt = performance.now();
        coastal.motif(recordingFor(selected), type);
      }
    };
    const route = "button[data-world-room], button[data-world-destination], button[data-world-view], button[data-world-visit-start]";
    if (stage)
      listen(
        stage,
        "click",
        (event) => {
          const target = event.target.closest?.(route);
          if (!event.isTrusted || !target || target.matches(":disabled, [hidden], [aria-disabled=true]")) return;
          if (!available() || onRail()) return;
          // Use the guest's choice to prepare the first pick while the coast opens.
          if (target.dataset.worldVisitStart === "film") coastal.prepareFilmOpening();
          else {
            cuedAt = performance.now();
            coastal.motif(look(), "select");
          }
        },
        true
      );
    if (scene) listen(scene, "coastal:threshold", ({ detail }) => cue("threshold", detail?.look));
    // Only a deliberate inspection gets a note. Hover, chart animation and automatic scene changes stay silent.
    let inspectedAt = -Infinity;
    const answer = (name, detail) => {
      if (!cuesAllowed() || onRail()) return;
      cuedAt = performance.now();
      if (cuedAt - inspectedAt < 360) return;
      if (sound.play(name, detail)) inspectedAt = cuedAt;
    };
    if (scene)
      listen(scene, "coastal:thermal", ({ detail }) => {
        // This lazy reading can require a GPU readback. Skip it entirely for silent or throttled gestures.
        if (!available() || look() !== "print" || !cuesAllowed() || onRail() || performance.now() - inspectedAt < 360) return;
        const level = detail?.level;
        if (Number.isFinite(level)) answer("thermal", { level });
      });
    const calendar = root.querySelector('[data-rhythm-inspector="detail"]');
    if (calendar) {
      const inspect = (event) => {
        if (!event.isTrusted || !cuesAllowed() || isSilentControl(calendar)) return;
        if (event.type === "keydown" && (!event.defaultPrevented || event.repeat)) return;
        if (event.type === "pointerdown" && (!event.isPrimary || event.button !== 0)) return;
        const index = Number(calendar.getAttribute("aria-valuenow"));
        const chart = calendar.closest("[data-rhythm-detail-chart]");
        if (!chart || chart.dataset.transitioning === "true") return;
        const slots = chart.querySelectorAll("[data-rhythm-slot]");
        const beats = [0, 1, 2].map((i) => slots[index + i]?.dataset.evidence === "recorded");
        if (beats[0]) answer("rhythm", { beats });
      };
      listen(calendar, "pointerdown", inspect);
      listen(calendar, "keydown", inspect);
    }
    listen(root, "click", (event) => {
      if (!event.isTrusted || event.target.closest?.("[data-home-artifact-stage], [data-theme-control]")) return;
      const paper = event.target.closest?.('[data-constellation-paper][aria-pressed="true"]');
      if (paper && !isSilentControl(paper) && cuesAllowed()) {
        // The desktop and phone views share each paper's key and therefore its note.
        const papers = root.querySelectorAll("[data-constellation-paper]");
        const keys = new Set(Array.from(papers, (item) => item.dataset.publicationKey));
        return answer("paper", { index: [...keys].indexOf(paper.dataset.publicationKey) });
      }
      const control = event.target.closest?.("details > summary, [aria-expanded], [data-shelf-next], [data-shelf-prev]");
      if (control?.closest("main, [role='main']")) cue("select", pageLook());
    });
    const markScroll = (event) => {
      if (event.isTrusted) scrollAt = view.performance.now();
    };
    listen(view, "wheel", markScroll, { passive: true });
    listen(view, "touchmove", markScroll, { passive: true });
    listen(view, "keydown", (event) => {
      if (["ArrowDown", "PageDown", " ", "End"].includes(event.key) && !event.target.closest?.("input, button, select, textarea")) markScroll(event);
    });
    listen(
      view,
      "scroll",
      () => {
        if (!arrival && view.performance.now() - scrollAt < 1100 && cuesAllowed() && !onRail()) {
          arrival = true;
          cue("arrival");
        }
      },
      { passive: true }
    );
    syncCoast();
    if (available() && stage.querySelector('[data-world-visit-start="film"][aria-disabled="true"]')) coastal.prepareFilmOpening();
    if (cuesAllowed()) coastal.prepareMotifs();
  }

  function bind() {
    if (listeners.length) return;
    if (instrumentLab) bindInstrument();
    else {
      gestures ??= createGestureFoley(sound.graph);
      bindCoastal();
    }
    listen(root, "coastal:foley", ({ detail }) => {
      if (detail?.name === "quiet") sound.foley("quiet");
      else if (effectsAudible() && !reduced?.matches) sound.foley(detail?.name, detail?.strength);
    });
    if (reduced?.addEventListener) listen(reduced, "change", (event) => event.matches && sound.foley("quiet"));
    // A hidden tab is silent.
    listen(root, "visibilitychange", async () => {
      if (root.hidden) {
        coastal?.pause({ hard: true });
        gestures?.quiet();
      }
      await sound.hidden(root.hidden);
      if (!root.hidden && sound.on) refresh();
    });
  }

  function refresh({ explicitMusic = false } = {}) {
    if (!effectsEnabled()) {
      gestures?.quiet();
      sound.foley("quiet");
    }
    if (instrumentLab) sound.setBed(musicAudible());
    syncCoast?.(false, explicitMusic);
  }

  return {
    sound,
    press(target) {
      const button = target.closest?.("button, summary, [role='tab']");
      if (!effectsAudible() || !button || button.closest(".duh-companion") || isSilentControl(button) || button.matches(":disabled")) return;
      // Rule 4: the click's other listeners run first. If the score answered it with a motif, the
      // latch stays quiet.
      const asked = performance.now();
      setTimeout(() => {
        if (cuedAt < asked && effectsAudible()) gestures?.play("latch");
      }, 0);
    },
    // Another sound has answered the click in hand (a motif, a control's own cue): no latch for it.
    answered() {
      cuedAt = performance.now();
    },
    gesture(kind, strength, pan, material) {
      if (effectsAudible()) gestures?.play(kind, strength, pan, material);
    },
    refresh,
    // Call from the click or key press that asked for sound.
    async start() {
      const started = await sound.start({ withBed: false });
      if (started) {
        bind();
        refresh();
        lastMode = mode();
      }
      return started;
    },
    async stop() {
      gestures?.quiet();
      coastal?.pause({ hard: true });
      syncCoast = null;
      while (listeners.length) listeners.pop()();
      await sound.stop();
    },
    evidence: () => ({
      ...sound.evidence(),
      bound: listeners.length > 0,
      instrumentLab,
      coastal: coastal?.evidence() ?? null,
      gestures: gestures?.evidence() ?? null,
    }),
  };
}
