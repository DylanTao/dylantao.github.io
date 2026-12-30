struct Draw { view:mat4x4f, model:mat4x4f, energy:vec4f };
struct Scene { projection:mat4x4f, fog:vec4f };
@group(0) @binding(0) var<storage,read> packet:array<Draw>;
@group(0) @binding(1) var<uniform> scene:Scene;
struct Out {
 @builtin(position) clip:vec4f,
 @location(0) point:vec3f,
 @location(1) normal:vec3f,
 @location(2) @interpolate(flat) direct:vec3f,
};
@vertex fn vs(@location(0) xyz:vec3f,@builtin(instance_index) id:u32,@builtin(vertex_index) vid:u32)->Out{
 let d=packet[id];
 let v=d.view*(d.model*vec4f(xyz,1.));
 let q=scene.projection*v;
 var normal=vec3f(0.,1.,0.);
 if(d.energy.a==1.){normal=normals[vid];}
 return Out(vec4f(q.xy,(q.z+q.w)*0.5,q.w),xyz,normal,d.energy.rgb);
}

// Direct line integral from the active shader. The alternative evaluates
// the same geometric integral in a local coordinate frame.
fn line(p:vec3f,n:vec3f,a:vec3f,b:vec3f)->f32{
 var u=a-p;
 var v=b-p;
 let p0=dot(n,u);
 let p1=dot(n,v);
 if(p0<=0.&&p1<=0.){return 0.;}
 if(p0<0.){u=mix(u,v,p0/(p0-p1));}
 else if(p1<0.){v=mix(u,v,p0/(p0-p1));}
 let d=v-u;
 if(stable){
  let axis=normalize(d);
  let a0=dot(u,axis);let a1=dot(v,axis);
  let offset=u-axis*a0;
  let q=max(dot(offset,offset),1e-9);
  let transverse=dot(n,offset)/q*(a1/length(v)-a0/length(u));
  return max(0.,transverse+dot(n,axis)*(1./length(u)-1./length(v)));
 }
 let h=dot(d,d);let k=2.*dot(u,d);let l=dot(u,u);
 let den=max(4.*h*l-k*k,1e-7);
 let q0=sqrt(max(l,1e-6));let q1=sqrt(max(h+k+l,1e-6));
 let f=(2./den)*(max(dot(n,u),0.)*((2.*h+k)/q1-k/q0)-dot(n,d)*((k+2.*l)/q1-2.*l/q0));
 return max(f,0.)*sqrt(h);
}
@fragment fn fs(incoming:Out,@builtin(sample_index) id:u32,@builtin(front_facing) facing:bool)->@location(0) vec4f{
 var result=vec4f(0.);
 let worldNormal=select(-1.,1.,facing)*normalize(incoming.normal);
 let term=line(incoming.point,worldNormal,origin,endPoint);
 result[id]=incoming.direct[channel]*term;
 return result;
}
