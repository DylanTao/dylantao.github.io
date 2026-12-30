struct Camera { view:mat4x4f,projection:mat4x4f }
struct Terrain {
 @builtin(position) projected:vec4f,
 @location(0) height:f32,
 @location(1) @interpolate(flat) kind:f32
}
@group(0) @binding(0) var<uniform> camera:Camera;
@vertex fn canopy(@location(0) point:vec4f)->Terrain{
 let p=camera.projection*camera.view*vec4f(point.xyz,1.);
 return Terrain(vec4f(p.x,-p.y,.5*(p.z+p.w),p.w),point.y,point.w);
}
@fragment fn highest(q:Terrain)->@location(0) vec4f{
 return vec4f(q.height,q.kind,0.,1.);
}
