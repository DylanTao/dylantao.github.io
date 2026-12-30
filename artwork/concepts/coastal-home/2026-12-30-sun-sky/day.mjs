// Node 24. Build the CPU inputs to the independent sky cubemap from scene geometry.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
const site = (path) => import(pathToFileURL(resolve(path)).href);
const scene = (path) => site("assets/js/home-scene/" + path + ".mjs");
const { nativeGeometry } = await site("test/helpers/coastal-native-geometry.mjs");
const { createFarField, farFieldUniforms, FAR_NEAR } = await scene("far-field");
const { settleNorthCap, joinBeachSand, joinShoreStones, seatTidePools, fitPoolRims } = await scene("north-cap");
const {
  ATMOSPHERE,
  buildTransmittanceTable,
  buildMultipleScatteringTable,
  integrateRay,
  luminance,
  sampleMultipleScattering,
  marineLayerAt,
  moonPosition,
} = await scene("atmosphere-model");
const { HAZE, SEA_LEVEL, SKY_KNEE, VIEW_ALTITUDE, apparentDirection, skyLighting } = await scene("atmosphere");
const { LA_JOLLA, coastalDaylight } = await scene("daylight");
const { weatherAt, rainAt } = await scene("coastal-weather");

// Use the site's two near-field proxy scenes and camera. Both use one material kind per mesh.
function overhead(group, camera) {
  const project = new Float32Array([...camera.matrixWorldInverse.elements, ...camera.projectionMatrix.elements]);
  let nv = 0,
    ni = 0;
  for (const obj of group.children) {
    const g = obj.geometry;
    nv += g.attributes.position.count;
    ni += g.index?.count ?? g.attributes.position.count;
  }
  const field = new Float32Array(nv * 4),
    index = new Uint32Array(ni);
  nv = 0;
  ni = 0;
  for (const obj of group.children) {
    const matrix = obj.matrix.elements,
      geometry = obj.geometry,
      p = geometry.attributes.position;
    const kind = obj.material.uniforms.captureKind.value;
    assert(!obj.isInstancedMesh);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const c = (k) => x * matrix[k] + y * matrix[k + 4] + z * matrix[k + 8] + matrix[k + 12];
      field.set([c(0), c(1), c(2), kind], 4 * (i + nv));
    }
    const idx = geometry.index?.array;
    for (let i = 0; i < (idx?.length ?? p.count); i++) index[ni++] = nv + (idx ? idx[i] : i);
    nv += p.count;
  }
  return { field, index, project, triangles: index.length / 3, meshes: group.children.length };
}
// Rasterize the same top-surface proxies at texel centers. Alpha is coverage.
function cpuOverhead(group) {
  const { minX, maxX, minZ, maxZ, width: w, height: h } = FAR_NEAR;
  const render = new Float32Array(w * h * 4);
  let triangles = 0;
  for (const obj of group.children) {
    const matrix = obj.matrix.elements,
      geometry = obj.geometry,
      p = geometry.attributes.position;
    const kind = obj.material.uniforms.captureKind.value;
    assert(!obj.isInstancedMesh);
    const vs = new Float32Array(3 * p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const c = (k) => x * matrix[k] + y * matrix[k + 4] + z * matrix[k + 8] + matrix[k + 12];
      vs[3 * i] = ((c(0) - minX) * w) / (maxX - minX) - 0.5;
      vs[3 * i + 1] = ((maxZ - c(2)) * h) / (maxZ - minZ) - 0.5;
      vs[3 * i + 2] = c(1);
    }
    const idx = geometry.index?.array;
    for (let i = 0; i < (idx?.length ?? p.count); i += 3) {
      triangles++;
      const a = 3 * (idx ? idx[i] : i),
        b = 3 * (idx ? idx[i + 1] : i + 1),
        c = 3 * (idx ? idx[i + 2] : i + 2);
      const ax = vs[a],
        ay = vs[a + 1],
        bx = vs[b],
        by = vs[b + 1],
        cx = vs[c],
        cy = vs[c + 1];
      const u = bx - ax,
        v = by - ay,
        s = cx - ax,
        t = cy - ay,
        det = u * t - v * s;
      if (!det) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        x1 = Math.min(w - 1, Math.max(ax, bx, cx));
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        y1 = Math.min(h - 1, Math.max(ay, by, cy));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const i1 = ((x - ax) * t - (y - ay) * s) / det,
            i2 = ((y - ay) * u - (x - ax) * v) / det;
          if (i1 < 0 || i2 < 0 || i1 + i2 > 1) continue;
          const z = vs[a + 2] * (1 - i1 - i2) + vs[b + 2] * i1 + vs[c + 2] * i2,
            k = 4 * (w * y + x);
          if (render[k + 3] && render[k] > z) continue;
          render[k] = z;
          render[k + 1] = kind;
          render[k + 3] = 1;
        }
    }
  }
  return { field: new Float16Array(render), triangles, meshes: group.children.length };
}
export async function buildDay(phase = 6) {
  const manifest = JSON.parse(fs.readFileSync("assets/models/home/manifest.json"));
  const coast = await nativeGeometry("coast.glb"),
    hills = await nativeGeometry("hinterland.glb");
  settleNorthCap(coast);
  joinShoreStones(coast);
  joinBeachSand(coast);
  if (seatTidePools(coast)) fitPoolRims(coast, manifest.terrain.tidePools);
  if (phase >= 3) {
    // Between the first and second surveys, quietSand prepares the shallow film.
    // A transparent film does not occlude its substrate in the height field.
    const { createCoastalSurf } = await scene("coastal-surf"),
      { createSurfMaterials } = await scene("coastal-surf-material");
    const pools = manifest.terrain.tidePools;
    const surf = createCoastalSurf({ beach: manifest.beach, seaLevel: SEA_LEVEL, pools });
    const paints = createSurfMaterials(surf, pools);
    let films = 0;
    for (const root of [coast, hills])
      root.traverse((o) => {
        if (o.material?.name === "tide pool sea glass") {
          paints.paintPool(o.material, { value: 0 });
          assert(o.material.transparent);
          films++;
        }
      });
    assert(films > 0);
  }
  const capture = [],
    uniforms = farFieldUniforms();
  const fake = {
    getRenderTarget() {},
    getClearColor() {},
    getClearAlpha() {},
    shadowMap: {},
    setRenderTarget() {},
    clear() {},
    setClearColor() {},
    render(group, camera) {
      capture.push(phase === 1 ? cpuOverhead(group) : overhead(group, camera));
    },
  };
  const field = createFarField(fake, uniforms, { yieldTask: async () => {} });
  await field.ready;
  field.captureNear([coast, hills], true);
  field.setEye(0);
  assert.equal(capture.length, 2);
  const [{ field: ground, index: groundIndex, project }, { field: canopy, index: canopyIndex }] = capture;
  const region = uniforms.farMap.value.image.data;
  const date = "2026-06-21",
    minute = 900;
  const sun = apparentDirection(coastalDaylight(date, minute).direction);
  const utc = Date.parse(date + "T15:00:00-07:00");
  const weather = weatherAt(date, minute, { utcMilliseconds: utc });
  assert(sun[1] >= 0.55 && !marineLayerAt(weather, minute) && !weather.cloudCover && !rainAt(weather, minute));
  const moon = moonPosition(utc, LA_JOLLA),
    moonDirection = apparentDirection(moon.direction);
  const light = skyLighting({ sun, moon: moonDirection, moonIllumination: moon.illumination, marine: 0 });
  const t = buildTransmittanceTable(256, 64, ATMOSPHERE, 96);
  t.data = new Float16Array(t.data);
  const m = buildMultipleScatteringTable(t, 32, 16, 20, ATMOSPHERE, 32);
  m.data = new Float16Array(m.data);
  const multiple = (r, mu) => sampleMultipleScattering(m, r, mu);
  const r = ATMOSPHERE.bottomRadius,
    h = r + VIEW_ALTITUDE;
  const beta = Math.acos(Math.sqrt(h * h - r * r) / h),
    zenith = Math.PI - beta;
  const l = [Math.sqrt(1 - sun[1] ** 2), sun[1], 0];
  const sky = new Float16Array(192 * 108 * 4);
  for (let j = 0; j < 108; j++) {
    const v = j / 107,
      angle = v < 0.5 ? zenith * (1 - (1 - 2 * v) ** 2) : zenith + beta * (2 * v - 1) ** 2;
    for (let i = 0; i < 192; i++) {
      const a = 1 - 2 * (i / 191) ** 2,
        dir = [Math.sin(angle) * a, Math.cos(angle), Math.sin(angle) * Math.sqrt(1 - a * a)];
      const ray = integrateRay({ transmittance: t }, VIEW_ALTITUDE, dir, l, { steps: 40, multiple });
      sky.set([...ray.radiance, luminance(ray.transmittance)], 4 * (192 * j + i));
    }
  }
  const params = new Float32Array([
    ...sun,
    zenith,
    ...light.skyScale,
    SKY_KNEE,
    ...light.night.horizon,
    beta,
    ...light.night.zenith,
    -SEA_LEVEL,
    ...light.sunColor,
    HAZE.range,
    ...light.irradiance.map((v) => v / Math.PI),
    HAZE.albedo,
    ...moonDirection,
    HAZE.density,
    ...light.moonColor,
    HAZE.scaleHeight,
    ...uniforms.farNearBounds.value.toArray(),
    ...uniforms.farParams.value.toArray(),
  ]);
  assert(sky.every(Number.isFinite) && params.every(Number.isFinite));
  const geometry = capture.map(({ meshes, triangles }) => ({ meshes, triangles }));

  const result = { sky, ground, canopy, region, params, geometry };
  if (phase === 1) return result;
  Object.assign(result, { groundIndex, canopyIndex, project });
  if (phase < 4) return result;
  const { SphereGeometry, PerspectiveCamera, PMREMGenerator } = await site("assets/js/three.module.min.js");
  const sphere = new SphereGeometry(120, 40, 24),
    camera = new PerspectiveCamera(90, 1, 0.1, 180);
  const vertices = sphere.getAttribute("position").array,
    indices = Uint32Array.from(sphere.index.array),
    faces = new Float32Array(6 * 32);
  for (let i = 0; i < 6; i++) {
    const d = i % 3,
      sg = i < 3 ? 1 : -1;
    camera.up.set(0, d === 1 ? 0 : 1, d === 1 ? -sg : 0);
    camera.lookAt(d === 0 ? sg : 0, d === 1 ? sg : 0, d === 2 ? sg : 0);
    camera.updateMatrixWorld(true);
    faces.set(camera.matrixWorldInverse.elements, 32 * i);
    faces.set(camera.projectionMatrix.elements, 32 * i + 16);
  }

  Object.assign(result, { vertices, indices, faces });
  if (phase < 6) return result;
  const pmrem = new PMREMGenerator({ compile() {} });
  pmrem._setSize(256);
  pmrem._allocateTargets();
  const planes = new Float32Array(11 * 36 * 5);
  pmrem._lodPlanes.forEach(({ attributes: { position, uv, faceIndex } }, i) => {
    for (let j = 0; j < 36; j++) planes.set([position.getX(j), position.getY(j), uv.getX(j), uv.getY(j), faceIndex.getX(j)], 5 * (36 * i + j));
  });
  return { ...result, planes };
}
