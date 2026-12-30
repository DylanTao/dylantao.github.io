const assert = require("node:assert/strict");

// Match the scene's light-well.mjs. The well exits on the carved mainland only.
// SLF replaces the hemisphere irradiance before this additional diffuse light.
function checkWell(initial, frame = initial) {
  assert.equal(frame.draws.length, 11);
  const anchor = initial.draws[0].uniforms;
  const keys = ["wellAperture", "wellSquash", "wellEnabled", "wellExit", "wellRegionMin", "wellRegionMax", "wellPatchRadiance", "wellPatch"];
  const vector = (v, n) => assert(Array.isArray(v) && v.length === n && v.every(Number.isFinite));
  assert.equal(anchor.wellEnabled, 1);
  assert(Number.isFinite(anchor.wellSquash) && anchor.wellSquash > 0);
  vector(anchor.wellAperture, 4);
  assert(anchor.wellAperture[3] > 0);
  for (const k of ["wellExit", "wellRegionMin", "wellRegionMax"]) vector(anchor[k], 3);
  assert.deepEqual(anchor.wellPatchRadiance, [0, 0, 0], "New radiating pool patch");
  assert.deepEqual(anchor.wellPatch, [0, 0, 0, 0], "Active pool patch is outside this pass");
  for (const [i, d] of frame.draws.entries()) {
    const u = d.uniforms;
    assert.equal(d.id, i + 1);
    assert.equal(d.key, initial.draws[i].key);
    assert.deepEqual(u.modelMatrix, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    assert.deepEqual(u.emissive, [0, 0, 0]);
    assert.equal(u.slfReady, 1);
    assert.deepEqual(u["hemisphereLights[0].direction"], frame.view.slice(4, 7).map(Math.fround));
    for (const k of ["hemisphereLights[0].skyColor", "hemisphereLights[0].groundColor", "directionalLights[0].color", "envMapIntensity"]) {
      assert.deepEqual(u[k], anchor[k], k);
    }
    const enabled = i < 5;
    assert.equal(d.key.startsWith("core_carved_mainland"), enabled);
    for (const k of keys) assert.deepEqual(u[k], enabled ? anchor[k] : undefined, k + " on draw " + d.id);
  }
}

function patchWell(shader, initial) {
  checkWell(initial);
  const u = initial.draws[0].uniforms;
  const vec = (a) => "vec" + a.length + "f(" + a.join(",") + ")";
  const body = `
fn wellIrradiance(p:vec3f, n:vec3f)->vec3f {
  let aperture=${vec(u.wellAperture)};
  if (u.penumbra.z>5.5 || p.y>aperture.y-.02 ||
      any(p<${vec(u.wellRegionMin)}) || any(p>${vec(u.wellRegionMax)})) {
    return vec3f(0.);
  }
  let squash=${u.wellSquash}f;
  var sum=0.;
  var previous=normalize(vec3f(aperture.x+aperture.w/squash,aperture.y,aperture.z)-p);
  for (var k=1;k<=16;k++) {
    let a=f32(k)*.39269908;
    let corner=normalize(vec3f(aperture.x+cos(a)*aperture.w/squash,
                                aperture.y,aperture.z+sin(a)*aperture.w)-p);
    let c=cross(previous,corner);
    let len=length(c);
    if (len>1e-6) {sum+=acos(clamp(dot(previous,corner),-1.,1.))*dot(n,c/len);}
    previous=corner;
  }
  return ${vec(u.wellExit)}*max(0.,-.5*sum);
}
`;
  const before = "let fog=smoothstep(u.fog.w,u.sun.w,-v.eye.z);";
  assert.equal(shader.split(before).length, 2);
  assert(shader.includes("let worldN=worldDirection(m.normal);") && shader.includes("u.penumbra.z"));
  return shader.replace(before, "illum+=wellIrradiance(v.world,worldN)*(INV_PI*m.diffuse);\n " + before) + body;
}

module.exports = { patchWell, checkWell };
