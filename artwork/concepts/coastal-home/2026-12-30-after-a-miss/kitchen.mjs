import path from "node:path";
import { pathToFileURL } from "node:url";
const root = pathToFileURL(process.cwd() + path.sep);
const { THREE, loadNativeModel } = await import(new URL("test/helpers/coastal-native-avatar.mjs", root));
const { createFurniture } = await import(
  process.env.FURNITURE_SOURCE ? pathToFileURL(process.env.FURNITURE_SOURCE) : new URL("assets/js/home-scene/furniture.mjs", root)
);
import fs from "node:fs";
const base = new URL("./assets/models/home/", root);
const read = (n) => JSON.parse(fs.readFileSync(new URL(n, base)));
const config = read("manifest.json"),
  index = read("furniture/index.json");
const tick = () => new Promise(setImmediate);
for (const failures of [0, 2]) {
  const requests = [],
    room = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 300);
  const jobs = [];
  let frames = 0;
  const f = createFurniture({
    config,
    baseUrl: new URL("manifest.json", base),
    fetchIndex: async () => index,
    requestFrame() {
      frames++;
    },
    loadModel: async (url) => {
      const filename = new URL(url).pathname.split("/").at(-1);
      if (/-lod0/.test(filename)) {
        requests.push(filename);
        if (requests.length <= failures) throw new Error("404");
      }
      const p = loadNativeModel("furniture/" + filename, base);
      jobs.push(p);
      return p;
    },
  });
  await f.attach("kitchen", room, f.load("kitchen"));
  camera.position.set(-2.4, 1.6, 10.6);
  camera.lookAt(-4.37, 0.95, 10.4);
  frames = 0;
  for (let i = 0; i < 16; i++) {
    f.update({ camera, bufferHeight: 960, fullscreen: true, reduced: true });
    await Promise.all(jobs);
    await tick();
    if (i === 0)
      console.log(
        JSON.stringify({
          failures,
          firstFrame: frames,
          requests,
          wanted: [
            ...new Set(
              f
                .evidence()
                .placed.filter((p) => p.wanted)
                .map((p) => p.item)
            ),
          ],
        })
      );
  }
  console.log(
    JSON.stringify({
      failures,
      requestedRedraws: frames,
      requests,
      shown: [
        ...new Set(
          f
            .evidence()
            .placed.filter((p) => p.shown === 1)
            .map((p) => p.item)
        ),
      ],
    })
  );
  f.dispose();
}
