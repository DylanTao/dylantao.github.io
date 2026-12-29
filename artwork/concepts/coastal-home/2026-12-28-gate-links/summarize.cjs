const fs = require("node:fs"),
  path = require("node:path");
const { PNG } = require("pngjs");
const root = process.env.OUT || ".jekyll-cache/visual-qa/gate-links";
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
  const turns = data.turns.filter((r) => r.count > 1 && r.at <= t("walking"));
  const links = turns.filter((r) => r.ready);
  const total = (rs, key) => Math.round(rs.reduce((s, r) => s + (r[key] || 0), 0));
  const late = Math.max(...data.events.filter(([, label]) => label.startsWith("attach:")).map(([ms]) => ms));
  const group = data.timings.filter((r) => r.queued).map((r) => [r.programs - r.queued, r.attached - r.programs]);
  const metrics = {
    visit: name,
    standing_ms: t("walking") - t("full"),
    click_ms: t("clicked") - t("full"),
    queued_ms: t("walking") - t("clicked"),
    button_ms: t("available") - t("full"),
    last_room_ms: late - t("full"),
    batch_ms: t("done:11") - t("programs:11"),
    latest_program_ms: Math.max(...group.map(([ms]) => ms)),
    latest_reveal_ms: Math.max(...group.map(([, ms]) => ms)),
    worker_ms: t("reply:1") - t("builder"),
    multi_links: links.length,
    kept_turn: links.filter((r) => r.cheap).length,
    link_ms: total(links, "linked"),
    poll_ms: total(turns, "poll"),
    ready_yield_ms: total(links, "delay"),
    unready_polls: turns.length - links.length,
    unready_yield_ms: total(
      turns.filter((r) => !r.ready),
      "delay"
    ),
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
  const pair = i === 2 || i === 3 ? ["budget", "current"] : ["current", "budget"];
  for (const kind of pair) add(kind + i, Number(kind === "budget"), i - 1);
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
  console.log(key, median(samples("current")), median(samples("budget")));
}
fs.writeFileSync(path.join(root, "visits.csv"), csv);
fs.writeFileSync(path.join(root, "stairs.png"), PNG.sync.write(sheet));
