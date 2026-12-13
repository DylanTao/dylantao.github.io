// Project decks (2026-10-18). The site experiments nest: the website revamp holds the 3D home and the
// other experiments, the 3D home holds the Graphics Lab, and the lab holds its experiments. Each
// parent is a deck on the projects index. Opening one turns its card into a banner at the top of the
// level and fans its children out of it; the cards of the level above fold into the trail, which
// names every level and walks back up. Escape goes up one level, focus follows the reader, and
// #deck/<slug> keeps the state shareable (an inline script in _pages/projects.md applies it before
// the first paint). Without a hash, the stage's default deck (the website revamp) starts open on
// wide screens, and every deck's face names what it holds.
//
// Motion: one clock per change on the site's springs (site-motion.mjs): the opened card travels to
// the banner on the layout spring and grows out of its old footprint. Its level is dealt out of the
// stack (2026-12-09): the cards wait in a pile where the deck lay, the first on top, and leave one after
// another for their places, whole the whole way, settling with the playful spring's bounce; the cards
// the deck's hand showed leave from the hand. Closing gathers them back into the stack the other way
// round. Cards beside an opened deck fold toward the trail. An interrupted change continues from where
// everything is. Reduced motion changes level at once.

const KEYFRAMES = 30;
// How many cards of a level are dealt from the stack; the rest, mostly below the fold, fade in after them.
const DEALT = 12;

// #deck/<slug> -> slug, or null.
export function parseDeckHash(hash) {
  const match = /^#deck\/([a-z0-9-]+)$/.exec(hash || "");
  return match ? match[1] : null;
}

// The path from the outermost deck to `slug`, given each deck's parent slug (null at the top).
// Unknown slugs and cycles give an empty path.
export function deckPath(slug, parentOf) {
  const path = [];
  const seen = new Set();
  let current = slug;
  while (current) {
    if (seen.has(current) || !parentOf.has(current)) return [];
    seen.add(current);
    path.unshift(current);
    current = parentOf.get(current);
  }
  return path;
}

// The level the page starts on: a shared #deck/<slug> link wins; otherwise the stage's default deck opens when its
// media query matches (the website revamp on wide screens, 2026-10-19); otherwise every deck starts closed.
export function startPath(hash, parentOf, { defaultSlug = null, defaultMatches = false } = {}) {
  const shared = parseDeckHash(hash);
  if (shared && parentOf.has(shared)) return deckPath(shared, parentOf);
  if (defaultSlug && defaultMatches && parentOf.has(defaultSlug)) return deckPath(defaultSlug, parentOf);
  return [];
}

// Which decks a change opens and closes.
export function deckChange(from, to) {
  let shared = 0;
  while (shared < from.length && shared < to.length && from[shared] === to[shared]) shared += 1;
  return { closing: from.slice(shared).reverse(), opening: to.slice(shared), depthChange: to.length - from.length };
}

// The angle each child starts at, fanned like a hand of cards around the deck: at most 14 degrees
// either way, wider for more cards.
export function fanAngles(count, spread = 5) {
  if (count <= 1) return count === 1 ? [0] : [];
  const middle = (count - 1) / 2;
  const step = Math.min(spread, 28 / (count - 1));
  return Array.from({ length: count }, (_, i) => +((i - middle) * step).toFixed(2));
}

// Keyframes for a card flying out of a deck to its place: it starts at offset (x0, y0), scaled by s0
// and turned by r0 degrees, fades in during the first quarter, travels on `travel` (with a stretch
// as it speeds up and a squash as it slows, area kept) and settles its size on `bounce`, whose
// overshoot is the small bounce at the end. Springs are site-motion.mjs objects; the last frame is
// exactly at rest.
export function fanFrames(travel, bounce, { x0 = 0, y0 = 0, s0 = 1, r0 = 0, squash = 0.035, fade = true } = {}, count = KEYFRAMES) {
  const seconds = travel.duration / 1000;
  const distance = Math.hypot(x0, y0);
  const ax = distance > 0.5 ? -x0 / distance : 1;
  const ay = distance > 0.5 ? -y0 / distance : 0;
  const angle = (Math.atan2(ay, ax) * 180) / Math.PI;
  const omega = (2 * Math.PI) / travel.period;
  const reference = Math.max(1, omega * omega * Math.max(distance, 1));
  const amplitude = squash * Math.min(1, distance / 240);
  // The bounce spring runs on the same clock, compressed so it settles with the travel.
  const bounceScale = bounce.seconds / seconds;
  const frames = [];
  for (let i = 0; i <= count; i++) {
    const p = i / count;
    if (i === count) {
      frames.push({ offset: 1, transform: "translate(0px, 0px) rotate(0deg) scale(1)", opacity: 1 });
      break;
    }
    const t = seconds * p;
    const h = 1e-4;
    const [x, vx] = travel.state(x0, 0, t);
    const [y, vy] = travel.state(y0, 0, t);
    const [, vxh] = travel.state(x0, 0, t + h);
    const [, vyh] = travel.state(y0, 0, t + h);
    const along = ((vxh - vx) / h) * ax + ((vyh - vy) / h) * ay;
    const ramp = Math.min(1, t / 0.08);
    const k = amplitude ? Math.max(-1, Math.min(1, along / reference)) * amplitude * ramp * ramp * (3 - 2 * ramp) : 0;
    const r = travel.state(r0, 0, t)[0];
    const s = 1 + bounce.state(s0 - 1, 0, t * bounceScale)[0];
    const stretch = 1 + k;
    frames.push({
      offset: p,
      transform:
        `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) ` +
        `rotate(${angle.toFixed(1)}deg) scale(${(s * stretch).toFixed(4)}, ${(s / stretch).toFixed(4)}) rotate(${(-angle).toFixed(1)}deg)`,
      opacity: fade ? Math.min(1, p * 4) : 1,
    });
  }
  return frames;
}

// The deal (2026-12-09: Sirui could not tell a deck was a stack once he opened it). Opening a deck deals its
// cards out of the stack one after another, and closing gathers them back the other way round. Each card's
// delay and its place in the pile (z, the first card on top), the whole deal inside `budget` ms however many
// cards the level holds. Reversed, the last card goes first and the first card is the last back on top.
export function dealSchedule(count, { stagger = 45, budget = 420, reverse = false } = {}) {
  if (count <= 0) return [];
  const step = count > 1 ? Math.min(stagger, budget / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => ({ delay: Math.round((reverse ? count - 1 - i : i) * step), z: count - i }));
}

// Keyframes for a card gathered back into its stack: from rest toward offset (x1, y1) on `travel`, changing to
// scale s1, whole until it is nearly there; it fades only in the last 30% of the time, as it slips into the stack.
export function gatherFrames(travel, { x1 = 0, y1 = 0, s1 = 1 } = {}, count = 18) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const p = i / count;
    const e = i === count ? 1 : travel.ease(p);
    return {
      offset: p,
      transform: `translate(${(x1 * e).toFixed(2)}px, ${(y1 * e).toFixed(2)}px) scale(${(1 + (s1 - 1) * e).toFixed(4)})`,
      opacity: p <= 0.7 ? 1 : +Math.max(0, 1 - (p - 0.7) / 0.3).toFixed(3),
    };
  });
}

// Keyframes for a card leaving: from rest toward offset (x1, y1), shrinking to s1 and turning to r1,
// fading out on the way, eased by `travel` (a site-motion spring).
export function foldFrames(travel, { x1 = 0, y1 = 0, s1 = 0.4, r1 = 0 } = {}, count = 18) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const p = i / count;
    const e = travel.ease(p);
    return {
      offset: p,
      transform: `translate(${(x1 * e).toFixed(2)}px, ${(y1 * e).toFixed(2)}px) rotate(${(r1 * e).toFixed(2)}deg) scale(${(1 + (s1 - 1) * e).toFixed(4)})`,
      opacity: +(1 - Math.min(1, e * 1.15)).toFixed(3),
    };
  });
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const stage = document.querySelector("[data-project-deck-stage]");
  if (stage) boot(stage);
}

function boot(stage) {
  const root = document.documentElement;
  const decks = Array.from(stage.querySelectorAll("[data-project-deck]"));
  if (!decks.length) return;
  const trail = stage.querySelector("[data-project-deck-trail]");
  const trailList = trail?.querySelector("ol");
  const status = document.querySelector("[data-project-card-status]");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phone = window.matchMedia("(max-width: 767px)");
  const bySlug = new Map(decks.map((deck) => [deck.dataset.projectDeck, deck]));
  const parentDeck = (element) => element.parentElement?.closest("[data-project-deck]") || null;
  const parentOf = new Map(decks.map((deck) => [deck.dataset.projectDeck, parentDeck(deck)?.dataset.projectDeck || null]));
  const childrenOf = (deck) => deck.querySelector(":scope > [data-project-deck-children]");
  const surfaceOf = (deck) => deck.querySelector(":scope > .card");
  const titleOf = (deck) => surfaceOf(deck)?.querySelector(".card-title")?.textContent.trim() || "Projects";
  const rootLabel = stage.querySelector("#site-experiments-title")?.textContent.trim() || "Site experiments";
  const following = () => {
    const out = [];
    for (let node = stage.nextElementSibling; node; node = node.nextElementSibling) out.push(node);
    return out;
  };

  let path = (root.getAttribute("data-project-deck-path") || "").split("/").filter((slug) => bySlug.has(slug));
  let run = null;

  const springs = () => {
    const motion = window.SiteMotion;
    if (reduce.matches || !motion?.spring || !("animate" in Element.prototype)) return null;
    return {
      layout: motion.spring("layout"),
      gentle: motion.spring("gentle"),
      playful: motion.spring("playful"),
      confident: motion.spring("confident"),
    };
  };

  // Pictures inside a closed deck load lazily. A reader who points at, presses or focuses a deck is
  // about to open it, and the top deck is the one most often opened, so their pictures start loading
  // early (the top deck's once the page is idle) and the cards fan out with their pictures in place.
  const warm = (deck) => {
    const container = childrenOf(deck);
    if (!container || container.dataset.warm) return;
    container.dataset.warm = "1";
    container.querySelectorAll("img[loading='lazy']").forEach((image) => {
      if (image.closest("[data-project-deck-children]") === container) image.loading = "eager";
    });
  };

  // Cards that appear with a level never wait for the scroll reveal; they arrive with the deck.
  // common.js may add its reveal class after this runs, so mark every card, revealed or not yet.
  const markRevealed = (container) => {
    container?.querySelectorAll(".card, .lab-card").forEach((card) => card.classList.add("site-visible", "site-revealed"));
  };

  const compactLabels = new Map([
    ["", "All"],
    ["website-revamp", "Portfolio"],
    ["homepage-desk-scene", "3D home"],
    ["graphics-lab", "Lab"],
  ]);
  const labelCrumb = (element, item) => {
    const full = document.createElement("span");
    full.className = "project-trail-full";
    full.textContent = item.label;
    const compact = document.createElement("span");
    compact.className = "project-trail-short";
    compact.textContent = compactLabels.get(item.slug) || item.label;
    element.title = item.label;
    element.append(full, compact);
  };

  const renderTrail = (next) => {
    if (!trail || !trailList) return;
    trail.hidden = next.length === 0;
    const items = [{ slug: "", label: rootLabel }].concat(next.map((slug) => ({ slug, label: titleOf(bySlug.get(slug)) })));
    trailList.replaceChildren(
      ...items.map((item, index) => {
        const li = document.createElement("li");
        if (index === items.length - 1) {
          li.setAttribute("aria-current", "location");
          const span = document.createElement("span");
          labelCrumb(span, item);
          li.append(span);
        } else {
          const button = document.createElement("button");
          button.type = "button";
          button.setAttribute("data-project-deck-crumb", item.slug);
          labelCrumb(button, item);
          li.append(button);
        }
        return li;
      })
    );
  };

  const applyState = (next) => {
    decks.forEach((deck) => {
      const slug = deck.dataset.projectDeck;
      const index = next.indexOf(slug);
      const open = index >= 0;
      const current = open && index === next.length - 1;
      deck.classList.toggle("is-open", open);
      deck.classList.toggle("is-current", current);
      deck.setAttribute("data-project-deck-state", open ? "open" : "closed");
      const container = childrenOf(deck);
      if (container) {
        if (open) container.removeAttribute("hidden");
        else container.setAttribute("hidden", "until-found");
      }
      const trigger = surfaceOf(deck)?.querySelector("[data-project-deck-trigger]");
      trigger?.setAttribute("aria-expanded", open ? "true" : "false");
      const panel = surfaceOf(deck)?.querySelector("[data-project-card-panel]");
      if (panel) panel.hidden = !current;
    });
    stage.querySelectorAll(".is-folded").forEach((element) => element.classList.remove("is-folded"));
    next.forEach((slug) => {
      const deck = bySlug.get(slug);
      Array.from(deck.parentElement.children).forEach((sibling) => {
        if (sibling !== deck) sibling.classList.add("is-folded");
      });
    });
    if (next.length) root.setAttribute("data-project-deck-path", next.join("/"));
    else root.removeAttribute("data-project-deck-path");
    stage.classList.toggle("has-open-deck", next.length > 0);
    renderTrail(next);
    path = next;
    if (next.length) markRevealed(childrenOf(bySlug.get(next.at(-1))));
    syncRow();
  };

  // The close button sits at the top of the banner's copy, where the stack icon was: beside the
  // picture on wide screens, just below it on a phone. Read with the other rects, written after.
  const bannerBodyTop = () => {
    const current = path.length ? surfaceOf(bySlug.get(path.at(-1))) : null;
    const body = current?.querySelector(".project-card-body");
    return current && body ? { surface: current, top: body.offsetTop } : null;
  };
  const placeClose = (placement) => placement?.surface.style.setProperty("--project-card-body-top", `${placement.top}px`);

  // Everything a change might move: every card and experiment in the stage, the banner surfaces, and
  // the sections after the stage. Rects are measured with any running animation still applied, so an
  // interrupted change continues from what the reader sees.
  // Visible without forcing layout of a closed level: getClientRects() lays out a hidden="until-found"
  // subtree to answer, which made every measurement pay for the levels nobody could see.
  const visible = (element) =>
    !element.closest("[hidden], .is-folded") && (element.checkVisibility ? element.checkVisibility() : element.getClientRects().length > 0);
  const tracked = () => [
    ...stage.querySelectorAll("[data-project-card]:not([data-project-deck]), .lab-deck-item"),
    ...decks.map((deck) => surfaceOf(deck)).filter(Boolean),
  ];
  const measure = () => {
    const rects = new Map();
    tracked().forEach((element) => {
      if (visible(element)) rects.set(element, element.getBoundingClientRect());
    });
    following().forEach((element) => rects.set(element, element.getBoundingClientRect()));
    rects.stage = stage.getBoundingClientRect();
    rects.crumbs = new Map();
    trailList
      ?.querySelectorAll("[data-project-deck-crumb]")
      .forEach((button) => rects.crumbs.set(button.getAttribute("data-project-deck-crumb"), button.getBoundingClientRect()));
    const currentCrumb = trailList?.querySelector("[aria-current]");
    rects.currentCrumb = currentCrumb && trail && !trail.hidden ? currentCrumb.getBoundingClientRect() : null;
    rects.trail = trail && !trail.hidden ? trail.getBoundingClientRect() : null;
    rects.banner = bannerBodyTop();
    return rects;
  };
  // Where a level folds to or unfolds from: its crumb, as measured with everything else.
  const crumbRectIn = (rects, slug) => rects.crumbs?.get(slug) || rects.currentCrumb || rects.trail || null;

  const ghostLayer = () => {
    let layer = stage.querySelector(":scope > .project-deck-ghosts");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "project-deck-ghosts";
      layer.setAttribute("aria-hidden", "true");
      stage.append(layer);
    }
    return layer;
  };
  // A visual copy of something that is leaving, left where it was so it can fold away while the real
  // element is already gone from the layout. A banner's surface leaves in a shallow copy of its deck
  // (which carries the deck's styles) without the levels the deck holds.
  // Copies are only pictures: no ids and none of the data hooks scripts and tests use to find cards.
  const sanitize = (clone) => {
    [clone, ...clone.querySelectorAll("*")].forEach((node) => {
      node.removeAttribute("id");
      Array.from(node.attributes).forEach(({ name }) => {
        if (name.startsWith("data-project") || name.startsWith("data-entry") || name === "aria-controls") node.removeAttribute(name);
      });
    });
    clone.setAttribute("inert", "");
    return clone;
  };
  const ghostOf = (element, rect, stageRect, fragment) => {
    let ghost;
    if (element.matches(".card")) {
      ghost = (element.closest("[data-project-card]") || element.parentElement).cloneNode(false);
      ghost.append(element.cloneNode(true));
    } else {
      ghost = element.cloneNode(true);
    }
    sanitize(ghost);
    ghost.classList.add("project-deck-ghost");
    ghost.classList.remove("is-folded");
    Object.assign(ghost.style, {
      left: `${rect.left - stageRect.left}px`,
      top: `${rect.top - stageRect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });
    fragment.append(ghost);
    return ghost;
  };

  // A deck's hand: its sheets shown as cards beside it where its row leaves columns free (_sass/_glass.scss),
  // keyed by the card each stands for. Elsewhere the sheets are only the stack's edges and give no places.
  const shown = (element) => (element.checkVisibility ? element.checkVisibility() : getComputedStyle(element).display !== "none");
  const handOf = (deck) => {
    const hand = new Map();
    deck?.querySelectorAll(":scope > [data-project-deck-sheets] > [data-project-deck-sheet]").forEach((sheet) => {
      if (sheet.firstElementChild && shown(sheet.firstElementChild)) {
        hand.set(sheet.getAttribute("data-project-deck-sheet"), { sheet, rect: sheet.getBoundingClientRect() });
      }
    });
    return hand;
  };
  // The card a sheet stands for: a card of the deck's level by its slug, or the first experiment of a lab group.
  const handCard = (deck, key) => {
    const level = deck ? childrenOf(deck) : null;
    if (!level || !key) return null;
    return (
      level.querySelector(`:scope > .project-card-grid > [data-project-card-slug="${key}"]`) ||
      level.querySelector(`[aria-labelledby="lab-deck-${key}"] .lab-deck-item`)
    );
  };
  // The decks of a level that lie with their hands out, and where each hand lies.
  const handsIn = (deck) => {
    const hands = new Map();
    childrenOf(deck)
      ?.querySelectorAll(":scope > .project-card-grid > [data-project-deck]:not(.is-open)")
      .forEach((child) => {
        const sheets = child.querySelector(":scope > [data-project-deck-sheets]");
        if (sheets && getComputedStyle(sheets).position === "relative") hands.set(child, sheets.getBoundingClientRect());
      });
    return hands;
  };
  const inDocumentOrder = (a, b) => (a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

  // The cards a level deals out, in order. Off screen a card normally skips rendering and stands in at a
  // guessed height (_sass/_glass.scss), which would send it to the wrong place; the ones dealt are drawn in
  // full while the level opens, so where they land is where they stay.
  const dealtCards = (deck) => {
    const level = deck ? childrenOf(deck) : null;
    if (!level) return [];
    return Array.from(level.querySelectorAll(":scope > .project-card-grid > [data-project-card], .lab-deck-item")).slice(0, DEALT);
  };
  const markDealt = (cards) => cards.forEach((card) => card.setAttribute("data-project-deck-dealt", ""));
  const clearDealt = () => stage.querySelectorAll("[data-project-deck-dealt]").forEach((card) => card.removeAttribute("data-project-deck-dealt"));

  const settle = () => {
    if (!run) return;
    const finished = run;
    run = null;
    clearDealt();
    // A follow that already landed ignores this; one cut short leaves the page where it is.
    finished.follow?.cancel();
    finished.animations.forEach((animation) => animation.cancel());
    root.removeAttribute("data-project-deck-moving");
    finished.onSettled?.();
  };

  const center = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

  const animate = (before, after, plan, onSettled) => {
    const motion = springs();
    const current = { animations: [], onSettled };
    run = current;
    if (!motion) {
      placeClose(after.banner);
      if (plan.scrollTop != null) window.scrollTo({ top: plan.scrollTop, behavior: "instant" });
      settle();
      return;
    }
    const { layout, gentle, playful } = motion;
    const stageRect = after.stage;
    const timing = (duration, delay = 0, fill = "backwards") => ({ duration, delay, easing: "linear", fill });
    const opened = plan.openedDeck;
    const closed = plan.closedDeck;
    // Where children fly out of (opening) or back into (closing): the deck's card as it was or will be.
    const deckRectBefore = opened ? before.get(surfaceOf(opened)) : null;
    const deckRectAfter = closed ? after.get(surfaceOf(closed)) : null;

    // 1. Things leaving go as ghosts. Closing a deck gathers its level back into the stack: each card travels
    //    whole to the deck, or to its own place in the deck's hand, and slips in, the last card first. Going
    //    down a level, the cards beside the opened deck fold into the trail.
    const leaving = [...before.keys()].filter((element) => !after.has(element) && stage.contains(element)).sort(inDocumentOrder);
    const parentCrumb = crumbRectIn(after, plan.direction === "down" ? (plan.from.at(-1) ?? "") : "");
    const handPlaces = new Map();
    plan.handAfter?.forEach(({ rect }, key) => {
      const card = handCard(closed, key);
      if (!card) return;
      handPlaces.set(card, rect);
      if (card.matches("[data-project-deck]")) handPlaces.set(surfaceOf(card), rect);
    });
    const gathering = closed && deckRectAfter ? leaving.filter((element) => closed.contains(element)) : [];
    const gatherSchedule = new Map();
    dealSchedule(gathering.length, { reverse: true, budget: 300 }).forEach((slot, index) => gatherSchedule.set(gathering[index], slot));
    const fragment = document.createDocumentFragment();
    const ghosts = [];
    leaving.forEach((element, index) => {
      const rect = before.get(element);
      if (!rect?.width || !rect.height) return;
      ghosts.push({ ghost: ghostOf(element, rect, stageRect, fragment), rect, element, index, gather: gatherSchedule.get(element) });
    });
    // Everything that reads layout is done; from here on the change only writes.
    root.setAttribute("data-project-deck-moving", "");
    placeClose(after.banner);
    if (ghosts.length) ghostLayer().append(fragment);
    ghosts.forEach(({ ghost, rect, element, index, gather }) => {
      const from = center(rect);
      let animation;
      if (gather) {
        const target = handPlaces.get(element) || deckRectAfter;
        const to = center(target);
        const s1 = Math.max(0.2, Math.min(1, target.width / rect.width));
        ghost.style.zIndex = String(gather.z);
        animation = ghost.animate(gatherFrames(layout, { x1: to.x - from.x, y1: to.y - from.y, s1 }), timing(layout.duration, gather.delay, "both"));
      } else {
        const to = parentCrumb ? center(parentCrumb) : { x: from.x, y: from.y - 40 };
        const scale = parentCrumb ? Math.max(0.12, Math.min(0.5, parentCrumb.width / rect.width)) : 0.6;
        const frames = foldFrames(gentle, { x1: to.x - from.x, y1: to.y - from.y, s1: scale });
        animation = ghost.animate(frames, timing(gentle.duration * 0.7, Math.min(index, 8) * 14, "both"));
      }
      animation.finished.finally(() => ghost.remove());
    });
    // The closed deck's own sheets wait for what comes back to them: its edges show once its face has landed,
    // and each card of its hand as its own card arrives.
    const closedSheets = closed && deckRectAfter ? closed.querySelector(":scope > [data-project-deck-sheets]") : null;
    if (closedSheets && plan.handAfter?.size) {
      plan.handAfter.forEach(({ sheet }, key) => {
        const card = handCard(closed, key);
        const slot = card && (gatherSchedule.get(card) || gatherSchedule.get(surfaceOf(card)));
        if (!slot) return;
        const end = slot.delay + layout.duration;
        const frames = [{ opacity: 0 }, { opacity: 0, offset: (slot.delay + layout.duration * 0.72) / end }, { opacity: 1 }];
        current.animations.push(sheet.animate(frames, timing(end)));
      });
    } else if (closedSheets) {
      current.animations.push(closedSheets.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], timing(layout.duration)));
    }

    // 2. Things staying glide from where they were, with the squash of the shared springs.
    const SiteMotion = window.SiteMotion;
    after.forEach((rect, element) => {
      const old = before.get(element);
      if (!old) return;
      if (element.matches(".card")) return; // banner surfaces are handled in step 3
      const dx = old.left - rect.left;
      const dy = old.top - rect.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const frames = SiteMotion.flightFrames(layout, {
        x0: dx,
        y0: dy,
        squash: element.closest(".projects") && stage.contains(element) ? 0.03 : 0,
      }).map((transform) => ({ transform }));
      current.animations.push(element.animate(frames, timing(layout.duration)));
    });

    // 3. The deck that opens travels to the banner and grows out of its old footprint; a deck that
    //    closes shrinks back into its place in the grid.
    decks.forEach((deck) => {
      const surface = surfaceOf(deck);
      const old = before.get(surface);
      const rect = after.get(surface);
      if (!surface || !rect) return;
      if (!old) {
        // A banner coming back out of the trail unfolds from its crumb.
        const crumb = crumbRectIn(before, deck.dataset.projectDeck);
        if (!crumb || plan.direction !== "up") return;
        const from = center(crumb);
        const to = center(rect);
        const frames = fanFrames(layout, playful, {
          x0: from.x - to.x,
          y0: from.y - to.y,
          s0: Math.max(0.15, Math.min(0.6, crumb.width / rect.width)),
          r0: 0,
          squash: 0.02,
        });
        current.animations.push(surface.animate(frames, timing(layout.duration)));
        // Its stack shows once its face is back on it (the closed deck's own is timed in step 1).
        const sheets = deck !== closed && !deck.classList.contains("is-open") ? deck.querySelector(":scope > [data-project-deck-sheets]") : null;
        if (sheets) current.animations.push(sheets.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], timing(layout.duration)));
        return;
      }
      const from = center(old);
      const to = center(rect);
      const dx = from.x - to.x;
      const dy = from.y - to.y;
      const reshaped = Math.abs(rect.width - old.width) > 2 || Math.abs(rect.height - old.height) > 2;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && !reshaped) return;
      const remaining = SiteMotion.springSamples(layout, 1, 0, layout.duration, KEYFRAMES);
      if (!reshaped) {
        const frames = remaining.map((k) => ({ transform: `translate(${(dx * k).toFixed(2)}px, ${(dy * k).toFixed(2)}px)` }));
        current.animations.push(surface.animate(frames, timing(layout.duration)));
        return;
      }
      const scale = Math.max(0.2, Math.min(3, old.width / rect.width));
      const frames = remaining.map((k, i) => ({
        offset: i / KEYFRAMES,
        transform: `translate(${(dx * k).toFixed(2)}px, ${(dy * k).toFixed(2)}px) scale(${(1 + (scale - 1) * k).toFixed(4)})`,
        opacity: Math.min(1, (1 - k) * 2.4),
      }));
      current.animations.push(surface.animate(frames, { ...timing(layout.duration), composite: "replace" }));
      const face = plan.faces?.get(deck);
      if (face) {
        Object.assign(face.style, {
          left: `${old.left - stageRect.left}px`,
          top: `${old.top - stageRect.top}px`,
          width: `${old.width}px`,
          height: `${old.height}px`,
        });
        ghostLayer().append(face);
        // Opening, the old face keeps its size while it fades (2026-12-09): grown with the banner, its words
        // swelled into a blur three times their size over everything else. Closing, the banner's copy shrinks.
        const back = scale < 1 ? 1 : 1 / scale;
        const fade = remaining.map((k, i) => ({
          offset: i / KEYFRAMES,
          transform: `translate(${(-dx * (1 - k)).toFixed(2)}px, ${(-dy * (1 - k)).toFixed(2)}px) scale(${(1 + (back - 1) * (1 - k)).toFixed(4)})`,
          opacity: Math.max(0, 1 - (1 - k) * 2.2),
        }));
        const animation = face.animate(fade, { duration: layout.duration, easing: "linear", fill: "both" });
        animation.finished.finally(() => face.remove());
      }
    });

    // 4. Things arriving. Opening a deck deals its level out of the stack: the cards wait in a pile where the
    //    deck lay, the first card on top, and leave one after another for their places, whole the whole way;
    //    the cards its hand showed leave from the hand. On a phone the level is one row, so the pile sits at
    //    the row's first place and the cards deal along it. A deck in the level comes with its stack (the
    //    article moves, not only its face), and a hand of its own slides out from under its face once it has
    //    landed. Anything else that appears (a level coming back from the trail) unfolds from the trail.
    const arrivingRects = new Map();
    after.forEach((rect, element) => {
      if (before.has(element) || !stage.contains(element)) return;
      if (!element.matches(".card")) {
        arrivingRects.set(element, rect);
        return;
      }
      // A deck that was open before comes back out of its crumb (step 3).
      const deck = element.parentElement;
      if (deck?.matches("[data-project-deck]") && !deck.classList.contains("is-open") && !plan.from.includes(deck.dataset.projectDeck)) {
        arrivingRects.set(deck, rect);
      }
    });
    const arriving = [...arrivingRects.keys()].sort(inDocumentOrder);
    if (opened && deckRectBefore && plan.direction === "down") {
      const handFrom = new Map();
      plan.handBefore?.forEach(({ rect }, key) => {
        const card = handCard(opened, key);
        if (card) handFrom.set(card, rect);
      });
      const row = phone.matches ? childrenOf(opened)?.querySelector(":scope > .project-card-grid") : null;
      const firstInRow = row ? arriving.find((element) => element.parentElement === row) : null;
      const pile = firstInRow ? arrivingRects.get(firstInRow) : deckRectBefore;
      const dealt = new Set(plan.dealt);
      const dealing = arriving.filter((element) => dealt.has(element));
      const schedule = dealSchedule(dealing.length);
      // Let the neighbouring cards start folding before the first one comes out.
      // The banner and scroll still start on the press.
      const lead = ghosts.length ? Math.min(120, gentle.duration * 0.28) : 0;
      // The cards after the deal appear in their places once it is done.
      const fadeAt = lead + (schedule.at(-1)?.delay || 0) + layout.duration * 0.5;
      arriving
        .filter((element) => !dealt.has(element))
        .forEach((element) => current.animations.push(element.animate([{ opacity: 0 }, { opacity: 1 }], timing(220, fadeAt))));
      dealing.forEach((element, index) => {
        const rect = arrivingRects.get(element);
        if (!rect?.width || !rect.height) return;
        const from = handFrom.get(element) || pile;
        const s0 = from === pile ? Math.min(1, pile.width / rect.width) * 0.96 : Math.max(0.3, Math.min(1.3, from.width / rect.width));
        const o = center(from);
        const c = center(rect);
        const { delay, z } = schedule[index];
        const frames = fanFrames(layout, playful, { x0: o.x - c.x, y0: o.y - c.y, s0, squash: 0.02, fade: false }).map((frame) => ({
          ...frame,
          zIndex: String(z),
        }));
        current.animations.push(element.animate(frames, timing(layout.duration, lead + delay)));
        const hand = plan.childHands?.get(element);
        const sheets = hand ? element.querySelector(":scope > [data-project-deck-sheets]") : null;
        if (sheets) {
          const dx = c.x - (hand.left + hand.width / 2);
          const dy = c.y - (hand.top + hand.height / 2);
          const slide = SiteMotion.springSamples(layout, 1, 0, layout.duration, KEYFRAMES).map((k) => ({
            transform: `translate(${(dx * k).toFixed(2)}px, ${(dy * k).toFixed(2)}px)`,
          }));
          current.animations.push(sheets.animate(slide, timing(layout.duration, lead + delay + layout.duration * 0.45)));
        }
      });
    } else {
      const crumb = crumbRectIn(after, plan.to.at(-1) ?? "");
      const origin = crumb ? center(crumb) : null;
      if (origin) {
        const rects = arriving.map((element) => arrivingRects.get(element));
        const delays = SiteMotion.rippleDelays(rects.map(center), origin, { speed: 7, maxDelay: 140 });
        arriving.forEach((element, index) => {
          const rect = rects[index];
          if (!rect?.width || !rect.height) return;
          const c = center(rect);
          const frames = fanFrames(layout, playful, { x0: origin.x - c.x, y0: origin.y - c.y, s0: 0.35, squash: 0 });
          current.animations.push(element.animate(frames, timing(layout.duration, delays[index])));
        });
      }
    }

    // The banner and its words are one surface; no delayed reveal gates the story.
    // 6. A new crumb slides in beside the others.
    const lastCrumb = trailList?.lastElementChild;
    if (lastCrumb && plan.direction === "down") {
      current.animations.push(
        lastCrumb.animate(
          [
            { transform: "translateX(-10px)", opacity: 0 },
            { transform: "translateX(0)", opacity: 1 },
          ],
          { duration: 360, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" }
        )
      );
    }

    // The one scroll rides the same clock (site-motion.mjs scrollFollow), timed by an empty animation
    // on the stage: once the change settles, the page has arrived too.
    if (plan.scrollTop != null && window.SiteMotion?.scrollFollow) {
      current.follow = window.SiteMotion.scrollFollow(layout, stage, { top: plan.scrollTop, speed: plan.scrollSpeed || 0 });
      current.animations.push(current.follow.animation);
    }

    if (!current.animations.length) {
      settle();
      return;
    }
    Promise.allSettled(current.animations.map((animation) => animation.finished)).then(() => {
      if (run === current) settle();
    });
  };

  // At most one scroll per change: when the new level starts above the view (or low in it), the page
  // brings its start, the trail, under the navigation bar; back at the top level, the stage. Read in
  // the new layout before anything moves. The trail is sticky, so its own place is read from the
  // level that follows it.
  const deckRoot = stage.querySelector(":scope > .project-deck-root");
  const restingTop = (plan) => {
    const navBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom || 0;
    const margin = phone.matches ? 10 : 18;
    const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    // On the way back the point of interest is the stack that just received the cards.
    // Its parent can be several screens tall. Keep the same target as keyboard focus.
    if (plan.direction === "up" && plan.closedDeck && !plan.openedDeck) {
      const face = surfaceOf(plan.closedDeck);
      const rect = face.getBoundingClientRect();
      const sticky =
        trail && !trail.hidden ? Math.max(navBottom, parseFloat(getComputedStyle(trail).top) || 0) + trail.getBoundingClientRect().height : navBottom;
      const start = sticky + margin;
      const end = window.innerHeight - margin;
      if (rect.top >= start && rect.bottom <= end) return null;
      const title = face.querySelector(".card-title").getBoundingClientRect();
      const delta =
        rect.height <= end - start ? Math.min(rect.top - start, Math.max(0, rect.bottom - end)) : Math.max(rect.top - start, title.bottom - end);
      return Math.min(limit, Math.max(0, window.scrollY + delta));
    }
    let top = stage.getBoundingClientRect().top;
    if (path.length && trail && !trail.hidden && deckRoot) {
      top = deckRoot.getBoundingClientRect().top - trail.getBoundingClientRect().height - (parseFloat(getComputedStyle(trail).marginBottom) || 0);
    }
    // Leave the first row in view when it fits beside the banner.
    const children = plan.openedDeck && childrenOf(plan.openedDeck);
    if (
      top >= navBottom + margin &&
      top <= window.innerHeight * 0.6 &&
      (!children || children.getBoundingClientRect().top <= window.innerHeight - 150)
    )
      return null;
    return Math.min(limit, Math.max(0, window.scrollY + top - navBottom - margin));
  };

  const announce = (text) => {
    if (status) status.textContent = text;
  };

  const go = (next, { focus = "auto", scroll = true, updateHash = true } = {}) => {
    if (next.join("/") === path.join("/")) return;
    const from = path;
    const change = deckChange(from, next);
    const plan = {
      from,
      to: next,
      direction: change.depthChange > 0 ? "down" : "up",
      openedDeck: change.opening.length ? bySlug.get(change.opening.at(-1)) : null,
      closedDeck: change.closing.length ? bySlug.get(change.closing.at(-1)) : null,
    };
    // Close any open preview inside the level first (project-cards.js), without its own motion.
    document.dispatchEvent(new CustomEvent("project-cards:reset"));
    const before = measure();
    // Where the opened deck's hand lay, so its cards can leave from there.
    plan.handBefore = handOf(plan.openedDeck);
    // The faces of the decks that change shape, as they look now, for the morph.
    plan.faces = new Map();
    [plan.openedDeck, plan.closedDeck].forEach((deck) => {
      const surface = deck ? surfaceOf(deck) : null;
      if (!surface || !before.has(surface)) return;
      const face = deck.cloneNode(false);
      face.append(surface.cloneNode(true));
      sanitize(face);
      face.classList.add("project-deck-ghost", "project-deck-face");
      plan.faces.set(deck, face);
    });
    // The page's speed, if the change being cut short was still carrying it.
    plan.scrollSpeed = run?.follow?.speed() || 0;
    settle();
    plan.dealt = plan.direction === "down" && springs() ? dealtCards(plan.openedDeck) : [];
    markDealt(plan.dealt);
    applyState(next);
    const after = measure();
    // Where the closed deck's hand lies now, so its cards can go back to it, and the hands of the decks in the new level.
    plan.handAfter = handOf(plan.closedDeck);
    plan.childHands = plan.direction === "down" ? handsIn(plan.openedDeck) : null;
    plan.scrollTop = scroll ? restingTop(plan) : null;
    animate(before, after, plan, null);
    if (updateHash && window.history?.replaceState) {
      const url = `${window.location.pathname}${window.location.search}${next.length ? `#deck/${next.at(-1)}` : ""}`;
      window.history.replaceState(window.history.state, "", url);
    }
    if (next.length) {
      const deck = bySlug.get(next.at(-1));
      // The Graphics Lab counts its experiments, as its button and its badge do; other decks count what they hold.
      const counted = deck.classList.contains("project-deck--record")
        ? surfaceOf(deck)?.querySelector(".project-deck-count")?.textContent.replace(/\s+/g, " ").trim()
        : "";
      announce(`${titleOf(deck)} opened, ${counted || `${deck.dataset.projectDeckSize} inside`}.`);
    } else {
      announce(`Back to ${rootLabel.toLowerCase()}.`);
    }
    // Focus: down a level, the banner's title; up a level, the deck the reader came out of. Focus waits
    // for the next frame, when style and layout are already up to date, instead of forcing both again
    // in the middle of the change.
    window.requestAnimationFrame(() => {
      if (focus !== "none") {
        if (plan.direction === "down" && plan.openedDeck) {
          const heading = surfaceOf(plan.openedDeck)?.querySelector(".card-title");
          if (heading) {
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
          }
        } else if (plan.closedDeck) {
          surfaceOf(plan.closedDeck)?.querySelector("[data-project-deck-trigger]")?.focus({ preventScroll: true });
        }
      }
    });
  };

  // Phones show a level's cards as one scroll-snapped row (_sass/_glass.scss); its count follows the
  // card most in view.
  let rowObserver = null;
  function syncRow() {
    rowObserver?.disconnect();
    rowObserver = null;
    if (!phone.matches || !path.length || !("IntersectionObserver" in window)) return;
    const container = childrenOf(bySlug.get(path.at(-1)));
    const row = container?.querySelector(":scope > .project-card-grid");
    const position = container?.querySelector("[data-project-deck-position]");
    if (!row || !position) return;
    const cards = Array.from(row.children).filter((child) => child.matches("[data-project-card]"));
    const ratios = new Map();
    rowObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => ratios.set(entry.target, entry.intersectionRatio));
        let best = cards[0];
        cards.forEach((card) => {
          if ((ratios.get(card) || 0) > (ratios.get(best) || 0)) best = card;
        });
        position.textContent = String(cards.indexOf(best) + 1);
      },
      { root: row, threshold: [0, 0.25, 0.5, 0.75, 1] }
    );
    cards.forEach((card) => rowObserver.observe(card));
  }
  phone.addEventListener("change", syncRow);

  // Wiring.
  decks.forEach((deck) => {
    const surface = surfaceOf(deck);
    const slug = deck.dataset.projectDeck;
    // Short screens keep the project story available without putting the entire
    // deck below it. Without this enhancement the story stays in the document.
    const story = surface?.querySelector("[data-project-card-story]");
    if (story) {
      const notes = document.createElement("button");
      notes.type = "button";
      notes.className = "project-deck-notes";
      story.id ||= `deck-story-${slug}`;
      notes.setAttribute("aria-controls", story.id);
      notes.setAttribute("aria-expanded", "false");
      notes.textContent = "Project notes";
      notes.addEventListener("click", () => {
        notes.setAttribute("aria-expanded", String(notes.getAttribute("aria-expanded") !== "true"));
      });
      story.before(notes);
    }
    surface?.querySelector("[data-project-deck-trigger]")?.addEventListener("click", () => {
      const index = path.indexOf(slug);
      if (index >= 0) go(path.slice(0, index), { focus: "auto" });
      else go(deckPath(slug, parentOf));
    });
    surface?.querySelector("[data-project-deck-close]")?.addEventListener("click", () => {
      const index = path.indexOf(slug);
      go(index >= 0 ? path.slice(0, index) : path);
    });
    // A hand beside the deck is part of the stack: pressing it opens the deck too (the face's button is the
    // one keyboard and screen readers use; the hand is hidden from them).
    deck.querySelector(":scope > [data-project-deck-sheets]")?.addEventListener("click", () => {
      if (!path.includes(slug)) go(deckPath(slug, parentOf));
    });
    deck.addEventListener("pointerenter", () => warm(deck), { once: true });
    deck.addEventListener("focusin", () => warm(deck), { once: true });
    deck.addEventListener("pointerdown", () => warm(deck), { once: true });
    // Find in page reaches a card inside a closed deck: open the path to it so the match can show.
    childrenOf(deck)?.addEventListener("beforematch", () => {
      go(deckPath(slug, parentOf), { focus: "none", scroll: false });
    });
  });
  trail?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-project-deck-crumb]") : null;
    if (!button) return;
    const slug = button.getAttribute("data-project-deck-crumb");
    go(slug ? deckPath(slug, parentOf) : []);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !path.length || event.defaultPrevented) return;
    // An open preview closes first (project-cards.js handles that Escape).
    if (document.querySelector(".projects .project-card.is-expanded:not([data-project-deck])")) return;
    if (document.querySelector("ninja-keys[opened], .theme-menu:not([hidden])")) return;
    go(path.slice(0, -1));
  });
  window.addEventListener("hashchange", () => {
    const slug = parseDeckHash(window.location.hash);
    if (slug && bySlug.has(slug)) go(deckPath(slug, parentOf), { updateHash: false });
  });

  // Start from the state the inline script applied (the hash, or the default deck on a wide screen), with no motion.
  const defaultSlug = stage.getAttribute("data-project-deck-default");
  const defaultMedia = stage.getAttribute("data-project-deck-default-media");
  const start = startPath(window.location.hash, parentOf, {
    defaultSlug,
    defaultMatches: Boolean(defaultMedia && window.matchMedia(defaultMedia).matches),
  });
  path = [];
  applyState(start);
  placeClose(bannerBodyTop());
  // The inline script in _pages/projects.md already brought a shared level into view; only a shared level
  // opened some other way (a restored page) is scrolled here. The default deck opens where it stands.
  if (start.length && parseDeckHash(window.location.hash) && !root.hasAttribute("data-project-deck-scrolled")) {
    window.requestAnimationFrame(() => {
      const anchor = trail && !trail.hidden ? trail : stage;
      const navBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom || 0;
      const top = anchor.getBoundingClientRect().top;
      if (top < navBottom || top > window.innerHeight * 0.75) window.scrollBy({ top: top - navBottom - 18, behavior: "instant" });
    });
  }

  const warmTopLevel = () => decks.filter((deck) => !parentDeck(deck)).forEach(warm);
  const idle = window.requestIdleCallback || ((callback) => window.setTimeout(callback, 400));
  if (document.readyState === "complete") idle(warmTopLevel, { timeout: 2500 });
  else window.addEventListener("load", () => idle(warmTopLevel, { timeout: 2500 }), { once: true });

  window.SiteDecks = { go: (slug) => go(slug ? deckPath(slug, parentOf) : []), path: () => path.slice() };
}
