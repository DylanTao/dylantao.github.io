// Orbit and standing views share WALK's eye and lens. Keep only the entrance controls
// and the controller's Y edge here. The capsule, sticks and path planning arrive together
// on first full screen, while the visitor is looking around.
import { DIVE } from "./pacific-diving.mjs";
import { createGamepads } from "./gamepad.mjs?v=lawn-20261228";
import { createBusyPill, setBusy } from "./scene-busy.mjs";

export const WALK = Object.freeze({
  eyeHeight: DIVE.eyeHeight,
  walkSpeed: 2,
  runSpeed: 4.2,
  // Velocity ease (seconds); none under reduced motion.
  accelTau: 0.11,
  mouseSensitivity: 0.0024,
  turnRate: 1.9,
  pitchRate: 1.3,
  pitchLimit: 1.4,
  fov: 62,
  minFov: 24,
  maxFov: 75,
  transition: 0.65,
  // The eyes rise over a step (critically damped, per second).
  eyeFrequency: 16,
});

// Some on-screen keyboards report no physical code; their characters stand in.
const KEY_CODES = { w: "KeyW", a: "KeyA", s: "KeyS", d: "KeyD", c: "KeyC", e: "KeyE", v: "KeyV", shift: "ShiftLeft", " ": "Space" };
export const keyCode = (event) => event.code || KEY_CODES[String(event.key || "").toLowerCase()] || event.key || "";

// Both lenses measure the same two fingers. Use the same minimum on contact and on movement.
export function readPinch(touches) {
  if (touches.size !== 2) return null;
  const [a, b] = touches.values();
  return { distance: Math.max(15, Math.hypot(a[0] - b[0], a[1] - b[1])), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}

export const PREPARING = "Preparing to walk…";
export const CANCEL_WALK = "Press Walk to cancel";

function loadWalk(attempt) {
  // A browser may retain a failed module fetch. Give explicit retries a fresh URL.
  return attempt ? import(`./walk-controls.mjs?v=arrival-20261228&retry=${attempt}`) : import("./walk-controls.mjs?v=arrival-20261228");
}

export function createWalkMode(options, load = loadWalk) {
  const { canvas, stage, container, isFullscreen, isReady, getConfig, viewReady, hint, announce, requestFrame } = options;
  const win = canvas.ownerDocument.defaultView || globalThis;
  const button = stage.querySelector("[data-world-walk]");
  const loading = createBusyPill(stage.querySelector("[data-world-status]")?.parentElement || container);
  const gamepads = createGamepads();
  const listeners = [];
  let mode = null,
    fetching = false,
    attempts = 0,
    disposed = false;
  let pending = false,
    opening = null,
    destination = null,
    suspended = false,
    eager = false;
  let orbitHints = 0,
    gamepadPoller = 0;

  function on(target, type, fn, capture = false) {
    target.addEventListener(type, fn, capture);
    listeners.push(() => target.removeEventListener(type, fn, capture));
  }
  function cancel() {
    if (!pending) return;
    pending = false;
    setBusy(button, false);
    loading.finish({ complete: false });
    announce(null);
  }
  function prewarm({ now = false } = {}) {
    if (disposed || !isFullscreen() || !isReady() || !getConfig()) return;
    if (mode) return mode.prewarm({ now });
    eager ||= now;
    if (fetching) return;
    fetching = true;
    load(attempts).then(
      ({ createWalkControls }) => {
        fetching = false;
        if (disposed || !isFullscreen()) return;
        mode = createWalkControls({ ...options, gamepads, loading });
        if (destination) mode.chooseDestination(destination);
        if (suspended) mode.suspendInput(true);
        // A second press, a modal, a room change or leaving full screen can cancel
        // the request before the module arrives. Never replay a stale click.
        if (pending && !opening) {
          cancel();
          mode.enter();
        } else mode.prewarm({ now: eager });
      },
      () => {
        fetching = false;
        attempts++;
        if (disposed || !pending) return;
        cancel();
        hint("Walk controls could not load. Try Walk again.", 5000);
      }
    );
  }
  function toggle() {
    if (disposed || suspended || !isFullscreen()) return;
    if (pending) return cancel();
    if (!opening && !viewReady()) return;
    if (mode && !opening) return mode.toggle();
    if (!isReady() || !getConfig()) return;
    pending = true;
    setBusy(button, true);
    loading.start(CANCEL_WALK);
    announce(PREPARING);
    prewarm({ now: true });
  }
  if (button) {
    on(button, "pointerenter", () => prewarm({ now: true }));
    on(button, "focus", () => prewarm({ now: true }));
    on(button, "click", () => {
      toggle();
      canvas.focus({ preventScroll: true });
    });
  }
  on(
    canvas,
    "keydown",
    (event) => {
      if (suspended || !isFullscreen() || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const code = keyCode(event);
      if (code === "KeyV") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) toggle();
      } else if ((pending || mode?.preparing) && /^Key[WASD]$/.test(code)) {
        // Movement can arrive before the floor. Keep it out of orbit's
        // shortcuts (D drops a record) and never replay it after landing.
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (!mode?.active && /^Key[WAS]$/.test(code) && orbitHints < 2) {
        orbitHints++;
        hint("Press V to walk", 2200);
      }
    },
    true
  );

  // A shared edge detector keeps a held Y from toggling twice across module delivery.
  function pollToggle() {
    if (!isFullscreen() || mode?.active || suspended) return;
    const read = gamepads.poll();
    if (read.toggled) toggle();
    else if (read.active) requestFrame();
  }
  on(win, "gamepadconnected", () => {
    if (mode?.active && !suspended) requestFrame();
    if (!gamepadPoller) gamepadPoller = win.setInterval(pollToggle, 150);
    if (isFullscreen()) hint(mode?.active ? "Left stick to walk · right stick to look · Y to orbit" : "Controller ready · Y to walk", 2600);
  });
  on(win, "gamepaddisconnected", () => {
    if (gamepads.count()) return;
    win.clearInterval(gamepadPoller);
    gamepadPoller = 0;
  });

  return {
    prewarm,
    // An explicit room can accept one press while its meshes arrive. The
    // current camera, previous spawn and a late module cannot consume it.
    beginOpening(id) {
      cancel();
      mode?.cancelEntry();
      opening = mode?.active ? null : id;
      return Boolean(opening);
    },
    finishOpening() {
      const requested = pending && opening;
      opening = null;
      if (requested) cancel();
      return requested;
    },
    startHere(id) {
      if (id === destination && !mode?.active && viewReady()) toggle();
    },
    chooseDestination(id) {
      if (mode?.active) return false;
      const config = getConfig();
      if (id && !config.walk?.places?.[id] && !["entrance", "outside", ...config.rooms.map((r) => r.id)].includes(id)) return false;
      cancel();
      destination = id;
      mode?.chooseDestination(id);
      if (button) {
        button.querySelector("span").textContent = id && id !== "entrance" ? "Walk here" : "Walk";
        button.title = id && id !== "entrance" ? "Walk from this view (V)" : "Walk from the entrance (V)";
      }
      return true;
    },
    suspendInput(value) {
      suspended = Boolean(value);
      if (suspended) cancel();
      mode?.suspendInput(suspended);
    },
    exit(options) {
      cancel();
      eager = false;
      return mode?.exit(options);
    },
    get active() {
      return mode?.active ?? false;
    },
    get busy() {
      return mode?.busy ?? false;
    },
    pose: () => mode?.pose(),
    liftControl: () => mode?.liftControl(),
    useCliffLift: () => mode?.useCliffLift(),
    labPlace: (pose) => mode?.labPlace(pose) ?? false,
    frame: (delta) => mode?.frame(delta),
    evidence() {
      const state = mode?.evidence() ?? {
        active: false,
        ready: false,
        placed: false,
        destination,
        inputSuspended: suspended,
        pendingEntry: false,
        field: null,
      };
      return pending ? { ...state, pendingEntry: true } : state;
    },
    dispose() {
      disposed = true;
      cancel();
      listeners.splice(0).forEach((off) => off());
      win.clearInterval(gamepadPoller);
      mode?.dispose();
      loading.dispose();
    },
  };
}
