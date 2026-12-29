// Loaded only by the large miniature. The footer and the homepage keep their original cameras.
import * as THREE from "../three.module.min.js";

export function createPlaceGuide({ host, surface, camera, model, target }) {
  const guide = host.closest("[data-coast-explorer]").querySelector("[data-coast-guide]");
  const marker = host.querySelector(".coast-place-marker");
  const places = new Map();
  for (const row of guide.querySelectorAll("[data-coast-place]")) {
    const id = row.dataset.coastPlace;
    const object = model.getObjectByName(id);
    if (object) places.set(id, { row, object });
  }
  host.toggleAttribute("data-picking", places.size > 0);

  // A short tap picks a visible surface, never the empty corners of a bounding box.
  // The ordinary disclosures remain the source of selection for touch and keyboard.
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function hit(event) {
    const rect = surface.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2);
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObject(model, true);
    for (const { object } of hits) {
      let place;
      let node = object;
      while (node && node.visible) {
        if (places.has(node.name)) place = places.get(node.name);
        node = node.parent;
      }
      if (!node) return place;
    }
  }

  const pose = new THREE.Quaternion();
  const rotation = new THREE.Matrix4();
  const view = new THREE.Matrix4();
  const bounds = new THREE.Box2();
  const center = new THREE.Vector3();
  const offset = new THREE.Vector3();
  let framed;
  // Orthographic projection is affine. Measure the actual roof, fins and supports
  // along the two screen axes. Reuse their silhouette through translations and zoom.
  function measure(object) {
    if (object === framed && 1 - Math.abs(pose.dot(camera.quaternion)) < 1e-9) return;
    framed = object;
    pose.copy(camera.quaternion);
    rotation.makeRotationFromQuaternion(pose).transpose();
    bounds.makeEmpty();
    // The campus sits at 0.93 with a low podium under Geisel. Frame the
    // building above grade, or the pier above the water, excluding buried piles.
    const floor = object.name === "ScrippsPier" ? 0 : object.name === "Geisel" ? 1 : 0.91;
    object.traverseVisible((node) => {
      const p = node.geometry?.attributes.position;
      if (!p) return;
      const m = view.multiplyMatrices(rotation, node.matrixWorld).elements;
      const h = node.matrixWorld.elements;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (h[1] * x + h[5] * y + h[9] * z + h[13] < floor) continue;
        const u = m[0] * x + m[4] * y + m[8] * z + m[12];
        const v = m[1] * x + m[5] * y + m[9] * z + m[13];
        bounds.min.x = Math.min(bounds.min.x, u);
        bounds.min.y = Math.min(bounds.min.y, v);
        bounds.max.x = Math.max(bounds.max.x, u);
        bounds.max.y = Math.max(bounds.max.y, v);
      }
    });
  }

  const origin = new THREE.Vector3();
  let lastPlace;
  let traveling = false;
  let lastWidth, lastHeight;
  const reset = () => {
    const open = guide.querySelector("details[open]");
    if (open) open.open = false;
  };
  return {
    reset,
    pick(event) {
      const row = hit(event)?.row;
      const open = row && !row.open;
      reset();
      if (open) row.open = true;
    },
    frame(dt) {
      const place = places.get(host.dataset.selectedPlace);
      if (lastPlace !== place) {
        lastPlace = place;
        traveling = true;
      }
      // Orbit has its own easing. Following it a second time lets the selected
      // building drift out of frame on fast drags. Ease only between places.
      if (!place && !traveling) return;
      let zoom = 1;
      const width = camera.right - camera.left,
        height = camera.top - camera.bottom;
      const follow = dt == null || !traveling ? 1 : 1 - Math.exp(-7 * dt);
      if (!place && !marker.hidden) marker.hidden = true;
      center.set(0, 0, 0);
      if (place) {
        // A still camera can keep drawing the ocean without rewriting the
        // projected frame or remeasuring the same building on every sea tick.
        if (!traveling && !marker.hidden && width === lastWidth && height === lastHeight && 1 - Math.abs(pose.dot(camera.quaternion)) < 1e-9) {
          camera.position.add(offset);
          return;
        }
        lastWidth = width;
        lastHeight = height;
        measure(place.object);
        if (bounds.isEmpty()) {
          marker.hidden = true;
          return;
        }
        if (marker.hidden) marker.hidden = false;
        const { min, max } = bounds;
        origin.copy(target).applyMatrix4(rotation);
        center.set((min.x + max.x) / 2 - origin.x, (min.y + max.y) / 2 - origin.y, 0).applyQuaternion(pose);
        zoom = Math.min(4.25, (width * 0.66) / (max.x - min.x), (height * 0.64) / (max.y - min.y));
      }
      offset.lerp(center, follow);
      if (offset.distanceToSquared(center) < 0.000001) offset.copy(center);
      camera.position.add(offset);
      if (camera.zoom !== zoom) {
        camera.zoom += (zoom - camera.zoom) * follow;
        if (Math.abs(camera.zoom - zoom) < 0.0005) camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      traveling = !offset.equals(center) || camera.zoom !== zoom;
      if (!place) return;
      // The frame tracks the same view through a change of place, including during a drag.
      origin.copy(target).add(offset).applyMatrix4(rotation);
      const { min, max } = bounds;
      const sx = (100 * camera.zoom) / width,
        sy = (100 * camera.zoom) / height;
      marker.style.left = (50 + (min.x - origin.x) * sx).toFixed(2) + "%";
      marker.style.top = (50 - (max.y - origin.y) * sy).toFixed(2) + "%";
      marker.style.width = ((max.x - min.x) * sx).toFixed(2) + "%";
      marker.style.height = ((max.y - min.y) * sy).toFixed(2) + "%";
    },
  };
}
