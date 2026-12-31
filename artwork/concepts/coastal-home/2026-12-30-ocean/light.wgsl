// Daylight MeshPhysicalMaterial lighting and the site's separate sun-facet term.
// The two sun directions are different. The projected shadow follows the scene light.
struct Bulb { at:vec4f, colour:vec4f }
struct SeaLight {
 mirror:mat4x4f, back:mat4x4f, info:vec4f,
 fog:vec4f, ambient:vec4f,
 sun:vec4f, radiance:vec4f, tint:vec4f, cone:vec4f, lamps:array<Bulb,8>, sparkle:array<Bulb,2>,
}
@group(1) @binding(0) var<uniform> lamp:SeaLight;
@group(1) @binding(1) var environment:texture_2d<f32>;
@group(1) @binding(2) var colourMap:texture_2d<f32>;
@group(1) @binding(3) var depthMap:texture_2d<f32>;
@group(1) @binding(4) var nearest:sampler;
const oneOverPi=0.3183098861837907;
const piSea=3.141592653589793;
const seaRatio=(1.333f-1.)/(1.333f+1.);
const seaF0=seaRatio*seaRatio;

fn lobe(n:vec3f,v:vec3f,l:vec3f,r:f32)->f32{
 let h=normalize(v+l);
 let nl=saturate(dot(n,l));let nv=saturate(dot(n,v));
 let nh=saturate(dot(n,h));let vh=saturate(dot(v,h));
 let alpha=r*r;let a2=alpha*alpha;
 let fSchlick=exp2((-5.55473*vh-6.98316)*vh);
 let f=seaF0*(1.-fSchlick)+fSchlick;
 let gv=nl*sqrt(a2+(1.-a2)*nv*nv);
 let gl=nv*sqrt(a2+(1.-a2)*nl*nl);
 let vis=.5/max(gv+gl,1e-6);
 let d=nh*nh*(a2-1.)+1.;
 return f*(vis*(oneOverPi*a2/(d*d)));
}
fn facets(s:Surface,b:WaterBed,specular:vec3f)->vec3f{
 let dir=normalize(ocean.seaSunDirection.xyz);
 let h=normalize(dir+b.toEye);
 let cosine=max(dot(h,s.waveNormal),0.);
 let a2=pow(s.roughnessFactor,4.);
 let denom=cosine*cosine*(a2-1.)+1.;
 let d=a2/(piSea*denom*denom);
 let patchSize=.09*exp2(max(ceil(log2(s.footprint/.09)),0.));
 let glints=d*cosine*6.939778e-5/(4.*max(dot(h,dir),.05))*patchSize*patchSize/.0009;
 let cell=floor(b.seaPoint.xz/patchSize);
 let slot=ocean.eyeTime.w*7.+hash31(vec3f(cell,patchSize));
 let draw=-log(max(hash31(vec3f(cell,floor(slot)+.5)),1e-4));
 var gain=0.;
 if(glints<1.){gain=step(1.-glints,hash31(vec3f(cell.yx,floor(slot)+19.)))*draw/max(glints,1e-6);}
 else{gain=1.+(draw-1.)*inverseSqrt(glints);}
 gain*=1.+(1.5708*sin(3.1416*fract(slot))-1.)*max(1.-glints,0.);
 let glow=specular*lamp.tint.rgb;
 let glint=glow*(.5*gain);
 return .5*glow+glint*min(1.,8./max(max(max(glint.r,glint.g),glint.b),1e-4));
}
fn illuminated(p:Point,s:Surface)->vec3f{
 let n=s.normal;
 let view=normalize(p.eye);
 let nv=saturate(dot(n,view));
 let rough=s.roughness;
 let sunLight=lamp.radiance.rgb*sunlight(p.shadowCoord);
 let cosine=saturate(dot(n,lamp.sun.xyz));
 let blocked=cosine*max(lamp.radiance.rgb-sunLight,vec3f(0.));
 let sunSpec=cosine*sunLight*lobe(n,view,lamp.sun.xyz,rough);
 var directI=vec3f(0.);var directS=vec3f(0.);
 for(var i=0;i<8;i++){
  let light=lamp.lamps[i];
  let d=light.at.xyz+p.eye;
  let dist=length(d);
  let l=normalize(d);
  var a=1./max(pow(dist,light.colour.w),.01);
  if(light.at.w>0.){
   let f=dist/light.at.w;
   let edgeFade=saturate(1.-f*f*f*f);
   a*=edgeFade*edgeFade;
  }
  if(i==7){a*=smoothstep(lamp.cone.w,lamp.sun.w,dot(l,lamp.cone.xyz));}
  let direct=saturate(dot(n,l))*(light.colour.rgb*a);
  directI+=direct;
  directS+=direct*lobe(n,view,l,rough);
 }
 directI+=cosine*sunLight;
 let env=environmentRay(view,n,rough);
 let ibl=lightField(p.world,worldDirection(n))*oneOverPi;
 let r=rough*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);
 let fab=vec2f(-1.04,1.04)*(min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y)+r.zw;
 let single=seaF0*fab.x+fab.y;
 let remainder=1.-(fab.x+fab.y);
 let average=seaF0+(1.-seaF0)*.047619;
 let multi=single*average/(1.-remainder*average)*remainder;
 let indirect=ibl*(1.-single-multi);
 let light=directI*oneOverPi+indirect;
 let bed=waterBed(s,light,piSea*indirect*.94,blocked);
 let base=single*env+multi*ibl;
 let spec=mirror(p.witness,p.world,s.waveNormal,s.slopeVariance,s.roughnessFactor,s.footprint,base,nv,s.swashWeight);
 let gleam=facets(s,bed,sunSpec);
 var streaks=vec3f(0.);
 let gloss=min(s.roughnessFactor,.3);
 let alpha2=pow(gloss,4.);
 let lambertEye=max(dot(s.waveNormal,bed.toEye),.001);
 for(var k=0;k<2;k++){
  let bulb=lamp.sparkle[k];
  var l=bulb.at.xyz-bed.seaPoint;
  let distance2=max(dot(l,l),.25);
  l*=inverseSqrt(distance2);
  let h=normalize(l+bed.toEye);
  let nl=max(dot(s.waveNormal,l),0.);
  let nh=max(dot(s.waveNormal,h),0.);
  let den=nh*nh*(alpha2-1.)+1.;
  let dist=alpha2/(piSea*den*den);
  let vis=.5/(nl*sqrt(lambertEye*lambertEye*(1.-alpha2)+alpha2)+lambertEye*sqrt(nl*nl*(1.-alpha2)+alpha2)+1e-5);
  streaks+=4.*bulb.colour.xyz/distance2*nl*dist*vis*fresnel(max(dot(h,bed.toEye),0.));
 }
 let shade=directS+spec+gleam+streaks+bed.waterLeaving;
 let finalColour=mix(shade,vec3f(.80,.84,.83)*light,bed.foam*.83);
 switch u32(lamp.ambient.w) {
  case 1u: {return bed.waterLeaving;}
  case 2u: {return vec3f(bed.foam,bed.bedDepth,s.roughness);}
  case 3u: {return light;}
  case 4u: {return spec;}
  case 5u: {return bed.bottomLight;}
  case 6u: {return gleam;}
  case 7u: {return vec3f(nv,s.slopeVariance,s.footprint);}
  default: {return mix(finalColour,lamp.fog.xyz,smoothstep(lamp.fog.w,lamp.radiance.w,p.eye.z));}
 }
}
