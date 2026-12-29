// Feed the recorded browser previews, not benchmark measurements, into Playwright's optional VP9 encoder.
const { spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const out = process.env.OUT;
const frames = Array.from({ length: 49 }, (_, i) => readFileSync(join(out, "1280-gl-motion-" + String(i).padStart(2, "0") + ".jpg")));
const encode = spawnSync(
  process.env.FFMPEG || "ffmpeg",
  [
    "-hide_banner",
    "-loglevel",
    "error",
    "-f",
    "image2pipe",
    "-framerate",
    "24",
    "-vcodec",
    "mjpeg",
    "-i",
    "pipe:0",
    "-an",
    "-c:v",
    "libvpx-vp9",
    "-threads",
    "4",
    "-row-mt",
    "1",
    "-deadline",
    "realtime",
    "-cpu-used",
    "5",
    "-pix_fmt",
    "yuv420p",
    "-b:v",
    "0",
    "-crf",
    "28",
    "-n",
    join(out, "moving.webm"),
  ],
  { input: Buffer.concat(frames), stdio: ["pipe", "inherit", "inherit"] }
);
if (encode.error) throw encode.error;
process.exitCode = encode.status || 0;
