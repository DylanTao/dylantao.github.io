export function install(renderer, mirror, target, THREE, camera) {
  window.testMirror = () => this.update(camera, true);
  window.mirrorRenderer = renderer;
  window.mirrorTrial = () => ({ hidden: window.currentCutCount });
  window.mirrorBudget = () => {
    const previous = renderer.renderBufferDirect;
    const accepted = new Map(),
      sphere = new THREE.Sphere(),
      centre = new THREE.Vector3();
    const groups = {},
      seen = new Set();
    let counts,
      active = false;
    renderer.renderBufferDirect = function (cam, sc, g, m, o, group) {
      if (cam === mirror && renderer.getRenderTarget() === target) {
        counts.draws++;
        const tris =
          Math.round(Math.min(g.drawRange.count, group?.count ?? Infinity, g.index?.count ?? g.attributes.position?.count ?? 0) / 3) *
          (o.isInstancedMesh ? o.count : 1);
        counts.triangles += tris;
        if (active && !seen.has(o)) {
          seen.add(o);
          if (
            o.isMesh &&
            !o.isSkinnedMesh &&
            !o.isInstancedMesh &&
            !o.children.length &&
            o.frustumCulled &&
            !o.morphTargetInfluences &&
            g.boundingSphere
          ) {
            sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
            centre.copy(sphere.center).applyMatrix4(cam.matrixWorldInverse);
            const z = -centre.z - sphere.radius;
            if (z > 0) {
              const radius =
                (sphere.radius / z) *
                (target.height * cam.projectionMatrix.elements[5] * 0.5) *
                Math.sqrt(1 + (centre.x ** 2 + centre.y ** 2) / (z * z));
              accepted.set(o, { radius, tris });
            }
          }
        }
      }
      return previous.apply(this, arguments);
    };
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { d: { value: target.depthTexture } },
        vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:
          "uniform sampler2D d;void main(){uint b=floatBitsToUint(texelFetch(d,ivec2(gl_FragCoord.xy),0).r);gl_FragColor=vec4(uvec4(b,b>>8u,b>>16u,b>>24u)&255u)/255.;}",
        depthTest: false,
        depthWrite: false,
      })
    );
    quad.frustumCulled = false;
    const dst = new THREE.WebGLRenderTarget(target.width, target.height, { depthBuffer: false });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const readDepth = () => {
      const prev = renderer.getRenderTarget();
      const data = new Uint8Array(target.width * target.height * 4);
      try {
        renderer.setRenderTarget(dst);
        renderer.render(quad, cam);
        renderer.readRenderTargetPixels(dst, 0, 0, target.width, target.height, data);
      } finally {
        renderer.setRenderTarget(prev);
      }
      return new Uint32Array(data.buffer);
    };
    const scan = (limit, first = false) => {
      counts = { draws: 0, triangles: 0 };
      active = first;
      const skip = [];
      window.trimMirror = limit === 1;
      if (limit > 1) for (const [o, { radius }] of accepted) if (o.visible && radius <= limit) skip.push(o);
      try {
        for (const o of skip) o.visible = false;
        this.invalidate();
        this.update(camera, true);
        const words = new Uint16Array(target.width * target.height * 4);
        renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, words);
        return { limit, skip: window.currentCutCount, counts, words, depth: readDepth() };
      } finally {
        window.trimMirror = false;
        for (const o of skip) o.visible = true;
      }
    };
    const compare = (a, b) => {
      let changed = 0,
        peak = 0,
        above = 0;
      for (let j = 0; j < a.length; j += 4) {
        let diff = 0;
        for (let c = 0; c < 3; c++)
          if (a[j + c] !== b[j + c])
            diff = Math.max(diff, Math.abs(THREE.DataUtils.fromHalfFloat(a[j + c]) - THREE.DataUtils.fromHalfFloat(b[j + c])));
        if (diff > 0) changed++;
        if (diff > 1 / 255) above++;
        peak = Math.max(peak, diff);
      }
      return { changed, above, peak };
    };
    try {
      const initial = scan(0, true);
      if (!initial.counts.draws || !initial.words.some((w) => w)) throw Error("mirror empty");
      const results = [];
      for (const limit of [1, 100000, 0]) {
        const { skip, counts, words, depth } = scan(limit);
        let depthPixels = 0;
        for (let t = 0; t < depth.length; t++) if (depth[t] !== initial.depth[t]) depthPixels++;
        results.push({ limit, depthPixels, skip, ...counts, ...compare(initial.words, words) });
      }
      return {
        canvas: [renderer.domElement.width, renderer.domElement.height],
        size: [target.width, target.height],
        counts: initial.counts,
        tested: accepted.size,
        results,
      };
    } finally {
      quad.material.dispose();
      quad.geometry.dispose();
      dst.dispose();
      renderer.renderBufferDirect = previous;
    }
  };
}
