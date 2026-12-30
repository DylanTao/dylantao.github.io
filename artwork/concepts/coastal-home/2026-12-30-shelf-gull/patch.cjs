const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [wide, clip, dir, mode] = process.argv.slice(2);
const read = (d, k) => fs.readFileSync(path.join(d, k), "utf8").replaceAll("\r\n", "\n");
const write = (k, v) => fs.writeFileSync(path.join(dir, k), v);
const f = JSON.parse(read(wide, "capture/trial/measurement/captures/frames.json")).data[0];
const u = f.surface.values;
const hemi = (k) => "vec3f(" + u["hemisphereLights[0]." + k].join(",") + ")";
assert.deepEqual(u.ambientLightColor, [0, 0, 0]);
let s = read(wide, "work/build.cjs");
function patch(a, b) {
  assert.equal(s.split(a).length, 2, a);
  s = s.replace(a, () => b);
}
patch("rock.n,kind>=4u", "rock.n,kind==4u||kind==5u");
patch("rock.paint,kind>=4u", "rock.paint,kind==4u||kind==5u");
if (mode !== "room") {
  patch("direct+=installed(p,n)*(diffusePart*invPi);", `if(kind!=6u){direct+=installed(p,n)*(diffusePart*invPi);}`);
  patch(
    "write('room.wgsl',code);",
    `code=code.replace('if(kind!=1u){return result;}', 'if(kind==6u){let hemi=mix(${hemi("groundColor")},${hemi("skyColor")},dot(nv,${hemi("direction")})*.5+.5);let env=environment(n,-2.)*intensityBrass;return direct+diffusePart*hemi*invPi+(diffuseIbl+multi)*env+indirect*single;} if(kind!=1u){return result;}');
write('room.wgsl',code);`
  );
}
write("build.cjs", s);
s = read(wide, "work/draw.wgsl");
patch("if(d.energy.a>0.)", "if(d.energy.x>0.)");
patch("u32(d.energy.y)+2u*vid", "u32(select(d.energy.y,d.energy.z,d.energy.a<0.))+2u*vid");
patch("normalValues[ix]*detail[pointer].xyz", "normalValues[ix]*posedNormal(detail[pointer].xyz,vid,d)");
patch("var world=xyz;", "var world=xyz;");
patch("transforms[ix]*vec4f(xyz,1.)", "transforms[ix]*vec4f(posed(xyz,vid,d),1.)");
patch("n,d.energy.rgb);", "n,d.energy.rgb);");
if (mode === "normal") patch("world=(transforms[ix]", "if(d.energy.a<0.){n=normalize(n);}world=(transforms[ix]");
write("draw.wgsl", s);
write("skin.wgsl", read(clip, "skin.wgsl") + "\n" + read(__dirname, "normal.wgsl") + "\n");
s = read(clip, "attach.cjs");
patch("bindingsByDraw.has(d.id)||", "");
patch(
  "bindingsByDraw.set(d.id,[0,offset,0,-1-base]);",
  "const mat=bindingsByDraw.get(d.id)||[0,0];bindingsByDraw.set(d.id,[mat[0],offset,mat[1],-1-base]);"
);
write("attach.cjs", s);
