# A jacket when you find the record

![The old card, the on-demand card and the fallback with the jacket request blocked](card.webp)

The little record over the portrait and the paper card below it use different pictures. Loading all four card pictures on arrival cost 163,415 encoded bytes even on a visit with Save-Data enabled. The vinyl and track art have their own jobs, so those stay.

The paper card now paints its jacket over the record artwork. If the jacket arrives late or fails, the title, artist and source link still have a picture. Both fresh visits went from four jacket requests to zero. Previewing the disc also requested none. Dropping Yellow Submarine requested its own 38,605-byte picture. A failed request left the record portrait visible.

[The network log](requests.json) separates encoded body size from transfer size. In the original visit, the browser listed Yellow Submarine twice after a drop. Its second resource entry used the cache. The 163,415-byte saving refers to jacket bodies on arrival.

## Repeat

Use a Jekyll preview on port 8080. Run `node measure.cjs` from the repository root with the path to the script and an absolute output directory. It creates the directory. Run against the parent revision into `baseline` and on this version into `updated` with `--deferred`. The failure trial saves `offline.png` and `offline.json` under the second directory. The plate script takes the parent directory, reads the logged captures and checks the byte counts. The live behavior also has a Node regression in `test/record-jackets.test.mjs` and the existing record tests in `desk-scene.spec.js`.
