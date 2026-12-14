import { createChapterRail } from "./chapter-rail.mjs?v=20261212-book";

// The page is a complete, printable set of spreads before the reader starts.
(() => {
  const book = document.querySelector("#folio");
  if (!book) return;
  const spreads = [...book.querySelectorAll(".spread")];
  const controls = document.querySelector(".controls");
  const previous = controls.querySelector('[data-step="-1"]');
  const next = controls.querySelector('[data-step="1"]');
  const fullscreen = document.querySelectorAll("[data-full]");
  const print = document.querySelector("[data-print]");
  const drawing = document.querySelector("#drawing");
  const leave = document.querySelector("[data-leave]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 850px), (max-height: 620px)");
  const pageNumber = (n) => String(n).padStart(2, "0");
  const entries = [...book.querySelectorAll(".entry")];
  const jump = controls.querySelector(".jump");
  const last = spreads.length - 1;
  // A printed sheet is always a pair. On a phone, visit each half separately,
  // except the title/contents and the continuous drawings.
  const split = (index) => narrow.matches && index > 0 && !spreads[index].classList.contains("panorama");
  let at = 0,
    right = false,
    turning = null,
    touch = null;
  const rail = createChapterRail({
    watch: book,
    mount: document.querySelector("[data-thumb-index]"),
    sections: spreads.map((target, i) => ({
      id: target.id,
      target,
      title: i ? entries[i - 1].firstElementChild.textContent : "Title and contents",
    })),
    compactQuery: "not all",
    activeIndex: () => at,
  });
  const indexOpen = () => !!rail.nav.showPopover && rail.nav.matches(":popover-open");
  if (!rail.nav.showPopover) {
    jump.disabled = true;
    rail.nav.hidden = true;
  }
  rail.nav.querySelectorAll(".chapter-rail-link").forEach((link, index) => {
    link.dataset.folio = pageNumber(Math.max(1, index * 2));
  });
  rail.nav.addEventListener("toggle", (event) => {
    if (event.newState === "open") rail.nav.querySelector("[aria-current]")?.focus();
  });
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
  let pull = null;
  const cancel = () => {
    pull = null;
    turning?.remove();
    turning = null;
  };
  function leaf(original, left, moving) {
    const copy = original.children[left ? 0 : 1].cloneNode(true);
    copy.removeAttribute("id");
    copy.classList.add(left ? "left" : "right");
    if (moving) copy.classList.add("moving");
    for (const el of copy.querySelectorAll("[id]")) el.removeAttribute("id");
    return copy;
  }
  // Treat the sheet as narrow, joined strips. Their angles follow the spine
  // with a slight delay towards the fore edge. Both sides share each hinge.
  // Precompute the arc once so layout is out of the animation loop.
  const duration = 680;
  function turn(old, current, forward, preview = false) {
    if (reduce.matches || !book.animate) return;
    if (narrow.matches) {
      current.animate(
        [
          { opacity: 0.72, transform: `translateX(${forward ? 12 : -12}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 210, easing: "ease-out" }
      );
      return;
    }
    const width = book.getBoundingClientRect().width / 2;
    const layer = document.createElement("div");
    layer.className = "turn";
    layer.setAttribute("aria-hidden", "true");
    layer.inert = true;
    layer.append(leaf(old, forward, false));
    // During a pull the destination is still hidden. Reveal only the page
    // under the lifted sheet. The address changes when the reader lets go.
    if (preview) layer.append(leaf(current, !forward, false));
    const count = navigator.deviceMemory <= 4 ? 4 : 8;
    const direction = forward ? 1 : -1;
    const stripWidth = width / count;
    const options = { duration, easing: preview ? "linear" : "cubic-bezier(.33,.05,.23,1)", fill: "both" };
    const frames = Array.from({ length: count }, () => [[], []]);
    for (let frame = 0; frame <= 32; frame++) {
      const t = frame / 32;
      let x = 0,
        z = 0;
      for (let band = 0; band < count; band++) {
        const u = (band + 0.5) / count;
        const angle = Math.PI * t + (0.5 - u) * 0.83 * Math.sin(Math.PI * t);
        for (const back of [0, 1]) {
          const rotate = -direction * angle + Math.PI * back;
          frames[band][back].push({
            transform: `translate3d(${x}px,0,${z}px) rotateY(${rotate}rad)`,
          });
        }
        x += direction * stripWidth * Math.cos(angle);
        z += stripWidth * Math.sin(angle);
      }
    }
    const strips = [];
    for (let band = 0; band < count; band++) {
      for (const back of [0, 1]) {
        const left = back ? forward : !forward;
        const edge = left ? "right" : "left";
        const holder = document.createElement("div");
        holder.className = "strip " + edge;
        holder.style.width = stripWidth + (band === count - 1 ? 0 : 0.65) + "px";
        const page = leaf(back ? current : old, left, true);
        page.style.width = width + "px";
        page.style[edge] = -band * stripWidth + "px";
        holder.append(page);
        layer.append(holder);
        strips.push([holder, frames[band][back]]);
      }
    }
    const shadow = document.createElement("div");
    shadow.className = "shadow";
    layer.append(shadow);
    book.append(layer);
    turning = layer;
    const animations = strips.map(([strip, keys]) => strip.animate(keys, options));
    const finish = shadow.animate(
      [
        { opacity: 0, transform: `translateX(${direction * 50}%)` },
        { opacity: 1, transform: "translateX(0)" },
        { opacity: 0, transform: `translateX(${-direction * 50}%)` },
      ],
      options
    );
    finish.onfinish = () => {
      if (turning === layer) cancel();
    };
    return [...animations, finish];
  }
  function show(index, facing = false, animate = true, finishing = false) {
    if (index < 0 || index > last) return;
    if (!finishing) cancel();
    const old = spreads[at],
      current = spreads[index];
    const single = split(index);
    const second = single && facing;
    const firstPage = index === 0;
    const finalPage = index === last && (!single || second);
    const moveFocus =
      old.contains(document.activeElement) ||
      rail.nav.contains(document.activeElement) ||
      (document.activeElement === next && finalPage) ||
      (document.activeElement === previous && firstPage);
    const forward = index > at || (index === at && second);
    const changed = index !== at || second !== right;
    at = index;
    right = second;
    spreads.forEach((s) => {
      s.hidden = s !== current;
    });
    current.dataset.page = single ? (right ? "right" : "left") : "both";
    const active = single ? current.children[Number(right)] : current;
    const title = active.querySelector("h1,h2,h3");
    if (indexOpen()) rail.nav.hidePopover();
    for (const img of active.querySelectorAll("img")) img.loading = "eager";
    // Warm just the next leaf. A fast turn should already have something to reveal.
    if (!navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType || "")) {
      const upcoming = single && !second ? current.children[1] : spreads[index + 1];
      const first = upcoming?.querySelector("img");
      if (first) {
        first.fetchPriority = "low";
        first.loading = "eager";
      }
    }
    previous.disabled = firstPage;
    next.disabled = finalPage;
    const number = index * 2 + Number(right);
    const pages = firstPage ? "01" : single ? pageNumber(number) : pageNumber(number) + "–" + pageNumber(number + 1);
    jump.querySelector(".pages").textContent = pages + " / " + pageNumber(last * 2 + 1);
    jump.setAttribute("aria-label", "Jump to a spread, page " + pages);
    previous.title = single && second ? "Previous page" : index > 1 ? entries[index - 2].firstElementChild.textContent : "Contents";
    next.title = single && !second ? "Next page" : entries[index]?.firstElementChild.textContent || "End of book";
    controls.querySelector(".announcement").textContent =
      (single ? `Page ${number}.` : `Spread ${index + 1} of ${spreads.length}.`) + " " + title.innerText;
    rail.update();
    if (animate && (changed || moveFocus)) {
      history.replaceState(null, "", "#" + (right ? active.id : current.id));
      if (moveFocus) {
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      if (changed && !finishing) turn(old, current, forward);
    }
  }
  function stepBy(delta) {
    if (split(at) && delta > 0 !== right) show(at, !right);
    else show(at + delta, delta < 0);
  }
  // Both outside arrows are also handles. Scrub one physical turn with the
  // pointer, then either settle it or return it to the original page.
  for (const edge of [previous, next]) {
    let suppressClick = false;
    const delta = Number(edge.dataset.step);
    edge.addEventListener("pointerdown", (event) => {
      suppressClick = false;
      if (event.button || !event.isPrimary || narrow.matches || edge.disabled) return;
      cancel();
      edge.setPointerCapture(event.pointerId);
      pull = { edge, x: event.clientX, width: book.clientWidth, progress: 0 };
    });
    edge.addEventListener("pointermove", (event) => {
      if (pull?.edge !== edge || !edge.hasPointerCapture(event.pointerId)) return;
      const distance = (pull.x - event.clientX) * delta;
      if (!suppressClick && Math.abs(distance) < 7) return;
      suppressClick = true;
      pull.progress = Math.min(0.995, Math.max(0, distance / pull.width));
      if (!pull.animations && pull.progress > 0 && !reduce.matches && book.animate) {
        pull.animations = turn(spreads[at], spreads[at + delta], delta > 0, true);
        for (const animation of pull.animations) animation.pause();
      }
      // A hinge travels in an arc. Convert horizontal travel back to an
      // angle so the edge follows the pointer at both ends of the turn.
      const time = (Math.acos(1 - 2 * pull.progress) / Math.PI) * duration;
      for (const animation of pull.animations || []) animation.currentTime = time;
    });
    edge.addEventListener("pointerup", () => {
      if (pull?.edge !== edge) return;
      const { progress, animations } = pull;
      pull = null;
      if (!progress) return cancel();
      const commit = progress >= 0.18;
      if (commit) show(at + delta, false, true, !!animations);
      for (const animation of animations || []) {
        animation.playbackRate = commit ? 1.35 : -1.6;
        animation.play();
      }
    });
    edge.addEventListener("lostpointercapture", () => {
      if (pull?.edge === edge) cancel();
    });
    edge.addEventListener("click", (event) => {
      if (suppressClick && event.detail) event.preventDefault();
    });
  }
  function openAddress(hash, animate) {
    const index = spreads.findIndex((s) => "#" + s.id === hash || "#" + s.children[1].id === hash);
    show(Math.max(0, index), hash.endsWith("-facing"), animate);
  }
  document.documentElement.classList.add("bound");
  controls.hidden = print.hidden = false;
  openAddress(location.hash, false);
  document.addEventListener("click", (e) => {
    if (drawing.open || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    const step = e.target.closest("[data-step]");
    const link = e.target.closest('a[href^="#"]');
    if (step) stepBy(Number(step.dataset.step));
    if (link) {
      e.preventDefault();
      openAddress(link.hash, true);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (drawing.open || indexOpen() || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    if (e.key === "Escape" && document.fullscreenElement) return;
    if (e.key === "ArrowLeft") stepBy(-1);
    else if (e.key === "ArrowRight") stepBy(1);
    else if (e.key === "End") show(last, true);
    else if (e.key === "Home" || e.key === "Escape") show(0);
    else return;
    e.preventDefault();
  });
  // Keep a plate in the book. The figure's real asset is also the zoom source.
  if (drawing.showModal) {
    const paper = drawing.querySelector(".drawing-paper");
    const detail = drawing.querySelector("[data-detail]");
    let opener, drag, moved;
    function size(enlarge, point) {
      const img = paper.querySelector("img");
      if (!img) return;
      const before = img.getBoundingClientRect();
      const fx = point ? (point.clientX - before.left) / before.width : 0.5;
      const fy = point ? (point.clientY - before.top) / before.height : 0.5;
      paper.classList.toggle("detail", enlarge);
      detail.textContent = enlarge ? "Fit" : "Enlarge";
      detail.setAttribute("aria-pressed", String(enlarge));
      paper.scrollTo(img.offsetWidth * fx - paper.clientWidth / 2, img.offsetHeight * fy - paper.clientHeight / 2);
    }
    for (const figure of book.querySelectorAll(".chapter figure")) {
      const spread = figure.closest(".spread");
      const source = spread.classList.contains("panorama") ? spread.querySelector("img") : figure.querySelector("img");
      const title = source.closest("figure").querySelector("figcaption")?.textContent || figure.closest(".leaf").querySelector("h3").textContent;
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "inspect";
      trigger.setAttribute("aria-label", "View full size · " + title);
      trigger.setAttribute("aria-haspopup", "dialog");
      if (figure.hasAttribute("aria-hidden")) trigger.tabIndex = -1;
      trigger.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10V5h5m4 0h5v5M5 14v5h5m9-5v5h-5"/></svg>';
      trigger.addEventListener("click", () => {
        cancel();
        opener = trigger;
        const img = source.cloneNode();
        img.removeAttribute("srcset");
        img.removeAttribute("sizes");
        drawing.querySelector("[data-save]").href = source.src;
        img.loading = "eager";
        img.draggable = false;
        paper.replaceChildren(img);
        drawing.querySelector("#drawing-title").textContent = title;
        drawing.showModal();
        size(false);
      });
      figure.append(trigger);
    }
    detail.addEventListener("click", () => {
      size(!paper.classList.contains("detail"));
      paper.focus();
    });
    paper.addEventListener("pointerdown", (event) => {
      moved = false;
      if (!paper.classList.contains("detail") || event.pointerType !== "mouse" || event.button) return;
      drag = { x: event.clientX, y: event.clientY, left: paper.scrollLeft, top: paper.scrollTop };
      paper.setPointerCapture(event.pointerId);
    });
    paper.addEventListener("pointermove", (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (Math.hypot(dx, dy) > 4) moved = true;
      if (moved) paper.scrollTo(drag.left - dx, drag.top - dy);
    });
    paper.addEventListener("lostpointercapture", () => {
      drag = null;
    });
    paper.addEventListener("click", (e) => {
      if (moved) return;
      if (e.target === paper && !paper.classList.contains("detail")) drawing.close();
      else size(!paper.classList.contains("detail"), e);
    });
    drawing.querySelector("[data-dismiss]").addEventListener("click", () => drawing.close());
    drawing.addEventListener("close", () => {
      paper.replaceChildren();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
  }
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
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2 && !getSelection()?.toString()) {
        if (e.cancelable) e.preventDefault();
        stepBy(Math.sign(-dx));
      }
    },
    { passive: false }
  );
  // A reader can print straight from a deep link. A hidden spread has no
  // intersection with the viewport, so its lazy images may still be waiting.
  function preparePrint() {
    cancel();
    const plates = [...book.querySelectorAll(".spread img")];
    for (const plate of plates) {
      // A hidden page has no useful responsive width. Print the master.
      plate.removeAttribute("srcset");
      plate.loading = "eager";
    }
    return plates;
  }
  print.addEventListener("click", async () => {
    print.disabled = true;
    print.setAttribute("aria-busy", "true");
    const status = document.querySelector("[data-print-status]");
    const plates = preparePrint();
    let ready = 0;
    status.textContent = "Preparing print…";
    try {
      const results = await Promise.allSettled(
        plates.map(async (plate) => {
          await plate.decode();
          status.textContent = `Preparing print · ${++ready} / ${plates.length}`;
        })
      );
      if (results.some((result) => result.status === "rejected")) {
        status.textContent = "Some pictures could not load. Reload before printing.";
        return;
      }
      status.textContent = "";
      window.print();
    } finally {
      print.disabled = false;
      print.removeAttribute("aria-busy");
    }
  });
  if (document.fullscreenEnabled) {
    for (const control of fullscreen) {
      control.hidden = false;
      control.addEventListener("click", async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {
          control.hidden = true;
        }
      });
    }
    document.addEventListener("fullscreenchange", () => {
      const full = !!document.fullscreenElement;
      for (const control of fullscreen) {
        control.title = full ? "Exit full screen" : "Full screen";
        control.setAttribute("aria-label", control.title);
        control.setAttribute("aria-pressed", String(full));
      }
    });
  }
  window.addEventListener("resize", cancel);
  window.addEventListener("hashchange", () => openAddress(location.hash, false));
  window.addEventListener("beforeprint", preparePrint);
  matchMedia("print").addEventListener("change", (event) => {
    if (event.matches) preparePrint();
  });
  narrow.addEventListener("change", () => openAddress(location.hash, false));
  reduce.addEventListener("change", cancel);
})();
