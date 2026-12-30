// Read the actual mirror's probe coefficient, position and moment textures,
// packed directional shadow atlas and prefiltered CubeUV environment.
struct ProbeBox { lo:vec4f, hi:vec4f, frame:vec4f, axis:vec4f }
struct EdgeLamp { a:vec4f, b:vec4f, colour:vec4f, lo:vec4f, hi:vec4f }
struct SpotLamp { center:vec4f, colour:vec4f, cone:vec4f, lo:vec4f, hi:vec4f }
struct Source {
 view:mat4x4f, shadow:mat4x4f,
 solar:vec4f, settings:vec4f,
 fallback:array<vec4f,4>, regions:array<ProbeBox,16>,
 lines:array<EdgeLamp,18>, points:array<SpotLamp,10>,
}
@group(0) @binding(1) var<storage,read> scene:Source;
@group(0) @binding(2) var<storage,read> probes:array<vec4f>;
@group(0) @binding(3) var<storage,read> moments:array<vec4f>;
@group(0) @binding(4) var<storage,read> irradiance:array<vec4f>;
@group(0) @binding(5) var environment:texture_2d<f32>;
@group(0) @binding(6) var linear:sampler;
@group(0) @binding(7) var shadow:texture_2d<f32>;
fn worldDirection(d:vec3f)->vec3f{
 return normalize((vec4f(d,0.)*scene.view).xyz);
}
fn moment(p:i32,cell:vec2i)->vec2f{
 var x=cell.x;var y=cell.y;
 if(x<0||x>=8){x=select(15-x,-x-1,x<0);y=7-y;}
 if(y<0||y>=8){y=select(15-y,-y-1,y<0);x=7-x;}
 return moments[(p*8+y)*8+x].xy;
}
fn pair(p:i32,dir:vec3f)->vec2f{
 let d=dir/max(dot(abs(dir),vec3f(1.)),1e-8);
 var oct=d.xy;
 if(d.z<0.){oct=(1.-abs(d.yx))*select(vec2f(1.),vec2f(-1.),d.xy<vec2f(0.));}
 let uv=(oct*.5+.5)*8.-.5;
 let c=vec2i(floor(uv));
 let f=fract(uv);
 return mix(mix(moment(p,c),moment(p,c+vec2i(1,0)),f.x),
            mix(moment(p,c+vec2i(0,1)),moment(p,c+vec2i(1,1)),f.x),f.y);
}
fn lightField(p:vec3f,n:vec3f)->vec3f{
 let base=max(vec3f(0.),scene.fallback[0].xyz+scene.fallback[1].xyz*n.x+scene.fallback[2].xyz*n.y+scene.fallback[3].xyz*n.z);
 var result=vec3f(0.); var total=0.; var coverage=0.;
 for(var r=0;r<16;r++){
  let box=scene.regions[r];
  let axis=box.axis; let frame=box.frame; let lo=box.lo.xyz; let hi=box.hi.xyz;
  var point=p;
  if(axis.z>=.5){
   let d=p-frame.xyz; let s=dot(d.xz,axis.xy)*axis.w;
   point=vec3f(dot(d.xz,vec2f(axis.y,-axis.x))*axis.w,d.y-frame.w*s,s);
  }
  let outer=max(max(lo-point,point-hi),vec3f(0.));
  let support=1.-smoothstep(0.,.25,max(max(outer.x,outer.y),outer.z));
  if(support<=0.){continue;}
  let d=(point-(lo+hi)*.5)/(hi-lo);
  let score=.25+dot(d,d);let weight=support/(score*score);
  let f=saturate((point-lo)/(hi-lo)*2.-.5);
  var cage=vec3f(0.);var sum=0.;
  for(var k=0;k<8;k++){
   let corner=vec3f(f32(k%2),f32((k/2)%2),f32(k/4));
   let weights=mix(1.-f,f,corner);
   var w=weights.x*weights.y*weights.z;
   if(w<=0.){continue;}
   let j=r*8+k;let probe=probes[j];
   if(probe.w<.5){continue;}
   let v=p+n*.035-probe.xyz; let dist=length(v);let dir=v/max(dist,1e-8);
   let m=pair(j,dir);let variance=max(.0001,m.y-m.x*m.x);let excess=max(0.,dist-m.x);
   let vis=variance/(variance+excess*excess);
   w*=vis*vis*vis;
   let facing=max(.05,(dot(n,-dir)+1.)*.5);w*=facing*facing;
   let c=j*4;
   let e=irradiance[c].rgb+irradiance[c+1].rgb*n.x+irradiance[c+2].rgb*n.y+irradiance[c+3].rgb*n.z;
   cage+=max(e,vec3f(0.))*w;sum+=w;
  }
  result+=cage/max(sum,1e-6)*weight;
  total+=weight;coverage=max(coverage,support);
 }
 if(total<=0.){return base;}
 return mix(base,result/total,coverage);
}
fn cubeColour(d:vec3f,mip:f32)->vec3f{
 let a=abs(d);
 var face=0.;var uv=vec2f(0.);
 if(a.x>a.z&&a.x>a.y){
  face=select(3.,0.,d.x>0.);uv=vec2f(select(-d.z,d.z,d.x>0.),d.y)/a.x;
 }else if(a.z>=a.x&&a.z>a.y){
  face=select(5.,2.,d.z>0.);uv=vec2f(select(d.x,-d.x,d.z>0.),d.y)/a.z;
 }else{
  face=select(4.,1.,d.y>0.);uv=vec2f(-d.x,select(d.z,-d.z,d.y>0.))/a.y;
 }
 let sz=exp2(max(4.,mip));
 uv=.5*(uv+1.)*(sz-2.)+1.;
 if(face>2.){uv.y+=sz;face-=3.;}
 uv.x+=face*sz+max(4.-mip,0.)*48.;
 uv.y+=4.*(256.-sz);
 return textureSampleLevel(environment,linear,uv/vec2f(768.,1024.),0.).rgb;
}
fn environmentRay(view:vec3f,n:vec3f,r:f32)->vec3f{
 let dir=worldDirection(normalize(mix(reflect(-view,n),n,r*r)));
 var mip=0.;
 if(r>=.8){mip=(1.-r)/.2-2.;}
 else if(r>=.4){mip=(.8-r)*3./.4-1.;}
 else if(r>=.305){mip=(.4-r)/.095+2.;}
 else if(r>=.21){mip=(.305-r)/.095+3.;}
 else{mip=-2.*log2(1.16*r);}
 mip=clamp(mip,-2.,8.);
 let index=floor(mip);
 return mix(cubeColour(dir,index),cubeColour(dir,min(index+1.,8.)),fract(mip))*scene.settings.z;
}
fn sunlight(coord:vec4f)->f32{
 let p=coord.xyz/coord.w;
 let z=p.z+scene.solar.w;
 if(u.flags.w<.5||any(p.xy<vec2f(0.))||any(p.xy>vec2f(1.))||z>1.){return 1.;}
 let dim=vec2i(textureDimensions(shadow));
 let uv=p.xy*vec2f(dim)+.5; let cell=vec2i(floor(uv))-1;
 let f=fract(uv);
 var score=0.;
 for(var y=-1;y<=2;y++){
  for(var x=-1;x<=2;x++){
   let pixel=clamp(cell+vec2i(x,y),vec2i(0),dim-1);
   let sampleDepth=textureLoad(shadow,pixel,0);
   let depth=dot(sampleDepth,(255./256.)/vec4f(16777216.,65536.,256.,1.));
   let wx=select(select(1.,f.x,x==2),1.-f.x,x== -1);
   let wy=select(select(1.,f.y,y==2),1.-f.y,y== -1);
   score+=step(z,depth)*wx*wy;
  }
 }
 return score/9.;
}
fn lineLamp(p:vec3f,n:vec3f,a:vec3f,b:vec3f)->f32{
 var x=a-p; var y=b-p;
 let dx=dot(n,x);let dy=dot(n,y);
 if(dx<=0.&&dy<=0.){return 0.;}
 if(dx<0.){x=mix(x,y,dx/(dx-dy));}
 else if(dy<0.){y=mix(x,y,dx/(dx-dy));}
 let d=y-x;
 let aa=dot(d,d);let bb=2.*dot(x,d);let cc=dot(x,x);
 let disc=max(4.*aa*cc-bb*bb,1e-7);
 let q0=sqrt(max(cc,1e-6));let q1=sqrt(max(aa+bb+cc,1e-6));
 let n0=max(dot(n,x),0.);let n1=dot(n,d);
 let f=(2./disc)*(n0*((2.*aa+bb)/q1-bb/q0)-n1*((bb+2.*cc)/q1-2.*cc/q0));
 return max(f,0.)*sqrt(aa);
}
fn inside(p:vec3f,lo:vec3f,hi:vec3f)->bool{
 return all(p>=lo-.05001)&&all(p<=hi+.05001);
}
fn lamps(p:vec3f,n:vec3f)->vec3f{
 var sum=vec3f(0.);
 if(scene.settings.y<.5){return sum;}
 for(var i=0;i<18;i++){
  let lamp=scene.lines[i];
  if(all(lamp.colour.rgb<=vec3f(0.))||!inside(p,lamp.lo.xyz,lamp.hi.xyz)){continue;}
  let fade=lamp.lo.w;
  var weight=1.;
  if(fade<0.){weight=smoothstep(0.,-fade,p.x-lamp.lo.x);}
  else if(fade>0.){
   let edge=min(p-lamp.lo.xyz,lamp.hi.xyz-p);
   weight=smoothstep(0.,fade,min(min(edge.x,edge.y),edge.z));
  }
  sum+=lamp.colour.rgb*weight*lineLamp(p,n,lamp.a.xyz,lamp.b.xyz);
 }
 for(var i=0;i<10;i++){
  let lamp=scene.points[i];
  if(all(lamp.colour.rgb<=vec3f(0.))||!inside(p,lamp.lo.xyz,lamp.hi.xyz)){continue;}
  let l=lamp.center.xyz-p;let r2=max(dot(l,l),1e-4);
  let dir=l*inverseSqrt(r2);let alignCos=dot(-dir,lamp.cone.xyz);
  var cone=1.;
  if(lamp.cone.w>0.){
   cone=smoothstep(lamp.cone.w,1.,alignCos);
   if(lamp.center.w>0.){cone=mix(lamp.center.w*sqrt(max(0.,1.-alignCos*alignCos)),1.,cone);}
  }
  if(lamp.colour.w>0.){cone*=smoothstep(0.,lamp.colour.w,p.x-lamp.lo.x);}
  sum+=lamp.colour.rgb*max(dot(n,dir),0.)*cone/r2;
 }
 return sum;
}