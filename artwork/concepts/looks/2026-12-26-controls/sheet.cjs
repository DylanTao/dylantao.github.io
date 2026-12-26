// Run from the site root after measure.cjs. ImageMagick makes a sheet of unchanged
// browser crops. Keep the captions and measurements in the accompanying note.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs"),
  path = require("node:path");
const work = path.resolve(".jekyll-cache/visual-qa/look-controls");
const run = (...args) => execFileSync("magick", args, { cwd: work });
const cells = [],
  buttons = [];
for (const id of ["pencil", "cosmic", "paint", "thermal"]) {
  for (const t of ["light", "dark"]) {
    const home = "home-1440-" + t + "-" + id + ".png",
      guide = "guide-390-" + t + "-" + id + ".png";
    const old = path.join("before", home),
      now = path.join("accepted", home);
    const file = id + "-" + t + ".png";
    const bit = (src, box) => ["(", src, "-crop", box, "+repage", ")"];
    run(
      ...bit(old, "730x416+38+210"),
      ...bit(now, "730x416+38+210"),
      ...bit(path.join("before", guide), "390x416+0+82"),
      ...bit(path.join("accepted", guide), "390x416+0+82"),
      "+append",
      "-resize",
      "1820x",
      file
    );
    cells.push(file);
    const detail = id + "-actions-" + t + ".png";
    run(...bit(now, "564x84+38+534"), detail);
    buttons.push(detail);
  }
}
run(...cells, "-append", "-quality", "91", "lettering.webp");
run("montage", ...buttons, "-tile", "2x4", "-geometry", "+1+1", "-background", "#8a8a8a", "actions.png");
const collected = [];
for (const [folder, phase] of [
  ["before", "before"],
  ["accepted", "after"],
  ["switch0", "previous switch"],
  ["switch4", "new switch"],
  ["wide", "width check"],
]) {
  for (const file of fs.readdirSync(path.join(work, folder)).filter((f) => f.endsWith(".json"))) {
    const data = JSON.parse(fs.readFileSync(path.join(work, folder, file)));
    const height = (prefix) => data.items.find((item) => item[0].startsWith(prefix))?.[7];
    const obj = {
      phase,
      name: file.slice(0, -5),
      title: height("h1."),
      date: height("p.post-meta"),
      shift: Number(data.shift.toFixed(5)),
      overflow: data.overflow,
      errors: data.errors.length,
      small: data.small.length,
      fonts: data.fonts.filter((f) => /B612|Architects|Shantell|Barlow|Fraunces|Sketch/.test(f)),
    };
    if (phase === "after" && data.art === "realistic") {
      const prev = JSON.parse(fs.readFileSync(path.join(work, "before", file)));
      obj.sameRequests = JSON.stringify(prev.requests) === JSON.stringify(data.requests);
    }
    if (obj.errors || obj.overflow || obj.small || obj.sameRequests === false)
      console.error(obj.name, obj.errors, obj.overflow, obj.small, obj.sameRequests);
    collected.push(obj);
  }
}
fs.writeFileSync(path.join(work, "readings.json"), JSON.stringify(collected, null, 2) + "\n");
console.log(collected.length, "visits");
