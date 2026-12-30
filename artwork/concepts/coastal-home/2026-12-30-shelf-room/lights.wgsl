// Shared fixture and probe evaluation. The frame carries 16 light regions.
fn localPosition(p:vec3f,r:u32)->vec3f {
 let axis=cageAxis[r]; let frame=cageFrame[r];
 if(axis.z<.5){return p;}
 let d=p-frame.xyz; let s=dot(d.xz,axis.xy)*axis.w;
 return vec3f(dot(d.xz,vec2f(axis.y,-axis.x))*axis.w,d.y-frame.w*s,s);
}
fn regionLight(p:vec3f,n:vec3f)->vec3f {
 let outside=max(vec3f(0.),fallback[0]+fallback[1]*n.x+fallback[2]*n.y+fallback[3]*n.z);
 var result=vec3f(0.); var total=0.; var cover=0.;
 for(var r=0u;r<16u;r++){
  let lo=cageMin[r];let hi=cageMax[r];let pt=localPosition(p,r);
  let distance=max(max(lo-pt,pt-hi),vec3f(0.));
  let support=1.-smoothstep(0.,.25,max(distance.x,max(distance.y,distance.z)));
  if(support>0.){
   let d=(pt-(lo+hi)*.5)/(hi-lo);
   let score=.25+dot(d,d);
   let weight=support/(score*score);
   result+=weight*regionSamples(p,n,r,pt);
   total+=weight;cover=max(cover,support);
  }
 }
 if(total>0.){return mix(outside,result/total,cover);}
 return outside;
}
fn inBox(p:vec3f,lo:vec3f,hi:vec3f)->bool{
 return all(p>=lo-vec3f(.05001))&&all(p<=hi+vec3f(.05001));
}
fn installed(p:vec3f,n:vec3f)->vec3f{
 var sum=vec3f(0.);
 for(var i=0u;i<18u;i++){
  let rgb=lineColor[i];
  if(dot(rgb,vec3f(1.))<=0.){continue;}
  let lo=lineMin[i].xyz;let hi=lineMax[i];
  if(!inBox(p,lo,hi)){continue;}
  let fade=lineMin[i].w;
  var weight=1.;
  if(fade<0.){weight=smoothstep(0.,-fade,p.x-lo.x);}
  if(fade>0.){let d=min(p-lo,hi-p);weight=smoothstep(0.,fade,min(d.x,min(d.y,d.z)));}
  sum+=rgb*weight*line(p,n,lineA[i],lineB[i]);
 }
 for(var i=0u;i<10u;i++){
  let rgb=pointColor[i].xyz;
  if(dot(rgb,vec3f(1.))<=0.){continue;}
  if(!inBox(p,pointMin[i],pointMax[i])){continue;}
  let l=pointPosition[i]-p;
  let r2=max(dot(l,l),1e-4);
  let dir=l*inverseSqrt(r2);
  let cone=pointCone[i];
  var gain=1.;
  if(cone.w>0.){
   let a=dot(-dir,cone.xyz);
   let open=smoothstep(cone.w,1.,a);
   gain=mix(shadeThrough[i]*sqrt(max(0.,1.-a*a)),1.,open);
  }
  let fade=pointColor[i].w;
  if(fade>0.){gain*=smoothstep(0.,fade,p.x-pointMin[i].x);}
  sum+=rgb*max(dot(n,dir),0.)*gain/r2;
 }
 return sum;
}
