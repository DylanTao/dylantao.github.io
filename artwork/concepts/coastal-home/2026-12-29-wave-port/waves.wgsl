// Offshore subset of ocean-spectrum.mjs, wind-field.mjs, sea-optics.mjs and environment.mjs.
// run.cjs serves this module privately. draw.mjs fills the constants from the site.
struct State {
  projection: mat4x4f,
  eyeTime: vec4f,
  turnOrigin: vec4f,
  wind: vec4f,
  scale: array<vec4f, 3>,
  waveA: array<vec4f, 10>,
  waveB: array<vec4f, 10>,
  rippleA: array<vec4f, 12>,
  rippleB: array<vec4f, 12>,
};
@group(0) @binding(0) var<uniform> ocean: State;
struct Field { displacement: vec3f, tx: vec3f, tz: vec3f, variance: f32 }

fn turn(d: vec2f) -> vec2f {
  let t = ocean.turnOrigin.xy;
  return vec2f(d.x*t.x+d.y*t.y, d.y*t.x-d.x*t.y);
}

fn field(p: vec2f, footprint: f32) -> Field {
  var f = Field(vec3f(0),vec3f(1,0,0),vec3f(0,0,1),0.);
  for (var i = 0u; i < 10u; i++) {
    let shape = ocean.waveA[i];
    let motion = ocean.waveB[i];
    let sea = motion.w > .5;
    let d = select(shape.xy,turn(shape.xy),sea);
    let k = shape.z;
    let a = shape.w * select(1.,ocean.scale[i/4u][i%4u],sea);
    let q = motion.x;
    let weight = exp(-.5*k*k*footprint*footprint);
    let phase = k*dot(d,p)-motion.y*ocean.eyeTime.w+motion.z;
    let s = sin(phase);
    let c = cos(phase);
    let ak = a*weight*k;
    f.displacement += a*weight*vec3f(q*d.x*c,s,q*d.y*c);
    f.tx += vec3f(-q*ak*d.x*d.x*s,ak*d.x*c,-q*ak*d.x*d.y*s);
    f.tz += vec3f(-q*ak*d.x*d.y*s,ak*d.y*c,-q*ak*d.y*d.y*s);
    f.variance += .5*a*a*k*k*(1.-weight*weight);
  }
  return f;
}

// lowbias32, Chris Wellons. Keep the integer hash in both gusts and phase noise.
fn hash(x: u32) -> u32 {
  let a = (x ^ (x>>16u))*0x7feb352du;
  let b = (a ^ (a>>15u))*0x846ca68bu;
  return b ^ (b>>16u);
}
fn unit(x: u32) -> f32 { return f32(hash(x))*2.3283064365386963e-10; }
fn corner(c: vec2u) -> f32 { return f32(hash((c.x*0x8da6b343u) ^ (c.y*0xd8163841u))); }
fn seaNoise(p: vec2f) -> f32 {
  let c = vec2u(vec2i(floor(p))+vec2i(65536));
  let f = fract(p);
  let s = f*f*(3.-2.*f);
  let a = mix(corner(c),corner(c+vec2u(1,0)),s.x);
  let b = mix(corner(c+vec2u(0,1)),corner(c+vec2u(1,1)),s.x);
  return mix(a,b,s.y)*2.3283064e-10;
}
fn gust(world: vec2f) -> f32 {
  let wind = ocean.wind;
  let psi = ocean.eyeTime.w-dot(world,wind.xy)/max(wind.w,.5)-LAG;
  let xi = dot(world,vec2f(-wind.y,wind.x));
  let cell = floor(psi/CELL);
  var sum = 0.;
  for(var j=0;j<2;j++){
    let n = cell-f32(j);
    let id = u32(i32(n)+65536)*3u;
    let u = psi-(n+.8*unit(id+2u))*CELL;
    let shape = smoothstep(0.,RISE,u)*exp(-max(0.,u-RISE)/DECAY)*(1.-smoothstep(CUT0,CUT1,u));
    let h = unit(id+1u);
    let strength = step(PRESENCE,h)*(.35+.65*smoothstep(PRESENCE,1.,h));
    sum += strength*(.65+.35*cos(FREQ*xi+TAU*unit(id+3u)))*shape;
  }
  return BASE+AMP*sum;
}
fn ripples(p: vec2f, footprint: f32) -> vec3f {
  let speed = max(ocean.wind.z*gust(p+ocean.turnOrigin.zw),0.);
  let gain = clamp(sqrt((SLOPE0+SLOPE1*speed)/SLOPE_REF)*(.35+.65*smoothstep(ON0,ON1,speed)),LO,HI);
  let rot = vec2f(.8*p.x-.6*p.y,.6*p.x+.8*p.y);
  let shift = vec2f(seaNoise(p*BEND0),seaNoise(rot*BEND1+41.))*7.8;
  var slope = vec2f(0);
  var variance = 0.;
  for (var i=0u;i<12u;i++) {
    let shape = ocean.rippleA[i];
    let motion = ocean.rippleB[i];
    let d = turn(shape.xy);
    let k = shape.z;
    let a = shape.w*gain;
    let weight = exp(-.5*k*k*footprint*footprint);
    if(weight>.002) {
      let phase = k*dot(d,p)-motion.x*ocean.eyeTime.w+motion.y+dot(shift,motion.zw);
      slope += d*(a*k*weight*cos(phase));
    }
    variance += .5*a*a*k*k*(1.-weight*weight);
  }
  return vec3f(slope,variance);
}

struct Surface {
  @builtin(position) clip: vec4f,
  @location(0) p: vec2f,
  @location(1) world: vec3f,
};
@vertex fn waves(@location(0) point: vec3f) -> Surface {
  let f = field(point.xz,1.1);
  let world = point + f.displacement + vec3f(ocean.turnOrigin.z,LEVEL,ocean.turnOrigin.w);
  var clip = ocean.projection*vec4f(world,1.);
  clip.z = (clip.z+clip.w)*.5;
  return Surface(clip,point.xz,world);
}
fn fresnel(cosine: f32) -> f32 {
  let c = saturate(cosine);
  let t = sqrt(1.-(1.-c*c)/IOR2);
  let s = (c-IOR*t)/(c+IOR*t);
  let q = (IOR*c-t)/(IOR*c+t);
  return .5*(s*s+q*q);
}
// seaReflectance restricted to a clear 14 m column, no return from the bottom.
fn column(cosSun: f32, cosView: f32) -> vec3f {
  let u = (SEA_U*KAPPA)/KAPPA;
  let deep = (.07+.155*pow(u,vec3f(.752)))*u;
  let down = 1./max(cosSun,.05);
  let up = 1.2*sqrt(1.+2.*u)*(1./max(cosView,.05));
  let water = clamp(deep*(1.-1.03*exp(-(down+up)*KAPPA*14.)),vec3f(0),vec3f(.3));
  return .5*water/(1.-1.5*water);
}
@fragment fn pacific(in: Surface) -> @location(0) vec4f {
  let footprint = max(length(dpdx(in.p)),length(dpdy(in.p)));
  var f = field(in.p,footprint);
  let ripple = ripples(in.p,footprint);
  f.tx.y += ripple.x;
  f.tz.y += ripple.y;
  let n = normalize(cross(f.tz,f.tx));
  let rough = clamp(pow(pow(.14,4.)+(f.variance+ripple.z),.25),.14,.65);
  let eye = normalize(ocean.eyeTime.xyz-in.world);
  let sun = normalize(vec3f(.14,.28,-1.));
  let cosSun = -refract(-sun,vec3f(0,1,0),1./IOR).y;
  let cosView = -refract(-eye,n,1./IOR).y;
  let sea = column(cosSun, cosView);
  // Common lab sky, sun lobe and display transform. No scene reflection or foam.
  let ray = reflect(-eye,n);
  let sky = mix(vec3f(1.2,.84,.58),vec3f(.14,.36,.69),smoothstep(0.,.58,ray.y));
  let width = rough*rough*rough*rough;
  let sunspot = width/pow(1.-saturate(dot(ray,sun))+width,2.);
  let colour = mix(sea*(12.+9.*max(0.,dot(n,sun))),sky+vec3f(1.,.74,.40)*sunspot*.19,fresnel(dot(n,eye)));
  return vec4f(pow(colour/(1.+colour),vec3f(1./2.2)),1.);
}
