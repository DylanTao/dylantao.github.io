// Builds the walk field (colliders.mjs createWalkField) off the main thread: rasterizing the house,
// its rooms and the nearby coast takes a few hundred milliseconds that would otherwise stall the
// view while Walk mode starts. Meshes arrive from colliders.mjs createWalkFieldBuilder; each
// "snapshot" request answers with a transferable copy of the field so far.
import { createWalkField } from "./colliders.mjs?v=edges-20261228";

let field = null,
  meshes = 0,
  preparing = false;

self.onmessage = ({ data }) => {
  if (data.type === "init") {
    field = createWalkField(data.bounds);
    meshes = 0;
    preparing = true;
  } else if (!field) return;
  else if (data.type === "batch" || data.type === "mesh") {
    // An older cached builder still sends individual meshes.
    for (const job of data.jobs || [data]) {
      field.addGeometry(job);
      if (preparing && ++meshes % 24 === 0) self.postMessage({ type: "progress", meshes });
    }
  } else if (data.type === "snapshot") {
    preparing = false;
    const snapshot = field.snapshot();
    self.postMessage({ type: "field", version: data.version, ...snapshot }, [
      snapshot.lo.buffer,
      snapshot.hi.buffer,
      snapshot.count.buffer,
      snapshot.surface.buffer,
    ]);
  }
};
