// One actual Sirui model, frozen at the same typing key. Only the visitor response varies.
// Run from the repository root with the site's Docker preview on port 8080.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const tag = process.argv[2] || "after";
const out = path.resolve(".jekyll-cache/visual-qa/cel-timing");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1410, height: 1300 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route("**/figure-lab", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<style>body{margin:0;background:#f7f5ee;color:#273038}table{border-spacing:5px}th{font:600 15px system-ui;padding:6px}img{display:block;width:116px}</style><table></table>",
      })
    );
    const file = "assets/js/home-scene/character-performance.mjs";
    await page.route("**/" + file, (r) =>
      r.fulfill({
        body: tag === "before" ? execFileSync("git", ["show", "e2fc5e7ba:" + file]) : fs.readFileSync(file),
        contentType: "application/javascript",
      })
    );
    for (const dep of ["duh-portrait", "duh-looks"]) {
      const file = "assets/js/companion/" + dep + ".mjs";
      await page.route("**/" + file, (r) =>
        r.fulfill({
          body: tag === "before" ? execFileSync("git", ["show", "e2fc5e7ba:" + file]) : fs.readFileSync(file),
          contentType: "application/javascript",
        })
      );
    }
    await page.goto("http://127.0.0.1:8080/figure-lab");
    const records = await page.evaluate(async () => {
      const T = await import("/assets/js/three.module.min.js");
      const { createCharacterPerformance } = await import("/assets/js/home-scene/character-performance.mjs");
      const { createModelLoader } = await import("/assets/js/home-scene/model-loader.mjs");
      const { loader, decoder } = createModelLoader();
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      const gl = renderer.getContext(),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      const backend = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      renderer.setSize(208, 208);
      const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(33, 1, 0.01, 10);
      scene.background = new T.Color(0xe8e6dd);
      const key = new T.DirectionalLight(0xfff3e4, 2.1);
      key.position.set(-2, 4, 3);
      scene.add(new T.HemisphereLight(0xf1f6ff, 0xffdfc7, 2.15), key);
      const gltf = await loader.loadAsync("/assets/models/home/sirui-ghibli.glb");
      const actor = gltf.scene;
      scene.add(actor);
      const mixer = new T.AnimationMixer(actor);
      mixer.clipAction(gltf.animations.find((c) => c.name === "typing")).play();
      mixer.setTime(0.7);
      actor.updateMatrixWorld(true);
      const head = actor.getObjectByName("Head");
      const eyes = head.children.filter((c) => c.name.startsWith("Eye"));
      if (eyes.length !== 2) throw Error("Missing eye joints");
      const center = eyes.reduce((v, b) => v.add(b.getWorldPosition(new T.Vector3())), new T.Vector3()).multiplyScalar(0.5);
      const orient = head.getWorldQuaternion(new T.Quaternion());
      camera.position.copy(center).add(new T.Vector3(0, 0, 0.82).applyQuaternion(orient));
      camera.quaternion.copy(orient);
      const table = document.querySelector("table"),
        frames = [5, 15, 20, 25, 30, 35, 45, 65, 85, 105];
      const row = table.insertRow();
      row.innerHTML = "<th>Typing</th>" + frames.map((f) => "<th>" + (f / 60).toFixed(2) + " s</th>").join("");
      const samples = {};
      for (const [id, name] of Object.entries({
        realistic: "Photoreal",
        cosmic: "Cosmic cel",
        "field-guide": "Field notes",
        silkscreen: "Silkscreen",
        pencil: "Graphite noir",
        paint: "Brushwork",
        thermal: "Thermal print",
      })) {
        const perf = createCharacterPerformance(actor, "ghibli");
        const tr = table.insertRow();
        tr.innerHTML = "<th>" + name + "</th>";
        if (!perf.notice(0.75, 0.1, camera, id)) throw Error("No invitation");
        samples[id] = [];
        for (let f = 0; f <= frames.at(-1); f++) {
          perf.restore();
          perf.update(f ? 1 / 60 : 0, { active: true, clip: "typing" });
          if (!frames.includes(f)) continue;
          renderer.render(scene, camera);
          const img = new Image();
          img.src = renderer.domElement.toDataURL();
          await img.decode();
          tr.insertCell().append(img);
          const { phase, head, eye, blink } = perf.evidence();
          samples[id].push({ frame: f, phase, head, eye, blink });
        }
        perf.dispose();
      }
      const { createDuhPortrait } = await import("/assets/js/companion/duh-portrait.mjs");
      const { duhLook } = await import("/assets/js/companion/duh-looks.mjs");
      const { planDuhTrip, sampleDuhTrip } = await import("/assets/js/companion/duh-travel.mjs");
      const roll = planDuhTrip({ x: 0, y: 0 }, { x: 110, y: 0 });
      const contacts = [];
      for (const mode of ["noon", "evening"]) {
        const canvas = document.createElement("canvas"),
          duh = createDuhPortrait(canvas, { scale: 2 });
        const tr = table.insertRow();
        tr.style.background = mode === "noon" ? "#faf8f0" : "#0e1620";
        tr.innerHTML = "<th style='color:#818284'>Roll</th>";
        let prev = 0;
        for (let i = 0; i <= 45; i++) {
          const sample = sampleDuhTrip(roll, roll.lead + roll.windup + i / 60);
          const speed = (sample.x - prev) * 60;
          duh.draw({
            turn: sample.turn,
            rolling: !sample.done,
            squash: sample.squash,
            grounded: false,
            look: duhLook("cosmic", mode),
            velocity: [speed, 0],
            dt: 1 / 60,
          });
          prev = sample.x;
          if (i % 5) continue;
          const img = new Image();
          img.src = canvas.toDataURL();
          await img.decode();
          tr.insertCell().append(img);
          contacts.push({ i, speed, contact: duh.contact() });
        }
      }
      renderer.dispose();
      decoder.dispose();
      return { backend, samples, contacts };
    });
    await page.locator("table").screenshot({ path: path.join(out, tag + ".png") });
    fs.writeFileSync(path.join(out, tag + ".json"), JSON.stringify({ ...records, errors }, null, 2));
    console.log(tag, records.backend, errors);
    if (errors.length) throw Error("Browser errors");
  } finally {
    await browser.close();
  }
})();
