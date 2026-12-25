const fs = require("node:fs"),
  path = require("node:path");
const out = process.argv[2];
const rows = JSON.parse(fs.readFileSync(path.join(out, "report.json"), "utf8"));
const columns = ["engine", "width", "id", "mode", "before", "after", "screen", "icons", "dynamic", "sameLayout"];
fs.writeFileSync(path.join(__dirname, "requests.csv"), [columns.join(","), ...rows.map((r) => columns.map((c) => r[c]).join(","))].join("\n") + "\n");
const names = { home: "Home", publications: "Publications", project: "DesignWeaver" };
const selected = rows.filter((r) => r.width === 1440 && r.mode === "local" && names[r.id]).sort((a, b) => b.before - a.before);
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="318"><rect width="1040" height="318" fill="#faf7ef"/><g fill="#173049" font-family="Arial" font-size="19">';
svg +=
  '<text x="35" y="44" font-weight="bold" font-size="26">Icon font bytes on a first visit</text><text x="195" y="85">Same scale for both bars</text><text x="785" y="85" text-anchor="end">Original</text><text x="923" y="85" text-anchor="end">Subset</text><text x="1011" y="85" text-anchor="end">Saved</text>';
for (const [index, r] of selected.entries()) {
  const y = 125 + 66 * index;
  svg += '<text x="35" y="' + (y + 8) + '">' + names[r.id] + "</text>";
  for (const [k, x, dy, color] of [
    ["before", 785, -11, "#81929b"],
    ["after", 923, 4, "#ce5526"],
  ]) {
    svg +=
      '<rect x="195" y="' +
      (y + dy) +
      '" width="' +
      r[k] / 600 +
      '" height="14" fill="' +
      color +
      '"/><text x="' +
      x +
      '" text-anchor="end" y="' +
      (y + 8) +
      '">' +
      r[k].toLocaleString("en-US") +
      "</text>";
  }
  svg += '<text x="1011" text-anchor="end" y="' + (y + 8) + '">' + (100 - (100 * r.after) / r.before).toFixed(1) + "%</text>";
}
fs.writeFileSync(path.join(out, "bytes.svg"), svg + "</g></svg>");
