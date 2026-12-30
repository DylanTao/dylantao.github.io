// A trusted gesture unlocks interaction effects. The music transport starts
// paused in every document, even when a recording played on the previous page.
const params = new URLSearchParams(location.search);
const instrumentLab = params.get("sound-lab") === "1";
const EFFECTS_KEY = "site-effects";
const VOLUME_KEY = "site-sound-volume";
const GESTURES = ["pointerdown", "pointerup", "keydown", "click"];
const SOUND_MODULES = [
  "site.mjs?v=resume-20261230",
  "engine.mjs?v=contact-20261228",
  "gesture-foley.mjs?v=contact-20261228",
  "coastal-music.mjs?v=resume-20261230",
  "score.mjs",
  "foley.mjs?v=contact-20261228",
  "foley-clips.mjs",
];
const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // The preference still applies to this page.
    }
  },
};

const musicControls = [...document.querySelectorAll("[data-sound-toggle]")];
const effectsControls = [...document.querySelectorAll("[data-effects-toggle]")];
const transportControls = "[data-sound-toggle], [data-effects-toggle]";
const root = document.documentElement;

if (params.get("sound") === "0") {
  root.dataset.sound = "off";
  root.dataset.effects = "off";
  root.dataset.music = "off";
  for (const control of [...musicControls, ...effectsControls]) control.hidden = true;
} else {
  let site = null;
  let loading = null;
  let activation = null;
  let audioContext = null;
  let musicOn = false;
  let effectsOn = store.get(EFFECTS_KEY) !== "off";
  let musicIntent = 0;
  let gestureEpoch = 0;
  let record = null;
  const mediaSources = new WeakMap();
  // Rule 5: a homepage record fades in over FADE_IN seconds and out over FADE_OUT (installFades).
  const FADE_IN = 0.35;
  const FADE_OUT = 0.22;
  let fadeEnds = 0,
    suspendTimer;
  const recordShare = () => (record ? (mediaSources.get(record)?.fader.level() ?? 1) : 1);
  const storedVolume = store.get(VOLUME_KEY);
  let volume = storedVolume !== null && Number.isFinite(+storedVolume) ? Math.min(1, Math.max(0, +storedVolume)) : 1;
  const wantsAudio = () => effectsOn || musicOn;
  // An idle callback can run between a page swap and suspension in the
  // back/forward cache. WebKit rejects new fetches from a departing document.
  let departing = false;
  let preparation;
  const leave = () => {
    departing = true;
    preparation?.abort();
  };
  window.addEventListener("pageswap", leave);
  window.addEventListener("pagehide", leave);
  window.addEventListener("pageshow", () => (departing = false));
  const canPrepareEffects = () => !departing && effectsOn && !loading && !document.hidden && !navigator.connection?.saveData;

  function prepareEffects() {
    if (!canPrepareEffects()) return;
    // Warm the HTTP cache without evaluating the module graph. An optional
    // request failure must leave the first real import free to try again.
    const directory = new URL("./sound/", import.meta.url);
    preparation = new AbortController();
    for (const module of SOUND_MODULES)
      void fetch(new URL(module, directory), { priority: "low", signal: preparation.signal })
        .then((response) => response.arrayBuffer())
        .catch(() => {});
  }

  if (canPrepareEffects()) {
    // Keep speculative downloads behind the page itself, including on
    // browsers that can offer an idle slot while assets are in flight.
    const afterLoad = () => {
      if (window.requestIdleCallback) window.requestIdleCallback(prepareEffects);
      else window.setTimeout(prepareEffects, 400);
    };
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
  }

  function announce(volumeOnly = false) {
    window.dispatchEvent(new CustomEvent("siteSoundChange", { detail: { on: musicOn, musicOn, effectsOn, volume, volumeOnly } }));
  }

  function reflect() {
    const label = musicOn ? "Pause music" : "Play music";
    root.dataset.effects = root.dataset.sound = effectsOn ? "on" : "off";
    root.dataset.music = musicOn ? "on" : "off";
    for (const control of musicControls) {
      control.setAttribute("aria-pressed", String(musicOn));
      if (control.getAttribute("role") === "switch" || control.hasAttribute("aria-checked")) {
        control.setAttribute("aria-checked", String(musicOn));
      }
      control.setAttribute("aria-label", label);
      const text = control.querySelector("[data-music-label]");
      if (text) text.textContent = label;
    }
    for (const control of effectsControls) control.setAttribute("aria-checked", String(effectsOn));
    announce();
  }

  function load() {
    return (loading ||= import("./sound/site.mjs?v=resume-20261230")
      .then(({ createSiteSound }) => {
        site = createSiteSound({
          audioContext,
          instrumentLab,
          recordSelected: () => Boolean(record),
          musicEnabled: () => musicOn,
          effectsEnabled: () => effectsOn,
        });
        site.sound.setVolume(volume);
        return site;
      })
      .catch((error) => {
        loading = null;
        throw error;
      }));
  }

  // Resume on the trusted call stack. A late module import checks current
  // transport choices before it may put a sound on the newly unlocked graph.
  function activate() {
    if (!wantsAudio() || document.hidden) return Promise.resolve(false);
    if (site?.sound.on && audioContext?.state === "running") {
      site.refresh();
      return Promise.resolve(true);
    }
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return Promise.resolve(false);
    let unlocked;
    try {
      audioContext ||= new Context({ latencyHint: "interactive" });
      unlocked = Promise.resolve(audioContext.state === "running" ? undefined : audioContext.resume());
    } catch {
      return Promise.resolve(false);
    }
    if (activation) {
      void unlocked.catch(() => {});
      return activation;
    }
    activation = Promise.all([load(), unlocked])
      .then(async ([session]) => {
        if (!wantsAudio() || document.hidden) return false;
        return session.start();
      })
      .catch(() => false)
      .finally(() => {
        activation = null;
        updateSession();
      });
    return activation;
  }

  function updateSession() {
    window.clearTimeout(suspendTimer);
    // Give Pause the same release whether interaction sounds are on or off.
    // A new Play takes back the graph before a pending suspension can run.
    if (!document.hidden && (wantsAudio() || site?.sound.on)) site?.refresh();
    if (!wantsAudio()) {
      const remaining = Math.max(fadeEnds - performance.now(), document.hidden ? 0 : (site?.remainingFadeMs ?? 0));
      if (remaining > 0) suspendTimer = window.setTimeout(updateSession, remaining + 10);
      else if (site?.sound.on) void site.stop().catch(() => {});
      else if (audioContext?.state === "running") void audioContext.suspend().catch(() => {});
    }
    reflect();
  }

  function releaseRecord() {
    const last = record;
    record = null;
    last?.pause();
  }

  async function setMusic(next) {
    const intent = ++musicIntent;
    musicOn = Boolean(next);
    if (!musicOn) {
      releaseRecord();
      updateSession();
      return false;
    }
    if (!audioContext && !(globalThis.AudioContext || globalThis.webkitAudioContext) && record?.canPlayType("audio/mpeg")) {
      record.volume = volume * recordShare();
      updateSession();
      return true;
    }
    // Polling or rendering may publish the visual state synchronously. The
    // score does not start until activate has a running graph.
    reflect();
    const started = await activate();
    if (intent !== musicIntent || !musicOn) return false;
    if (!started) {
      musicOn = false;
      releaseRecord();
      updateSession();
      return false;
    }
    site.refresh({ explicitMusic: true });
    return true;
  }

  function setEffects(next) {
    effectsOn = Boolean(next);
    updateSession();
    if (effectsOn) void activate();
  }

  async function attachMediaElement(element) {
    if (!(element instanceof HTMLMediaElement) || document.hidden) return false;
    if (record !== element) releaseRecord();
    record = element;
    // Reserve the music bus before unlocking, so this choice cannot also
    // start the page score. A new recording may use the same audio element.
    site?.refresh();
    if (!(await setMusic(true)) || record !== element) return false;
    const graph = site?.sound.graph;
    if (!mediaSources.has(element)) {
      const source = graph?.context.createMediaElementSource(element);
      let fader;
      if (source) {
        const gain = graph.context.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(graph.dry);
        fader = graphFader(gain, graph.context);
      } else fader = volumeFader(element);
      mediaSources.set(element, { source: source ?? null, fader });
      installFades(element, fader);
      for (const type of ["play", "pause", "ended", "emptied"]) element.addEventListener(type, reflect);
    }
    return true;
  }

  // Rule 5 (sound/gesture-foley.mjs): nothing starts or stops abruptly. A homepage record comes in
  // over FADE_IN seconds once it is actually playing, and goes out over FADE_OUT before the element
  // pauses. home.js calls play() and pause() on the element; the element's own play and pause are
  // wrapped so the fade happens without home.js knowing. A pause that arrives with a load() (a new
  // record) is cut by the load, as before.

  // Routed through the graph: a gain node between the element and the dry bus.
  function graphFader(gain, context) {
    return {
      route: "graph",
      level: () => gain.gain.value,
      ready: () => context.state === "running",
      to(level, seconds) {
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(level, now + seconds);
      },
    };
  }

  // Not routed (no Web Audio): the element's own volume, stepped each frame toward the target.
  function volumeFader(element) {
    let share = 0,
      timer = 0;
    element.volume = 0;
    return {
      route: "volume",
      level: () => share,
      ready: () => true,
      to(level, seconds) {
        window.clearInterval(timer);
        const from = share,
          start = performance.now();
        const step = () => {
          const u = Math.min(1, (performance.now() - start) / (seconds * 1000));
          share = from + (level - from) * u;
          element.volume = Math.min(1, Math.max(0, share * volume));
          if (u >= 1) window.clearInterval(timer);
        };
        timer = window.setInterval(step, 16);
        step();
      },
    };
  }

  function installFades(element, fader) {
    const nativePlay = element.play,
      nativePause = element.pause,
      nativeLoad = element.load;
    let pending = 0;
    const cancel = () => {
      window.clearTimeout(pending);
      pending = 0;
    };
    // A new record is pause(), a new source, load() and play() in one task (home.js selectRecord).
    // The load's own "emptied" event comes a task later, so the fade-out still looked pending when
    // play() arrived, and play() only raised the level of an element the load had already stopped:
    // the next record never started. The load cuts the fade at once instead.
    element.load = function load() {
      cancel();
      fader.to(0, 0.01);
      return nativeLoad.call(element);
    };
    element.pause = function pause() {
      if (pending) return;
      if (element.paused || !fader.ready() || fader.level() < 0.01) {
        fader.to(0, 0.01);
        return nativePause.call(element);
      }
      fader.to(0, FADE_OUT);
      fadeEnds = performance.now() + FADE_OUT * 1000 + 30;
      pending = window.setTimeout(
        () => {
          pending = 0;
          nativePause.call(element);
        },
        FADE_OUT * 1000 + 20
      );
    };
    element.play = function play() {
      if (pending) {
        // Asked to play again while fading out: come back up instead of pausing.
        cancel();
        fader.to(1, FADE_IN);
        return Promise.resolve();
      }
      return nativePlay.call(element);
    };
    element.addEventListener("playing", () => {
      if (!pending) fader.to(1, FADE_IN);
    });
    // A new source (load(), a removed src) stops the element itself; nothing is left to pause.
    for (const type of ["emptied", "abort", "ended"])
      element.addEventListener(type, () => {
        cancel();
        fader.to(0, 0.01);
      });
    if (!element.paused) fader.to(1, FADE_IN);
  }

  const stopSelectedRecord = () => {
    if (record) void setMusic(false);
  };
  window.addEventListener("pagehide", () => {
    if (musicOn) void setMusic(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopSelectedRecord();
  });
  window.addEventListener("siteArtChange", stopSelectedRecord);
  document.addEventListener(
    "click",
    (event) => {
      // After the click: stopping the record announces the music off, and if the 2D desk still showed
      // then, the home would pause the record it hands to the 3D room, which keeps turning (home.js).
      if (event.target.closest?.('[data-home-desk-mode="3d"]')) window.setTimeout(stopSelectedRecord, 0);
    },
    true
  );

  const unlockEffects = (event) => {
    if (!effectsOn || !event.isTrusted || event.target.closest?.(transportControls)) return;
    if (!site?.sound.on || audioContext?.state !== "running") void activate();
  };
  for (const type of GESTURES) window.addEventListener(type, unlockEffects, { capture: true, passive: true });

  for (const control of musicControls) {
    control.hidden = false;
    control.addEventListener("click", (event) => {
      if (event.isTrusted) void setMusic(!musicOn);
    });
  }
  for (const control of effectsControls) {
    control.hidden = false;
    control.addEventListener("click", (event) => {
      if (!event.isTrusted) return;
      const enabled = !effectsOn;
      store.set(EFFECTS_KEY, enabled ? "on" : "off");
      setEffects(enabled);
    });
  }
  window.addEventListener("storage", (event) => {
    if (event.key !== EFFECTS_KEY) return;
    effectsOn = event.newValue !== "off";
    updateSession();
  });

  // The panel's volume pulse (assets/js/site-media.mjs) follows the music while the panel is open: an
  // analyser on the dry bus, where every recording passes before the volume is applied, made the
  // first time it is asked for. It is read once a frame and costs one short buffer copy.
  let meter = null;
  function musicLevel() {
    const graph = site?.sound.graph;
    if (!graph || !musicOn) return null;
    if (meter?.graph !== graph) {
      const node = graph.context.createAnalyser();
      node.fftSize = 512;
      node.smoothingTimeConstant = 0;
      graph.dry.connect(node);
      meter = { graph, node, samples: new Float32Array(node.fftSize) };
    }
    meter.node.getFloatTimeDomainData(meter.samples);
    let sum = 0;
    for (const sample of meter.samples) sum += sample * sample;
    return Math.sqrt(sum / meter.samples.length);
  }

  globalThis.siteSound = {
    attachMediaElement,
    musicLevel,
    detachMediaElement(element) {
      if (record === element) stopSelectedRecord();
    },
    playMusic: () => setMusic(true),
    pauseMusic: () => setMusic(false),
    preparePour() {
      if (effectsOn && site?.sound.on) site.preparePour?.();
    },
    gesture(kind, strength, pan, material) {
      if (kind === "rest") gestureEpoch++;
      if (!effectsOn) return;
      // Rule 1 (sound/gesture-foley.mjs): only the panel's Art style and Volume sliders rub a rail or
      // click a detent, and while music plays both change it, so they are silent then.
      const slider = kind === "rail" || kind === "detent";
      if (musicOn && slider) return;
      if (site?.sound.on) site.gesture(kind, strength, pan, material);
      else if (activation && kind !== "rest") {
        const epoch = gestureEpoch;
        void activation.then(
          (started) => started && effectsOn && !(musicOn && slider) && epoch === gestureEpoch && site.gesture(kind, strength, pan, material)
        );
      }
    },
    setVolume(value) {
      if (!Number.isFinite(value)) return;
      volume = Math.min(1, Math.max(0, value));
      store.set(VOLUME_KEY, String(volume));
      site?.sound.setVolume(volume);
      if (record && !audioContext) record.volume = volume * recordShare();
      announce(true);
    },
    evidence: () => ({
      offered: true,
      ...(site?.evidence() ?? { context: audioContext?.state ?? null, bound: false, instrumentLab }),
      on: musicOn,
      musicOn,
      effectsOn,
      volume,
      recordTitle: record && !record.paused ? record.dataset.title : null,
      recordLevel: record ? (mediaSources.get(record)?.fader.level() ?? null) : null,
      recordRoute: record ? (mediaSources.get(record)?.fader.route ?? null) : null,
    }),
  };
  reflect();
}
