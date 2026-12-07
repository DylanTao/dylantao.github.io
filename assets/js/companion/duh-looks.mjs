// Duh takes on the page's look. One small table keyed by html[data-art-style]; a look missing here
// falls back to the first entry. Every colour the portrait paints passes through tone(), so a look
// that has no colour (pencil) cannot leak any, the fruit forms included.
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

export function duhLook(style, mode = "noon") {
  const entry = DUH_LOOKS[style] || DUH_LOOKS.realistic;
  const night = mode === "evening";
  const chalk = !entry.colour && night;
  const tone = entry.colour ? (rgb) => rgb : gray;
  return {
    ...entry,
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
