// All stages run on one queue. Only the validation run reads color or depth.
async function measure({ loops, timestamp, validate, show, overlap }) {
  const start = performance.now();
  const packet = await fetch("config").then((r) => r.json());
  const { sunConfig, main, post } = packet;
  const { w, h } = main;
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const fetches = new Map();
  let payload = packet.ranges
    ? fetch("mesh").then((r) => {
        check(r.ok, "Missing pack");
        return r.arrayBuffer();
      })
    : null;
  function load(k) {
    if (payload && !fetches.has(k))
      fetches.set(
        k,
        payload.then((buf) => new Uint8Array(buf, ...packet.ranges[k]))
      );
    if (!fetches.has(k))
      fetches.set(
        k,
        fetch("file/" + k).then((r) => {
          check(r.ok, "Missing " + k);
          return r.arrayBuffer();
        })
      );
    return fetches.get(k);
  }
  const info = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  check(info && !info.info.isFallbackAdapter, "Hardware required");
  const timed = timestamp && info.features.has("timestamp-query");
  const device = await info.requestDevice({ requiredFeatures: timed ? ["timestamp-query"] : [] });
  const q = device.queue,
    errors = [];
  device.lost.then((x) => {
    if (x.reason !== "destroyed") errors.push(x.message);
  });
  device.addEventListener("uncapturederror", (e) => {
    errors.push(e.error.message);
    console.error(e.error.message);
  });
  const t0 = performance.now();
  // A pipeline can compile while the preceding stage is still building.
  // Only the actual bind group needs its shadow map.
  let t1, compileStart;
  const ready = createSun(device, sunConfig, load).then((s) => {
    t1 = performance.now();
    return s;
  });
  if (!overlap) await ready;
  compileStart = performance.now();
  const [sun, surface] = await Promise.all([ready, createRock(device, main, load, ready)]);
  const t2 = performance.now();
  const filter = await createPost(device, post, surface.lit, surface.depth);
  const fetched = fetches.size;
  fetches.clear();
  payload = null;
  const t3 = performance.now();
  function encode(e, i, options, prof) {
    const target = (label) => (prof ? prof.instrument(e, label) : e);
    sun.encode(target("shadow"), i);
    surface.encode(target("rock"), i);
    filter.encode(target("airDisplay"), i, options);
  }
  const first = device.createCommandEncoder();
  encode(first, 0);
  q.submit([first.finish()]);
  await q.onSubmittedWorkDone();
  const t4 = performance.now();
  check(!errors.length, errors.join(";"));
  const metrics = {
    adapter: info.info.vendor + " " + info.info.architecture,
    requestMs: t0 - start,
    sunMs: t1 - t0,
    surfaceMs: t2 - t1,
    surfaceStartMs: compileStart - t0,
    postMs: t3 - t2,
    firstSubmitMs: t4 - t3,
    toFirstMs: t4 - start,
    fetches: fetched,
    sun: sun.stats,
    rock: surface.bytes,
    filter: filter.bytes,
    resources: sun.stats.totalBytes + surface.bytes.total + filter.bytes.total,
    overhead: 0,
    rows: [],
    passes: [],
    timed,
  };
  const order = [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1];
  const cycle = (out) => {
    const t = performance.now();
    for (const idx of order) {
      const e = device.createCommandEncoder();
      encode(e, idx);
      q.submit([e.finish()]);
    }
    out.push({ cpu: performance.now() - t });
    return q.onSubmittedWorkDone().then(() => (out.at(-1).all = performance.now() - t));
  };
  // Untimed warmup, then bounded bursts and one completion fence per burst.
  if (loops > 0) {
    await cycle([]);
    for (let k = 0; k < loops; k++) await cycle(metrics.rows);
    metrics.framesPerBatch = order.length;
  }
  if (timed && loops > 0) {
    const max = 512,
      usage = GPUBufferUsage;
    const queries = device.createQuerySet({ type: "timestamp", count: max });
    const out = device.createBuffer({ size: max * 8, usage: usage.QUERY_RESOLVE | usage.COPY_SRC });
    const mapped = device.createBuffer({ size: max * 8, usage: usage.COPY_DST | usage.MAP_READ });
    metrics.overhead = max * 16;
    for (let k = 0; k < Math.min(6, loops); k++) {
      const e = device.createCommandEncoder();
      const groups = [];
      const prof = {
        instrument(encoder, label) {
          const pass =
            (kind) =>
            (desc = {}) => {
              const n = groups.length * 2;
              check(n + 1 < max, "query budget");
              groups.push(label);
              return encoder[kind]({ ...desc, timestampWrites: { querySet: queries, beginningOfPassWriteIndex: n, endOfPassWriteIndex: n + 1 } });
            };
          return {
            copyBufferToBuffer: encoder.copyBufferToBuffer.bind(encoder),
            beginRenderPass: pass("beginRenderPass"),
            beginComputePass: pass("beginComputePass"),
          };
        },
      };
      for (const idx of order) encode(e, idx, null, prof);
      const n = groups.length * 2;
      e.resolveQuerySet(queries, 0, n, out, 0);
      e.copyBufferToBuffer(out, 0, mapped, 0, n * 8);
      q.submit([e.finish()]);
      await mapped.mapAsync(GPUMapMode.READ);
      const vals = new BigUint64Array(mapped.getMappedRange());
      const totals = { shadow: 0, rock: 0, airDisplay: 0, count: groups.length, span: Number(vals[n - 1] - vals[0]) / 1e6 };
      for (let i = 0; i < groups.length; i++) {
        const ns = Number(vals[i * 2 + 1] - vals[i * 2]);
        check(ns >= 0, "Timestamp inversion");
        totals[groups[i]] += ns / 1e6;
      }
      mapped.unmap();
      metrics.passes.push(totals);
    }
    queries.destroy();
    out.destroy();
    mapped.destroy();
  }
  if (validate) {
    const copies = [
      ["sun", sun.texture, 4],
      ["lit", surface.lit, 16],
      ["depth", surface.depth, 4],
      ["air", filter.air, 8],
      ["out", filter.output, 4],
    ];
    const size = Math.max(...copies.map(([, t, b]) => t.width * t.height * b));
    const staging = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    async function stage(k, id, texture, bpp) {
      const { width, height } = texture;
      check((width * bpp) % 256 === 0, "row alignment");
      const e = device.createCommandEncoder();
      e.copyTextureToBuffer({ texture, aspect: id === "depth" ? "depth-only" : "all" }, { buffer: staging, bytesPerRow: width * bpp }, [
        width,
        height,
      ]);
      q.submit([e.finish()]);
      await staging.mapAsync(GPUMapMode.READ);
      const raw = new Uint8Array(staging.getMappedRange(), 0, width * height * bpp);
      const saved = await fetch("check/" + k + "/" + id, { method: "POST", body: raw });
      check(saved.ok, await saved.text());
      staging.unmap();
    }
    for (const [k, i] of [0, 1, 2, 3, 0, 2].entries()) {
      const e = device.createCommandEncoder();
      // Pose five is reached via two renderings inside the same command buffer.
      if (k === 5) encode(e, 1);
      encode(e, i);
      q.submit([e.finish()]);
      for (const row of copies) await stage(k, ...row);
    }
    staging.destroy();
  }
  // Separate presentation trial after the last hash. The archived framebuffer
  // is bottom-up. Use a matte only where that buffer has no cliff coverage.
  if (show) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    document.body.style.cssText = "margin:0;overflow:hidden";
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("webgpu");
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: "opaque" });
    const module = device.createShaderModule({
      code: `
      @group(0) @binding(0) var image:texture_2d<f32>;
      @vertex fn full(@builtin(vertex_index) id:u32)->@builtin(position) vec4f {
        return vec4f(vec2f(f32(id&1u),f32(id>>1u))*4.-1.,0.,1.);
      }
      @fragment fn read(@builtin(position) point:vec4f)->@location(0) vec4f{
        let p=vec2i(i32(point.x),i32(textureDimensions(image).y)-1-i32(point.y));
        let c=textureLoad(image,p,0);
        return vec4f(select(vec3f(36.,57.,67.)/255.,c.rgb,c.a>0.),1.);
      }
    `,
    });
    const pipe = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module, entryPoint: "full" },
      fragment: { module, entryPoint: "read", targets: [{ format }] },
    });
    const g = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: filter.output.createView() }] });
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    async function present(i) {
      await frame();
      const e = device.createCommandEncoder();
      encode(e, i);
      const r = e.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store" }] });
      r.setPipeline(pipe);
      r.setBindGroup(0, g);
      r.draw(3);
      r.end();
      q.submit([e.finish()]);
    }
    for (const i of order) await present(i);
    for (const i of [0, 1, 2]) {
      await present(i);
      await q.onSubmittedWorkDone();
      await frame();
      await window.capturePose(i);
    }
    metrics.presented = order.length + 3;
    ctx.unconfigure();
    canvas.remove();
  }
  check(!fetches.size, "Unexpected fetch during rendering");
  await q.onSubmittedWorkDone();
  check(!errors.length, errors.join(";"));
  filter.destroy();
  surface.destroy();
  sun.destroy();
  device.destroy();
  return metrics;
}
module.exports = measure;
