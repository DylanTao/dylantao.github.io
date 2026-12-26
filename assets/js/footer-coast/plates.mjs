// The coast as a set of printing plates. The mesh names come from the two La Jolla
// models. Read these once per material, never by guessing a surface from its colour.
export function coastGroup(name) {
  if (/^CoastPeople|^PierLampBulbs/.test(name)) return 9;
  if (/groundcover|frond|tennis green|sage/i.test(name)) return 1;
  if (/sandstone|sand$/i.test(name)) return 2;
  if (/tiled|terracotta|sunlit clay|stucco|petal|rose plaster|board red/i.test(name)) return 3;
  if (/glazing|in glass|tennis blue|blue trim|blue board|pacific water/i.test(name)) return 4;
  if (/charcoal|seal|fins/i.test(name)) return 5;
  if (/lamplight|studio light|firelight/i.test(name)) return 6;
  if (/cedar|oak/i.test(name)) return 7;
  if (/foam|stringer/i.test(name)) return 8;
  return 0;
}

const common = /* glsl */ `
  uniform sampler2D tBeauty, tStructure;
  uniform vec2 uRes;
  uniform float uPx, uPPU, uExposure, uDark;
  uniform vec4 uQuiet, uFrustum;
  uniform mat4 uWorld;
  uniform vec3 uInk[6], uKey;
  uniform vec4 uLamps[4];
  varying vec2 vUv;
  // Six swatches including the sheet. Work in the same sRGB inks as the printed page.
  #define PAPER uInk[0]
  #define SUN uInk[1]
  #define LEAF uInk[2]
  #define CLAY uInk[3]
  #define WATER uInk[4]
  #define KEY uInk[5]

  float lightAt(vec4 b) {
    vec3 h = max(b.rgb / max(b.a, .001), 0.) * uExposure;
    return dot(sqrt(h / (h + .34)), vec3(.2126,.7152,.0722));
  }
  // A cut at a silhouette is heavier than an internal crease. Ignore depth
  // changes due to the pitch of the sea plane and the slope of a roof.
  vec2 cut(vec4 s, vec4 other) {
    if (s.w <= 0. && other.w <= 0.) return vec2(0.);
    float outside = s.w <= 0. || other.w <= 0. ? 1. : step(8.,abs(s.w-other.w)*uPPU/uPx);
    float inner = max(.68*step(.5,abs(s.z-other.z)),.53*step(.42,length(s.xy-other.xy)));
    return vec2(outside,inner);
  }
  vec2 edges(vec4 s, vec2 px) {
    vec2 x=vec2(px.x,0.), y=vec2(0.,px.y);
    return max(max(cut(s,texture2D(tStructure,vUv+x)),cut(s,texture2D(tStructure,vUv-x))),
               max(cut(s,texture2D(tStructure,vUv+y)),cut(s,texture2D(tStructure,vUv-y))));
  }
  float credit() {
    if (uQuiet.z <= uQuiet.x) return 0.;
    vec2 d=max(max(uQuiet.xy-vUv,vUv-uQuiet.zw),0.)*uRes/uPx;
    return 1.-smoothstep(.14,1.,length(d/vec2(90.,25.)));
  }
  // A foreground swell extends across the bay. Keep the crest above the type,
  // including the second line on a small phone. No rectangle cut into the sea.
  float foreground() {
    if(uQuiet.z<=uQuiet.x) return -1000.;
    float x=gl_FragCoord.x/uPx;
    float crest=8.+2.7*sin(x*.035)+1.4*sin(x*.091)+.9*sin(x*.26);
    return (uQuiet.w-vUv.y)*uRes.y/uPx+crest;
  }
  void lay(vec3 rgb,float alpha) {
    alpha = clamp(alpha,0.,1.);
    gl_FragColor = vec4(rgb*alpha, alpha);
  }
  vec3 worldAt(vec4 s) {
    return (uWorld * vec4(mix(uFrustum.xy, uFrustum.zw, vUv),-s.w,1.)).xyz;
  }
  vec3 normalAt(vec4 s) {
    return normalize(mat3(uWorld)*vec3(s.xy,sqrt(max(0.,1.-dot(s.xy,s.xy)))));
  }
  float swell(vec3 p) {
    vec2 q = p.xz*uPPU/uPx;
    return sin(q.y*.27+.77*sin(q.x*.044+q.y*.038)+.41*sin(q.x*.13))
          +.6*sin(q.y*.08+q.x*.07)+.35*sin(q.y*.53-q.x*.023);
  }
  float pool(vec3 p) {
    float h=0.;
    for(int i=0;i<4;i++) {
      vec3 d=p-uLamps[i].xyz;
      h+=uLamps[i].w/(1.+dot(d,d)*3.);
    }
    return h;
  }
`;

const halftone =
  common +
  /* glsl */ `
  float screenDot(vec2 q, float tone){
    vec2 screen = mat2(.866,.5,-.5,.866)*q/5.4;
    float d = length(fract(screen)-.5);
    return 1.-smoothstep(.39*tone-.055,.39*tone+.055,d);
  }
  void main(){
    vec4 s=texture2D(tStructure,vUv), b=texture2D(tBeauty,vUv);
    vec2 px = uPx/uRes;
    vec2 e = edges(s,px);
    if(s.w<=0.){lay(KEY,e.x*.86);return;}
    vec2 q=gl_FragCoord.xy/uPx;
    float group=floor(s.z/128.);
    bool sea=s.z<-.5&&s.z>-1.5, hill=s.z< -1.5, night=uDark>.5;
    float light=lightAt(b);
    float shade=clamp(night ? 1.-light*1.33 : (.87-light)*2.4, .0,1.);
    float dotInk=screenDot(q, .14+.79*shade);
    float hatch=step(.75,shade)*step(.78,fract((q.x-q.y)*.21));
    vec3 colour=PAPER;
    if(hill) {
      colour=night?mix(KEY,LEAF,.52*dotInk):mix(PAPER,CLAY,.65*dotInk);
      if(night&&light>.44)colour=SUN;
    } else if(sea) {
      float crest=swell(worldAt(s));
      if(night) {
        colour=light>.26||crest>.91?LEAF:KEY;
        if(light>.39||crest>1.5)colour=WATER;
        if(light>.66)colour=SUN;
        colour=mix(colour,KEY,.4*dotInk);
      } else {
        colour=light+.075*crest < .58 ? LEAF:WATER;
        if(crest< -1.31&&light<.67)colour=KEY;
        colour=mix(colour,KEY,.29*dotInk);
        if(light>.8||crest>1.47)colour=PAPER;
      }
    } else {
      if(group==1.)colour=LEAF;
      if(group==2.||group==7.)colour=SUN;
      if(group==3.)colour=CLAY;
      if(group==4.)colour=WATER;
      if(group==5.)colour=KEY;
      if(group==6.)colour=SUN;
      if(night&&light<.62)colour=group==2.?(light>.5?CLAY:LEAF):mix(KEY,colour,light>.36?.72:.39);
      else if(shade>.63)colour=mix(colour,KEY,.28);
      else if(light>.94)colour=mix(colour,PAPER,.24);
      colour=mix(colour,KEY,max(.46*dotInk,hatch*.44));
      // Pull the warm plate a fraction to one side of the keyline.
      vec4 shifted=texture2D(tStructure,vUv+vec2(1.62,.48)*px);
      float slip=step(.5,abs(shifted.z-s.z));
      colour=mix(colour,CLAY,.68*slip*(1.-e.x));
      colour=mix(colour,KEY,max(e.x*.9,e.y*.68));
      if(group==6. || (night&&light>.75))colour=SUN;
    }
    if(foreground()>0.&&(sea||credit()>.93)) {
      float wave=swell(worldAt(s));
      vec3 seaInk=mix(KEY,LEAF,(night?.47:.72)*step(-.6,wave));
      if(wave>1.15)seaInk=mix(KEY,WATER,credit()>.05?.32:.94);
      colour=mix(seaInk,KEY,.38*dotInk);
    }
    lay(colour,1.);
  }
`;

const silkscreen =
  common +
  /* glsl */ `
  void main() {
    vec4 s=texture2D(tStructure,vUv), b=texture2D(tBeauty,vUv);
    if(s.w<=0.){lay(PAPER,0.);return;}
    bool sea=s.z<-.5&&s.z>-1.5, hill=s.z< -1.5, night=uDark>.5;
    float light=lightAt(b);
    float group=floor(s.z/128.);
    vec3 n=normalAt(s);
    float side=dot(n,normalize(uKey));
    vec3 colour;
    if (hill) {
      colour=night?(light>.43?SUN:WATER):(light>.78?LEAF:WATER);
    } else if(sea) {
      float wave=swell(worldAt(s));
      colour=night&&light+.04*wave<.16?KEY:WATER;
      if(!night&&wave<-.87)colour=KEY;
      if(light>(night?.34:.73)&&wave>.34)colour=night?CLAY:PAPER;
      if(light>(night?.57:.86))colour=night?SUN:PAPER;
    } else if ((group==6. && night)|| (night && light>.72)) colour=SUN;
    else if(group==1.) colour=night&&n.y<.87?KEY:LEAF;
    else if(group==2.) colour=night?(n.y>.93?CLAY:KEY):(n.y>.65?SUN:CLAY);
    else if(group==3.||group==7.) colour=night&&side<-.32?KEY:CLAY;
    else if(group==4.) colour=night?(light>.38?WATER:KEY):(light>.59?WATER:KEY);
    else if(group==5.) colour=KEY;
    else if(group==8.) colour=PAPER;
    else colour=night?(n.y>.6?CLAY:WATER):(light>.79?PAPER:WATER);
    if(foreground()>0.&&(sea||credit()>.93)) {
      float wave=swell(worldAt(s));
      colour=wave>(night?-.45:1.12)&&(night||credit()<.02)?WATER:KEY;
    }
    lay(colour,1.);
  }
`;

// One wash for the shore, violet pen for the forms, short soundings across the swell.
const fieldNotes =
  common +
  /* glsl */ `
  void main() {
    vec4 s=texture2D(tStructure,vUv), b=texture2D(tBeauty,vUv);
    vec2 e=edges(s,uPx/uRes);
    if(s.w<=0.) { lay(KEY,.72*e.x);return; }
    bool sea=s.z<-.5&&s.z>-1.5, hill=s.z< -1.5, night=uDark>.5;
    vec3 p=worldAt(s);
    float group=floor(s.z/128.);
    float light=lightAt(b);
    float shade=1.-smoothstep(night?.16:.49,night?.59:.85,light);
    vec3 pigment=PAPER;
    float line=max(e.x,e.y);
    if (hill) {
      pigment=mix(PAPER,LEAF,.38+.18*shade);
      line=.44*e.x;
    } else if(sea){
      float crest=swell(p);
      float depth=clamp(shade+.09*crest,0.,1.);
      pigment=mix(WATER,LEAF,.34*depth);
      pigment=mix(pigment,PAPER,.7*step(.8,light)+.24*step(1.27,crest));
      // A long ink line interrupted by a shorter mark across the wave.
      float dash=step(.32,fract(p.x*uPPU/uPx*.019+p.z*.12));
      line=step(.87,crest)*step(crest,1.14)*dash*.67;
    } else {
      if(group==1.) pigment=LEAF;
      if(group==2.) pigment=SUN;
      if(group==3.||group==7.) pigment=CLAY;
      if(group==4.) pigment=WATER;
      if(group==5.) pigment=mix(KEY,WATER,.35);
      if(group==9.) pigment=CLAY;
      if(night) pigment=mix(PAPER,pigment,.44+.42*(1.-shade));
      pigment=mix(pigment,KEY,(night?.04:.16)*shade);
      if(group==6.&&light>.52) pigment=vec3(1.,.77,.46);
    }
    if (night) {
      float warmth=pool(p);
      pigment=mix(pigment,vec3(1.,.67,.35),clamp(warmth+smoothstep(.64,.88,light),0.,1.));
    }
    vec3 pen=mix(pigment,KEY,line*(hill?.54:.83));
    lay(mix(pen,PAPER,.59*credit()),1.);
  }
`;

// Short strokes follow the surface of a roof or a wall. Separate dry bristles catch
// along the leading edge. On the water the brush lies down and skips over the swell.
const brushwork =
  common +
  /* glsl */ `
  float grain(vec2 v){
    vec3 q=fract(v.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  void main(){
    vec4 s=texture2D(tStructure,vUv), b=texture2D(tBeauty,vUv);
    if(s.w<=0.) {lay(PAPER,0.);return;}
    vec3 p=worldAt(s), n=normalAt(s), axis=abs(n);
    float group=floor(s.z/128.);
    bool sea=s.z<-.5&&s.z>-1.5, hill=s.z< -1.5, night=uDark>.5;
    // Anchor the mark to its surface rather than the browser window.
    vec2 q=axis.y>max(axis.x,axis.z)?p.xz:(axis.x>axis.z?p.zy:p.xy);
    if(sea) q=vec2(p.x,p.z*.51);
    // The distant relief is steeply foreshortened. Follow the projected ridge
    // in elevation so a hillside doesn't pull the brush into vertical streaks.
    if(hill) q=vec2(p.x,dot(p,uWorld[1].xyz));
    q*=uPPU/uPx;
    float angle=sea?.045:group==1.?1.13:group==4.?1.52:hill?.37:.18;
    q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
    q.y+=.87*sin(q.x*.09+sin(q.y*.18));
    q/=sea?vec2(17.,3.):vec2(13.,4.8);
    q.x+=.7*floor(q.y);
    vec2 cell=floor(q), f=fract(q)-.5;
    float load=grain(cell), fibre=grain(vec2(cell.x,floor(q.y*4.)));
    float mark=1.-smoothstep(.53,.84,length(vec2(f.x,1.25*f.y))+.11*fibre);
    float light=lightAt(b);
    float sun=clamp(dot(n,normalize(uKey)),0.,1.);
    float strength=night?smoothstep(.09,.72,light):smoothstep(.38,.93,light);
    strength+=.27*(load-.5)+.09*(fibre-.5)+.08*sun;
    vec3 base=group==1.?LEAF:group==2.?SUN:group==3.||group==7.?CLAY:group==4.?WATER:group==5.?KEY:PAPER;
    if (hill) base=mix(WATER,LEAF,.25+.27*load);
    if (sea) {
      base=WATER;
      strength+=.18*swell(p);
    }
    if(night)base=mix(KEY,base,.35+.45*strength);
    vec3 shade=mix(base,KEY,night?.6:.42);
    vec3 shine=mix(base,night?vec3(.80,.68,.83):vec3(1.,.93,.78),night?.31:.48);
    vec3 stroke=strength<.36?shade:strength<.73?base:shine;
    vec3 paint=mix(mix(shade,base,load),stroke,mark);
    paint+=.08*mark*(fibre-.34);
    if(night)paint=mix(paint,vec3(1.,.66,.26),clamp(pool(p)+smoothstep(.64,.91,light),0.,1.));
    if(sea&&light>(night?.72:.83))paint=mix(paint,night?vec3(1.,.78,.51):PAPER,.77*mark);
    if(group==9.)paint=mix(paint,CLAY,.73);
    float deep=smoothstep(-9.,4.,foreground())*(sea?1.:credit());
    vec3 wash=mix(vec3(.09,.17,.27),WATER,(night?.59:.35)*mark);
    lay(mix(paint,wash,deep*(.52+.48*credit())),1.);
  }
`;

// Integrate an idealised day of sunlight, sampled every quarter hour. Sand and glass
// cool quickly. Concrete and the ocean hold heat from earlier in the afternoon. Since
// the input is the sun dial, a jump in the clock also rewinds the stored heat.
export function storedSun(minute, { sunrise = 360, sunset = 1080 } = {}) {
  const span = Math.max(1, sunset - sunrise);
  const tau = [38, 173, 498];
  const decay = tau.map((t) => Math.exp(-15 / t));
  const held = [0, 0, 0];
  for (let i = 95; i >= 0; i--) {
    const phase = (((minute - i * 15 - 7.5) % 1440) + 1440) % 1440;
    const sunlight = Math.sin(Math.PI * Math.min(1, Math.max(0, (phase - sunrise) / span)));
    for (let j = 0; j < 3; j++) held[j] = held[j] * decay[j] + sunlight * (1 - decay[j]);
  }
  // Include the heat still present from previous days of this length.
  return held.map((h, j) => h / (1 - Math.pow(decay[j], 96)));
}

const thermal =
  common +
  /* glsl */ `
  uniform vec3 uStored;
  vec3 heatInk(float heat){
    float hot=max(heat-.7,0.);
    heat=min(heat,.7)+.30*hot/(.30+hot);
    vec3 c=mix(vec3(.031,.035,.155),vec3(.145,.087,.420),smoothstep(0.,.22,heat));
    c=mix(c,vec3(.360,.115,.520),smoothstep(.17,.41,heat));
    c=mix(c,vec3(.790,.140,.340),smoothstep(.36,.6,heat));
    c=mix(c,vec3(.987,.345,.14),smoothstep(.52,.75,heat));
    c=mix(c,vec3(1.,.765,.28),smoothstep(.69,.88,heat));
    return mix(c,vec3(1.,.982,.84),smoothstep(.87,1.,heat));
  }
  void main(){
    vec4 s=texture2D(tStructure,vUv), b=texture2D(tBeauty,vUv);
    if (s.w<=0.) {lay(PAPER,0.);return;}
    vec3 p=worldAt(s), n=normalAt(s);
    float group=floor(s.z/128.);
    float light=lightAt(b);
    float gain=clamp(dot(n,normalize(uKey)),0.,1.);
    float sun=uStored.x*(.32+.68*gain)*smoothstep(.17,.90,light);
    float retained=uStored.y;
    float temp=.31+.26*retained+.16*sun;
    bool sea=s.z<-.5&&s.z>-1.5;
    if(s.z< -1.5)temp=.16+.22*retained+.12*sun;
    if(sea) temp=.128+.28*uStored.z+.026*swell(p);
    if(group==1.) temp=.19+.14*retained+.12*sun;
    if(group==2.) temp=.28+.14*retained+.33*sun;
    if(group==3.||group==7.)temp=.39+.28*retained+.26*sun;
    if(group==4.)temp=.13+.08*uStored.x+.14*light;
    if(group==5.)temp=.22+.16*sun;
    if(group==6.)temp=.35+.61*smoothstep(.44,.95,light);
    if(group==9.)temp=.79;
    float warm=pool(p);
    temp+=warm*(sea?.12:.73);
    if(uDark>.5&&!sea) temp+=smoothstep(.62,.97,light)*.37;
    vec3 ink=heatInk(temp);
    float edge=edges(s,uPx/uRes).x;
    ink*=1.-.17*edge;
    lay(mix(ink,vec3(.031,.035,.155),.48*credit()),1.);
  }
`;

const field = ["#f0dfd4", "#e1b381", "#8b9c72", "#cb785f", "#84b8c3", "#674681"];
const fieldNight = ["#292736", "#8c6a7a", "#476863", "#ba6956", "#45618a", "#c9b2df"];
const oil = ["#eddfcc", "#dfac78", "#629062", "#ca663f", "#5598b7", "#313454"];
const oilNight = ["#29283f", "#93626c", "#30616a", "#a14c3c", "#366b9c", "#161830"];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const comic = ["#fff1cf", "#ffcd32", "#3664ac", "#f33368", "#31c9e6", "#1c1730"];
const comicNight = ["#97b4f4", "#ffca4e", "#51358a", "#fe498c", "#37dce2", "#15122d"];
const silk = ["#f3eee3", "#e6cc98", "#5e7b4e", "#c4663f", "#86b2c8", "#1d2b36"];
const names = ["paper", "light", "green", "accent", "cool", "dark"];

export function coastPlate(look, root, hour, minute, day) {
  const night = hour === "evening";
  if (look === "thermal") {
    const at = minute ?? { morning: 480, noon: 720, afternoon: 960, evening: 1200 }[hour] ?? 720;
    return { look, shader: thermal, inks: [], group: coastGroup, stored: storedSun(at, day) };
  }
  if (look === "field-guide") return { look, shader: fieldNotes, inks: (night ? fieldNight : field).map(rgb), group: coastGroup };
  if (look === "paint") return { look, shader: brushwork, inks: (night ? oilNight : oil).map(rgb), group: coastGroup };
  if (look === "silkscreen") {
    const page = getComputedStyle(root);
    const inks = names.map((name, i) => {
      const hex = page.getPropertyValue("--silk-" + name).trim();
      return rgb(/^#[a-f\d]{6}$/i.test(hex) ? hex : silk[i]);
    });
    return { look, shader: silkscreen, inks, group: coastGroup };
  }
  return { look, shader: halftone, inks: (hour === "evening" ? comicNight : comic).map(rgb), group: coastGroup };
}
