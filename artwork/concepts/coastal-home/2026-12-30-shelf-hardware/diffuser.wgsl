// The independent draw has exactly one material, and all other depth writers
// are black. The parent shader supplies the mesh and depth functions.
@group(0) @binding(2) var sky:texture_2d<f32>;
@group(0) @binding(3) var linearSky:sampler;
@group(0) @binding(4) var<storage,read> pcDepth:array<u32>;
@group(0) @binding(5) var<uniform> energy:vec4f;

// CubeUV mip 2 for this constant roughness-0.4 opal. All faces supported.
fn environment(d:vec3f)->vec3f{
 var uv=vec2f(0.);
 var face=0.;
 let mag=abs(d);
 if(mag.x>mag.z&&mag.x>mag.y){
   uv=vec2f(select(-d.z,d.z,d.x>0.),d.y)/mag.x;
   face=select(3.,0.,d.x>0.);
 }else if(mag.z>=mag.x&&mag.z>mag.y){
   uv=vec2f(select(d.x,-d.x,d.z>0.),d.y)/mag.z;
   face=select(5.,2.,d.z>0.);
 }else{
   uv=vec2f(-d.x,select(d.z,-d.z,d.y>0.))/mag.y;
   face=select(4.,1.,d.y>0.);
 }
 var tex=(uv*.5+vec2f(.5))*14.+vec2f(1.);
 if(face>2.){tex.y+=16.;face-=3.;}
 tex+=vec2f(face*16.+96.,960.);
 return textureSampleLevel(sky,linearSky,tex/vec2f(768.,1024.),0.).rgb;
}
fn moments(i:u32,pixel:vec2i)->vec2f{
 var c=pixel;
 if(c.x<0||c.x>=8){c.x=select(15-c.x,-c.x-1,c.x<0);c.y=7-c.y;}
 if(c.y<0||c.y>=8){c.y=select(15-c.y,-c.y-1,c.y<0);c.x=7-c.x;}
 return samples[i*64u+u32(c.y*8+c.x)];
}
fn probeLight(p:vec3f,n:vec3f)->vec3f{
 let f=clamp((p-low)/(high-low)*2.-vec3f(.5),vec3f(0.),vec3f(1.));
 var result=vec3f(0.);
 var total=0.;
 for(var i=0u;i<2u;i++){
   var w=select(1.-f.x,f.x,i==1u);
   let offset=p+n*.035-probes[i];
   let len=length(offset);
   let d=offset/max(len,1e-8);
   let v=d/max(dot(abs(d),vec3f(1.)),1e-8);
   let q=select(v.xy,(vec2f(1.)-abs(v.yx))*select(vec2f(1.),vec2f(-1.),v.xy<vec2f(0.)),v.z<0.);
   let cell=(q*.5+vec2f(.5))*8.-vec2f(.5);
   let base=vec2i(floor(cell));
   let h=fract(cell);
   let bottom=mix(moments(i,base),moments(i,base+vec2i(1,0)),h.x);
   let top=mix(moments(i,base+vec2i(0,1)),moments(i,base+vec2i(1,1)),h.x);
   let m=mix(bottom,top,h.y);
   let variance=max(.0001,m.y-m.x*m.x);
   let excess=max(0.,len-m.x);
   let visibility=variance/(variance+excess*excess);
   let facing=max(.05,(dot(n,-d)+1.)*.5);
   w*=visibility*visibility*visibility;
   w*=facing*facing;
   let j=4u*i;
   let e=coeff[j]+coeff[j+1u]*n.x+coeff[j+2u]*n.y+coeff[j+3u]*n.z;
   result+=max(e,vec3f(0.))*w;
   total+=w;
 }
 return result/max(total,1e-6);
}
// The CPU control established that all contributing taps lie in the crop
// and are in shadow. Fail loudly if that premise changes, never substitute
// a guessed direct-sun colour.
fn fullyOccluded(p:vec3f,n:vec3f)->bool{
 let q=shadow*vec4f(p+n*normalBias,1.);
 let cell=vec2i(floor(q.xy/q.w*2048.+vec2f(.5)))-vec2i(1700,1500);
 let z=q.z/q.w+bias;
 for(var y=-2;y<=1;y++){
  for(var x=-2;x<=1;x++){
   let c=cell+vec2i(x,y);
   if(any(c<vec2i(0))||any(c>=vec2i(348,260))){return false;}
   let stored=f32(pcDepth[u32(c.x+348*c.y)])*(1./4294967296.);
   if(stored>=z){return false;}
  }
 }
 return true;
}
@fragment fn fs(incoming:Out,@builtin(front_facing) facing:bool)->@location(0) vec4f{
 if(incoming.direct.x==0.){return vec4f(0.);}
 let p=incoming.point;
 let orient=select(-1.,1.,facing);
 let nv=normalize(incoming.normal)*orient;
 let viewDir=normalize(incoming.toEye);
 let n=normalize(nv*worldToView);
 if(!fullyOccluded(p,n)){return vec4f(32000.);}
 let ndv=clamp(dot(nv,viewDir),0.,1.);
 let r=.4*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);
 let a=min(r.x*r.x,exp2(-9.28*ndv))*r.x+r.y;
 let fab=vec2f(-1.04,1.04)*a+r.zw;
 let single=.04*fab.x+fab.y;
 let ems=1.-(fab.x+fab.y);
 let avg=.04+.96*.047619;
 let multi=(single*avg/(1.-ems*avg))*ems;
 let reflected=normalize(mix(reflect(-viewDir,nv),nv,.4*.4));
 let skyTerm=environment(normalize(reflected*worldToView))*single;
 let probe=probeLight(p,n)*invPi;
 var sum=vec3f(0.);
 for(var i=0u;i<3u;i++){
   if(all(p>=lower[i]-vec3f(.05001))&&all(p<=upper[i]+vec3f(.05001))){
     sum+=lights[i]*line(p,n,endA[i],endB[i]);
   }
 }
 let diffuseTerm=sum*(diffuse*invPi)+diffuse*(1.-(single+multi))*probe;
 let specularTerm=skyTerm+multi*probe;
 return vec4f(diffuseTerm+specularTerm+energy.rgb,1.);
}
