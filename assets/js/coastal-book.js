// The page is a complete, printable set of spreads before the reader starts.
(() => {
  const book = document.querySelector("#folio");
  if (!book) return;
  const spreads = [...book.querySelectorAll(".spread")];
  const controls = document.querySelector(".controls");
  const previous = controls.querySelector('[data-step="-1"]');
  const next = controls.querySelector('[data-step="1"]');
  const fullscreen = document.querySelector("[data-full]");
  const print = document.querySelector("[data-print]");
  const leave = document.querySelector("[data-leave]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 850px), (max-height: 620px)");
  const pageNumber = (n) => String(n).padStart(2, "0");
  const find = () =>
    Math.max(
      0,
      spreads.findIndex((s) => "#" + s.id === location.hash)
    );
  let at = find(),
    turning = null,
    touch = null;
  if (document.referrer) {
    const from = new URL(document.referrer);
    const label = ["website-revamp", "homepage-desk-scene", "house-in-the-cliff", "graphics-lab"].find((slug) =>
      from.pathname.endsWith("/projects/" + slug + "/")
    );
    if (from.origin === location.origin && label) {
      leave.href = from.pathname;
      leave.querySelector("[data-back-label]").textContent = "Project";
    }
  }
  const cancel = () => {
    turning?.remove();
    turning = null;
  };
  function leaf(original, left, moving) {
    const copy = original.children[left ? 0 : 1].cloneNode(true);
    copy.classList.add(left ? "left" : "right");
    if (moving) copy.classList.add("moving");
    for (const el of copy.querySelectorAll("[id]")) el.removeAttribute("id");
    return copy;
  }
  function turn(old, current, forward) {
    if (reduce.matches || !book.animate) return;
    if (narrow.matches) {
      current.animate(
        [
          { opacity: 0.55, transform: `translateX(${forward ? 10 : -10}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 180, easing: "ease-out" }
      );
      return;
    }
    // The old page stays underneath until the reverse face reaches the binding.
    const layer = document.createElement("div");
    layer.className = "turn";
    layer.setAttribute("aria-hidden", "true");
    layer.inert = true;
    const face = leaf(old, !forward, true),
      back = leaf(current, forward, true);
    layer.append(leaf(old, forward, false), face, back);
    book.append(layer);
    turning = layer;
    const direction = forward ? -1 : 1;
    const options = { duration: 590, easing: "cubic-bezier(.3,.05,.25,1)", fill: "both" };
    face.animate([{ transform: "rotateY(0deg)" }, { transform: `rotateY(${direction * 180}deg)` }], options);
    const finish = back.animate([{ transform: `rotateY(${-direction * 180}deg)` }, { transform: "rotateY(0deg)" }], options);
    finish.onfinish = () => {
      if (turning === layer) cancel();
    };
  }
  function show(index, animate = true) {
    if (index < 0 || index >= spreads.length) return;
    cancel();
    const old = spreads[at],
      current = spreads[index];
    const moveFocus =
      old.contains(document.activeElement) ||
      (document.activeElement === next && index === spreads.length - 1) ||
      (document.activeElement === previous && index === 0);
    spreads.forEach((s) => {
      s.hidden = s !== current;
    });
    for (const img of current.querySelectorAll("img")) img.loading = "eager";
    previous.disabled = index === 0;
    next.disabled = index === spreads.length - 1;
    controls.querySelector(".pages").textContent = pageNumber(index * 2) + " / " + pageNumber(index * 2 + 1);
    controls.querySelector(".announcement").textContent = `Spread ${index + 1} of ${spreads.length}. ${current.querySelector("h1,h2").innerText}`;
    if (animate && current !== old) {
      history.replaceState(null, "", "#" + current.id);
      if (moveFocus) {
        const title = current.querySelector("h1,h2");
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      turn(old, current, index > at);
    }
    at = index;
  }
  document.documentElement.classList.add("bound");
  controls.hidden = print.hidden = false;
  show(at, false);
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    const step = e.target.closest("[data-step]");
    const link = e.target.closest('a[href^="#"]');
    if (step) show(at + Number(step.dataset.step));
    if (link) {
      e.preventDefault();
      show(spreads.findIndex((s) => "#" + s.id === link.hash));
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    if (e.key === "Escape" && document.fullscreenElement) return;
    const index = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: spreads.length - 1, Escape: 0 }[e.key];
    if (typeof index === "number") {
      e.preventDefault();
      show(index);
    }
  });
  book.addEventListener(
    "touchstart",
    (e) => {
      touch = e.touches.length === 1 ? e.touches[0] : null;
    },
    { passive: true }
  );
  book.addEventListener("touchcancel", () => {
    touch = null;
  });
  book.addEventListener(
    "touchend",
    (e) => {
      if (!touch || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - touch.clientX;
      const dy = e.changedTouches[0].clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2 && !getSelection()?.toString()) show(at + Math.sign(-dx));
    },
    { passive: true }
  );
  // A reader can print straight from a deep link. A hidden spread has no
  // intersection with the viewport, so its lazy images may still be waiting.
  function preparePrint() {
    cancel();
    const plates = [...book.querySelectorAll(".spread img")];
    for (const plate of plates) plate.loading = "eager";
    return plates;
  }
  print.addEventListener("click", async () => {
    print.disabled = true;
    print.textContent = "Preparing…";
    try {
      await Promise.allSettled(preparePrint().map((plate) => plate.decode()));
      window.print();
    } finally {
      print.disabled = false;
      print.textContent = "Print";
    }
  });
  if (document.fullscreenEnabled) {
    fullscreen.hidden = false;
    fullscreen.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        fullscreen.hidden = true;
      }
    });
    document.addEventListener("fullscreenchange", () => {
      const full = !!document.fullscreenElement;
      fullscreen.textContent = full ? "Exit full screen" : "Full screen";
      fullscreen.setAttribute("aria-pressed", String(full));
    });
  }
  window.addEventListener("hashchange", () => show(find(), false));
  window.addEventListener("beforeprint", preparePrint);
  matchMedia("print").addEventListener("change", (event) => {
    if (event.matches) preparePrint();
  });
  narrow.addEventListener("change", cancel);
  reduce.addEventListener("change", cancel);
})();
