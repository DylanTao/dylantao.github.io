// Measure real native draws. Insert the archived camera setup without any live debug hooks.
const { readFileSync } = require("node:fs");
const file = "artwork/concepts/coastal-home/2026-12-30-sun-source/capture.cjs";
const script = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const take = (from, to) => {
  const a = script.indexOf(from),
    b = script.indexOf(to, a + 1);
  if (a < 0 || b <= a) throw Error("capture recipe changed");
  return script.slice(a, b);
};
function testFrame() {
  const {
    renderer,
    scene,
    beauty: { camera },
    THREE: T,
  } = window.cliffInputs;
  const gl = renderer.getContext(),
    old = renderer.getRenderTarget(),
    w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight;
  const target = new T.WebGLRenderTarget(w, h);
  const stats = {},
    seen = new Set(),
    calls = {};
  const groups = window.nativeRoots;
  if (!groups || groups.length !== 3) throw Error("Expected all 3 roots");
  for (const [key, root] of groups) {
    const row = (stats[key] = { u16: 0, u32: 0, bytes: 0, count: 0 });
    root.traverse((o) => {
      const index = o.geometry?.index;
      if (!index || seen.has(index)) return;
      seen.add(index);
      row.count += index.count;
      row.bytes += index.array.byteLength;
      if (index.array instanceof Uint16Array) row.u16++;
      else row.u32++;
    });
  }
  const draw = gl.drawElements,
    render = gl.drawElementsInstanced;
  const record = (n, t) => {
    const k = t === gl.UNSIGNED_SHORT ? "u16" : "other";
    calls[k] = (calls[k] || 0) + n;
  };
  gl.drawElements = function (...args) {
    record(args[1], args[2]);
    return draw.apply(this, args);
  };
  gl.drawElementsInstanced = function (...args) {
    record(args[1] * args[4], args[2]);
    return render.apply(this, args);
  };
  const pixels = new Uint8Array(w * h * 4);
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
  } finally {
    gl.drawElements = draw;
    gl.drawElementsInstanced = render;
    renderer.setRenderTarget(old);
    target.dispose();
  }
  return crypto.subtle.digest("SHA-256", pixels).then((d) => {
    const hash = Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
    const device = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
    return { stats, calls, hash, w, h, device };
  });
}
const inject = `
 const ctrl=read("assets/js/home-scene/controller.mjs");
 const pins=["fitTerraceTracks(shell.scene);","settleNorthCap(coast.scene);",'root.name = "clifftop-flora";'];
 let body=ctrl;
 if (process.argv.includes("--wide")) {
   const calls = /compactFreshModelIndices\\([^()]*\\);/g;
   assert.equal(ctrl.match(calls)?.length, 3);
   body = ctrl.replace(calls, "");
 }
 for(const [i,pin]of pins.entries()){
    assert.equal(body.split(pin).length,2);
    const root=["shell.scene","coast.scene","root"][i];
    body=body.replace(pin,()=>pin+" (window.nativeRoots??=[]).push(['"+["house","coast","plants"][i]+"',"+root+"]);");
 }
 await page.route(/\\/assets\\/js\\/home-scene\\/controller\\.mjs/, r=>r.fulfill({body,contentType:"text/javascript"}));
`;
const code =
  take("// Capture", "function grab(") +
  take("async function capture(browser)", "    const { files, shaders, frame }").replace("const collectFrame = await collect(page);", inject) +
  `
   const row=await page.evaluate(testFrame);
   assert.deepEqual(errors,[]);
   save("frame"+i+".json",json(row)); console.log(i,row.hash,row.calls);
   await page.screenshot({path:path.join(out,"view"+i+".png")});
 }
}
` +
  script.slice(script.lastIndexOf("(async () => {"));
new Function("require", "testFrame", code)(require, testFrame);
