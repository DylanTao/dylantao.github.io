import * as THREE from "../three.module.min.js";
import { FullScreenQuad } from "../vendor/three-r164/postprocessing/Pass.js";

// The structure pass stores the visible face's view normal, distance and object ID.
// These let a pencil stroke stay on a chair as the visitor moves around it.
const vertexShader = /* glsl */ `
  varying vec2 sheet;
  void main() {
    sheet = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;
const fragmentShader = /* glsl */ `
  uniform sampler2D tDiffuse, tStructure, tAlbedo;
  uniform vec2 printResolution;
  uniform vec4 printCamera;
  uniform mat4 printWorld;
  uniform vec3 hearthFoot;
  uniform vec4 printSea, printSunDir, printDay, taskLamp;
  uniform float printWave;
  uniform float sheetMargin;
  // 0 graphite on white paper, 1 chalk on black paper (the page's own night paper), in between only
  // while the sheet turns with the page at dusk and dawn.
  uniform float chalkNight;
  uniform vec3 nightPaper, chalkInk;
  uniform vec4 chalkTone;
  varying vec2 sheet;
  const vec3 luminance = vec3(.23,.65,.12);
  const vec3 cotton = vec3(.978,.975,.967);
  const vec3 graphite = vec3(.128);

  float tooth(vec2 v) {
    vec3 p = fract(vec3(v.xyx) * vec3(.1031,.1030,.0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.x+p.y)*p.z);
  }
  // Irregular pressure and a second, crossing stroke follow the two axes of the surface.
  // At a distance the eye sees the pencil's average coverage.
  float pencilLine(vec2 p, float tilt, float spacing, float pressure) {
    float along = p.x - tilt*p.y;
    float phase = (p.y + tilt*p.x) / spacing + .21*sin(6.3*along) + .062*sin(23.*along);
    float radius = .037 + .09*pressure + .025*sin(5.2*along + 1.4*sin(2.1*phase));
    float width = max(.015, fwidth(phase));
    float dist = abs(fract(phase+.5)-.5);
    float covered = 1.-smoothstep(radius-.5*width, radius+.5*width, dist);
    float lift=.26+.74*smoothstep(-.8,.6,sin(along*13.4 + 2.9*sin(floor(phase+.5)*2.23))+.36*cos(2.4*along));
    return mix(covered*lift, 1.46*radius, smoothstep(.45,1.35,width));
  }
  vec2 hatching(vec2 p, float pressure) {
    return vec2(pencilLine(p,.63,.013,pressure), pencilLine(p,-.75,.021,pressure));
  }

  // Short side-of-lead strokes run along the swell. Two overlapping scales keep a
  // pencil mark broken and visible as the distant water compresses toward the horizon.
  float swellStroke(vec2 water,float scale){
    vec2 grid=water/(vec2(1.4,.41)*scale);
    grid.y+=.36*sin(.91*grid.x)+.14*sin(2.21*grid.x+.4*grid.y);
    grid.x+=tooth(vec2(floor(grid.y),12.9));
    vec2 cell=floor(grid), local=fract(grid);
    float seed=tooth(cell), lengthMask=smoothstep(.03,.14,local.x)*(1.-smoothstep(.45+.23*seed,.90,local.x));
    float width=clamp(fwidth(grid.y),.017,.7);
    float line=1.-smoothstep(.035,.035+width,abs(local.y-.28-.27*seed));
    return line*lengthMask*smoothstep(.28,.72,seed)*(1.-smoothstep(.26,.71,width));
  }
  // The translucent film at the eye and the moving kelp are missing from the
  // solid-surface pass. Follow the light on the reef instead. Colour changes
  // between equally bright leaves and water still leave a fine pencil edge.
  vec3 pigment(vec3 light, float exposure) {
    return sqrt(light/(light+exposure));
  }
  vec2 reef(vec2 stepPx, vec3 hdr, float grain) {
    float exposure = mix(.012,.115,clamp(printDay.x,0.,1.));
    vec3 centre = pigment(hdr,exposure);
    vec3 rim = vec3(0.);
    vec2 taps[4] = vec2[4](vec2(1,0),vec2(0,1),vec2(-1,0),vec2(0,-1));
    for(int i=0; i<4; i++){
      vec3 beside = max(texture2D(tDiffuse,sheet+taps[i]*stepPx).rgb,vec3(0));
      rim += .25*pigment(beside,exposure);
    }
    float light = dot(mix(centre,rim,.18),luminance);
    float edge = smoothstep(.009,.092,length(centre-rim));
    float leaf = smoothstep(.025,.15,centre.g-centre.b);
    float glow = smoothstep(.24,.85,light);
    // Break the cross-hatch in open water and press harder at fronds and rims.
    // The lens gives the nib its spacing even when looking straight up. Light
    // and the wave bend the strokes without folding them around the zenith.
    vec3 gaze = normalize(mat3(printWorld)*vec3((sheet-.5)*printResolution*printCamera.w,-1.));
    vec2 bearing = (sheet-.5)*printResolution/printResolution.y;
    bearing.y += .056*gaze.y + .009*sin(13.*gaze.x+4.*gaze.y) + .03*light;
    vec2 marks = hatching(bearing,mix(1.-glow,glow,chalkNight));
    float cut = min(1.,.17+.53*leaf+.55*edge);
    marks *= vec2(cut,cut*cut);
    float shade = 1.-glow;
    float lead = .035 + shade*(.63+.34*marks.x+.17*marks.y*shade) + .10*leaf;
    float chalk = glow*(.32*glow+.36*marks.x+.19*marks.y*glow);
    vec2 contour = vec2(.41,.44)*edge;
    return clamp((vec2(lead,chalk)+contour)*(.84+.16*grain),0.,1.);
  }
  float pencilBoundary(vec4 s, vec2 delta) {
    vec4 other = texture2D(tStructure,sheet + delta);
    float depthBreak = smoothstep(.018,.085,abs(s.w-other.w)/max(s.w*.25,1.));
    float fold = smoothstep(.19,.65,length(s.xy-other.xy));
    return max(depthBreak,.52*fold)*step(.5,max(s.z,other.z));
  }
  float acrossSheet(vec4 s, vec2 delta) {
    return max(pencilBoundary(s,delta),pencilBoundary(s,-delta));
  }
  vec2 aboveWater(vec2 stepPx,vec3 hdr,float grain) {
    vec4 s = texture2D(tStructure,sheet);
    vec4 material = texture2D(tAlbedo,sheet);
    float lit = dot(sqrt(hdr/(hdr+vec3(.34))),luminance);
    vec3 normal = normalize(mat3(printWorld)*vec3(s.xy,sqrt(max(0.,1.-dot(s.xy,s.xy)))));
    vec2 ray = (sheet-.5)*printResolution*printCamera.w;
    vec3 p = (printWorld*vec4(ray*(printCamera.z>.5 ? s.w : 1.),-s.w,1.)).xyz;
    // Grain follows the slope of the plane. A bent surface carries the drawing around its bend.
    float solid = step(.5,s.z);
    float local = mix(lit,dot(material.rgb,luminance),solid);
    float flags=floor(material.a*255.+.5);
    float sun=mod(flags,32.)/31.;
    float value = .53*local + .47*lit + .018 - solid*.038*(1.-sun);
    // At the desk after dark, draw the illumination falling on the wood and wall.
    // The lamp is the actual dimmed practical. Only pages in its vicinity gain this exposure.
    vec3 toLamp=taskLamp.xyz-p;
    float reach=length(toLamp), night=1.-smoothstep(-.12,.15,printSunDir.y);
    float room=solid*night*(1.-smoothstep(3.2,5.3,reach))*step(.01,taskLamp.w);
    float received=max(0.,dot(normal,toLamp/max(reach,.01)));
    float pool=(1.-smoothstep(.20,1.35,reach))*received*clamp(taskLamp.w*.48,0.,1.);
    float roomValue=.19+.53*lit*lit+.07*local;
    value=mix(value,roomValue+pool*.43,room);
    vec3 atHearth = p-hearthFoot;
    // The measured fireplace is 90 cm across. Its turned steel and the native flue take
    // one curved stroke family; the shade on the side away from the window takes a soft lead.
    float spun = (1.-smoothstep(.445,.48,length(atHearth.xz))) * smoothstep(.68,.75,atHearth.y)
        * (1.-smoothstep(.13,.36,local)) * solid;
    float rake=smoothstep(-.77,.78,dot(normal,normalize(vec3(.92,.15,-.32))));
    // A rubbed 4B core runs into the narrow ribbon facing the glazing.
    value=mix(value,.042+.395*pow(rake,1.65),spun);
    // The billets are mapped timber. Their material tint alone is white; read the lit
    // split face in the measured fuel bed and keep a dark surround for the lifted flame.
    float billet = (1.-smoothstep(.29,.33,length(atHearth.xz))) * smoothstep(.76,.81,atHearth.y)
        * (1.-smoothstep(.94,.97,atHearth.y)) * smoothstep(.57,.83,local) * solid;
    value=mix(value,.095+.19*lit,billet);
    float pressure = 1.-smoothstep(.08,.59,value);
    vec2 plane=vec2(dot(p,vec3(.86,.04,.51)),dot(p,vec3(-.27,.91,.31)));
    plane.y+=.008*sin(plane.x*4.7+plane.y*.8);
    float angle=atan(atHearth.x,-atHearth.z+1.e-6);
    vec2 curved=vec2(angle*.20,atHearth.y+.026*cos(3.7*angle+1.3*atHearth.y));
    // Short oblique sweeps model the hood's volume without tracing turned-metal rings.
    curved=mat2(.96,.28,-.28,.96)*curved;
    vec2 hatch = mix(hatching(plane,pressure),hatching(curved,pressure),spun);
    float broad = 1.-smoothstep(.25,.72,value);
    float cross = 1.-smoothstep(.14,.38,value);
    float deepest = 1.-smoothstep(.10,.29,value);
    float edge = max(acrossSheet(s,vec2(stepPx.x,0.)),acrossSheet(s,vec2(0.,stepPx.y)));
    // A sloping rail can pass through the corner of a pixel before it
    // touches an axial neighbour. Share the graphite between those pixels.
    // Straight edges keep their full weight. Leave the chalk pass alone.
    float rim = edge;
    if (chalkNight < 1.) {
      float diagonals = acrossSheet(s,stepPx) + acrossSheet(s,vec2(stepPx.x,-stepPx.y));
      rim = .58*edge + .21*diagonals;
    }
    // Reserved paper is the largest value. Cast shade and the dark mouth of the fire
    // bring the harder pencil and its cross-hatch out, only where each is called for.
    float body=1.-smoothstep(.11,.73,value);
    float grainBed=.5+.5*sin(plane.y*93.+5.*sin(5.*plane.x))*sin(plane.x*63.+2.*sin(2.*plane.y));
    float ground = (.40*body*body + .27*cross + .30*deepest)*(.87 + .13*grainBed);
    float stroke = broad*hatch.x*.56 + cross*hatch.y*.22;
    // On pale stone the ordinary value scale leaves the whole surface white.
    // Rub a little graphite across the parts of an open, level surface that
    // the sun cannot reach, keeping the hatch registered to the ground.
    float openSky = mod(floor(flags/32.),2.);
    float pale = solid*openSky*smoothstep(.55,.77,value)*smoothstep(.74,.97,normal.y);
    float occluded = pale*(1.-smoothstep(.09,.93,sun))*smoothstep(.04,.26,printSunDir.y);
    ground += occluded*(.102+.012*grainBed);
    stroke += occluded*hatch.x*.082;
    // Keep the toe of the bluff legible against the sand. Lay the side of
    // the lead on inclined stone and spare its flat, sun-facing crown.
    float height = p.y-printSea.x;
    float bluff = solid*openSky*printSea.w*smoothstep(-.03,.24,height)*(1.-smoothstep(3.,8.,height));
    float face = 1.-smoothstep(.55,.99,normal.y);
    float shade = 1.-smoothstep(-.15,.94,dot(normal,printSunDir.xyz));
    // Let the far headland fall back into the paper at the horizon.
    float lead = bluff*face*(1.-smoothstep(12.,36.,s.w))*smoothstep(.37,.67,value)*smoothstep(.04,.26,printSunDir.y);
    ground += lead*(.043+.17*shade+.048*(1.-sun));
    stroke += lead*hatch.y*.036;
    float outline = rim*(.18+.55*pressure);
    float deposit = clamp(ground+(1.-ground)*stroke + outline,0.,1.);
    deposit *= .84+.16*grain;
    deposit *= mix(.21,1.,solid);
    // Chalk on black paper (Graphite noir by night, as the coast at the foot of the page draws it,
    // assets/js/footer-coast/graphite.mjs): what is drawn is the light, not the shade. Lamps, lit
    // windows and the fire take the chalk heaviest, rubbed in; moonlight is bare black paper with
    // faint chalk contours so the rooms can still be read.
    float glow = smoothstep(chalkTone.x, chalkTone.y, lit);
    glow = max(glow, pool*.8*room);
    glow = max(glow, billet*smoothstep(.25,.6,lit));
    float waterGlow = glow;
    // Let the fire's reflected light catch the seat. Keep its chalk strokes
    // below the white of the flame, and let the room fall back to black paper.
    float firelight = solid*(1.-smoothstep(2.1,3.4,length(atHearth-vec3(0.,.9,0.))));
    float reflected = firelight*smoothstep(.08,.56,lit);
    glow = max(glow, reflected*.78);
    vec2 chalkHatch = hatching(plane, glow);
    // Only the heart of a light is rubbed in, and softly; around it the chalk is hatched, then
    // cross-hatched toward the light, the way the coast's lamp pool is laid.
    float rubbedIn = smoothstep(.78,1.,glow);
    float laid = rubbedIn*.56 + (1.-rubbedIn)*(smoothstep(.06,.42,glow)*chalkHatch.x*.6 + smoothstep(.32,.72,glow)*chalkHatch.y*.32);
    float dust = clamp(laid*mix(.45,1.,solid) + edge*(chalkTone.z + chalkTone.w*glow), 0., 1.);
    dust = min(1.,dust+reflected*(.29+.24*edge)+.12*firelight*edge);
    // The editor has the one remaining exact ID above the 2047 ordinary surfaces
    // in print-look.mjs. Lay down the letters before the paper grain breaks them up.
    if (s.z == 2048.) dust = max(dust, .045 + .73*smoothstep(.18,.82,local));
    dust *= (.9+.1*grain)*(.9+.1*grainBed);
    // The structure layer sees the seabed through water. Intersect the real tide
    // level first, so the same sheet retains its shore, gulls, boat and window frames.
    if(printSea.w>.5 && printCamera.z>.5){
      vec3 eye=printWorld[3].xyz;
      vec3 direction=normalize(mat3(printWorld)*vec3(ray,-1.));
      if(eye.y>printSea.x && direction.y<-.0001){
        float distanceToSea=(printSea.x-eye.y)/direction.y;
        float forward=dot(direction,-normalize(printWorld[2].xyz));
        if(distanceToSea*forward<s.w-.035){
          vec2 water=(eye+direction*distanceToSea).xz;
          float octave=max(0.,log2(max(distanceToSea,10.)/10.));
          float scale=exp2(floor(octave));
          float strokes=mix(swellStroke(water,scale),swellStroke(water,scale*2.),smoothstep(.08,.92,fract(octave)));
          float under=solid>.5 ? max(0.,printSea.x-p.y) : 35.;
          float deep=smoothstep(.035,.68,under);
          float farWater=smoothstep(48.,420.,distanceToSea);
          // Lift paper off the light side of actual wavelets. The adjacent sample is
          // from the rendered water, so a moving crest breaks the graphite each time.
          vec3 previous=max(texture2D(tDiffuse,sheet+vec2(0.,2.5)*stepPx).rgb,vec3(0));
          float previousLight=dot(sqrt(previous/(previous+vec3(.34))),luminance);
          float waveEdge=clamp((previousLight-lit)*4.3,-.08,.10);
          float rubbed=.035+.18*(1.-smoothstep(.26,.81,lit))+.75*deposit;
          float seaTone=rubbed+waveEdge+.072*strokes;
          float pressureAlongHorizon=.5+.5*sin(direction.x*17.+direction.z*12.+.7*sin(direction.x*29.));
          seaTone=mix(seaTone,.043+.055*pressureAlongHorizon,farWater)*(.56+.44*deep);
          deposit=mix(deposit,clamp(seaTone,.005,.35)*(.87+.13*grain),smoothstep(.005,.13,under));
          // By night the swell is a few chalk strokes, and only what light lies on the water is laid
          // on them: the moon's path, a window's reflection.
          float seaChalk=strokes*(.07+.45*waterGlow)*(1.-.6*farWater)+.55*smoothstep(.55,.95,waterGlow)+max(0.,waveEdge)*waterGlow*2.;
          dust=mix(dust,clamp(seaChalk,0.,.6)*(.85+.15*grain),smoothstep(.005,.13,under));
        }
      }
    }
    return vec2(deposit,dust);
  }
  void main(){
    vec2 stepPx = 1./printResolution;
    vec4 colour = texture2D(tDiffuse,sheet);
    vec3 hdr = max(colour.rgb,vec3(0));
    float grain = tooth(floor(gl_FragCoord.xy));
    vec2 marks = vec2(0.);
    if (printWave < 1.) marks = aboveWater(stepPx,hdr,grain);
    if (printWave > 0.) marks = mix(marks,reef(stepPx,hdr,grain),printWave);
    float deposit = marks.x, dust = marks.y;
    // The garden cascade writes a negative pressure in the HDR target.
    // Keep the stone's lines underneath and the paper's tooth on top.
    float cascade = clamp(-colour.a/128.,0.,1.)*(.78+.22*grain);
    deposit += (1.-deposit)*cascade;
    dust += (1.-dust)*cascade;
    // The edge of the sheet (Graphite noir's picture edge, docs/look-worlds.md section 4): toward the
    // border the drawing gives out, its lines lighter and then broken into the paper's tooth, and the
    // last band is bare paper. Off in full screen, where the screen's edge is the sheet's edge.
    vec2 fromEdge = min(sheet, 1.-sheet)*printResolution;
    float inset = min(fromEdge.x, fromEdge.y)/min(printResolution.x, printResolution.y);
    inset += .012*sin(sheet.x*19.+3.*sin(sheet.y*7.))+.012*sin(sheet.y*23.+2.*sin(sheet.x*5.));
    float drawn = smoothstep(.05, .17, inset);
    float speck = tooth(floor(gl_FragCoord.xy*.5)+71.);
    // Graphite breaks into the white paper's tooth; chalk on black paper only thins away, since
    // broken chalk at the edge of a dark sheet reads as noise, not as tooth.
    float chalkDrawn = mix(1., drawn*drawn, sheetMargin);
    drawn = mix(1., drawn*mix(1., step(speck, drawn*1.25), .75), sheetMargin);
    deposit *= drawn;
    dust *= chalkDrawn;
    vec3 display = mix(
      mix(cotton*(.992+.008*grain),graphite,deposit),
      mix(nightPaper,chalkInk,dust),
      chalkNight);
    vec3 linear = mix(display/12.92,pow((display+.055)/1.055,vec3(2.4)),step(vec3(.04045),display));
    gl_FragColor = vec4(linear,1.);
    #include <colorspace_fragment>
  }
`;

// The page's own paper, as display values (0 to 1), and whether it is the night's black paper.
// Graphite noir's grey scale lives in _sass/_look-graphite.scss (--graphite-paper).
const NIGHT_PAPER = [16 / 255, 16 / 255, 16 / 255];
function pagePaper() {
  if (typeof document === "undefined") return { dark: false, paper: NIGHT_PAPER };
  const value = getComputedStyle(document.documentElement).getPropertyValue("--graphite-paper").trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)?.[1];
  if (!hex) {
    const root = document.documentElement;
    return { dark: root.dataset.theme === "dark" || root.dataset.themeMode === "evening", paper: NIGHT_PAPER };
  }
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const paper = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const light = 0.2126 * paper[0] + 0.7152 * paper[1] + 0.0722 * paper[2];
  return { dark: light < 0.4, paper };
}
// How long the sheet takes to turn from graphite on white to chalk on black when the page turns.
const TURN_SECONDS = 1.6;

export function createPencilDrawing(uniforms, hearthFoot) {
  const material = new THREE.ShaderMaterial({
    name: "Graphite on rag paper",
    uniforms: {
      ...uniforms,
      hearthFoot: { value: new THREE.Vector3(...(hearthFoot ?? [0, 1e5, 0])) },
      taskLamp: { value: new THREE.Vector4() },
      sheetMargin: { value: 1 },
      chalkNight: { value: 0 },
      nightPaper: { value: new THREE.Vector3(...NIGHT_PAPER) },
      chalkInk: { value: new THREE.Vector3(0.86, 0.86, 0.86) },
      // Where chalk begins and where it is laid full on the light, and the contour's weight where no
      // light falls and where it does.
      chalkTone: { value: new THREE.Vector4(0.39, 0.95, 0.31, 0.43) },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new FullScreenQuad(material);
  // The sheet follows the page: graphite on white paper while the page is white, chalk on the page's
  // own black paper while it is black, so the card's fade always falls into the same paper. When the
  // page turns at dusk or dawn the drawing turns with it over TURN_SECONDS (at once with reduced
  // motion, and at once on the first frame).
  let page = pagePaper();
  let turned = null;
  let last = 0;
  const observer =
    typeof MutationObserver !== "undefined" && typeof document !== "undefined"
      ? new MutationObserver(() => {
          page = pagePaper();
        })
      : null;
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-theme-mode", "data-art-style", "class"] });
  const still = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    render(renderer) {
      // The sheet's margin belongs to the card on the page; a full-screen view is drawn to its edge.
      const full = typeof document !== "undefined" && document.fullscreenElement?.contains(renderer.domElement);
      material.uniforms.sheetMargin.value = full ? 0 : 1;
      const target = page.dark ? 1 : 0;
      const now = typeof performance !== "undefined" ? performance.now() : 0;
      // A scene that was resting (no frame for a quarter second) is not left half turned.
      if (turned === null || still() || now - last > 250) turned = target;
      else turned += Math.sign(target - turned) * Math.min(Math.abs(target - turned), Math.max(0, now - last) / 1000 / TURN_SECONDS);
      last = now;
      material.uniforms.chalkNight.value = turned * turned * (3 - 2 * turned);
      if (page.dark) material.uniforms.nightPaper.value.fromArray(page.paper);
      quad.render(renderer);
    },
    // What the sheet is drawn as, for the scene's evidence and its tests.
    sheet: () => ({ chalk: material.uniforms.chalkNight.value, paper: material.uniforms.nightPaper.value.toArray() }),
    setHearth: (position) => material.uniforms.hearthFoot.value.fromArray(position ?? [0, 1e5, 0]),
    setLamp(lamp) {
      if (lamp) material.uniforms.taskLamp.value.set(lamp.position.x, lamp.position.y, lamp.position.z, lamp.intensity);
    },
    dispose() {
      observer?.disconnect();
      material.dispose();
      quad.dispose();
    },
  };
}
