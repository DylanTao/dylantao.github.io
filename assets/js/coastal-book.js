import { createChapterRail } from "./chapter-rail.mjs?v=20261212-book";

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
  const drawing = document.querySelector("#drawing");
  const leave = document.querySelector("[data-leave]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 850px), (max-height: 620px)");
  const pageNumber = (n) => String(n).padStart(2, "0");
  const entries = [...book.querySelectorAll(".entry")];
  const last = spreads.length - 1;
  // A printed sheet is always a pair. On a phone, visit each half separately,
  // except the title/contents and the continuous architectural section.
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
    copy.removeAttribute("id");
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
  function show(index, facing = false, animate = true) {
    if (index < 0 || index > last) return;
    cancel();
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
    for (const img of active.querySelectorAll("img")) img.loading = "eager";
    previous.disabled = firstPage;
    next.disabled = finalPage;
    const number = index * 2 + Number(right);
    controls.querySelector(".pages").textContent = single ? pageNumber(number) : pageNumber(number) + " / " + pageNumber(number + 1);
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
      if (changed) turn(old, current, forward);
    }
  }
  function stepBy(delta) {
    if (split(at) && delta > 0 !== right) show(at, !right);
    else show(at + delta, delta < 0);
  }
  function openAddress(hash, animate) {
    const index = spreads.findIndex((s) => "#" + s.id === hash || "#" + s.children[1].id === hash);
    show(Math.max(0, index), hash.endsWith("-facing"), animate);
  }
  document.documentElement.classList.add("bound");
  controls.hidden = print.hidden = false;
  openAddress(location.hash, false);
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    const step = e.target.closest("[data-step]");
    const link = e.target.closest('a[href^="#"]');
    if (step) stepBy(Number(step.dataset.step));
    if (link) {
      e.preventDefault();
      openAddress(link.hash, true);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (drawing.open || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    if (e.key === "Escape" && document.fullscreenElement) return;
    if (e.key === "ArrowLeft") stepBy(-1);
    else if (e.key === "ArrowRight") stepBy(1);
    else if (e.key === "End") show(last, true);
    else if (e.key === "Home" || e.key === "Escape") show(0);
    else return;
    e.preventDefault();
  });
  // Use the same drawing as the printed leaf. In particular the two visible
  // halves of the section open a single, uncut SVG with its original labels.
  if (drawing.showModal) {
    const paper = drawing.querySelector(".drawing-paper");
    const detail = drawing.querySelector("[data-detail]");
    const size = (enlarge) => {
      paper.classList.toggle("detail", enlarge);
      detail.textContent = enlarge ? "Fit" : "Enlarge";
      paper.scrollTo((paper.scrollWidth - paper.clientWidth) / 2, (paper.scrollHeight - paper.clientHeight) / 2);
    };
    for (const figure of book.querySelectorAll("#stair figure, #plans figure, #section figure")) {
      const spread = figure.closest(".spread");
      const source = spread.classList.contains("panorama") ? spread.querySelector("img") : figure.querySelector("img");
      const title = figure.querySelector("figcaption")?.textContent || figure.closest(".leaf").querySelector("h3").textContent;
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "inspect";
      trigger.setAttribute("aria-label", "Enlarge " + title);
      trigger.setAttribute("aria-haspopup", "dialog");
      if (figure.hasAttribute("aria-hidden")) trigger.tabIndex = -1;
      trigger.addEventListener("click", () => {
        cancel();
        const img = source.cloneNode();
        img.loading = "eager";
        paper.replaceChildren(img);
        drawing.querySelector("#drawing-title").textContent = title;
        drawing.showModal();
        size(narrow.matches);
      });
      figure.append(trigger);
    }
    detail.addEventListener("click", () => {
      size(!paper.classList.contains("detail"));
      paper.focus();
    });
    drawing.querySelector("[data-dismiss]").addEventListener("click", () => drawing.close());
    drawing.addEventListener("close", () => paper.replaceChildren());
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
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2 && !getSelection()?.toString()) stepBy(Math.sign(-dx));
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
  window.addEventListener("hashchange", () => openAddress(location.hash, false));
  window.addEventListener("beforeprint", preparePrint);
  matchMedia("print").addEventListener("change", (event) => {
    if (event.matches) preparePrint();
  });
  narrow.addEventListener("change", () => openAddress(location.hash, false));
  reduce.addEventListener("change", cancel);
})();
