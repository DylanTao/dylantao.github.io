// A soft change of picture: the frame on the canvas is held in a plain 2D copy laid over it, the
// change is made beneath, and the copy fades out while the new picture draws. One GPU copy per
// change and no shader work, so it serves every drawn look and every late model alike. A drawn
// look dissolves over a drifting camera (the held frame only lags it for 0.4 s); late detail waits
// for the view to be nearly still, since a held frame over a moving view would ghost.
//
// The fade is a Web Animation on opacity, so the compositor keeps it moving while the page's own
// thread is busy drawing the new look's first frames.

// How far the picture may move, in pixels a frame, and still count as nearly still.
const STILL_PIXELS = 0.75;
// Check for sibling uploads while measuring stillness. A failed or slow
// texture must never keep the other rooms waiting through an entire fade.
const GROUP_WAIT_MS = 400;

export function createSceneDissolve({ canvas, getCamera, requestFrame, frameCount, isReduced }) {
  let overlay = null,
    context = null,
    animation = null,
    fadingUntil = 0,
    heldFrame = 0,
    releaseOnDraw = null;
  const queue = [],
    // Changes waiting for the next drawn frame (after).
    waiting = [];
  let flushing = false;
  let revealGeneration = 0;

  function ensureOverlay() {
    if (overlay?.isConnected) return overlay;
    overlay = document.createElement("canvas");
    overlay.className = "home-world-dissolve";
    overlay.setAttribute("aria-hidden", "true");
    // Shown and hidden through its own display: the page's `canvas { display: block }` outranks the
    // hidden attribute, and a hidden copy left on top would freeze the picture.
    overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;";
    canvas.after(overlay);
    context = overlay.getContext("2d", { alpha: true });
    return overlay;
  }

  // Copies the canvas as it was drawn this frame. Must run in the same frame as the draw.
  function hold() {
    const target = ensureOverlay();
    if (!context || !canvas.width || !canvas.height) return false;
    if (target.width !== canvas.width) target.width = canvas.width;
    if (target.height !== canvas.height) target.height = canvas.height;
    context.clearRect(0, 0, target.width, target.height);
    try {
      context.drawImage(canvas, 0, 0);
    } catch {
      return false;
    }
    animation?.cancel();
    animation = null;
    heldFrame++;
    target.style.display = "block";
    return true;
  }

  function fade(milliseconds) {
    animation?.cancel();
    fadingUntil = performance.now() + milliseconds;
    animation = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: milliseconds, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    const mine = animation;
    mine.finished
      .then(() => {
        if (animation !== mine) return;
        overlay.style.display = "none";
        animation.cancel();
        animation = null;
      })
      .catch(() => {});
  }

  // The held frame stays fully on until the scene has drawn `settle` frames after the change, so
  // a new look's first frames (an exposure not yet metered, a driver still finishing its programs)
  // happen under it and the fade only ever shows settled pictures.
  function fadeAfterFrames(milliseconds, settle, onFade, handoff) {
    const frame = heldFrame;
    const begin = () => {
      if (frame !== heldFrame) return onFade?.();
      if (!handoff) {
        fade(milliseconds);
        onFade?.();
        return;
      }
      // The browser captures the held picture with the old page. Release it in the
      // transition update, before the browser captures the new page and house.
      const uncover = () => {
        if (frame !== heldFrame) return;
        overlay.style.display = "none";
        fadingUntil = 0;
      };
      onFade((restoring = false) => {
        if (frame !== heldFrame) return;
        // A reversal has just restored the old drawing settings. Its pixels
        // won't be back in the WebGL canvas until the next actual draw.
        if (restoring) releaseOnDraw = uncover;
        else uncover();
      });
    };
    if (settle <= 0) return begin();
    fadingUntil = performance.now() + 1500 + milliseconds;
    const started = performance.now();
    let seen = 0,
      last = frameCount();
    const tick = () => {
      const now = frameCount();
      if (now !== last) seen++;
      last = now;
      if (seen >= settle || performance.now() - started > 1500) return begin();
      requestFrame();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // The next frame the scene draws: `change` runs right after it, with that frame held over the
  // canvas, and the hold fades over `milliseconds`. Without a drawn frame within about a quarter
  // second (the scene is off screen or holding still), the change is made at once. `onFade` runs
  // as the fade begins (at once when there is none).
  function after(change, { milliseconds = 420, settle = 0, onFade = null, handoff = false } = {}) {
    if (isReduced()) {
      change();
      onFade?.();
      requestFrame();
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      const entry = { change, milliseconds, settle, onFade, handoff, resolve };
      waiting.push(entry);
      requestFrame();
      // Without a drawn frame for about a quarter second, the change is made at once.
      let tries = 0;
      const giveUp = () => {
        if (!waiting.includes(entry)) return;
        if (++tries <= 15) {
          requestFrame();
          requestAnimationFrame(giveUp);
          return;
        }
        waiting.splice(waiting.indexOf(entry), 1);
        change();
        onFade?.();
        requestFrame();
        resolve(false);
      };
      requestAnimationFrame(giveUp);
    });
  }

  // Called by the scene in the same task as each frame it draws to the canvas, while that frame
  // is still in the drawing buffer (a later callback may find it already shown and cleared).
  function frameDrawn() {
    if (releaseOnDraw) {
      releaseOnDraw();
      releaseOnDraw = null;
    }
    if (!waiting.length) return;
    const list = waiting.splice(0);
    const held = hold();
    for (const { change, milliseconds, settle, onFade, handoff, resolve } of list) {
      change();
      if (held) fadeAfterFrames(milliseconds, settle, onFade, handoff);
      else onFade?.();
      resolve(held);
    }
    requestFrame();
  }

  // Pixels the picture moved between two camera poses, roughly: turning by the view's angle, and
  // moving by the distance over the depth of what is looked at.
  const pose = (camera) => ({
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    fov: camera.isPerspectiveCamera ? camera.fov : 50,
    zoom: camera.zoom || 1,
  });
  function moved(from, camera) {
    const height = canvas.clientHeight || canvas.height || 1;
    const perRadian = height / ((from.fov * Math.PI) / 180);
    const turn = from.quaternion.angleTo(camera.quaternion);
    const travel = from.position.distanceTo(camera.position) / Math.max(4, camera.position.length() * 0.25);
    return (turn + travel) * perRadian + Math.abs((camera.zoom || 1) - from.zoom) * height;
  }

  // Late detail: queued reveals run together, under one dissolve, once the view is nearly still.
  // A view that keeps moving past `patience` gets them without a dissolve.
  function reveal(change, { milliseconds = 750, patience = 1500, groupReady } = {}) {
    return new Promise((resolve) => {
      queue.push(() => {
        change();
        resolve();
      });
      if (!flushing) flush(milliseconds, patience, groupReady);
    });
  }
  function runQueued() {
    const list = queue.splice(0);
    for (const run of list) run();
  }
  // A guided visit has already held the frame. A reveal may be waiting
  // for stillness or for a draw. Leave camera changes and handoffs alone.
  function finishReveals() {
    if (!queue.length) return;
    revealGeneration++;
    flushing = false;
    const index = waiting.findIndex((entry) => entry.change === runQueued);
    if (index !== -1) waiting.splice(index, 1)[0].resolve(false);
    runQueued();
  }
  function flush(milliseconds, patience, groupReady) {
    const generation = revealGeneration;
    flushing = true;
    if (isReduced()) {
      runQueued();
      requestFrame();
      flushing = false;
      return;
    }
    const started = performance.now();
    let last = pose(getCamera()),
      lastAt = started,
      frames = 0;
    const check = (now) => {
      if (generation !== revealGeneration) return;
      const camera = getCamera();
      const elapsed = Math.max(1, now - lastAt);
      const speed = (moved(last, camera) * 16.7) / elapsed;
      last = pose(camera);
      lastAt = now;
      frames++;
      const busy = now < fadingUntil;
      const gathering = groupReady && now - started < GROUP_WAIT_MS && !groupReady();
      if (frames >= 2 && !busy && speed <= STILL_PIXELS && !gathering) {
        after(runQueued, { milliseconds }).then(() => {
          if (generation !== revealGeneration) return;
          flushing = false;
          if (queue.length) flush(milliseconds, patience);
        });
        return;
      }
      if (now - started > patience && !busy) {
        runQueued();
        requestFrame();
        flushing = false;
        return;
      }
      requestFrame();
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }

  return {
    after,
    frameDrawn,
    reveal,
    finishReveals,
    get fading() {
      return performance.now() < fadingUntil;
    },
    dispose() {
      revealGeneration++;
      heldFrame++;
      releaseOnDraw = null;
      animation?.cancel();
      overlay?.remove();
      queue.length = 0;
      for (const entry of waiting.splice(0)) {
        if (entry.handoff) entry.onFade();
        entry.resolve(false);
      }
    },
  };
}
