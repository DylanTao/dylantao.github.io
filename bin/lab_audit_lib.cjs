// Pure helpers for bin/lab_audit.cjs: colour maths, the brand-orange test and characters per line.
// Kept free of Playwright and the DOM so test/lab-audit.test.mjs can check them directly.

// sRGB channel (0-255) to linear light, per WCAG 2.
function channelToLinear(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

// WCAG 2 relative luminance of [r, g, b] in 0-255.
function luminance(rgb) {
  return 0.2126 * channelToLinear(rgb[0]) + 0.7152 * channelToLinear(rgb[1]) + 0.0722 * channelToLinear(rgb[2]);
}

// WCAG 2 contrast ratio between two opaque colours, 1 to 21.
function contrastRatio(a, b) {
  const la = luminance(a),
    lb = luminance(b);
  const hi = Math.max(la, lb),
    lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

// Contrast between two luminances already computed.
function contrastFromLuminance(la, lb) {
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Paint fg [r,g,b] at alpha (0-1) over an opaque bg [r,g,b]; returns rounded [r,g,b].
// Browsers blend in gamma-encoded sRGB, so this does too.
function composite(fg, alpha, bg) {
  const a = Math.max(0, Math.min(1, alpha));
  return [0, 1, 2].map((i) => Math.round(fg[i] * a + bg[i] * (1 - a)));
}

// Effective alpha of text: its colour alpha times every opacity on the way up.
function effectiveAlpha(colorAlpha, opacities) {
  return opacities.reduce((acc, o) => acc * o, colorAlpha);
}

// WCAG large text: 24px and up, or 18.66px (14pt) and up when bold (700+).
function isLargeText(sizePx, weight, opts = {}) {
  const large = opts.largePx ?? 24;
  const largeBold = opts.largeBoldPx ?? 18.66;
  return sizePx >= large || (sizePx >= largeBold && Number(weight) >= 700);
}

function rgbToHsl(r, g, b) {
  const rn = r / 255,
    gn = g / 255,
    bn = b / 255;
  const max = Math.max(rn, gn, bn),
    min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [h, s, l];
}

// Brand orange #f07a38 has hue about 21.6 degrees.
const BRAND_ORANGE = [0xf0, 0x7a, 0x38];
const BRAND_HUE = rgbToHsl(...BRAND_ORANGE)[0];

// Close to the brand orange: hue within `hueTol` degrees, saturation over `minSat`, lightness in [minL, maxL].
function isBrandOrange(r, g, b, opts = {}) {
  const hueTol = opts.hueTol ?? 12,
    minSat = opts.minSat ?? 0.5,
    minL = opts.minL ?? 0.4,
    maxL = opts.maxL ?? 0.75;
  const [h, s, l] = rgbToHsl(r, g, b);
  if (s <= minSat || l < minL || l > maxL) return false;
  let dh = Math.abs(h - BRAND_HUE);
  if (dh > 180) dh = 360 - dh;
  return dh <= hueTol;
}

// Count distinct visual lines from a list of rect tops (px). Tops within `tol` px of a line already seen join it.
function countLines(tops, tol = 3) {
  const lines = [];
  for (const t of [...tops].sort((a, b) => a - b)) {
    if (!lines.length || t - lines[lines.length - 1] > tol) lines.push(t);
  }
  return lines.length;
}

// Average characters per line: text length (whitespace collapsed) divided by the number of distinct line tops.
function charsPerLine(text, tops, tol = 3) {
  const n = countLines(tops, tol);
  if (!n) return 0;
  return String(text).replace(/\s+/g, " ").trim().length / n;
}

// q-quantile (0-1) of a numeric array, nearest-rank on a sorted copy.
function quantile(values, q) {
  if (!values.length) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))));
  return s[i];
}

// Per-channel median of [[r,g,b], ...].
function medianColor(pixels) {
  if (!pixels.length) return null;
  return [0, 1, 2].map((c) =>
    quantile(
      pixels.map((p) => p[c]),
      0.5
    )
  );
}

function hex(rgb) {
  return "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

module.exports = {
  channelToLinear,
  luminance,
  contrastRatio,
  contrastFromLuminance,
  composite,
  effectiveAlpha,
  isLargeText,
  rgbToHsl,
  isBrandOrange,
  BRAND_ORANGE,
  countLines,
  charsPerLine,
  quantile,
  medianColor,
  hex,
};
