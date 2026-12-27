// A click, a drag or Enter takes one puppy from its button to the tilted desk.
// This canvas is temporary. It neither blocks the player nor owns a second
// simulation of the drink.
import { drawPuppy } from "./puppy.mjs";

const mix = (a, b, t) => a + (b - a) * t;
const unit = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => t * t * (3 - 2 * t);
const look = () => window.siteArt?.look || "realistic";

export function attachPuppy(stage, spot, tools, mug, isStill) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "home-desk-puppy";
  const icon = document.createElement("canvas");
  icon.width = icon.height = 96;
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  tools.append(button);
  const layer = document.createElement("canvas");
  layer.className = "home-desk-run";
  layer.setAttribute("aria-hidden", "true");
  let film = null,
    frame = 0,
    start = 0,
    wet = 0,
    peg = null,
    where = null,
    home = null,
    origin = null,
    scale = 1,
    taps = 0,
    sent = 0,
    placed = false,
    grip = null;
  const drops = Array.from({ length: 12 }, (_, i) => {
    const theta = 2.39996 * i;
    return { t: 1.06 + i * 0.043, dx: Math.cos(theta) * (24 + 9 * (i % 4)), dz: Math.sin(theta) * 21, r: 1.65 + 0.45 * (i % 3) };
  });

  function badge() {
    const g = icon.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 96, 96);
    g.translate(50, 75);
    g.scale(1.07, 1.07);
    drawPuppy(g, { look: look(), blink: 0 });
    button.title = peg ? "Call the puppy back" : "Let the puppy explore the desk";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(!!peg));
    button.dataset.visit = peg ? "visiting" : "home";
  }
  function close() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (peg) mug.shake(peg.x, peg.z);
    if (grip && button.hasPointerCapture(grip.id)) button.releasePointerCapture(grip.id);
    grip = null;
    peg = null;
    film = null;
    layer.remove();
    layer.width = layer.height = 1;
    badge();
  }
  function prepare() {
    peg = mug.patch();
    const view = stage.getBoundingClientRect(),
      ring = spot.getBoundingClientRect(),
      at = button.getBoundingClientRect();
    origin = { x: ring.left + ring.width / 2 - view.left, y: ring.top + ring.height / 2 - view.top };
    home = { x: at.left + at.width / 2 - view.left, y: at.top + at.height * 0.78 - view.top };
    scale = Math.min(1.04, peg.radius / 51);
    where = { x: origin.x + peg.x, y: origin.y + peg.z * peg.plane };
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    layer.width = Math.round(view.width * ratio);
    layer.height = Math.round(view.height * ratio);
    stage.append(layer);
    film = layer.getContext("2d");
    film.scale(ratio, ratio);
    wet = taps = sent = 0;
    badge();
  }
  function clear() {
    film.clearRect(0, 0, layer.width, layer.height);
  }
  function pup(x, y, size, options) {
    film.save();
    film.translate(x, y);
    film.scale(size, Math.abs(size));
    drawPuppy(film, { look: look(), wet, tint: peg.tint, ...options });
    film.restore();
  }
  function touch(x, z) {
    wet = unit(wet + mug.paw(x, z) / 43);
  }
  function run(t) {
    if (!peg) return;
    clear();
    const leap = ease(unit(t / 0.56)),
      retreat = ease(unit((t - 2.24) / 0.56));
    const travel = leap - retreat;
    const stride = placed ? 1 : unit((t - 0.56) / 0.44);
    const size = mix(0.48, scale, travel);
    const jump = Math.sin(Math.PI * travel);
    const x = mix(home.x, where.x - 37 * (1 - stride) * scale, travel);
    const y = mix(home.y, where.y, travel);
    const phase = (t - 0.56) * Math.PI * 7;
    while (taps < 4 && t >= 0.56 + taps * 0.14) {
      const dx = placed ? [-10, 10, 5, -5][taps] : [-20, -28, 4, -6][taps];
      touch(peg.x + dx * scale, peg.z + (taps % 2 ? 2 : -3));
      taps++;
    }
    // Anchor the shadow to the desk while the body is airborne.
    film.fillStyle = "rgba(39,28,25," + 0.19 * travel * (1 - jump) + ")";
    film.beginPath();
    film.ellipse(x, y, 29 * size, 6.4 * size, 0, 0, Math.PI * 2);
    film.fill();
    const shakeT = unit((t - 1.03) / 0.78);
    const wave = wet > 0.04 ? Math.sin(shakeT * 11 * Math.PI) * Math.sin(Math.PI * shakeT) : 0;
    // A late visit may pick up mostly clear water from a thawed cube.
    if (wet && !sent) peg.clear = mug.coatWater;
    const tint = look() === "pencil" ? "#686766" : peg.clear > 0.65 ? "#9bbac7aa" : peg.tint;
    let landed = 0;
    for (const drop of drops) {
      const f = (t - drop.t) / 0.36;
      if (f >= 1) {
        landed++;
        continue;
      }
      if (f < 0 || wet < 0.04) continue;
      const xx = where.x + scale * (9 + drop.dx * f),
        yy = where.y + scale * (drop.dz * peg.plane * f - 26 * (1 - f) - 77 * f * (1 - f));
      film.fillStyle = tint;
      film.beginPath();
      film.ellipse(xx, yy, drop.r * scale, drop.r * scale * 1.35, f * Math.PI, 0, Math.PI * 2);
      film.fill();
      film.fillStyle = "#fff9";
      film.beginPath();
      film.arc(xx - 0.5, yy - 0.8, 0.8, 0, Math.PI * 2);
      film.fill();
    }
    while (sent < landed) {
      const d = drops[sent];
      if (wet > 0) mug.shake(peg.x + (9 + d.dx) * scale, peg.z + d.dz * scale, 1 / (drops.length - sent));
      sent++;
    }
    const running = t > 0.52 && t < 1.02;
    const turning = t > 2.22;
    const bounce = running ? Math.abs(Math.sin(phase)) * 2 : 0;
    pup(x, y - jump * 67 - bounce, turning ? -size : size, {
      phase: running ? phase : jump > 0.08 ? t * 14 : -1,
      shake: wave,
      tint,
      wet: wet * (1 - (0.88 * sent) / drops.length),
      blink: Math.abs(wave) * 0.87,
    });
    button.dataset.visit = t < 0.56 ? "jump" : running ? "run" : t < 1.94 && wet > 0.04 ? "shake" : "sniff";
    if (t >= 2.8) close();
  }
  function tick(now) {
    if (!peg) return;
    const t = (now - start) / 1000;
    run(t);
    if (peg) frame = requestAnimationFrame(tick);
  }
  function visit(direct = false) {
    if (!peg) prepare();
    placed = direct;
    if (isStill()) {
      // A single, stationary illustration. The next activation calls it home.
      run(1.01);
      button.dataset.visit = wet ? "wet" : "sniff";
      return;
    }
    start = performance.now() - (direct ? 560 : 0);
    frame = requestAnimationFrame(tick);
  }
  button.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !e.isPrimary || peg || isStill()) return;
    skipClick = false;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false };
    button.setPointerCapture(e.pointerId);
  });
  let skipClick = false;
  button.addEventListener("pointermove", (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    if (!grip.drag) {
      if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 6) return;
      grip.drag = true;
      prepare();
    }
    const view = stage.getBoundingClientRect();
    where = {
      x: Math.max(32, Math.min(view.width - 32, e.clientX - view.left)),
      y: Math.max(48, Math.min(view.height - 4, e.clientY - view.top + 12)),
    };
    clear();
    pup(where.x, where.y, scale, { phase: 1.3 });
  });
  button.addEventListener("pointerup", (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    const drag = grip.drag;
    grip = null;
    if (!drag) return;
    skipClick = true;
    // A drop outside the two slips returns to the button.
    const z = (where.y - origin.y) / peg.plane;
    if (z < -peg.radius * 1.65 || z > peg.radius * 3.5) {
      close();
      return;
    }
    peg.x = where.x - origin.x;
    peg.z = z;
    visit(true);
  });
  button.addEventListener("click", (e) => {
    if (skipClick && e.detail) {
      skipClick = false;
      return;
    }
    skipClick = false;
    if (peg) close();
    else visit();
  });
  button.addEventListener("pointercancel", close);
  button.addEventListener("lostpointercapture", () => {
    if (grip) close();
  });
  button.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && peg) {
      e.stopPropagation();
      close();
    }
  });
  const reset = () => {
    if (peg || grip) close();
  };
  for (const event of ["resize", "siteMotionChange", "pagehide"]) window.addEventListener(event, reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  window.addEventListener("siteArtChange", () => {
    badge();
    if (peg && isStill()) {
      run(1.01);
      button.dataset.visit = wet ? "wet" : "sniff";
    }
  });
  badge();
  return reset;
}
