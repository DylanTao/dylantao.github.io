// Scope: the six contacts in front of the shelf, checked independently
// against the captured view. Other materials are handled by the prior pass.
@group(0) @binding(7) var<storage,read> brassStream:array<vec4f>;
fn brassSun(p:vec3f,n:vec3f)->f32{
 let q=shadow*vec4f(p+n*normalBias,1.);
 let xy=q.xy/q.w*2048.+vec2f(.5);
 let pixel=vec2i(floor(xy))-vec2i(1536,1408);
 let z=q.z/q.w+bias;
 let d=fract(xy);
 var value=0.;
 for(var y=-2;y<=1;y++){
  for(var x=-2;x<=1;x++){
   let c=pixel+vec2i(x,y);
   if(any(c<vec2i(0))||any(c>=vec2i(512,384))){return -1.;}
   let stored=f32(pcDepth[u32(c.x+512*c.y)])*(1./4294967296.);
   let wx=select(select(1.,1.-d.x,x==-2),d.x,x==1);
   let wy=select(select(1.,1.-d.y,y==-2),d.y,y==1);
   value+=wx*wy*step(z,stored);
  }
 }
 return value/9.;
}
fn directBRDF(l:vec3f,rgb:vec3f,n:vec3f,v:vec3f,diff:vec3f,f0:vec3f,rough:f32)->vec3f{
 let h=normalize(l+v);
 let nl=saturate(dot(n,l));
 let nv=saturate(dot(n,v));
 let nh=saturate(dot(n,h));
 let vh=saturate(dot(v,h));
 let f=exp2((-5.55473*vh-6.98316)*vh);
 let a=rough*rough;
 let a2=a*a;
 let gl=nv*sqrt(a2+(1.-a2)*nl*nl);
 let gv=nl*sqrt(a2+(1.-a2)*nv*nv);
 let visibility=.5/max(gl+gv,1e-6);
 let den=nh*nh*(a2-1.)+1.;
 let ndf=invPi*a2/(den*den);
 return nl*rgb*(diff*invPi+mix(f0,vec3f(1.),f)*visibility*ndf);
}
fn shadeBrass(p:vec3f,eye:vec3f,nv:vec3f,paint:vec3f)->vec3f{
 let v=normalize(eye);
 let n=normalize(nv*worldToView);
 let delta=max(abs(dpdx(nv)),abs(dpdy(nv)));
 let rough=min(1.,roughBrass+max(delta.x,max(delta.y,delta.z)));
 let color=diffBrass*paint;
 let f0=mix(vec3f(.04),color,metalBrass);
 let diffusePart=color*(1.-metalBrass);
 // Direct solar PCF. Escape outside the validated crop is an error.
 let intensity=brassSun(p,n);
 if(intensity<0.){return vec3f(32000.);}
 var direct=directBRDF(sunDir,sunRgb*intensity,nv,v,diffusePart,f0,rough);
 for(var j=0u;j<7u;j++){
  let l=bulbPosition[j]+eye;
  let d=length(l);
  let ratio=d/bulbRange[j];
  let fade=saturate(1.-ratio*ratio*ratio*ratio);
  let strength=fade*fade/max(d*d,.01);
  direct+=directBRDF(normalize(l),bulbColor[j]*strength,nv,v,diffusePart,f0,rough);
 }
 // The supported installation points have no projected shade transmission.
 if(all(p>=fixtureMin-vec3f(.05001))&&all(p<=fixtureMax+vec3f(.05001))){
  for(var j=0u;j<3u;j++){
   let lamp=fixtureLocation[j]-p;
   let r2=max(dot(lamp,lamp),1e-4);
   let l=lamp*inverseSqrt(r2);
   var cone=1.;
   if(fixtureCut[j]>0.){cone=smoothstep(fixtureCut[j],1.,dot(-l,fixtureAxis[j]));}
   if(fixtureFade[j]>0.){cone*=smoothstep(0.,fixtureFade[j],p.x-fixtureMin.x);}
   direct+=fixtureColor[j]*max(dot(l,n),0.)*cone/r2*(diffusePart*invPi);
  }
 }
 // None of the 16 local probe cages reaches these points.
 let irradiance=max(vec3f(0.),fallback[0]+fallback[1]*n.x+fallback[2]*n.y+fallback[3]*n.z);
 let ndv=saturate(dot(nv,v));
 let r=rough*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);
 let a=min(r.x*r.x,exp2(-9.28*ndv))*r.x+r.y;
 let fab=vec2f(-1.04,1.04)*a+r.zw;
 let single=f0*fab.x+vec3f(fab.y);
 let ems=1.-(fab.x+fab.y);
 let avg=f0+(vec3f(1.)-f0)*.047619;
 let multi=single*avg/(vec3f(1.)-ems*avg)*ems;
 let total=single+multi;
 let diffuseIbl=diffusePart*(1.-max(total.x,max(total.y,total.z)));
 let reflectDir=normalize(normalize(mix(reflect(-v,nv),nv,rough*rough))*worldToView);
 var mip=3.+(.305-rough)/.095;
 if(rough>=.305){mip=2.+(.4-rough)/.095;}
 if(rough>=.4){mip=(.8-rough)*7.5-1.;}
 if(rough>=.8){mip=(1.-rough)*5.-2.;}
 let baseMip=floor(mip);
 let indirect=mix(environment(reflectDir,baseMip),environment(reflectDir,min(4.,baseMip+1.)),fract(mip))*intensityBrass;
 return direct+(diffuseIbl+multi)*(irradiance*invPi)+indirect*single;
}
