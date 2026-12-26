// Rebuild the comparison plates from the probe's original PNGs on Windows with ImageMagick 7.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const folder = process.argv[2];
const from = (file) => path.join(folder, file);
function sheet(name, title, captions, crop) {
  const entries = Object.entries(captions);
  const width = entries.length === 2 ? 756 : 500;
  const height = crop ? 900 : Math.round((900 * width) / 1440);
  const args = [
    "-size",
    "1560x" + (height + 134),
    "xc:#f3efe5",
    "-fill",
    "#282720",
    "-font",
    "C:/Windows/Fonts/georgia.ttf",
    "-pointsize",
    "37",
    "-annotate",
    "+20+48",
    title,
    "-font",
    "C:/Windows/Fonts/segoeui.ttf",
    "-pointsize",
    "23",
    "-fill",
    "#47443c",
  ];
  for (const [index, [file, label]] of entries.entries()) {
    const x = 20 + index * (width + (entries.length === 2 ? 8 : 10));
    args.push("-annotate", "+" + x + "+94", label, "(", from(file + ".png"));
    if (crop) args.push("-crop", width + "x900+470+0", "+repage");
    else args.push("-resize", width + "x" + height + "!");
    args.push(")", "-geometry", "+" + x + "+110", "-composite");
  }
  const dest = from(name + ".webp");
  for (const quality of [91, 85, 78, 72]) {
    execFileSync("magick", [...args, "-strip", "-quality", String(quality), dest]);
    if (fs.statSync(dest).size <= 150 * 1024) break;
  }
}
sheet("counter", "The listening room at 3:12 pm", {
  standing: "Standing in the aisle · 1.60 m",
  lowered: "Same place, lower eye · 1.20 m",
  bench: "On the bench · 1.21 m",
});
sheet("gallery", "The supper stair at 3:12 pm", { stair: "Foot of the stair", table: "Looking towards both tables from the gallery" });
sheet("beach", "The lift from the beach at 4:52 pm", { top: "Upper stop", middle: "Halfway down", bottom: "Beach stop" }, true);
sheet("threshold", "The lift from both sides", { cab: "Halfway down · 3:12 pm", approach: "From the beach path · 4:52 pm" });
