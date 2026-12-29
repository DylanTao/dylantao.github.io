// A sightline study, drawn here for the article. No runtime capture or VRChat assets.
// Both projections sample the same road in metres. A late turn carries the car
// toward the outer curb, then the driver recovers. Time belongs to the reader.
const road = (s) => 15 * Math.cos((s - 46) / 15);
const markers = [34, 42, 50, 58];
const heading = (s) => Math.atan(-Math.sin((s - 46) / 15));
const car = (s) => road(s) + 2.05 * Math.exp(-(((s - 49) / 6) ** 2));
const turn = (s) => Math.atan((car(s + 0.1) - car(s - 0.1)) / 0.2);
const approach = 24,
  exit = 70;
const station = (t) => approach + (exit - approach) * t;
const ridgeX = (s) => 80 + 8.15 * s;
const ridgeY = (offset) => 240 + 6.2 * offset;

function draw(ctx, role, t) {
  const s = station(t),
    a = turn(s),
    look = document.documentElement.dataset.artStyle;
  const [ink, asphalt, paper, orange, sun, sky, haze, sea, far, near] = {
    pencil: ["#161616", "#555", "#fcfcfc", "#aaa", "#fff", "#c3c3c3", "#fff", "#999", "#aaa", "#777"],
    thermal: ["#140e33", "#38296c", "#ffffd8", "#fa4460", "#ffe082", "#301965", "#ff4e47", "#642883", "#bd2c69", "#33134d"],
    silkscreen: ["#1d344b", "#294b65", "#fff3cd", "#d65032", "#fff3cd", "#76b0c5", "#f6d698", "#428099", "#d79e7b", "#356475"],
    cosmic: ["#1a1533", "#393664", "#fff8dc", "#fd584a", "#ffd36a", "#393569", "#f78976", "#54528e", "#94527c", "#272447"],
    "field-guide": ["#2c3b35", "#627263", "#f7f0d4", "#b95031", "#ffe295", "#9fac9f", "#eee1b4", "#779b8f", "#c5906d", "#4d6855"],
    paint: ["#333351", "#5a5768", "#ffedcb", "#d95e3b", "#ffec91", "#a4a0bd", "#ffc392", "#52879b", "#c47e79", "#655a79"],
  }[look] || ["#1c2b3b", "#415064", "#fff1ce", "#ef6c35", "#fff5bc", "#769bac", "#ffd6a2", "#418292", "#ca8f79", "#49576a"];
  ctx.setTransform(ctx.canvas.width / 900, 0, 0, ctx.canvas.height / 450, 0, 0);
  const path = (d, c, w = 0) => {
    const p = new Path2D(d);
    if (w) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke(p);
    } else {
      ctx.fillStyle = c;
      ctx.fill(p);
    }
  };
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const dot = (x, y, r, c, w = 0) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    if (w) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    } else {
      ctx.fillStyle = c;
      ctx.fill();
    }
  };
  const poly = (points, c) => path("M" + points.join("L") + "Z", c);
  const high = role === "spectator",
    horizon = high ? 129 : 163;
  const east = high ? 700 : 622 - a * 343;
  const gradient = ctx.createLinearGradient(0, 0, 0, horizon + 20);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(1, haze);
  // Lay an opaque ground beneath the fractional horizon on every redraw.
  rect(0, 0, 900, 450, gradient);
  ctx.globalAlpha = 0.18;
  dot(east, horizon - 35, 65, sun);
  ctx.globalAlpha = 1;
  dot(east, horizon - 35, 43, sun);
  rect(0, horizon, 900, 450 - horizon, sea);
  ctx.save();
  ctx.translate(0, horizon);
  ctx.globalAlpha = 0.6;
  for (let i = 1; i < 26; i++) {
    const w = 8 + ((19 * i) % 55);
    rect(east - w / 2 + Math.sin(i * 2) * i * 3, i * 6, w, (i % 3) + 1, sun);
  }
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 78; i++) rect(((i * 191.61 + 1250 - a * 180) % 980) - 74, 6 + ((i * 47) % 298), 12 + (i % 7) * 8, 1.5, paper);
  ctx.globalAlpha = 1;
  // Layers of headlands and one small flight of gulls.
  ctx.translate(high ? 0 : -a * 100, 0);
  path("M-200 12V-70L100 -67 166 -44 211 -50 279 -27 337 -17 438 5 410 12Z", far);
  path("M-200 37V-69L15 -70 92 -48 135 -52 162 -36 236 -21 258 5 324 31 252 37Z", near);
  path("M1100 -75 898 -50 825 -18 782 -14 760 3 735 8 1100 8Z", far);
  path("M284 -81q9 -3 17 6 3 -12 16 -14M324 -60q6 -2 12 5 1 -9 10 -10M372 -77q6 -2 10 4 2 -6 10 -8", ink, 2.8);
  ctx.restore();
  // Project distance along the road and lateral offset into either view.
  const side = role === "driver" ? -0.64 : 0.64;
  const dx = car(s) + side * Math.cos(a),
    dz = s - side * Math.sin(a);
  function at(z, x = 0, h = 0) {
    const b = heading(z),
      u = road(z) + x * Math.cos(b),
      v = z - x * Math.sin(b);
    if (high) return [ridgeX(v), ridgeY(u) - 8 * h];
    const depth = Math.max(0.3, (u - dx) * Math.sin(a) + (v - dz) * Math.cos(a));
    return [450 + (410 * ((u - dx) * Math.cos(a) - (v - dz) * Math.sin(a))) / depth, horizon + (410 * (1.83 - h)) / depth];
  }
  if (high) {
    path("M-5 157 72 143 141 155 154 176 186 189 201 248 242 284 223 454H-5Z", near);
    path("M910 142 798 154 771 176 704 189 684 212 664 281 640 326 637 452H910Z", near);
    for (const z of [26, 36, 46, 56, 66]) {
      const [x, y] = at(z);
      rect(x - 9, y, 18, 216, ink);
      rect(x - 8, y + 24, 5, 212, near);
    }
    const edge = Array.from({ length: 124 }, (_, i) => at(i - 16, 3.6));
    poly([...edge, ...edge.map(([x, y]) => [x, y + 14]).reverse()], ink);
  }
  // Lay the ribbon from its far end forward, including paint on the curbs.
  const start = high ? -16 : Math.floor(s) - 3;
  for (let z = high ? 107 : Math.ceil(s) + 48; z > start; z--) {
    const band = (l, r, c) => poly([at(z, l), at(z, r), at(z - 1.05, r), at(z - 1.05, l)], c);
    band(-3.6, 3.6, asphalt);
    if (Math.abs(z % 4) < 2) band(-0.11, 0.11, paper);
    for (const k of [-1, 1]) {
      band(3.2 * k, 3.6 * k, z % 2 ? orange : paper);
      if (!high && k === 1 && z > s && markers.includes(z)) {
        const [x, y] = at(z, 3.6),
          w = Math.min(9, 34 / (z - s));

        rect(x - w, y - 17 * w, 2 * w, 17 * w, ink);
        rect(x - 6 * w, y - 23 * w, 12 * w, 12 * w, paper);
        path("M" + (x + 2 * w) + " " + (y - 21 * w) + "l" + -4 * w + " " + 4 * w + " " + 4 * w + " " + 4 * w, ink, 2 * w);
      }
    }
  }
  if (high) {
    for (const z of markers) {
      const [x, y] = at(z, 3.6);
      rect(x - 1, y + 2, 2, 16, ink);
      rect(x - 9, y + 13, 18, 18, paper);
      path("M" + (x + 5) + " " + (y + 24) + "l-5 -5 -5 5", ink, 3);
    }
    ctx.save();
    ctx.translate(ridgeX(s), ridgeY(car(s)));
    ctx.rotate(Math.atan2(6.2 * Math.tan(a), 8.15));
    // The two seats share a small open car.
    rect(-25, -10, 51, 26, ink);
    for (const k of [-18, 12]) rect(k, -15, 9, 30, ink);
    rect(-25, -11, 51, 22, orange);
    rect(-24, -10, 48, 2, haze);
    rect(-15, -10, 25, 20, ink);
    rect(7, -9, 5, 18, sky);
    rect(7, -9, 2, 18, paper);
    for (const k of [-5, 5]) dot(-5, k, 4.5, k === 5 ? sun : paper);
    rect(21, -10, 4, 6, sun);
    rect(21, 4, 4, 6, sun);
    ctx.restore();
    // The rail and bluffs frame the view from the lookout.
    path("M0 340L77 351 194 393 270 450H0ZM900 358L828 368 686 450H900Z", ink);
    path("M47 375V309M118 391V321M189 419V344M830 391V330M758 417V356", ink, 11);
    path("M-10 292L108 312 239 356M943 303L823 324 710 369", ink, 14);
    path("M-10 285L108 305 239 349M943 296L823 317 710 362", haze, 4);
    path("M0 211L45 184 89 192 122 211 77 198 52 210ZM787 233L844 201 900 192 900 208 842 215Z", ink);
  } else {
    // The instrument panel slides across the field of view between seats.
    const wheel = role === "driver" ? 390 : 81,
      steer = (turn(s + 3) - turn(s)) * 2;
    path("M-20 461V308Q450 262 920 308V461ZM0 0H70L15 337H0ZM900 0H830L885 337H900Z", ink);
    path("M0 309Q450 265 900 309", orange, 6);
    path("M0 348Q450 315 900 348V450H0Z", near);
    rect(0, 376, 900, 5, paper);
    rect(438, 0, 12, 40, ink);
    rect(365, 27, 160, 44, ink);
    rect(371, 33, 148, 32, sky);
    path("M371 65V59L403 46 430 56 486 49 519 43V65Z", sea);
    // A hanging orange swings outward as the driver turns in.
    ctx.save();
    ctx.translate(485, 70);
    ctx.rotate(Math.max(-0.7, Math.min(0.7, steer * 0.56)));
    rect(-1, 0, 2, 35, ink);
    dot(0, 47, 13, orange);
    dot(-5, 43, 3, paper);
    path("M0 35q4 -13 14 -10 -2 11 -14 10Z", near);
    ctx.restore();
    ctx.save();
    ctx.translate(wheel, 406);
    dot(0, -49, 68, ink);
    dot(0, -49, 45, near);
    dot(0, -49, 4, paper);
    for (let i = -4; i <= 4; i++) dot(36 * Math.sin(i * 0.48), -49 - 36 * Math.cos(i * 0.48), 2, paper);
    path("M0 -49L" + (26 - 10 * Math.abs(steer)) + " " + (-65 - 12 * Math.abs(steer)), orange, 4);
    ctx.rotate(steer);
    dot(0, 0, 112, ink, 19);
    path("M-110 -9L0 15 110 -9M0 15V112", ink, 17);
    dot(0, 0, 35, ink);
    dot(0, 0, 19, orange);
    ctx.restore();
    // Glove box and the passenger's view of the driver's sleeve.
    rect(wheel + 254, 363, 245, 43, ink);
    rect(wheel + 260, 368, 233, 33, near);
    rect(wheel + 350, 374, 48, 4, paper);
    for (const hand of [-1, 1]) {
      const grip = hand * 1.17 + steer;
      ctx.save();
      ctx.translate(wheel + 112 * Math.sin(grip), 406 - 112 * Math.cos(grip));
      ctx.scale(hand, 1);
      path("M-16 8L7 190H80L29 12Z", orange);
      path("M-20 12Q-27 -21 -8 -18L13 -20Q26 -18 25 2L24 14Z", paper);
      path("M-14 26L28 23", ink, 6);
      ctx.restore();
    }
  }
}

const figure = document.querySelector(".driver-ride");
if (figure) {
  const frame = figure.querySelector(".driver-ride-frame");
  const canvas = frame.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const scrub = frame.querySelector("input");
  const views = {
    driver: "The road disappears under the hood. When would you start turning the wheel?",
    passenger: "The passenger sits closer to the outside edge of the bend. Only the driver can steer.",
    spectator: "Drag the car or tap the road. Switch seats to see the same turn.",
    map: "",
  };
  let role, drag;
  function release() {
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    canvas.style.cursor = "";
  }
  function update() {
    const selected = figure.querySelector(":checked").value;
    if (role !== selected) {
      release();
      role = selected;
      figure.dataset.view = role;
      figure.querySelector("figcaption").textContent = views[role];
      frame.hidden = role === "map";
    }
    if (!frame.hidden) {
      const t = scrub.valueAsNumber / 100;
      scrub.style.setProperty("--bend", scrub.value + "%");
      scrub.setAttribute(
        "aria-valuetext",
        scrub.value + "%, " + (t < 0.37 ? "approaching the bend" : t < 0.64 ? "near the outside edge" : "leaving the bend")
      );
      draw(ctx, role, t);
    }
  }
  // The bend never doubles back in the ridge view. Its horizontal coordinate
  // locates the car even when the pointer wanders away from the road.
  function hit(event) {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) * 900) / box.width;
    const y = ((event.clientY - box.top) * 450) / box.height;
    const t = (x - ridgeX(approach)) / (ridgeX(exit) - ridgeX(approach));
    const s = station(scrub.valueAsNumber / 100);
    const radius = event.pointerType === "mouse" ? 0 : (22 * 900) / box.width;
    if (Math.hypot(x - ridgeX(s), y - ridgeY(car(s))) <= Math.max(29, radius)) return { t, onCar: true };
    // At the steeper ends the projected road is wider along the y axis.
    const z = station(t);
    if (Math.abs(y - ridgeY(road(z))) <= Math.max((3.6 * 6.2) / Math.cos(heading(z)), radius)) return { t, onCar: false };
    return null;
  }
  function moveCar(event) {
    const delta = event.clientX - drag.x;
    const fraction = drag.t + delta / drag.travel;
    const next = Math.max(0, Math.min(100, Math.round(fraction * 100)));
    if (next === scrub.valueAsNumber) return;
    scrub.valueAsNumber = next;
    update();
  }
  if (ctx && typeof Path2D === "function") {
    update();
    figure.addEventListener("input", update);
    canvas.addEventListener("pointerdown", (event) => {
      if (role !== "spectator" || !event.isPrimary || event.button !== 0 || drag) return;
      const point = hit(event);
      if (!point) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId,
        x: event.clientX,
        travel: (canvas.getBoundingClientRect().width * (ridgeX(exit) - ridgeX(approach))) / 900,
        t: point.onCar ? scrub.valueAsNumber / 100 : point.t,
      };
      canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("pointermove", (event) => {
      if (role !== "spectator" || !event.isPrimary) return;
      if (drag) {
        // A tap seeks on release. Let a vertical swipe scroll past the figure.
        if (drag.id === event.pointerId && (event.pointerType === "mouse" || Math.abs(event.clientX - drag.x) > 6)) moveCar(event);
      } else if (event.pointerType === "mouse") {
        const point = hit(event);
        canvas.style.cursor = point ? (point.onCar ? "grab" : "pointer") : "";
      }
    });
    canvas.addEventListener("pointerup", (event) => {
      if (drag?.id !== event.pointerId) return;
      moveCar(event);
      release();
    });
    for (const name of ["pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(name, (event) => {
        if (drag?.id === event.pointerId) release();
      });
    }
    new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ["data-art-style"] });
    figure.hidden = false;
  }
}
