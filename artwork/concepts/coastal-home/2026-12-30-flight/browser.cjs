// This entry point takes only a scene and a camera command, never a later reference frame.
async function startFlight(initial) {
  const t = performance.now();
  const [cfg, payload, adapter] = await Promise.all([
    fetch("config").then((r) => r.json()),
    fetch("mesh").then((r) => r.arrayBuffer()),
    navigator.gpu.requestAdapter({ powerPreference: "high-performance" }),
  ]);
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware required");
  const { main, sunConfig, post, ranges, near, far } = cfg,
    { w, h } = main;
  const device = await adapter.requestDevice(),
    q = device.queue,
    errors = [];
  device.lost.then((e) => {
    if (e.reason !== "destroyed") console.error(e.message);
  });
  device.addEventListener("uncapturederror", (e) => {
    errors.push(e.error.message);
    console.error(e.error.message);
  });
  const load = async (k) => new Uint8Array(payload, ...ranges[k]);
  const sunTask = createSun(device, sunConfig, load);
  const [sun, rock] = await Promise.all([sunTask, createRock(device, main, load, sunTask)]);
  const filter = await createPost(device, post, rock.lit, rock.depth);
  const update = createOptics(THREE, post.uniforms[0]);
  const camera = new THREE.PerspectiveCamera(38, w / h, near, far);
  const canvas = document.querySelector("canvas");
  canvas.width = w;
  canvas.height = h;
  const surface = canvas.getContext("webgpu"),
    format = navigator.gpu.getPreferredCanvasFormat();
  surface.configure({ device, format, alphaMode: "opaque" });
  const module = device.createShaderModule({
    code: `
 @group(0) @binding(0) var image:texture_2d<f32>;
 @vertex fn full(@builtin(vertex_index) id:u32)->@builtin(position) vec4f{
  return vec4f(vec2f(f32(id&1u),f32(id>>1u))*4.-1.,0.,1.);
 }
 @fragment fn getColor(@builtin(position) p:vec4f)->@location(0) vec4f{
  let pix= textureLoad(image,vec2i(i32(p.x),i32(textureDimensions(image).y)-1-i32(p.y)),0);
  return vec4f(select(vec3f(36.,57.,67.)/255.,pix.rgb,pix.a>0.),1.);
 }`,
  });
  const pipe = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module, entryPoint: "full" },
    fragment: { module, entryPoint: "getColor", targets: [{ format }] },
  });
  const group = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: filter.output.createView() }] });
  let pose = initial.slice(),
    frame = 0,
    grab = null;
  const first = device.createCommandEncoder();
  sun.encode(first, 0);
  q.submit([first.finish()]);
  function draw(command = pose) {
    pose = command.slice();
    moveCamera(THREE, camera, pose);
    const e = device.createCommandEncoder();
    rock.encode(e, camera);
    filter.encode(e, update(camera));
    const p = e.beginRenderPass({ colorAttachments: [{ view: surface.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store" }] });
    p.setPipeline(pipe);
    p.setBindGroup(0, group);
    p.draw(3);
    p.end();
    q.submit([e.finish()]);
    frame++;
  }
  draw();
  await q.onSubmittedWorkDone();
  const info = {
    w,
    h,
    firstFrame: performance.now() - t,
    adapter: adapter.info.vendor + " " + adapter.info.architecture,
    allocations: sun.stats.totalBytes + rock.bytes.total + filter.bytes.total,
    uploaded: main.meshes.length * 768 + 64 * new Set(main.poses[0].map((r) => r.lighting)).size + 192,
    shadowCopies: sunConfig.copies?.length,
    shadowEncodes: 1,
  };
  const tick = () => new Promise((done) => requestAnimationFrame(done));
  function clean() {
    if (errors.length) throw Error(errors.join(";"));
  }
  const bound = (v, a, b) => Math.min(b, Math.max(a, v));
  let pending = 0;
  function request() {
    pose[0] = bound(pose[0], -2.99, -2.55);
    pose[1] = bound(pose[1], 0.26, 0.5);
    pose[2] = bound(pose[2], 47.34, 48.65);
    pose[3] = bound(pose[3], 30, 42);
    pending ||= requestAnimationFrame(() => {
      pending = 0;
      draw();
    });
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || grab) return;
    canvas.setPointerCapture(e.pointerId);
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: pose[0], pitch: pose[1] };
  });
  const drag = (e) => {
    if (grab?.id !== e.pointerId) return;
    pose[0] = grab.yaw + ((grab.x - e.clientX) * 0.85) / canvas.clientWidth;
    pose[1] = grab.pitch + ((e.clientY - grab.y) * 0.45) / canvas.clientHeight;
    request();
  };
  canvas.addEventListener("pointermove", drag);
  for (const type of ["pointerup", "lostpointercapture", "pointercancel"])
    canvas.addEventListener(type, (e) => {
      if (grab?.id !== e.pointerId) return;
      if (type === "pointerup") drag(e);
      grab = null;
    });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      pose[3] += bound(e.deltaY / 65, -6, 6);
      request();
    },
    { passive: false }
  );
  canvas.addEventListener("keydown", (e) => {
    const key = e.key;
    if (key === "Home") pose = initial.slice();
    else if (key === "ArrowLeft" || key === "ArrowRight") pose[0] += key === "ArrowLeft" ? 0.04 : -0.04;
    else if (key === "ArrowUp" || key === "ArrowDown") pose[1] += key === "ArrowUp" ? 0.03 : -0.03;
    else if (key === "+" || key === "-") pose[3] += key === "+" ? -2 : 2;
    else return;
    e.preventDefault();
    request();
  });
  async function settle() {
    await tick();
    await q.onSubmittedWorkDone();
    await tick();
    clean();
    return { pose, frame };
  }
  async function capture(i, cmd) {
    draw(cmd);
    await q.onSubmittedWorkDone();
    const values = {};
    const copies = [
      ["lit", rock.lit, 16],
      ["depth", rock.depth, 4],
      ["rgba", filter.output, 4],
    ];
    if (main.diagnostics) copies.push(["albedo", rock.albedo, 8], ["normals", rock.normals, 8]);
    for (const [name, image, bpp] of copies) {
      const size = w * h * bpp;
      const stage = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const e = device.createCommandEncoder();
      e.copyTextureToBuffer({ texture: image, aspect: name === "depth" ? "depth-only" : "all" }, { buffer: stage, bytesPerRow: w * bpp }, [w, h]);
      q.submit([e.finish()]);
      await stage.mapAsync(GPUMapMode.READ);
      const blob = new Uint8Array(stage.getMappedRange());
      const response = await fetch("check/" + i + "/" + name, { method: "POST", body: blob });
      if (!response.ok) throw Error("Failed " + name);
      values[name] = await response.text();
      stage.unmap();
      stage.destroy();
    }
    clean();
    return values;
  }
  async function fly() {
    // Continuous orbit on each actual display tick. Warm up before timing.
    const rows = [];
    for (let i = -8; i <= 96; i++) {
      const n = Math.max(i, 0),
        a = (Math.PI * 2 * n) / 96;
      const stamp = await tick();
      const t = performance.now();
      draw([initial[0] + 0.14 * Math.sin(a), initial[1] + 0.084 * Math.sin(a * 2), 48 + 0.58 * Math.sin(3 * a), 38 + 3.4 * Math.sin(a)]);
      if (i >= 0) rows.push({ stamp, cpu: performance.now() - t, pose });
    }
    await q.onSubmittedWorkDone();
    clean();
    return rows;
  }
  window.lab = {
    settle,
    capture,
    fly,
    close() {
      filter.destroy();
      rock.destroy();
      sun.destroy();
      surface.unconfigure();
      device.destroy();
    },
  };
  clean();
  return info;
}
module.exports = startFlight;
