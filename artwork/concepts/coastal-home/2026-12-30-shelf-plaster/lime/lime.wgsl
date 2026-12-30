// Lime plaster, following the house shader's three projections and grain filter.
fn streak(q:vec2f,d:vec2f,seed:f32)->f32{
 let n=vec2f(-d.y,d.x);
 return grain(vec3f(dot(q,d)*3.1,dot(q,n)*15.,seed));
}
fn strokes(uv:vec2f,seed:f32)->f32{
 let q=uv+.16*vec2f(grain(vec3f(uv*.9,seed)),grain(vec3f(uv*.9,seed+3.1)))-.08;
 let a=streak(q,vec2f(.97,.24),seed);
 let b=streak(q,vec2f(.42,.91),seed+2.);
 let c=streak(q,vec2f(.83,-.56),seed+4.);
 let ab=mix(a,b,smoothstep(.38,.62,grain(vec3f(q*1.6,seed+7.3))));
 return mix(ab,c,smoothstep(.55,.75,grain(vec3f(q*1.6,seed+11.7))));
}
struct Lime{ paint:vec3f, burnish:f32, height:f32 };
fn limeTerms(p:vec3f,normal:vec3f,width:f32)->Lime{
 let axes=pow(abs(normalize(normal*worldToView)),vec3f(4.));
 let weights=axes/max(axes.x+axes.y+axes.z,.0001);
 let fade=1.-smoothstep(.005,.03,width);
 let t=weights.x*strokes(p.zy,1.3)+weights.y*strokes(p.xz,2.9)+weights.z*strokes(p.xy,4.7);
 let clouds=stone(p*.85+1.7)*.65+stone(p*2.6+9.1)*.35;
 let burn=smoothstep(.52,.86,t)*fade*(.4+.6*clouds);
 let mineral=mat3x3f(2.,14.,-5.,-10.,5.,10.,11.,2.,10.)*(1./15.);
 let grit=(grain(mineral*(p*94.))-.5)*(1.-smoothstep(.003,.011,width))*(1.-.74*burn);
 let light=.85+.22*clouds+.15*(t-.5)*fade+.103*grit;
 let color=mix(vec3f(1.),vec3f(1.03,1.,.95),smoothstep(.45,.8,stone(p*.42+5.3))*.7);
 return Lime(light*color,burn,t*.0014+clouds*.0014+grit*.00024);
}
