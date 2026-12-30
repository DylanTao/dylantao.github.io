// Warm cut stone and travertine from realism.mjs. Rock color is RGB, not the monochrome linen/ash factor.
struct Rock { n:vec3f, paint:vec3f };
fn rockTerms(p:vec3f,eye:vec3f,normal:vec3f,kind:u32)->Rock{
 let width=max(length(dpdx(p)),length(dpdy(p)));
 let fade=1.-smoothstep(.025,.12,width);
 let pores=grain(p*95.);
 let base=vec3f(.86+.20*stone(p*3.2)+.045*pores);
 let bands=stone(vec3f(p.x*.55,p.y*7.+p.z*7.+stone(p*.8)*2.5,p.z*.55+p.x*.2));
 let travPores=step(.83,grain(p*62.))*(1.-smoothstep(.002,.008,width));
 let warm=mix(vec3f(1.),vec3f(1.05,.98,.9),smoothstep(.55,.8,bands)*.35);
 let pigment=warm*(.88+.16*bands+.04*pores)*(1.-.3*travPores);
 let height=select(fade*(stone(p*32.)*.001),fade*stone(p*24.)*.0006-travPores*.0012,kind==5u);
 var x=dpdx(-eye);
 var y=dpdy(-eye);
 let xs=max(length(x),1e-10);
 let ys=max(length(y),1e-10);
 x/=xs;
 y/=ys;
 let r1=cross(y,normal);
 let r2=cross(normal,x);
 let det=dot(x,r1);
 let grad=sign(det)*((dpdx(height)/xs)*r1+(dpdy(height)/ys)*r2);
 let bump=abs(det)*normal-grad;
 let norm=select(normal,bump*inverseSqrt(dot(bump,bump)),dot(bump,bump)>1e-12);
 return Rock(norm,select(base,pigment,kind==5u));
}

// Leave one additional guard texel around all taps [-2,+1].
fn covered(q:vec4f)->bool {
 let pixel=vec2i(floor(q.xy/q.w*2048.+vec2f(.5)))-vec2i(1216,1280);
 return all(pixel>=vec2i(3))&&all(pixel<vec2i(830,510));
}
