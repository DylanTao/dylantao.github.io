// The little dot from the page, lit by the desk window. Draw the companion's
// marks once per look. The eyes and the wet coat move without canvas uploads.
import { drawDuhInk, duhLook } from "../companion/duh-looks.mjs";

// Key and rim in the portrait's four time-of-day palettes.
const light = {
  morning: { key: [255, 244, 226], rim: [255, 214, 170] },
  noon: { key: [255, 255, 250], rim: [190, 214, 236] },
  afternoon: { key: [255, 230, 196], rim: [255, 186, 120] },
  evening: { key: [214, 210, 255], rim: [176, 168, 236] },
};

function printShell(canvas, look) {
  const ctx = canvas.getContext("2d");
  ctx.setTransform(2, 0, 0, 2, 64, 64);
  ctx.clearRect(-32, -32, 64, 64);
  if (look.ink) {
    const disc = new Path2D();
    disc.arc(0, 0, 28, 0, 2 * Math.PI);
    drawDuhInk(ctx, disc, look, 1);
  } else if (look.hatch) {
    // Pencil shades the underside, chalk marks the light.
    const side = look.chalk ? 1 : -1;
    ctx.strokeStyle = look.rgba(look.line, look.chalk ? 0.25 : 0.65);
    ctx.lineWidth = 0.95;
    for (let r = 22; r < 52; r += (look.chalk ? 3.1 : 2.5) + (r % 2) * 0.5) {
      ctx.beginPath();
      ctx.arc(13 * side, 15 * side, r, look.chalk ? Math.PI : 0, look.chalk ? Math.PI * 1.66 : Math.PI * 0.66);
      ctx.stroke();
    }
  }
}

const shell = `
  uniform sampler2D marks;
  uniform mat3 turn;
  uniform vec3 eye, edge, drink, keyLight, rimLight;
  uniform float outline, printed, pencil, night, cel, wet, blink, time;
  varying vec3 viewNormal;

  void main() {
    vec3 n = normalize(viewNormal), p = turn * n;
    float light = max(0.,dot(n,normalize(vec3(-.4,.57,.72))));
    float rim = clamp(1.-n.z,0.,1.);
    vec3 c = vec3(25.,27.,30.)/255. + .065 * (light-.5);
    c += keyLight * pow(light,18.) * (.32-.11*night);
    c += rimLight * pow(rim,2.) * max(0.,n.x-.3*n.y) * .32;

    // Follow the page's mark scale. The last texel on the rim is kept
    // inside the ink, even under minification at a small screen size.
    vec4 ink = texture2D(marks, .5 + p.xy * (26.5 / 64.));
    if (printed > .5) {
      c = ink.rgb * (.86 + .14 * light);
    } else if (pencil > .5) {
      c = vec3(.12 + (.42-.33*night)*light*light + .15*pow(light,20.));
      c = mix(c,ink.rgb,ink.a*(.35+.65*mix(1.-light,light,night)));
    }
    float reach = 1.-length(n.xy);
    c = mix(c,edge,1.-smoothstep(outline-.038,outline+.038,reach));
    // The offset cyan plate of the comic cel shows on the upper right.
    float plate = cel * smoothstep(.42,.94,dot(n.xy,vec2(.85,.52)));
    c = mix(c,vec3(.2,.886,.965),plate*(1.-smoothstep(.02,.095,reach)));

    if (wet > .001) {
      // A moving meniscus on the lower shell and beads picked up on the roll.
      // Light stays in the room, while the beads turn with the face.
      float run = .06*sin(time*3.1+p.x*7.)+.045*sin(p.x*16.);
      float tongue = max(0.,1.-abs(p.x-.45)*4.);
      float line = n.y+.94-.43*wet + run + .18*p.y - .33*tongue*tongue;
      line -= .14*n.x*n.x+.09*sin(p.y*9.+p.x*5.);
      float film = 1.-smoothstep(-.08,.03,line);

      vec2 a = p.xy-vec2(-.55,-.36+run), b = p.xy-vec2(.59,-.07+run);
      bool large = dot(a,a)*.64 < dot(b,b);
      vec2 bead = large ? a : b;
      float size = large ? .105 : .084;
      float drop = 1.-smoothstep(size-.021,size+.021,length(bead));
      float coat = max(film,drop*step(0.,p.z));
      float gleam = 1.-smoothstep(.0,.066,length(bead-vec2(-.03,.043)));
      float shine = (1.-smoothstep(.0,.05,abs(line)))*(.42-.4*n.x);
      vec3 stain = mix(drink,vec3(dot(drink,vec3(.213,.715,.072))),pencil);
      vec3 sheen = mix(keyLight,vec3(1.),pencil);
      float glint = pow(max(0.,dot(n,normalize(vec3(-.56,-.55,.6)))),55.);
      c = mix(c, stain * (.5+.49*light+.28*rim), wet*coat*.72);
      c += sheen * wet * (.53*gleam + .34*shine + .22*coat*glint + .44*pow(light,92.) + .1*rim);
    }
    // Coordinates from duh-portrait in units of a 28 px radius. Closing
    // the lids compresses the whites to two small dashes when shaking.
    vec2 q = vec2(abs(p.x)-7./28.,p.y-3./28.);
    q.y += .04*q.x;
    float d = length(28.*q / vec2(2.7+.65*blink,mix(3.5,.92,blink)));
    float aa = clamp(.66*fwidth(d),.01,.88);
    c = mix(c,eye,(1.-smoothstep(1.-aa,1.+aa,d))*step(0.,p.z));
    gl_FragColor = vec4(c,1.);
  }
`;

export function createDeskDuh(THREE, scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  // Like the companion canvas, both the printed ink and shader output
  // are in display space. The texture has no automatic colour conversion.
  const marks = new THREE.CanvasTexture(canvas);
  const u = {
    marks: { value: marks },
    turn: { value: new THREE.Matrix3() },
    aspect: { value: 1 },
    eye: { value: new THREE.Vector3() },
    edge: { value: new THREE.Vector3() },
    drink: { value: new THREE.Color() },
    keyLight: { value: new THREE.Vector3() },
    rimLight: { value: new THREE.Vector3() },
    cel: { value: 0 },
    outline: { value: 0 },
    printed: { value: 0 },
    pencil: { value: 0 },
    night: { value: 0 },
    wet: { value: 0 },
    blink: { value: 0 },
    time: { value: 0 },
  };
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `
      varying vec3 viewNormal;
      uniform float aspect;
      void main() {
        viewNormal = normalMatrix * normal;
        // The mug camera intentionally stretches its vertical field to line
        // up with the paper. Keep the round shell round at the handoff.
        vec4 point = modelViewMatrix * vec4(position,1.);
        float cy = modelViewMatrix[3].y;
        point.y = cy + (point.y - cy) * aspect * projectionMatrix[0][0]/projectionMatrix[1][1];
        gl_Position = projectionMatrix * point;
      }`,
      fragmentShader: shell,
    })
  );
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { strength: { value: 0 } },
      vertexShader: `
      varying vec2 offset;
      void main() {
        offset = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float strength;
      varying vec2 offset;
      void main() {
        float r = dot(offset,offset);
        gl_FragColor = vec4(.05,.04,.07,strength*(.29*exp(-6.*r)+.5*exp(-27.*r)));
      }`,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  body.visible = shadow.visible = false;
  scene.add(body, shadow);
  const rotation = new THREE.Euler(0, 0, 0, "YXZ"),
    matrix = new THREE.Matrix4();
  let lastLook, lastMode, lastTint;

  function update(pose) {
    body.visible = shadow.visible = Boolean(pose && pose.radius > 0);
    if (!body.visible) return;
    const { x, y, z, radius, roll, yaw, shake, wet, tint, blink, look, dark, phase } = pose;
    const hour = document.documentElement.dataset.themeMode;
    const mode = dark ? "evening" : hour === "morning" || hour === "afternoon" ? hour : "noon";
    if (look !== lastLook || mode !== lastMode) {
      const style = duhLook(look, mode);
      printShell(canvas, style);
      marks.needsUpdate = true;
      u.eye.value.fromArray(style.eye || (style.hatch ? style.paper : [255, 250, 241])).divideScalar(255);
      u.edge.value.fromArray(style.ink || (style.hatch ? style.line : dark ? [164, 162, 181] : [12, 13, 16])).divideScalar(255);
      const palette = light[mode];
      u.keyLight.value.fromArray(palette.key).divideScalar(255);
      u.rimLight.value.fromArray(palette.rim).divideScalar(255);
      u.cel.value = Number(style.id === "cosmic");
      const trim = style.id === "field-guide" || style.id === "cosmic";
      u.outline.value = style.ink ? (trim ? 0.064 : -0.04) : dark || style.hatch ? 0.05 : 0.013;
      u.printed.value = Number(Boolean(style.ink));
      u.pencil.value = Number(Boolean(style.hatch));
      u.night.value = Number(dark);
      lastMode = mode;
      lastLook = look;
    }
    if (tint !== lastTint) {
      u.drink.value.set(tint).convertLinearToSRGB();
      lastTint = tint;
    }

    body.position.set(x, y, z);
    body.scale.setScalar(radius);
    // Undo the screen turn to recover body coordinates, so the face stays
    // visible at both the closed desk's overhead angle and its open pitch.
    rotation.set(0, -yaw - 0.21 * shake, roll + 0.17 * shake);
    u.turn.value.setFromMatrix4(matrix.makeRotationFromEuler(rotation));
    u.aspect.value = pose.aspect ?? 1;
    u.wet.value = wet;
    u.blink.value = blink;
    u.time.value = phase;

    const lift = Math.max(0, y - radius),
      spread = 1.86 * radius + 0.45 * lift;
    shadow.position.set(x + 0.12 * radius + 0.13 * lift, 0.45, z + 0.1 * radius);
    shadow.scale.set(spread, 0.9 * spread, 1);
    shadow.material.uniforms.strength.value = radius / (radius + 2 * lift);
  }
  update.dispose = () => {
    marks.dispose();
    for (const mesh of [body, shadow]) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  };
  return update;
}
