import * as THREE from "../three.module.min.js";

// The views the renderer has drawn lately (December 6, 2026). Every colour pass of the home goes
// through renderer.render (the composer's beauty and contact passes, the sea mirror, the bathroom
// mirrors, stills); the sun's shadow pass does not. Wildlife uses this to tell whether a shadow can
// reach any image at all: in the room views the sea lions, seals, raccoon and rabbits are inside the
// house-sized shadow square but nowhere near the camera, and acting them every frame for that shadow
// alone cost 20-35 ms of script per frame (docs/performance-notes.md, December 6).
//
// Each entry keeps the camera's frustum as it was when it drew. Views older than `maxAgeMs` are
// forgotten, so a mirror that stops drawing (the camera came indoors) stops counting a second later.
export function createViewLog(renderer, { maxAgeMs = 1000, now = () => performance.now() } = {}) {
  const entries = new Map();
  const matrix = new THREE.Matrix4();
  const render = renderer.render;
  renderer.render = function (scene, camera) {
    if (camera?.isCamera) {
      let entry = entries.get(camera);
      if (!entry) entries.set(camera, (entry = { frustum: new THREE.Frustum(), current: new THREE.Frustum(), at: 0 }));
      // three refreshes a parentless camera's world matrix inside render; do the same first so the
      // frustum is this draw's. A parented camera is refreshed with the scene, so frusta() also adds
      // each camera's pose at the time of asking.
      if (camera.parent === null && camera.matrixWorldAutoUpdate === true) camera.updateMatrixWorld();
      entry.frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      entry.at = now();
    }
    return render.apply(this, arguments);
  };
  const live = [];
  return {
    // The frusta drawn in the last `maxAgeMs`: each as it drew, and as its camera stands now.
    frusta() {
      const t = now();
      live.length = 0;
      for (const [camera, entry] of entries)
        if (t - entry.at <= maxAgeMs) {
          live.push(entry.frustum);
          live.push(entry.current.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)));
        } else entries.delete(camera);
      return live;
    },
    dispose() {
      if (renderer.render !== render) renderer.render = render;
      entries.clear();
    },
  };
}
