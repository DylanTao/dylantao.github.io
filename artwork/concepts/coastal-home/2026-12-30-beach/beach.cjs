// Extend flight's rock draw list, retaining its bind group, light model and camera updater.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const digest = (b) => require("node:crypto").createHash("sha256").update(b).digest("hex");
const read = (k) => fs.readFileSync(path.resolve("artwork/concepts/coastal-home/2026-12-" + k), "utf8").replaceAll("\r\n", "\n");
const floats = (a) => Buffer.from(new Float32Array(a).buffer);
function patch(src, needle, insert) {
  assert.equal(src.split(needle).length, 2, "Expected one anchor " + needle);
  return src.replace(needle, () => insert);
}

// Use the measured dry/wet program from the mirror trial. This host has dielectric
// materials only and uses one fixed reflectance for the three-component Material.
function shader(src) {
  const sand = read("29-beach-wgsl/beach.wgsl").split("fn seaGlass(");
  assert.equal(sand.length, 2);
  let body = patch(sand[0], "u.flags.x>.5", "u.flags.y>.5");
  body = patch(body, "dxy.z)),vec3f(.04));", "dxy.z)));");
  body = patch(
    body,
    "let rough=mix(.96,.34,1.-smoothstep(-7.30,-7.03,p.y));",
    "let layer=swash(p.xz,max(length(dpdx(p.xz)),length(dpdy(p.xz))),c,mix(.96,.34,1.-smoothstep(-7.30,-7.03,p.y)));c=layer.rgb;let rough=layer.a;"
  );
  const anchor = "fn cliffFinish(v:Vary, front:bool)->Material{";
  const merged = patch(src, anchor, anchor + "\n if(u.flags.x== -3.){return beach(v,front);}");
  return merged + "\n" + read("29-beach-wgsl/swash.wgsl") + "\n" + body;
}
function host(src) {
  src = patch(src, "blocks.length !== 11", "blocks.length !== 13");
  src = patch(src, "rows.length !== 11", "rows.length !== 13");
  src = patch(src, "[[0,5],[5,11]]", "[[0,5],[5,13]]");
  const common = "const common = [";
  src = patch(
    src,
    common,
    `
 const [lanes,cells]=cfg.beachSize;
 async function waveTexture(name,w,h,format,unit) {
  const raw=await load("ocean-"+name);
  if(raw.byteLength!==w*h*unit)throw Error("Unexpected surf dimensions");
  const t=makeTexture(w,h,format,unit,U.TEXTURE_BINDING|U.COPY_DST);
  device.queue.writeTexture({texture:t},raw,{bytesPerRow:w*unit},[w,h]);
  return t.createView();
 }
 const [atlas,line,swash]=await Promise.all([
  waveTexture("atlas",cells,lanes,"rgba16float",8),
  waveTexture("line",lanes,1,"r16float",2),
  buffer("beach-state",B.UNIFORM)
 ]);
 const beach={atlas,line};
 ` + common
  );
  src = patch(src, "(await shadow).view,", "(await shadow).view, atlas,line,{buffer:swash},");
  return patch(src, "lit: targets[0],", "lit: targets[0],beach,beachBytes:cfg.beachBytes,");
}
function withOcean(src) {
  src = patch(src, "createOcean(device, cfg, load, lit, depth)", "createOcean(device, cfg, load, lit, depth, beach)");
  src = patch(src, 'texture(raw[2], lanes, 1, "r16float")', "beach.line");
  src = patch(src, 'texture(raw[3], cells, lanes, "rgba16float")', "beach.atlas");
  src = patch(src, "const textures = raw[2].byteLength + raw[3].byteLength;", "const textures = 0;");
  return src;
}

// Preserve the original check for three-octave loops. Sand and cut stone both
// have the unrolled three-sample grain function, with no surfaceOctaves uniform.
function packers() {
  const source = patch(read("30-coast-loop/rock.cjs"), "d.flags[0] === -2 ?", "(d.flags[0] === -2 || d.flags[0] === -3) ?");
  return new Function("module", "require", source + "\nreturn {lights,material};")({}, require);
}
function material(draw) {
  const u = draw.uniforms;
  assert.equal(typeof u.dryBeach, "boolean");
  assert.equal(u.dryBeach, draw.material === "dry beach sand");
  assert.equal(draw.side, 2);
  assert(draw.ccw && draw.depthWrite && draw.depthTest);
  assert(!u.wellEnabled && !u.surfaceOctaves && !u.contactEnabled);
  assert.deepEqual(u.emissive, [0, 0, 0]);
  return { ...draw, flags: [-3, Number(u.dryBeach), 0] };
}
function beach(data, get, add, ocean, views) {
  const { main, ranges } = data.config;
  assert.equal(main.poses.length, 1);
  assert.equal(main.meshes.length, 11);
  assert(data.config.sand && !data.config.oceanLast);
  const { frames, assets } = JSON.parse(get("inputs.json"));
  const first = frames[0];
  assert.equal(frames.length, views.length + 1);
  assert.deepEqual(
    first.sand.map((d) => d.id),
    [13, 14]
  );
  assert.deepEqual(first.view, data.anchor.view);
  assert.deepEqual(first.proj, data.anchor.proj);
  const { material: block, lights } = packers();
  const rows = main.poses[0];
  const same = (key, b) => {
    const [off, n] = ranges[key];
    return b.length === n && b.equals(data.data.subarray(off, off + n));
  };
  function checked(key) {
    const b = get(key);
    assert.equal(assets[key].hash, digest(b), key);
    return b;
  }
  for (const [key, m] of Object.entries(data.anchor.maps)) assert.deepEqual(first.maps[key], m, "shared " + key);
  for (const [k, key] of [
    ["surfLine", "line"],
    ["surfAtlas", "atlas"],
  ])
    assert.equal(first.maps[k].hash, digest(checked("ocean-" + key)));
  const dry = process.argv.includes("--no-swash");
  const sw = [...ocean.surfBounds, ...ocean.surfSize, dry ? 0 : ocean.surfEnabled, ocean.surfPoolCount, ...ocean.surfPool];
  assert.equal(sw.length, 24);
  assert(sw.every(Number.isFinite));
  add("beach-state", floats(sw));
  let meshBytes = 0,
    lightBytes = 0;
  const table = new Map();
  for (const draw of first.sand) {
    const d = material(draw),
      id = d.id,
      u = d.uniforms;
    for (const key of ["surfBounds", "surfSize", "surfEnabled", "surfPoolCount"]) assert.deepEqual(u[key], ocean[key]);
    for (let i = 0; i < u.surfPoolCount; i++) assert.deepEqual(u["surfPool[" + i + "]"], ocean.surfPool.slice(4 * i, 4 * i + 4));
    const frag = checked(id + ".frag").toString();
    assert(frag.indexOf("float wetSand") > 0 && frag.indexOf("float sandWet") > frag.indexOf("float wetSand"));
    const lighting = floats(lights(u));
    const key = digest(lighting);
    if (!table.has(key)) {
      const found = rows.slice(0, 11).find((r) => same(r.lighting, lighting));
      table.set(key, found?.lighting ?? "beach-light-" + key);
      if (!found) {
        add(table.get(key), lighting);
        lightBytes += lighting.length;
      }
    }
    const local = id + "-surface";
    add(local, floats(block(d)));
    rows.push({ local, lighting: table.get(key) });
    const attrs = ["position", "normal", "color", "idx"].map((k) => id + "-" + k);
    const length = checked(attrs[0]).length;
    assert.equal(length % 12, 0);
    assert.equal(ranges[attrs[0]][1], length);
    assert.equal(ranges[attrs[3]][1], 2 * d.count);
    assert.equal(checked(attrs[3]).length, 4 * d.count);
    for (const k of attrs.slice(1, 3)) {
      const v = checked(k);
      assert.equal(v.length, length);
      add(k, v);
    }
    meshBytes += 3 * length + 2 * d.count;
    main.meshes.push({ attrs, count: d.count, indexFormat: "uint16" });
  }
  data.config.sand = false;
  main.beachSize = ocean.surfSize;
  const textures = 2 * ocean.surfSize[0] + 8 * ocean.surfSize[0] * ocean.surfSize[1];
  main.beachBytes = {
    meshBytes,
    additionalLighting: lightBytes,
    uniforms: 2 * 768 + sw.length * 4,
    sharedWithOcean: textures,
    total: meshBytes + lightBytes + 2 * 768 + sw.length * 4 + textures,
    update: 2 * 768 + (64 * lightBytes) / (872 * 4),
  };
  main.shader = shader(main.shader);
  data.source = host(data.source);
  return { swash: !dry, bytes: main.beachBytes, shader: digest(main.shader) };
}
module.exports = { beach, withOcean, shader, host, packers, material };
