// Measure steady cloth work in the delivered scene without a renderer. Journal, December 2026.
import { cpus, arch, platform } from "node:os";
import { ORBIT_DIRECTION } from "../../../../assets/js/home-scene/camera.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { THREE, loadNativeHouseModel, loadNativeModel } from "../../../../test/helpers/coastal-native-avatar.mjs";
import { createCurtainRig } from "../../../../assets/js/home-scene/curtain-rig.mjs";
import { createBedroomCurtains } from "../../../../assets/js/home-scene/bedroom-curtains.mjs";
import { createDynamicCover, breathAt } from "../../../../assets/js/home-scene/bedding-breath.mjs";
import { resolveRoutine } from "../../../../assets/js/home-scene/routine.mjs";
import { coastalDaylight } from "../../../../assets/js/home-scene/daylight.mjs";
import { coastWind } from "../../../../assets/js/home-scene/wind-field.mjs";
const config = JSON.parse(fs.readFileSync(new URL("../../../../assets/models/home/manifest.json", import.meta.url)));
const room = (id) => config.rooms.find((r) => r.id === id);
const bedroom = room("sleep");
const shell = await loadNativeHouseModel(config.shell, config);
const bed = await loadNativeHouseModel(bedroom.file, config);
const linen = await loadNativeModel(config.streamedBedding.lizard);
const actor = await loadNativeModel(config.avatars.find((a) => a.id === "lizard").file);
const scene = new THREE.Scene();
scene.add(shell.scene, bed.scene, linen.scene, actor.scene);
const mesh = linen.scene.getObjectByName("sleep_duvet_lizard");
actor.scene.position.fromArray(bedroom.actor);
actor.scene.rotation.y = bedroom.facing;
const mixer = new THREE.AnimationMixer(actor.scene);
mixer.clipAction(actor.animations.find((a) => a.name === "sleep")).play();
mixer.setTime(1);
scene.updateMatrixWorld(true);
function chestPoint() {
  const p = {};
  actor.scene.traverse((o) => {
    if (!o.isBone) return;
    const id = o.name.replaceAll(".", "");
    if (["Spine", "ArmL", "ArmR"].includes(id)) p[id] = o.getWorldPosition(new THREE.Vector3());
  });
  return p.ArmL.add(p.ArmR).multiplyScalar(0.5).lerp(p.Spine, 0.4);
}
const chest = chestPoint().toArray();
assert.ok(
  new THREE.Box3()
    .setFromObject(mesh)
    .expandByScalar(0.12)
    .containsPoint(new THREE.Vector3(...chest)),
  "Check chest " + chest
);
const cover = createDynamicCover(mesh);
assert.ok(cover.solver, "Expected a physical cover");
const scenarios = [
  ["Kitchen", "kitchen"],
  ["Kitchen open", "kitchen", true],
  ["Lounge", "lounge"],
  ["Onsen", "onsen"],
  ["Noren close", "onsen", false, [2.37, 4.22, 13.78], [2.7, 4.17, 15.55]],
  ["Noren draft", "onsen", "both", [2.37, 4.22, 13.78], [2.7, 4.17, 15.55]],
  ["Sleep", "sleep"],
  ["Lounge open", "lounge", true],
];
function stats(values) {
  const s = [...values].sort((a, b) => a - b);
  const f = (x) => +x.toFixed(5);
  return { mean: f(s.reduce((x, y) => x + y) / s.length), median: f(s[Math.floor(s.length * 0.5)]), p95: f(s[Math.floor(s.length * 0.95)]) };
}
const day = "2026-10-15";
function run([label, visit, open = false, eye, aim], hz, warm, n) {
  const r = room(visit),
    { yaw, pitch, radius, fov = 38 } = r.camera;
  const camera = new THREE.PerspectiveCamera(fov, 960 / 720, 0.05, 300);
  if (eye) camera.position.fromArray(eye);
  else camera.position.fromArray(r.target).addScaledVector(new THREE.Vector3(...ORBIT_DIRECTION(yaw, pitch)), radius);
  camera.lookAt(...(aim || r.target));
  const minute = visit === "sleep" ? 300 : 1005;
  const routine = resolveRoutine(config, new Date(day + "T12:00:00-07:00"), { minute });
  if (visit === "sleep") assert.equal(routine.id, "sleep");
  const daylight = coastalDaylight(day, minute);
  const doors = config.facade.doors.map((d) => ({ ...d, offset: open === "both" || (open && d.id === visit) ? d.slideX : 0 }));
  coastWind.update({ seconds: 0, minute, doors: open === "both" ? 1 : open ? 0.5 : 0 });
  const rig = createCurtainRig({ scene, offset: [0, 0, config.retreat.setbackMetres], plan: { routine, daylight, visit } });
  const privacy = createBedroomCurtains({ scene, room: bed.scene, floor: bedroom.floor, routine });
  const frame = { camera, delta: 1 / hz, moving: true, reduced: false, canvasHeight: 720, routine, daylight, visit, doors, time: 0 };
  const times = { rig: [], shades: [], cover: [], total: [] };
  let a,
    active = 0;
  if (visit === "sleep") {
    cover.reset();
    mixer.setTime(0);
  }
  for (let i = 0; i < warm + n; i++) {
    if (i === warm) a = rig.evidence();
    frame.time = (i + 1) / hz;
    coastWind.update({ seconds: frame.time, minute, doors: rig.doorOpenFraction });
    if (visit === "sleep") {
      mixer.update(frame.delta);
      actor.scene.updateMatrixWorld(true);
    }
    const start = performance.now();
    rig.step(frame);
    const endRig = performance.now();
    privacy.step(frame);
    const endShades = performance.now();
    const wrote = visit === "sleep" && cover.update(mesh.worldToLocal(chestPoint()), breathAt(frame.time), frame.delta);
    const end = performance.now();
    if (i < warm) continue;
    if (wrote) active++;
    times.rig.push(endRig - start);
    times.shades.push(endShades - endRig);
    if (visit === "sleep") times.cover.push(end - endShades);
    times.total.push(end - start);
  }
  const b = rig.evidence();
  assert.equal(b.pendingDrapes, 0);
  if (open === true) assert.ok(b.revision > a.revision);
  if (label.startsWith("Noren")) assert.ok(b.noren.steps > a.noren.steps);
  if (visit === "sleep") {
    assert.ok(active);
    assert.equal(privacy.evidence().open, 0);
  }
  const summary = {
    label,
    hz,
    visit,
    eye: camera.position.toArray(),
    aim: aim || r.target,
    activity: routine.id,
    minute,
    panels: b.cloth.panels.filter((p) => p.active).map((p) => p.id),
    revisionDelta: b.revision - a.revision,
    norenVisible: b.noren.inView,
    norenSteps: b.noren.steps - a.noren.steps,
    norenChanges: b.noren.revision - a.noren.revision,
    norenSleeping: b.noren.sleeping,
    coverWrites: active,
    panelDetails: b.cloth.panels
      .filter((p) => p.active)
      .map((p) => ({ id: p.id, sleeping: p.sleeping, steps: p.steps - a.cloth.panels.find((q) => q.id === p.id).steps })),
    costs: Object.fromEntries(
      Object.entries(times)
        .filter(([, arr]) => arr.length)
        .map(([k, arr]) => [k, stats(arr)])
    ),
  };
  rig.dispose();
  privacy.dispose();
  return summary;
}
const results = [];
for (let round = 0; round < 3; round++) {
  const order = round === 1 ? [...scenarios].reverse() : scenarios;
  for (const hz of round === 1 ? [30, 60] : [60, 30])
    for (const scenario of order) results.push({ round: round + 1, ...run(scenario, hz, 4 * hz, 8 * hz) });
}
console.log(
  JSON.stringify(
    { node: process.version, cpu: cpus()[0].model, arch: arch(), os: platform(), chest, duvet: mesh.userData.duvetPhysics, day, results },
    null,
    2
  )
);
if (process.argv[2]) {
  const csv = [
    "round,hz,view,active_panels,facade_revisions,noren_visible,noren_ticks,noren_changes,cover_writes,rig_mean_ms,shade_mean_ms,duvet_mean_ms,total_mean_ms,total_median_ms,total_p95_ms",
  ];
  for (const r of results)
    csv.push(
      [
        r.round,
        r.hz,
        r.label,
        r.panels.join(" "),
        r.revisionDelta,
        r.norenVisible,
        r.norenSteps,
        r.norenChanges,
        r.coverWrites,
        r.costs.rig.mean,
        r.costs.shades.mean,
        r.costs.cover?.mean ?? "",
        r.costs.total.mean,
        r.costs.total.median,
        r.costs.total.p95,
      ].join(",")
    );
  fs.writeFileSync(process.argv[2], csv.join("\n") + "\n");
}
