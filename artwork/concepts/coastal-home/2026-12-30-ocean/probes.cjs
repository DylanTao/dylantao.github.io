// Keep the ordinary first target and run additional outputs on the same covered fragments.
// CLI: node probes.cjs stem stem-shore-fill/native2 2 output normal path/to/host.cjs
const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const upstream = require(process.env.INPUT_SURFACE || "./surface.cjs");
const passNames = ["world", "coord", "swash", "surf", "ripple"];
const patch = (s, a, b) => {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
};
function shade(base, mode) {
  assert.equal(mode, "normal");
  let src = upstream.shade(base, mode);
  src = patch(src, "slopeVariance: f32,", "slopeVariance: f32, smoothNormal:vec3f, ripple:vec3f, film:f32,");
  src = patch(src, "finalRough,variance);", "finalRough,variance,swashNormal,ripple,film);");
  src = patch(
    src,
    "@fragment fn fs(inPoint: Point) -> @location(0) vec4f {",
    `
 struct Taps {
  @location(0) output:vec4f, @location(1) world:vec4f,
  @location(2) coord:vec4f, @location(3) state:vec4f,
  @location(4) surf:vec4f, @location(5) ripple:vec4f
 }
 @fragment fn fs(inPoint: Point) -> Taps {`
  );
  return patch(
    src,
    "return shaded;",
    `
  return Taps(shaded,vec4f(inPoint.world,shore.weight),vec4f(inPoint.xz,water.footprint,water.slopeVariance),shore.state,vec4f(water.smoothNormal,water.film),vec4f(water.ripple,water.roughnessFactor));`
  );
}
function extend(src) {
  src = upstream.extend(src);
  src = patch(src, 'targets: [{ format: "rgba32float" }]', 'targets:Array.from({length:6},()=>({format:"rgba32float"}))');
  src = patch(
    src,
    "const desc = {",
    `
 const taps=Array.from({length:5},()=>device.createTexture({size:[lit.width,lit.height],format:"rgba32float",usage:T.RENDER_ATTACHMENT|T.COPY_SRC}));
 owned.push(...taps);
 const desc = {`
  );
  src = patch(
    src,
    'colorAttachments: [{ view: lit.createView(), loadOp: "load", storeOp: "store" }]',
    `colorAttachments:[{view:lit.createView(),loadOp:"load",storeOp:"store"},...taps.map(t=>({view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}))]`
  );
  return patch(src, "bytes: { buffers, textures", "taps, bytes: { buffers, textures");
}
module.exports = { ...upstream, shade, extend };
if (require.main === module) {
  const host = path.resolve(process.argv[7] || path.join(__dirname, "host.cjs"));
  process.env.SURFACE_FILE = __filename;
  const edits = [
    ["adapter.requestDevice()", "adapter.requestDevice({requiredLimits:{maxColorAttachmentBytesPerSample:96}})"],
    [
      "const first = device.createCommandEncoder();",
      "const extra=sea.taps.map(()=>device.createBuffer({ size:w*h*16, usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST }));const first = device.createCommandEncoder();",
    ],
    [
      "q.submit([enc.finish()]);",
      `
  sea.taps.forEach((texture,i)=>enc.copyTextureToBuffer({texture},{buffer:extra[i],bytesPerRow:w*16},[w,h]));
  q.submit([enc.finish()]);
  await Promise.all(extra.map(b=>b.mapAsync(GPUMapMode.READ)));`,
    ],
    [
      'await put("id", ids);',
      `
  const fields=extra.map(b=>new Uint32Array(b.getMappedRange()));
  const packed=new Uint32Array(20*ids.reduce((sum,v)=>sum+Number(v===12),0));
  let offset=0;
  for(let i=0;i<ids.length;i++)if(ids[i]===12)for(const vals of fields){
   for(let j=0;j<4;j++)packed[offset++]=vals[4*i+j];
  }
  for(const b of extra)b.unmap();
  await put("taps",new Uint8Array(packed.buffer));
  await put("id", ids);`,
    ],
    ["lit.destroy();", "extra.forEach(b=>b.destroy());lit.destroy();"],
    ["(depth|id|light)$", "(depth|id|light|taps)$"],
    ["assert.equal(b.length, w * h * (", 'if(m[2]==="taps")assert(b.length>0&&b.length%80===0);else assert.equal(b.length, w * h * ('],
    ['["depth", "id", "light"]', '["depth", "id", "light", "taps"]'],
  ];
  let code = fs.readFileSync(host, "utf8").replaceAll("\r\n", "\n");
  const anchor = code.match(/const run\s*=\s*new Function\(/)?.[0];
  assert(anchor);
  code = patch(code, anchor, "for(const [a,b]of " + JSON.stringify(edits) + ")edit(a,b); " + anchor);
  new Function("require", "__dirname", "module", code)(createRequire(host), path.dirname(host), require.main);
}
