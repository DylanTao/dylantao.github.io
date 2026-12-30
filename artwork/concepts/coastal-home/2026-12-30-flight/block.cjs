// GPU constants for a camera orbit around an unchanging landscape.
function constantWriter(T, frame, blocks) {
  const { sun, spot, points } = frame;
  if (points.length !== 7 || blocks.length !== 11) throw Error("Lamp or material count changed");
  const local = new Float32Array(blocks.length * 192);
  for (const [i, row] of blocks.entries()) local.set(row, 192 * i);
  const eye = new Float32Array(16);
  const normal = new T.Matrix3(),
    vec = new T.Vector3();
  const viewDependent = new Float32Array(148);
  // These 11 surfaces were baked in world space with identity model matrices.
  return function update(camera) {
    const view = camera.matrixWorldInverse;
    view.toArray(eye);
    view.toArray(viewDependent, 16);
    camera.projectionMatrix.toArray(viewDependent, 32);
    const n = normal.getNormalMatrix(view).elements;
    for (let j = 0; j < 9; j++) viewDependent[48 + j + Math.floor(j / 3)] = n[j];
    vec.fromArray(sun.direction).transformDirection(view).toArray(viewDependent, 72);
    vec.fromArray(spot.direction).transformDirection(view).toArray(viewDependent, 76);
    for (let j = 0; j < 8; j++)
      vec
        .fromArray(j === 7 ? spot.position : points[j].position)
        .applyMatrix4(view)
        .toArray(viewDependent, 84 + 8 * j);
    for (let off = 0; off < local.length; off += 192) {
      for (let j = 16; j < 60; j++) local[off + j] = viewDependent[j];
      for (const j of [72, 76, 84, 92, 100, 108, 116, 124, 132, 140]) {
        local[off + j] = viewDependent[j];
        local[off + j + 1] = viewDependent[j + 1];
        local[off + j + 2] = viewDependent[j + 2];
      }
    }
    return { local, eye };
  };
}
function orbitShader(host) {
  const from = host.indexOf("const parameters = Promise.all("),
    to = host.indexOf("const common =", from);
  if (from < 0 || to < 0) throw Error("No parameter binding site");
  const replacement = `const rows=poses[0], block=await Promise.all(rows.map(async r=>{const v=await load(r.local);return new Float32Array(v.buffer,v.byteOffset,148)}));
 if(poses.length!==1)throw Error("Only the anchor pose is supported");
 const update=constantWriter(THREE,cfg.sources,block);
 const local=device.createBuffer({size:rows.length*768,usage:B.UNIFORM|B.COPY_DST});
 owned.push(local);buffers+=local.size;
 const [pipeline,lights,shared,vertex]=await Promise.all([pending,lighting,Promise.all(rows.map(r=>buffer(r.lighting,B.STORAGE))),geometry,sky]);
 const unique=new Set(shared);const groups=[shared.map(light=>[local,light])];
 `;
  host = host.replace("lit: targets[0],", "lit: targets[0], albedo:targets[1], normals:targets[2],");
  return (host.slice(0, from) + replacement + host.slice(to)).replace("{ buffer: local }", "{ buffer: local, offset:i*768, size:592 }").replace(
    "encode(encoder, i) {",
    `encode(encoder,camera) {
   const i=0,{local:values,eye}=update(camera);
   device.queue.writeBuffer(local,0,values);for(const light of unique)device.queue.writeBuffer(light,0,eye);`
  );
}
module.exports = { constantWriter, orbitShader };
