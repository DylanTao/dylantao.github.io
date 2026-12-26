// Duh takes on the page's look. One small table keyed by html[data-art-style]; a look missing here
// falls back to the first entry. In the pencil drawing every colour goes through tone(),
// the fruit forms included. The printed and painted looks use their own marks and inks.
const gray = ([r, g, b]) => {
  const v = Math.round(r * 0.2126 + g * 0.7152 + b * 0.0722);
  return [v, v, v];
};
export const DUH_LOOKS = {
  // Duh as it has always been.
  realistic: {
    id: "realistic",
    colour: true,
    shading: "soft",
    hatch: false,
    doubled: false,
    smudge: false,
  },
  cosmic: { id: "cosmic", colour: true, shading: "halftone", shadow: false },
  "field-guide": { id: "field-guide", colour: true, shading: "ink" },
  paint: { id: "paint", colour: true, shading: "brush" },
  thermal: { id: "thermal", colour: true, shading: "heat" },
  silkscreen: { id: "silkscreen", colour: true, shading: "print", shadow: false },
  // Graphite noir: black, white and greys only. A pencil-shaded ball by day; by night the paper is
  // dark, so it is drawn in chalk.
  pencil: {
    id: "pencil",
    colour: false,
    shading: "graphite",
    hatch: true,
    doubled: true,
    smudge: true,
  },
};

// Keep the drawing's outline, limbs and two eyes in the same ink as the page.
const screenInk = { morning: [34, 48, 58], noon: [29, 43, 54], afternoon: [38, 34, 41], evening: [24, 23, 39] };
function inks(id, mode, night) {
  switch (id) {
    case "cosmic":
      return { ink: night ? [61, 232, 251] : [20, 16, 26], eye: [255, 248, 225], width: 3 };
    case "field-guide": {
      const ink = night ? [223, 188, 239] : [103, 70, 129];
      return { ink, eye: ink, width: 2 };
    }
    case "paint":
      return { ink: night ? [244, 172, 102] : [50, 42, 54], eye: [255, 248, 220], width: 3.4 };
    case "thermal":
      return { ink: night ? [255, 146, 70] : [149, 37, 114], eye: [53, 20, 80], width: 2.8 };
    case "silkscreen": {
      const dark = screenInk[mode] || screenInk.noon,
        paper = [243, 238, 227];
      return { ink: night ? paper : dark, eye: night ? dark : paper, width: 2.6 };
    }
    default:
      return null;
  }
}
export function duhLook(style, mode = "noon") {
  const entry = DUH_LOOKS[style] || DUH_LOOKS.realistic;
  const night = mode === "evening";
  const chalk = !entry.colour && night;
  const tone = entry.colour ? (rgb) => rgb : gray;
  return {
    ...entry,
    ...inks(entry.id, mode, night),
    night,
    chalk,
    tone,
    rgba(rgb, a = 1) {
      const [r, g, b] = tone(rgb).map((v) => Math.max(0, Math.min(255, Math.round(v))));
      return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${Math.max(0, a).toFixed(3)})`;
    },
    // Graphite on paper by day, chalk on the dark page by night.
    line: chalk ? [226, 226, 226] : entry.colour ? [25, 27, 30] : [18, 18, 18],
    paper: chalk ? [236, 236, 236] : [250, 250, 250],
    smudgeColour: chalk ? [215, 215, 215] : [70, 70, 70],
  };
}

// The dots belong to the cel. Reusing one path keeps them from crawling as it moves.
let dots;
function halftone() {
  if (!dots) {
    dots = new Path2D();
    for (let row = 0; row < 5; row++)
      for (let col = -8; col <= 8; col++) {
        const x = col * 4.2 + (row % 2) * 2.1,
          y = 12 + row * 4 - x * x * 0.012;
        const r = 0.68 + row * 0.29;
        dots.moveTo(x + r, y);
        dots.arc(x, y, r, 0, Math.PI * 2);
      }
  }
  return dots;
}

// Draw on the live silhouette, so a dent, a roll and a change of fruit keep their contour.
export function drawDuhInk(ctx, path, look, pass) {
  ctx.save();
  const ink = look.rgba(look.ink);
  if (look.id === "silkscreen") {
    ctx.fillStyle = ink;
    ctx.fill(path);
  } else if (look.id === "cosmic") {
    ctx.save();
    ctx.translate(2.6, -1.6);
    ctx.fillStyle = "#33e2f6";
    ctx.fill(path);
    ctx.restore();
    ctx.strokeStyle = look.night ? "#33e2f6" : "#100e1a";
    ctx.lineWidth = 2.8;
    ctx.stroke(path);
    ctx.fillStyle = "#151120";
    ctx.fill(path);
    ctx.clip(path);
    ctx.fillStyle = "#ff4288";
    ctx.fill(halftone());
  } else if (look.id === "field-guide") {
    ctx.fillStyle = look.night ? "#352f49" : "#f0dfd4";
    ctx.fill(path);
    ctx.lineWidth = 1.85;
    ctx.strokeStyle = ink;
    ctx.stroke(path);
    ctx.clip(path);
    ctx.lineWidth = 0.95;
    ctx.lineCap = "round";
    for (let j = 0; j < 6; j++) {
      ctx.beginPath();
      ctx.arc(-10, -10, 26 + j * 2.9, 0.13 - j * 0.098, 1.42 + j * 0.112);
      ctx.stroke();
    }
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(-2, -1, 22, 3.58, 4.23);
    ctx.stroke();
  } else if (look.id === "paint") {
    // Long changes of value follow the same brush sweep. Three arrangements alternate only on coming to rest.
    const mix = look.night ? ["#eca45c", "#765263", "#24304c", "#313856", "#252535"] : ["#756255", "#493e42", "#39323f", "#292939", "#20212e"];
    ctx.fillStyle = mix[3];
    ctx.fill(path);
    ctx.clip(path);
    ctx.rotate(-0.45 + (pass - 1) * 0.095);
    ctx.lineCap = "round";
    for (let i = 0; i < mix.length; i++) {
      const y = -23 + i * 11;
      ctx.strokeStyle = mix[i];
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-31, y + 4);
      ctx.quadraticCurveTo(-7 + i * 3, y - 12 + i * 3, 31, y + 3 - i);
      ctx.stroke();
      ctx.strokeStyle = mix[Math.max(0, i - 1)];
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-22 + (i % 2) * 13, y + 1);
      ctx.quadraticCurveTo(-6, y - 9 + i * 3, 8 + (i % 2) * 12, y - 2);
      ctx.stroke();
    }
    // Broken ends of loaded strokes, lit edge and two dry bristles.
    for (const [x, y, dx, dy, w, tone] of [
      [-26, 9, 11, -28, 8, 1],
      [-27, 5, 7, -19, 3, 0],
      [9, -16, 17, 13, 8, 2],
      [26, -5, -6, 20, 8, 4],
      [20, 15, -25, 10, 5, 3],
      [-21, -4, 8, -16, 1, 0],
      [17, -16, 11, 15, 1, 1],
    ]) {
      ctx.lineWidth = w;
      ctx.strokeStyle = mix[tone];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + dx * 0.8, y + dy * 0.34, x + dx, y + dy);
      ctx.stroke();
    }
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = look.night ? "#ffc985" : "#bc9572";
    ctx.beginPath();
    ctx.moveTo(-14, -19);
    ctx.quadraticCurveTo(-4, -24, 10, -22);
    ctx.stroke();
  } else if (look.id === "thermal") {
    const heat = ctx.createRadialGradient(0, 0, 0, 0, 0, 31);
    heat.addColorStop(0, "#ffffb6");
    heat.addColorStop(0.38, "#ffce57");
    heat.addColorStop(0.62, "#f6504f");
    heat.addColorStop(0.84, "#a12782");
    heat.addColorStop(1, "#4b2267");
    ctx.fillStyle = heat;
    ctx.fill(path);
  }
  ctx.restore();
}

// These marks lie along the direction of travel in page space, even when the face turns upside down.
export function drawDuhWake(ctx, look, x, y, spread = 0) {
  ctx.save();
  const strength = Math.min(1, Math.hypot(x, y) / 22);
  ctx.rotate(Math.atan2(y, x));
  if (look.id === "cosmic") {
    ctx.fillStyle = look.night ? "#ffcd44" : "#e33474";
    // Let the two outside strokes clear the stretched ink without lengthening
    // the wake beyond its canvas. The narrow middle stroke meets the tip.
    for (const [i, l] of [16, 26, 12].entries()) {
      const row = (i - 1) * (10 + 5 * spread);
      const tail = l * strength + (i === 1 ? 0 : 7 * spread);
      ctx.beginPath();
      ctx.moveTo(-31, row - 1.5);
      ctx.lineTo(-31 - tail, row);
      ctx.lineTo(-31, row + 1.5);
      ctx.fill();
    }
  } else {
    const cx = -24 * strength;
    const heat = ctx.createRadialGradient(cx, 0, 2, cx, 0, 33);
    heat.addColorStop(0, "rgba(255,156,58,.88)");
    heat.addColorStop(0.52, "rgba(251,77,75,.49)");
    heat.addColorStop(1, "rgba(172,46,134,0)");
    ctx.globalAlpha = strength;
    ctx.fillStyle = heat;
    ctx.fillRect(cx - 33, -33, 66, 66);
  }
  ctx.restore();
}
