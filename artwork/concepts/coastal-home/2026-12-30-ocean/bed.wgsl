// The daylight Pacific, with the half-float seabed capture ready. The host
// verifies the sampled bounds, shadow, seven caustic waves and optical constants.
// Matching the ordinary surfaceNoise in realism.mjs, as in foundation-wgsl.
fn hash31(pos:vec3f)->f32{
 var p=fract(pos*.1031);
 p+=vec3f(dot(p,p.yzx+33.33));
 return fract((p.x+p.y)*p.z);
}
fn grainNoise(p:vec3f)->f32{
 let i=floor(p);
 var f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash31(i),hash31(i+vec3f(1,0,0)),f.x),
                mix(hash31(i+vec3f(0,1,0)),hash31(i+vec3f(1,1,0)),f.x),f.y),
            mix(mix(hash31(i+vec3f(0,0,1)),hash31(i+vec3f(1,0,1)),f.x),
                mix(hash31(i+vec3f(0,1,1)),hash31(i+vec3f(1,1,1)),f.x),f.y),f.z);
}
fn stoneNoise(p:vec3f)->f32{
 return grainNoise(p)*.57+grainNoise(p*2.03)*.28+grainNoise(p*4.17)*.15;
}

fn fresnel(cosine: f32) -> f32 {
  let c = clamp(cosine, 0., 1.);
  let t = sqrt(1. - (1. - c*c) / 1.776889);
  let s = (c - 1.333*t) / (c + 1.333*t);
  let q = (1.333*c - t) / (1.333*c + t);
  return .5 * (s*s + q*q);
}

// sea-optics.mjs, causticUniforms and seaOpticsGLSL. These decimals
// round to the values compared to the live Float32 uniforms by bed.cjs.
const seaCausticWave = array<vec4f, 7>(
  vec4f(0.000000000, 1.000000000, 6.981317043, 8.275741577),
  vec4f(0.7475500703, 0.6642054915, 9.696273804, 9.754679680),
  vec4f(-0.9474647641, 0.3198601007, 13.46704674, 11.49969292),
  vec4f(0.8371181488, 0.5470221043, 18.70423126, 13.56090927),
  vec4f(-0.2159957439, 0.9763942957, 25.97809982, 16.00074387),
  vec4f(-0.6217123866, 0.7832456231, 36.08069229, 18.90031052),
  vec4f(0.9346061349, 0.3556843400, 50.11207581, 22.37223244),
);
const seaCausticShape = array<vec4f, 7>(
  vec4f(0.7679448724, 0.000000000, 1.000000000, 0.000000000),
  vec4f(1.066590071, 1.700000048, -0.7373666763, 0.6754927039),
  vec4f(1.481375098, 3.400000095, 0.08741928637, -0.9961715937),
  vec4f(2.057465553, 5.099999905, 0.6084465384, 0.7935948372),
  vec4f(2.857590914, 6.800000191, -0.9847157598, -0.1741692275),
  vec4f(3.968876362, 8.500000000, 0.8437466025, -0.5367416739),
  vec4f(5.512328148, 10.19999981, -0.2595855892, 0.9657201171),
);

const seaKappa = vec3f(0.345414863, 0.0664453036, 0.0503425081);
const seaU = vec3f(0.00735914738, 0.0513689299, 0.102289226);

// coastal-surf-material.mjs uses the same float hash on p.xyx.
fn bedFoamNoise(p: vec2f) -> f32 {
  let i = floor(p);
  let q = fract(p);
  let f = q*q*(3.-2.*q);
  let a = mix(hash31(i.xyx), hash31((i+vec2f(1,0)).xyx), f.x);
  let b = mix(hash31((i+vec2f(0,1)).xyx), hash31((i+vec2f(1,1)).xyx), f.x);
  return mix(a,b,f.y);
}

fn bedBubbles(p: vec2f, mass: f32, footprint: f32) -> f32 {
  let coast = vec2f(.94*p.x+.34*p.y, -.34*p.x+.94*p.y);
  let raft = coast*vec2f(1.4,2.7);
  let bend = bedFoamNoise(raft*.52+7.3)-.5;
  let pools = bedFoamNoise(raft+vec2f(bend*2.4,-bend*1.7));
  let rawGrain = bedFoamNoise(coast*vec2f(6.2,11.4)+vec2f(2.3*bend,11.7));
  let grain = mix(rawGrain,.5,smoothstep(.025,.12,footprint));
  let scatter = mix(bedFoamNoise(coast*vec2f(15.,23.)+raft*.4),.5,smoothstep(.015,.065,footprint));
  let edge = pools+.39*(grain-.5)+.21*(scatter-.5);
  let threshold = mix(.73,.35,clamp(mass,0.,1.));
  let sheet = smoothstep(threshold-.19,threshold+.25,edge);
  let meanCover = 1.-exp(-1.30*mass);
  let closeCover = .14*meanCover+smoothstep(.012,.39,mass)*sheet*(.65+.24*scatter);
  return mix(closeCover,meanCover,smoothstep(.10,.50,footprint));
}

// ocean-spectrum.mjs oceanWhitecap. The wind speed includes local gusts.
fn bedWhitecap(p: vec2f, time: f32, crest: f32, compression: f32, windU: f32) -> f32 {
  let coverage = min(.3,.0000384*pow(windU,3.41));
  if (coverage < .0001) { return 0.; }
  let t = sqrt(-2.*log(coverage));
  let threshold = .5+.116*(t-(2.30753+.27061*t)/(1.+.99229*t+.04481*t*t));
  let n = stoneNoise(vec3f((p-ocean.wind.xy*time*1.2)*.45,time*.18));
  return smoothstep(threshold-.015,threshold+.015,n)*(.45+.55*smoothstep(0.,.6,compression+crest));
}

fn bedFoam(s: Surface, p: vec2f, beach: f32, crest: f32, compression: f32, windU: f32) -> f32 {
  let time = ocean.eyeTime.w;
  let x = s.oceanXZ.x;
  let shoal = (1.-smoothstep(.5,7.,beach))*smoothstep(-.4,.4,beach);
  let lace = stoneNoise(vec3f(s.oceanXZ*3.8,time*.16));
  var foam = smoothstep(.11,.52,shoal*(crest*.4+compression*.6))*smoothstep(.25,.66,lace);
  foam = max(foam,bedWhitecap(s.oceanXZ,time,crest,compression,windU)*smoothstep(1.,4.,beach));
  let swash = time*.14+x*.017+stoneNoise(vec3f(x*.08,4.1,time*.03))*.6;
  let runUp = .5+.5*sin(swash*6.2832);
  let swashLace = stoneNoise(vec3f(s.oceanXZ*vec2f(2.6,6.),time*.21));
  let edgeFoam = (1.-smoothstep(.15+runUp*.55,.45+runUp*.9,beach))*smoothstep(-.8,-.1,beach);
  let front = fract(swash);
  let offset = (beach-mix(3.2,.4,front))/.16;
  let breaker = exp(-offset*offset)*(1.-front)*(1.-front);
  let leading = edgeFoam*smoothstep(.4,.7,swashLace+.2*(1.-smoothstep(0.,.6,beach)));
  foam = max(foam,max(leading,breaker*smoothstep(.45,.75,swashLace)*.6));
  if (s.swashWeight > .001) {
    let cover = bedBubbles(p,s.swashState.b,s.footprint)*(1.-smoothstep(1.15,2.3,s.swashState.g));
    foam = mix(foam,cover,s.swashWeight);
  }
  return max(foam,s.wakeFoam*smoothstep(.3,.6,lace+.15));
}

// Hessian of the seven ripple families. Use the view from air when
// broadening a fold in the light, rather than the submerged cap.
fn bedCaustics(p: vec2f, path: f32, footprint: f32, windU: f32) -> f32 {
  let scramble = vec2f(seaNoise(p*.37),seaNoise(p*.37+41.))*6.2832;
  let gain = clamp(sqrt((.003+.00512*windU)/.01836)*(.35+.65*smoothstep(.3,1.8,windU)),.2,1.3);
  let lens = path*.249812453;
  var hessian = vec3f(0.);
  var s2 = 0.;
  for (var i=0u; i<7u; i++) {
    let wave = seaCausticWave[i];
    let shape = seaCausticShape[i];
    let d = turn(wave.xy);
    let blur = wave.z*(.0047*path+footprint);
    if (blur < 3.5) {
      let curvature = shape.x*gain*exp(-.5*blur*blur);
      let c = -curvature*sin(wave.z*dot(d,p)-wave.w*ocean.eyeTime.w+shape.y+dot(scramble,shape.zw));
      hessian += c*vec3f(d.x*d.x,d.y*d.y,d.x*d.y);
      s2 += .5*curvature*curvature*lens*lens;
    }
  }
  let det = (1.+lens*hessian.x)*(1.+lens*hessian.y)-lens*lens*hessian.z*hessian.z;
  let raw = inverseSqrt(det*det+.0225*smoothstep(0.,.34,s2));
  return raw*(1.+.3*pow(s2,1.75))/(1.+1.7*s2);
}

fn bedAt(xz: vec2f) -> vec4f {
  let b = ocean.seabedBounds;
  let uv = vec2f((xz.x-b.x)*b.z,(b.y-xz.y)*b.w);
  return textureSampleLevel(seabedMap,linearClamp,clamp(uv,vec2f(0.),vec2f(1.)),0.);
}

// sea-optics.mjs sandDetail and seabedAlbedo. The heightfield stores
// world height, rock coverage, distance to land and distance from capture.
fn bedAlbedo(p: vec2f, rock: f32, depth: f32, reach: f32, footprint: f32, contrast: f32) -> vec3f {
  let patches = seaNoise(p*.21)*.7+seaNoise(p*.53+17.)*.3;
  var grain = .5;
  if (footprint < .12) { grain = seaNoise(p*6.3); }
  var ripple = 0.;
  if (footprint < .05) {
    ripple = sin(p.y*69.8+patches*9.+grain*1.5)*exp(-.5*pow(footprint*69.8,2.));
  }
  let sand = vec3f(.62,.57,.47)*(.84+.18*patches+.05*grain)*(1.+.08*ripple*contrast);
  var reef = 0.;
  if (reach > 2.) {
    reef = smoothstep(.58,.74,.72*seaNoise(p*.13+83.)+.28*patches)*smoothstep(2.,8.,reach);
  }
  let r = max(rock,reef*.85);
  if (r < .01) { return sand; }
  let cover = seaNoise(p*vec2f(.9,.55)+151.);
  var stone = vec3f(.22,.2,.15)*(.75+.5*patches);
  stone = mix(stone,vec3f(.075,.115,.045),smoothstep(.35,.7,cover)*.7);
  stone = mix(stone,vec3f(.34,.2,.2),smoothstep(.62,.8,grain)*.45);
  stone = mix(stone,vec3f(.06,.2,.05),smoothstep(.62,.78,cover)*(1.-smoothstep(.4,2.2,depth))*.8);
  stone = mix(stone,vec3f(.09,.07,.035),(1.-smoothstep(.3,.45,patches))*smoothstep(3.,7.,depth));
  return mix(sand,stone,r);
}

// Four nearest compares at the light's refracted point of entry. The sun
// map is Three's packed RGBA8 texture, bottom row first.
fn bedTap(uv: vec2f, z: f32, dim: vec2i) -> f32 {
  let ij = clamp(vec2i(floor(uv*vec2f(dim))),vec2i(0),dim-1);
  let rgba = textureLoad(shadowMap,ij,0);
  return step(z,dot(rgba,(255./256.)/vec4f(16777216.,65536.,256.,1.)));
}

fn bedLit(entry: vec2f, y: f32) -> f32 {
  let c = ocean.seaShadowMatrix*vec4f(entry.x,y+.2,entry.y,1.);
  let uv = c.xy/c.w;
  let z = c.z/c.w+ocean.shadowBias.x;
  if (any(uv < vec2f(0.)) || any(uv > vec2f(1.)) || z > 1.) { return 1.; }
  let dim = vec2i(textureDimensions(shadowMap));
  let d = .5/vec2f(dim);
  return .25*(bedTap(uv+vec2f(-d.x,-d.y),z,dim)+bedTap(uv+vec2f(d.x,-d.y),z,dim)
            +bedTap(uv+vec2f(-d.x,d.y),z,dim)+bedTap(uv+vec2f(d.x,d.y),z,dim));
}

// Separate the bottom contribution after the nonlinear conversion. The
// surface shadow is restored only for that portion, not the water column.
fn bedLeaving(depth: f32, rho: vec3f, cosSun: f32, cosView: f32, light: vec3f, silt: f32,
              incident: vec3f, blocked: vec3f) -> vec3f {
  let kappa = seaKappa+silt;
  let u = (seaU*seaKappa+silt)/kappa;
  let deep = (.07+.155*pow(u,vec3f(.752)))*u;
  let down = 1./max(cosSun,.05);
  let view = 1./max(cosView,.05);
  let column = 1.2*sqrt(1.+2.*u)*view;
  let bottom = 1.1*sqrt(1.+4.9*u)*view;
  let h = max(depth,0.);
  let raw = deep*(1.-1.03*exp(-(down+column)*kappa*h));
  let rrs = clamp(raw+.31*rho*light*exp(-(down+bottom)*kappa*h),vec3f(0.),vec3f(.3));
  let water = clamp(raw,vec3f(0.),vec3f(.3));
  let waterColumn = .5*water/(1.-1.5*water);
  let combined = .5*rrs/(1.-1.5*rrs);
  return combined*incident+(combined-waterColumn)*blocked;
}

struct WaterBed {
  waterLeaving: vec3f, foam: f32, bottomLight: vec3f, bedDepth: f32,
  seaPoint: vec3f, toEye: vec3f, cosEye: f32
}

// environment.mjs:405-524, with the captured seabed active. The true
// sky irradiance already includes the .94 diffuse transmission factor.
fn waterBed(s: Surface, lambert: vec3f, skyIrradiance: vec3f, blockedSun: vec3f) -> WaterBed {
  let origin = ocean.turnOrigin.zw;
  let seaPoint = vec3f(s.oceanXZ.x+s.fieldDisplacement.x+origin.x,
                       -7.35+s.fieldDisplacement.y,
                       s.oceanXZ.y+s.fieldDisplacement.z+origin.y);
  let seabed = bedAt(seaPoint.xz);
  let beach = seabed.z;
  let jacobian = s.fieldTx.x*s.fieldTz.z-s.fieldTx.z*s.fieldTz.x;
  let compression = 1.-smoothstep(.84,.985,jacobian);
  let crest = smoothstep(.035,.22,s.fieldDisplacement.y);
  let windU = max(ocean.wind.z*gust(s.oceanXZ+origin),0.);
  let foam = bedFoam(s,seaPoint.xz,beach,crest,compression,windU);
  let toEye = normalize(ocean.cameraPosition.xyz-seaPoint);
  let cosEye = max(dot(toEye,s.waveNormal),0.);
  // The GLSL template rounds eta to six places before compiling.
  let inWater = refract(-toEye,s.waveNormal,.750188);
  let cosView = max(-inWater.y,.08);
  var depth = max(seaPoint.y-seabed.x,0.);
  var xz = seaPoint.xz;
  var bed = seabed;
  if (depth < 14.) {
    for (var i=0u; i<2u; i++) {
      xz = seaPoint.xz+inWater.xz/cosView*depth;
      bed = bedAt(xz);
      depth = max(seaPoint.y-bed.x,0.);
    }
  }
  let sunDir = normalize(ocean.seaSunDirection.xyz);
  let sunUp = max(sunDir.y,0.);
  let sunInWater = refract(-sunDir,vec3f(0.,1.,0.),.750188);
  let cosSun = max(-sunInWater.y,.08);
  let sunlightIn = ocean.seaSunColor.xyz*sunUp*(1.-fresnel(sunUp));
  let filmFocus = smoothstep(.105,.53,s.swashState.g);
  let clarity = 1.-.75*smoothstep(.012,.29,s.swashState.b);
  let contrast = mix(1.,filmFocus*clarity,s.swashWeight);
  let entry = xz-sunInWater.xz/cosSun*depth;
  let bedFootprint = max(s.footprint,max(length(dpdx(entry)),length(dpdy(entry))));
  let spread = (1.-cosEye/(1.333*cosView))*s.roughnessFactor*s.roughnessFactor;
  let beam = spread*depth/cosView;
  let focus = length(vec2f(bedFootprint,beam));
  var bottomLight = vec3f(1.);
  var rho = vec3f(0.);
  if (depth < 14.) {
    let path = depth/cosSun;
    let lit = bedLit(entry,max(seaPoint.y,bed.x));
    var caustic = 1.;
    if (sunUp > .02 && focus < .3 && contrast > .001) {
      let directShare = .46*exp(-.19*path);
      caustic = mix(1.,bedCaustics(entry-origin,path,focus,windU),contrast*directShare);
    }
    bottomLight = (sunlightIn*lit*caustic+skyIrradiance)/max(sunlightIn+skyIrradiance,vec3f(1e-5));
    let sandWeight = s.swashWeight*(1.-clamp(bed.y,0.,1.));
    let wet = sandWeight*(1.-smoothstep(.18,.54,depth));
    let rippleContrast = mix(1.,smoothstep(.11,.48,s.swashState.g),sandWeight);
    rho = bedAlbedo(xz,bed.y,depth,bed.w,bedFootprint,rippleContrast);
    rho *= mix(vec3f(1.),vec3f(.66,.73,.77),clamp(wet*.62,0.,1.));
  }
  let raised = .006*(1.-smoothstep(1.,9.,beach))*(.45+.55*max(crest,compression))*smoothstep(-.3,.3,beach);
  let silt = mix(raised,.009*s.swashState.b*(1.-smoothstep(.55,1.45,s.swashState.g)),s.swashWeight);
  let through = 1.-fresnel(cosEye);
  let leaving = bedLeaving(depth,rho,cosSun,cosView,bottomLight,silt,3.141592653589793*lambert,blockedSun)*through/.98;
  let film = .8*s.swashWeight*(1.-clamp(bed.y,0.,1.))*(1.-smoothstep(.008,.16,depth));
  let wetSand = rho*vec3f(.92,.82,.72)*lambert*through;
  return WaterBed(mix(leaving,wetSand,film),foam,bottomLight,depth,seaPoint,toEye,cosEye);
}
