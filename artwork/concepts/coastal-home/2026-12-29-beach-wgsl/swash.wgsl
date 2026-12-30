// Numerical equivalent of the swash installer after the base beach material.
@group(0) @binding(8) var atlas:texture_2d<f32>;
@group(0) @binding(9) var shoreline:texture_2d<f32>;
struct Swash { bounds:vec4f, size:vec4f, pools:array<vec4f,4> }
@group(0) @binding(10) var<uniform> sw:Swash;
fn foamNoise(p:vec2f)->f32{
 let i=floor(p); var f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash31(i.xyx),hash31((i+vec2f(1,0)).xyx),f.x),mix(hash31((i+vec2f(0,1)).xyx),hash31((i+1.).xyx),f.x),f.y);
}
fn foam(p:vec2f,mass:f32,foot:f32)->f32{
 let coast=vec2f(.94*p.x+.34*p.y,-.34*p.x+.94*p.y);
 let raft=coast*vec2f(1.4,2.7);
 let bend=foamNoise(raft*.52+7.3)-.5;
 let pools=foamNoise(raft+vec2f(bend*2.4,-bend*1.7));
 let grain=mix(foamNoise(coast*vec2f(6.2,11.4)+vec2f(2.3*bend,11.7)),.5,smoothstep(.025,.12,foot));
 let scatter=mix(foamNoise(coast*vec2f(15.,23.)+raft*.4),.5,smoothstep(.015,.065,foot));
 let edge=pools+.39*(grain-.5)+.21*(scatter-.5);
 let threshold=mix(.73,.35,saturate(mass));
 let sheet=smoothstep(threshold-.19,threshold+.25,edge);
 let mean=1.-exp(-1.30*mass);
 return mix(.14*mean+smoothstep(.012,.39,mass)*sheet*(.65+.24*scatter),mean,smoothstep(.10,.50,foot));
}
fn swash(p:vec2f,foot:f32,c:vec3f,r:f32)->vec4f{
 let b=sw.bounds; let size=sw.size;
 let out=vec4f(c,r);
 if(size.z<.5||p.x<b.x||p.x>b.y){return out;}
 let lane=(.5+(p.x-b.x)/(b.y-b.x)*(size.x-1.))/size.x;
 let s=p.y-textureSampleLevel(shoreline,linear,vec2f(lane,.5),0.).r;
 if(s<b.z||s>b.w){return out;}
 let row=(.5+(s-b.z)/(b.w-b.z)*(size.y-1.))/size.y;
 let w=smoothstep(b.z,b.z+2.2,s)*smoothstep(0.,3.4,min(p.x-b.x,b.y-p.x));
 let a=textureSampleLevel(atlas,linear,vec2f(row,lane),0.);
 let wet=a.a*w;
 let rough=mix(r,.35,wet*.78);
 for(var i=0;i<i32(size.w);i++){
  let d=(p-sw.pools[i].xy)/sw.pools[i].zw;
  if(dot(d,d)<=1.){return vec4f(c,rough);}
 }
 if(w<=.001){return vec4f(c,rough);}
 let col=c*mix(vec3f(1.),vec3f(.66,.73,.77),saturate(wet));
 let strand=w*foam(p,a.b,foot)*(1.-smoothstep(.004,.025,a.g));
 return vec4f(mix(col,vec3f(.73,.76,.73),min(.59,strand)),rough);
}
