// Raw rows and sample indices use the original offscreen texture order.
@group(0) @binding(0) var<storage,read> unlit:array<vec4f>;
@group(0) @binding(1) var<storage,read> mask:array<u32>;
@group(0) @binding(2) var<uniform> lamp:vec4f;

@vertex fn vs(@builtin(vertex_index) k:u32)->@builtin(position) vec4f{
 let xy=vec2f(select(-1.,3.,k==1u),select(-1.,3.,k==2u));
 return vec4f(xy,0.,1.);
}

// The GL calibration measured positive half values rounded toward zero.
// This separate control explicitly emulates that conversion. All captured
// inputs are finite, non-negative and within normal binary16 range.
fn lowerHalf(x:vec2f)->vec2f{
 let t=pack2x16float(x);
 let hi=unpack2x16float(t)>x;
 return unpack2x16float(t-select(0u,1u,hi.x)-select(0u,65536u,hi.y));
}

@fragment fn fs(@builtin(position) p:vec4f,@builtin(sample_index) id:u32)->@location(0) vec4f{
 let row=u32(p.y)*640u+u32(p.x);
 let original=unlit[id*230400u+row];
 let contribution=select(vec3f(0.),lamp.xyz,(mask[row]&(1u<<id))!=0u);
 let cell=vec4f(original.xyz+contribution,original.w);
 if(lamp.w>0.5){return vec4f(lowerHalf(cell.xy),lowerHalf(cell.zw));}
 return cell;
}
