// Builds the walk field (colliders.mjs createWalkField) off the main thread: rasterizing the house,
// its rooms and the nearby coast takes a few hundred milliseconds that would otherwise stall the
// view while Walk mode starts. Meshes arrive from colliders.mjs createWalkFieldBuilder; each
// "snapshot" request answers with a transferable copy of the field so far.
import { createWalkField } from "./colliders.mjs";

let field = null,
  meshes = 0;

self.onmessage = ({ data }) => {
  if (data.type === "init") {
    field = createWalkField(data.bounds);
    meshes = 0;
  } else if (!field) return;
  else if (data.type === "mesh") {
    field.addGeometry(data);
    // A few progress notes a build, for the walk's loading line.
    if (++meshes % 24 === 0) self.postMessage({ type: "progress", meshes });
  } else if (data.type === "snapshot") {
    const snapshot = field.snapshot();
    self.postMessage({ type: "field", version: data.version, ...snapshot }, [
      snapshot.lo.buffer,
      snapshot.hi.buffer,
      snapshot.count.buffer,
      snapshot.surface.buffer,
    ]);
  }
};
