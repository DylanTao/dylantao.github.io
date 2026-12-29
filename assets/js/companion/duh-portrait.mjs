import { createDuhBody, deformDuhContour } from "./duh-body.mjs";
import { clamp } from "./duh-motion.mjs";
import { drawDuhLimbs } from "./duh-limbs.mjs";
import { duhLook, drawDuhInk, drawDuhWake } from "./duh-looks.mjs";
import { drawDuhProp } from "./duh-props.mjs";

// A quiet beat as a dot in each sequence. Keep the six original
// forms in rotation, and only borrow another silhouette in its own look.
const cycles = {
  realistic: ["apple", "dot", "peach", "watermelon", "square", "triangle"],
  cosmic: ["spark", "triangle", "dot", "square", "watermelon", "apple", "peach"],
  "field-guide": ["leaf", "apple", "peach", "watermelon", "dot", "triangle", "square"],
  pencil: ["triangle", "square", "dot", "apple", "peach", "watermelon"],
  paint: ["peach", "apple", "watermelon", "dot", "square", "triangle"],
  thermal: ["ember", "watermelon", "peach", "apple", "dot", "square", "triangle"],
  silkscreen: ["square", "dot", "triangle", "watermelon", "peach", "apple"],
};
export function idleDuhForm(look, index) {
  const forms = Object.hasOwn(cycles, look) ? cycles[look] : cycles.realistic;
  return forms[index % forms.length];
}
export const DUH_FORMS = ["dot", "apple", "peach", "watermelon", "square", "triangle", "spark", "leaf", "ember"];
const colors = {
  dot: [25, 27, 30],
  spark: [25, 27, 30],
  leaf: [43, 105, 79],
  ember: [188, 74, 34],
  apple: [168, 44, 49],
  peach: [243, 168, 120],
  watermelon: [59, 120, 71],
  square: [25, 27, 30],
  triangle: [25, 27, 30],
};
const count = 20;
const PAD = 16,
  SIZE = 96 + PAD * 2,
  CX = 48 + PAD,
  CY = 47 + PAD;
function radius(form, a) {
  // Twenty contour samples give each ray four points. Leave the center
  // broad enough for both eyes when the tip folds under a finger.
  if (form === "spark") return 0.93 + 0.255 * Math.cos(5 * (a + Math.PI / 2));
  if (form === "leaf") return 0.91 + 0.19 * Math.cos(2 * (a + Math.PI / 5)) + 0.06 * Math.cos(4 * (a + Math.PI / 5));
  if (form === "ember") {
    const t = a + Math.PI / 2 - 0.29;
    return 0.93 - 0.14 * Math.cos(t) + 0.48 * Math.pow(Math.max(0, Math.cos(t)), 16);
  }
  if (form === "square") return 0.91 / Math.pow(Math.pow(Math.cos(a), 4) + Math.pow(Math.sin(a), 4), 0.25);
  if (form === "triangle") return 0.96 + 0.17 * Math.cos(3 * (a + Math.PI / 2));
  if (form === "apple") return 0.98 + 0.07 * Math.cos(2 * a) - 0.14 * Math.exp(-Math.pow((a + Math.PI / 2) / 0.3, 2));
  if (form === "peach")
    return (
      1 + 0.12 * Math.cos(2 * a) - 0.23 * Math.exp(-Math.pow((a + Math.PI / 2) / 0.34, 2)) + 0.08 * Math.exp(-Math.pow((a - Math.PI / 2) / 0.3, 2))
    );
  return 1;
}

// Light for duh's shading, keyed to the four time-of-day themes: a key highlight and a rim on the
// far side. The charcoal silhouette itself stays stable. (Kept from the soft-body preview, which
// Sirui compared against this body on 2026-10-13 and set aside.)
const softLight = {
  morning: { key: [255, 244, 226], keyAlpha: 0.3, rim: [255, 214, 170], rimAlpha: 0.32 },
  noon: { key: [255, 255, 250], keyAlpha: 0.34, rim: [190, 214, 236], rimAlpha: 0.26 },
  afternoon: { key: [255, 230, 196], keyAlpha: 0.32, rim: [255, 186, 120], rimAlpha: 0.34 },
  evening: { key: [214, 210, 255], keyAlpha: 0.24, rim: [176, 168, 236], rimAlpha: 0.5 },
};

// Twenty fixed-angle radii preserve a simple boundary. Quadratic midpoints
// stay inside their control hull; springs never alter the center collider.
// `scale` draws it larger at full sharpness (the studio's stages); the page keeps 1.
export function createDuhPortrait(canvas, { scale = 1 } = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const dpr = Math.min(devicePixelRatio || 1, 2) * scale;
  // The canvas reaches 16 px past the 96 px element on every side so arms and legs fit; the body's
  // centre stays where it always was.
  canvas.width = canvas.height = Math.round(SIZE * dpr);
  Object.assign(canvas.style, { width: SIZE + "px", height: SIZE + "px", left: -PAD + "px", top: -PAD + "px" });
  let form = "dot",
    radii = Array(count).fill(1),
    dents = Array(count).fill(0),
    speeds = Array(count).fill(0),
    color = [...colors.dot];
  let morphing = false;
  let pass = 0,
    brushing = false,
    celAge = 0,
    holdingCel = false,
    heatX = 0,
    heatY = 0;
  const body = createDuhBody();
  const glance = [0, 0];
  let looking = false;
  const expression = { open: 1, smile: 0, arch: 0 };
  let expressionActive = false;
  let emotion = [0, 0, 0],
    emotionActive = false,
    contact = { bottom: 28, halfWidth: 28 };
  const texture = Object.fromEntries(DUH_FORMS.map((f) => [f, f === "dot" ? 1 : 0]));
  function change(next, still) {
    form = DUH_FORMS.includes(next) ? next : "dot";
    morphing = true;
    if (still) {
      radii = radii.map((_, i) => radius(form, -Math.PI + (i * Math.PI * 2) / count));
      color = [...colors[form]];
      dents.fill(0);
      speeds.fill(0);
    }
  }
  function pet(angle = -Math.PI / 2, still = false) {
    if (still) return;
    dents = dents.map((v, i) => {
      const a = -Math.PI + (i * Math.PI * 2) / count;
      const difference = Math.atan2(Math.sin(a - angle), Math.cos(a - angle));
      return clamp(v - 0.16 * Math.exp((-difference * difference) / 0.18), -0.2, 0.2);
    });
    morphing = true;
  }
  function draw({
    dt = 1 / 60,
    gaze = [0, 0],
    attention = 0,
    headPat = false,
    squash = 0,
    mood = "content",
    theme = "noon",
    blink = false,
    still = false,
    hug = false,
    velocity = [0, 0],
    acceleration = [0, 0],
    held = false,
    grounded = true,
    tilt = 0,
    effort = 0,
    tuck = 0,
    contactAngle = Math.PI / 2,
    look = duhLook("realistic", theme),
    limbs = null,
    at = [0, 0],
    offset = [0, 0],
    slowBlink = false,
    // A whole-body turn (a spin, a roll) that carries the face with it, a prop, and arms in front.
    turn = 0,
    rolling = false,
    performing = false,
    prop = null,
    front = false,
  } = {}) {
    const blend = still ? 1 : 1 - Math.exp(-5 * clamp(dt, 0, 0.05));
    const shell = body.step(dt, { vx: velocity[0], vy: velocity[1], ax: acceleration[0], ay: acceleration[1], held, grounded, still });
    for (const key of DUH_FORMS) texture[key] += ((form === key ? 1 : 0) - texture[key]) * blend;
    // A single pointer event can arrive while the frame loop sleeps. Keep painting until
    // both eyes arrive, including the return to rest. A 0.01 remainder is below 0.04 px.
    const follow = still ? 1 : 1 - Math.exp(-(attention ? 18 * attention : 10) * dt);
    looking = false;
    for (let i = 0; i < 2; i++) {
      const target = clamp(gaze[i], -1, 1);
      glance[i] += (target - glance[i]) * follow;
      if (Math.abs(target - glance[i]) < 0.01) glance[i] = target;
      else looking = true;
    }
    let motion = 0;
    for (let i = 0; i < count; i++) {
      const target = radius(form, -Math.PI + (i * Math.PI * 2) / count);
      radii[i] += (target - radii[i]) * blend;
      if (still) dents[i] = speeds[i] = 0;
      else {
        // Analytic damped radial spring avoids frame-dependent integration drift.
        const d = clamp(dt, 0, 0.05),
          e = Math.exp(-16 * d),
          c = speeds[i] + 16 * dents[i];
        speeds[i] = (speeds[i] - 16 * c * d) * e;
        dents[i] = clamp((dents[i] + c * d) * e, -0.2, 0.2);
      }
      motion += Math.abs(target - radii[i]) + Math.abs(dents[i]);
    }
    const warmth =
      ["happy", "giggle", "delighted"].includes(mood) || hug
        ? [7, 2, -1]
        : mood === "curious"
          ? [-1, 3, 8]
          : mood === "puffed"
            ? [8, 1, -2]
            : mood === "wistful"
              ? [-2, 0, 3]
              : mood === "dreamy"
                ? [5, 2, 0]
                : mood === "sleepy"
                  ? [-3, -1, 3]
                  : [0, 0, 0];
    emotion = emotion.map((v, i) => v + (warmth[i] - v) * blend);
    emotionActive = emotion.some((v, i) => Math.abs(v - warmth[i]) > 0.03);
    color = color.map((v, i) => v + (colors[form][i] - v) * blend);
    morphing = motion > 0.002 || color.some((v, i) => Math.abs(v - colors[form][i]) > 0.2);
    // Hold a cel for two film frames. Keep pointer tracking, planted feet, the
    // physical path and the hit target continuous. Always paint the final pose.
    const cel = look.id === "cosmic" && !still && !held && (rolling || performing);
    let expressionStep = dt;
    if (cel && holdingCel) {
      celAge += dt;
      if (celAge + 1e-8 < 1 / 12) return;
      expressionStep = celAge;
      celAge = Math.max(0, celAge - 1 / 12);
    } else celAge = 0;
    holdingCel = cel;
    const paint = look.id === "paint" && !still;
    const moving = paint && (held || performing || Math.hypot(...velocity) > (brushing ? 6 : 42));
    if (paint && brushing && !moving) pass = (pass + 1) % 3;
    brushing = moving;
    if (look.id === "thermal" && !still) {
      const f = 1 - Math.exp(-dt * 17);
      const k = Math.min(0.085, 25 / Math.max(1, Math.hypot(...velocity)));
      heatX += (velocity[0] * k - heatX) * f;
      heatY += (velocity[1] * k - heatY) * f;
      if (Math.abs(heatX) + Math.abs(heatY) < 0.15) heatX = heatY = 0;
    } else heatX = heatY = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    // Limbs first, behind the body. By day they are the body's colour; on the dark page a dark
    // stroke vanishes, so by night they are solid strokes in the pale rim colour (as chalk is).
    const origin = [at[0] - CX, at[1] - CY];
    const rollSpeed = cel && rolling ? Math.hypot(...velocity) : 0;
    const smear = clamp((rollSpeed - 156) / 119, 0, 1);
    if (heatX || heatY || rollSpeed > 36) {
      ctx.save();
      ctx.translate(CX + offset[0], CY + offset[1]);
      if (look.id === "thermal") drawDuhWake(ctx, look, heatX, heatY);
      else drawDuhWake(ctx, look, velocity[0] * 0.11, velocity[1] * 0.11, smear);
      ctx.restore();
    }
    const limbStyle = look.ink
      ? { ink: (a) => look.rgba(look.ink, a), width: look.width }
      : !look.colour
        ? { ink: (a) => look.rgba(look.line, a), doubled: true }
        : theme === "evening"
          ? { ink: (a) => look.rgba([198, 194, 228], a), width: 2.7 }
          : {
              ink: (a) =>
                look.rgba(
                  color.map((v) => v - 4),
                  a
                ),
            };
    // Arms in front (folded, on an instrument) are drawn after the body and the face.
    if (limbs && limbs.shown > 0.02) drawDuhLimbs(ctx, limbs, origin, { ...limbStyle, only: front ? (limb) => limb.kind === "leg" : null });
    ctx.save();
    ctx.translate(CX + offset[0], CY + offset[1] + tuck * 12);
    ctx.scale(1 - tuck * 0.38, 1 - tuck * 0.48);
    const spin = tilt + turn;
    const points = deformDuhContour(radii, dents, shell, squash, contactAngle);
    const n = points.length;
    // Graphite light and shadow belong to the page. Reuse the turned silhouette we need
    // for floor contact, then turn the fruit markings, stems and eyes with the body.
    const pageLight = look.hatch && spin !== 0;
    if (!pageLight) ctx.rotate(spin);
    const c = Math.cos(spin);
    const s = Math.sin(spin);
    let bottom = -Infinity;
    let halfWidth = 0;
    for (const point of points) {
      const x = point[0] * c - point[1] * s;
      const y = point[0] * s + point[1] * c;
      bottom = Math.max(bottom, y);
      halfWidth = Math.max(halfWidth, Math.abs(x));
      if (pageLight) {
        point[0] = x;
        point[1] = y;
      }
    }
    contact = { bottom: tuck * 12 + (1 - tuck * 0.48) * bottom, halfWidth: (1 - tuck * 0.38) * halfWidth };
    // At speed a single exposure covers close to half a body. Pull the trailing
    // edge of this drawing along that path, leaving the face, contact and grip
    // where they were. The axis is the page velocity in the spinning local frame.
    if (smear) {
      const [vx, vy] = velocity;
      const dx = (vx * c + vy * s) / rollSpeed;
      const dy = (vy * c - vx * s) / rollSpeed;
      const length = 17 * smear;
      for (const point of points) {
        const behind = -(point[0] * dx + point[1] * dy);
        if (behind <= 0) continue;
        const pull = length * Math.min(1, behind / 28) ** 3;
        point[0] -= pull * dx;
        point[1] -= pull * dy;
      }
    }
    const outline = (offsetX = 0, offsetY = 0) => {
      const shape = new Path2D();
      shape.moveTo((points[n - 1][0] + points[0][0]) / 2 + offsetX, (points[n - 1][1] + points[0][1]) / 2 + offsetY);
      points.forEach((p, i) => {
        const next = points[(i + 1) % n];
        shape.quadraticCurveTo(p[0] + offsetX, p[1] + offsetY, (p[0] + next[0]) / 2 + offsetX, (p[1] + next[1]) / 2 + offsetY);
      });
      shape.closePath();
      return shape;
    };
    const path = outline();
    if (look.ink) {
      drawDuhInk(ctx, path, look, pass);
      if (texture.leaf > 0.01) {
        // Keep the midrib above the eyes even when they follow a fingertip.
        ctx.save();
        ctx.clip(path);
        ctx.strokeStyle = look.rgba(look.eye);
        ctx.globalAlpha = texture.leaf * 0.86;
        ctx.lineWidth = 1.35;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-27, 8);
        ctx.quadraticCurveTo(-19, -20, 17, -22);
        ctx.moveTo(-16.12, -10.24);
        ctx.lineTo(-14, -17);
        ctx.moveTo(-7.32, -16.24);
        ctx.lineTo(-5, -22);
        ctx.stroke();
        ctx.restore();
      }
      if (texture.watermelon > 0.01 || texture.peach > 0.01) {
        ctx.save();
        ctx.clip(path);
        ctx.strokeStyle = look.rgba(look.eye);
        ctx.lineWidth = 1.35;
        ctx.globalAlpha = Math.min(1, texture.watermelon + texture.peach);
        for (const x of texture.watermelon > texture.peach ? [-24, -19, 19, 24] : [21]) {
          ctx.beginPath();
          ctx.moveTo(x, -29);
          ctx.quadraticCurveTo(x * 0.58, 0, x, 29);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else {
      const gradient = ctx.createRadialGradient(-11, -17, 2, 10, 16, 49);
      // A pencil-drawn ball is lighter where the light falls; chalk keeps the body close to the dark page.
      const lift = look.colour ? [14, -8] : look.chalk ? [30, 2] : [112, 6];
      gradient.addColorStop(0, look.rgba(color.map((v, i) => clamp(v + lift[0] + emotion[i], 0, 255))));
      gradient.addColorStop(1, look.rgba(color.map((v, i) => clamp(v + lift[1] + emotion[i] * 0.35, 0, 255))));
      ctx.fillStyle = gradient;
      ctx.fill(path);
      if (look.colour) {
        ctx.strokeStyle = theme === "evening" ? look.rgba([164, 162, 181]) : look.rgba([0, 0, 0], 0.16);
        ctx.lineWidth = theme === "evening" ? 1.4 : 0.7;
        ctx.stroke(path);
      }
      if (look.hatch) {
        // Hatching that follows the form: arcs around the shadow side by day; by night the chalk
        // marks the lit side instead.
        ctx.save();
        ctx.clip(path);
        // The strokes lean a little into a roll without carrying the shadow around the body.
        if (pageLight) ctx.rotate(0.17 * s);
        const day = !look.chalk;
        const [ox, oy] = day ? [-13, -15] : [14, 16];
        const fade = ctx.createLinearGradient(-ox * 2.4, -oy * 2.4, ox * 1.2, oy * 1.2);
        fade.addColorStop(0, look.rgba(look.line, day ? 0.95 : 0.5));
        fade.addColorStop(0.5, look.rgba(look.line, day ? 0.55 : 0.12));
        fade.addColorStop(1, look.rgba(look.line, 0));
        ctx.strokeStyle = fade;
        ctx.lineWidth = day ? 0.9 : 0.75;
        // A hand never draws them evenly: spacing and length wander a little, the same way every frame.
        for (let r = 22, i = 0; r < 64; r += (day ? 2.5 : 3.1) + (i % 3) * 0.55, i++) {
          const start = ((i * 0.37) % 0.42) - 0.2,
            end = Math.PI * (0.62 + ((i * 0.23) % 0.14));
          ctx.beginPath();
          ctx.arc(ox, oy, r, day ? start : Math.PI + start, day ? end : Math.PI + end);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (look.doubled) {
        // A slightly doubled pencil outline: a firm line and a lighter second pass beside it.
        ctx.strokeStyle = look.rgba(look.line, 0.9);
        ctx.lineWidth = 1.15;
        ctx.stroke(path);
        ctx.save();
        ctx.translate(0.9, -0.7);
        ctx.rotate(0.012);
        ctx.strokeStyle = look.rgba(look.line, 0.42);
        ctx.lineWidth = 0.7;
        ctx.stroke(path);
        ctx.restore();
      }
      {
        // An inflated look without per-pixel normals: a rim band on the side away from the key light,
        // a soft key highlight that rides with the deformed outline, and a core shadow toward the
        // contact. All three follow the body's actual bounds, so they squash with it.
        const light = softLight[theme] || softLight.noon;
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        for (const [px, py] of points) {
          minX = Math.min(minX, px);
          maxX = Math.max(maxX, px);
          minY = Math.min(minY, py);
          maxY = Math.max(maxY, py);
        }
        const w = maxX - minX,
          h = maxY - minY;
        ctx.save();
        ctx.clip(path);
        if (look.colour) {
          const rim = ctx.createLinearGradient(minX, minY, maxX, maxY);
          rim.addColorStop(0, "rgba(0,0,0,0)");
          rim.addColorStop(0.55, "rgba(0,0,0,0)");
          rim.addColorStop(1, look.rgba(light.rim, light.rimAlpha));
          ctx.strokeStyle = rim;
          ctx.lineWidth = 7;
          ctx.stroke(path);
        }
        const keyX = minX + w * 0.32,
          keyY = minY + h * 0.26;
        const key = ctx.createRadialGradient(keyX, keyY, 0.5, keyX, keyY, w * 0.32);
        key.addColorStop(0, look.rgba(light.key, look.colour ? light.keyAlpha : look.chalk ? 0.1 : 0.26));
        key.addColorStop(1, look.rgba(light.key, 0));
        ctx.fillStyle = key;
        ctx.fillRect(minX, minY, w, h);
        const core = ctx.createRadialGradient(minX + w * 0.55, maxY + h * 0.18, h * 0.2, minX + w * 0.55, maxY, h * 0.75);
        core.addColorStop(0, look.rgba([0, 0, 0], 0.22));
        core.addColorStop(1, look.rgba([0, 0, 0], 0));
        ctx.fillStyle = core;
        ctx.fillRect(minX, minY, w, h);
        ctx.restore();
      }
      ctx.save();
      ctx.clip(path);
      if (pageLight) ctx.rotate(spin);
      if (texture.watermelon > 0.01) {
        ctx.globalAlpha = texture.watermelon;
        ctx.strokeStyle = look.rgba([187, 207, 120], 0.55);
        ctx.lineWidth = 3.2;
        for (let x = -30; x <= 30; x += 11) {
          ctx.beginPath();
          ctx.moveTo(x, -32);
          ctx.bezierCurveTo(x + 9, -12, x - 8, 10, x + 2, 33);
          ctx.stroke();
        }
      }
      if (texture.peach > 0.01) {
        ctx.globalAlpha = texture.peach;
        const blush = ctx.createRadialGradient(17, 0, 2, 11, 0, 35);
        blush.addColorStop(0, look.rgba([221, 78, 97], 0.7));
        blush.addColorStop(1, look.rgba([255, 204, 130], 0));
        ctx.fillStyle = blush;
        ctx.fillRect(-40, -40, 80, 80);
        const velvet = ctx.createRadialGradient(-15, -12, 1, -8, -8, 27);
        velvet.addColorStop(0, look.rgba([255, 229, 160], 0.32));
        velvet.addColorStop(1, look.rgba([255, 229, 160], 0));
        ctx.fillStyle = velvet;
        ctx.fillRect(-40, -40, 80, 80);
      }
      if (texture.apple + texture.peach > 0.01) {
        ctx.globalAlpha = Math.min(1, texture.apple + texture.peach);
        // Deterministic static stipple: skin/fuzz, no animated noise texture.
        for (let i = 0; i < 110; i++) {
          const x = ((i * 37) % 61) - 30,
            y = ((i * 53) % 59) - 29;
          ctx.fillStyle = look.rgba([255, 239, 214], form === "peach" ? 0.2 : 0.14);
          ctx.fillRect(x, y, 0.8, 0.8);
        }
      }
      if (texture.peach > 0.01) {
        ctx.globalAlpha = texture.peach;
        ctx.strokeStyle = look.rgba([173, 75, 76], 0.52);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -21);
        ctx.bezierCurveTo(-6, -10, 9, 11, 0, 28);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (pageLight) ctx.rotate(spin);
    if (texture.apple + texture.peach > 0.01) {
      ctx.globalAlpha = Math.min(1, texture.apple + texture.peach);
      ctx.strokeStyle = look.rgba(look.ink || [111, 80, 50]);
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.save();
      ctx.translate(0, texture.peach * 4);
      ctx.scale(1 + texture.peach * 0.2, 1 - texture.peach * 0.16);
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(-2, -29, 1, -33);
      ctx.stroke();
      ctx.fillStyle = look.rgba(look.ink || [102, 132, 81]);
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.quadraticCurveTo(4, -39, 13, -33);
      ctx.quadraticCurveTo(9, -26, 0, -28);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.rotate(-tilt * 0.7);
    ctx.translate(shell.x * 0.65, shell.y * 0.65);
    const gx = clamp(glance[0], -1, 1) * 4,
      gy = clamp(glance[1], -1, 1) * 3;
    const face = look.eye
      ? look.rgba(look.eye)
      : color[0] * 0.21 + color[1] * 0.72 + color[2] * 0.07 > 150
        ? look.rgba([59, 41, 48])
        : look.colour
          ? "#fffaf1"
          : look.rgba(look.paper);
    ctx.strokeStyle = ctx.fillStyle = face;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    const cheerful = ["happy", "giggle", "delighted"].includes(mood) || hug;
    const targets = {
      open: blink ? 0.06 : ({ sleepy: 0.08, shy: 0.4, alert: 1.4, curious: 1.2, puffed: 0.55, wistful: 0.62, dreamy: 0.12 }[mood] ?? 1),
      smile: cheerful ? 1 : headPat ? 0.7 : mood === "dreamy" ? 0.65 : mood === "sleepy" ? 0.2 : 0,
      arch: mood === "giggle" || hug || effort > 0.6 ? 1 : 0,
    };
    // A holding duh blinks slowly; elsewhere the eyes stay quick.
    const faceBlend = still ? 1 : 1 - Math.exp(-(slowBlink ? 13 : 20) * expressionStep);
    for (const key of Object.keys(expression)) expression[key] += (targets[key] - expression[key]) * faceBlend;
    expressionActive = Object.keys(expression).some((key) => Math.abs(targets[key] - expression[key]) > 0.005);
    for (const x of [-7, 7]) {
      const side = x < 0 ? -1 : 1;
      const attention = clamp(glance[0] * side, -1, 1) * 0.12;
      ctx.save();
      ctx.translate(x + gx, -3 + gy + attention);
      ctx.rotate(side * (0.04 + expression.smile * 0.05));
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.7 + expression.arch * 0.4, Math.max(0.45, 3.5 * expression.open * (1 - expression.arch * 0.84)), 0, 0, Math.PI * 2);
      ctx.fill();
      if (expression.arch > 0.05) {
        ctx.globalAlpha = expression.arch;
        ctx.beginPath();
        ctx.moveTo(-3.2, 0.5);
        ctx.quadraticCurveTo(0, -3, 3.2, 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.lineWidth = 1.4;
    // An open mouth for surprise, and a smaller one for catching its breath.
    const mouth = mood === "alert" ? [1.6, 2.3] : mood === "puffed" ? [1.3, 1.8] : null;
    ctx.globalAlpha = Math.max(expression.smile, mouth ? 1 : 0);
    ctx.beginPath();
    if (mouth) ctx.ellipse(gx, 7 + gy, mouth[0], mouth[1], 0, 0, Math.PI * 2);
    else {
      ctx.moveTo(-3 + gx, 6 + gy);
      ctx.quadraticCurveTo(gx, 6 + expression.smile * 4 + gy, 3 + gx, 6 + gy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    if (prop) drawDuhProp(ctx, { ...prop, x: prop.x - origin[0], y: prop.y - origin[1] }, { look, theme });
    if (front && limbs && limbs.shown > 0.02)
      drawDuhLimbs(ctx, limbs, origin, {
        ...limbStyle,
        only: (limb) => limb.kind === "arm",
        // Over the body an arm in the body's own colour would vanish: a soft pale rim keeps it.
        rim: (a) => look.rgba(look.eye || (theme === "evening" ? [40, 38, 52] : [246, 242, 236]), look.ink ? a : a * 0.5),
      });
    // The old drawn hug strokes stand in only while the real arms are tucked away.
    if ((hug || effort > 0) && !(limbs && limbs.shown > 0.3)) {
      ctx.strokeStyle = look.rgba(look.ink || (theme === "evening" ? [183, 178, 227] : [89, 105, 116]));
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      const distance = Math.hypot(...glance) || 1,
        dx = glance[0] / distance,
        dy = glance[1] / distance;
      for (const side of [-1, 1]) {
        const px = -dy * side,
          py = dx * side;
        ctx.beginPath();
        ctx.moveTo(CX + px * 20 + dx * 12, CY + py * 20 + dy * 12);
        ctx.quadraticCurveTo(
          CX + px * 27 + dx * 32,
          CY + py * 27 + dy * 32,
          CX + px * 10 + dx * (38 - effort * 4),
          CY + py * 10 + dy * (38 - effort * 4)
        );
        ctx.stroke();
      }
    }
  }
  return {
    change,
    pet,
    draw,
    active: () => Boolean(heatX || heatY) || looking || morphing || body.active() || expressionActive || emotionActive,
    form: () => form,
    contact: () => ({ ...contact }),
    evidence: () => ({ ...body.evidence(), contact: { ...contact }, emotion: [...emotion], glance: [...glance], looking, smile: expression.smile }),
  };
}
