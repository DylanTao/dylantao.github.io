const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  cp = require("node:child_process");
const out = process.env.OUT || ".jekyll-cache/visual-qa/swimmer",
  label = process.argv[2] || "now";
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.route("**/frame", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>At the wave</title>" }));
    await p.route(/\/undersea\/crossing\.mjs/, (r) => {
      const f = "assets/js/home-scene/undersea/crossing.mjs";
      return r.fulfill({
        body: label === "before" ? cp.execFileSync("git", ["show", "5bb325561:" + f]) : fs.readFileSync(f),
        contentType: "text/javascript",
      });
    });
    await p.goto("http://127.0.0.1:8080/frame");
    const rows = await p.evaluate(async () => {
      const T = await import("/assets/js/three.module.min.js"),
        { createCrossing } = await import("/assets/js/home-scene/undersea/crossing.mjs");
      const r = new T.WebGLRenderer({ preserveDrawingBuffer: true }),
        s = new T.Scene(),
        crossing = createCrossing(s);
      const all = [];
      for (const [w, h, fov] of [
        [640, 400, 62],
        [390, 844, 90],
      ]) {
        r.setSize(w, h);
        const cam = new T.PerspectiveCamera(fov, w / h, 0.05, 500);
        for (const angle of [-76, -25, 0, 25, 76]) {
          cam.rotation.set((angle * Math.PI) / 180, Math.PI / 4, 0, "YXZ");
          cam.updateMatrixWorld();
          crossing.update({ submerged: false, depth: 0 }, 1.2, cam, 1, 0.7, "realistic");
          r.render(s, cam);
          all.push([w, angle, r.domElement.toDataURL()]);
        }
      }
      crossing.dispose();
      r.dispose();
      return all;
    });
    for (const [w, angle, img] of rows)
      fs.writeFileSync(path.join(out, label + "-wave-" + w + "-" + angle + ".png"), Buffer.from(img.split(",")[1], "base64"));
    if (errors.length) throw Error(JSON.stringify(errors));
    console.log(label, rows.length, "crossings");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
