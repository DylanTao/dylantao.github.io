// Local coordinates are desk pixels. The origin is on the ground between the
// paws. All marks travel with the part they belong to, even when the pup shakes.
const biscuit = ["#4b281f", "#e99a4e", "#ffc875", "#bc5f2a", "#863c25", "#fff0ce", "#1c1821", "#148481", "#f65b61"];
const coats = {
  realistic: biscuit,
  cosmic: ["#221638", "#ffad28", "#ffe37a", "#ed5740", "#9d2653", "#fff6d5", "#1b1434", "#00cee0", "#f1266d"],
  "field-guide": ["#533766", "#de9369", "#f6c683", "#b55c53", "#804465", "#ffe7ce", "#34244c", "#418d81", "#d95474"],
  pencil: ["#262626", "#acacac", "#d1d1d1", "#666", "#484848", "#f4f4f4", "#151515", "#505050", "#aaa"],
  paint: ["#533044", "#de8045", "#ffce79", "#aa4542", "#663149", "#ffedbf", "#2f2034", "#167f85", "#ec5049"],
  thermal: ["#342457", "#ef6835", "#ffbf48", "#c72865", "#79236d", "#ffe992", "#241846", "#993893", "#fff5b2"],
  silkscreen: ["#1d2b36", "#c4663f", "#e6cc98", "#5e7b4e", "#1d2b36", "#f3eee3", "#1d2b36", "#5e7b4e", "#c4663f"],
};

const TAU = Math.PI * 2;
// Only constant outlines enter this cache. No per-frame point is stored.
const shapes = new Map();
function shape(d) {
  if (!shapes.has(d)) shapes.set(d, new Path2D(d));
  return shapes.get(d);
}

export function drawPuppy(ctx, { phase = -1, shake = 0, wet = 0, tint = "#6f321d", look = "realistic", blink = 0 } = {}) {
  const [ink, fur, light, shade, ear, cream, eye, scarf, tongue] = coats[look] || biscuit;
  const print = look === "silkscreen";
  const edge = print ? 0 : look === "cosmic" ? 1.6 : 1;
  const drink = look === "pencil" || print ? ink : look === "thermal" ? ear : tint;
  const run = phase !== -1;
  const bounce = run ? Math.sin(2 * phase - 0.7) : 0;
  const bob = run ? 1.7 * bounce : 0;
  const swing = run ? Math.sin(phase) : 0;
  const twist = shake * 2.4;
  const path = (d, fill, width = 0, line = ink) => {
    const p = shape(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    if (width) {
      ctx.strokeStyle = line;
      ctx.lineWidth = width;
      ctx.stroke(p);
    }
  };
  const oval = (x, y, rx, ry, color, angle = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    ctx.fill();
  };
  // The cheek, ear and flank catch light high on the left. The six drawn
  // treatments keep their own marks and solid colour separations.
  const coat = (x, y, length, top, base, lower) => {
    if (look !== "realistic") return base;
    const g = ctx.createLinearGradient(x, y, x + length * 0.23, y + length);
    g.addColorStop(0, top);
    g.addColorStop(0.47, base);
    g.addColorStop(1, lower);
    return g;
  };
  const damp = (d) => {
    if (!wet) return;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * wet * (print ? 1 : 0.95);
    path(d, drink);
    ctx.globalAlpha = a;
  };
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";

  // The foot travels backwards at constant speed through contact. It folds
  // up under the belly on the return. Far paws pass a little later and higher.
  function leg(front, far) {
    const t = (((phase / TAU + (front ? 0 : 0.5) - (far ? 0.14 : 0)) % 1) + 1) % 1;
    const u = Math.max(0, (t - 0.35) / 0.65);
    const travel = run ? (t < 0.35 ? 1 - (2 * t) / 0.35 : -Math.cos(Math.PI * u)) : 0;
    const lift = run ? 7 * Math.sin(Math.PI * u) ** 2 : 0;
    const rootX = (front ? 8 : -15) + (far ? 4 : 0) + (front ? twist : -twist);
    const rootY = -17 + bob;
    const x = (front ? 8 : -15) + (far ? 5 : -1) + 9 * travel;
    const y = -2.8 - (far ? 2 : 0) - lift;
    const knee = (front ? -1 : 1) * (2.2 + lift * 0.52);
    const elbowX = (rootX + x) / 2 + knee * 2,
      elbowY = (rootY + y) / 2;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.quadraticCurveTo(elbowX, elbowY, x, y - 1.8);
    ctx.lineWidth = 6 + 2 * edge;
    ctx.strokeStyle = ink;
    if (edge) ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = far ? ear : front ? light : fur;
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    if (wet) {
      ctx.save();
      ctx.globalAlpha *= wet * (print ? 1 : 0.84);
      // Reuse the last quarter of the bent leg, split from the paw up.
      const u = 0.25,
        v = 1 - u;
      ctx.lineWidth = 5.85;
      ctx.strokeStyle = drink;
      ctx.beginPath();
      ctx.moveTo(0, -1.8);
      ctx.quadraticCurveTo(
        u * (elbowX - x),
        u * (elbowY - y) - v * 1.8,
        2 * u * v * (elbowX - x) + u * u * (rootX - x),
        -v * v * 1.8 + 2 * u * v * (elbowY - y) + u * u * (rootY - y)
      );
      ctx.stroke();
      ctx.restore();
    }
    ctx.rotate((front ? -1 : 1) * lift * 0.045);
    path("M-3.35 -1.3 Q-3 -4 1 -2.55 C5.5 -2.5 6.4 2.35 3 2.35 L-1.5 2.35 Q-4 2 -3.35 -1.3Z", far ? shade : cream, edge * 0.85);
    damp("M-3.1 -1 Q-2 -4 0 -2.4 Q5 -2 4.6 1 Q4 2.3 3 2 L-1 2 Q-3.6 2 -3.1 -1Z");
    if (!far) {
      path("M2.7 2 L2.5 .75", null, 0.7, ink);
      if (wet && !print) oval(1, -1.4, 0.85, 0.34, cream);
    }
    ctx.restore();
  }
  leg(false, true);
  leg(true, true);

  ctx.save();
  ctx.translate(-20 - twist, -20 + bob);
  ctx.rotate(-0.13 * swing + 0.55 * shake);
  path("M2 -1 C-9 0 -10 -11 -17 -13 C-20 -13 -20 -9 -18 -5 Q-12 7 2 5Z", fur, edge);
  path("M-17.5 -12.4 Q-14 -12 -12 -8 L-14 -8 L-12 -5.5 Q-16 -6 -17.5 -5.4 Q-20 -13 -17.5 -12.4", cream);
  damp("M-18 -10 Q-14 -8 -14 -6 L-12 -7 Q-10 -1 -5 -2 L0 4 Q-11 6 -18 -6Z");
  ctx.restore();

  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(-0.05 * swing + 0.055 * shake);
  path(
    "M-24 -16 C-25 -24 -18 -28 -10 -27 Q2 -26 10 -29 Q18 -23 14 -14 Q9 -6 -3 -10 L-12 -10 C-18 -7 -23 -9 -24 -16Z",
    coat(-12, -28, 20, light, fur, shade),
    edge
  );
  path("M-21 -22 C-16 -29 -5 -24 4 -26 Q-1 -22 -9 -23 Q-15 -24 -21 -22", light);
  path("M-12 -13 Q0 -10 4 -19 L8 -25 L15 -21 Q16 -11 7 -10 Q2 -9 -2 -11 L-7 -11Z", cream);
  damp(
    "M-23 -18 Q-19 -16 -17 -19 Q-16 -15 -13 -17 Q-8 -14 -5 -17 C-3 -13 2 -19 5 -17 Q6 -20 9 -16 L14 -19 Q15 -10 6 -10 Q3 -9 -3 -10 L-12 -10 C-18 -7 -23 -9 -23 -18Z"
  );
  if (wet && !print) {
    ctx.save();
    ctx.globalAlpha *= wet;
    path("M-9 -15 Q-7 -14 -6 -15 M-1 -15 L.5 -15.7", null, 0.8, cream);
    oval(-8, -18, 0.75, 0.95, drink);
    oval(-4, -20, 0.58, 0.6, drink);
    ctx.restore();
  }
  if (look === "cosmic") {
    for (let n = 0; n < 8; n++) oval(-20 + n * 2.7, -19 + (n % 2) * 1.7, 0.6, 0.6, ear);
  } else if (look === "pencil" || look === "field-guide") {
    path("M-21 -19 l3 -4 M-19 -18 l4 -5 M-16 -18 l3 -4 M-13 -19 l2 -3", null, 0.52, shade);
  } else if (look === "paint") {
    path("M-20 -20 L-14 -23 M-13 -21 l4 -2 M-8 -20 l5 -2", null, 1.85, light);
  } else if (look === "thermal") {
    path("M-20 -20 Q-18 -25 -12 -24 L-6 -23", null, 1.6, cream);
  }
  ctx.restore();

  leg(false, false);
  leg(true, false);

  // A folded triangle of cloth at the shoulder.
  ctx.save();
  ctx.translate(9 + twist, -23 + bob);
  ctx.rotate(shake * 0.14);
  path("M-4 -3 Q-11 -9 -16 -6 L-13 -4 L-17 -1 Q-9 0 -4 -3", scarf, edge);
  path("M-6 -5 Q0 1 8 0 L1 11 Q-5 5 -7 -2Z", scarf, edge);
  path("M-2 4 L1 7 L4.4 3", null, 1.1, cream);
  ctx.restore();

  // Lead with the nose. Ears swing behind it and the brisket moves less.
  ctx.save();
  ctx.translate(17 + twist * 1.65, -32 + bob * 1.12);
  ctx.rotate(0.065 * swing + 0.24 * shake);
  path("M5 -11 Q12 -14 15 -6 Q19 4 12 6 L8 4Z", ear, edge);
  path(
    "M-13 -3 C-13 -12 -6 -16 -1 -15 L-3 -17 Q2 -17 5 -14 C11 -12 14 -6 13 1 Q13 10 3 12 Q-10 14 -14 6 L-12 6 Q-15 3 -13 -3Z",
    coat(-5, -15, 29, light, fur, shade),
    edge
  );
  path("M-7 -12 Q-2 -16 5 -13 Q10 -11 11 -7 Q3 -12 -7 -9Z", light);
  path("M3 -12 Q6 -9 6 -4 Q6 0 0 3 L1 9 Q6 11 11 6 Q7 2 8 -3 Q9 -10 3 -12", cream);

  // Muzzle, happy mouth and tongue under the nose.
  path("M0 4 Q7 7 14 3 Q14 12 7 12 Q1 12 0 4", eye);
  ctx.save();
  ctx.translate(8, 9);
  ctx.rotate(-0.36 * shake - 0.11 * swing);
  ctx.translate(-8, -9);
  path("M5 9 Q9 7 12 8 Q13 14 9 15 Q5 15 5 9Z", tongue, edge * 0.8);
  path("M9 9 L9 11.5", null, 0.7, shade);
  ctx.restore();
  path("M-6 3 Q-1 -1 7 0 Q17 -2 18 2 C19 7 15 8 11 7 Q7 11 2 7 Q-4 11 -6 3Z", cream);
  path("M2 6 Q7 10 11 6 Q13 7 15 6 M11 6 L12 3", null, 1.1, eye);
  path("M10 .5 C10 -2 19 -3 19 .2 C19 3 16 5 14 5 Q10 4 10 .5", eye);
  oval(14, 0, 1.9, 0.75, cream, -0.16);
  for (const [x, y, r] of [
    [0, -3.6, 2.85],
    [10.6, -4.5, 1.95],
  ]) {
    if (blink > 0.88) {
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y + 2, x + r, y);
      ctx.strokeStyle = eye;
      ctx.lineWidth = 1.25;
      ctx.stroke();
    } else {
      oval(x, y, r, r * 1.22 * (1 - blink), eye);
      if (blink < 0.52) oval(x + 0.55, y - r * 0.43, r * 0.35, r * 0.35, print ? cream : "#fff");
    }
  }
  path("M-3 -8.8 Q-1 -10 1 -9", null, 1.3, ear);
  oval(-2, 4, 0.6, 0.6, shade);
  oval(0, 3, 0.6, 0.6, shade);

  ctx.translate(-9, -10);
  ctx.rotate(0.22 + 0.31 * swing + 0.62 * shake);
  path("M3 0 C-1 -5 -7 0 -9 6 C-13 15 -12 21 -7 22 Q-4 24 0 19 L0 21 Q5 16 4 10 Q6 3 3 0Z", coat(-7, -2, 26, shade, ear, ink), edge);
  path("M1 0 C-5 -1 -9 9 -9 14 Q-5 9 -3 6 L-4 11 Q-1 9 1 0", shade);
  damp("M-10.7 13 Q-8 17 -6 14 Q-4 17 -1 14 Q3 16 3 11 Q2 20 -6 22 Q-12 21 -10.7 13Z");
  if (wet && !print) {
    ctx.save();
    ctx.globalAlpha *= wet * 0.73;
    path("M-8 18 Q-7 19 -6 19", null, 1, cream);
    ctx.restore();
  }
  ctx.restore();
  ctx.restore();
}
