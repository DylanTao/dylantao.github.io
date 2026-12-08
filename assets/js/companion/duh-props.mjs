// Duh's few things, drawn small and in its own manner: soft rounded shapes, one line weight, no
// detail it would not notice. A pan (with a pancake), a guitar, a mandolin, a banjo and a DJ's deck.
// Every colour passes through the look's tone(), so Graphite noir gets them in greys; on a dark page a
// pale rim keeps them from vanishing, as Duh's own limbs do.
const COLOURS = {
  iron: [46, 46, 52],
  pancake: [226, 176, 98],
  wood: [178, 112, 58],
  dark: [62, 44, 34],
  string: [236, 226, 204],
  head: [238, 231, 214],
  deck: [42, 42, 48],
  platter: [90, 90, 98],
  label: [226, 118, 56],
};

// prop: { k, x, y, r, s, f, flip } in canvas coordinates (the page subtracts the canvas origin).
export function drawDuhProp(ctx, prop, { look, theme = "noon" } = {}) {
  if (!prop || prop.s < 0.01 || !look) return;
  const fill = (rgb, a = 1) => look.rgba(rgb, a);
  const night = theme === "evening";
  const rim = night ? (look.colour ? [198, 194, 228] : look.line) : look.colour ? [20, 20, 24] : look.line;
  const outline = (width = 0.9, alpha = night ? 0.75 : 0.5) => {
    ctx.strokeStyle = fill(rim, alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ctx.save();
  ctx.translate(prop.x, prop.y);
  // Mirrored poses mirror the drawing; the angle is the unmirrored one.
  const r = prop.flip ? -prop.r : prop.r;
  if (prop.flip) ctx.scale(-1, 1);
  ctx.scale(prop.s, prop.s);
  ctx.lineCap = ctx.lineJoin = "round";
  if (prop.k === "pan") {
    // The handle runs out from the hand; the pan sits at its end, seen from just above.
    ctx.rotate(r);
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(13, 0);
    ctx.strokeStyle = fill(COLOURS.dark);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(23, 0.5, 10.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill(COLOURS.iron);
    ctx.fill();
    outline(0.8);
    ctx.beginPath();
    ctx.ellipse(23, -0.6, 8.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill([70, 70, 78]);
    ctx.fill();
    // The pancake: where it is above the pan, and how far it has turned over.
    const [fx, fy, fr] = prop.f || [0, 0, 0];
    ctx.rotate(-r);
    const [cx, cy] = [23 * Math.cos(r) + fx, 23 * Math.sin(r) + fy - 2];
    ctx.beginPath();
    ctx.ellipse(cx, cy, 7, 0.9 + 2.3 * Math.abs(Math.cos(fr)), fr * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = fill(COLOURS.pancake);
    ctx.fill();
    outline(0.7, 0.45);
    if (Math.cos(fr) > 0.3) {
      ctx.beginPath();
      ctx.ellipse(cx - 1.5, cy - 0.4, 2.4, 0.7, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill([246, 214, 150], 0.8);
      ctx.fill();
    }
  } else if (prop.k === "guitar" || prop.k === "mandolin" || prop.k === "banjo") {
    // Drawn with the neck pointing left and up across the body, the body low on the right.
    ctx.rotate(-r);
    const neck = prop.k === "guitar" ? 34 : prop.k === "mandolin" ? 28 : 37;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-neck, 0);
    ctx.strokeStyle = fill(COLOURS.dark);
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-neck - 2.5, 0, 3.4, 2.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill(COLOURS.dark);
    ctx.fill();
    const body = new Path2D();
    if (prop.k === "guitar") {
      body.ellipse(5, 0, 8.6, 8.2, 0, 0, Math.PI * 2);
      body.ellipse(-5.5, 0, 6.6, 6.2, 0, 0, Math.PI * 2);
    } else if (prop.k === "mandolin") {
      body.moveTo(-10, 0);
      body.bezierCurveTo(-4, -8, 9, -8.5, 10, 0);
      body.bezierCurveTo(9, 8.5, -4, 8, -10, 0);
    } else body.ellipse(4, 0, 10, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill(prop.k === "banjo" ? COLOURS.head : COLOURS.wood);
    ctx.fill(body, "nonzero");
    ctx.strokeStyle = fill(prop.k === "banjo" ? COLOURS.dark : rim, prop.k === "banjo" ? 1 : night ? 0.75 : 0.45);
    ctx.lineWidth = prop.k === "banjo" ? 1.8 : 0.9;
    ctx.stroke(body);
    if (prop.k !== "banjo") {
      ctx.beginPath();
      ctx.arc(prop.k === "guitar" ? -1 : 0, 0, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = fill(COLOURS.dark);
      ctx.fill();
    }
    ctx.beginPath();
    for (const y of [-1.1, 0, 1.1]) {
      ctx.moveTo(9, y * 0.8);
      ctx.lineTo(-neck, y * 0.7);
    }
    ctx.strokeStyle = fill(COLOURS.string, 0.85);
    ctx.lineWidth = 0.45;
    ctx.stroke();
  } else if (prop.k === "deck") {
    // A small console on the floor: two platters, one turning label, a fader between them.
    ctx.beginPath();
    ctx.roundRect(-30, -8, 60, 12, 3);
    ctx.fillStyle = fill(COLOURS.deck);
    ctx.fill();
    outline(0.9);
    for (const x of [-15, 15]) {
      ctx.beginPath();
      ctx.ellipse(x, -8.5, 11, 3.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill(COLOURS.platter);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, -8.7, 3.4, 1.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill(x > 0 ? COLOURS.label : COLOURS.string);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-3, -3);
    ctx.lineTo(3, -3);
    ctx.strokeStyle = fill(COLOURS.string, 0.7);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}
