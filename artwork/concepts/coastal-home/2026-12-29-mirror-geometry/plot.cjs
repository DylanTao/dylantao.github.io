// Summarize the five mirrors. The shapes are the depth masks
// from the real captures, turned upright. Mark all sample disagreements.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const rows = readFileSync(join(__dirname, "timings.csv"), "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((s) => s.split(","));
const samples = rows.filter((r) => r[2] === "forward" && r[3] === "gl");
const parts = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="478" viewBox="0 0 1120 478" role="img" aria-labelledby="label caption">
<title id="label">Five depth passes across the bay</title>
<desc id="caption">The silhouettes come from the live mirror. Dots mark disagreement with the WebGL geometry replay. Each pair of ticks below is a median in each of two run orders. All times in milliseconds.</desc>
<style>text{font:15px Arial,sans-serif;fill:#263a44} .h{font-weight:600;font-size:18px}.title{font-weight:600;font-size:25px}.sm{font-size:13px;fill:#4a6068}</style>
<rect width="1120" height="478" fill="#faf8f2"/>`,
];
const text = (x, y, s, cls = "", anchor = "start") => parts.push(`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`);
text(28, 40, "Drawing the house a second time", "title");
text(28, 68, "A reflection in five positions. Dots mark depth differences above 0.00001 between WebGL2 and the live mirror.");
text(28, 109, "Approach", "h");
text(674, 109, "Crossing", "h");
parts.push('<path d="M648 92V450" stroke="#c2c9c5"/>');
const keys = ["gl", "gpu", "bundle"];
const colors = ["#227268", "#8256a0", "#be5929"];
for (let a = 0; a < 3; a++) {
  const x = [485, 618, 778][a];
  parts.push(`<rect x="${x}" y="26" width="14" height="14" rx="3" fill="${colors[a]}"/>`);
  text(x + 22, 39, ["WebGL2", "WebGPU", "WebGPU with a render bundle"][a]);
}
for (const [j, [folder, id]] of samples.entries()) {
  const get = (name) => {
    const b = readFileSync(join(process.env.OUT, folder, "captures", name));
    return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  };
  const orig = get(id + ".depth"),
    re = get("forward-gl-" + id + ".bin");
  const x = 28 + j * 207 + (j >= 3 ? 25 : 0),
    w = 188;
  parts.push(`<g transform="translate(${x} 123) scale(${w / 384})"><rect width="384" height="200" fill="#e5eeec"/>`);
  let count = 0,
    dots = "",
    contour = "";
  for (let col = 0; col < 384; col++) {
    let start = -1;
    for (let row = 0; row < 384; row++) {
      const i = row * 384 + col;
      if (orig[i] < 0.99998) {
        if (start < 0) start = row;
      } else if (start >= 0) {
        contour += "M" + col + " " + start + "v" + (row - start) + "h1V" + start + "Z";
        start = -1;
      }
      if (Math.abs(orig[i] - re[i]) > 1e-5) {
        count++;
        dots += "M" + col + " " + row + "h0.2";
      }
    }
  }
  parts.push(
    `<path d="${contour}" shape-rendering="crispEdges" fill="#90aeac"/><path d="${dots}" stroke="#a33c22" stroke-width="3" stroke-linecap="round"/></g>`
  );
  text(x, 246, "Frame " + id + "   ·   " + count + " pixels", "sm");
  const group = rows.filter((r) => r[0] === folder && r[1] === id);
  for (const tick of [0, 0.5, 1, 1.5]) {
    const px = x + tick * 100;
    parts.push(`<path d="M${px} 269v110" stroke="#d7d9d6"/>`);
    text(px, 398, tick, "sm", "middle");
  }
  keys.forEach((api, k) => {
    const times = group.filter((r) => r[3] === api).map((r) => Number(r[8]));
    for (const [n, t] of times.entries()) {
      const y = 270 + k * 39 + n * 11;
      if (t > 1.85) throw Error("expand graph");
      parts.push(`<rect x="${x}" y="${y}" width="${(t * 100).toFixed(1)}" height="8" fill="${colors[k]}" opacity="${n ? 0.66 : 1}" rx="2"/>`);
    }
  });
}
text(28, 435, "Milliseconds per pass, including submission and a shared readback", "h");
text(28, 459, "The top bar of each pair starts with WebGL2. The lower bar reverses the order. Each view uses its own fixed draw list.");
parts.push("</svg>");
console.log(parts.join("\n"));
