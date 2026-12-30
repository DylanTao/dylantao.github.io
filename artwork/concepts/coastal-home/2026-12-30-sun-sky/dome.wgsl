// Daylight capture at the origin. The solar and lunar discs are left to the lights.
struct Dome {
 sun:vec4f, skyScale:vec4f, nightH:vec4f, nightZ:vec4f,
 direct:vec4f, ambient:vec4f, moon:vec4f, moonLight:vec4f,
 bounds:vec4f, terrain:vec4f,
}
@group(0) @binding(0) var<uniform> s:Dome;
@group(0) @binding(1) var linearS:sampler;
@group(0) @binding(2) var skyTable:texture_2d<f32>;
@group(0) @binding(3) var ground:texture_2d<f32>;
@group(0) @binding(4) var trees:texture_2d<f32>;
@group(0) @binding(5) var region:texture_2d<f32>;
struct Face {view:mat4x4f, projection:mat4x4f}
@group(0) @binding(6) var<uniform> camera:Face;
struct Varying {@builtin(position) clip:vec4f, @location(0) direction:vec3f}
@vertex fn sphere(@location(0) p:vec3f)->Varying{
 let q=camera.projection*camera.view*vec4f(p,1.);
 return Varying(vec4f(q.x,-q.y,q.w,q.w),p);
}
const PI=3.141592653589793;
fn skyLookup(d:vec3f)->vec4f{
 let zenith=acos(clamp(d.y,-1.,1.));
 var v=.5+.5*sqrt(saturate((zenith-s.sun.w)/s.nightH.w));
 if(zenith<s.sun.w){v=.5*(1.-sqrt(max(0.,1.-zenith/s.sun.w)));}
 let u=sqrt(saturate(.5-.5*dot(normalize(d.xz),normalize(s.sun.xz))));
 return textureSampleLevel(skyTable,linearS,(vec2f(u,v)*vec2f(191.,107.)+.5)/vec2f(192.,108.),0.);
}
fn sky(d:vec3f)->vec3f{
 let c=skyLookup(d).xyz*s.skyScale.xyz;
 return c/(1.+dot(c,vec3f(.2126,.7152,.0722))/s.skyScale.w)+mix(s.nightH.xyz,s.nightZ.xyz,pow(max(d.y,0.),.45));
}
fn glint(d:vec3f,light:vec3f,v:f32)->f32{
 let h=normalize(light-d);
 let c=max(.001,h.y);
 let pdf=exp(-(1.-c*c)/(c*c*.08))/(PI*.08);
 return (.02+.98*pow(1.-max(dot(h,light),0.),5.))*pdf/(4.*max(.03,v)*pow(c,4.));
}
fn water(d:vec3f)->vec3f{
 let v=max(.001,-d.y);
 let reflection=sky(vec3f(d.x,max(v,.002),d.z));
 let base=vec3f(.012,.034,.045)*s.ambient.xyz;
 var g=s.direct.xyz*glint(d,s.sun.xyz,v)+s.moonLight.xyz*glint(d,s.moon.xyz,v);
 g/=1.+dot(g,vec3f(.2126,.7152,.0722))/2.;
 let view=skyLookup(d);
 return (mix(base,reflection,.02+.98*pow(1.-v,5.))+g)*view.w+view.xyz*s.skyScale.xyz+s.nightH.xyz*(1.-view.w);
}
fn uvNear(p:vec2f)->vec2f{
 return vec2f(p.x-s.bounds.x,s.bounds.y-p.y)*s.bounds.zw;
}
fn nearCell(uv:vec2f)->bool{return all(uv>vec2f(0.)) && all(uv<vec2f(1.));}
fn regionAt(p:vec2f)->vec4f{
 let uv=.5+.5*sign(p)*sqrt(min(abs(p)/s.terrain.x,vec2f(1.)));
 return textureSampleLevel(region,linearS,uv,0.);
}
fn randomAt(p:vec2f)->f32{return fract(sin(dot(p,vec2f(127.1,311.7)))*43758.5453);}
fn crown(p:vec2f,info:vec4f)->f32{
 if(info.x<3.||info.w>.25||info.y<.32){return 0.;}
 let lo=vec2f(s.bounds.x,s.bounds.y-1./s.bounds.w);
 let hi=vec2f(s.bounds.x+1./s.bounds.z,s.bounds.y);
 let blend=smoothstep(0.,60.,length(max(max(lo-p,p-hi),vec2f(0.))));
 let cell=floor(p/36.);
 let seed=randomAt(cell+61.7);
 if(seed<.62){return 0.;}
 let centre=.25+.5*vec2f(randomAt(cell+12.7),randomAt(cell+46.1));
 let radius=mix(4.,8.,randomAt(cell+5.3));
 let r=length((fract(p/36.)-centre)*36.)/radius;
 return blend*(5.+7.*seed)*sqrt(max(0.,1.-r*r));
}
fn surface(p:vec2f)->f32{
 let uv=uvNear(p);
 if(nearCell(uv)){
  let tex=textureSampleLevel(ground,linearS,uv,0.);
  var h=-11.35;
  if(tex.w>.5){h=tex.x/tex.w;}
  let edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  if(edge<.015){return mix(regionAt(p).x,h,smoothstep(0.,.015,edge));}
  return h;
 }
 let info=regionAt(p);
 return info.x+crown(p,info);
}
fn march(d:vec3f,tMax:f32)->f32{
 if(s.terrain.y<.5||d.y>s.terrain.w){return -1.;}
 let drop=.87/(2.*6371000.);
 let rise=d.y-drop*tMax;
 var end=tMax;
 if(rise>0.){end=min(end,405./rise);}
 var t=2.;
 var prev=t;
 var outside=0.>surface(vec2f(0.));
 for(var i=0;i<128;i++){
  if(t>end){break;}
  let p=d*t;
  let gap=p.y-drop*t*t-surface(p.xz);
  if(!outside){
   if(gap>.5){outside=true;}
   if(i>40){return -1.;}
   prev=t;t+=3.;continue;
  }
  if(gap<0.){
   var a=prev;
   var b=t;
   for(var k=0;k<6;k++){
    let m=.5*(a+b);let q=d*m;
    if(q.y-drop*m*m-surface(q.xz)<0.){b=m;}else{a=m;}
   }
   return .5*(a+b);
  }
  prev=t;t+=max(.6+t*.035,min(gap*.5,40.+t*.12));
 }
 return -1.;
}
fn land(d:vec3f,t:f32)->vec3f{
 let p=d*t;
 let e=max(1.2,t*.0035);
 let dx=vec2f(e,0.);
 let n=normalize(vec3f(surface(p.xz-dx)-surface(p.xz+dx),2.*e,surface(p.xz-dx.yx)-surface(p.xz+dx.yx)));
 let info=regionAt(p.xz);
 var scrub=info.y;var rock=info.w;var sand=0.;
 let uv=uvNear(p.xz);
 if(nearCell(uv)){
  let tex=textureSampleLevel(ground,linearS,uv,0.);
  let kind=tex.y/max(tex.w,.0001);
  sand=select(0.,1.,tex.w>.5&&kind>.25&&kind<.75);
  rock=select(0.,1.,tex.w>.5&&kind>.75);
  scrub=textureSampleLevel(trees,linearS,uv,0.).w*.55;
 }
 let cell=floor(p.xz/7.);
 let f=smoothstep(vec2f(0.),vec2f(1.),fract(p.xz/7.));
 let noise=mix(mix(randomAt(cell),randomAt(cell+vec2f(1.,0.)),f.x),mix(randomAt(cell+vec2f(0.,1.)),randomAt(cell+1.),f.x),f.y);
 scrub=saturate(scrub+(noise-.5)*.7*(1.-smoothstep(600.,2500.,t)));
 let steep=1.-smoothstep(.55,.85,n.y);
 var a=mix(vec3f(.40,.31,.21),vec3f(.12,.14,.085),scrub*(1.-steep));
 a=mix(a,vec3f(.56,.42,.29),max(rock,steep*.8));
 a=mix(a,vec3f(.70,.60,.44),sand);
 if(!nearCell(uv)&&crown(p.xz,info)>1.){a=mix(a,vec3f(.065,.10,.045),.8);}
 let meadow=smoothstep(.4,.7,randomAt(floor(p.xz/180.)+91.));
 a=mix(a,vec3f(.28,.29,.105),meadow*(1.-scrub)*(1.-max(rock,sand))*.24);
 let light=s.direct.xyz*max(dot(n,s.sun.xyz),0.)+s.moonLight.xyz*max(dot(n,s.moon.xyz),0.)+PI*s.ambient.xyz*(.62+.38*n.y);
 let trans=exp(-t*.00006*exp(-max(p.y,0.)/1200.));
 return mix(sky(vec3f(d.x,max(d.y,.01),d.z)),a/PI*light,trans);
}
@fragment fn dome(q:Varying)->@location(0) vec4f{
 let d=normalize(q.direction);
 let h=s.nightZ.w;
 let b=(6360.+.001*h)*d.y;
 let c=.001*h*(12720.+.001*h);
 let above=d.y>=-sqrt(2.*.001*h/6360.);
 let disc=max(fma(b,b,-c),0.);
 let dist=select(fma(-(6360.+.001*h),d.y,-sqrt(disc))*1000.,60000.,above);
 let hit=march(d,dist);
 var len=s.direct.w;
 var color=vec3f(0.);
 if(hit>0.){len=min(len,hit);color=land(d,hit);}
 else if(above){color=sky(d);}
 else{len=min(len,dist);color=water(d);}
 let az=normalize(d.xz)*.99905;
 let horizon=sky(vec3f(az.x,.0436,az.y));
 let H=s.moonLight.w;
 let k=d.y/H;
 let base=s.moon.w*exp(-h/H);
 var tau=base*len;
 if(abs(k*len)>=.0001){tau=base*(1.-exp(-k*len))/k;}
 let T=exp(-tau);
 return vec4f(color*T+(1.-T)*s.ambient.w*horizon,1.);
}
