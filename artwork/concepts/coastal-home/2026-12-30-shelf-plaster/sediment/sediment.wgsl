// This snapshot only: arrival wall (7), coast rock (8), coast bluff (9).
// The native geometry and frustum bounds are checked by proof.py.
// All three have coastalSoil = shellCover = 1. Gallery caps, turf, the upper
// shelf, tidal film, surf shading and shells have zero weight here. Keep
// the visor's underside grain, which depends on signed face orientation.
struct RockSed { paint:vec3f, height:f32, rough:f32 };

fn sedHash(p:vec2f)->vec2f {
  var q=fract(p.xyx*vec3f(.1031,.1030,.0973));
  q+=vec3f(dot(q,q.yzx+33.33));
  return fract((q.xx+q.yz)*q.zy);
}

fn sedCells(x:vec2f)->vec2f {
  let n=floor(x);
  let f=fract(x);
  var f1=8.;
  var f2=8.;
  for (var j=-1; j<=1; j++) {
    for (var i=-1; i<=1; i++) {
      let offset=vec2f(f32(i),f32(j));
      let r=offset+sedHash(n+offset)-f;
      let d=dot(r,r);
      if (d<f1) { f2=f1; f1=d; }
      else if (d<f2) { f2=d; }
    }
  }
  return sqrt(vec2f(f1,f2));
}

fn sediment(p:vec3f,normal:vec3f,width:f32,kind:u32)->RockSed {
  // The native-plane comparison reflects clip Y before rasterization.
  // Framebuffer derivatives therefore have the same signs as the GL pass.
  let flatSand=normalize(cross(dpdx(p),dpdy(p)));
  let up=abs(flatSand.y);
  let mineral=mat3x3f(2.,14.,-5.,-10.,5.,10.,11.,2.,10.)*(1./15.);
  let fineRock=stone(p*3.2);
  let layers=stone(vec3f(p.x*.45,p.y*9.+fineRock*1.8,p.z*.45));
  let erosion=stone(vec3f(p.x*2.,p.y*.30,p.z*2.));
  let pigment=.89+.10*fineRock+.07*layers;

  let b=(p.y+.2*stone(vec3f(p.x*.18,3.1,p.z*.18))-.05*fineRock)/.26;
  let bed=b+(.27*sin(b*1.9+1.3)+.095*sin(b*4.1));
  let distanceToBed=abs(fract(bed+.5)-.5);
  let bedWidth=max(width/.26,fwidth(bed));
  var shown=0.;
  if (up<.92) {
    shown=smoothstep(.45,.75,stone(vec3f(p.x*.46,floor(bed+.5)*2.3,p.z*.38)));
  }
  let steep=1.-smoothstep(.6,.92,up);
  let resolved=1.-smoothstep(.075,.39,bedWidth);
  let line=(1.-smoothstep(.025+.35*bedWidth,.22+.70*bedWidth,distanceToBed))*resolved*steep*(.12+.88*shown);
  let phase=bed*16.+8.*erosion+1.3*fineRock;
  let lamina=.5*cos(phase)*smoothstep(.48,.70,layers)*shown*steep*(1.-smoothstep(.6,2.6,fwidth(phase)));
  var stain=0.;
  if (up<.92) {
    stain=stone(vec3f(p.x*.12,floor(bed)*1.37,p.z*.12));
  }
  let face=smoothstep(0.,max(.14,1.5*bedWidth),distanceToBed)*steep*resolved;
  let iron=(smoothstep(.31,.7,stain)-.5)*face;

  let sandFace=select(p.xy,p.zy,abs(flatSand.x)>abs(flatSand.z));
  var zone=0.;
  if (up<.75 && width<.045) {
    zone=smoothstep(.6,.74,stone(vec3f(p.x*.17,p.y*.23,p.z*.17)))*(1.-smoothstep(.35,.75,up));
  }
  var pit=0.;
  let tafoniFade=1.-smoothstep(.012,.045,width);
  if (zone*tafoniFade>0.) {
    let cells=sedCells(sandFace*vec2f(5.2,8.3)+vec2f(.9*erosion,1.4*fineRock));
    pit=(1.-smoothstep(.09,.47,cells.x))*smoothstep(.035,.38,cells.y-cells.x)*zone*tafoniFade;
  }
  var varnish=0.;
  if (up<.8) {
    varnish=smoothstep(.6,.86,stone(vec3f(p.x*1.4,p.y*.06,p.z*1.4)))*(1.-smoothstep(.3,.8,up));
  }
  var paint=vec3f(pigment*(1.-.22*line+.036*lamina)*(1.-.15*pit));
  paint=mix(paint,paint*vec3f(1.06,.96,.84),smoothstep(.5,.85,erosion)*.18);
  paint*=vec3f(1.)-vec3f(.13,.24,.34)*iron;
  paint=mix(paint,paint*vec3f(.72,.68,.64),varnish*.45);

  let soffit=smoothstep(.72,.92,-flatSand.y);
  let bluff=1.-smoothstep(.60,.72,up);
  let grainPoint=select(p*95.,mineral*(p*vec3f(51.,72.,51.)),up<.72);
  var gritNoise=0.;
  if (width<.016) { gritNoise=grain(grainPoint)-.5; }
  let grit=.42*gritNoise*(1.-smoothstep(.004,.012,width));
  let rockGrain=bluff*gritNoise*(1.-smoothstep(.005,.016,width))*(.56+.55*shown+.38*zone);
  paint*=1.+.195*rockGrain+soffit*(.75*grit+.12*(layers-.5)+.08*(fineRock-.5));

  let relief=-.012*iron-.006*pit-.009*line+.0009*lamina+.00087*rockGrain+.00060*soffit*grit;
  return RockSed(paint,(1.-smoothstep(.025,.12,width))*stone(p*3.)*.022+relief,.89);
}
