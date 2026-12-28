import { GLTFLoader } from "../vendor/three-r164/loaders/GLTFLoader.js";
import { DRACOLoader } from "../vendor/three-r164/loaders/DRACOLoader.js";

export async function fetchModelBytes(url, options, read) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const error = new Error(`Model unavailable: ${response.status}`);
    error.transient = [502, 503, 504].includes(response.status) && !response.headers.has("Retry-After");
    throw error;
  }
  return read(response);
}

// A dropped connection can reject fetch or the body stream with TypeError.
// The prefetch counts as the first attempt. Only reconnect once the model
// is needed. Missing files and decoding errors stay outside the retry.
export async function downloadModelBytes(url, signal, read, prefetched) {
  signal.throwIfAborted();
  let bytes;
  try {
    bytes = await (prefetched ?? fetchModelBytes(url, { signal }, read));
  } catch (error) {
    if (signal.aborted || !(error instanceof TypeError || error?.transient)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 200));
    signal.throwIfAborted();
    bytes = await fetchModelBytes(url, { signal }, read);
  }
  signal.throwIfAborted();
  return bytes;
}

// The pinned loader's default inline blob worker conflicts with the site's CSP.
// Serve the same decoder/worker as ordinary same-origin files instead.
class StaticDracoLoader extends DRACOLoader {
  // The shared pool outlives a failed load. Forget failed downloads and retire failed workers.
  _initDecoder() {
    if (!this.decoderPending) {
      const pending = this._loadLibrary("draco_decoder.wasm", "arraybuffer").then((binary) => {
        this.decoderConfig.wasmBinary = binary;
        this.workerSourceURL = new URL("draco-worker.js", this.decoderPath).href;
      });
      pending.catch(() => {
        if (this.decoderPending === pending) this.decoderPending = null;
      });
      this.decoderPending = pending;
    }
    return this.decoderPending;
  }
  async _getWorker(id, cost) {
    const worker = await super._getWorker(id, cost);
    if (!worker.coastalErrorHandler) {
      worker.coastalErrorHandler = true;
      worker.addEventListener("error", () => {
        for (const callback of Object.values(worker._callbacks)) callback.reject(new Error("The model decoder could not start."));
        const index = this.workerPool.indexOf(worker);
        if (index >= 0) this.workerPool.splice(index, 1);
        worker.terminate();
      });
    }
    return worker;
  }
}

// Decode primitives on up to half the cores, capped at four across the house, wildlife
// and footer (docs/performance-notes.md). The last loader to leave releases the pool.
const decoderWorkers = () => Math.max(1, Math.min(4, Math.floor((globalThis.navigator?.hardwareConcurrency || 2) / 2)));
let sharedDecoder = null,
  decoderUsers = 0;

export function createModelLoader() {
  sharedDecoder ||= new StaticDracoLoader()
    .setDecoderPath(new URL("../vendor/three-r164/libs/draco/", import.meta.url).href)
    .setDecoderConfig({ type: "wasm" })
    .setWorkerLimit(decoderWorkers());
  const pool = sharedDecoder;
  decoderUsers++;
  let released = false;
  const decoder = {
    dispose() {
      if (released) return;
      released = true;
      if (--decoderUsers > 0) return;
      pool.dispose();
      if (sharedDecoder === pool) sharedDecoder = null;
    },
  };
  return { loader: new GLTFLoader().setDRACOLoader(pool), decoder };
}
