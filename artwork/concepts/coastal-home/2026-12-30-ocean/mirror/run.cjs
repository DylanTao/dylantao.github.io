// Node 24. Reuse the daylight flight and independently model its 13 opaque surfaces and mirror sky.
// The comparison files are opened only by the external score tool.
const path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url"),
  { createRequire } = require("node:module");
const { makeReflection, makeCheck, reflectedDome, attach } = require("./browser.cjs");
const stem = process.argv[2];
const base = process.env.OCEAN_CHECK || path.resolve(__dirname, "..");
const root = path.resolve("artwork/concepts/coastal-home/2026-12-30-");
const local = createRequire(path.join(base, "host.cjs"));
const { reflectedEye } = local("./mirror.cjs");
let { source: src } = local("./host.cjs");
function replace(text, a, b) {
  assert.equal(text.split(a).length, 2, "Expected one anchor: " + a);
  return text.replace(a, () => b);
}
function edit(a, b) {
  src = replace(src, a, b);
}
function rock(code) {
  const edit = (a, b) => (code = replace(code, a, b));
  edit("async function createRock(device, cfg, load, shadow)", "async function createRock(device,cfg,load,shadow,reuse)");
  edit("const formats = diagnostics ?", 'const formats = reuse ? ["rgba16float"] : diagnostics ?');
  const n0 = code.indexOf("async function createRock("),
    n1 = code.indexOf("const createPost=", n0);
  const old = code.slice(n0, n1),
    part = old.replaceAll('"depth32float"', '(reuse?"depth24plus":"depth32float")');
  assert.equal(part.split("depth24plus").length, 4);
  edit(old, part);
  edit("const env = makeTexture(", "const env=reuse?.pool.env??makeTexture(");
  edit("const sky = load(maps.envMap)", "const sky=reuse?null:load(maps.envMap)");
  edit("const lighting = Promise.all([maps.slfPositions", "const lighting=reuse?.pool.lights??Promise.all([maps.slfPositions");
  edit("const geometry = Promise.all(meshes", "const geometry=reuse?.pool.vertex??Promise.all(meshes");
  edit("const [atlas,line,swash]=await Promise.all([", "const [atlas,line,swash]=reuse?.pool.surf??await Promise.all([");
  edit("makeTexture(w, h, f, i ? 8 : 16,", "makeTexture(w, h, f, reuse||i?8:16,");
  edit("lit: targets[0],", "pool:{env,lights,vertex,surf:[atlas,line,swash]},lit: targets[0],");
  return code;
}
// On this D3D backend depth24plus can select D32F. Ask for a packed
// depth/stencil attachment explicitly, then sample only depth. Never touch
// the main view or round a readback. Check the hardware values in the score.
function layout(code) {
  if (!process.argv.includes("--d24")) return code;
  const edit = (a, b) => (code = replace(code, a, b));
  assert.equal(code.split('(reuse?"depth24plus":"depth32float")').length, 4);
  code = code.replaceAll('(reuse?"depth24plus":"depth32float")', '(reuse?"depth24plus-stencil8":"depth32float")');
  const stencil = 'stencilLoadOp:"clear",stencilClearValue:0,stencilStoreOp:"discard"';
  edit(
    'depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" }',
    'depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store", ...(reuse?{' +
      stencil +
      "}:{}) }"
  );

  return code;
}
function dome(code) {
  code = replace(code, "const group = bind(sky, [", "const skyResources=[");
  code = replace(
    code,
    "texture(256, 64, data.transmittance),\n  ]);",
    "texture(256, 64, data.transmittance),\n  ];const group=bind(sky,skyResources);"
  );
  return replace(code, "    bytes: {", "    reflection:" + reflectedDome.toString() + ",\n    bytes: {");
}
function reflectedShader(code) {
  // Mirror mode suppresses the regional land march and solar disc, while retaining
  // the moon, sky scattering and horizon. Keep the sampled table bindings live.
  code = replace(code, "let hit=march(d,dist);", "var hit=-1.;if(camera.limits.y<.5){hit=march(d,dist);}");
  return replace(code, "if(dot(d,s.sunCentre.xyz)", "if(camera.limits.y<.5 && dot(d,s.sunCentre.xyz)");
}
function optics() {
  const { parameters, vertex, prepare } = local("./light.cjs");
  function install(source) {
    source = replace(
      source,
      "const bind = device.createBindGroup",
      `
    const parameters=${parameters.toString()};
    const attach=${attach.toString()};
    const lighting=attach(device,pipe,cfg.sealight,beach,buffer);
    const bind = device.createBindGroup`
    );
    source = replace(source, "p.setBindGroup(0, bind);", "p.setBindGroup(0, bind);p.setBindGroup(1,lighting.group);");
    source = replace(source, "q.writeBuffer(state, 0, changes);", "q.writeBuffer(state, 0, changes);lighting.update(camera);");
    // Auto layouts classify a non-comparison sampler as filtering even with nearest filters.
    // Match the mirror depth's real nearest hardware lookup in an explicit bind group.
    return replace(
      source,
      'layout: "auto",',
      `
 layout:(()=>{
 const both=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT;
 const tex={texture:{}},ubo={buffer:{}},ssbo={buffer:{type:"read-only-storage"}};
 const group=items=>device.createBindGroupLayout({entries:items.map((item,binding)=>({binding,visibility:both,...item}))});
 return device.createPipelineLayout({bindGroupLayouts:[
 group([ubo,tex,tex,{sampler:{}},tex,tex]),
 group([ubo,tex,tex,{texture:{sampleType:"depth"}},{sampler:{type:"non-filtering"}},ssbo,ssbo,ssbo,ssbo])
 ]});
 })(),`
    );
  }
  return {
    install,
    vertex,
    prepare: async (ocean, native, data, add, stage, dir, poses) => {
      const lit = await prepare(ocean, native, data, add, stage, null, poses);
      assert.deepEqual(lit.receipt.refs, []);
      let text = lit.output.helpers;
      text = replace(text, "var depthMap:texture_2d<f32>", "var depthMap:texture_depth_2d");
      text = replace(
        text,
        "let tap=textureSampleLevel(depthMap,nearest,saturate(uv),0.);\n     return bitcast<f32>(pack4x8unorm(tap));",
        "return textureSampleLevel(depthMap,nearest,saturate(uv),0);"
      );
      lit.output.helpers = text;
      return lit;
    },
  };
}
const glue = [makeReflection, makeCheck, reflectedEye].map((f) => f.toString()).join("\n");
edit("const sky=await createSky(device,cfg.sky,load,rock.lit,rock.depth);", "");
edit(
  "const sea = await createOcean",
  `
 const sky=await createSky(device,cfg.sky,load,rock.lit,rock.depth);
 const mirror=await makeReflection(device,main,sky,rock,load,building,ocean.sealight);
 rock.beach.mirror=mirror;
 const proof=cfg.witness?await makeCheck(device,mirror):null;
 const sea = await createOcean`
);
edit(
  "if (cfg.oceanLast) {",
  `
 mirror.encode(enc,camera);
 proof?.encode(enc);
 if (cfg.oceanLast) {`
);
edit('await put("id", ids);', 'await proof?.read(put);await put("id", ids);');
edit("sky.destroy();", "proof?.destroy();mirror.destroy();sky.destroy();");
edit("sand:rock.beachBytes", "mirror:mirror.bytes,sand:rock.beachBytes");
edit("(depth|id|light)$", "(depth|id|light|mirror|mirrorz)$");
edit('w * h * (m[2]==="light"', 'm[2].startsWith("mirror")?ocean.sealight.w*ocean.sealight.h*(m[2]==="mirror"?8:4):w * h * (m[2]==="light"');
edit('for (const k of ["depth", "id", "light"])', 'for (const k of ["depth", "id", "light",...(data.config.witness?["mirror","mirrorz"]:[])])');
edit(
  "const script = 'import",
  `
 data.config.witness=process.argv.includes("--witness");
 data.config.sky.reflected=glue.reflectedShader(data.config.sky.dome);
 data.source=glue.layout(glue.rock(data.source)+"\\n"+glue.browser+"\\n");
 assert.equal(data.config.main.meshes.length,13);
 assert.equal(data.config.main.diagnostics,false);
 assert(!Object.keys(data.config.ranges).some(k=>k.includes("mirror")));
 assert(!pass.includes("q.writeTexture({texture:colour}"));
 assert.equal(lighting.receipt.externalMirrorBytesPerPose,0);
 const script = 'import`
);
edit(
  'console.log("Prepared",w,h,offset, Object.keys(beachFiles));',
  `
 save("draw.mjs",script);save("pass.js",pass);save("mirror-sky.wgsl",data.config.sky.reflected);save("ocean.wgsl",code);save("rock.wgsl",data.config.main.shader);
 console.log("Prepared",w,h,offset,lighting.receipt);`
);
const run = new Function("require", "prepareSky", "createSky", "beachModule", "port", "optics", "glue", src);
async function main() {
  if (process.argv.includes("--check")) return console.log("Mirror host ready");
  const { prepareSky, createSky } = await import(pathToFileURL(root + "horizon/travel.mjs").href);
  const sky = dome(createSky.toString().replaceAll("\r\n", "\n"));
  const port = require(process.env.SURFACE_FILE || path.join(base, "surface.cjs"));
  assert(["lit", "infinite"].includes(process.argv[6]));
  await run(local(root + "beach/host.cjs").load, prepareSky, { toString: () => sky }, local(root + "beach/beach.cjs"), port, optics(), {
    browser: glue,
    rock,
    reflectedShader,
    layout,
  });
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
