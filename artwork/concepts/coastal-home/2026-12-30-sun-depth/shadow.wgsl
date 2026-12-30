// Shadow caster replay. Positions, instances, joint transforms and camera data are source inputs.
// No native clip positions, depth samples or framebuffer colors are bound here.
struct Draw {
  // Local offsets in words. Matrix offsets in mat4 units.
  ids: vec4u,       // draw, geometry kind, motion/weave code, firstInstance
  geo: vec4u,       // instance matrix, joint palette, joint indices, joint weights
  attr: vec4u,      // first attribute, second attribute, morph offsets
  mv: mat4x4f,
  proj: mat4x4f,
  model: mat4x4f,
  skinBind: mat4x4f,
  unbind: mat4x4f,
  normal: mat3x3f,
  wind: vec4f,
  sway: vec4f,
  time: vec4f,       // clock (isOrthographic for sheer), compliance, enabled, lag
  mean: vec4f,       // xyz + gust
  exposure: vec4f,
  phase: array<vec4f, 2>,
  scale: array<vec4f, 2>,
  yarn: vec4f,       // xy, forward, leak
  trans: vec4f,
}
@group(0) @binding(0) var<storage,read> draws: array<Draw>;
@group(0) @binding(1) var<storage,read> lookup: array<u32>;
@group(0) @binding(2) var<storage,read> mats: array<mat4x4f>;
@group(0) @binding(3) var<storage,read> data: array<f32>;

fn read3(i: u32) -> vec3f { return vec3f(data[i], data[i+1u], data[i+2u]); }
fn read4(i: u32) -> vec4f { return vec4f(read3(i), data[i+3u]); }

// Texture-fetched bone transforms contract the x product into a pre-rounded y.
// Ordinary camera and inverse-bind matrices use their usual column order.
fn bone(m: mat4x4f, p: vec4f) -> vec4f {
  let xy = fma(m[0],vec4f(p.x),m[1]*p.y);
  return fma(m[3],vec4f(p.w),fma(m[2],vec4f(p.z),xy));
}
// Three r164 skinning_vertex. Preserve the two-step multiply order and first-pair
// contraction found in the independent gull clip study, including zero-weight lanes.
fn deform(d: Draw, v: u32, pos: vec4f) -> vec4f {
  let p = d.skinBind * pos;
  let j = vec4u(read4(d.geo.z + v*4u)) + vec4u(d.geo.y);
  let w = read4(d.geo.w + v*4u);
  var s = fma(bone(mats[j.x],p), vec4f(w.x), (bone(mats[j.y],p))*w.y);
  s += (bone(mats[j.z],p))*w.z;
  s += (bone(mats[j.w],p))*w.w;
  return vec4f((d.unbind*s).xyz, 1.);
}

// wind-field.mjs / plant-motion.mjs. All wind is recomputed in object space.
fn unit(x: u32) -> f32 {
  var a = (x ^ (x >> 16u))*0x7feb352du;
  a = (a ^ (a >> 15u))*0x846ca68bu;
  return f32(a ^ (a >> 16u))*2.3283064365386963e-10;
}
fn gust(psi: f32, xi: f32) -> f32 {
  let cell = floor(psi/8.);
  var sum = 0.;
  for(var j=0; j<2; j++) {
    let n = cell-f32(j);
    let id = u32(i32(n)+65536)*3u;
    let u = psi-(fma(0.8,unit(id+2u),n))*8.;
    let shape = smoothstep(0.,1.2,u)*exp(-max(0.,u-1.2)/3.5)*(1.-smoothstep(7.2,9.6,u));
    let h = unit(id+1u);
    let strength = step(0.2,h)*(fma(0.65,smoothstep(0.2,1.,h),0.35));
    sum = fma(strength*fma(0.35,cos(fma(0.0897597901025655,xi,6.28318530717959*unit(id+3u))),0.65),shape,sum);
  }
  return fma(0.8,sum,0.871977881868102);
}
fn localBend(v: vec3f, m: mat4x4f) -> vec3f {
  let x=m[0].xyz; let y=m[1].xyz; let z=m[2].xyz;
  return vec3f(dot(v,x)/dot(x,x), dot(v,y)/dot(y,y), dot(v,z)/dot(z,z));
}
fn flora(d: Draw, v: u32, p: vec4f, frame: mat4x4f) -> vec4f {
  if (d.sway.y<=0.) { return p; }
  let s = (frame*p).xz;
  let dir = d.wind.xy;
  let across = vec2f(-dir.y,dir.x);
  let psi = d.time.x-dot(s,dir)/max(d.wind.w,0.5);
  let speed = d.wind.z*gust(psi-2./d.sway.y,dot(s,across));
  let push = d.sway.x*pow(max(speed,0.),1.4);
  let rock = fma(0.3,sin(fma(d.sway.y,psi,1.3*sin(dot(s,vec2f(0.23,-0.41))))),1.);
  let veer = 0.14*(fma(0.4,sin(fma(0.483321946706122,psi,4.1)),0.6*sin(fma(0.169815819112962,psi,1.3))));
  let head = (fma(vec2f(rock),dir,veer*across));
  let phase = dot(s,vec2f(3.1,2.3));
  // ANGLE contracts (speed - 0.6)/(6 - 0.6) in the flutter smoothstep.
  // Fuse the affine transform before evaluating its Hermite polynomial.
  let ratio = clamp(fma(speed, f32(1./5.4), f32(-0.6/5.4)), 0., 1.);
  let amount = d.sway.z*(ratio*ratio*(3.-2.*ratio));
  let swing = vec2f(sin(d.time.x*17.+phase),cos(d.time.x*13.+1.3*phase));
  var lean = fma(vec2f(push),head,amount*swing);
  let reach = length(lean);
  let limit = 0.35*d.sway.w;
  if (reach>limit) { lean *= limit/reach; }
  let b = localBend(vec3f(lean.x,-dot(lean,lean)/(2.*d.sway.w),lean.y),frame);
  let weight = data[d.attr.x+2u*v];
  return fma(vec4f(weight*weight),vec4f(b,0.),p);
}
fn plant(d: Draw, v: u32, pos: vec4f) -> vec4f {
  let weight = data[d.attr.y+v];
  if (weight<=0. || d.time.z<=0.) { return pos; }
  let p = (d.model*vec4f(read3(d.attr.x+v*3u),1.)).xyz;
  var sum = vec3f(0.);
  sum += vec3f(-0.0534916739144465,0.253139059939750,0.0256760034789343)*sin(dot(p,vec3f(0.787851710256525,0.204841444666696,-0.378168820923132))+d.phase[0].x)*d.scale[0].x;
  sum += vec3f(0.0157667164322999,0.207435839930006,-0.0286667571496362)*sin(dot(p,vec3f(-0.623127551494062,0.203932653216238,1.13295918453466))+d.phase[0].y)*d.scale[0].y;
  sum += vec3f(-0.0545886211858471,0.110705723764898,-0.131012690846033)*sin(dot(p,vec3f(0.450391463986201,1.50130487995400,1.08093951356688))+d.phase[0].z)*d.scale[0].z;
  sum += vec3f(0.0768762905545191,0.126122337856796,0.0261379387885365)*sin(dot(p,vec3f(2.08408355747204,-1.41717681908099,0.708588409540494))+d.phase[0].w)*d.scale[0].w;
  sum += vec3f(0.0281413021866770,0.0943238309447845,0.0686373224065293)*sin(dot(p,vec3f(-1.10208470939815,2.28480976338640,-2.68801148633695))+d.phase[1].x)*d.scale[1].x;
  sum += vec3f(-0.0433337094388670,0.0655009780019434,0.0152253573704127)*sin(dot(p,vec3f(4.04464096514882,3.00615206869169,-1.42109006883607))+d.phase[1].y)*d.scale[1].y;
  let indoor = p.z>d.exposure.x;
  let share = select(d.exposure.z,d.exposure.y,indoor);
  let xz = vec2f(p.x,select(p.z,d.exposure.x,indoor));
  let psi = d.time.x-dot(xz,d.wind.xy)/max(d.wind.w,0.5);
  let envelope = select(1.,gust(psi-d.time.w,dot(xz,vec2f(-d.wind.y,d.wind.x))),d.exposure.w>0.);
  let field = share*(d.mean.xyz*envelope+d.mean.w*sum)*d.time.y*d.time.z;
  var b = vec3f(field.x,0.,field.z);
  if(d.exposure.w>0.) { b*=inverseSqrt(1.+dot(b,b)/0.000225); }
  return pos+vec4f(weight*localBend(b,d.model),0.);
}

struct Vary {
  @builtin(position) clip: vec4f,
  @location(0) zw: vec2f,
  @location(1) @interpolate(flat) draw: u32,
  @location(2) n: vec3f,
  @location(3) t: vec3f,
  @location(4) point: vec3f,
}
@vertex fn vs(@location(0) position: vec3f, @builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Vary {
  let idx = lookup[i];
  let d = draws[idx];
  var p = vec4f(position,1.);
  var n = vec3f(0.);
  var t = vec3f(0.);
  if(d.ids.z==1u) {
    var frame = d.model;
    if(d.ids.y==1u) { frame = frame*mats[d.geo.x+i-d.ids.w]; }
    p = flora(d,v,p,frame);
  } else if(d.ids.z==2u) {
    p = plant(d,v,p);
  } else if(d.ids.z==3u) {
    n = normalize(d.normal*read3(d.attr.x+3u*v));
    t = (d.mv*vec4f(read3(d.attr.y+3u*v),0.)).xyz;
  }
  if(d.attr.w>0u) {
    p = vec4f(p.xyz*d.trans.w,1.);
    for(var j=0u; j<d.attr.w; j++) {
      let a = d.attr.z+2u*j;
      p += vec4f(read3(bitcast<u32>(data[a])+3u*v)*data[a+1u],0.);
    }
  }
  if(d.ids.y==1u) { p = mats[d.geo.x+i-d.ids.w]*p; }
  if(d.ids.y==2u) { p = deform(d,v,p); }
  let view = d.mv*p;
  let clip = d.proj*view;
  // WebGPU's first texture row is GL's first readPixels row here.
  return Vary(vec4f(clip.x,-clip.y,(clip.z+clip.w)*0.5,clip.w),clip.zw,idx,n,t,view.xyz);
}

// sheer-fabric.mjs. Follow the GL uniform, not the camera class.
// r164 leaves isOrthographic false on these MeshDepthMaterial draws.
fn passes(d: Draw, v: Vary) -> bool {
  let n = normalize(v.n);
  let proj = v.t-n*dot(n,v.t);
  let side = select(vec3f(1.,0.,0.),vec3f(0.,1.,0.),abs(n.y)<0.9);
  let t = normalize(select(cross(n,side),proj,dot(proj,proj)>1e-8));
  let w = select(normalize(-v.point),vec3f(0.,0.,1.),d.time.x>0.);
  let wn = abs(dot(w,n))+1e-4;
  let wt = dot(w,t);
  let wb = dot(w,cross(n,t));
  let across = wn*inverseSqrt(wn*wn+wt*wt);
  let along = wn*inverseSqrt(wn*wn+wb*wb);
  let openArea = max(0.,1.-d.yarn.x/across)*max(0.,1.-d.yarn.y/along);
  let transmission = openArea+(1.-openArea)*dot(d.trans.xyz,vec3f(0.3333))*d.yarn.z*d.yarn.w;
  let q = vec2u(v.clip.xy)%vec2u(3u);
  var bayer = array<f32,9>(0.,7.,3.,6.,5.,2.,4.,1.,8.);
  return (bayer[q.x+3u*q.y]+0.5)/9. < transmission;
}
// A binary32 shadow attachment resolves near-coplanar ties that GL D24 leaves tied.
// Round z*(2^24-1) without first losing the low bits of that product. The 2^-24
// multiplier makes the integer code exact and monotone in a depth32float target.
fn q24(z: f32) -> f32 {
  let scaled = z*16777216.;
  let base = floor(scaled);
  return (base+round((scaled-base)-z))*(1./16777216.);
}
struct Result { @location(0) packed: vec4f, @location(1) owner: u32, @builtin(frag_depth) testZ: f32 }
@fragment fn fs(v: Vary) -> Result {
  let d = draws[v.draw];
  if(d.ids.z==3u && passes(d,v)) { discard; }
  // Three.depth_frag recomputes depth from the interpolated GL clip pair,
  // rather than packing the position.z delivered by the rasterizer.
  let z = 0.5*v.zw.x/v.zw.y+0.5;
  let r = vec4f(fract(z*vec3f(16777216.,65536.,256.)),z);
  return Result(vec4f(r.x,r.yzw-r.xyz*(1./256.))*(256./255.),d.ids.x,q24(v.clip.z));
}
