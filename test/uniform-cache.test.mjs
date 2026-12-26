import assert from "node:assert/strict";
import test from "node:test";
import { installUniformCache, markLightUniforms } from "../assets/js/home-scene/uniform-cache.mjs";

function fakeContext() {
  const calls = [];
  const gl = {};
  for (const name of ["uniform1fv", "uniform2fv", "uniform3fv", "uniform4fv"])
    gl[name] = (location, data, offset, length) => calls.push([name, location, Array.from(data), offset, length]);
  for (const name of ["uniformMatrix3fv", "uniformMatrix4fv"])
    gl[name] = (location, transpose, data) => calls.push([name, location, transpose, Array.from(data)]);
  return { gl, calls };
}

test("identical uniform-array uploads reach the context once per location", () => {
  const { gl, calls } = fakeContext();
  const stats = installUniformCache(gl);
  const a = {},
    b = {};
  const values = new Float32Array([1, 2, 3, 4, 5, 6]);
  gl.uniform3fv(a, values);
  gl.uniform3fv(a, values);
  gl.uniform3fv(b, values);
  assert.equal(calls.length, 2, "each location holds its own value");
  values[4] = 7;
  gl.uniform3fv(a, values);
  assert.equal(calls.length, 3, "a changed element is sent");
  assert.deepEqual(calls[2][2], [1, 2, 3, 4, 7, 6]);
  gl.uniform3fv(a, [1, 2, 3, 4, 7, 6]);
  assert.equal(calls.length, 3, "a plain array with the same Float32 values is the same upload");
  gl.uniform3fv(a, [1, 2, 3, 4, 7, 6.0000001]);
  assert.equal(calls.length, 3, "values that round to the same Float32 are the same upload");
  gl.uniform3fv(a, [1, 2, 3, 4, 7, 6.001]);
  assert.equal(calls.length, 4);
  assert.deepEqual(stats, { sent: 4, skipped: 3 });
});

test("lighting revisions track in-place writes, pack changes, other materials and independent locations", () => {
  const { gl, calls } = fakeContext();
  const stats = installUniformCache(gl);
  const line = new Float32Array([1, 2, 3]);
  const point = new Float32Array([1, 2, 4]);
  const pack = { line: { value: line }, point: { value: point }, active: { value: 1 } };
  const a = {},
    b = {};
  markLightUniforms(pack);
  gl.uniform3fv(a, line);
  gl.uniform3fv(a, line);
  gl.uniform3fv(b, line);
  gl.uniform3fv(a, point);
  line[2] = 5;
  markLightUniforms(pack);
  gl.uniform3fv(a, line);
  gl.uniform3fv(b, line);
  gl.uniform3fv(b, [1, 2, 3]);
  gl.uniform3fv(b, line);
  markLightUniforms(pack);
  gl.uniform3fv(b, line);
  assert.deepEqual(
    calls.map((call) => call[2][2]),
    [3, 3, 4, 5, 5, 3, 5]
  );
  assert.deepEqual(stats, { sent: 7, skipped: 2 });
});

test("uploads with offsets, a different length or a null location always pass through", () => {
  const { gl, calls } = fakeContext();
  installUniformCache(gl);
  const loc = {};
  gl.uniform4fv(loc, new Float32Array(8));
  gl.uniform4fv(loc, new Float32Array(8), 0, 4);
  gl.uniform4fv(loc, new Float32Array(4));
  gl.uniform4fv(loc, new Float32Array(4));
  gl.uniform1fv(null, new Float32Array(2));
  gl.uniform1fv(null, new Float32Array(2));
  assert.equal(calls.length, 5);
});

test("matrix uploads compare the data after the transpose flag; installing twice wraps once", () => {
  const { gl, calls } = fakeContext();
  const first = installUniformCache(gl);
  assert.equal(installUniformCache(gl), first);
  const loc = {};
  const m = new Float32Array(16).fill(0.5);
  gl.uniformMatrix4fv(loc, false, m);
  gl.uniformMatrix4fv(loc, false, m);
  m[15] = 1;
  gl.uniformMatrix4fv(loc, false, m);
  assert.equal(calls.length, 2);
  assert.equal(calls[1][3][15], 1);
});
