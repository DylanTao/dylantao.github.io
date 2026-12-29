import test from "node:test";
import assert from "node:assert/strict";
import { chromium, webkit } from "@playwright/test";

// Opt-in native GPU proof. Run only on the coordinator's owned preview/GPU:
// COASTAL_BASE_URL=http://127.0.0.1:8080 node --test test/coastal-transport-rendering.test.mjs
// COASTAL_BROWSER=webkit selects the second engine. A skipped run is not proof.
const baseURL = process.env.COASTAL_BASE_URL?.replace(/\/$/, "");
let browser;
if (baseURL) {
  test.before(async () => {
    const engine = process.env.COASTAL_BROWSER === "webkit" ? webkit : chromium;
    browser = await engine.launch(
      engine === chromium && process.platform === "win32" ? { args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] } : {}
    );
  });
  test.after(async () => browser?.close());
}

async function fixturePage() {
  const page = await browser.newPage({ viewport: { width: 360, height: 300 } }),
    errors = [],
    fixtureURL = `${baseURL}/__coastal_transport_test__`;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  // Adopt the preview origin for module imports without loading homepage
  // scripts, native assets or another WebGL scene. This route is test-local.
  await page.route(fixtureURL, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html>" }));
  await page.goto(fixtureURL, { waitUntil: "domcontentloaded" });
  await page.setContent('<!doctype html><meta charset="utf-8"><title>Native transport fixture</title><body></body>');
  await page.evaluate(async (origin) => {
    const THREE = await import(`${origin}/assets/js/three.module.min.js`);
    window.transportThree = THREE;
    window.transportRenderer = (size) => {
      const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
      renderer.setPixelRatio(1);
      renderer.setSize(size, size);
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0, 1);
      renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
        throw new Error(`Native shader failed: ${gl.getProgramInfoLog(program)}\n${gl.getShaderInfoLog(vertex)}\n${gl.getShaderInfoLog(fragment)}`);
      };
      if (!renderer.capabilities.isWebGL2) throw new Error("The production transport fixture requires the room's WebGL2 capability.");
      document.body.append(renderer.domElement);
      return renderer;
    };
    window.transportTarget = (width, height = width) => {
      const target = new THREE.WebGLRenderTarget(width, height, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat });
      target.texture.colorSpace = THREE.LinearSRGBColorSpace;
      return target;
    };
    window.transportRead = (renderer, target, scene, camera) => {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const pixels = new Uint8Array(target.width * target.height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
      const error = renderer.getContext().getError();
      if (error !== renderer.getContext().NO_ERROR) throw new Error(`Native WebGL error ${error}`);
      return pixels;
    };
  }, baseURL);
  return { page, errors };
}

test("The cliff shades the shallow bed once and the water column at the wave", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const samples = await page.evaluate(async (origin) => {
      const { seaOpticsGLSL, seawaterIOPs, shallowReflectance, aboveSurface } = await import(`${origin}/assets/js/home-scene/sea-optics.mjs`);
      const T = window.transportThree;
      const renderer = window.transportRenderer(4);
      const target = window.transportTarget(4);
      const material = new T.ShaderMaterial({
        vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `
          float oceanWindLocal = 0.;
          vec2 oceanTurn(vec2 d){return d;}
          ${seaOpticsGLSL()}
          void main(){
            // Either ray can be in shadow independently of the other.
            float wave=gl_FragCoord.x<2.?1.:.2;
            float entry=mod(gl_FragCoord.x,2.)<1.?1.:.2;
            float depth=gl_FragCoord.y<1.?.18:gl_FragCoord.y<2.?1.8:5.;
            vec3 rho=gl_FragCoord.y<3.?vec3(.57):vec3(0.);
            vec3 water;
            vec3 full=seaReflectance(depth,rho,.91,.85,vec3(entry),0.,water);
            vec3 leaving=seaLeavingRadiance(full,water,vec3(wave),vec3(1.-wave));
            // Independently exercise the shoreline blend in the spare channel.
            float d=gl_FragCoord.y<1.?.008:gl_FragCoord.y<2.?.084:gl_FragCoord.y<3.?.16:1.;
            float surf=gl_FragCoord.x<3.?1.:0.;
            float rock=gl_FragCoord.x<1.?0.:gl_FragCoord.x<2.?.5:gl_FragCoord.x<3.?1.:0.;
            gl_FragColor=vec4(leaving*6.,seaWetSandWeight(d,surf,rock));
          }`,
        toneMapped: false,
      });
      const geometry = new T.PlaneGeometry(2, 2);
      const plane = new T.Mesh(geometry, material);
      const bytes = window.transportRead(renderer, target, plane, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
      const { u, kappa } = seawaterIOPs();
      const rows = [];
      for (const [y, depth] of [0.18, 1.8, 5, 5].entries()) {
        for (let x = 0; x < 4; x++)
          for (let i = 0; i < 3; i++) {
            const rho = y === 3 ? 0 : 0.57,
              wave = x < 2 ? 1 : 0.2,
              light = x % 2 ? 0.2 : 1;
            const at = (albedo) =>
              aboveSurface(shallowReflectance({ u: u[i], kappa: kappa[i], depth, rho: albedo, light, cosSun: 0.91, cosView: 0.85 }));
            const column = at(0),
              bed = at(rho) - column;
            rows.push([bytes[4 * (4 * y + x) + i], Math.round(255 * 6 * (bed + column * wave))]);
          }
      }
      for (const item of [geometry, material, target, renderer]) item.dispose();
      return { rows, film: Array.from(bytes.filter((_, index) => index % 4 === 3)) };
    }, baseURL);
    assert.deepEqual(errors, []);
    assert.equal(samples.rows.length, 48);
    for (const [actual, expected] of samples.rows) assert.ok(Math.abs(actual - expected) <= 1, `read ${actual} instead of ${expected}`);
    // Sand, half rock, solid rock and offshore at the edge, halfway, 16 cm and 1 m.
    assert.deepEqual(samples.film, [204, 102, 0, 0, 102, 51, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  } finally {
    await page.close();
  }
});

test("Thermal print separates a near silhouette from the water without moving the thermometer", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const sample = await page.evaluate(async (origin) => {
      const { createThermalDrawing, createThermalMeter } = await import(`${origin}/assets/js/home-scene/deferred/thermal-world.mjs`);
      const T = window.transportThree;
      const side = 32,
        mid = side / 2,
        near = 0.05,
        far = 200;
      const renderer = window.transportRenderer(side);
      const target = window.transportTarget(side);
      const bytes = new Uint8Array(side * side * 4);
      const values = new Float32Array(side * side);
      const depth = new T.DataTexture(values, side, side, T.RedFormat, T.FloatType);
      const water = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      water.needsUpdate = true;
      const uniforms = {
        printCamera: { value: new T.Vector4(near, far, 1, 0.02) },
        printWorld: { value: new T.Matrix4().makeTranslation(0, -10, -46) },
        printResolution: { value: new T.Vector2(side, side) },
        printSubmerged: { value: true },
        printOverWater: { value: false },
        printSea: { value: new T.Vector4(-7.35, 1, 0, 1) },
        thermalSpan: { value: new T.Vector4(14.6, 1 / 6.36, 0, 0) },
        thermalUnproject: { value: new T.Vector2(0.32, 0.32) },
        thermalShade: { value: new T.Vector4(0, 0, 0, 0) },
        tStructure: { value: water },
        tAlbedo: { value: water },
        tDepth: { value: depth },
      };
      const view = createThermalDrawing(uniforms);
      const meter = createThermalMeter(uniforms, { width: 4, height: 4 });
      // Same water, lens, dot screen and spot for each reading. Only the
      // projected depth of one vertical strip changes as a fish passes.
      function frame(distance, slope = 0) {
        for (let y = 0; y < side; y++)
          for (let x = 0; x < side; x++) {
            const z = slope ? 1 / (0.4 - slope * (x - mid)) : x >= mid && x < mid + 4 ? distance : far;
            values[y * side + x] = (far * (1 - near / z)) / (far - near);
          }
        depth.needsUpdate = true;
        renderer.setRenderTarget(target);
        view.render(renderer);
        renderer.readRenderTargetPixels(target, 0, 0, side, side, bytes);
        const luma = Array.from({ length: side }, (_, x) => {
          const at = (mid * side + x) * 4;
          return Math.round(0.2126 * bytes[at] + 0.7152 * bytes[at + 1] + 0.0722 * bytes[at + 2]);
        });
        const spot = meter.at(renderer, (mid + 0.5) / side, (mid + 0.5) / side);
        const temperatures = meter.measure(renderer, { still: true });
        return { luma, spot, temperatures };
      }
      const results = { empty: frame(far), close: frame(3), distant: frame(16), ramp: frame(0, 0.021) };
      uniforms.printSubmerged.value = false;
      results.dry = frame(far);
      results.dryNear = frame(3);
      for (const item of [view, meter, water, depth, target, renderer]) item.dispose();
      return results;
    }, baseURL);
    assert.deepEqual(errors, []);
    const { empty, close, distant, ramp, dry, dryNear } = sample;
    assert.ok(close.spot > 17.47 && close.spot < 18.13);
    for (const frame of [close, distant, ramp]) {
      assert.equal(frame.spot, empty.spot);
      assert.deepEqual(frame.temperatures, empty.temperatures);
    }
    assert.deepEqual(dryNear, dry);
    assert.deepEqual(distant.luma, empty.luma);
    assert.deepEqual(ramp.luma.slice(2, -2), empty.luma.slice(2, -2));
    const change = close.luma.map((v, i) => v - empty.luma[i]);
    assert.ok(change[15] * change[16] < 0 && Math.abs(change[16] - change[15]) > 48, JSON.stringify(change));
    assert.ok(change[19] * change[20] < 0 && Math.abs(change[19] - change[20]) > 48, JSON.stringify(change));
    assert.equal(change[17], 0);
    assert.equal(change[18], 0);
  } finally {
    await page.close();
  }
});

test("Field notes softens fine bevels and shadows but keeps silhouettes and seams", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const samples = await page.evaluate(async (origin) => {
      const { createFieldGuideDrawing } = await import(`${origin}/assets/js/home-scene/field-guide.mjs`);
      const T = window.transportThree;
      const size = 16;
      const renderer = window.transportRenderer(size);
      const target = window.transportTarget(size);
      const data = new Float32Array(size * size * 4);
      const structure = new T.DataTexture(data, size, size, T.RGBAFormat, T.FloatType);
      const stone = new T.DataTexture(new Uint8Array([200, 193, 182, 0]), 1, 1);
      stone.needsUpdate = true;
      const camera = new T.Vector4(0.05, 200, 1, 0.001);
      const drawing = createFieldGuideDrawing({
        tStructure: { value: structure },
        tDiffuse: { value: stone },
        tAlbedo: { value: stone },
        printCamera: { value: camera },
        printWorld: { value: new T.Matrix4().makeRotationX(-Math.PI / 4) },
        printResolution: { value: new T.Vector2(size, size) },
        printDay: { value: new T.Vector4(1, 0, 0, 0) },
        printSea: { value: new T.Vector4() },
        printSubmerged: { value: false },
      });
      // A 45 degree view onto stone. Change only the right-hand neighbour
      // of the measured pixel so the paper grain stays exactly the same.
      const sample = (depth, kind) => {
        const flat = [0, Math.SQRT1_2, 1, depth];
        for (let i = 0; i < data.length; i += 4) data.set(flat, i);
        const index = (8 * size + 9) * 4;
        if (kind === "fold") data[index + 1] *= -1;
        if (kind === "edge") data[index + 3] += 1;
        if (kind === "seam") data[index + 2] += 1;
        structure.needsUpdate = true;
        renderer.setRenderTarget(target);
        drawing.render(renderer, 1);
        const colour = new Uint8Array(4);
        renderer.readRenderTargetPixels(target, 8, 8, 1, 1, colour);
        return colour[0];
      };
      const result = {
        near: sample(2),
        nearFold: sample(2, "fold"),
        far: sample(12),
        farFold: sample(12, "fold"),
        edge: sample(12, "edge"),
        seam: sample(12, "seam"),
      };
      // The structure pass packs eight sun samples into the five low bits.
      // Hold stone, grain and camera fixed as a leaf shadow crosses the pixel.
      result.coverage = Array.from({ length: 9 }, (_, taps) => {
        stone.image.data[3] = 32 + Math.round((taps * 31) / 8);
        stone.needsUpdate = true;
        return sample(4);
      });
      drawing.dispose();
      for (const item of [structure, stone, target, renderer]) item.dispose();
      return result;
    }, baseURL);
    assert.deepEqual(errors, []);
    assert.ok(samples.near - samples.nearFold > 20, JSON.stringify(samples));
    const trace = samples.far - samples.farFold;
    assert.ok(trace > 0 && trace < 0.4 * (samples.near - samples.nearFold), JSON.stringify(samples));
    assert.ok(samples.far - samples.seam > 20 && samples.edge < samples.seam, JSON.stringify(samples));
    const { coverage } = samples;
    const contrast = coverage.at(-1) - coverage[0];
    assert.ok(contrast >= 16, JSON.stringify(samples));
    for (let i = 1; i < coverage.length; i++) {
      const step = coverage[i] - coverage[i - 1];
      assert.ok(step >= 0 && step < 0.5 * contrast, JSON.stringify(samples));
    }
  } finally {
    await page.close();
  }
});

test("Pencil catches passing shade on pale outdoor stone and leaves the indoor paper alone", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const samples = await page.evaluate(async (origin) => {
      const { createPencilDrawing } = await import(`${origin}/assets/js/home-scene/pencil-world.mjs`);
      const T = window.transportThree;
      const size = 16;
      const renderer = window.transportRenderer(size);
      const target = window.transportTarget(size);
      const structure = new T.DataTexture(new Float32Array([0, Math.SQRT1_2, 1, 4]), 1, 1, T.RGBAFormat, T.FloatType);
      const stone = new T.DataTexture(new Uint8Array([232, 225, 216, 0]), 1, 1);
      structure.needsUpdate = true;
      const sun = new T.Vector4(0, 1, 0, 0);
      const sea = new T.Vector4();
      const tStructure = { value: structure };
      const drawing = createPencilDrawing({
        tStructure,
        tDiffuse: { value: stone },
        tAlbedo: { value: stone },
        printCamera: { value: new T.Vector4(0.05, 200, 1, 0.001) },
        printWorld: { value: new T.Matrix4().makeRotationX(-Math.PI / 4) },
        printResolution: { value: new T.Vector2(size, size) },
        printDay: { value: new T.Vector4(1, 0, 0, 0) },
        printSunDir: { value: sun },
        printSea: { value: sea },
        printWave: { value: 0 },
      });
      // Only bit five (open sky) and the low five sun bits vary at this one point.
      const sample = (flags) => {
        stone.image.data[3] = flags;
        stone.needsUpdate = true;
        renderer.setRenderTarget(target);
        drawing.render(renderer);
        const pixel = new Uint8Array(4);
        renderer.readRenderTargetPixels(target, 8, 8, 1, 1, pixel);
        return pixel[0];
      };
      const result = { inside: sample(0), shaded: sample(32), half: sample(48), open: sample(63) };
      sun.y = -1;
      result.afterDark = sample(32);
      // The same pale material at the toe of a cliff. Roll the top into
      // a seaward face, then turn the sun without changing the albedo.
      sun.set(0, 1, 0, 0);
      sea.set(-4, 0, 0, 1);
      result.flat = sample(63);
      structure.image.data[1] = -Math.SQRT1_2;
      structure.needsUpdate = true;
      result.side = sample(63);
      result.insideWall = sample(31);
      sun.set(0, 0.28, 0.96, 0);
      result.facing = sample(63);
      sun.set(0, -1, 0, 0);
      result.nightWall = sample(63);
      sun.set(0, 1, 0, 0);
      sea.x = -15;
      result.highWall = sample(63);
      structure.image.data[3] = 40;
      structure.needsUpdate = true;
      sea.x = -30;
      result.horizon = sample(63);

      // Approach the centre pixel first at a corner, then across the
      // whole of one side. Both diagonals should lay the same light stroke.
      const field = new Float32Array(size * size * 4);
      for (let i = 0; i < field.length; i += 4) field.set([0, Math.SQRT1_2, 1, 4], i);
      const patch = new T.DataTexture(field, size, size, T.RGBAFormat, T.FloatType);
      tStructure.value = patch;
      const boundary = (points) => {
        for (const [x, y] of points) field[4 * ((8 + y) * size + 8 + x) + 3] = 5;
        patch.needsUpdate = true;
        const value = sample(63);
        for (const [x, y] of points) field[4 * ((8 + y) * size + 8 + x) + 3] = 4;
        return value;
      };
      result.paper = boundary([]);
      result.left = boundary([[-1, 1]]);
      result.right = boundary([[1, 1]]);
      result.vertical = boundary([
        [1, -1],
        [1, 0],
        [1, 1],
      ]);
      result.horizontal = boundary([
        [-1, 1],
        [0, 1],
        [1, 1],
      ]);
      patch.dispose();
      drawing.dispose();
      for (const item of [structure, stone, target, renderer]) item.dispose();
      return result;
    }, baseURL);
    assert.deepEqual(errors, []);
    assert.ok(samples.shaded + 6 < samples.half && samples.half + 6 < samples.open, JSON.stringify(samples));
    assert.equal(samples.inside, samples.open);
    assert.equal(samples.afterDark, samples.inside);
    assert.equal(samples.flat, samples.open);
    assert.ok(samples.side + 16 < samples.facing, JSON.stringify(samples));
    assert.equal(samples.insideWall, samples.open);
    assert.equal(samples.nightWall, samples.open);
    assert.equal(samples.highWall, samples.open);
    assert.equal(samples.horizon, samples.open);
    assert.equal(samples.left, samples.right);
    assert.equal(samples.vertical, samples.horizontal);
    assert.ok(samples.vertical + 5 < samples.left && samples.left + 2 < samples.paper, JSON.stringify(samples));
  } finally {
    await page.close();
  }
});

test("a Brushwork stroke yields to the pool only when its sightline crosses the water", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const result = await page.evaluate(async (origin) => {
      const { FIELD_GLSL } = await import(`${origin}/assets/js/home-scene/print-look.mjs`);
      const T = window.transportThree;
      const renderer = window.transportRenderer(4);
      const target = window.transportTarget(1);
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera();
      const geometry = new T.PlaneGeometry(2, 2);
      const level = new T.Vector4(0, 0, 0, 1);
      const point = new T.Vector3();
      const material = new T.ShaderMaterial({
        uniforms: { level: { value: level }, point: { value: point } },
        vertexShader: `
          uniform vec4 level;
          uniform vec3 point;
          varying float covered;
          ${FIELD_GLSL.slice(FIELD_GLSL.indexOf("bool underWater("), FIELD_GLSL.indexOf("bool underPool("))}
          void main() {
            covered = underWater(point, level, vec4(-1.,-1.,1.,1.)) ? 1. : 0.;
            gl_Position = vec4(position.xy,0.,1.);
          }`,
        fragmentShader: "varying float covered; void main() { gl_FragColor = vec4(covered,1.,0.,1.); }",
      });
      const quad = new T.Mesh(geometry, material);
      quad.frustumCulled = false;
      scene.add(quad);
      function stroke(eye, centre, enabled = true) {
        camera.position.fromArray(eye);
        point.fromArray(centre);
        level.w = Number(enabled);
        const [red, green] = window.transportRead(renderer, target, scene, camera);
        if (green !== 255) throw new Error("Missing stroke sample");
        return red;
      }
      const samples = {
        floor: stroke([0, 1, 0], [0, -1, 0]),
        farWall: stroke([-2, 1, 0], [2, -1, 0]),
        besidePool: stroke([0, 1, 3], [0, -1, 0]),
        rail: stroke([0, 1, 0], [0, 0.3, 0]),
        below: stroke([0, -0.3, 0], [0, -1, 0]),
        absent: stroke([0, 1, 0], [0, -1, 0], false),
      };
      geometry.dispose();
      material.dispose();
      target.dispose();
      renderer.dispose();
      return samples;
    }, baseURL);
    assert.deepEqual(result, { floor: 255, farWall: 255, besidePool: 0, rail: 0, below: 0, absent: 0 });
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test("Silkscreen separates nearby hands and clothing while a far figure stays in silhouette", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const result = await page.evaluate(async (origin) => {
      const { createSilkscreenDrawing, silkInksAt } = await import(`${origin}/assets/js/home-scene/silkscreen-world.mjs`);
      const T = window.transportThree,
        size = 96,
        renderer = window.transportRenderer(size),
        target = window.transportTarget(size);
      const texel = (rgba) => {
        const map = new T.DataTexture(new Float32Array(rgba), 1, 1, T.RGBAFormat, T.FloatType);
        map.needsUpdate = true;
        return { value: map };
      };
      // Single opaque figure texel in the structure and albedo formats from print-look.
      // Copper hands and cool sleeves receive the same weak light indoors.
      const structure = texel([0, 0, 1, 2]),
        coat = texel([0, 0, 0, 128 / 255]),
        light = texel([0, 0, 0, 1]);
      const day = { value: new T.Vector4() },
        night = { value: 0 };
      const sheet = createSilkscreenDrawing({
        tStructure: structure,
        tAlbedo: coat,
        tDiffuse: light,
        printWorld: { value: new T.Matrix4() },
        printResolution: { value: new T.Vector2(size, size) },
        printCamera: { value: new T.Vector4(0, 0, 1, 0.01) },
        printSea: { value: new T.Vector4(0, 0, 0, 0) },
        printDay: day,
        printNight: night,
        printWave: { value: 0 },
        printHorizon: { value: new T.Vector3() },
        printDive: { value: 0 },
      });
      renderer.setRenderTarget(target);
      const patch = new Uint8Array(32 * 32 * 4);
      function plate(rgb, depth, dark = false, lamp = 0) {
        day.value.x = dark ? 0 : 1;
        night.value = dark ? 1 : 0;
        const minute = dark ? 60 : 885;
        sheet.setHour(minute);
        const { inks } = silkInksAt(minute);
        structure.value.image.data[3] = depth;
        coat.value.image.data.set(rgb.map(Math.sqrt));
        light.value.image.data.fill(lamp, 0, 3);
        for (const t of [structure, coat, light]) t.value.needsUpdate = true;
        sheet.render(renderer);
        renderer.readRenderTargetPixels(target, 32, 32, 32, 32, patch);
        // Leave room for the dry paper flecks in the actual shader.
        return inks.findIndex((ink) => {
          let n = 0;
          for (let p = 0; p < patch.length; p += 4) if (ink.every((v, i) => Math.abs(patch[p + i] - 255 * v) <= 1)) n++;
          return n > 0.85 * 32 * 32;
        });
      }
      const skin = [0.72, 0.48, 0.31];
      const checks = {
        hand: plate(skin, 2),
        sleeve: plate([0.024, 0.03, 0.029], 2),
        hair: plate([0.019, 0.012, 0.007], 2),
        far: plate(skin, 8),
        night: plate(skin, 2, true),
        lit: plate(skin, 2, true, 0.12),
        distantLamp: plate(skin, 8, true, 0.12),
      };
      for (const t of [structure, coat, light]) t.value.dispose();
      target.dispose();
      sheet.dispose();
      renderer.dispose();
      return checks;
    }, baseURL);
    assert.deepEqual(errors, []);
    assert.deepEqual(result, { hand: 0, sleeve: 3, hair: 4, far: 4, night: 4, lit: 0, distantLamp: 4 });
  } finally {
    await page.close();
  }
});

test("the glow survives resizing without allocating depth on its scratch targets", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const frames = await page.evaluate(async (origin) => {
      const T = window.transportThree;
      const { createFinish } = await import(`${origin}/assets/js/home-scene/realism.mjs`);
      const { UnrealBloomPass } = await import(`${origin}/assets/js/vendor/three-r164/postprocessing/UnrealBloomPass.js`);
      const renderer = window.transportRenderer(128);
      const gl = renderer.getContext();
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 4);
      camera.position.z = 1;
      const lamp = new T.Mesh(new T.PlaneGeometry(0.25, 0.25), new T.MeshBasicMaterial({ color: new T.Color(8, 4, 1) }));
      scene.add(lamp);
      const results = [];
      let targets;
      class Probe extends UnrealBloomPass {
        render(active, write, read, ...rest) {
          super.render(active, write, read, ...rest);
          targets = [this.renderTargetBright, ...this.renderTargetsHorizontal, ...this.renderTargetsVertical];
        }
      }
      for (const enabled of [true, false]) {
        const bloom = enabled ? { Pass: Probe, threshold: 1.6, radius: 0.42, strength: 0.28 } : null;
        const finish = createFinish(renderer, scene, camera, { bloom });
        for (const [size, samples] of [
          [128, 0],
          [93, 2],
        ]) {
          renderer.setSize(size, size);
          finish.setDetail({ samples });
          finish.resize(size, size);
          targets = [];
          finish.render(camera, true);
          const pixel = new Uint8Array(4);
          // Outside the lamp's silhouette, only the bloom pass can light this pixel.
          gl.readPixels(Math.floor(size * 0.6), Math.floor(size * 0.5), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          for (const target of targets) {
            renderer.setRenderTarget(target);
            if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Incomplete bloom target");
            const type = gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
            if (type !== gl.NONE) throw new Error("Unexpected depth on " + target.texture.name);
          }
          renderer.setRenderTarget(null);
          if (gl.getError()) throw new Error("Bloom readback failed");
          results.push([targets.length, pixel[0] > 0]);
        }
        finish.dispose();
      }
      lamp.geometry.dispose();
      lamp.material.dispose();
      renderer.dispose();
      return results;
    }, baseURL);
    assert.deepEqual(errors, []);
    assert.deepEqual(frames, [
      [11, true],
      [11, true],
      [0, false],
      [0, false],
    ]);
  } finally {
    await page.close();
  }
});

test("contact visibility preserves filtered samples without scratch depth", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    await page.evaluate(async (origin) => {
      const T = window.transportThree;
      const { createFinish } = await import(`${origin}/assets/js/home-scene/realism.mjs`);
      const renderer = window.transportRenderer(128);
      const gl = renderer.getContext();
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(45, 1, 0.05, 6);
      camera.position.set(0.8, 0.4, 1.5);
      camera.lookAt(0, 0, 0);
      const white = new T.MeshBasicMaterial();
      const wall = new T.Mesh(new T.PlaneGeometry(4, 4), white);
      const block = new T.Mesh(new T.BoxGeometry(0.6, 0.6, 0.3), white);
      block.position.z = 0.15;
      scene.add(wall, block);
      // Resample off the texel centers, as the higher-resolution beauty pass does.
      const sample = new T.ShaderMaterial({
        uniforms: { layer: { value: null } },
        vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: "varying vec2 p;uniform sampler2D layer;void main(){gl_FragColor=vec4(vec3(texture2D(layer,p).r),1.);}",
      });
      const quad = new T.Mesh(new T.PlaneGeometry(2, 2), sample);
      const readback = window.transportTarget(113);
      const has = renderer.extensions.has;
      const bind = renderer.setRenderTarget.bind(renderer);
      const reference = [];
      for (const fallback of [true, false]) {
        // Exercise the RGBA path even on drivers that support single-channel rendering.
        if (fallback) renderer.extensions.has = (name) => name !== "EXT_color_buffer_float" && has(name);
        const finish = createFinish(renderer, scene, camera);
        renderer.extensions.has = has;
        finish.setDetail({ samples: 0, contactLongSide: 64 });
        finish.resize(128, 128);
        const uniforms = finish.programWarmup.passes[1].material.uniforms;
        const layers = [uniforms.tDiffuse.value, finish.contactLighting.contactTexture.value];
        const green = !fallback && has("EXT_color_buffer_float") ? 0 : 16;
        const seen = new Set();
        renderer.setRenderTarget = (target, ...args) => {
          bind(target, ...args);
          if (!layers.includes(target?.texture) && target?.texture !== uniforms.tNormal.value) return;
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Incomplete contact pass");
          const depth = gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);
          if (target.texture === uniforms.tNormal.value) {
            if (depth !== gl.TEXTURE) throw new Error("Lost scene depth");
          } else {
            const bits = (key) => gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, key);
            if (depth !== gl.NONE || bits(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE) !== 16 || bits(gl.FRAMEBUFFER_ATTACHMENT_GREEN_SIZE) !== green)
              throw new Error("Unexpected contact allocation");
          }
          seen.add(target);
        };
        finish.render(camera, false);
        renderer.setRenderTarget = bind;
        if (seen.size !== 3) throw new Error("Missing contact pass");
        for (const [index, layer] of layers.entries()) {
          if (layer.minFilter !== T.LinearFilter || layer.magFilter !== T.LinearFilter) throw new Error("Lost linear filtering");
          sample.uniforms.layer.value = layer;
          const pixels = window.transportRead(renderer, readback, quad, camera);
          if (!pixels.some((value, i) => i % 4 === 0 && value < 245) || !pixels.some((value, i) => i % 4 === 0 && value > 250))
            throw new Error("Missing contact or clear area");
          if (fallback) reference.push(pixels);
          else if (pixels.some((value, i) => value !== reference[index][i])) throw new Error("Contact visibility changed");
        }
        bind(null);
        finish.dispose();
      }
      for (const item of [white, wall.geometry, block.geometry, readback, quad.geometry, sample, renderer]) item.dispose();
    }, baseURL);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test("indoor dust stops at the glass or nearer geometry and integrates shadowed segments", { skip: !baseURL, timeout: 45000 }, async () => {
  const { page, errors } = await fixturePage();
  try {
    const cases = await page.evaluate(async (origin) => {
      const THREE = window.transportThree,
        { createHaze, INDOOR_DUST } = await import(`${origin}/assets/js/home-scene/haze.mjs`),
        renderer = window.transportRenderer(16),
        target = window.transportTarget(16),
        scene = new THREE.Scene(),
        camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4),
        haze = createHaze({ uniforms: { atmoHaze: { value: new THREE.Vector4(1 / 1400, 30, 0, 0) } } }, scene, new THREE.DirectionalLight()),
        material = haze.programWarmup[1].material,
        uniforms = material.uniforms,
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material),
        depth = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1),
        shadow = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      camera.position.z = 1;
      scene.add(mesh);
      uniforms.hazeResolution.value.set(16, 16);
      uniforms.hazeDust.value = INDOOR_DUST;
      uniforms.tDepth.value = depth;
      uniforms.hazeShadowMap.value = shadow;
      shadow.needsUpdate = true;
      // Every pixel looks down the same -Z ray with a different screen-space sample offset.
      // The synthetic projection lets a finite depth terminate at an exact metric distance.
      function sample(name, eye, distance, { stop, steps = 18, shade = false, disabled = false } = {}) {
        uniforms.hazeDust.value = disabled ? 0 : INDOOR_DUST;
        uniforms.hazeCameraWorld.value.makeTranslation(...eye);
        uniforms.hazeProjectionInverse.value.makeScale(0, 0, 0).setPosition(0, 0, -(stop ?? 1));
        uniforms.hazeMarch.value.set(285, steps, 0, 0);
        depth.image.data[0] = stop ? 128 : 255;
        depth.needsUpdate = true;
        uniforms.hazeShadowEnabled.value = shade ? 1 : 0;
        // A black shadow map blocks every sample in its frustum. In the split case
        // only the far half of the eight-metre path projects inside its x extent.
        const matrix = uniforms.hazeShadowMatrix.value.makeScale(0, 0, 0).setPosition(shade === "split" ? 0 : 0.5, 0.5, 0.5);
        if (shade === "split") matrix.elements[8] = -0.2;
        const rgba = window.transportRead(renderer, target, scene, camera);
        const alpha = rgba.filter((_, i) => i % 4 === 3);
        return { name, min: Math.min(...alpha), max: Math.max(...alpha), expected: Math.round(255 * (1 - Math.exp(-INDOOR_DUST * distance))) };
      }
      try {
        return [
          sample("horizon", [0, 4, 3.68], 8.16),
          sample("compact tier", [0, 4, 3.68], 8.16, { steps: 9 }),
          sample("through both faces", [0, 4, 14], 12.48),
          sample("near wall", [0, 4, 3.68], 2.7, { stop: 2.7 }),
          sample("before entry", [0, 4, 14], 0, { stop: 3 }),
          sample("parallel outside", [-6, 4, 3.68], 0),
          sample("facing away", [0, 4, -8], 0),
          sample("full shadow", [0, 4, 3.68], 0, { shade: true }),
          sample("four metres in sunlight", [0, 4, 4], 4, { stop: 8, shade: "split" }),
          sample("dust disabled", [0, 4, 3.68], 0, { disabled: true }),
        ];
      } finally {
        depth.dispose();
        shadow.dispose();
        mesh.geometry.dispose();
        haze.dispose();
        target.dispose();
        renderer.dispose();
      }
    }, baseURL);
    assert.deepEqual(errors, []);
    for (const { name, min, max, expected } of cases) {
      assert.equal(min, max, `${name}: identical rays must agree across the whole image`);
      assert.ok(Math.abs(min - expected) <= 1, `${name}: got ${min}, expected ${expected} within one RGBA8 level`);
    }
  } finally {
    await page.close();
  }
});

test("native curl-field GLSL matches metric CPU wind samples after RGBA8 quantization", { skip: !baseURL, timeout: 45000 }, async (t) => {
  const { page, errors } = await fixturePage();
  try {
    const result = await page.evaluate(async (origin) => {
      const THREE = window.transportThree,
        wind = await import(`${origin}/assets/js/home-scene/wind-field.mjs`),
        points = [
          [0, 0, 0],
          [-0.7, 0, 1.3],
          [5.1, 3.4, -0.6],
          [-2.7, 0.2, 8.1],
          [100.25, -0.4, -80.7],
        ],
        times = [0, 1.37, 13.2, 37.5],
        renderer = window.transportRenderer(8),
        target = window.transportTarget(points.length, 1),
        scene = new THREE.Scene(),
        camera = new THREE.Camera(),
        uniforms = {
          ...wind.createWindUniforms(),
          samplePoints: { value: points.map((p) => new THREE.Vector3(...p)) },
          speedBound: { value: wind.WIND_SPEED_BOUND },
        },
        material = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: "varying vec2 sampleUV; void main(){sampleUV=uv;gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: `
            varying vec2 sampleUV;
            uniform vec3 samplePoints[${points.length}];
            uniform float speedBound;
            ${wind.windFieldGLSL}
            void main() {
              vec3 point=vec3(0.);
              for(int i=0;i<${points.length};i++) if(floor(sampleUV.x*${points.length.toFixed(1)})==float(i)) point=samplePoints[i];
              gl_FragColor=vec4(.5+.5*coastalWind(point)/speedBound,1.);
            }`,
        }),
        geometry = new THREE.PlaneGeometry(2, 2),
        mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      let maximumError = 0;
      const samples = [];
      try {
        for (const time of times) {
          wind.updateWindUniforms(uniforms, time);
          material.uniformsNeedUpdate = true;
          const pixels = window.transportRead(renderer, target, scene, camera);
          for (let i = 0; i < points.length; i++) {
            const expected = wind.sampleWind(points[i], time),
              actual = [0, 1, 2].map((c) => ((pixels[i * 4 + c] / 255) * 2 - 1) * wind.WIND_SPEED_BOUND),
              error = Math.max(...actual.map((v, c) => Math.abs(v - expected[c])));
            maximumError = Math.max(maximumError, error);
            samples.push({ point: points[i], time, error });
          }
        }
        return { maximumError, quantizationStep: (2 * wind.WIND_SPEED_BOUND) / 255, samples, calls: renderer.info.render.calls };
      } finally {
        material.dispose();
        geometry.dispose();
        target.dispose();
        renderer.dispose();
      }
    }, baseURL);
    assert.equal(result.samples.length, 20);
    assert.ok(result.calls > 0, "the field must actually draw, not only compile a source string");
    assert.ok(result.maximumError <= result.quantizationStep * 0.75 + 0.0002, JSON.stringify(result));
    assert.deepEqual(errors, []);
    t.diagnostic(`20 native wind samples: max ${result.maximumError.toFixed(6)} m/s; RGBA8 step ${result.quantizationStep.toFixed(6)} m/s`);
  } finally {
    await page.close();
  }
});

test(
  "native coast-wind GLSL draws the same gust timeline the curtains, spray and steam read on the CPU",
  { skip: !baseURL, timeout: 45000 },
  async (t) => {
    const { page, errors } = await fixturePage();
    try {
      const result = await page.evaluate(async (origin) => {
        const THREE = window.transportThree,
          wind = await import(`${origin}/assets/js/home-scene/wind-field.mjs`),
          // Sea, beach, terrace, glass front and bluff, in world metres (x, z).
          points = [
            [0, -40],
            [12, -14],
            [-3, -6.5],
            [-2, -4.48],
            [6, 12],
            [-25, 18],
          ],
          times = [0, 7.3, 61.25, 410.5, 3600.75],
          coast = wind.createCoastWind({ minute: 930 }),
          renderer = window.transportRenderer(8),
          float = renderer.extensions.has("EXT_color_buffer_float"),
          target = new THREE.WebGLRenderTarget(points.length, 1, {
            type: float ? THREE.FloatType : THREE.UnsignedByteType,
            format: THREE.RGBAFormat,
          }),
          scene = new THREE.Scene(),
          camera = new THREE.Camera(),
          uniforms = { ...coast.uniforms, samplePoints: { value: points.map(([x, z]) => new THREE.Vector2(x, z)) } },
          material = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: "varying vec2 sampleUV; void main(){sampleUV=uv;gl_Position=vec4(position.xy,0.,1.);}",
            fragmentShader: `
            varying vec2 sampleUV;
            uniform vec2 samplePoints[${points.length}];
            ${wind.coastWindGLSL}
            void main() {
              vec2 point=vec2(0.);
              for(int i=0;i<${points.length};i++) if(floor(sampleUV.x*${points.length.toFixed(1)})==float(i)) point=samplePoints[i];
              vec3 v=coastWindVelocity(vec3(point.x,0.,point.y),0.);
              gl_FragColor=vec4(coastWindGust(point,0.)/3.,v.x/16.+.5,v.z/16.+.5,1.);
            }`,
          }),
          geometry = new THREE.PlaneGeometry(2, 2),
          mesh = new THREE.Mesh(geometry, material);
        mesh.frustumCulled = false;
        scene.add(mesh);
        let gustError = 0,
          velocityError = 0;
        try {
          for (const time of times) {
            coast.update({ seconds: time });
            material.uniformsNeedUpdate = true;
            renderer.setRenderTarget(target);
            renderer.render(scene, camera);
            const pixels = float ? new Float32Array(points.length * 4) : new Uint8Array(points.length * 4);
            renderer.readRenderTargetPixels(target, 0, 0, points.length, 1, pixels);
            const scale = float ? 1 : 1 / 255;
            points.forEach(([x, z], i) => {
              const out = [0, 0, 0];
              coast.sample(x, 0, z, time, out);
              gustError = Math.max(gustError, Math.abs(pixels[i * 4] * scale * 3 - coast.gust(x, z, time)));
              velocityError = Math.max(
                velocityError,
                Math.abs((pixels[i * 4 + 1] * scale - 0.5) * 16 - out[0]),
                Math.abs((pixels[i * 4 + 2] * scale - 0.5) * 16 - out[2])
              );
            });
          }
          return { float, gustError, velocityError, samples: points.length * times.length, calls: renderer.info.render.calls };
        } finally {
          material.dispose();
          geometry.dispose();
          target.dispose();
          renderer.dispose();
        }
      }, baseURL);
      assert.equal(result.samples, 30);
      assert.ok(result.calls > 0, "the field must actually draw");
      const tolerance = result.float ? 2e-3 : 3 / 255;
      assert.ok(result.gustError <= tolerance && result.velocityError <= (result.float ? 5e-3 : 16 / 255), JSON.stringify(result));
      assert.deepEqual(errors, []);
      t.diagnostic(
        `30 native coast-wind samples: gust ${result.gustError.toExponential(2)}, velocity ${result.velocityError.toExponential(2)} m/s (${result.float ? "float" : "RGBA8"} target)`
      );
    } finally {
      await page.close();
    }
  }
);

test(
  "native skin diffuse transport changes a curved terminator without night glow or white-field gain",
  { skip: !baseURL, timeout: 60000 },
  async (t) => {
    const { page, errors } = await fixturePage();
    try {
      const result = await page.evaluate(async (origin) => {
        const THREE = window.transportThree,
          { createSkinDiffusion } = await import(`${origin}/assets/js/home-scene/skin-diffusion.mjs`),
          size = 128,
          extent = 0.095,
          radius = 0.08,
          renderer = window.transportRenderer(size),
          target = window.transportTarget(size),
          scene = new THREE.Scene(),
          camera = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 0.01, 2),
          geometry = new THREE.SphereGeometry(radius, 96, 64),
          material = new THREE.MeshPhysicalMaterial({ name: "skin", color: 0xffffff, roughness: 0.75, metalness: 0, specularIntensity: 0 }),
          pipeline = createSkinDiffusion(),
          handle = pipeline.bind(material),
          mesh = new THREE.Mesh(geometry, material),
          key = new THREE.DirectionalLight(0xffffff, Math.PI * 0.6),
          ambient = new THREE.AmbientLight(0xffffff, 0);
        camera.position.set(0, 0, 0.5);
        camera.lookAt(0, 0, 0);
        key.position.set(1, 0, 0.12);
        scene.add(mesh, key, ambient);
        const read = () => window.transportRead(renderer, target, scene, camera);
        const compare = (a, b) => {
          let maximum = 0,
            changed = 0;
          for (let i = 0; i < a.length; i += 4) {
            const delta = Math.max(...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])));
            maximum = Math.max(maximum, delta);
            if (delta > 0) changed++;
          }
          return { maximum, changed };
        };
        try {
          pipeline.setEnabled(false);
          const plain = read();
          pipeline.setEnabled(true);
          const diffused = read();
          handle.setEnabled(false);
          const localOff = read();
          handle.setEnabled(true);
          let grazingPixels = 0,
            grazingChanged = 0,
            nonblack = 0,
            maximumChannel = 0;
          const grazingDelta = [0, 0, 0];
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const index = (y * size + x) * 4,
                px = ((x + 0.5) / size) * 2 * extent - extent,
                py = ((y + 0.5) / size) * 2 * extent - extent,
                disk = (px * px + py * py) / (radius * radius);
              maximumChannel = Math.max(maximumChannel, ...diffused.subarray(index, index + 3));
              if (diffused[index] + diffused[index + 1] + diffused[index + 2] > 0) nonblack++;
              if (disk > 0.96) continue;
              const mu = (px / radius + 0.12 * Math.sqrt(1 - disk)) / Math.hypot(1, 0.12);
              if (Math.abs(mu) > 0.1) continue;
              grazingPixels++;
              if (Math.max(...[0, 1, 2].map((c) => Math.abs(diffused[index + c] - plain[index + c]))) >= 2) grazingChanged++;
              for (let c = 0; c < 3; c++) grazingDelta[c] += diffused[index + c] - plain[index + c];
            }
          }
          key.intensity = 0;
          const nightOn = read();
          pipeline.setEnabled(false);
          const nightOff = read();
          let nightMaximum = 0;
          for (let i = 0; i < nightOn.length; i += 4) nightMaximum = Math.max(nightMaximum, ...nightOn.subarray(i, i + 3));

          // A constant white ambient field is untouched, since only punctual
          // direct diffuse is replaced; it is not blurred into total beauty.
          ambient.intensity = Math.PI * 0.3;
          const ambientOff = read();
          pipeline.setEnabled(true);
          const ambientOn = read();
          ambient.intensity = 0;

          // Paired Fibonacci directions approximate a constant white incident
          // direct field. This finite quadrature is not a ground-truth BSSRDF.
          scene.remove(key);
          const fieldLights = [],
            directionCount = 32,
            golden = Math.PI * (3 - Math.sqrt(5));
          for (let i = 0; i < directionCount / 2; i++) {
            const z = (i + 0.5) / (directionCount / 2),
              ring = Math.sqrt(1 - z * z),
              azimuth = i * golden,
              direction = [ring * Math.cos(azimuth), ring * Math.sin(azimuth), z];
            for (const sign of [-1, 1]) {
              const light = new THREE.DirectionalLight(0xffffff, (Math.PI * 2.4) / directionCount);
              light.position.fromArray(direction.map((v) => v * sign));
              fieldLights.push(light);
              scene.add(light);
            }
          }
          pipeline.setEnabled(false);
          const whiteOff = read();
          pipeline.setEnabled(true);
          const whiteOn = read();
          let fieldPixels = 0,
            fieldMaximum = 0;
          const fieldMeanDelta = [0, 0, 0];
          for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
              const px = ((x + 0.5) / size) * 2 * extent - extent,
                py = ((y + 0.5) / size) * 2 * extent - extent;
              if ((px * px + py * py) / (radius * radius) > 0.9) continue;
              const index = (y * size + x) * 4;
              fieldPixels++;
              for (let c = 0; c < 3; c++) {
                fieldMeanDelta[c] += (whiteOn[index + c] - whiteOff[index + c]) / 255;
                fieldMaximum = Math.max(fieldMaximum, whiteOn[index + c] / 255);
              }
            }
          }
          for (const light of fieldLights) scene.remove(light);
          return {
            diffuseChange: compare(plain, diffused),
            localDisabled: compare(plain, localOff),
            grazingPixels,
            grazingChanged,
            grazingDelta,
            nonblack,
            maximumChannel,
            nightMaximum,
            nightDifference: compare(nightOff, nightOn),
            ambientDifference: compare(ambientOff, ambientOn),
            fieldMeanDelta: fieldMeanDelta.map((v) => v / fieldPixels),
            fieldMaximum,
            fieldPixels,
            compatible: handle.evidence.compatible,
            specularIntensity: material.specularIntensity,
          };
        } finally {
          pipeline.dispose();
          material.dispose();
          geometry.dispose();
          target.dispose();
          renderer.dispose();
        }
      }, baseURL);
      assert.equal(result.compatible, true);
      assert.equal(result.specularIntensity, 0);
      assert.ok(result.nonblack > 1000, "actual lit curved geometry must be visible");
      assert.ok(result.diffuseChange.maximum >= 2 && result.grazingChanged >= 20, JSON.stringify(result));
      assert.ok(result.grazingDelta[0] > result.grazingDelta[1] + 5, "the longer red profile must redistribute more light at the terminator");
      assert.equal(result.localDisabled.maximum, 0, "per-material disable must recover the same Lambert render");
      assert.ok(result.maximumChannel <= 155, "unit-mass diffuse response cannot exceed the white directional input's 0.6 bound plus quantization");
      assert.equal(result.nightMaximum, 0, "zero incident light must produce no scattering glow");
      assert.equal(result.nightDifference.maximum, 0);
      assert.equal(result.ambientDifference.maximum, 0, "constant ambient beauty must remain pixel-identical");
      assert.ok(result.fieldPixels > 1000);
      assert.ok(
        result.fieldMeanDelta.every((v) => Math.abs(v) < 0.015),
        "finite uniform-white direct quadrature cannot gain broad diffuse energy"
      );
      assert.ok(result.fieldMaximum < 0.7, "finite white-field response remains bounded around its expected 0.6 radiance");
      assert.deepEqual(errors, []);
      t.diagnostic(JSON.stringify(result));
    } finally {
      await page.close();
    }
  }
);

test(
  "rooted plant shaders compile in native beauty, normal, directional-depth and point-distance draws",
  { skip: !baseURL, timeout: 45000 },
  async (t) => {
    const { page, errors } = await fixturePage();
    try {
      const result = await page.evaluate(async (origin) => {
        const THREE = window.transportThree,
          wind = await import(`${origin}/assets/js/home-scene/wind-field.mjs`),
          plants = await import(`${origin}/assets/js/home-scene/plant-motion.mjs`),
          renderer = window.transportRenderer(64),
          target = window.transportTarget(64),
          scene = new THREE.Scene(),
          camera = new THREE.OrthographicCamera(-0.12, 0.12, 0.12, -0.12, 0.01, 3),
          geometry = new THREE.PlaneGeometry(0.12, 0.18, 4, 6),
          attributes = plants.buildPlantAttributes(geometry.attributes.position.array, geometry.index.array, { resolveRoot: () => [0, -0.09, 0] }),
          windUniforms = wind.createWindUniforms(),
          plantUniforms = plants.createPlantUniforms(),
          compiled = new Set(),
          standard = new THREE.MeshStandardMaterial({ color: 0x77a35d, roughness: 0.8, side: THREE.DoubleSide }),
          normal = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }),
          depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }),
          distance = new THREE.MeshDistanceMaterial({ side: THREE.DoubleSide }),
          mesh = new THREE.Mesh(geometry, standard),
          sun = new THREE.DirectionalLight(0xffffff, 2),
          point = new THREE.PointLight(0xffffff, 1.5, 3);
        geometry.setAttribute("coastalPlantRoot", new THREE.BufferAttribute(attributes.root, 3));
        geometry.setAttribute("coastalPlantWeight", new THREE.BufferAttribute(attributes.weight, 1));
        geometry.setAttribute("coastalPlantGradient", new THREE.BufferAttribute(attributes.gradient, 3));
        geometry.computeBoundingSphere();
        geometry.boundingSphere.radius += 0.02;
        for (const [kind, material] of [
          ["standard", standard],
          ["normal", normal],
          ["depth", depth],
          ["distance", distance],
        ]) {
          material.onBeforeCompile = (shader) => {
            plants.patchPlantShader(shader, windUniforms, plantUniforms);
            compiled.add(kind);
          };
          material.customProgramCacheKey = () => `native-plant-${kind}`;
        }
        mesh.customDepthMaterial = depth;
        mesh.customDistanceMaterial = distance;
        mesh.castShadow = true;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        camera.position.set(0, 0, 0.6);
        camera.lookAt(0, 0, 0);
        sun.position.set(0.3, 0.4, 0.8);
        point.position.set(0.2, 0.2, 0.5);
        for (const light of [sun, point]) {
          light.castShadow = true;
          light.shadow.mapSize.set(32, 32);
          light.shadow.camera.near = 0.03;
          light.shadow.camera.far = 3;
        }
        sun.shadow.camera.left = sun.shadow.camera.bottom = -0.25;
        sun.shadow.camera.right = sun.shadow.camera.top = 0.25;
        scene.add(mesh, sun, point);
        try {
          const beauty = window.transportRead(renderer, target, scene, camera),
            repeat = window.transportRead(renderer, target, scene, camera);
          renderer.shadowMap.enabled = false;
          scene.overrideMaterial = normal;
          const normals = window.transportRead(renderer, target, scene, camera);
          let nonblackBeauty = 0,
            nonblackNormal = 0,
            repeatMaximum = 0;
          for (let i = 0; i < beauty.length; i += 4) {
            if (beauty[i] + beauty[i + 1] + beauty[i + 2] > 0) nonblackBeauty++;
            if (normals[i] + normals[i + 1] + normals[i + 2] > 0) nonblackNormal++;
            for (let c = 0; c < 3; c++) repeatMaximum = Math.max(repeatMaximum, Math.abs(beauty[i + c] - repeat[i + c]));
          }
          return {
            compiled: [...compiled].sort(),
            enabledAttachments: attributes.evidence.enabled,
            nonblackBeauty,
            nonblackNormal,
            repeatMaximum,
            directionalShadow: Boolean(sun.shadow.map),
            pointShadow: Boolean(point.shadow.map),
            calls: renderer.info.render.calls,
          };
        } finally {
          for (const material of [standard, normal, depth, distance]) material.dispose();
          for (const light of [sun, point]) light.shadow.dispose();
          geometry.dispose();
          target.dispose();
          renderer.dispose();
        }
      }, baseURL);
      assert.deepEqual(result.compiled, ["depth", "distance", "normal", "standard"]);
      assert.equal(result.enabledAttachments, 1, "the fixture must exercise an enabled rooted leaf, not a skipped component");
      assert.equal(result.directionalShadow, true);
      assert.equal(result.pointShadow, true);
      assert.ok(result.nonblackBeauty > 100 && result.nonblackNormal > 100, JSON.stringify(result));
      assert.equal(result.repeatMaximum, 0, "an unchanged active clock must compose identical plant geometry and normals");
      assert.ok(result.calls > 0);
      assert.deepEqual(errors, []);
      t.diagnostic(JSON.stringify(result));
    } finally {
      await page.close();
    }
  }
);
