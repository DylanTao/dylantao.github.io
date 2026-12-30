// Node 24 from site root. Simulate binding and frame execution without a graphics context.
// These checks concern data and draw ordering only; the GPU replay measures appearance.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const arc = path.resolve("artwork/concepts/coastal-home");
const flight = arc + "/2026-12-30-flight/",
  wl = arc + "/2026-12-30-waterline/";
const { prepare, validate } = require(flight + "prepare.cjs"),
  { views, moveCamera } = require(flight + "camera.cjs");
const { beach, withOcean, packers, material } = require("./beach.cjs");
const { createOcean, oceanWGSL } = require(wl + "ocean.cjs");
const [stem, size] = process.argv.slice(2),
  n = Number(size);
const read = (prefix, k) => fs.readFileSync(path.join(stem + prefix, "native" + n, k));
const old = (k) => read("-shore-fill", k),
  fresh = (k) => read("-beach-gl", k);
const { interleave } = require(wl + "interleave.cjs");

const { createHash } = require("node:crypto");

async function run() {
  assert([2, 3].includes(n));
  const args = [stem, stem + "-stone-set", stem + "-flight/native" + n, n],
    data = await prepare(...args);
  await validate(...args, data);
  const c = data.config,
    ocean = JSON.parse(old("ocean.json")),
    blobs = {};
  let offset = data.data.byteLength;
  function add(k, b) {
    assert(!(k in c.ranges), k);
    offset += -offset & 3;
    c.ranges[k] = [offset, b.length];
    blobs[k] = b;
    offset += b.length;
  }
  for (const k of ["vertices", "indices", "line", "atlas"]) {
    const key = "ocean-" + k;
    add(key, old(key));
  }
  require(wl + "sand.cjs").appendSand(old, add, views);
  c.sand = true;
  data.source = interleave(data.source);
  // Old ownership inputs remain authoritative for mesh data and ocean displacement.
  // Read only here to verify the fresh visit. Native outputs never enter the render host.
  const original = JSON.parse(old("inputs.json")),
    current = JSON.parse(fresh("inputs.json"));
  let hashesVerified = 0;
  for (const [k, rec] of Object.entries(original.assets)) {
    assert.equal(current.assets[k].hash, rec.hash, k);
    for (const read of [old, fresh]) assert.equal(createHash("sha256").update(read(k)).digest("hex"), rec.hash, k);
    hashesVerified++;
  }
  assert.equal(hashesVerified, 22);
  const receipt = beach(data, fresh, add, ocean, views);
  const T = await import(pathToFileURL(path.resolve("assets/js/three.module.min.js")).href);
  const { createRock, sea } = new Function(
    "THREE",
    "GPUBufferUsage",
    "GPUTextureUsage",
    data.source + "\nreturn {createRock,sea:" + withOcean(createOcean.toString()) + "}"
  )(T, { UNIFORM: 1, STORAGE: 2, VERTEX: 4, INDEX: 8, COPY_DST: 16 }, { TEXTURE_BINDING: 1, RENDER_ATTACHMENT: 2, COPY_SRC: 4, COPY_DST: 8 });
  const load = async (k) => {
    if (k in blobs) return blobs[k];
    const [o, len] = c.ranges[k];
    return data.data.subarray(o, o + len);
  };
  let active = 0,
    all = [],
    ownerOrder = [],
    written = [],
    passes = [];
  const resource = (o) => {
    active++;
    return {
      ...o,
      createView() {
        return this;
      },
      destroy() {
        active--;
      },
    };
  };
  const fake = {
    queue: {
      writeTexture({ texture }, v, layout, shape) {
        assert.equal(v.byteLength, layout.bytesPerRow * shape[1]);
      },
      writeBuffer(b, o, v) {
        assert(v.byteLength <= b.size);
        written.push(v.byteLength);
        if (v.byteLength < 16000) b.payload = new Float32Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
      },
    },
    createTexture: resource,
    createBuffer: resource,
    createShaderModule() {},
    createSampler() {
      return {};
    },
    createRenderPipelineAsync() {
      return { getBindGroupLayout() {} };
    },
    createBindGroup(g) {
      return g.entries.map((e) => e.resource);
    },
    createRenderBundleEncoder() {
      const draws = [];
      let group;
      return {
        setPipeline() {},
        setBindGroup(i, g) {
          group = g;
          assert.equal(group.length, 11);
        },
        setVertexBuffer() {},
        setIndexBuffer() {},
        drawIndexed(count) {
          draws.push(group);
        },
        finish() {
          return draws;
        },
      };
    },
  };
  const enc = {
    beginRenderPass(desc) {
      passes.push(desc.depthStencilAttachment.depthLoadOp);
      return {
        executeBundles([bundle]) {
          for (const g of bundle) {
            ownerOrder.push(g[0].buffer.payload[g[0].offset / 4 + 82]);
            all.push(g);
          }
        },
        setPipeline() {},
        setBindGroup(i, g) {
          assert.equal(g[1], rock.beach.line);
          assert.equal(g[2], rock.beach.atlas);
        },
        setVertexBuffer() {},
        setIndexBuffer() {},
        drawIndexed() {
          ownerOrder.push(12);
        },
        end() {},
      };
    },
  };
  const rock = await createRock(fake, c.main, load, { view: {} }),
    pacific = await sea(fake, { ...ocean, code: oceanWGSL }, load, rock.lit, rock.depth, rock.beach);
  const camera = new T.PerspectiveCamera(38, 16 / 9, c.near, c.far);
  const { frames } = current,
    { material: block, lights } = packers();
  for (const [i, pose] of views.entries()) {
    const f = frames[i + 1];
    moveCamera(T, camera, pose);
    ownerOrder = [];
    written = [];
    passes = [];
    all = [];
    rock.encode(enc, camera, () => pacific.encode(enc, camera));
    assert.deepEqual(ownerOrder, f.order);
    assert.deepEqual(passes, ["clear", "load", "load"]);
    assert.equal(written.filter((b) => b === 13 * 768).length, 1);
    for (const [j, d] of f.sand.entries()) {
      const g = all[11 + j],
        start = g[0].offset / 4;
      assert.deepEqual(g[0].buffer.payload.slice(start, start + 148), new Float32Array(block(material(d))));
      const light = new Float32Array(Uint8Array.from(await load(c.main.poses[0][11 + j].lighting)).buffer);
      light.set(g[1].buffer.payload);
      assert.deepEqual(light, new Float32Array(lights(d.uniforms)));
    }
  }
  rock.destroy();
  pacific.destroy();
  assert.equal(active, 0);
  console.log(JSON.stringify({ hashesVerified, receipt, poses: views.length, ownerOrder, written, passes }, null, 2));
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
