import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createVolumeDepth } from "../assets/js/home-scene/volume-depth.mjs";

test("volume warmup includes the pool's displaced custom depth program before its first visible visit", () => {
  const scene = new THREE.Scene();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshPhysicalMaterial({ transmission: 1 }));
  pool.visible = false;
  pool.customDepthMaterial = new THREE.MeshDepthMaterial();
  const omitted = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  omitted.userData.noVolumeDepth = true;
  omitted.customDepthMaterial = new THREE.MeshDepthMaterial();
  scene.add(wall, pool, omitted);
  const depth = createVolumeDepth({}, scene);
  const warmup = depth.programWarmup;
  assert.equal(warmup.length, 2);
  assert.equal(warmup[0].accept(wall), true);
  assert.equal(warmup[0].accept(pool), false);
  assert.equal(warmup[1].material, pool.customDepthMaterial);
  assert.equal(warmup[1].accept(pool), true, "hidden pool depth is still precompiled");
  assert.equal(warmup[1].accept(omitted), false);
  depth.dispose();
  for (const object of [wall, pool, omitted]) {
    object.geometry.dispose();
    object.material.dispose();
    object.customDepthMaterial?.dispose();
  }
});

test("onsen captures keep both depth textures in order and use only one scratch colour channel each", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshPhysicalMaterial({ transmission: 1 }));
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
  glass.customDepthMaterial = new THREE.MeshDepthMaterial();
  scene.add(glass, wall);

  const draws = [];
  let bound = null;
  const renderer = {
    shadowMap: { autoUpdate: true },
    autoClear: true,
    getRenderTarget: () => bound,
    setRenderTarget(target) {
      bound = target;
    },
    getClearColor() {},
    getClearAlpha: () => 1,
    setClearColor() {},
    clear() {},
    render() {
      draws.push({ target: bound, wall: wall.visible, glass: glass.visible });
    },
  };
  const depth = createVolumeDepth(renderer, scene);
  for (const size of [128, 93]) {
    draws.length = 0;
    depth.resize(size, 64);
    let textures;
    depth.render(camera, {
      setDepth(opaque, transmission, activeCamera) {
        assert.equal(activeCamera, camera);
        textures = [opaque, transmission];
      },
    });
    assert.deepEqual(
      draws.map(({ wall, glass }) => [wall, glass]),
      [
        [true, false],
        [false, true],
      ]
    );
    assert.equal(textures[0], draws[0].target.depthTexture);
    assert.equal(textures[1], draws[1].target.depthTexture);
    assert.notEqual(textures[0], textures[1]);
    for (const { target } of draws) {
      assert.equal(target.width, size);
      assert.equal(target.height, 64);
      assert.equal(target.texture.format, THREE.RedFormat);
      assert.equal(target.texture.type, THREE.UnsignedByteType);
      assert.equal(target.depthTexture.type, THREE.UnsignedIntType);
    }
  }
  depth.dispose();
  glass.customDepthMaterial.dispose();
  for (const mesh of [glass, wall]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});
