// r164 CubeUV two-axis spherical convolution, including the 1-texel overlap.
struct Blur {
 dims:vec4u, // source side, target side, source x, target x
 steps:vec4u, // source y, target y, taps, latitudinal
 pole:vec4f,
 weights:array<vec4f,5>,
}
@group(0) @binding(0) var<uniform> b:Blur;
@group(0) @binding(1) var smoothFilter:sampler;
@group(0) @binding(2) var sourceMap:texture_2d<f32>;
fn lookup(ray:vec3f)->vec3f{
 let a=abs(ray);
 var face=0.;var uv=vec2f(0.);
 if(a.x>a.z&&a.x>a.y){
  face=select(3.,0.,ray.x>0.);
  uv=vec2f(select(-ray.z,ray.z,ray.x>0.),ray.y)/a.x;
 }else if(a.z>=a.x&&a.z>a.y){
  face=select(5.,2.,ray.z>0.);
  uv=vec2f(select(ray.x,-ray.x,ray.z>0.),ray.y)/a.z;
 }else{
  face=select(4.,1.,ray.y>0.);
  uv=vec2f(-ray.x,select(ray.z,-ray.z,ray.y>0.))/a.y;
 }
 let sz=f32(b.dims.x);
 uv=.5*(uv+1.)*(sz-2.)+1.;
 if(face>2.){uv.y+=sz;face-=3.;}
 uv+=vec2f(face*sz+f32(b.dims.z),f32(b.steps.x));
 return textureSampleLevel(sourceMap,smoothFilter,uv/vec2f(768.,1024.),0.).rgb;
}
@fragment fn sweep(q:Corner)->@location(0) vec4f{
 let d=q.d;
 var axis=b.pole.xyz;
 if(b.steps.w==0u){axis=cross(axis,d);}
 if(all(axis==vec3f(0.))){axis=vec3f(d.z,0.,-d.x);}
 axis=normalize(axis);
 var c=lookup(d)*b.weights[0].x;
 for(var i=1u;i<20u;i++){
  if(i>=b.steps.z){break;}
  let angle=b.pole.w*f32(i);
  let x=cos(angle);let y=sin(angle);
  let z=axis*dot(axis,d)*(1.-x);
  let off=cross(axis,d)*y;
  let w=b.weights[i/4u][i%4u];
  c+=lookup(d*x-off+z)*w;
  c+=lookup(d*x+off+z)*w;
 }
 return vec4f(c,1.);
}
