export async function waves({ shader, kinds, id, idx }) {
  const w = 1280,
    h = 720;
  const m = (await (await fetch("frames.json")).json()).data[idx];
  const depth = new Float32Array(await (await fetch(id + ".depth")).arrayBuffer());
  const inputs = await Promise.all(
    kinds.map(async (k) => {
      const hdr = new Uint16Array(await (await fetch(id + "-" + k + ".hdr")).arrayBuffer());
      if (hdr.length !== m.w * m.h * 4 || depth.length !== m.w * m.h || !m.nearest || m.mix !== 1) throw Error("Input");
      return { ...m, hdr, depth };
    })
  );
  const { vertices, indices } = await geometry();
  const gpu = await webgpu({ w, h, inputs, vertices, indices, shader: constants() + shader });
  const data = [];
  let previous;
  for (const t of [0, 1, 2, 3]) {
    const a = new Float32Array(252);
    a.set(state(m.phase, m.seconds + t / 30, 975));
    a.set(m.clip);
    a.set(m.eye, 16);
    a.set(m.proj, 216);
    a.set(m.back, 232);
    a.set([1 / m.w, 1 / m.h, m.mix, 0], 248);
    if (!a.every(Number.isFinite)) throw Error("State");
    const first = await gpu.batch([a], true);
    function diff(b, key) {
      let n = 0,
        over = 0,
        peak = 0,
        sum = 0,
        covered = 0;
      for (let i = 0; i < first.length; i += 4) {
        if (key === "motion" && !b[i + 3]) continue;
        if (key !== "motion" && first[i + 3] !== b[i + 3]) throw Error("coverage changed");
        if (!first[i + 3]) continue;
        covered++;
        const r = Math.abs(first[i] - b[i]),
          g = Math.abs(first[i + 1] - b[i + 1]),
          z = Math.abs(first[i + 2] - b[i + 2]);
        const mx = Math.max(r, g, z);
        n += mx > 0;
        over += mx > 2;
        peak = Math.max(peak, mx);
        sum += r + g + z;
      }
      if (covered < 200000 || (key === "repeat" && n !== 0) || (key === "motion" && n === 0)) throw Error("Control " + [key, covered, n]);
      data.push([t, key, covered, n, over, peak, (sum / (covered * 3)).toFixed(7)]);
    }
    if (previous) diff(previous, "motion");
    previous = first;
    for (let k = 1; k < kinds.length; k++) {
      a[251] = k;
      diff(await gpu.batch([a], true), kinds[k]);
    }
  }
  return { name: gpu.name, data };
}
