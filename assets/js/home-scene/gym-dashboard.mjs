import { LIFT_LABELS } from "./training.mjs";

// Sirui, December 6, 2026: "the gym screen interface should be simplied since the data update is
// not so frequent as i have to give you screenshot and screen look a bit off in differnt render
// style." The numbers change only when he sends a screenshot of his lifting app, every few weeks.
// So both faces show what stays true between updates: the program, the four training maxes, how
// far each has come, and the date they were logged. Nothing here poses as today's session.

const LIFTS = ["squat", "deadlift", "bench", "ohp"];
// The wall reads from across the room, so its four columns take the short gym names.
const SHORT = { squat: "Squat", deadlift: "Deadlift", bench: "Bench", ohp: "Press" };
const dateLabel = (key, options = { month: "short", day: "numeric", year: "numeric" }) =>
  key ? new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" }) : "";
const escape = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Display conversion only. The authored pound loads, plate selection and performance are untouched.
export function trainingWeight(pounds, unit = "lb") {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: unit === "kg" ? 1 : 0 }).format(unit === "kg" ? pounds * 0.45359237 : pounds);
}

// The recorded state only. The house's evening performance never changes it.
export function trainingDashboardModel(training) {
  const unit = training.unit === "kg" ? "kg" : "lb";
  return {
    program: training.program,
    unit,
    asOf: training.asOf,
    recordedDate: dateLabel(training.asOf),
    maxes: LIFTS.map((key) => {
      const value = training.trainingMax[key],
        points = training.progress?.[key] || [],
        first = points[0];
      return {
        key,
        label: LIFT_LABELS[key],
        short: SHORT[key],
        value,
        points,
        since: first?.[0] || "",
        gain: first ? value - first[1] : 0,
      };
    }),
  };
}

// The wall screen's words, in reading order. The panel shows the same, plus each lift's history.
export function trainingScreenLines(model) {
  return {
    caption: `Training maxes, ${model.unit}`,
    labels: model.maxes.map((l) => l.short),
    values: model.maxes.map((l) => trainingWeight(l.value, model.unit)),
    program: model.program,
    asOf: `Last logged ${model.recordedDate}`,
  };
}

function sparkline(lift, unit) {
  const points = lift.points;
  if (points.length < 2) return "";
  const values = points.map((p) => p[1]),
    low = Math.min(...values),
    high = Math.max(...values),
    t0 = Date.parse(points[0][0]),
    t1 = Date.parse(points.at(-1)[0]);
  const x = (d) => (((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * 116 + 2).toFixed(1),
    y = (v) => (30 - ((v - low) / Math.max(1, high - low)) * 26).toFixed(1);
  const label = `${lift.label} training max, ${trainingWeight(points[0][1], unit)} ${unit} on ${dateLabel(points[0][0])} to ${trainingWeight(points.at(-1)[1], unit)} ${unit} on ${dateLabel(points.at(-1)[0])}`;
  return `<svg viewBox="0 0 120 32" preserveAspectRatio="none" role="img" aria-label="${escape(label)}"><polyline points="${points.map(([d, v]) => `${x(d)},${y(v)}`).join(" ")}"/></svg>`;
}

function panelMarkup(model) {
  const lines = trainingScreenLines(model);
  return `<p class="home-training-caption">${escape(lines.caption)}</p><ul class="home-training-maxes">${model.maxes
    .map(
      (l, i) =>
        `<li><span>${escape(l.label)}</span><strong>${escape(lines.values[i])}</strong>${l.since ? `<small>${l.gain > 0 ? "+" : ""}${escape(trainingWeight(l.gain, model.unit))} since ${escape(dateLabel(l.since, { month: "short" }))}</small>` : ""}${sparkline(l, model.unit)}</li>`
    )
    .join("")}</ul><p class="home-training-note">A training max is the weight the program works its percentages from. ${escape(lines.asOf)}.</p>`;
}

// One stable dialog. The record is static between manifest updates, so it is written once.
export function createGymDashboard({ stage, controls, canvas, training, onOpenChange = () => {} }) {
  const doc = stage.ownerDocument,
    listeners = [],
    model = trainingDashboardModel(training);
  let returnFocus = null,
    modalActive = false,
    disposed = false;
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "home-training-open";
  button.dataset.worldTraining = "";
  button.hidden = true;
  button.textContent = "Training";
  button.setAttribute("aria-label", "Open training record");
  button.title = "Open training record (T)";
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-keyshortcuts", "T");
  controls.querySelector(".home-world-quiet-actions").prepend(button);
  const dialog = doc.createElement("dialog");
  dialog.className = "home-training-dialog";
  dialog.dataset.trainingDialog = "";
  dialog.setAttribute("aria-labelledby", "home-training-title");
  dialog.innerHTML = `<header class="home-training-header"><div><h2 id="home-training-title">Training</h2><p class="home-training-program">${escape(model.program)}</p></div><button type="button" data-training-close aria-label="Close training record">×</button></header><div class="home-training-panel">${panelMarkup(model)}</div>`;
  stage.append(dialog);
  const on = (target, type, fn, options) => {
    target.addEventListener(type, fn, options);
    listeners.push(() => target.removeEventListener(type, fn, options));
  };
  function finishClose() {
    // Native close notifications can wait behind rendering. Release input in
    // the closing action, and let a later notification finish at most once.
    if (dialog.open || !modalActive) return;
    modalActive = false;
    onOpenChange(false);
    const origin = returnFocus;
    returnFocus = null;
    if (!disposed) (origin?.isConnected && !origin.hidden ? origin : canvas)?.focus({ preventScroll: true });
  }
  function close() {
    if (dialog.open) dialog.close();
    finishClose();
  }
  function open(origin = button) {
    if (disposed || dialog.open) return;
    finishClose();
    returnFocus = origin;
    // Keep the modal outside the hero grid and the popover fallback: WebKit can
    // report correct bounds while painting a nested top-layer dialog elsewhere.
    // Actual native fullscreen requires the dialog inside its fullscreen stage.
    const nativeFullscreen = doc.fullscreenElement ?? doc.webkitFullscreenElement;
    const parent = nativeFullscreen?.contains(stage) ? stage : doc.body;
    if (dialog.parentElement !== parent) parent.append(dialog);
    modalActive = true;
    onOpenChange(true);
    try {
      dialog.showModal();
    } catch {
      modalActive = false;
      returnFocus = null;
      onOpenChange(false);
      return;
    }
    dialog.querySelector("[data-training-close]").focus({ preventScroll: true });
  }
  on(button, "click", () => open(button));
  on(dialog, "close", finishClose);
  on(dialog, "cancel", (event) => {
    event.preventDefault();
    close();
  });
  // Fullscreen owns Escape at the stage capture phase. A dashboard Escape consumes it earlier.
  on(
    doc,
    "keydown",
    (event) => {
      if (dialog.open && event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    },
    true
  );
  on(dialog, "click", (event) => {
    if (event.target.closest("[data-training-close]")) close();
  });
  return {
    open,
    close,
    // Kept for the controller's refresh path: the record has nothing per-session to redraw.
    update() {},
    setAvailable(available) {
      button.hidden = !available;
    },
    get isOpen() {
      return dialog.open;
    },
    evidence: () => ({ open: dialog.open, asOf: model.asOf }),
    dispose() {
      disposed = true;
      close();
      listeners.forEach((off) => off());
      dialog.remove();
      button.remove();
    },
  };
}

// The wall screen as each drawn look would letter it. The look's pass redraws the whole frame
// (edges, hatching, strokes), which turns fine text to noise, so every look gets the same five
// large elements in colours that survive its own pass. Thermal reads heat, not colour: the
// screen is a warm panel there (thermal-world.mjs), so it keeps the realistic lettering.
export const SCREEN_LOOKS = {
  // A calm display: dark slate glass, pale ink, one orange mark.
  realistic: { paper: "#17272d", ink: "#eef2ee", muted: "#a3b6ba", accent: "#f07a38", weight: 600 },
  // Graphite on paper, heavy enough to come through the hatching.
  pencil: { paper: "#f6f3ec", ink: "#141416", muted: "#2a2a2e", accent: "#141416", weight: 700 },
  // Paper and ink with one olive wash behind the numbers.
  "field-guide": { paper: "#eee8d4", ink: "#283020", muted: "#4b5336", accent: "#b0582c", wash: "#cfd5a8", weight: 700 },
  // Brushwork keeps only flat blocks and large type: sheet above, a burnt-sienna band below.
  paint: { paper: "#ecceb0", ink: "#140804", muted: "#1e0e06", accent: "#d0612a", band: "#4a2414", bandInk: "#f8e2cc", weight: 700 },
  // Deep blue with pale gold. The cel look reads a bright face as a lamp's pool and washes it
  // white, so here the face glows at a quarter of its strength and reads as a lit surface.
  cosmic: { paper: "#070b20", ink: "#e8c060", muted: "#d0a850", accent: "#e8c060", weight: 700, glow: 0.25 },
};
export const screenLook = (look) => (Object.hasOwn(SCREEN_LOOKS, look) ? look : "realistic");

// Logical 1024 × 696 at 2× canvas resolution, on the delivered board's face and UVs.
export function drawTrainingScreen(g, model, look = "realistic") {
  const W = 1024,
    H = 696,
    M = 84,
    p = SCREEN_LOOKS[screenLook(look)],
    lines = trainingScreenLines(model);
  g.save();
  g.scale(g.canvas.width / W, g.canvas.height / H);
  g.fillStyle = p.paper;
  g.fillRect(0, 0, W, H);
  if (p.wash) {
    g.fillStyle = p.wash;
    g.fillRect(0, 162, W, 222);
  }
  if (p.band) {
    g.fillStyle = p.band;
    g.fillRect(0, 420, W, H - 420);
  }
  const text = (s, x, y, size, color, weight = p.weight) => {
    g.fillStyle = color;
    g.font = `${weight} ${size}px Inter, sans-serif`;
    g.fillText(String(s), x, y);
  };
  // The one accent: a short rule over the caption.
  g.fillStyle = p.accent;
  g.fillRect(M, 62, 72, 10);
  text(lines.caption, M, 126, 32, p.muted);
  const column = (W - 2 * M) / 4;
  lines.labels.forEach((label, i) => {
    text(label, M + i * column, 222, 40, p.muted);
    text(lines.values[i], M + i * column, 338, 100, p.ink);
  });
  text(lines.program, M, 500, 40, p.bandInk || p.ink);
  text(lines.asOf, M, 566, 32, p.bandInk || p.muted, p.weight - 100);
  g.restore();
}
