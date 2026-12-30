// Analytic coastal haze. See air.mjs for the 6352-byte block.
// depth and uv use GL coordinates. Pass resolved scene-linear RGBA16F color.
// This function does not model volumetrics, dome, cuts or crowns.
struct AnalyticAir {
  inverseProjection: mat4x4f,
  world: mat4x4f,
  layer: vec4f,     // density, height, albedo, sea level
  sun: vec4f,       // direction, fraction of sky-view row 45
  scale: vec4f,     // RGB, sky shoulder
  night: vec4f,     // horizon RGB, land dissolve start
  sea: vec4f,       // min x, max x, min z, max z
  sky: array<vec4f,384>,
}
@group(0) @binding(0) var<uniform> airU: AnalyticAir;

fn airHorizon(d:vec3f)->vec3f {
  var azimuth=vec2f(1.,0.);
  if (length(d.xz)>1e-5) { azimuth=normalize(d.xz); }
  let lightCos=dot(azimuth,normalize(airU.sun.xz));
  let col=191.*sqrt(clamp(.5-.5*lightCos,0.,1.));
  let i=u32(col);
  let j=min(191u,i+1u);
  let a=mix(airU.sky[i].rgb,airU.sky[j].rgb,fract(col));
  let b=mix(airU.sky[192u+i].rgb,airU.sky[192u+j].rgb,fract(col));
  let sky=mix(a,b,airU.sun.w)*airU.scale.rgb;
  let shoulder=1.+dot(sky,vec3f(.2126,.7152,.0722))/airU.scale.w;
  return sky/shoulder+airU.night.rgb;
}

fn analyticHaze(color:vec4f,uv:vec2f,depth:f32)->vec4f {
  let unsupported=vec4f(0.,0.,0.,-1.);
  if (!(depth>=0. && depth<.999999 && all(uv>=vec2f(0.)) && all(uv<=vec2f(1.)))) {
    return unsupported;
  }
  let p=airU.inverseProjection*vec4f(2.*uv-1.,2.*depth-1.,1.);
  let eye=airU.world[3].xyz;
  let ray=(airU.world*vec4f(p.xyz/p.w,0.)).xyz;
  let dist=length(ray);
  if (!(dist>0. && dist<=airU.night.w)) { return unsupported; }
  let d=ray/dist;
  if (eye.y+d.y*dist<airU.layer.w+.6) {
    let across=select(vec2f(1e-5),d.xz,abs(d.xz)>vec2f(1e-5));
    let bounds=select(airU.sea.xz,airU.sea.yw,across>=vec2f(0.));
    let edge=(bounds-eye.xz)/across;
    if (dist>.55*max(min(edge.x,edge.y),1.)) { return unsupported; }
  }
  let base=airU.layer.x*exp(-max(.5,eye.y-airU.layer.w)/airU.layer.y);
  let k=d.y/airU.layer.y;
  var tau=base*dist;
  if (abs(k*dist)>=1e-4) { tau=base*(1.-exp(-k*dist))/k; }
  let T=exp(-tau);
  return vec4f(color.rgb*T+(1.-T)*airU.layer.z*airHorizon(d),color.a);
}
