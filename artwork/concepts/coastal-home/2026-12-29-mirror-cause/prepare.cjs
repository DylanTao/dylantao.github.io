// Run in a fresh external WORK directory. The source archives stay read only.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const work = process.env.WORK;
assert(work && fs.existsSync(work));
const archive = "artwork/concepts/coastal-home/2026-12-29-mainland-wgsl";
execFileSync(process.execPath, [path.join(archive, "prepare.cjs")]);
const get = (k) => fs.readFileSync(path.join(work, k), "utf8").replaceAll("\r\n", "\n");
const save = (k, v) => fs.writeFileSync(path.join(work, k), v);
function patch(src, a, b) {
  assert(src.includes(a), a);
  return src.replace(a, () => b);
}
let harness = get("frames.cjs");
harness = patch(harness, "const data = [];", 'const data = []; const late=process.argv.includes("--late");');
harness = patch(
  harness,
  "      await host.evaluate(\n        (e, pose) => {",
  "      const wanted=({0:48,2:62,7:76})[i];\n" +
    '      if(i&&late)await p.waitForFunction(f=>{document.querySelector("[data-home-desk-scene]").labScene.requestFrame();return window.realMirror.frame>=f;},wanted-3,{timeout:45000});\n' +
    "      await host.evaluate(\n        (e, pose) => {"
);
harness = patch(
  harness,
  "e.setLabCamera(pose.cam);",
  "window.poseSet={frame:window.realMirror?.frame||0,now:performance.now()};e.setLabCamera(pose.cam);"
);
harness = patch(harness, "await frame(i ? 3 : 17);", "");
harness = patch(
  harness,
  "const req = (window.readReflection = { ok, fail, after: window.realMirror?.frame || 0 });",
  'const wanted=window.wanted;if((window.realMirror?.frame||0)>=wanted)return fail(Error("Window missed "+wanted));const req = (window.readReflection = { ok, fail, after: wanted-1 });'
);
harness = patch(harness, "window.poseSet={", "window.wanted=pose.wanted;window.poseSet={");
harness = patch(harness, "{ seconds, cam: {", "{ wanted,seconds, cam: {");
harness = patch(harness, "      if (i) assert(meta.frame > data.at(-1).frame);", "      assert.equal(meta.frame,wanted);");
save("matched.cjs", harness);
let tap = get("capture.js");
tap = patch(
  tap,
  "if (!window.readReflection) return renderer.render(scene, camera);",
  "if(!window.readReflection||(window.realMirror?.frame||0)<window.readReflection.after)return renderer.render(scene,camera);\n" +
    "const sunlight=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);" +
    "const fit={frameSet:window.poseSet.frame,elapsed:performance.now()-window.poseSet.now,extent:sunlight?.shadow.camera.right,near:sunlight?.shadow.camera.near,far:sunlight?.shadow.camera.far,normalBias:sunlight?.shadow.normalBias};"
);
tap = patch(tap, "snapshot = { draws, maps, images, calls, triangles }", "snapshot = { draws, maps, images, calls, triangles, fit }");
save("capture.js", tap);
