import test from "node:test";
import assert from "node:assert/strict";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { bookGrip, fitReading, holdFieldBook, openFieldBook } from "../assets/js/home-scene/study-book.mjs";
import { createCharacterPerformance, createCharacterMotion } from "../assets/js/home-scene/character-performance.mjs";

const looks = ["realistic", "cosmic", "field-guide", "silkscreen", "pencil", "paint", "thermal"];

function makeBook(id, wrist) {
  const book = new THREE.Group();
  book.userData.grip = bookGrip(id);
  const cover = new THREE.MeshStandardMaterial(),
    pages = cover.clone();
  openFieldBook(
    (g, m, position) => {
      const leaf = new THREE.Mesh(g, m);
      leaf.position.fromArray(position);
      book.add(leaf);
      return leaf;
    },
    cover,
    pages
  );
  wrist.add(book);
  return book;
}

test("both grips and the reader's sightline meet the open guide on all five delivered rigs", async (t) => {
  for (const id of ["ghibli", "lizard", "simpsons", "south-park", "rick-and-morty"]) {
    const { scene, animations } = await loadNativeModel("sirui-" + id + ".glb");
    const clip = animations.find((c) => c.name === "reading");
    const saved = clip.tracks.map((t) => t.values.slice());
    const fit = fitReading(clip, id);
    assert.deepEqual(
      fit.tracks.filter((track, i) => track !== clip.tracks[i]).map((t) => t.name),
      ["Head.quaternion"]
    );
    clip.tracks.forEach((tr, i) => assert.deepEqual(tr.values, saved[i]));
    for (const c of animations) if (c !== clip) assert.equal(fitReading(c, id), c);
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(fit).play();
    const perf = createCharacterPerformance(scene, id),
      vec = () => new THREE.Vector3();
    const hands = ["HandL", "HandR"].map((name) => scene.getObjectByName(name));
    const book = makeBook(id, hands[1]);
    const eyes = ["EyeL", "EyeR"].map((name) => scene.getObjectByName(name));
    const head = scene.getObjectByName("Head");
    const local = new THREE.Matrix4();
    const sample = (time, dt = 0, look = "realistic") => {
      perf.restore();
      mixer.setTime(time);
      perf.update(dt, { active: dt > 0, clip: "reading", look });
      scene.updateMatrixWorld(true);
      holdFieldBook(book, scene.rotation.y);
      book.updateMatrixWorld(true);
      const origin = eyes[0].getWorldPosition(vec()).lerp(eyes[1].getWorldPosition(vec()), 0.5);
      const optical = eyes[0].getWorldDirection(vec());
      const title = book.localToWorld(new THREE.Vector3(-0.16, 0.001, 0.04));
      const normal = new THREE.Vector3(0, 1, 0).transformDirection(book.matrixWorld);
      assert.ok(normal.dot(origin.clone().sub(title).normalize()) > 0.9, id + " sees the paper");
      if (!dt) assert.ok(optical.angleTo(title.sub(origin)) < 0.004, id + " looks at the illustration");
      const ray = new THREE.Ray(origin, optical).applyMatrix4(local.copy(book.matrixWorld).invert());
      const at = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.001), vec());
      assert.ok(at && Math.abs(at.x + 0.16) < 0.144 && Math.abs(at.z) < 0.091, id + " reads inside the spread");
    };
    sample(1.5);
    const pages = book.children.map((o) => {
      o.geometry.computeBoundingBox();
      return { box: o.geometry.boundingBox, inv: o.matrixWorld.clone().invert() };
    });
    const nearest = [Infinity, Infinity],
      p = vec(),
      q = vec();
    scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const skin = o.geometry.attributes.skinIndex;
      for (let i = 0; i < skin.count; i++) {
        if (!/Hand|Finger|Thumb|Palm/.test(o.skeleton.bones[skin.getX(i)].name)) continue;
        o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld);
        const side = p.x > 0 ? 1 : 0;
        for (const { box, inv } of pages) nearest[side] = Math.min(nearest[side], box.distanceToPoint(q.copy(p).applyMatrix4(inv)));
      }
    });
    t.diagnostic(id + " minimum distances in mm " + nearest.map((x) => (x * 1000).toFixed(3)).join(", "));
    for (const gap of nearest) assert.ok(gap > 0 && gap < 0.001, id + " fingertip gap " + gap);
    const arm = hands.map((b) => b.getWorldPosition(vec()));
    for (const look of looks) {
      sample(0);
      for (let i = 0; i < 120; i++) {
        sample(i / 12, 1 / 12, look);
        hands.forEach((b, k) => assert.ok(arm[k].distanceTo(b.getWorldPosition(vec())) < 0.0001, id + " wrist drift"));
      }
    }
    scene.rotation.y = -Math.PI / 2;
    sample(1);
    assert.ok(head.getWorldDirection(vec()).x < -0.6);
  }
});

test("reading follows each drawing, keeps the visitor's place and releases for a contact pose", () => {
  const patterns = new Set();
  for (const look of looks) {
    const m = createCharacterMotion();
    const advance = (dt) => m.advance(dt, { clip: "reading", look });
    const path = [];
    for (let i = 0; i < 120; i++) {
      const { eye, head } = advance(1 / 12);
      assert.ok(Math.abs(eye[0]) <= 0.2 && Math.abs(eye[1]) <= 0.12);
      path.push(head[0] + eye[0]);
    }
    assert.ok(Math.min(...path) < -0.09 && Math.max(...path) > 0.09);
    patterns.add(path.map((v) => v.toFixed(2)).join(" "));
    assert.ok(m.notice(1, 0.25, look));
    assert.equal(advance(0.08).phase, "glance");
    assert.equal(advance(0.5).phase, "acknowledge");
    assert.equal(advance(look === "cosmic" ? 0.5 : 1).phase, "return");
    assert.equal(advance(2).phase, "routine");
    assert.deepEqual(m.advance(0, { clip: "walk", look }).head, [0, 0, 0]);
    assert.deepEqual(m.advance(0, { clip: "reading", active: false, look }).eye, [0, 0]);
    assert.deepEqual(advance(0).eye, [0, 0]);
  }
  assert.equal(patterns.size, 7);
});
