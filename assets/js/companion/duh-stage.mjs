// Duh on a stage of his own: one piece from the repertoire drawn large, for judging it (the studio at
// /duh/studio/). The same drawing as on the page (duh-portrait.mjs, the limbs, the props) and the same
// timed poses (duh-acts.mjs), with no page around it: a floor, the climb's rock, a soft shadow.
// Nothing here moves the page's own Duh.
import { createDuhPortrait } from "./duh-portrait.mjs";
import { createDuhRig } from "./duh-limbs.mjs";
import { duhLook } from "./duh-looks.mjs";
import { DUH_ACTS, sampleDuhAct, duhActBounds } from "./duh-acts.mjs";

// The portrait's canvas: 128 px, the body's centre at (64, 63) (duh-portrait.mjs).
const SIZE = 128,
  CX = 64,
  CY = 63;
const GROUND = 30;
// The studio's rock for the climb is the default climb's box: its side W to the right, its top H up.
const ROCK = { H: 120, W: 34, width: 70 };

// What each piece is played with: a loop's instrument, and the beat it is played at.
const HOLD = { "music-in": "guitar", "music-out": "guitar", "music-strum": "guitar", "music-deck": "deck", "music-sway": "sway" };
const BPM = { "music-strum": 104, "music-deck": 100, "music-sway": 83 };

// The space a piece takes, in Duh's own frame, with the rock for the climb and a little air.
export function duhStageBounds(name) {
  const act = DUH_ACTS[name];
  const b = duhActBounds(act);
  const r = { left: b.left - 8, right: b.right + 8, top: b.top - 8, bottom: Math.max(b.bottom, GROUND) + 6 };
  if (name === "climb") {
    r.right = Math.max(r.right, ROCK.W + ROCK.width);
    r.top = Math.min(r.top, GROUND - ROCK.H - 46);
  }
  return r;
}

// A piece's length in seconds at a tempo (a loop: two bars of its beat).
export function duhStageLength(name, tempo = 1) {
  const act = DUH_ACTS[name];
  if (act.beats > 0) return (act.duration / (BPM[name] || 96)) * 60 * 2;
  return act.duration / tempo;
}

// One Duh, one piece. step(dt) advances it and returns a frame: an image of the portrait's canvas and
// where its centre is in Duh's frame. The portrait is drawn `scale` times larger, at full sharpness.
export function createDuhStageActor(name, { scale = 2, look = "realistic", theme = "noon", tempo = 1 } = {}) {
  const act = DUH_ACTS[name];
  const canvas = document.createElement("canvas");
  const portrait = createDuhPortrait(canvas, { scale });
  const rig = createDuhRig();
  const style = duhLook(look, theme);
  let time = 0;
  const loop = act.beats > 0;
  const bpm = BPM[name] || 96;
  function pose() {
    const t = loop ? ((time * bpm) / 60) % act.duration : Math.min(act.duration, time * tempo);
    return sampleDuhAct(act, t, { hold: HOLD[name] || null });
  }
  function step(dt) {
    time += dt;
    const p = pose();
    const lift = [p.body[0], p.body[1]];
    const at = ([x, y, pin]) => ({ x, y, pin: Boolean(pin) });
    const targets = [...p.arms.map(at), ...p.legs.map(at)];
    if (p.knees) {
      targets[2].knee = { x: p.knees[0][0], y: p.knees[0][1] };
      targets[3].knee = { x: p.knees[1][0], y: p.knees[1][1] };
    }
    const limbs = rig.update(dt, { body: { x: lift[0], y: lift[1] }, tilt: p.body[2] + p.body[4], show: p.show, targets });
    let prop = null;
    if (p.prop) {
      const q = p.prop;
      if (q.at === "h0" || q.at === "h1") {
        const end = limbs.limbs[q.at === "h0" ? 0 : 1].end;
        prop = { ...q, x: end[0], y: end[1] };
      } else prop = q.at === "body" ? { ...q, x: lift[0] + q.x, y: lift[1] + q.y } : { ...q };
    }
    portrait.draw({
      dt,
      gaze: p.gaze || [0, 0],
      squash: p.body[3],
      mood: p.mood,
      theme,
      blink: p.blink,
      turn: p.body[4],
      performing: loop || time * tempo < act.duration,
      prop,
      front: p.front,
      tilt: p.body[2],
      look: style,
      limbs,
      at: lift,
      offset: [0, 0],
    });
    return { canvas, at: lift, time, pose: p };
  }
  return {
    step,
    get time() {
      return time;
    },
    length: duhStageLength(name, tempo),
  };
}

// The floor, the rock, the shadow and the portrait, drawn into a 2D context in CSS pixels, with Duh's
// frame placed by `toStage` (scale k, origin ox, oy).
function drawStage(ctx, name, frame, { k, ox, oy, theme, look, alpha = 1, floor = true, body = true }) {
  const style = duhLook(look, theme);
  const ink = theme === "evening" ? [196, 194, 216] : [70, 70, 78];
  if (floor) {
    ctx.save();
    ctx.strokeStyle = style.rgba(ink, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox + k * (frame.bounds.left - 4), oy + k * GROUND + 0.5);
    ctx.lineTo(ox + k * (frame.bounds.right + 4), oy + k * GROUND + 0.5);
    ctx.stroke();
    if (name === "climb") {
      const x = ox + k * ROCK.W,
        y = oy + k * (GROUND - ROCK.H);
      ctx.fillStyle = style.rgba(theme === "evening" ? [58, 56, 72] : [236, 233, 226]);
      ctx.strokeStyle = style.rgba(ink, 0.5);
      ctx.beginPath();
      ctx.roundRect(x, y, k * ROCK.width, k * ROCK.H, [k * 6, k * 8, 2, 2]);
      ctx.fill();
      ctx.stroke();
    }
    // The shadow stays on the floor under the body.
    if (style.shadow !== false) {
      const lift = Math.max(0, -frame.at[1]);
      ctx.fillStyle = style.rgba(theme === "evening" ? [0, 0, 0] : [21, 25, 35], (theme === "evening" ? 0.32 : 0.19) * Math.exp(-lift / 65));
      ctx.beginPath();
      ctx.ellipse(ox + k * frame.at[0], oy + k * (GROUND - 1), k * 24 * (1 + lift / 180), k * 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (!body) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(frame.canvas, ox + k * (frame.at[0] - CX), oy + k * (frame.at[1] - CY), k * SIZE, k * SIZE);
  ctx.restore();
}

// A stage on a canvas: fit the piece to the canvas, play it, replay it, or show it as frames.
export function createDuhStage(canvas, name, { look = "realistic", theme = "noon", tempo = 1, maxScale = 3 } = {}) {
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const bounds = duhStageBounds(name);
  let raf = 0,
    actor = null,
    last = 0,
    fit = null;
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const k = Math.min(maxScale, (w - 24) / (bounds.right - bounds.left), (h - 28) / (bounds.bottom - bounds.top));
    fit = { w, h, k, ox: w / 2 - (k * (bounds.left + bounds.right)) / 2, oy: h - 14 - k * bounds.bottom };
  }
  function paint(frame) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, fit.w, fit.h);
    drawStage(ctx, name, { ...frame, bounds }, { ...fit, theme, look });
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  // A still: the piece run forward to a moment (the rig's springs need the way there).
  function still(at = 0.45) {
    stop();
    size();
    actor = createDuhStageActor(name, { scale: fit.k, look, theme, tempo });
    const end = actor.length * at;
    let frame = actor.step(1 / 60);
    while (actor.time < end) frame = actor.step(1 / 60);
    paint(frame);
  }
  function play(onEnd) {
    stop();
    size();
    actor = createDuhStageActor(name, { scale: fit.k, look, theme, tempo });
    last = 0;
    const tick = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      paint(actor.step(dt));
      if (actor.time < actor.length + 0.3) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        onEnd?.();
      }
    };
    raf = requestAnimationFrame(tick);
  }
  // Six moments laid out in a grid that fits the canvas, each with the moments just before it as
  // fainter ghosts, so a still shows which way the motion goes.
  function frames(count = 6) {
    stop();
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const cols = w >= h * 2.2 ? count : 3,
      rows = Math.ceil(count / cols);
    const cw = w / cols,
      ch = h / rows;
    const k = Math.min(maxScale, (cw - 8) / (bounds.right - bounds.left), (ch - 16) / (bounds.bottom - bounds.top));
    const shots = duhStageShots(name, { count, scale: k, look, theme, tempo });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    shots.forEach((shot, i) => {
      const cx = (i % cols) * cw,
        cy = Math.floor(i / cols) * ch;
      const ox = cx + cw / 2 - (k * (bounds.left + bounds.right)) / 2,
        oy = cy + ch - 8 - k * bounds.bottom;
      drawShot(ctx, name, shot, bounds, { k, ox, oy, theme, look });
    });
  }
  return {
    still,
    play,
    frames,
    stop,
    get playing() {
      return Boolean(raf);
    },
  };
}

// The moments of a piece for a strip: `count` evenly through it, each with two ghosts 0.12 s and
// 0.24 s before it. Run once from the start, so every frame is what the page would draw then.
export function duhStageShots(name, { count = 6, scale = 2, look = "realistic", theme = "noon", tempo = 1 } = {}) {
  const actor = createDuhStageActor(name, { scale, look, theme, tempo });
  const length = actor.length;
  const times = Array.from({ length: count }, (_, i) => (length * (i + 0.5)) / count);
  const wanted = times.flatMap((t) => [t - 0.24, t - 0.12, t]).map((t) => Math.max(1 / 60, t));
  const grabbed = new Map();
  let next = 0;
  while (next < wanted.length) {
    const frame = actor.step(1 / 60);
    while (next < wanted.length && frame.time >= wanted[next] - 1e-6) {
      const copy = document.createElement("canvas");
      copy.width = frame.canvas.width;
      copy.height = frame.canvas.height;
      copy.getContext("2d").drawImage(frame.canvas, 0, 0);
      grabbed.set(next, { canvas: copy, at: [...frame.at], time: frame.time, mood: frame.pose.mood });
      next++;
    }
  }
  return times.map((t, i) => ({ t, ghosts: [grabbed.get(i * 3), grabbed.get(i * 3 + 1)], frame: grabbed.get(i * 3 + 2) }));
}

function drawShot(ctx, name, shot, bounds, fit) {
  drawStage(ctx, name, { ...shot.frame, bounds }, { ...fit, body: false });
  shot.ghosts.forEach((g, j) => drawStage(ctx, name, { ...g, bounds }, { ...fit, alpha: j ? 0.3 : 0.14, floor: false }));
  drawStage(ctx, name, { ...shot.frame, bounds }, { ...fit, floor: false });
}

// A strip of frames for review outside the page (the director's contact sheet): one row, each frame
// drawn at `scale`, with the time under it. Returns a canvas.
export function renderDuhStrip(name, { count = 6, scale = 2, look = "realistic", theme = "noon", tempo = 1, label = true } = {}) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const bounds = duhStageBounds(name);
  const fw = Math.ceil(scale * (bounds.right - bounds.left)) + 12,
    fh = Math.ceil(scale * (bounds.bottom - bounds.top)) + (label ? 22 : 8);
  const canvas = document.createElement("canvas");
  canvas.width = fw * count * dpr;
  canvas.height = fh * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme === "evening" ? "#1c1b26" : "#fbfaf7";
  ctx.fillRect(0, 0, fw * count, fh);
  const shots = duhStageShots(name, { count, scale, look, theme, tempo });
  shots.forEach((shot, i) => {
    const ox = i * fw + 6 - scale * bounds.left,
      oy = 4 - scale * bounds.top;
    drawShot(ctx, name, shot, bounds, { k: scale, ox, oy, theme, look });
    if (i) {
      ctx.fillStyle = theme === "evening" ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)";
      ctx.fillRect(i * fw, 0, 1, fh);
    }
    if (label) {
      ctx.fillStyle = theme === "evening" ? "#c9c6dc" : "#5b5a66";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText(`${shot.t.toFixed(2)} s`, i * fw + 8, fh - 7);
    }
  });
  return canvas;
}
