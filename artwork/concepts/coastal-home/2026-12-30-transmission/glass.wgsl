struct Camera { projection:mat4x4f, view:mat4x4f };
struct Input { p:vec4f, n:vec4f, v:vec4f, scale:vec4f, absorption:vec4f, pigment:vec4f, spec:vec4f };
struct Result { value:vec4f, raw:vec4f, uv:vec4f };
@group(0) @binding(0) var glass:texture_2d<f32>;
@group(0) @binding(1) var lin:sampler;
@group(0) @binding(2) var<uniform> camera:Camera;
@group(0) @binding(3) var<storage,read> samples:array<Input>;
@group(0) @binding(4) var<storage,read_write> result:array<Result>;

fn bicubic(coords:vec2f,mip:f32)->vec4f{
  let size=vec2f(textureDimensions(glass,u32(mip)));
  let p=coords*size+0.5;
  let a=fract(p);
  let w0=(a*(a*(-a+3.)-3.)+1.)/6.;
  let w1=(a*a*(3.*a-6.)+4.)/6.;
  let w2=(a*(a*(-3.*a+3.)+3.)+1.)/6.;
  let w3=a*a*a/6.;
  let g0=w0+w1;
  let g1=w2+w3;
  let uv0=(floor(p)+(-1.+w1/g0)-0.5)*(1./size);
  let uv1=(floor(p)+(1.+w3/g1)-0.5)*(1./size);
  let lo=g0.x*textureSampleLevel(glass,lin,uv0,mip)+g1.x*textureSampleLevel(glass,lin,vec2f(uv1.x,uv0.y),mip);
  let hi=g0.x*textureSampleLevel(glass,lin,vec2f(uv0.x,uv1.y),mip)+g1.x*textureSampleLevel(glass,lin,uv1,mip);
  return lo*g0.y+hi*g1.y;
}
@compute @workgroup_size(64)
fn transmit(@builtin(global_invocation_id) idx:vec3u){
  let i=idx.x;
  if(i>=arrayLength(&samples)){return;}
  let a=samples[i];
  let n=a.n.xyz;
  let v=a.v.xyz;
  let ior=a.v.w;
  let ray=normalize(refract(-v,normalize(n),1./ior))*a.scale.w*a.scale.xyz;
  let projected=camera.projection*camera.view*vec4f(a.p.xyz+ray,1.);
  let uv=(projected.xy/projected.w+1.)*0.5;
  let rough=a.n.w;
  let lod=log2(f32(textureDimensions(glass).x))*rough*clamp(ior*2.-2.,0.,1.);
  let level=min(lod,f32(textureNumLevels(glass)-1u));
  let light=mix(bicubic(uv,floor(level)),bicubic(uv,ceil(level)),fract(level));
  let r=vec4f(-1.,-0.0275,-0.572,0.022)*rough+vec4f(1.,0.0425,1.04,-0.04);
  let d=clamp(dot(n,v),0.,1.);
  let a004=min(r.x*r.x,exp2(-9.28*d))*r.x+r.y;
  let fab=vec2f(-1.04,1.04)*a004+r.zw;
  let F=a.spec.rgb*fab.x+a.spec.w*fab.y;
  var gain=a.pigment.rgb;
  if(a.absorption.w>=0.){gain*=exp((log(a.absorption.xyz)/a.absorption.w)*length(ray));}
  let coverage=1.-(1.-light.a)*(gain.x+gain.y+gain.z)/3.;
  let colour=vec4f((1.-F)*(gain*light.rgb),coverage);
  result[i]=Result(colour,light,vec4f(uv,lod,length(ray)));
}
