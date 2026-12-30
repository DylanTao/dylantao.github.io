// PBR terms follow the live MeshStandardMaterial.
const INV_PI=0.31830988618379;
fn direct(m:Material,v:vec3f,l:vec3f,col:vec3f)->vec3f{
 let n=m.normal;
 let h=normalize(v+l);
 let nl=saturate(dot(n,l)); let nv=saturate(dot(n,v));
 let nh=saturate(dot(n,h)); let vh=saturate(dot(v,h));
 let a=m.roughness*m.roughness; let a2=a*a;
 let fresnel=exp2((-5.55473*vh-6.98316)*vh);
 let f=.04*(1.-fresnel)+fresnel;
 let gv=nl*sqrt(a2+(1.-a2)*nv*nv);
 let gl=nv*sqrt(a2+(1.-a2)*nl*nl);
 let visibility=.5/max(gv+gl,1e-6);
 let d=nh*nh*(a2-1.)+1.;
 return col*nl*INV_PI*(m.diffuse+vec3f(f*visibility*a2/(d*d)));
}
struct Outputs {
 @location(0) colour:vec4f,
 @location(1) albedo:vec4f,
 @location(2) nr:vec4f,
}
@fragment fn fs(v:Vary,@builtin(front_facing) front:bool)->Outputs{
 var m=sandstone(v,front);
 // Deliberate negative control uses the original unweathered colour.
 if(u.flags.z>0.){m.diffuse=u.diffuse.rgb*v.color;}
 let view=normalize(-v.eye);
 let worldN=worldDirection(m.normal);
 let incoming=lightField(v.world,worldN);
 let reflected=environmentRay(view,m.normal,m.roughness);
 let sunLight=scene.solar.rgb*sunlight(v.shadowCoord);
 let installed=lamps(v.world,worldN);
 var illum=vec3f(0.);
 for(var i=0;i<8;i++){
  let light=u.lights[i];
  let delta=light.position.xyz-v.eye;
  let l=normalize(delta);
  let dist=length(delta);
  var attenuation=1./max(pow(dist,light.colour.w),.01);
  if(light.position.w>0.){
   let f=dist/light.position.w;
   let cutoff=saturate(1.-f*f*f*f); attenuation*=cutoff*cutoff;
  }
  if(i==7){attenuation*=smoothstep(u.spot.w,u.penumbra.x,dot(l,u.spot.xyz));}
  illum+=direct(m,view,l,light.colour.xyz*attenuation);
 }
 illum+=direct(m,view,u.sun.xyz,sunLight);
 illum+=installed*INV_PI*m.diffuse;
 let nv=saturate(dot(m.normal,view));
 let r=m.roughness*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);
 let fab=vec2f(-1.04,1.04)*(min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y)+r.zw;
 let single=.04*fab.x+fab.y;
 let rest=1.-(fab.x+fab.y);
 let average=.04+.96*.047619;
 let multi=single*average/(1.-rest*average)*rest;
 illum+=reflected*single+(multi+m.diffuse*(1.-single-multi))*incoming*INV_PI;
 let fog=smoothstep(u.fog.w,u.sun.w,-v.eye.z);
 return Outputs(vec4f(mix(illum,u.fog.rgb,fog),1.),vec4f(m.diffuse,1.),vec4f(m.normal,m.roughness));
}