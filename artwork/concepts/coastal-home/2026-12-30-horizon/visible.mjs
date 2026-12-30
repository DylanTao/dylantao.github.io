import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

// See atmosphere.mjs. Evaluate derivatives uniformly across lanes, even outside each disc.
const discs = `
@group(0) @binding(7) var transmission:texture_2d<f32>;
fn transmittance(d:vec3f, height:f32)->vec3f{
 let r = 6360. + height;
 let h = sqrt(6460.*6460.-6360.*6360.);
 let rho = sqrt(max(0.,r*r - 6360.*6360.));
 let dist = max(0.,-r*d.y+sqrt(max(0.,r*r*(d.y*d.y-1.)+6460.*6460.)));
 let closest = 6460.-r;
 let uv = saturate(vec2f((dist-closest)/(rho+h-closest),rho/h));
 let res = vec2f(256.,64.);
 return textureSampleLevel(transmission,linearS,.5/res+uv*(1.-1./res),0.).xyz;
}
fn discUV(d:vec3f,c:vec3f,radius:f32,squash:f32)->vec3f{
 let right=normalize(cross(c,vec3f(0.,1.,0.)));
 let up=cross(right,c);
 let q=vec2f(dot(d,right),dot(d,up)/squash)/radius;
 let r2=dot(q,q);
 let aa=max(fwidth(r2),.0001);
 return vec3f(1.-smoothstep(1.-aa,1.+aa,r2),q);
}
fn mariaAt(q:vec2f,c:vec2f,weight:f32)->f32{
 return exp(-dot(q-c,q-c)*weight);
}
fn discs(d:vec3f,height:f32)->vec3f{
 let solar=discUV(d,s.sunCentre.xyz,s.sunDisc.w,s.sunCentre.w);
 let lunar=discUV(d,s.moon.xyz,s.moonDisc.x,1.);
 var result=vec3f(0.);
 if(dot(d,s.sunCentre.xyz)>=cos(s.sunDisc.w*1.6)){
  let mu=sqrt(max(0.,1.-dot(solar.yz,solar.yz)));
  let radiance=s.sunDisc.xyz*transmittance(d,height)*((1.-.6*(1.-mu))/.8)*solar.x;
  let l=dot(radiance,vec3f(.2126,.7152,.0722));
  result=radiance*min(1.,20./max(l,.000001));
 }
 if(s.moonDisc.w>0. && dot(d,s.moon.xyz)>=cos(s.moonDisc.x*1.6) && lunar.x>0.){
  let right=normalize(cross(s.moon.xyz,vec3f(0.,1.,0.)));
  let up=cross(right,s.moon.xyz);
  let q=lunar.yz;
  let z=sqrt(max(0.,1.-dot(q,q)));
  let normal=q.x*right+q.y*up-z*s.moon.xyz;
  let incidence=max(0.,dot(normal,s.moonSun.xyz));
  let light=2.*incidence/(incidence+max(.05,z));
  var maria=mariaAt(q,vec2f(-.32,.38),14.);
  maria+=.8*mariaAt(q,vec2f(.18,.36),22.);
  maria+=.9*mariaAt(q,vec2f(.34,.08),16.);
  maria+=.7*mariaAt(q,vec2f(-.55,-.05),7.);
  maria+=.5*mariaAt(q,vec2f(-.1,-.38),18.);
  let albedo=1.-.38*saturate(maria);
  let earthshine=vec3f(.0016,.0019,.0024)*s.moonDisc.y;
  result+=(s.moonDisc.y*light*albedo*vec3f(1.,.985,.96)+earthshine)*transmittance(d,height)*lunar.x;
 }
 return result;
}`;

function visibleDome(source) {
  let out = source.slice(source.indexOf("struct Dome"));
  function edit(a, b) {
    if (out.split(a).length !== 2) throw Error("Sky anchor " + a);
    out = out.replace(a, b);
  }
  edit("bounds:vec4f, terrain:vec4f,", "bounds:vec4f, terrain:vec4f, sunCentre:vec4f, sunDisc:vec4f, moonDisc:vec4f, moonSun:vec4f,");
  edit(
    "struct Face {view:mat4x4f, projection:mat4x4f}",
    "struct Face {view:mat4x4f, projection:mat4x4f, model:mat4x4f, cameraView:mat4x4f, eye:vec4f, limits:vec4f}"
  );
  edit("q.w,q.w),p);", "q.w,q.w),(camera.model*vec4f(p,1.)).xyz-camera.eye.xyz);");
  edit("fn skyLookup", discs + "\nfn skyLookup");
  edit("let h=normalize(light-d);", "if(light.y<=-.01){return 0.;} let h=normalize(light-d);");
  edit("d.y>s.terrain.w", "d.y>camera.limits.x");
  edit(
    "let drop=.87",
    `let eye=camera.eye.xyz;
 let rasterExit=camera.eye.w/max(-(camera.cameraView*vec4f(d,0.)).z,.001);
 let safe=sign(d.xz+vec2f(1e-9))*max(abs(d.xz),vec2f(.000001));
 let t0=(vec2f(-36.,-24.)-eye.xz)/safe;
 let t1=(vec2f(76.,32.)-eye.xz)/safe;
 let tNear=min(t0,t1);
 let tFar=max(t0,t1);
 let entrance=max(tNear.x,tNear.y);
 let exitTime=min(min(tFar.x,tFar.y),rasterExit);
 let drop=.87`
  );
  edit("405./rise", "(405.-eye.y)/rise");
  edit("0.>surface(vec2f(0.))", "eye.y>surface(eye.xz)");
  edit("if(t>end){break;}", "if(t>end){break;} if(rasterExit>2. && t>=entrance && t<exitTime){ t=exitTime+.01;prev=t;outside=true;continue; }");
  edit("let q=d*m;", "let q=eye+d*m;");
  assert.equal(out.split("let p=d*t;").length, 3);
  out = out.replaceAll("let p=d*t;", "let p=camera.eye.xyz+d*t;");
  edit("let h=s.nightZ.w;", "let h=max(1.,camera.eye.y+s.nightZ.w); let bodies=discs(d,h*.001);");
  edit("else if(above){color=sky(d);}", "else if(above){color=sky(d)+bodies;}");
  edit("s.ambient.w*horizon,1.", "s.ambient.w*horizon,15.");
  return out;
}

// No inputs from the reference renderer. Reuse the stable June 21, 15:00 Pacific study.
export async function prepareSky(siteRoot = process.cwd()) {
  assert.equal(resolve(siteRoot), process.cwd(), "Run from the site root");
  const site = (p) => import(pathToFileURL(resolve(siteRoot, p)).href);
  const archive = "artwork/concepts/coastal-home/2026-12-30-sun-sky/";
  const { buildDay } = await site(archive + "day.mjs");
  const { shaders } = await site(archive + "stage.mjs");
  const { cover, dome } = shaders(6);
  const config = { cover, dome: visibleDome(dome) };
  const { geometry, faces, planes, params, indices, ...data } = await buildDay(6);
  assert.deepEqual(Array.from(params.slice(37, 39)), [1, 2]);
  const { createAtmosphere } = await site("assets/js/home-scene/atmosphere.mjs");
  const { ATMOSPHERE, buildTransmittanceTable } = await site("assets/js/home-scene/atmosphere-model.mjs");
  const { coastalDaylight } = await site("assets/js/home-scene/daylight.mjs");
  const atmo = createAtmosphere({ compile() {}, getRenderTarget() {}, setRenderTarget() {}, render() {} }, { weather: null });
  const dateKey = "2026-06-21",
    minute = 900;
  const state = atmo.update({ dateKey, minute, daylight: coastalDaylight(dateKey, minute) });
  const u = atmo.uniforms;
  assert(!state.marine && !state.overcast && u.atmoSkyViewScale.value === 1);
  assert.deepEqual(new Float32Array(u.atmoSun.value.toArray()), params.slice(0, 3));
  data.params = new Float32Array([
    ...params,
    ...u.atmoSunCentre.value.toArray(),
    u.atmoSunSquash.value,
    ...u.atmoSunDisc.value.toArray(),
    ...u.atmoMoonDisc.value.toArray(),
    ...u.atmoMoonSun.value.toArray(),
    0,
  ]);
  atmo.dispose();
  const t = buildTransmittanceTable(256, 64, ATMOSPHERE, 96);
  data.transmittance = new Float16Array(t.width * t.height * 4);
  for (let i = 0; i < t.width * t.height; i++) {
    data.transmittance.set(t.data.subarray(3 * i, 3 * i + 3), 4 * i);
    data.transmittance[4 * i + 3] = 1;
  }
  assert(indices.every((v) => v < 65536));
  data.indices = Uint16Array.from(indices);
  const blobs = {};
  for (const [name, a] of Object.entries(data)) blobs["sky-" + name] = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  return { config, blobs };
}

// Self-contained browser function. The two terrain maps are rendered once from geometry.
export async function createSky(device, config, load, lit, depth) {
  const B = GPUBufferUsage,
    T = GPUTextureUsage,
    q = device.queue;
  const owned = [],
    temp = [];
  let buffers = 0,
    textures = 0,
    setupBuffers = 0,
    upload = 0;
  function makeBuffer(source, usage, setup = false, firstFrame = false) {
    const b = device.createBuffer({ size: source.byteLength, usage: usage | B.COPY_DST });
    (setup ? temp : owned).push(b);
    if (setup) setupBuffers += b.size;
    else buffers += b.size;
    if (!firstFrame) {
      q.writeBuffer(b, 0, source);
      upload += b.size;
    }
    return b;
  }
  function texture(w, h, data = null) {
    const t = device.createTexture({ size: [w, h], format: "rgba16float", usage: T.TEXTURE_BINDING | (data ? T.COPY_DST : T.RENDER_ATTACHMENT) });
    owned.push(t);
    textures += w * h * 8;
    if (data) {
      if (data.byteLength !== w * h * 8) throw Error("Sky texture size mismatch");
      q.writeTexture({ texture: t }, data, { bytesPerRow: w * 8 }, [w, h]);
      upload += data.byteLength;
    }
    return t.createView();
  }
  async function pipeline(code, vs, fs, format, width, depthStencil, primitive) {
    const module = device.createShaderModule({ code });
    const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (errors.length) throw Error(errors.map((m) => m.lineNum + ":" + m.message).join("\n"));
    return device.createRenderPipelineAsync({
      layout: "auto",
      vertex: {
        module,
        entryPoint: vs,
        buffers: [{ arrayStride: 4 * width, attributes: [{ shaderLocation: 0, format: "float32x" + width, offset: 0 }] }],
      },
      fragment: { module, entryPoint: fs, targets: [{ format }] },
      depthStencil,
      primitive,
    });
  }
  function bind(p, resources) {
    return device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: resources.map((resource, binding) => ({ resource, binding })) });
  }
  const names = ["params", "sky", "transmittance", "region", "project", "ground", "groundIndex", "canopy", "canopyIndex", "vertices", "indices"];
  const [cover, sky, all] = await Promise.all([
    pipeline(config.cover, "canopy", "highest", "rgba16float", 4, { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less-equal" }),
    pipeline(
      config.dome,
      "sphere",
      "dome",
      "rgba32float",
      3,
      { format: "depth32float", depthWriteEnabled: false, depthCompare: "equal" },
      { frontFace: "cw", cullMode: "front" }
    ),
    Promise.all(names.map((k) => load("sky-" + k))),
  ]);
  const data = Object.fromEntries(names.map((k, i) => [k, all[i]]));
  const overhead = bind(cover, [{ buffer: makeBuffer(data.project, B.UNIFORM, true) }]);
  const terrainDepth = device.createTexture({ size: [640, 464], format: "depth24plus", usage: T.RENDER_ATTACHMENT });
  temp.push(terrainDepth);
  const terrain = terrainDepth.createView(),
    pre = device.createCommandEncoder();
  const near = ["ground", "canopy"].map((name) => {
    const v = makeBuffer(data[name], B.VERTEX, true);
    const i = makeBuffer(data[name + "Index"], B.INDEX, true);
    const view = texture(640, 464);
    const pass = pre.beginRenderPass({
      colorAttachments: [{ view, loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" }],
      depthStencilAttachment: { view: terrain, depthLoadOp: "clear", depthClearValue: 1, depthStoreOp: "discard" },
    });
    pass.setPipeline(cover);
    pass.setVertexBuffer(0, v);
    pass.setIndexBuffer(i, "uint32");
    pass.setBindGroup(0, overhead);
    pass.drawIndexed(i.size / 4);
    pass.end();
    return view;
  });
  const params = makeBuffer(data.params, B.UNIFORM);
  const dynamic = new Float32Array(72);
  const face = makeBuffer(dynamic, B.UNIFORM, false, true);
  const vertices = makeBuffer(data.vertices, B.VERTEX),
    indices = makeBuffer(data.indices, B.INDEX);
  const group = bind(sky, [
    { buffer: params },
    device.createSampler({ minFilter: "linear", magFilter: "linear" }),
    texture(192, 108, data.sky),
    ...near,
    texture(320, 320, data.region),
    { buffer: face },
    texture(256, 64, data.transmittance),
  ]);
  q.submit([pre.finish()]);
  for (const x of temp) x.destroy();
  const view = lit.createView(),
    z = depth.createView();
  const desc = [false, true].map((clear) => ({
    colorAttachments: [{ view, loadOp: clear ? "clear" : "load", storeOp: "store", clearValue: [0, 0, 0, 0] }],
    depthStencilAttachment: { view: z, depthLoadOp: clear ? "clear" : "load", depthStoreOp: "store", depthClearValue: 1 },
  }));
  const total = buffers + textures;
  // depth24plus physical storage is device-dependent; count one 32-bit texel here.
  const setupDepthEstimate = 640 * 464 * 4;
  let model, mv;
  return {
    bytes: {
      buffers,
      textures,
      total,
      upload,
      setupBuffers,
      setupDepthEstimate,
      peakEstimate: total + setupBuffers + setupDepthEstimate,
      update: dynamic.byteLength,
    },
    encode(encoder, camera, options) {
      const inv = camera.matrixWorldInverse;
      const { x, y, z } = camera.position;
      model ??= inv.clone();
      mv ??= inv.clone();
      const radius = (camera.far * 0.85) / 120;
      model.makeScale(radius, radius, radius).setPosition(x, y, z);
      mv.multiplyMatrices(inv, model).toArray(dynamic, 0);
      camera.projectionMatrix.toArray(dynamic, 16);
      model.toArray(dynamic, 32);
      inv.toArray(dynamic, 48);
      dynamic[64] = x;
      dynamic[65] = y;
      dynamic[66] = z;
      dynamic[67] = camera.far;
      dynamic[68] = Math.min(0.6, Math.max(0.12, (250 - y) / 400));
      q.writeBuffer(face, 0, dynamic);
      const p = encoder.beginRenderPass(desc[options?.clear ? 1 : 0]);
      p.setPipeline(sky);
      p.setBindGroup(0, group);
      p.setVertexBuffer(0, vertices);
      p.setIndexBuffer(indices, "uint16");
      p.drawIndexed(indices.size / 2);
      p.end();
    },
    destroy() {
      for (const x of owned) x.destroy();
    },
  };
}
