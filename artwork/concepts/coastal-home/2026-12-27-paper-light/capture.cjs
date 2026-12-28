async function tryWing(e, variant) {
  const scene = e.labScene.scene,
    name = "core_entry_leaf_laminated_glass__facade_low-iron_glass";
  const mesh = scene.getObjectByName(name);
  if (!mesh?.isMesh) throw new Error("Missing roof " + mesh?.type);
  const mat = mesh.material;
  const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  const pos = geo.attributes.position;
  const attr = pos.clone();
  const leaves = [10.724, 10.503, 10.372, 9.661],
    heights = [];
  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) + 0.115) / 1.69,
      z = pos.getZ(i),
      y = pos.getY(i);
    const q = leaves
      .map((b, k) => {
        const v = (z - (31.8 - k * 1.3)) / 0.92;
        return {
          k,
          v,
          error:
            Math.abs(y - (b + 0.17 * x + 0.095 * (1 - x * x - v * v))) +
            Math.max(0, Math.hypot(x, v) - 1),
        };
      })
      .sort((a, b) => a.error - b.error)[0];
    if (q.error > 0.003) throw new Error("Wrong panel " + q.error);
    const { v } = q;
    const h =
      Math.hypot(x, v) < 0.67
        ? 0.055 *
          (1 - Math.abs(v) / Math.sqrt(Math.max(0.01, 1 - x * x))) *
          (1 - x * x)
        : 0;
    attr.setXYZ(i, x, -v, h);
    pos.setY(i, y + h);
    heights.push(h);
  }
  geo.setAttribute("lamina", attr);
  geo.computeVertexNormals();
  geo.applyMatrix4(mesh.matrixWorld.clone().invert());
  const m = mat.clone();
  m.onBeforeCompile = (shader, renderer) => {
    mat.onBeforeCompile(shader, renderer);
    shader.vertexShader =
      "attribute vec3 lamina; varying vec2 sheet;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsheet=lamina.xy;",
      );
    shader.fragmentShader =
      "varying vec2 sheet;\n" +
      shader.fragmentShader.replace(
        "gl_FragColor = vec4(outgoingLight, clamp(glazingFresnel + 0.02, 0.0, 1.0));",
        `
    float axis = sheet.x / (1. + .105 * sheet.y);
    float period = axis * 37.0;
    float wide = max(fwidth(period),.00001);
    float line = abs(fract(period+.5)-.5);
    float fibre = max(0.,min(line+.5*wide,.029)-max(line-.5*wide,-.029))/wide;
    fibre = mix(fibre,.058,smoothstep(.38,.94,wide));
    float band = abs(fract(period/12.+.5)-.5)*12.;
    float rib = max(0.,min(band+.5*wide,.126)-max(band-.5*wide,-.126))/wide;
    float slip = max(fwidth(sheet.y),.00001);
    float seam = max(0.,min(sheet.y+.5*slip,.011)-max(sheet.y-.5*slip,-.011))/slip;
    float bronze=max(rib,seam);
    float day=0.;
    #if NUM_DIR_LIGHTS > 0
      day=smoothstep(.08,1.8,directionalLights[0].color.g);
    #endif
    float edge = smoothstep(.38,1.,length(sheet));
    vec3 haze = mix(vec3(.036,.028,.026),vec3(.84,.74,.55),day)*(.83+.17*smoothstep(-.14,.15,sheet.y));
    vec3 copper=mix(vec3(.025,.016,.006),vec3(.199,.092,.041),day);
    float glow=.16+.11*edge;
    float alpha=glazingFresnel+(1.-glazingFresnel)*glow;
    vec3 light=outgoingLight+glow*haze;
    float metal=clamp(bronze+fibre*.63,0.,1.);
    gl_FragColor=vec4(mix(light,copper,metal),mix(alpha,.97,metal));`,
      );
    if (!shader.fragmentShader.includes("float axis = sheet.x"))
      throw new Error("Shader hook missing");
  };
  m.customProgramCacheKey = () => "review-w19-" + variant;
  e.undoWing = () => {
    mesh.material = mat;
    mesh.geometry = old;
    geo.dispose();
    m.dispose();
    e.labScene.requestFrame();
  };
  const old = mesh.geometry;
  mesh.geometry = geo;
  mesh.material = m;
  e.labScene.requestFrame();
  return {
    vertices: pos.count,
    moved: heights.filter((x) => x > 0).length,
    triangles: geo.index.count / 3,
    key: mat.customProgramCacheKey(),
  };
}
// From the repository root on d5160311f, set OUT to a scratch directory outside the build.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const { chromium } = require(
  require.resolve("playwright", { paths: [process.cwd()] }),
);
const out = process.env.OUT;
(async () => {
  const browser = await chromium.launch({
    args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"],
  });
  try {
    for (const month of ["06-21", "12-11"]) {
      const page = await browser.newPage({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.clock.setFixedTime(
        new Date(
          "2026-" +
            month +
            (month === "06-21" ? "T15:00:00-07:00" : "T19:15:00-08:00"),
        ),
      );
      await page.addInitScript(() =>
        localStorage.setItem("coastal-home-visited", "1"),
      );
      await page.route(/\/livereload\.js/, (route) =>
        route.fulfill({ body: "", contentType: "text/javascript" }),
      );
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(
        (process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080") +
          "/?scene-lab=1&sound=0&look=realistic&quality=standard",
        {
          waitUntil: "domcontentloaded",
        },
      );
      await page.locator('[data-home-desk-mode="3d"]').click();
      const scene = page.locator("[data-home-desk-scene]");
      await scene.scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () =>
          document.querySelector("[data-home-desk-scene]")?.dataset
            .sceneState === "ready",
        null,
        { timeout: 165000 },
      );
      await page.locator("[data-world-fullscreen]").first().click();
      await page.waitForFunction(
        () =>
          document
            .querySelector("[data-home-desk-scene]")
            ?.labScene?.collisionGrid()?.ready,
        null,
        { timeout: 95000 },
      );
      await page.waitForTimeout(2600);
      for (const [room, minute] of month === "06-21"
        ? [
            ["tea-garden", 900],
            ["tea-garden", 1020],
            ["outside", 900],
            ["outside", 1020],
          ]
        : [
            ["tea-garden", 1155],
            ["outside", 1155],
          ]) {
        const key = room + minute;
        await page
          .locator("[data-world-time]")
          .first()
          .evaluate((control, m) => {
            control.valueAsNumber = m;
            control.dispatchEvent(new Event("input", { bubbles: true }));
          }, minute);
        const b = page
          .locator(
            room === "outside"
              ? '[data-world-room="outside"]'
              : '[data-world-destination="tea-garden"]',
          )
          .first();
        await b.evaluate((b) => b.click());
        const entry = room === "outside";
        if (entry) {
          const eye = [1.06, 9.77489362, 34.3],
            forward = [-0.30518307, -0.07342992, -0.94945845];
          const [x, y, z] = forward.map((x) => -x);
          await scene.evaluate((e, v) => e.setLabCamera(v), {
            target: eye.map((x, i) => x + forward[i]),
            yaw: Math.atan2(x, z),
            pitch: Math.atan2(y, Math.hypot(x, z)),
            radius: 1,
            fov: 70,
            free: true,
          });
        }
        await page.waitForTimeout(2600);
        const meta = await scene.evaluate((e) => {
          const a = e.getSceneEvidence(),
            sun = e.labScene.sun;
          return {
            camera: a.camera,
            target: a.target,
            fov: a.cameraFov,
            freeLook: a.freeLook,
            room: a.currentRoom,
            day: a.daylight,
            sun: {
              towardWorld: sun.position
                .clone()
                .sub(sun.target.position)
                .normalize()
                .toArray(),
              linearColor: sun.color.toArray(),
            },
          };
        });
        console.log(key, JSON.stringify(meta));
        assert.equal(meta.day.dateKey, "2026-" + month);
        assert.equal(meta.day.minute, minute);
        assert.equal(meta.fov, entry ? 70 : 76);
        const eye = entry ? [1.06, 9.77489362, 34.3] : [-7.681, 0.575, 5.36];
        assert(meta.camera.every((x, i) => Math.abs(x - eye[i]) < 0.0001));
        await page.screenshot({ path: out + "/" + key + ".png" });
        fs.writeFileSync(
          out + "/" + key + ".json",
          JSON.stringify(meta, null, 2),
        );
        if (entry) {
          console.log("Fit", await scene.evaluate(tryWing, "test"));
          await page.waitForTimeout(1400);
          await page.screenshot({ path: out + "/" + key + "-trial.png" });
          if (minute === 900) {
            for (let i = 0; i < 6; i++) {
              const a = -2.83059437 + i * 0.018,
                p = -0.07349 + i * 0.047;
              const eye = [1.06 - i * 0.032, 9.77489, 34.3 - i * 0.213],
                target = eye.map(
                  (x, j) =>
                    x +
                    [
                      Math.sin(a) * Math.cos(p),
                      Math.sin(p),
                      Math.cos(a) * Math.cos(p),
                    ][j],
                );
              await scene.evaluate((e, v) => e.setLabCamera(v), {
                target,
                yaw: a + Math.PI,
                pitch: -p,
                radius: 1,
                fov: 70,
                free: true,
              });
              await page.waitForTimeout(230);
              await page.screenshot({
                path: out + "/" + key + "-ahead-" + i + ".png",
              });
            }
          }
          await scene.evaluate((e) => e.undoWing());
        }
        if (key === "tea-garden900") {
          const pieces = await scene.evaluate((e) => {
            const list = [];
            const texture = (tex) => {
              if (!tex?.image?.data) return null;
              const { data, width, height } = tex.image;
              let bytes = "";
              for (let i = 0; i < data.length; i += 8192)
                bytes += String.fromCharCode(...data.subarray(i, i + 8192));
              return { width, height, bytes: btoa(bytes) };
            };
            e.labScene.scene.updateMatrixWorld(true);
            e.labScene.scene.traverseVisible((o) => {
              if (!o.isMesh || !o.name.startsWith("tea-garden-")) return;
              const g = o.geometry.clone().applyMatrix4(o.matrixWorld),
                m = o.material;
              list.push({
                name: o.name,
                p: Array.from(g.attributes.position.array),
                uv: Array.from(g.attributes.uv?.array ?? []),
                i: g.index
                  ? Array.from(g.index.array)
                  : Array.from(
                      { length: g.attributes.position.count },
                      (_, i) => i,
                    ),
                rgb: m.color.toArray(),
                r: m.roughness,
                map: texture(m.map),
                normal: texture(m.normalMap),
                strength: m.normalScale?.toArray(),
                ribs: texture(m.emissiveMap),
              });
              g.dispose();
            });
            return list;
          });
          console.log(
            pieces.map((o) => [
              o.name,
              o.i.length / 3,
              o.rgb.map((x) => x.toFixed(2)).join(","),
              o.map?.width,
              o.ribs?.width,
            ]),
          );
          fs.writeFileSync(out + "/parts.json", JSON.stringify(pieces));
          assert.equal(pieces.length, 19);
          assert.equal(
            pieces.reduce((n, p) => n + p.i.length / 3, 0),
            14124,
          );
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
