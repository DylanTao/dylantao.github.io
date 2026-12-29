const fs = require("node:fs"),
  path = require("node:path");
const { PNG } = require("pngjs");
const root = process.env.OUT || ".jekyll-cache/visual-qa/one-fade";
const pairs = Number(process.argv[2] || 4);
const scale = 5,
  w = 1920 / scale,
  h = 1080 / scale;
const sheet = new PNG({ width: 2 * w + 2, height: pairs * (h + 2) - 2 });
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const quantile = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.ceil(p * xs.length) - 1];
const rows = [];
function add(name, ix, row) {
  const data = JSON.parse(fs.readFileSync(path.join(root, name + ".json")));
  const t = (label) => data.events.find(([ms, tag]) => tag === label)?.[0] ?? NaN;
  const pre = data.frames.filter(([ms]) => ms > t("full") && ms <= t("walking")).map(([, duration]) => duration);
  const rooms = data.timings.filter((r) => Number.isFinite(r.queued));
  const times = (key) => rooms.map((r) => r[key]);
  const last = (key) => Math.max(...times(key));
  const spread = (key) => last(key) - Math.min(...times(key));
  const fades = data.events.filter(([ms, label]) => ms >= t("full") && ms <= t("walking") && label.startsWith("reveal:"));
  const ready = Math.min(...data.events.filter(([, label]) => label.startsWith("prepared:")).map(([ms]) => ms));
  const metrics = {
    visit: name,
    standing_ms: t("walking") - t("full"),
    click_ms: t("clicked") - t("full"),
    queued_ms: t("walking") - t("clicked"),
    rooms: rooms.length,
    fades: fades.length,
    batch_ms: t("done:11") - t("programs:11"),
    prepared_spread_ms: spread("prepared"),
    first_fade_ms: fades[0]?.[0] - ready,
    last_fade_ms: fades.at(-1)?.[0] - ready,
    attached_spread_ms: spread("attached"),
    programs_to_attached_ms: last("attached") - last("programs"),
    worker_ms: t("reply:1") - t("builder"),
    multi_links: data.turns.filter((v) => v.count > 1 && v.at <= t("walking")).length,
    duplicate_links: data.duplicates,
    p95_ms: quantile(pre, 0.95),
    max_ms: Math.max(...pre),
    distance_m: data.distance.toFixed(2),
    meshes: data.field.meshes,
    triangles: data.field.triangles,
    captures: data.mirror.captures,
    errors: data.errors.length,
  };
  rows.push(metrics);
  const img = PNG.sync.read(fs.readFileSync(path.join(root, name + ".png")));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let to = 4 * ((row * (h + 2) + y) * sheet.width + (w + 2) * ix + x);
      for (let channel = 0; channel < 3; channel++) {
        let sum = 0;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) sum += img.data[4 * ((y * scale + dy) * img.width + x * scale + dx) + channel];
        sheet.data[to++] = Math.round(sum / (scale * scale));
      }
      sheet.data[to] = 255;
    }
}
for (let i = 1; i <= pairs; i++) {
  const pair = i === 2 || i === 3 ? ["gather", "current"] : ["current", "gather"];
  for (const kind of pair) add(kind + i, Number(kind === "gather"), i - 1);
}
const csv = [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.join(",")).join("\n") + "\n";
console.log(csv);
for (const key of Object.keys(rows[0]).slice(1)) {
  const samples = (kind) =>
    rows
      .filter((r) => r.visit.startsWith(kind))
      .map((r) => Number(r[key]))
      .sort((a, b) => a - b);
  const median = (xs) => mean(xs.slice(Math.ceil(xs.length / 2) - 1, Math.floor(xs.length / 2) + 1));
  console.log(key, median(samples("current").filter(Number.isFinite)), median(samples("gather").filter(Number.isFinite)));
}
fs.writeFileSync(path.join(root, "visits.csv"), csv);
fs.writeFileSync(path.join(root, "stairs.png"), PNG.sync.write(sheet));
