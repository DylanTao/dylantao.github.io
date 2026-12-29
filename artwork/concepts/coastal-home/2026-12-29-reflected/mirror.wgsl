// The capture and both matrices are from reflection.mjs. The same GL rows
// are uploaded to both devices. Only the final render target changes origin.
@group(0) @binding(1) var colourMap: texture_2d<f32>;
@group(0) @binding(2) var depthMap: texture_2d<f32>;
@group(0) @binding(3) var linear: sampler;
fn edge(uv:vec2f)->f32{
  let v=min(uv,1.-uv);
  return min(v.x,v.y);
}
fn readDepth(uv:vec2f)->f32{
  let size=textureDimensions(depthMap);
  return textureLoad(depthMap,vec2i(min(vec2u(saturate(uv)*vec2f(size)),size-1u)),0).r;
}
fn readRadiance(uv:vec2f)->vec3f{
  return textureSampleLevel(colourMap,linear,uv,0.).rgb;
}
// Sky-to-sky broadening is the offshore limit, with shore weight zero.
fn mirror(hit:vec4f,world:vec3f,n:vec3f,variance:f32,rough:f32,footprint:f32,base:vec3f)->vec3f{
  if(hit.w<=.0001 || ocean.info.z<=0.){return base;}
  let plane=hit.xy/hit.w;
  let depth=readDepth(plane);
  let point=ocean.back*vec4f(plane*2.-1.,depth*2.-1.,1.);
  var reach=clamp(length(point.xyz-point.w*world)/max(abs(point.w),1e-6),.85,100.);
  if(depth>.99998 || point.w<=.000001){reach=120.;}
  let incoming=normalize(world-ocean.eyeTime.xyz);
  let ray=reflect(incoming,n);
  let projected=ocean.mirror*vec4f(world+ray*reach,1.);
  let aimed=projected.xy/max(projected.w,.001);
  let valid=smoothstep(.001,.055,edge(aimed))*smoothstep(0.,.045,ray.y)*step(.001,projected.w);
  let uv=mix(plane,aimed,valid);
  let angle=max(0.,dot(n,-incoming));
  var weight=fresnel(angle);
  let mean=max(-incoming.y,0.);
  if(depth>=.999999 && footprint>.18 && mean<.29 && readDepth(uv)>=.999999){
    let spread=.5*variance*(1.-mean*mean);
    let overlap=spread/(spread+mean*mean+1e-6);
    let grazing=1.-smoothstep(.035,.135,mean);
    let breadth=smoothstep(.18,.60,footprint)*(1.-smoothstep(.14,.29,mean))*smoothstep(16.,32.,length(world.xz-ocean.eyeTime.xz));
    weight=mix(weight,fresnel(mean),1.-(1.-smoothstep(.18,.82,footprint)*grazing*overlap)*(1.-.67*breadth));
  }
  let streak=clamp(.0015+.54*sqrt(max(variance,0.))+rough*.003,.0015,.055)*mix(1.14,.72,angle)*.84745763;
  let a=vec2f(max(ocean.info.x,streak*.12),0.);
  let b=vec2f(0.,max(ocean.info.y,streak));
  var value=readRadiance(uv)*.24;
  value+=readRadiance(uv+a)*.1;
  value+=readRadiance(uv-a)*.1;
  value+=readRadiance(uv+b*.45)*.15;
  value+=readRadiance(uv-b*.45)*.15;
  value+=readRadiance(uv+b)*.13;
  value+=readRadiance(uv-b)*.13;
  return mix(base,value*weight,ocean.info.z*smoothstep(.001,.028,edge(uv)));
}
