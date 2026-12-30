@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var lin:sampler;
@group(0) @binding(2) var dst:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) p:vec3u) {
 let extent=textureDimensions(dst);
 if(any(p.xy>=extent)){return;}
 let point=(vec2f(p.xy)+0.5)/vec2f(extent);
 textureStore(dst,p.xy,textureSampleLevel(src,lin,point,0.));
}
