import test from "node:test";
import assert from "node:assert/strict";
import { createModelLoader, downloadModelBytes, fetchModelBytes } from "../assets/js/home-scene/model-loader.mjs";

const model = "https://example.org/detail-library.glb";
const read = (response) => response.arrayBuffer();

test("an interrupted room transfer retries once, including a dropped response body", async (t) => {
  const { signal } = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, model);
    assert.equal(options.signal, signal);
    return new Response(new Uint8Array([1, 2, 3]));
  });
  fetch.mock.mockImplementationOnce(async () => {
    throw new TypeError("connection reset");
  });
  const bytes = await downloadModelBytes(model, signal, read);
  assert.deepEqual([...new Uint8Array(bytes)], [1, 2, 3]);
  assert.equal(fetch.mock.callCount(), 2);

  const brokenStream = new ReadableStream({ start: (c) => c.error(new TypeError("body interrupted")) });
  fetch.mock.mockImplementationOnce(async () => new Response(brokenStream));
  const early = fetchModelBytes(model, { signal, priority: "low" }, read);
  assert.deepEqual(await downloadModelBytes(model, signal, read, early), bytes);
  assert.equal(fetch.mock.callCount(), 4, "the early download counts as one of the two attempts");
});

test("persistent loss, missing files and a departing visitor stop model downloads", async (t) => {
  const abort = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("offline");
  });
  await assert.rejects(downloadModelBytes(model, abort.signal, read), /offline/);
  assert.equal(fetch.mock.callCount(), 2);
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 404 }));
  await assert.rejects(downloadModelBytes(model, abort.signal, read), /404/);
  assert.equal(fetch.mock.callCount(), 3);
  const pending = downloadModelBytes(model, abort.signal, read);
  setTimeout(() => abort.abort(), 10);
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 4, "cancelling during the wait prevents the retry");
});

test("consuming prefetched bytes never requests a second copy", async (t) => {
  const { signal } = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("room"));
  const early = fetchModelBytes(model, { signal }, read);
  assert.equal(await downloadModelBytes(model, signal, read, early), await early);
  const abort = new AbortController();
  const pending = downloadModelBytes(model, abort.signal, read, early);
  abort.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 1);
});

test("a temporary gateway failure may recover but the client respects Retry-After", async (t) => {
  const { signal } = new AbortController();
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("room"));
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 502 }));
  const early = fetchModelBytes(model, { signal }, read);
  assert.equal((await downloadModelBytes(model, signal, read, early)).byteLength, 4);
  assert.equal(fetch.mock.callCount(), 2);
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503, headers: { "Retry-After": "60" } }));
  await assert.rejects(downloadModelBytes(model, signal, read), /503/);
  assert.equal(fetch.mock.callCount(), 3);
});

test("every loader shares one bounded Draco pool, ended by the last release", () => {
  const home = createModelLoader(),
    wildlife = createModelLoader();
  const pool = home.loader.dracoLoader;
  assert.equal(wildlife.loader.dracoLoader, pool, "one pool for the page");
  assert.ok(pool.workerLimit >= 1 && pool.workerLimit <= 4, `${pool.workerLimit}`);
  let ended = 0;
  const dispose = pool.dispose.bind(pool);
  pool.dispose = () => {
    ended++;
    return dispose();
  };
  wildlife.decoder.dispose();
  wildlife.decoder.dispose();
  assert.equal(ended, 0, "the home still decodes streamed rooms");
  home.decoder.dispose();
  assert.equal(ended, 1);
  const later = createModelLoader();
  assert.notEqual(later.loader.dracoLoader, pool, "a later loader starts a fresh pool, as a retry after a failed load does");
  later.decoder.dispose();
  assert.equal(ended, 1);
});

test("a failed decoder download is fetched again by the next decode", async () => {
  const { loader, decoder } = createModelLoader();
  const pool = loader.dracoLoader;
  let attempts = 0;
  pool._loadLibrary = async () => {
    if (++attempts === 1) throw new Error("offline");
    return new ArrayBuffer(8);
  };
  await assert.rejects(pool._initDecoder(), /offline/);
  await pool._initDecoder();
  assert.equal(attempts, 2);
  assert.equal(pool.decoderConfig.wasmBinary.byteLength, 8);
  decoder.dispose();
});

test("a decoder worker that fails is retired, so the next decode starts a new one", async () => {
  class FakeWorker {
    constructor(url) {
      this.url = url;
      this.handlers = [];
      this.terminated = false;
    }
    postMessage() {}
    addEventListener(type, handler) {
      if (type === "error") this.handlers.push(handler);
    }
    terminate() {
      this.terminated = true;
    }
  }
  const NativeWorker = globalThis.Worker;
  globalThis.Worker = FakeWorker;
  try {
    const { loader, decoder } = createModelLoader();
    const pool = loader.dracoLoader;
    pool._loadLibrary = async () => new ArrayBuffer(8);
    const worker = await pool._getWorker(1, 10);
    const task = new Promise((resolve, reject) => (worker._callbacks[1] = { resolve, reject }));
    worker.handlers.forEach((handler) => handler());
    await assert.rejects(task, /could not start/);
    assert.equal(worker.terminated, true);
    assert.equal(pool.workerPool.includes(worker), false);
    assert.notEqual(await pool._getWorker(2, 10), worker);
    decoder.dispose();
  } finally {
    globalThis.Worker = NativeWorker;
  }
});
