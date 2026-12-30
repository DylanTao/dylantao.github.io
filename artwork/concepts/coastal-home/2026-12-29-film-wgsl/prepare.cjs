// Generate a four-target film replay from the archived offscreen replay.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = process.env.WORK;
const read = (k) => fs.readFileSync(path.join(root, k), "utf8").replaceAll("\r\n", "\n");
const save = (k, s) => fs.writeFileSync(path.join(root, k), s);
function patch(s, a, b) {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
}
function block(s, a, b, v) {
  const i = s.indexOf(a),
    j = s.indexOf(b, i);
  assert(i >= 0 && j > i, a);
  return s.slice(0, i) + v + s.slice(j);
}
const material = read("material.wgsl");
assert(material.includes("fn hash31("));
save("film-material.wgsl", material.split("fn hash31(")[0] + fs.readFileSync(path.join(__dirname, "film.wgsl"), "utf8"));
let src = read("shade.wgsl");
src = patch(src, "@location(1) albedo:vec4f,", "@location(1) blend:vec4f,\n @location(3) radiance:vec4f,");
src = block(src, " var m:Material;", " let view=", " let m=film(v,front);\n");
src = patch(
  src,
  "let reflected=environmentRay(view,m.normal,m.roughness);",
  "let reflected=select(environmentRay(view,m.normal,m.roughness),vec3f(0.),u.flags.z==1.);"
);
src = block(
  src,
  " return Outputs(",
  "\n}",
  [
    " let rgba=vec4f(mix(illum,u.fog.rgb,fog),m.alpha);",
    " let z=bitcast<f32>(textureLoad(baseZ,vec2i(v.clip.xy),0).r);",
    " return Outputs(rgba,select(vec4f(0.),rgba,v.clip.z<=z),vec4f(reflected,1.),vec4f(m.normal,m.roughness));",
  ].join("\n")
);
save("film-shade.wgsl", src);
let driver = read("full.cjs");
driver = patch(driver, '["material", "incident", "shade"]', '["film-material", "incident", "film-shade"]');
driver = patch(driver, "{ approach: [0, 2, 7], crossing: [0, 16] }", "{ approach: [0] }");
driver = patch(
  driver,
  "assert.equal(images[0], images.at(-1));",
  [
    "assert(!images && !raw.refs && raw.draws.length===1 && raw.triangles===124);",
    "assert.deepEqual(raw.states.map(x=>[x.ccw,x.cull,x.count,x.clock]),[[false,true,372,5],[true,true,372,5]]);",
    "for(const key of ['base','depth'])raw[key]=fs.readFileSync(path.join(root,'raw-'+group,'captures',key+'.bin')).toString('base64');",
  ].join("\n")
);
driver = block(
  driver,
  "        const { actual, control, repeat }",
  "        if (process.argv",
  [
    "        assert.equal(result.frames.length,raw.times.length);",
    "        for(const [t,row] of result.frames.entries()){",
    "          assert(row.repeat);",
    "          for(const [j,s] of row.pixels.entries())fs.writeFileSync(path.join(out,t+'-'+['raw','blend','normal','radiance','dark','unlit'][j]+'.bin'),Buffer.from(s,'base64'));",
    "        }",
    "        fs.writeFileSync(path.join(out,'device.json'),JSON.stringify({name:result.gpu,shots:result.frames.length,repeat:true,times:raw.times}));",
  ].join("\n") + "\n"
);
driver = patch(
  driver,
  'targets: [0, 1, 2].map(() => ({ format: "rgba16float" }))',
  [
    "targets:[0,1,2,3].map(i=>({format:'rgba16float',...(i===1?{blend:{",
    " color:{operation:'add',srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},",
    " alpha:{operation:'add',srcFactor:'one',dstFactor:'one-minus-src-alpha'}",
    "}}:{})}))",
  ].join("\n")
);
driver = patch(
  driver,
  "const maps = raw.maps;",
  [
    "const maps=raw.maps;",
    "const z=device.createTexture({size:[w,h],format:'r32uint',usage:U.TEXTURE_BINDING|U.COPY_DST});",
    "q.writeTexture({texture:z},Uint8Array.fromBase64(raw.depth),{bytesPerRow:w*4},[w,h]);",
    "const base=Uint8Array.fromBase64(raw.base);",
  ].join("\n")
);
driver = block(
  driver,
  "    const groupId=",
  "    const nm =",
  [
    "    const groupId=6;",
    "    if(d.name!=='coast_shared_tide_pool_sea_glass'||!d.ccw||u.isOrthographic||u.contactEnabled||u.metalness!==0||d.count!==372||u.roughness!==Math.fround(.11)||u.opacity!==1)throw Error('Unported material state');",
  ].join("\n") + "\n"
);
driver = patch(
  driver,
  "...incident.map((resource, i) => ({ binding: i + 2, resource })),",
  [
    "...incident.map((resource,i)=>({binding:i+2,resource})),",
    "{binding:8,resource:tex('poolDepth')},",
    "{binding:9,resource:{buffer:upload(new Float32Array([...u['surfPool[0]'],...u['surfPool[1]']]),B.UNIFORM)}},",
    "{binding:10,resource:z.createView()},",
  ].join("\n")
);
driver = patch(driver, "const textures = [0, 1, 2]", "const textures = [0, 1, 2, 3]");
driver = patch(driver, "U.RENDER_ATTACHMENT | U.COPY_SRC", "U.RENDER_ATTACHMENT | U.COPY_SRC | U.COPY_DST");
driver = patch(driver, "size: bytes * 3", "size: bytes * 4");
driver = patch(
  driver,
  "async function draw(control) {",
  "async function draw(t,control){\n q.writeTexture({texture:textures[1]},base,{bytesPerRow:w*8},[w,h]);"
);
driver = patch(
  driver,
  'textures.map((img) => ({ view: img.createView(), loadOp: "clear"',
  'textures.map((img,i) => ({ view: img.createView(), loadOp: i===1?"load":"clear"'
);
driver = patch(driver, "q.writeBuffer(d.ub, 66 * 4, new Float32Array([control]));", "q.writeBuffer(d.ub,64*4,new Float32Array([t,0,control]));");
driver = patch(driver, "const a = [0, 1, 2].map((i)", "const a = [0, 1, 2, 3].map((i)");
driver = block(
  driver,
  "  const actual = await draw(0),",
  "  if (errors.length)",
  [
    "  const frames=[];",
    "  for(const t of raw.times){",
    "    const actual=await draw(t,0),control=await draw(t,1),repeat=await draw(t,0);",
    "    frames.push({pixels:[...actual,control[0],control[1]],repeat:actual.every((img,i)=>img===repeat[i])});",
    "  }",
  ].join("\n") + "\n"
);
driver = patch(driver, "count, actual, control, noWell, repeat", "count, frames");
save("run-film.cjs", driver);
