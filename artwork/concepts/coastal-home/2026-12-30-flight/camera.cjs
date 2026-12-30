// Polar coordinates about an existing shadow fit. Keep the sun and all animation fixed.
function moveCamera(T, camera, pose) {
  const [yaw, pitch, radius, fov] = pose;
  if (![yaw, pitch, radius, fov].every(Number.isFinite) || radius < 47.34 || radius > 48.65) throw Error("Outside the locked fit");
  const a = radius * Math.cos(pitch);
  camera.position.set(3 + Math.sin(yaw) * a, -0.2 + radius * Math.sin(pitch), -2.4 + Math.cos(yaw) * a);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.lookAt(3, -0.2, -2.4);
  camera.updateMatrixWorld(true);
  return camera;
}
const start = [-Math.PI + 0.338, 0.37, 48, 38];
const views = [start, [-2.58, 0.283, 47.55, 34], [-2.96, 0.47, 48.48, 41], [-2.7825, 0.41125, 48.145, 30.4], [-2.645, 0.332, 47.37, 39.5], start];
module.exports = { moveCamera, start, views };
