import { strict as assert } from "node:assert";
import { createContext, runInContext } from "node:vm";
import test from "node:test";
import views from "../bin/measure_coastal_views.cjs";

// Exercise the page-side RAF wrapper and sampler together, without a browser or GL driver.
function probe({ missing = false, mirror = true, gpu = null } = {}) {
  let now = 0,
    frames = 55,
    captures = 42,
    reuses = 13,
    callback;
  const host = {
    getSceneEvidence: () => ({
      frames,
      ecology: {
        water: {
          reflection: mirror
            ? {
                captures,
                reuses,
                active: mirror !== "inactive",
                width: mirror === "resize" && now === 1240 ? 512 : 384,
                height: 384,
              }
            : null,
        },
      },
    }),
  };
  class Context {
    canvas = { closest: () => host };
    QUERY_RESULT_AVAILABLE = 1;
    getExtension() {
      return gpu ? {} : null;
    }
    getParameter() {
      return false;
    }
    getQuery() {
      return null;
    }
    createQuery() {
      return { start: now };
    }
    beginQuery() {}
    endQuery() {}
    deleteQuery() {}
    getQueryParameter({ start }, field) {
      const [ready, ms] = gpu[start] ?? [Infinity, null];
      if (field === this.QUERY_RESULT_AVAILABLE) return now >= ready;
      assert.ok(now >= ready);
      return ms * 1e6;
    }
    viewport() {}
    drawArrays() {}
  }
  const realm = createContext({
    performance: { now: () => now },
    addEventListener() {},
    PerformanceObserver: class {
      observe() {}
    },
    WebGL2RenderingContext: Context,
    document: { querySelector: () => host },
    window: {
      requestAnimationFrame(fn) {
        callback = fn;
      },
    },
  });
  runInContext(`(${views.instrument})()`, realm);
  const gl = new Context();
  const renderer = { info: { reset() {} } };
  function draw(start, timestamp, capture) {
    now = start;
    realm.window.requestAnimationFrame(() => {
      if (capture === null) return; // A held entrance has no scene frame.
      renderer.info.reset();
      if (mirror === "unknown") gl.drawArrays();
      if (mirror === "capture-only") capture = true;
      gl.viewport(0, 0, 900, 600);
      for (let i = 0; i < 600; i++) gl.drawArrays();
      if (capture) {
        captures++;
        gl.viewport(0, 0, 384, 384);
        for (let i = 0; i < 1100; i++) gl.drawArrays();
      } else {
        reuses++;
        if (mirror === "collision" && start === 400) {
          gl.viewport(0, 0, 384, 384);
          gl.drawArrays();
        }
      }
      frames++;
      now += capture ? 14 : 8;
    });
    callback(timestamp);
  }
  const page = {
    evaluate(fn, arg) {
      // Two browser reads land after different delays. A frame can finish
      // while the second read is still queued on the browser thread.
      if (String(fn).includes("getSceneEvidence")) {
        if (now === 0) now = 75;
        else {
          draw(1110, 1050, false);
          now = 1240;
          if (missing) realm.window.__coastalViews.frames.shift();
          if (mirror === "restarted") captures = reuses = 0;
          if (mirror === "gap") reuses--;
        }
      }
      realm.arg = arg;
      return runInContext(`(${fn})(arg)`, realm);
    },
    waitForTimeout(ms) {
      if (ms === 400) {
        // A subsequent callback during GPU readback shares the boundary
        // clock tick. Its RAF timestamp is earlier than the boundary.
        draw(1240, 1180, true);
        return;
      }
      assert.equal(ms, 1000);
      draw(200, 50, true); // The RAF timestamp predates the start of the sample.
      draw(400, 250, false);
      draw(500, 350, null);
      draw(600, 450, true);
      draw(800, 650, false);
      draw(990, 850, true);
      now = 1075;
    },
  };
  return views.sampleCoastalView({ page, cdp: { send: () => ({ metrics: [] }) }, processCPU: () => ({}) }, "outside", 1);
}

test("coastal FPS, draws and mirror counts use the same six frames despite RPC delays", async () => {
  const sample = await probe();
  assert.equal(sample.frames, 6);
  assert.equal(sample.submitMs.n, 6);
  assert.equal(sample.intervalSamples, 5);
  assert.equal(sample.intervalMs.p95, 200, "pacing uses the RAF timestamps");
  assert.equal(sample.fps, 5.2);
  assert.equal(sample.drawsPerFrame, 1150);
  assert.equal(sample.drawsByPass["384x384"], 550);
  assert.deepEqual(
    { ...sample.seaReflection },
    { captures: 45, reuses: 16, active: true, width: 384, height: 384, windowCaptures: 3, windowReuses: 3 }
  );
  assert.equal((await probe({ mirror: false })).seaReflection, null);
  const restarted = await probe({ mirror: "restarted" });
  assert.equal(restarted.seaReflection.windowCaptures, null);
  assert.equal(restarted.seaReflection.windowReuses, null);
});

test("the coastal probe rejects incomplete frame instrumentation", async () => {
  await assert.rejects(probe({ missing: true }), /recorded 5 drawn frames for 6 scene frames/);
});

test("capture and reuse timings retain late GPU results on the frames that issued the queries", async () => {
  // First render discovers GL. The 400 ms query resolves after the 600 ms
  // query. One held callback and one pending query must not bias either bin.
  const gpu = { 400: [1110, 7], 500: [600, 99], 600: [800, 18], 800: [990, 5], 990: [1240, 24] };
  const { viewport, capture, reuse } = (await probe({ gpu })).mirrorFrameTimes;
  assert.equal(viewport, "384x384");
  assert.deepEqual([capture.submitMs.n, capture.submitMs.median, reuse.submitMs.n, reuse.submitMs.median], [3, 14, 3, 8]);
  assert.deepEqual([capture.gpuMs.n, capture.gpuMs.max, reuse.gpuMs.n, reuse.gpuMs.max], [2, 24, 2, 7]);
  const untimed = (await probe()).mirrorFrameTimes;
  assert.equal(untimed.capture.gpuMs.n, 0);
  assert.equal(untimed.reuse.gpuMs.median, null);
});

test("ambiguous mirror attribution leaves overall timings intact", async () => {
  for (const mirror of [false, "inactive", "resize", "restarted", "gap", "collision", "unknown", "capture-only"]) {
    const sample = await probe({ mirror });
    assert.equal(sample.mirrorFrameTimes, null, String(mirror));
    assert.equal(sample.submitMs.n, 6);
  }
});
