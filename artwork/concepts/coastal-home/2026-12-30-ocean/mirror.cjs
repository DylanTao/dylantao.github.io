// Mirror projection is constructed before oblique clipping. Depth reconstruction uses the clipped matrix.
function reflectedEye(T, eye, level) {
  const lens = 1 / 1.18;
  const mirror = new T.PerspectiveCamera().copy(eye);
  const d = eye.getWorldDirection(new T.Vector3());
  d.y = -d.y;
  mirror.position.y = 2 * level - eye.position.y;
  mirror.up.set(0, -1, 0);
  mirror.lookAt(d.add(mirror.position));
  mirror.updateMatrixWorld();
  const proj = mirror.projectionMatrix;
  proj.premultiply(new T.Matrix4().makeScale(lens, lens, 1));
  const uv = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(proj).multiply(mirror.matrixWorldInverse);
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -level).applyMatrix4(mirror.matrixWorldInverse);
  const clip = new T.Vector4(...plane.normal.toArray(), plane.constant);
  const p = proj.elements;
  const q = new T.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  clip.multiplyScalar(2 / clip.dot(q));
  p[2] = clip.x;
  p[6] = clip.y;
  p[10] = 1 + clip.z;
  p[14] = clip.w;
  mirror.projectionMatrixInverse.copy(proj).invert();
  const back = new T.Matrix4().multiplyMatrices(mirror.matrixWorld, mirror.projectionMatrixInverse);
  return { mirror, uv, back };
}
module.exports = { reflectedEye };
