// environment.mjs. The sheet, wind waves and animals all use the same active scene time.
struct Surface {
 oceanXZ: vec2f, fieldDisplacement: vec3f, fieldTx: vec3f, fieldTz: vec3f,
 swashState: vec4f, swashWeight: f32, footprint: f32, wakeFoam: f32,
 waveNormal: vec3f, roughnessFactor: f32, normal: vec3f, roughness: f32, slopeVariance: f32,
}
fn animalWakes(p:vec2f)->vec3f {
 var slope=vec2f(0.);
 var foam=0.;
 for(var i=0u;i<u32(ocean.clock.z);i++){
  let a=ocean.wakeA[i];
  let b=ocean.wakeB[i];
  let rel=p-a.xy;
  let dist=length(rel);
  if(dist>14.){continue;}
  let age=b.w;
  let strength=b.z*exp(-1.1*age)/sqrt(1.+dist);
  if(strength>.002){
   let x=dist-(.3+1.1*age);
   let spread=.16+.12*age;
   let envelope=exp(-x*x/(spread*spread));
   slope+=strength*envelope*.09*cos(14.*x)*rel/max(dist,.001);
   foam=max(foam,b.z*envelope*exp(-3.2*age));
  }
  let speed=b.x;
  if(b.y*speed>.05){
   let back=-a.zw;
   let side=vec2f(-back.y,back.x);
   let u=dot(rel,back);
   let w=dot(rel,side);
   if(u>0.){
    let arm=abs(w)-.354*u;
    let width=.1+.06*u;
    let fade=b.y*smoothstep(.2,1.,speed)*exp(-u/(2.+1.5*speed));
    let along=6.2832*(u*.94+abs(w)*.34)/max(.35,.38*speed*speed);
    slope+=fade*exp(-arm*arm/(width*width))*.07*cos(along)*normalize(back* -.34+side*sign(w)*.94);
    foam=max(foam,fade*exp(-w*w/.04)*exp(-u/.9));
   }
  }
 }
 return vec3f(slope,foam);
}
fn palmWave(p:vec2f, mark:vec4f)->vec3f {
 let d=p-mark.xy;
 let r=length(d);
 let age=mark.z;
 if(mark.w==0.||r>.56){return vec3f(0.);}
 let x=(r-.048-.61*age)/(.023+.046*age);
 let crest=mark.w*exp(-x*x)*(1.-smoothstep(0.,.62,age));
 let slope=d/max(.01,r)*(.22*x*crest);
 return vec3f(slope,abs(crest)*.19*(1.-smoothstep(0.,.24,age)));
}
fn surface(inPoint:Point, shore:Swash)->Surface {
 let p=inPoint.xz;
 let foot=max(length(dpdx(p)),length(dpdy(p)));
 var f=field(p,foot);
 f.displacement=mix(f.displacement,vec3f(0.,shore.state.r,0.),shore.weight);
 let film=shore.weight*(1.-smoothstep(.045,.38,shore.state.g));
 let ripple=ripples(p,foot);
 let wake=animalWakes(p+ocean.turnOrigin.zw);
 f.tx.y+=wake.x;
 f.tz.y+=wake.y;
 var palm=vec3f(0.);
 if(ocean.clock.w>.5){
  palm=palmWave(inPoint.world.xz,ocean.palmMarks[0])+palmWave(inPoint.world.xz,ocean.palmMarks[1]);
 }
 f.tx.y+=ripple.x;
 f.tz.y+=ripple.y;
 let variance=(f.variance+ripple.z)*mix(1.,.22,film);
 let rough=clamp(pow(pow(ocean.clock.y,4.)+variance,.25),.14,.65);
 var n=normalize(cross(f.tz,f.tx));
 let smoothSurf=vec3f(inPoint.world.x,shore.state.r,inPoint.world.z);
 var swashNormal=normalize(cross(dpdx(smoothSurf),dpdy(smoothSurf)));
 swashNormal*=select(1.,-1.,swashNormal.y<0.);
 n=normalize(mix(n,swashNormal+vec3f(-ripple.x,0.,-ripple.y)*mix(.22,.065,film),shore.weight*.92));
 if(ocean.clock.w>.5){n=normalize(n-vec3f(palm.x,0.,palm.y));}
 let base=normalize(inPoint.base);
 let dxy=max(abs(dpdx(base)),abs(dpdy(base)));
 let finalRough=min(1.,max(rough,.0525)+max(max(dxy.x,dxy.y),dxy.z));
 return Surface(p,f.displacement,f.tx,f.tz,shore.state,shore.weight,foot,max(wake.z,palm.z),n,rough,normalize((ocean.view*vec4f(n,0.)).xyz),finalRough,variance);
}
