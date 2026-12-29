import { createDuhMotion, clamp } from "./duh-motion.mjs";
import { createDuhPortrait, idleDuhForm } from "./duh-portrait.mjs?v=idle-20261229";
import { clearAt } from "./behaviour.mjs";
import { chooseDuhPerch } from "./duh-viewport.mjs";
import { companion } from "./bridge.mjs";
import { createDuhRig, createDuhPendulum, createDuhGait, walkProfile, DUH_LIMB } from "./duh-limbs.mjs";
import { collectDuhBoxes, findDuhEdges, nearestHold, inkUnder, hangZone, sitZone, DUH_HOLD } from "./duh-edges.mjs";
import { duhLook } from "./duh-looks.mjs";
import { createDuhLife, duhPieceFor, DUH_PIECES, DUH_LIFE_TIMING, glassVisit } from "./duh-life.mjs?v=day-20261229";
import {
  createDuhPlayer,
  blendDuhPoses,
  duhActBounds,
  makeDuhClimb,
  DUH_ACTS,
  DUH_ACTIVITIES,
  DUH_RESTS,
  DUH_HOLD_LOOP,
  GLASS_HELLO,
} from "./duh-acts.mjs?v=sway-20261228";
import { clearDuhBow, duhTravelClip, planDuhTrip, sampleDuhTrip, duhArrival, duhJogLegs, duhSkidStance, DUH_TRAVEL } from "./duh-travel.mjs";

const root = document.documentElement;
const smoothstep = (u) => {
  u = Math.max(0, Math.min(1, u));
  return u * u * (3 - 2 * u);
};
if (!document.querySelector(".duh-companion") && !document.querySelector("[data-ai-profile]") && !location.pathname.startsWith("/ai/")) start();

function start() {
  const model = createDuhMotion(innerWidth, innerHeight),
    s = model.state;
  const el = document.createElement("aside");
  el.className = "duh-companion";
  // Smaller about its feet when it keeps aside.
  el.style.transformOrigin = "48px 76px";
  el.setAttribute("aria-label", "duh, a little company");
  el.innerHTML =
    '<span class="duh-shadow" aria-hidden="true"></span><canvas aria-hidden="true"></canvas><span class="duh-fallback" aria-hidden="true">••</span><button type="button" class="duh-hit" aria-label="Pet duh" aria-describedby="duh-help" aria-keyshortcuts="P R H T ArrowUp ArrowDown ArrowLeft ArrowRight" title="Tap to pet or wake. Drag to play. Hold to let duh sleep. Shift-click to reset."></button><span id="duh-help" class="duh-sr-only">Tap to pet or wake. Drag to play. Hold still for a moment to pause. Shift-click or R resets. P pauses, H greets, T tosses, arrow keys move. Double-tap then tap empty space to move without dragging. Alt Shift D recalls duh anywhere.</span><span class="duh-sr-only duh-status" role="status" aria-live="polite">Here, quietly.</span>';
  el.dataset.visible = "false";
  document.body.append(el);
  const hit = el.querySelector("button"),
    canvas = el.querySelector("canvas"),
    shadow = el.querySelector(".duh-shadow"),
    status = el.querySelector(".duh-status");
  hit.tabIndex = -1;
  const portrait = createDuhPortrait(canvas);
  el.dataset.fallback = String(!portrait);
  // Arms and legs, hanging and sitting on edges, toddling, and the page's look (December 2026).
  const rig = createDuhRig(),
    pendulum = createDuhPendulum(),
    gait = createDuhGait();
  let look = duhLook(root.dataset.artStyle, root.dataset.themeMode);
  // Its own life (December 2026): what it does with its time (duh-life.mjs decides, with the look's
  // temperament), its repertoire (duh-acts.mjs, played by one player), and this page carrying it out.
  const storage = (name) => ({
    get(key) {
      try {
        return window[name].getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window[name].setItem(key, value);
      } catch {
        /* Storage is optional. */
      }
    },
  });
  const life = createDuhLife({ look: root.dataset.artStyle, local: storage("localStorage"), session: storage("sessionStorage") });
  const player = createDuhPlayer();
  let act = null,
    actPose = null,
    lastPose = null,
    blendFrom = null,
    blendAt = 0,
    lifeClock = 0,
    restPose = DUH_RESTS[life.temperament.rest],
    asideSmall = life.aside ? 1 : 0,
    musicPiece = null,
    heard = { key: null, since: 0 },
    musicTimer = 0,
    throwPending = false,
    throwSide = null,
    throwFrom = 0,
    throwY = 0,
    recallDesk = null,
    throwDir = 0,
    actsPlayed = 0,
    asideTry = 0,
    lift = [0, 0];
  const costs = [];
  // Where a frame's time goes (scan, move, choose, life; then the pose, placing the element, the limbs
  // and the painting; other), for the evidence.
  const phases = { scan: 0, move: 0, choose: 0, life: 0, pose: 0, place: 0, limbs: 0, draw: 0, other: 0 };
  let phaseAt = 0,
    worstFrame = { ms: 0 },
    // When a change on the page waiting to be measured was first seen during a piece (frame).
    dirtySince = null;
  const phase = (name) => {
    const t = performance.now();
    phases[name] += t - phaseAt;
    phaseAt = t;
  };
  let hold = null,
    pressedHold = null,
    reachCue = null,
    carryVx = 0,
    edges = [],
    edgeScroll = { x: scrollX, y: scrollY },
    edgeStats = { scans: 0, measured: 0, boxes: 0, edges: 0, ms: 0, barBottom: 0 },
    refusals = [],
    edgesDirty = true,
    breathing = false,
    breathIn = false,
    nextHoldBlink = 0,
    gaitPose = gait.evidence(),
    walkSettling = false,
    wobbleAt = -10,
    seatedUntil = 0,
    getUpAt = -10,
    lastSmudge = null,
    smudges = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(pointer:fine)");
  const viewport = window.visualViewport;
  let view,
    navigationUntil = 0,
    lastScrollX = scrollX,
    lastScrollY = scrollY;
  const navigating = () => performance.now() < navigationUntil;
  function readViewport() {
    const css = getComputedStyle(el);
    const inset = (name) => parseFloat(css.getPropertyValue("--duh-safe-" + name)) || 0;
    view = {
      width: viewport?.width || innerWidth,
      height: viewport?.height || innerHeight,
      left: viewport?.offsetLeft || 0,
      top: viewport?.offsetTop || 0,
      bottom: inset("bottom"),
      insetLeft: inset("left"),
      insetRight: inset("right"),
      insetTop: inset("top"),
    };
    model.setViewport(view);
  }
  readViewport();
  let paused = false,
    disposed = false,
    raf = 0,
    last = 0,
    timer = 0,
    frames = 0,
    layoutScans = 0;
  let pointerId = null,
    holdTimer = 0,
    holdPoint = null,
    initialized = false,
    // A drop is direct manipulation: `placed` marks the landing that follows one, and `parked`
    // keeps a hand-placed duh where it was put when no clear spot is near (until the page scrolls).
    placed = false,
    parked = false,
    placementOwned = false,
    // Where a hand last put it (and the scroll it was put at): the wider resting berth is for the
    // places Duh picks itself, so a spot someone chose holds until the page scrolls or Duh walks off.
    handSpot = false,
    handScrollY = 0,
    // The scroll at its last seat: under reduced motion it stays where a scroll leaves it.
    perchScrollY = 0,
    // Waiting half behind the bottom edge because nothing else on screen was clear (peekPerch): how far
    // it has sunk (0 out, 1 peeking), and until when it stays out because it was called.
    peeking = false,
    compact = null,
    picture = null,
    sink = 0,
    calledUntil = 0,
    navigationPlacement = false,
    groundY = s.y,
    elevation = 0,
    tuck = 0,
    suppressedClick = false,
    inviteArmed = false,
    lastPetAt = -10,
    obstacles = [],
    rules = [],
    // Which element each obstacle came from (for the evidence, and for the berth Duh keeps at rest).
    obstacleLabels = [],
    layoutDirty = true,
    visible = false,
    readingLink = false;
  let gaze = [0, 0],
    cursor = null,
    hugUntil = 0,
    greetTarget = null,
    nextGreeting = 0,
    lastActivity = -10,
    blinkUntil = 0,
    outing = null,
    tilt = 0,
    effort = 0,
    nextWander = 6,
    nextMorph = 5,
    morphUntil = 0,
    formIndex = 0,
    outings = 0,
    // Getting about (duh-travel.mjs): a slide under reduced motion or a pause, the trip just finished
    // (for the wobble and the skid's recoil after it), whether a trip set the tilt, and whether it has
    // come onto this page yet (its first seat is reached by a short entrance, not a pop).
    slide = null,
    arrival = null,
    tripTilt = false,
    arrived = false;
  let parts = [],
    heavy = [],
    pieces = [],
    lastImpact = -10,
    tidyAt = Infinity,
    tidyUntil = 0,
    displaced = [],
    pageContacts = 0,
    repairs = 0;
  const animations = new Set();
  const main = document.querySelector("#main") || document.querySelector("main");
  const desk = document.querySelector("[data-home-desk-scene]");
  const deskStage = desk?.closest("[data-home-artifact-stage]");
  // Duh stays on the reading surface in both homepage modes. The retained
  // 3D robot must not become a second default companion. P's project controller
  // still owns its own playground; duh never drives P's motor state.
  const syncP = () => {
    if (document.querySelector("[data-pip-studio]")) return;
    companion.owner = "page";
    companion.theme = root.dataset.themeMode || "noon";
    companion.reduced = reduced.matches;
    window.dispatchEvent(new Event("pip:change"));
  };
  if (document.querySelector("[data-home-artifact-stage]")) {
    const hint = "On the open desk, drop Duh near the mug or press T to roll through a spill.";
    el.querySelector("#duh-help").append(" " + hint);
    hit.title += " " + hint;
  }
  const still = () => paused || reduced.matches;
  let audibleFlightUntil = 0;
  let dragSoundSpeed = 0,
    launchStrength = 0;
  function gestureSound(kind, speed = 0, material) {
    window.siteSound?.gesture(kind, Math.min(1, speed / 1200), 1.1 * (s.x / view.width - 0.5), material);
  }
  function releaseSound() {
    const speed = Math.hypot(s.vx, s.vy);
    launchStrength = Math.min(1, speed / 1200);
    gestureSound("throw", speed);
    audibleFlightUntil = s.state === "AIRBORNE" ? s.time + 2.5 : 0;
  }
  const interactive = "a,button,input,select,textarea,summary,[role='button'],[contenteditable='true'],[tabindex]:not([tabindex='-1'])";
  // An event's target may be the document itself (a script-made key event) or a text node: only an
  // element can be inside anything.
  const targetIn = (event, selector) => (event.target instanceof Element ? event.target.closest(selector) : null);
  // The La Jolla coast takes keyboard panning on phones and in the Connect miniature, but only gets
  // its tabindex once its scene module mounts (footer-coast/scene.mjs resize()). Treat it as the
  // obstacle it becomes from the first scan, so a duh perched before the coast mounts is never
  // stranded over it (a paused duh would hide there instead of moving).
  const coastKeys = matchMedia("(max-width: 599px)");
  const coastObstacles = () => `[data-miniature] .footer-coast__scene${coastKeys.matches ? ", .footer-coast__scene" : ""}`;
  function request() {
    clearTimeout(timer);
    timer = 0;
    if (!raf && !disposed && !document.hidden && !recallDesk) raf = requestAnimationFrame(frame);
  }
  function notify(message) {
    if (status.textContent !== message) status.textContent = message;
  }
  // Whenever duh can be seen, a press picks it up, wherever it is: over a project card, the 3D
  // home's canvas or a line of text, in flight or mid-jump. Clicks used to fall through to the page
  // whenever duh overlapped content, so a duh stranded on a card or the canvas could not be moved
  // and pressing it opened the card or turned the camera (Zhiqing, October 2026). Clicks pass
  // through only in the states that are not about duh being there: while the page scrolls (duh
  // fades), during a greeting it started, and during the tidy-up gesture.
  function updatePointerPolicy() {
    hit.style.pointerEvents = visible && (s.state === "HELD" || (!navigating() && s.state !== "TIDY" && !greetTarget && !hugUntil)) ? "auto" : "none";
  }
  // Outings duh starts to be polite (approaching a cursor, wandering) give way when the visitor
  // types, selects or points at a control; a trip that carries duh off the page's content does not.
  const yields = () => outing?.kind !== "recover" && outing?.kind !== "journey";
  function restorePieces() {
    for (const a of animations) a.cancel();
    animations.clear();
    readingLink = false;
    for (const p of pieces) {
      p.ghost.remove();
      p.source.style.opacity = p.opacity;
    }
    pieces = [];
    displaced = [];
    tidyAt = Infinity;
    tidyUntil = 0;
  }
  function clearGesture({ keepTrip = false } = {}) {
    if (paw) leaveGlass();
    if (pointerId !== null) gestureSound("rest");
    audibleFlightUntil = 0;
    const id = pointerId;
    pointerId = null;
    clearTimeout(holdTimer);
    holdTimer = 0;
    holdPoint = null;
    // A canceled grab leaves duh where the hand let go of it.
    if (id !== null) placed = placementOwned = true;
    if (id !== null && hit.hasPointerCapture(id)) hit.releasePointerCapture(id);
    model.cancel();
    inviteArmed = false;
    // A trip or a slide stops where it is (never a jump), and the page decides again from there; a
    // scroll lets it go on (its seat is checked again when the scroll ends).
    if (!keepTrip || (outing && outing.kind !== "journey")) {
      if (outing?.kind === "journey" || slide) s.vx = s.vy = s.ax = s.ay = elevation = 0;
      endTrip();
    }
    if (!outing) tilt = 0;
    effort = 0;
    greetTarget = null;
    hugUntil = 0;
    cursor = null;
    restorePieces();
    // A gesture that ends without a move leaves a holding duh holding on.
    if (!hold && pressedHold) hold = pressedHold;
    pressedHold = null;
    reachCue = null;
    if (hold) s.state = hold.kind === "hang" ? "HANG" : "SIT";
    // Whatever it was in the middle of stops too; a music loop picks up again when it is free.
    stopAct(true);
  }
  function applyLook() {
    const previous = look.id;
    look = duhLook(root.dataset.artStyle, root.dataset.themeMode);
    if (look.id !== previous) {
      formIndex = 0;
      // A paused portrait may never get an idle tick to finish its last shape.
      if (morphUntil) {
        portrait?.change("dot", true);
        morphUntil = 0;
      }
    }
    obey(life.setLook(root.dataset.artStyle));
    // A record can keep playing while the look changes. Keep the current beat
    // and adjust only the rate at which we reach the next one.
    if (musicPiece && act?.kind === "loop") player.options.bpm = loopBpm();
    shadow.hidden = look.shadow === false;
    shadow.style.background = look.colour ? "" : `radial-gradient(ellipse, rgb(${look.chalk ? "6,6,6" : "24,24,24"}) 0%, transparent 70%)`;
  }
  const holdOffset = (h) => (h.edge.fixed ? { x: 0, y: 0 } : { x: scrollX - h.scrollX, y: scrollY - h.scrollY });
  function gripPoint(h = hold) {
    const o = holdOffset(h);
    return { x: h.x - o.x, y: h.y - o.y };
  }
  function findHold(x = s.x, y = s.y) {
    return edges.length ? nearestHold(edges, x, y, { offsetY: scrollY - edgeScroll.y }) : null;
  }
  // Hold on to an edge: hang below it by the hands, or sit on it. The body must not cover text,
  // a control or a picture; a last look with hit tests catches what the cached edges cannot.
  function attach(found, how = "drop") {
    const zone = found.kind === "hang" ? hangZone(found.x, found.y) : sitZone(found.x, found.y);
    const reason = inkUnder(document, zone, el);
    if (reason) {
      refusals = [...refusals, { kind: found.kind, x: Math.round(found.x), y: Math.round(found.y), reason, how }].slice(-6);
      return false;
    }
    const vx = s.vx,
      vy = s.vy;
    model.cancel();
    outing = greetTarget = null;
    hugUntil = tilt = 0;
    walkSettling = false;
    seatedUntil = 0;
    hold = {
      kind: found.kind,
      edge: found.edge,
      x: found.x,
      y: found.y,
      scrollX,
      scrollY,
      since: s.time,
      nextAct: s.time + (found.kind === "sit" ? 1.6 : 4) + Math.random() * 2,
      act: null,
      actAt: 0,
      acts: 0,
      side: 1,
      pivot: 0,
      moodUntil: 0,
      shimmy: null,
    };
    s.state = found.kind === "hang" ? "HANG" : "SIT";
    s.mood = "content";
    visible = true;
    parked = placed = false;
    placementOwned = true;
    if (found.kind === "hang") {
      const L = DUH_LIMB.hang;
      pendulum.setLength(L);
      // It grabs with whatever swing it arrives with: a drop from beside the edge starts a swing.
      if (still()) pendulum.set(0, 0);
      else {
        // The carry's last sideways motion carries into the swing, and the catch itself jolts.
        const carried = clamp((vx || carryVx) / L, -4, 4);
        const swing = Math.abs(carried) < 1.1 ? (Math.sign(carried) || (Math.random() < 0.5 ? -1 : 1)) * 1.1 : carried;
        pendulum.set(Math.atan2(s.x - found.x, Math.max(10, s.y - found.y)), swing, 5, clamp(vy * 0.25 + 90, -200, 200));
      }
      const b = pendulum.body(found.x, found.y + 1);
      s.x = b.x;
      s.y = b.y;
    } else {
      s.x = found.x;
      s.y = found.y - 21;
      s.squashV = still() ? 0 : clamp(Math.abs(vy) / 260, 1.2, 3.5);
    }
    if (!still()) gestureSound("land", Math.hypot(vx, vy) + 200, "soft");
    notify(found.kind === "hang" ? "Holding on." : "Sitting on the edge.");
    request();
    return true;
  }
  function letGo({ hop = 0, fall = true } = {}) {
    if (!hold) return;
    hold = null;
    model.cancel();
    s.state = "REST";
    if (fall && !still()) {
      model.toss(clamp(s.vx * 0.5, -300, 300), -hop);
      audibleFlightUntil = s.time + 2.5;
      launchStrength = 0.2;
    } else layoutDirty = true;
    notify("Let go.");
    request();
  }
  // A tap on a holding duh: it swings (or bounces on its seat) and looks at the hand.
  function kickHold(x, y) {
    if (hold.kind === "hang" && !still()) pendulum.kick(x < s.x ? 2.4 : -2.4, 40);
    if (hold.kind === "sit" && !still()) s.squashV = 1.6;
    gaze = [(x - s.x) / 60, (y - s.y) / 60];
    s.mood = "happy";
    hold.moodUntil = s.time + 1.4;
    portrait?.pet(Math.atan2(y - s.y, x - s.x), still());
    gestureSound("pet");
    lastActivity = s.time;
    notify("Pet received.");
    request();
  }
  // After the page reflows, the edge must still be there. Along the top bar duh shuffles hand over
  // hand to the nearest clear spot when text has slid under it; anywhere else it lets go.
  function revalidateHold() {
    const p = gripPoint();
    const same = edges.filter((e) => e.kind === hold.kind && Math.abs(e.y - p.y) < 4 && (e.bar || !hold.edge.bar));
    const here = same.find((e) => p.x >= e.x1 - 14 && p.x <= e.x2 + 14);
    if (here) {
      Object.assign(hold, { edge: here, x: p.x, y: p.y, scrollX, scrollY });
      return;
    }
    const near = same
      .map((e) => ({ e, x: clamp(p.x, e.x1, e.x2) }))
      .filter(({ x }) => hold.edge.bar || Math.abs(x - p.x) < 220)
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (near && hold.kind === "hang" && !still()) Object.assign(hold, { edge: near.e, x: p.x, y: p.y, scrollX, scrollY, shimmy: near.x });
    else if (near && still()) Object.assign(hold, { edge: near.e, x: near.x, y: p.y, scrollX, scrollY });
    else letGo();
  }
  function updateHold(dt) {
    const p = gripPoint();
    const top = hold.edge.bar ? -1 : edgeStats.barBottom + 2;
    if (p.y < top || p.y > innerHeight - (hold.kind === "hang" ? 40 : -20) || p.x < -20 || p.x > innerWidth + 20) {
      letGo();
      return;
    }
    const t = s.time,
      quiet = still();
    if (hold.moodUntil && t > hold.moodUntil) {
      s.mood = "content";
      hold.moodUntil = 0;
    }
    if (hold.shimmy !== null) {
      // Hand over hand along the edge.
      const step = clamp(hold.shimmy - hold.x, -110 * dt, 110 * dt);
      hold.x += step;
      if (Math.abs(hold.shimmy - hold.x) < 0.5) hold.shimmy = null;
    }
    // Now and then something to do: wave, a chin-up, a look about, or let go.
    if (!quiet && !hold.act && hold.shimmy === null && t > hold.nextAct && pointerId === null) {
      const options = hold.kind === "hang" ? ["wave", "chin", "look", ...(hold.acts >= 2 ? ["drop"] : [])] : ["kick", "look", "kick"];
      hold.act = options[Math.floor(Math.random() * options.length)];
      hold.actAt = t;
      hold.acts++;
      hold.side = Math.random() < 0.5 ? -1 : 1;
      if (hold.act === "wave") pendulum.kick(-hold.side * 0.7);
    }
    const length = { wave: 2.4, chin: 1.8, look: 2.2, drop: 0.4, kick: 1.8 }[hold.act] || 1;
    const u = hold.act ? clamp((t - hold.actAt) / length, 0, 1) : 0;
    if (hold.act && u >= 1) {
      const act = hold.act;
      hold.act = null;
      hold.nextAct = t + 5 + Math.random() * 6;
      if (act === "drop") {
        letGo({ hop: 110 });
        return;
      }
    }
    if (hold.act === "look") gaze = [Math.sin(u * Math.PI * 2) * 0.9, -0.15];
    if (hold.act === "chin") gaze = [0, -0.9 * Math.sin(u * Math.PI)];
    if (hold.kind === "hang") {
      // A chin-up shortens the arms; letting go starts with a little pull up (anticipation).
      const L = DUH_LIMB.hang - (hold.act === "chin" ? 15 * Math.sin(Math.PI * u) : hold.act === "drop" ? 7 * Math.sin((Math.PI / 2) * u) : 0);
      pendulum.setLength(L);
      hold.pivot += ((hold.act === "wave" ? -hold.side * 20 : 0) - hold.pivot) * (quiet ? 1 : 1 - Math.exp(-6 * dt));
      pendulum.step(dt, quiet);
      const b = pendulum.body(p.x + hold.pivot, p.y + 1);
      const d = Math.max(dt, 1 / 240);
      s.vx = clamp((b.x - s.x) / d, -600, 600);
      s.vy = clamp((b.y - s.y) / d, -600, 600);
      s.ax = s.ay = 0;
      s.x = b.x;
      s.y = b.y;
      tilt = quiet ? 0 : -pendulum.state.angle * 0.85;
    } else {
      s.vx = s.vy = 0;
      s.x = p.x;
      s.y = p.y - 21;
      tilt = 0;
    }
  }
  function catchEdge(px, py) {
    if (Math.hypot(s.vx, s.vy) > 650 || s.vy <= 0 || !edges.length) return;
    const oy = scrollY - edgeScroll.y,
      L = DUH_LIMB.hang;
    for (const edge of edges) {
      const ey = edge.y - (edge.fixed ? 0 : oy);
      if (s.x < edge.x1 - 12 || s.x > edge.x2 + 12) continue;
      const crossed = edge.kind === "hang" ? py - L < ey && s.y - L >= ey : py + 30 <= ey && s.y + 30 > ey;
      if (crossed && attach({ edge, kind: edge.kind, x: clamp(s.x, edge.x1, edge.x2), y: ey }, "catch")) return;
    }
  }
  // Where the hands and feet want to be this frame, in viewport pixels, and how the body is carried.
  function limbTargets() {
    // A piece from the repertoire (or the temperament's rest pose) poses everything itself. Its body
    // moves the whole element (lift), so a climb can rise past the canvas.
    if (actPose) {
      const p = actPose;
      const at = ([x, y, pin]) => ({ x: s.x + x, y: s.y + y, pin: Boolean(pin) });
      const targets = [...p.arms.map(at), ...p.legs.map(at)];
      if (p.knees) {
        targets[2].knee = { x: s.x + p.knees[0][0], y: s.y + p.knees[0][1] };
        targets[3].knee = { x: s.x + p.knees[1][0], y: s.y + p.knees[1][1] };
      }
      return { show: p.show, targets, offset: [p.body[0], p.body[1]], rock: p.body[2], turn: p.body[4], front: p.front };
    }
    const t = s.time;
    let show = 0,
      offset = [0, 0],
      rock = 0,
      front = false,
      turn = 0;
    const targets = [];
    // On a trip (duh-travel.mjs), or just arrived from one: a jog runs on its legs and stands on them a
    // moment after the skid; a hop lands with its feet apart.
    const trip = outing?.kind === "journey" && outing.now ? outing : null,
      style = trip?.trip.style,
      jog = style === "jog" ? duhJogLegs(trip.trip, trip.now) : null,
      settle = !trip && arrival && !hold ? duhArrival(arrival.trip, t - arrival.at) : null,
      stance = settle?.stance || 0;
    const walking = outing?.kind === "walk" || walkSettling;
    const getUp = t - getUpAt;
    if (jog) offset = [0, -DUH_LIMB.stand * rig.shown() + jog.bob];
    else if (stance > 0 && arrival.trip.style === "jog") offset = [0, -DUH_LIMB.stand * rig.shown() + 2.5 * stance];
    else if (walking) offset = [0, -DUH_LIMB.stand * rig.shown() + gaitPose.bob];
    else if (hold?.kind === "sit") offset = [0, 1.5];
    else if (s.time < seatedUntil) offset = [0, 2];
    else if (getUp < 0.62) offset = [0, getUp < 0.3 ? 3 : 3 - 9 * smoothstep((getUp - 0.3) / 0.3)];
    const B = { x: s.x + offset[0], y: s.y + offset[1] };
    const at = (dx, dy, pin = false) => ({ x: B.x + dx, y: B.y + dy, pin });
    const arms = (l, r) => ((targets[0] = l), (targets[1] = r));
    const legs = (l, r) => ((targets[2] = l), (targets[3] = r));
    if (hold?.kind === "hang") {
      show = 1;
      const p = gripPoint();
      let free = hold.act === "wave" ? hold.side : 0;
      if (hold.shimmy !== null) free = Math.floor(t * 4) % 2 ? 1 : -1;
      const wave = Math.sin((t - hold.actAt) * 11) * 7;
      const reach = hold.shimmy !== null ? Math.sign(hold.shimmy - hold.x) * 12 : 0;
      arms(
        free === -1 ? (reach ? { x: p.x - 21 + reach, y: p.y - 2 } : at(-25, -24 + wave)) : { x: p.x - 21, y: p.y + 1.5, pin: true },
        free === 1 ? (reach ? { x: p.x + 21 + reach, y: p.y - 2 } : at(25, -24 + wave)) : { x: p.x + 21, y: p.y + 1.5, pin: true }
      );
      // The legs trail the swing (the rig adds the lag); nothing moves once the swing has died.
      const sway = still() ? 0 : -pendulum.state.angle * 10;
      legs(at(-10 + sway, 36), at(10 - sway, 37));
    } else if (hold?.kind === "sit") {
      show = 1;
      // Seated on the ledge: thighs forward along it to the knee at the front edge, shins hanging
      // over it. The legs swing out of phase three or four times as it settles, then hang still;
      // a kick now and then. Hands braced close beside the body.
      const ledge = gripPoint().y;
      const since = t - hold.since,
        settle = still() ? 0 : Math.exp(-since * 1.05) * (since < 4 ? 1 : 0);
      const kick = hold.act === "kick" ? Math.sin((t - hold.actAt) * 7.5) * Math.sin(Math.PI * clamp((t - hold.actAt) / 1.8, 0, 1)) : 0;
      const leg = (side) => {
        const swing = settle * Math.sin(since * 8.4 + (side < 0 ? 0 : Math.PI)) + kick * side;
        // The body sits a little over the ledge, so the thigh is hidden and the knee shows at the
        // front edge; the shin hangs from it, feet turned out.
        const knee = { x: s.x + side * 10, y: ledge + 4 };
        return { x: knee.x + side * 2.5 + swing * 2.5, y: ledge + 16 - Math.max(0, swing) * 5 - Math.abs(swing) * 1.5, knee };
      };
      legs(leg(-1), leg(1));
      // The mittens grip the front edge, half over it; a temperament that rests with folded arms
      // folds them here too.
      if (restPose.front && !hold.act) {
        front = true;
        arms({ x: s.x + restPose.a[0][0], y: s.y + restPose.a[0][1] }, { x: s.x + restPose.a[1][0], y: s.y + restPose.a[1][1] });
      } else arms({ x: s.x - 28, y: ledge + 0.5, pin: true }, { x: s.x + 28, y: ledge + 0.5, pin: true });
    } else if (s.state === "HELD") {
      show = 1;
      legs(at(-8, 37), at(8, 37));
      if (reachCue) {
        // Reaching for the edge it could hold: the only cue, no outline on the page.
        const side = reachCue.x < s.x ? -1 : 1;
        targets[side < 0 ? 0 : 1] = { x: reachCue.x - side * 5, y: reachCue.y + (reachCue.kind === "hang" ? 1 : -1) };
        targets[side < 0 ? 1 : 0] = at(-side * 22, -14);
      } else arms(at(-22, -18), at(22, -18));
    } else if (s.state === "AIRBORNE") {
      show = 1;
      const f = Math.sin(t * 15) * 5;
      // Arms flung out and up, legs loose: it is falling and it knows it.
      arms(at(-34, -14 + f), at(34, -14 - f));
      legs(at(-11, 36), at(11, 35));
    } else if (trip) {
      const p = trip.now,
        dir = trip.trip.side * trip.trip.across;
      if (style === "roll" || trip.keep) {
        // Rolling it is a ball: the limbs tuck in and the whole of it turns, face and all.
        turn = p.turn;
      } else if (jog) {
        show = 1;
        const ground = s.y + 30;
        legs(...jog.feet.map((f) => ({ x: s.x + f.x, y: ground - f.lift, pin: true })));
        // The arms pump against the legs, and fly back for balance in the skid.
        const arm = (side) => {
          const swing = -side * jog.pump;
          return at(side * (26 + 4 * jog.skid) + dir * (8 * swing * (1 - jog.skid) - 8 * jog.skid), 4 - 5 * Math.max(0, swing) - 14 * jog.skid);
        };
        arms(arm(-1), arm(1));
      } else if (style === "hop" || style === "pop") {
        show = 1;
        if (p.phase === "windup" || p.phase === "lead") {
          // Crouched to spring: feet planted apart, arms back.
          legs({ x: s.x - 12, y: s.y + 30, pin: true }, { x: s.x + 12, y: s.y + 30, pin: true });
          arms(at(-22 - dir * 6, 9), at(22 - dir * 6, 9));
        } else if (p.air && (p.elevation > 4 || style === "pop")) {
          // Up: knees tucked under, arms up.
          legs(at(-8, 32), at(8, 32));
          arms(at(-24, -17), at(24, -17));
        } else {
          legs(at(-11, 35), at(11, 35));
          arms(at(-27, -4), at(27, -4));
        }
      }
    } else if (stance > 0.02) {
      // Arrived: feet apart where it stopped (ahead of it after a skid), coming home; arms out.
      show = 1;
      const feet = arrival.trip.style === "jog" ? duhSkidStance(arrival.trip, stance) : [{ x: -10 - 4 * stance }, { x: 10 + 4 * stance }];
      legs(...feet.map((f) => ({ x: s.x + f.x, y: s.y + 30, pin: true })));
      arms(at(-27 - 5 * stance, 3 - 7 * stance), at(27 + 5 * stance, 3 - 7 * stance));
    } else if (walking) {
      show = 1;
      const ground = s.y + 30;
      const g = gaitPose;
      const wob = t - wobbleAt < 0.7 ? Math.sin((t - wobbleAt) * 14) * 0.2 * Math.exp(-(t - wobbleAt) * 4) : 0;
      // The head leads: eyes ahead (wandering a little) while it goes, back to the front just before
      // it stops; the body leans a touch into the direction of travel.
      if (outing?.kind === "walk") {
        const dir = Math.sign(outing.to.x - outing.from.x),
          left = Math.abs(outing.to.x - s.x);
        gaze = left < 22 ? [0, 0.05] : [dir * 0.75 + Math.sin(t * 1.3) * 0.15, 0.12 + Math.sin(t * 2.1) * 0.08];
      }
      const lean = outing?.kind === "walk" ? Math.sign(outing.to.x - outing.from.x) * 0.035 * clamp(Math.abs(s.vx) / 58, 0, 1) : 0;
      rock = g.rock + wob + lean;
      legs({ x: g.feet[0].x, y: ground - g.feet[0].lift, pin: true }, { x: g.feet[1].x, y: ground - g.feet[1].lift, pin: true });
      // Arms out a little for balance, flung wider in a wobble. The arm over the stepping leg dips
      // and swings back as that foot lifts, so the arms keep time with the steps.
      const flail = Math.abs(wob) * 60,
        lift = g.swing >= 0 ? Math.sin(Math.PI * g.phase) : 0,
        side = g.swing >= 0 ? g.feet[g.swing].side : 0,
        dir = Math.sign(outing ? outing.to.x - outing.from.x : 0);
      const arm = (k) => at(k * (35 + flail * 0.3) - (k === side ? dir * lift * 5 : 0), 7 - flail + (k === side ? lift * 4 : -lift * 2));
      // A slow walk with its hands behind it (a temperament's walk), or arms out for balance.
      if (outing?.arms === "behind") arms(at(-9, 9), at(9, 9));
      else arms(arm(-1), arm(1));
    } else if (s.time < seatedUntil || getUp < 0.3) {
      show = 1;
      legs(at(-15, 28), at(15, 28));
      arms(at(-26, 17), at(26, 17));
    } else if (getUp < 0.62) {
      show = 1;
      const k = smoothstep((getUp - 0.3) / 0.3);
      legs({ x: s.x - 15 + 7 * k, y: s.y + 30 + 1, pin: true }, { x: s.x + 15 - 7 * k, y: s.y + 30 + 1, pin: true });
      arms(at(-25, 8 - 14 * k), at(25, 8 - 14 * k));
    } else if (outing && ["hop", "recover", "tidy"].includes(outing.kind)) {
      show = 1;
      legs(at(-8, 35), at(8, 35));
      arms(at(-23, outing.kind === "tidy" ? 4 : -12), at(23, outing.kind === "tidy" ? 4 : -12));
    } else if (hugUntil && s.time < hugUntil) {
      show = 1;
      arms(at(-21, -16), at(21, -16));
    }
    return { show, targets, offset, rock, turn, front };
  }
  function smudge(x, y) {
    const mark = document.createElement("span");
    mark.setAttribute("aria-hidden", "true");
    const c = look.smudgeColour.join(",");
    mark.style.cssText = `position:fixed;left:${x - 16}px;top:${y - 5}px;width:32px;height:10px;border-radius:50%;pointer-events:none;z-index:1039;background:radial-gradient(ellipse at center,rgba(${c},.36) 0%,rgba(${c},0) 70%)`;
    document.body.append(mark);
    smudges++;
    const fade = mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, easing: "ease-in" });
    fade.finished.then(
      () => mark.remove(),
      () => mark.remove()
    );
  }
  function scan({ duringScroll = false } = {}) {
    layoutDirty = false;
    layoutScans++;
    if (navigationPlacement && !navigating()) {
      // A chosen placement keeps its existing smooth recovery after the
      // visitor's scroll ends. It is not an unsolicited idle relocation.
      placed = true;
      placementOwned = navigationPlacement = false;
    }
    if (displaced.length || pieces.length) restorePieces();
    obstacles = [];
    obstacleLabels = [];
    // Reserve the whole interactive picture as soon as the switch changes.
    // A canvas arrives later and may have a different height during loading.
    picture = deskStage?.dataset.deskMode === "3d" ? desk.getBoundingClientRect() : null;
    if (picture && picture.width && picture.bottom > 0 && picture.top < innerHeight) {
      obstacles.push(picture);
      obstacleLabels.push(desk);
    }
    // Rules (an <hr>, a heading's underline): Duh may cross them but does not rest on them.
    rules = [...document.querySelectorAll("#main hr")]
      .map((node) => node.getBoundingClientRect())
      .filter((r) => r.width && r.bottom > 0 && r.top < innerHeight);
    const surfaces = [];
    const nodes = document.querySelectorAll(
      `#main [data-duh-protect], #main p, #main h1, #main h2, #main h3, #main h4, #main h5, #main h6, #main li, #main dl, #main dt, #main dd, #main figcaption, #main caption, #main .caption, #main .project-case-facts, #main pre, #main table, #main figure, #main svg, #main canvas, #main img, ${interactive}, ${coastObstacles()}, header, nav`
    );
    for (const node of nodes) {
      // P is another moving character, not fixed page geometry. Caching its
      // current button as a wall made harmless reflows relocate duh.
      if (node.closest(".duh-companion,.pip-companion,.pip-portals") || node.closest("[aria-hidden='true']")) continue;
      // Article headers contain large empty areas on short Safari viewports.
      // Their headings, paragraphs and links are already protected by ink.
      if (node.matches("header") && node.closest("#main,main") && !node.matches("[data-duh-static]")) {
        // Its rule underneath is still a line on the page (a heading rule): Duh may cross it, but
        // does not come to rest on it (restObstacles).
        const r = node.getBoundingClientRect();
        if (parseFloat(getComputedStyle(node).borderBottomWidth) > 0 && r.bottom > 0 && r.bottom < innerHeight)
          rules.push({ left: r.left, right: r.right, top: r.bottom - 1, bottom: r.bottom });
        continue;
      }
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
      if (node.matches("p,h1,h2,h3,h4,li")) {
        // Its line boxes, read once: they are both the lines it may stand on and the ink it keeps clear of.
        const range = document.createRange();
        range.selectNodeContents(node);
        const lines = range.getClientRects();
        if (!node.closest("nav,header,[data-pip-studio]") && !node.matches("[data-duh-static]") && r.width > 30 && r.height > 8) {
          // Nested list paragraphs own their contact. Long reading columns stay still.
          if (!node.querySelector("p,li") && r.height < 180)
            for (const line of lines) if (line.width > 20 && line.height > 8) surfaces.push({ node, rect: line, blockRect: r, reading: true });
        }
        for (const rect of lines)
          if (rect.bottom > 0 && rect.top < innerHeight) {
            obstacles.push(rect);
            obstacleLabels.push(node);
          }
      } else {
        obstacles.push(r);
        obstacleLabels.push(node);
      }
      if (obstacles.length > 1200) break;
    }
    heavy = [...document.querySelectorAll("[data-duh-heavy]")].slice(0, 4).map((node) => ({ node, rect: node.getBoundingClientRect() }));
    model.setSurfaces([...heavy, ...surfaces]);
    // Edges are measured when the page settles, never during a scroll or on every frame.
    if (duringScroll) edgesDirty = true;
    else {
      edgesDirty = false;
      const found = collectDuhBoxes(document, view);
      const started = performance.now();
      const bar = found.boxes.find((b) => b.bar);
      edges = findDuhEdges(found.boxes, obstacles, {
        left: view.left,
        top: view.top,
        width: view.width,
        height: view.height - view.bottom,
        barBottom: bar?.rect.bottom || 0,
      });
      edgeScroll = { x: scrollX, y: scrollY };
      edgeStats = {
        scans: edgeStats.scans + 1,
        measured: found.measured,
        boxes: found.boxes.length,
        edges: edges.length,
        ms: +(found.ms + performance.now() - started).toFixed(2),
        barBottom: bar?.rect.bottom || 0,
      };
      if (hold) revalidateHold();
    }
    parts = [...document.querySelectorAll("[data-duh-piece][aria-hidden='true']")]
      .slice(0, 4)
      .map((node) => ({ node, rect: node.getBoundingClientRect() }));
    // A trip off the page's content may cross what it is leaving: only a destination the new layout has
    // taken (or moved out of view) sends it somewhere else, from where it is, by another trip.
    const trip = outing?.kind === "journey" ? outing : slide;
    if (trip) {
      if (!duringScroll && !tripStillGood(trip)) {
        endTrip();
        tilt = elevation = 0;
        s.vx = s.vy = s.ax = s.ay = 0;
      }
    }
    // Reflow only invalidates a path if new geometry actually blocks it.
    else if (outing && !pathClear(outing.to, outing.arc)) {
      model.cancel();
      outing = greetTarget = null;
      hugUntil = tilt = effort = 0;
      cursor = null;
    }
    if (!["HELD", "AIRBORNE"].includes(s.state) && !outing && !slide && !hold) perch({ duringScroll });
  }
  // Where Duh may come to rest keeps a wider berth than where it may pass: a control it sits beside
  // invites a mis-tap, and a line it sits against is a line someone is trying to read. Links, buttons
  // and fields keep 22 px clear (30 on a phone), lines of text 16 px to the side and 8 px above and
  // below. A rule is a shelf: Duh may sit on one, but a rule never runs through its body (ruleClear).
  function restObstacles() {
    const blocks = new Map();
    return obstacles.map((r, i) => {
      const node = obstacleLabels[i];
      // A control (a button, a link, a pill) keeps a berth. A whole card that is one link is a
      // surface, not a control: its words are already kept clear, as on any page.
      if (node?.matches?.(interactive) && (r.height <= 72 || r.width <= 160)) {
        // A fingertip is wider than a pointer: on a phone a control keeps a thumb's width clear.
        const m = narrow() ? 30 : 22;
        return { left: r.left - m, right: r.right + m, top: r.top - m, bottom: r.bottom + m };
      }
      if (!node?.matches?.("p,h1,h2,h3,h4,h5,h6,li")) return r;
      // On a phone the page's headline is one thing, ragged end and all: the space after its last
      // word is not a seat (Duh sat on "judgment." on the home page). A short section heading
      // leaves room beside it, and prose keeps the berth line by line.
      if (narrow() && node.matches("h1")) {
        if (!blocks.has(node)) blocks.set(node, node.getBoundingClientRect());
        r = blocks.get(node);
      }
      return { left: r.left - 16, right: r.right + 16, top: r.top - 8, bottom: r.bottom + 8 };
    });
  }
  // No rule crosses the body (head 34 px above the centre down to 6 px above its feet at +30).
  const ruleClear = (x, y) => !rules.some((r) => x + 24 > r.left && x - 24 < r.right && r.top > y - 34 && r.top < y + 24);
  const restClear = (x, y, keep) => clearAt(x, y, keep, 96) && ruleClear(x, y);
  // The wider berth leaves smaller gaps than the perch search looks for (beside a short heading
  // between two rules, the end of a card's text): look over the whole view, nearest first.
  function sweepPerch(want, b, keep) {
    const spots = [];
    for (let x = b.right; x >= b.left; x -= 14)
      for (let y = b.top; y <= b.bottom; y += 8) spots.push({ x, y, d: Math.hypot(x - want.x, (y - want.y) * 0.8) });
    spots.sort((p, q) => p.d - q.d);
    return spots.find((p) => restClear(p.x, p.y, keep)) || null;
  }
  // The drawing at rest, measured from the canvas in every form and look (December 8): the dot reaches
  // 31 px to either side, the square 38; the apple's leaf 35 px above the centre, the watermelon 41 as it
  // turns; the feet and the square 33 below. A place Duh picks to rest keeps all of it, and 12 px more,
  // inside the visual viewport and its safe-area insets, so no rest clips the drawing at a phone's edge.
  const BODY = { half: 38, above: 41, below: 33, clear: 12 };
  function restBounds(b) {
    return {
      left: Math.max(b.left, view.left + view.insetLeft + BODY.half + BODY.clear),
      right: Math.min(b.right, view.left + view.width - view.insetRight - BODY.half - BODY.clear),
      top: Math.max(b.top, view.top + view.insetTop + BODY.above + BODY.clear),
      bottom: Math.min(b.bottom, view.top + view.height - view.bottom - BODY.below - BODY.clear),
    };
  }
  // Fixed and sticky things (the back-to-top button, a post's chapter pill, a player's controls)
  // stay where they are on screen, as Duh does in a corner.
  const pinnedCache = new WeakMap();
  function pinned(node) {
    if (pinnedCache.has(node)) return pinnedCache.get(node);
    let found = false;
    for (let n = node, i = 0; n && n !== document.body && i < 6; n = n.parentElement, i++) {
      const p = getComputedStyle(n).position;
      if (p === "fixed" || p === "sticky") {
        found = true;
        break;
      }
    }
    pinnedCache.set(node, found);
    return found;
  }
  // Duh always has a seat. When no place on screen is clear (a phone's first screen is often all
  // headline, text, a portrait and buttons), he waits half behind the bottom edge on purpose: his eyes
  // and the top of him above it, his hands on it, so it reads as a peek and not as a clip. The strip he
  // shows is put where it covers least: never a control, a fixed thing (the chapter pill, back to top)
  // or a picture if anywhere else will do, then the fewest words, then the right before the left. He
  // comes out fully only when called (a tap, a focus, a recall) or set down by hand.
  const PEEK = { show: 30, eyes: 4, half: 35 };
  const peekEdge = () => view.top + view.height - view.bottom;
  function peekPerch(b) {
    const edge = peekEdge();
    let best = null;
    const costAt = (x) => {
      // The strip it shows: its drawing (mittens 34 px to a side, 27 px above the edge) and 2 px more.
      const q = { left: x - PEEK.half - 1, right: x + PEEK.half + 1, top: edge - PEEK.show - 2, bottom: edge };
      let cost = (view.left + view.width - x) * 2;
      for (let i = 0; i < obstacles.length; i++) {
        const r = obstacles[i];
        let w = Math.min(r.right, q.right) - Math.max(r.left, q.left),
          h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (w <= 0 || h <= 0) continue;
        const node = obstacleLabels[i];
        // A link that wraps inside a paragraph is its line boxes, not the box around them: the strip
        // may sit beside the end of its first line.
        const lines = node?.matches?.(interactive) ? lineBoxes(node) : null;
        if (lines) {
          let area = 0;
          for (const l of lines)
            area +=
              Math.max(0, Math.min(l.right, q.right) - Math.max(l.left, q.left)) * Math.max(0, Math.min(l.bottom, q.bottom) - Math.max(l.top, q.top));
          if (!area) continue;
          w = area;
          h = 1;
        }
        // A round portrait covers its circle, not its square box: only the part of the strip inside it counts.
        const inside = node?.matches?.("img,picture") && roundPicture(node) ? ellipseShare(r, q) : 1;
        if (inside <= 0) continue;
        // A control (something pressed, not a whole scene or a card that is one link) or a fixed thing
        // is all but forbidden; a picture nearly so; a large surface or a line of words is the cost.
        const area = (r.right - r.left) * (r.bottom - r.top);
        const weight = !node?.matches
          ? 1
          : node.matches(".chapter-rail,nav") || pinned(node)
            ? 1000
            : node.matches(interactive)
              ? area < 40000
                ? 1000
                : 2
              : node.matches("img,picture,canvas,video,svg,figure")
                ? 100
                : 1;
        cost += w * h * weight * inside;
      }
      return cost;
    };
    // Peeking it keeps its plain round form, so the strip can go nearer the sides than a seat does: its
    // drawing (31 px to a side, its mittens on the edge 34) stays 1 px inside the viewport's edge.
    const left = view.left + view.insetLeft + PEEK.half,
      right = view.left + view.width - view.insetRight - PEEK.half;
    for (let x = right; x >= left - 0.5; x -= 4) {
      const cost = costAt(x);
      if (!best || cost < best.cost) best = { x, cost };
    }
    // Already peeking somewhere nearly as good: it stays, rather than hopping along the edge as the page scrolls.
    if (best && peeking && s.x >= left && s.x <= right && costAt(s.x) <= best.cost * 1.15 + 300) best = { x: s.x };
    return { x: best ? best.x : right, y: b.bottom, peek: true };
  }
  // The line boxes of a control that wraps (two or more), read once per layout scan.
  const lineCache = new WeakMap();
  function lineBoxes(node) {
    let hit = lineCache.get(node);
    if (!hit || hit.scan !== layoutScans) {
      const rects = [...node.getClientRects()];
      hit = { scan: layoutScans, rects: rects.length > 1 ? rects : null };
      lineCache.set(node, hit);
    }
    return hit.rects;
  }
  const roundCache = new WeakMap();
  function roundPicture(node) {
    if (roundCache.has(node)) return roundCache.get(node);
    const r = node.getBoundingClientRect();
    let round = false;
    for (let n = node, i = 0; n && i < 4 && !round; n = n.parentElement, i++) {
      const q = n.getBoundingClientRect();
      if (Math.abs(q.width - r.width) > 4 || Math.abs(q.height - r.height) > 4) continue;
      const radius = getComputedStyle(n).borderTopLeftRadius;
      round = radius.endsWith("%") ? parseFloat(radius) >= 40 : parseFloat(radius) >= Math.min(q.width, q.height) * 0.4;
    }
    roundCache.set(node, round);
    return round;
  }
  // The share of the overlap of box q with rect r that lies inside the ellipse r encloses (sampled).
  function ellipseShare(r, q) {
    const left = Math.max(r.left, q.left),
      right = Math.min(r.right, q.right),
      top = Math.max(r.top, q.top),
      bottom = Math.min(r.bottom, q.bottom);
    const cx = (r.left + r.right) / 2,
      cy = (r.top + r.bottom) / 2,
      rx = (r.right - r.left) / 2,
      ry = (r.bottom - r.top) / 2;
    let n = 0;
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 4; j++) {
        const x = left + ((i + 0.5) * (right - left)) / 6,
          y = top + ((j + 0.5) * (bottom - top)) / 4;
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) n++;
      }
    return n / 24;
  }
  // If the bottom edge cuts through the house, a peek would intercept a
  // camera drag. A small round rest fits between the greeting and the switch,
  // or in a clear patch of the page when the heading has scrolled away.
  function pictureSeat(b) {
    const room = 22;
    const fits = (x, y) =>
      x >= b.left &&
      x <= b.right &&
      y >= b.top &&
      y <= b.bottom &&
      !obstacles.some((r) => x + room > r.left && x - room < r.right && y + room > r.top && y - room < r.bottom);
    const heading = deskStage.querySelector(".home-world-welcome"),
      selector = deskStage.querySelector("[data-home-desk-mode-switch]");
    if (heading && selector) {
      const range = document.createRange();
      range.selectNodeContents(heading);
      const label = range.getBoundingClientRect(),
        toggle = selector.getBoundingClientRect();
      const x = (label.right + toggle.left) / 2,
        y = (toggle.bottom + toggle.top) / 2;
      if (fits(x, y)) return { x, y, compact: true };
    }
    for (let y = b.top; y <= b.bottom; y += 8) for (let x = b.right; x >= b.left; x -= 8) if (fits(x, y)) return { x, y, compact: true };
    return null;
  }
  // How far the element sinks for the peek: the eyes stay just above the edge.
  const peekDepth = () => Math.max(0, peekEdge() - PEEK.eyes - s.y);
  function perch({ duringScroll = false } = {}) {
    if ((navigating() && !duringScroll) || pointerId !== null || hold || slide) return;
    // While the page scrolls it holds still, dimmed, over whatever passes under it. Once the scroll has
    // ended the page is measured again and it travels from there (December 9: no jump behind the dim).
    if (duringScroll && arrived) return;
    const byHand = placed || parked || placementOwned || handSpot;
    placed = false;
    if (byHand && !handSpot) {
      handSpot = true;
      handScrollY = scrollY;
    }
    // A hand-placed Duh stays where it was put; one resting by itself keeps the wider berth, and
    // keeps its whole body on screen.
    const b = byHand ? model.bounds() : restBounds(model.bounds());
    const keep = byHand ? obstacles : restObstacles();
    // Aside, it looks for its rest at its side first.
    const want = life.aside ? { x: asideX(life.aside), y: s.y } : { x: s.x, y: s.y };
    let target = chooseDuhPerch(view, b, want, keep, main?.getBoundingClientRect());
    if (!byHand && !(target && ruleClear(target.x, target.y))) target = sweepPerch(want, b, keep);
    if (!byHand && !target) {
      target = peekPerch(b);
      if (
        picture &&
        picture.top < peekEdge() &&
        picture.bottom > peekEdge() - PEEK.show - 2 &&
        picture.left < target.x + PEEK.half &&
        picture.right > target.x - PEEK.half
      )
        target = pictureSeat(b) || target;
    }
    compact = target?.compact ? target : null;
    const atPeek = target?.peek && Math.hypot(s.x - target.x, s.y - target.y) < 2;
    let stayed = false;
    // Half sunk now, and going to another peek: it shuffles along the edge without coming up.
    const sunkNow = peeking && sink > 0.5;
    if (!byHand) peeking = Boolean(target?.peek);
    // A peek is in its plain round form.
    if ((peeking || compact) && portrait && portrait.form() !== "dot") {
      portrait.change("dot", still());
      morphUntil = 0;
    }
    const here =
      atPeek ||
      (compact && Math.hypot(s.x - compact.x, s.y - compact.y) < 1) ||
      ((byHand ? clearAt(s.x, s.y, keep, 96) : restClear(s.x, s.y, keep)) && s.x >= b.left && s.x <= b.right && s.y >= b.top && s.y <= b.bottom);
    if (!arrived) {
      // Its first seat on a page is reached by a short entrance (enter), not a pop; under reduced motion
      // it is simply there.
      const seat = here && !atPeek ? { x: s.x, y: s.y } : target;
      if (here && !atPeek && !byHand) peeking = false;
      if (seat) enter(seat);
      else visible = false;
    } else if (here) {
      visible = true;
      parked = false;
      if (!atPeek && !byHand) peeking = false;
    } else if (byHand && !target) {
      // Nothing near is clear (a phone-width card, the 3D home filling the view): a duh someone
      // put here stays where they can pick it up again, rather than vanishing, until the page scrolls.
      visible = true;
      parked = true;
    } else if (still()) {
      // A clear seat was kept above. If scrolling brought text under Duh, wait for
      // scrolling to stop, then use the same short slide as a layout change.
      // An explicit pause still holds its position in the viewport.
      const inside = s.x >= b.left && s.x <= b.right && s.y >= b.top && s.y <= b.bottom;
      const scrolled = Math.abs(scrollY - perchScrollY) > 1;
      if (target && (!paused || byHand || !inside || !scrolled)) {
        const sunk = sunkNow && sink === 1 && target.peek && target.y === s.y;
        slideTo(target, { placed: byHand, peek: Boolean(target.peek), sunk });
        parked = false;
      } else {
        peeking = false;
        stayed = true;
      }
      visible = true;
    } else if (target) {
      // The page moved beneath it, something opened over it, the window changed, it was recalled, or a
      // hand set it down on the page's content: it goes to its seat by a trip, never a jump (December 9).
      // Put down by hand, it is still where a hand put it when it gets there: the narrower berth of a
      // placement holds, rather than the resting one sending it on again.
      travelTo(target, { peek: Boolean(target.peek), sunk: Boolean(target.peek) && sunkNow, placed: byHand });
      visible = true;
      parked = false;
    } else visible = false;
    initialized = arrived = true;
    if (!stayed) perchScrollY = scrollY;
  }
  // Its first seat on a page is reached by a short entrance: up out of the bottom edge into a peek, a
  // pop up from below to a seat near the bottom, or in from the nearer side (a roll, a jog, or hops when
  // words are in the way). Under reduced motion it is simply there.
  function enter(seat) {
    visible = true;
    if (still()) {
      s.x = seat.x;
      s.y = seat.y;
      sink = seat.peek ? 1 : 0;
      return;
    }
    const edge = peekEdge();
    if (seat.peek) {
      sink = 1;
      travelTo(seat, { peek: true, sunk: true, enter: true, style: "rise", from: { x: seat.x, y: edge + 44 } });
      return;
    }
    // Far enough beyond the edge that none of it shows before it sets off.
    const below = edge + 32 - seat.y,
      left = seat.x - (view.left - 34),
      right = view.left + view.width + 34 - seat.x;
    if (below <= Math.min(left, right) && below <= 230) travelTo(seat, { enter: true, style: "pop", from: { x: seat.x, y: edge + 32 } });
    else travelTo(seat, { enter: true, from: { x: left < right ? view.left - 34 : view.left + view.width + 34, y: seat.y } });
  }
  // Is the straight way from a to b blocked, beyond what it is leaving (the samples at the start that are
  // not clear) and, going into a peek, the strip it sinks into? Words, controls and pictures all count.
  function wayBlocked(a, b, { intoPeek = false } = {}) {
    const n = Math.max(6, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 16));
    const clear = [];
    for (let i = 0; i <= n; i++) clear.push(clearAt(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, obstacles, 80));
    let first = 0,
      last = n;
    while (first <= n && !clear[first]) first++;
    if (intoPeek) while (last >= first && !clear[last]) last--;
    for (let i = first; i <= last; i++) if (!clear[i]) return true;
    return false;
  }
  // Go there by a trip (duh-travel.mjs): a roll, a jog or hops, or along the bottom edge half sunk.
  //   peek: the seat is a peek;  sunk: it stays half behind the edge on the way;  placed: a hand put it
  //   down (the narrower berth of a placement holds where it arrives);  from: where the trip starts when
  //   it is not where Duh is (an entrance from beyond the edge);  enter: an entrance (no wind-up).
  function travelTo(target, { peek = false, sunk = false, placed: byHand = false, from = null, enter: entering = false, style = null } = {}) {
    if (still()) return slideTo(target, { placed: byHand, peek });
    slide = null;
    // A piece it was in the middle of stops where it has its body (stopAct keeps that place).
    stopAct();
    if (from) {
      s.x = from.x;
      s.y = from.y;
    }
    const start = { x: s.x, y: s.y };
    // Tucked up for a breather, it rolls there as the ball it is, and stays tucked.
    const tucked = s.state === "RETREAT";
    const blocked = !style && !sunk && !tucked && wayBlocked(start, target, { intoPeek: peek });
    // Half behind the edge and going somewhere that is not a peek: it comes up out of it before it sets off.
    const unsink = !sunk && sink > 0.02 ? sink : 0;
    const trip = planDuhTrip(start, target, {
      blocked,
      bow: blocked ? clearDuhBow(start, target, obstacles, model.bounds()) : null,
      brisk: true,
      sunk,
      enter: entering,
      minPre: unsink ? DUH_TRAVEL.sinkRamp + 0.02 : 0,
      style: tucked ? "roll" : style,
    });
    outing = {
      kind: "journey",
      trip,
      elapsed: 0,
      from: start,
      to: { x: target.x, y: target.y },
      at: s.time,
      peek,
      sunk,
      unsink,
      enter: entering,
      placed: byHand,
      arc: 0,
      keep: tucked ? "RETREAT" : null,
      now: null,
    };
    if (!tucked) s.state = "PLAY";
    s.mood = trip.style === "jog" && trip.reach > 0.4 ? "delighted" : "happy";
    s.vx = s.vy = s.ax = s.ay = 0;
    s.squashV = 0;
    arrival = null;
    walkSettling = false;
    seatedUntil = 0;
    getUpAt = -10;
    greetTarget = null;
    hugUntil = 0;
    lastSmudge = null;
    // The eyes go first.
    gaze = [clamp((target.x - s.x) / 90, -1.2, 1.2), clamp((target.y - s.y) / 90, -1, 1)];
    request();
    return true;
  }
  // Reduced motion or a pause: a short linear slide (out of a peek first), never more than 22 px a frame.
  function slideTo(target, { placed: byHand = false, peek = false, sunk = false } = {}) {
    outing = null;
    arrival = null;
    slide = {
      trip: planDuhTrip({ x: s.x, y: s.y }, target, { style: "slide" }),
      covered: 0,
      to: { x: target.x, y: target.y },
      placed: byHand,
      peek,
      sunk,
    };
    request();
    return true;
  }
  // A trip or a slide stops where it is.
  function endTrip() {
    outing = null;
    slide = null;
    arrival = null;
  }
  // A trip under way still has somewhere to go after the page changed: its seat is still clear, in view.
  function tripStillGood(trip) {
    const b = model.bounds(),
      to = trip.to;
    if (to.x < b.left - 1 || to.x > b.right + 1 || to.y < b.top - 1 || to.y > b.bottom + 1) return false;
    if (trip.peek) return !picture || picture.bottom <= peekEdge() - PEEK.show - 2 || picture.top >= peekEdge() || !pictureSeat(restBounds(b));
    if (compact && to.x === compact.x && to.y === compact.y) {
      const seat = picture && pictureSeat(restBounds(b));
      return seat && Math.hypot(to.x - seat.x, to.y - seat.y) < 1;
    }
    return trip.placed ? clearAt(to.x, to.y, obstacles, 96) : restClear(to.x, to.y, restObstacles());
  }
  // One frame of a trip: where it is, how it carries itself, and what it does on arriving.
  function stepTrip(dt) {
    const o = outing;
    if (still()) {
      // Reduced motion or a pause came in the middle of the way: the rest of it is a slide.
      outing = null;
      tilt = elevation = 0;
      if (!o.keep) s.state = "REST";
      slideTo(o.to, { placed: o.placed, peek: o.peek });
      return;
    }
    // Long hops can cross faster at a healthy cadence, but never spend
    // more than one 22 px step when a busy frame arrives late.
    const crossing = o.trip.style === "hop" && o.trip.distance > 400;
    o.elapsed += crossing ? Math.min(dt, DUH_TRAVEL.frameStep / DUH_TRAVEL.crossingSpeed) : dt;
    const t = o.elapsed,
      trip = o.trip,
      p = sampleDuhTrip(trip, t);
    o.now = p;
    // A breather that ends on the way ends the tuck too.
    if (o.keep && s.state !== o.keep) o.keep = null;
    if (!o.keep) s.state = "PLAY";
    // Along the edge it stays half behind it; out of a peek it comes up before it sets off.
    if (o.sunk) sink = 1;
    else if (o.unsink) sink = o.unsink * (1 - smoothstep(t / Math.max(0.01, trip.lead + trip.windup)));
    const k = dt > 1e-4 ? 1 / dt : 0;
    s.ax = clamp(((p.x - s.x) * k - s.vx) * k, -16000, 16000);
    s.ay = clamp(((p.y - s.y) * k - s.vy) * k, -16000, 16000);
    s.vx = (p.x - s.x) * k;
    s.vy = (p.y - s.y) * k;
    s.x = p.x;
    s.y = p.y;
    elevation = p.elevation;
    groundY = p.y + p.elevation;
    tilt = p.tilt;
    tripTilt = true;
    s.squash = p.squash;
    s.squashV = 0;
    // The eyes on where it is going, back to the front as it gets there.
    const left = Math.hypot(o.to.x - s.x, o.to.y - s.y);
    gaze = left < 24 ? [0, 0.05] : [clamp((o.to.x - s.x) / 90, -1.2, 1.2), clamp((o.to.y - s.y) / 90, -1, 1)];
    // Its marks on the page, in a look that leaves them: a roll's track, and the skid's.
    if (look.smudge && p.phase === "move" && (trip.style === "roll" || p.skid > 0)) {
      if (!lastSmudge || Math.hypot(s.x - lastSmudge.x, s.y - lastSmudge.y) > (trip.style === "roll" ? 9 : 6)) {
        lastSmudge = { x: s.x, y: s.y };
        smudge(s.x, s.y + 25);
      }
    }
    if (!p.done) return;
    // Arrived: a bump as it stops that is bigger for a longer way, then a wobble or the skid's recoil.
    outing = null;
    s.vx = s.vy = s.ax = s.ay = 0;
    elevation = 0;
    groundY = s.y;
    lastSmudge = null;
    s.squashV = trip.landing;
    arrival = { trip, at: s.time };
    if (o.peek) peeking = true;
    if (o.placed) placed = true;
    if (!o.keep) s.state = "REST";
    if (o.onArrival) queueMicrotask(o.onArrival);
  }
  // Moving between two peeks on the same edge keeps the body below the words.
  function stepSlide(dt) {
    if (sink > 0.001 && !slide.sunk) return;
    const tr = slide.trip,
      d = tr.distance;
    slide.covered = Math.min(d, slide.covered + Math.min(DUH_TRAVEL.frameStep, (d / tr.move) * dt));
    const k = d ? slide.covered / d : 1;
    s.x = tr.from.x + tr.dx * k;
    s.y = tr.from.y + tr.dy * k;
    s.vx = s.vy = s.ax = s.ay = 0;
    if (slide.covered < d) return;
    const done = slide;
    slide = null;
    if (done.peek) peeking = true;
    if (done.placed) placed = true;
    if (done.onArrival) queueMicrotask(done.onArrival);
  }

  function pet(x = s.x, y = s.y - 20, throughPointer = false) {
    if (hold) {
      kickHold(x, y);
      return;
    }
    if (outing) clearGesture();
    if (s.state === "RETREAT") resetHere();
    if (!throughPointer) model.pet(still());
    gestureSound("pet");
    if (throughPointer) {
      inviteArmed = s.time - lastPetAt < 0.45 && s.mood !== "giggle";
      lastPetAt = s.time;
    }
    portrait?.pet(Math.atan2(y - s.y, x - s.x), still());
    lastActivity = s.time;
    // Called out of a peek: it comes all the way up for a while.
    if (peeking) calledUntil = s.time + 8;
    if (inviteArmed) notify("Tap an empty spot to invite duh there. Escape cancels.");
    else notify(s.mood === "giggle" ? "A happy little squish." : "Pet received.");
    request();
  }
  function reset() {
    recallDesk?.();
    navigationUntil = 0;
    // A recall is an invitation back, as setting it down by hand is.
    stopAct();
    obey(life.placed());
    hold = pressedHold = null;
    walkSettling = false;
    seatedUntil = 0;
    placementOwned = navigationPlacement = handSpot = false;
    calledUntil = s.time + 8;
    // Explicit recall may choose a safe nearby perch, and it goes there by a trip; viewport updates
    // preserve position. Nowhere to be seen, it comes back by its entrance.
    initialized = false;
    if (!visible) arrived = false;
    placed = parked = false;
    clearGesture();
    resetHere();
    portrait?.change("dot", still());
    nextWander = s.time + 6;
    nextMorph = s.time + 5;
    morphUntil = 0;
    formIndex = 0;
    paused = false;
    syncPauseState();
    layoutDirty = true;
    notify("Here, quietly.");
    request();
  }
  // The model's reset, in place: a place outside the bounds (after the window shrank) is left for the
  // page to travel from, not pulled in within a frame.
  function resetHere() {
    const x = s.x,
      y = s.y;
    model.reset(x, y);
    s.x = x;
    s.y = y;
  }
  function pause(value = !paused) {
    clearGesture();
    paused = value;
    syncPauseState();
    notify(value ? "Sleeping. Tap to wake, or press R to reset." : "Here, quietly.");
    request();
  }
  function syncPauseState() {
    el.dataset.paused = String(paused);
    hit.setAttribute("aria-label", paused ? "Wake duh" : "Pet duh");
  }
  function pathClear(target, arc = 0) {
    const samples = Math.max(6, Math.ceil(Math.hypot(target.x - s.x, target.y - s.y) / 24));
    return Array.from({ length: samples + 1 }, (_, i) => i / samples).every((t) =>
      clearAt(s.x + (target.x - s.x) * t, s.y + (target.y - s.y) * t - Math.sin(Math.PI * t) * arc, obstacles, 96)
    );
  }
  // extra: { speed, arms } for a walk in the temperament's manner, and life: true when the life
  // machine asked for it (it hears when the trip ends).
  function startOuting(target, kind = "hop", extra = {}) {
    const distance = Math.hypot(target.x - s.x, target.y - s.y);
    // Short, level trips are walked on tiny legs; long ones still roll.
    if ((kind === "roll" || kind === "hop") && !still() && Math.abs(target.y - s.y) < 26 && Math.abs(target.x - s.x) > 6 && distance < 300)
      kind = "walk";
    // A recovery starts where duh is not clear (that is why it moves), so a path check from there
    // always failed and duh used to slide through the text at half opacity. It now jumps: a quick
    // wind-up, an arc sized to the distance, over whatever is in the way, to the perch that
    // chooseDuhPerch already found clear.
    const recover = kind === "recover";
    const arc = kind === "roll" || kind === "walk" ? 0 : recover ? clamp(distance * 0.35, 28, 90) : 22;
    if (!recover && !pathClear(target, arc)) return false;
    if (!recover && kind !== "tidy") placementOwned = handSpot = false;
    if (kind !== "greet") gaze = [(target.x - s.x) / 90, (target.y - s.y) / 90];
    const profile = kind === "walk" ? walkProfile(target.x - s.x, extra.speed || 58) : null;
    if (profile) {
      gait.reset(s.x);
      gaitPose = gait.evidence();
      walkSettling = false;
    }
    seatedUntil = 0;
    outing = {
      from: { x: s.x, y: s.y },
      to: target,
      at: s.time,
      kind,
      arc,
      // The eyes go first: a look toward where it is going, then the wind-up.
      lead: recover ? 0 : kind === "walk" ? 0.32 : kind === "tidy" ? 0.12 : 0.2,
      windup: recover ? 0.1 : kind === "walk" ? 0.12 : 0.18,
      duration: profile ? Math.max(0.2, profile.duration) : recover ? clamp(distance / 300, 0.3, 0.9) : clamp(distance / 115, 0.6, 2.4),
      profile,
      arms: extra.arms || null,
      life: Boolean(extra.life),
    };
    groundY = s.y;
    outings++;
    s.state = kind === "tidy" ? "TIDY" : "PLAY";
    s.mood = kind === "tidy" || recover ? "curious" : "happy";
    return true;
  }
  function greet(explicit = false) {
    if (still() || !visible || s.state !== "REST" || outing || inviteArmed) return;
    const p = cursor;
    if (p && !p.overBody && s.time > nextGreeting && Math.hypot(p.x - s.x, p.y - s.y) < 360) {
      const dx = s.x - p.x,
        dy = s.y - p.y,
        distance = Math.hypot(dx, dy) || 1;
      const target = { x: p.x + (dx / distance) * 43, y: p.y + (dy / distance) * 43 };
      if (startOuting(target, "greet")) {
        greetTarget = target;
        nextGreeting = s.time + 12;
        lastActivity = s.time;
        request();
        return;
      }
    }
    if (explicit) {
      pet();
      hugUntil = s.time + 0.9;
    }
  }
  // Nothing the visitor is doing asks Duh to keep still: no selection, no typing, no link in hand.
  const quietPage = () =>
    !readingLink &&
    !getSelection()?.toString() &&
    !document.activeElement?.matches("input,textarea,[contenteditable='true']") &&
    s.time - lastActivity >= 3;
  // Free to start something: on the ground, at rest, nothing in hand or under way.
  const atRest = (allowLanding = false) =>
    visible &&
    !navigating() &&
    s.state === "REST" &&
    !outing &&
    !slide &&
    (allowLanding || !arrival) &&
    !hold &&
    !act &&
    pointerId === null &&
    !inviteArmed &&
    !walkSettling &&
    s.time >= seatedUntil &&
    s.time - getUpAt >= 1;
  const canAct = () => !still() && atRest();

  // A private, occasional visit. No separate asset fetch, tracking event or animation clock.
  // Spend one clearance check on a quiet page. A crowded page leaves the turn for another.
  let glassDue = null,
    paw = null,
    glassQuiet = 0;
  const glassEvents = new AbortController();
  function leaveGlass() {
    if (act?.name === GLASS_HELLO.name) {
      stopAct();
      life.finished();
    }
    paw?.node.remove();
    paw = null;
    glassEvents.abort();
  }
  function interruptGlass() {
    glassQuiet = s.time;
    if (paw) {
      leaveGlass();
      request();
    }
  }
  if (portrait && !navigator.webdriver && !/bot\b|crawl|spider|headless|lighthouse/i.test(navigator.userAgent) && !matchMedia("print").matches) {
    glassDue = glassVisit(storage("localStorage"), Math.floor(Date.now() / 86400000));
    if (glassDue) {
      for (const type of [
        "pointermove",
        "pointerdown",
        "keydown",
        "focusin",
        "scroll",
        "resize",
        "siteMotionChange",
        "beforeprint",
        "visibilitychange",
      ])
        window.addEventListener(type, interruptGlass, { passive: true, capture: true, signal: glassEvents.signal });
    }
  }
  function offerGlass(near) {
    if (
      s.time - glassQuiet < 8 ||
      !arrived ||
      !atRest() ||
      !quietPage() ||
      near ||
      document.hidden ||
      paused ||
      window.siteMotion?.paused ||
      peeking ||
      sink ||
      compact ||
      life.state !== "rest" ||
      life.aside ||
      musicPiece ||
      morphUntil ||
      layoutDirty ||
      edgesDirty
    )
      return;
    const claim = glassDue;
    glassDue = null;
    const avoid = restObstacles().concat(rules);
    const flip = [1, -1].find((side) => {
      // Include the two reaching poses, the paw and room for the ordinary resting body.
      const x = s.x + side * 53;
      const box = { left: Math.min(s.x - 32, x - 22), right: Math.max(s.x + 32, x + 22), top: s.y - 45, bottom: s.y + 33 };
      if (
        box.left < view.left + view.insetLeft ||
        box.right > view.left + view.width - view.insetRight ||
        box.top < Math.max(view.top + view.insetTop, edgeStats.barBottom) ||
        box.bottom > peekEdge()
      )
        return false;
      return !avoid.some((r) => r.right > box.left && r.left < box.right && r.top < box.bottom && r.bottom > box.top) && !inkUnder(document, box, el);
    });
    if (!flip || !claim()) return leaveGlass();
    const node = document.createElement("span");
    node.setAttribute("aria-hidden", "true");
    node.className = "duh-glass";
    node.style.cssText = `position:absolute;pointer-events:none;left:${28 + flip * 53}px;top:7px;width:40px;height:44px;transform:scaleX(${flip})`;
    // The toes flatten against the pane before the little heel. Just the imprint in reduced motion.
    const ink = root.dataset.theme === "dark" || root.dataset.themeMode === "evening" ? "#ffbd86" : "#984623";
    node.innerHTML = `<svg viewBox="0 0 40 44" width="40" height="44" fill="${ink}" focusable="false">
      <g>
        <defs><linearGradient id="duh-fur" x2="0" y2="1">
          <stop stop-color="#726059"/><stop offset=".59" stop-color="#453d41"/><stop offset="1" stop-color="#42363c" stop-opacity="0"/>
        </linearGradient></defs>
        <path fill="url(#duh-fur)" d="M9 42Q13 36 6 29C0 24 -1 14 6 14Q6 4 14 7Q20 -1 25 8Q33 6 33 16Q40 21 34 27Q32 33 35 42Z"/>
        <path fill="none" stroke="#f8e0cb" stroke-linecap="round" stroke-width="1.2" d="M3 24Q-1 15 6 14Q6 6 12 7M15 6Q21 0 24 7M27 9Q32 9 32 15"/>
      </g>
      <g transform="rotate(-13 20 22)">
        <ellipse cx="8.8" cy="17" rx="3" ry="4.5" transform="rotate(-25 9 17)"/>
        <ellipse cx="16.1" cy="11.8" rx="3.3" ry="5"/>
        <ellipse cx="24.5" cy="12.3" rx="3.3" ry="5" transform="rotate(12 24 12)"/>
        <ellipse cx="31" cy="18" rx="2.8" ry="4.3" transform="rotate(27 31 18)"/>
        <path d="M10 28C10 25 13 25 15 21C17 17 23 18 25 22C28 25 31 26 29 30C27 34 23 31 20 32C15 33 9 33 10 28Z"/>
      </g>
      <path fill="none" stroke="#f9e9cb" stroke-linecap="round" d="M8 14L10 11M14 12L18 7M16 25L21 19M19 26L21 24M27 12L29 10"/>
      </svg>`;
    const [fur, pads, sheen] = node.firstChild.children;
    paw = { node, fur, pads, sheen, since: s.time, print: reduced.matches };
    if (paw.print) {
      fur.remove();
      sheen.remove();
      node.style.opacity = "0.66";
    } else {
      pads.setAttribute("fill", "#efa980");
      obey(life.asked("gesture"));
      playAct(GLASS_HELLO.name, "gesture", { built: GLASS_HELLO, flip });
    }
    el.prepend(node);
  }
  function drawGlass() {
    if (paw.print) {
      if (s.time - paw.since >= 3 || !atRest()) leaveGlass();
      return;
    }
    if (act?.name !== GLASS_HELLO.name) return leaveGlass();
    const t = player.time;
    const press = smoothstep((t - 0.09) / 0.32) * smoothstep((2.68 - t) / 0.4);
    const tap = smoothstep(1 - Math.min(Math.abs(t - 1.46), Math.abs(t - 2.06)) / 0.17);
    // The reflection stays on the pane while the paw rolls onto it, leaving a fading print.
    const mark = smoothstep((t - 0.21) / 0.18) * smoothstep((2.87 - t) / 0.46);
    paw.fur.setAttribute("opacity", String(0.84 * press));
    paw.fur.setAttribute("transform", `rotate(${(press - 1) * 17 + tap * 4} 20 30) translate(0 ${(1 - press) * 7})`);
    paw.pads.setAttribute("opacity", String((0.89 + 0.11 * tap) * mark));
    paw.pads.setAttribute(
      "transform",
      `rotate(-13 20 22) translate(20 22) scale(${0.82 + 0.15 * press + 0.11 * tap} ${0.9 + 0.08 * press - 0.04 * tap}) translate(-20 -22)`
    );
    paw.sheen.setAttribute("opacity", String((0.24 + 0.66 * tap) * press));
  }
  function autonomous() {
    if (compact || cursor?.overBody || !canAct() || !quietPage() || life.state !== "rest") return;
    // The ordinary quiet period has ended; spontaneous motion owns its pose
    // again, rather than indefinitely treating an old invitation as direct play.
    placementOwned = false;
    if (morphUntil && s.time > morphUntil) {
      portrait?.change("dot", false);
      morphUntil = 0;
    }
    if (s.time > nextMorph && !morphUntil && !peeking) {
      portrait?.change(idleDuhForm(look.id, formIndex++), false);
      model.pet();
      nextMorph = s.time + 14 * life.temperament.often;
      morphUntil = s.time + 6;
    }
  }
  // A walk to another perch, when the life machine asks for one, in the temperament's manner.
  function wander({ speed, arms, roll = true }) {
    const direction = outings % 2 ? 1 : -1,
      b = restBounds(model.bounds()),
      keep = restObstacles();
    // Mostly a toddle of a step or two; every third trip a longer roll.
    const far = roll && outings % 3 === 2;
    for (const [dx, dy] of [
      [direction * (far ? 360 : 90 + (outings % 4) * 35), 0],
      [-direction * (far ? 340 : 76), 0],
      [direction * 76, 0],
      [0, -62],
      [0, 62],
    ]) {
      const target = { x: clamp(s.x + dx, b.left + 18, b.right - 18), y: clamp(s.y + dy, b.top + 8, b.bottom - 8) };
      const kind = !roll ? (dy ? "hop" : "walk") : outings % 2 ? "roll" : "hop";
      // A gap wide enough to pass through can still be too close to a line or a control to stay.
      // Check the destination against the same margins as perch() before committing to the walk.
      if (Math.hypot(target.x - s.x, target.y - s.y) <= 30 || !restClear(target.x, target.y, keep)) continue;
      if (startOuting(target, kind, { speed, arms, life: true })) return true;
    }
    return false;
  }

  // ---- The repertoire on the page.
  const narrow = () => view.width < 600;
  // Turn the eyes, never the hit target. A soft centre keeps a pass over the nose continuous.
  // Beyond arm's reach the eyes drift back to the page, even before the pointer leaves it.
  const pointerGaze = (rest = [0, 0]) => {
    if (!cursor) return rest;
    const dx = cursor.x - s.x,
      dy = cursor.y - s.y,
      d = Math.hypot(dx, dy);
    const fade = smoothstep((d - DUH_LIFE_TIMING.attendRadius) / 150);
    const strength = (1 - fade) / Math.hypot(16, d);
    return [dx * strength + rest[0] * fade, dy * strength + rest[1] * fade];
  };
  const overHead = (x, y) => y < s.y - 6 && Math.abs(x - s.x) < 30;
  // Room for a piece where Duh is: inside the view, below the top bar, and over nothing anyone reads.
  function roomFor(name, flip = 1) {
    const b = duhActBounds(DUH_ACTS[name], flip);
    const r = { left: s.x + b.left, right: s.x + b.right, top: s.y + b.top, bottom: s.y + b.bottom };
    if (r.left < view.left + 2 || r.right > view.left + view.width - 2) return false;
    if (r.top < Math.max(view.top + 2, edgeStats.barBottom + 2) || r.bottom > view.top + view.height - view.bottom - 2) return false;
    return !obstacles.some((o) => o.right > r.left && o.left < r.right && o.bottom > r.top && o.top < r.bottom);
  }
  // A climb: an edge Duh could sit on, its box's side within a few steps, the climb up beside it in
  // the margin and the seat at the top clear of anything read.
  function climbPlan() {
    const ground = s.y + 30,
      offsetY = scrollY - edgeScroll.y;
    let best = null;
    for (const edge of edges) {
      if (edge.kind !== "sit" || edge.bar) continue;
      const y = edge.y - (edge.fixed ? 0 : offsetY),
        H = ground - y;
      if (H < 100 || H > 220) continue;
      for (const [end, flip] of [
        [edge.x1, 1],
        [edge.x2, -1],
      ]) {
        const W = (end - flip * DUH_HOLD.inset - s.x) * flip;
        if (W < 24 || W > 72 || (best && best.score < W + H * 0.2)) continue;
        const near = s.x + flip * (W - 2),
          column = { left: Math.min(s.x, near) - 30, right: Math.max(s.x, near) + 4, top: y + 4, bottom: s.y + 30 };
        if (obstacles.some((o) => o.right > column.left && o.left < column.right && o.bottom > column.top && o.top < column.bottom)) continue;
        if (inkUnder(document, sitZone(end, y), el)) continue;
        best = { score: W + H * 0.2, H, W, flip, edge, x: end, y };
      }
    }
    return best && { ...best, act: makeDuhClimb(best.H, best.W) };
  }
  // What it could do here and now, worked out only when the life machine asks.
  function available() {
    const names = [];
    for (const name of DUH_ACTIVITIES) {
      if (name === "climb" ? climbPlan() : roomFor(name, 1) || roomFor(name, -1)) names.push(name);
    }
    return names;
  }
  function playAct(name, kind, { tempo = 1, flip = 1, hold: instrument = null, bpm = 96, built = null, plan = null } = {}) {
    if (!player.play(built || name, { tempo, flip, hold: instrument, bpm })) return false;
    // Whatever pose it had blends into the new piece over a quarter of a second.
    blendFrom = lastPose;
    blendAt = 0;
    act = { name, kind, flip, hold: instrument, plan };
    actsPlayed++;
    // It does not change shape in the middle of a piece or straight after one.
    nextMorph = Math.max(nextMorph, s.time + 12);
    el.dataset.act = name;
    request();
    return true;
  }
  function stopAct(keepMusic = false) {
    if (!act || (keepMusic && act.kind === "loop")) return;
    player.stop();
    act = null;
    actPose = null;
    // Stopped part way through (a climb is 110 px up the side of a box), it stays where the piece had its
    // body rather than dropping back to the piece's start in a frame (December 9); a piece after it blends
    // in from there.
    if (lift[0] || lift[1]) {
      s.x += lift[0];
      s.y += lift[1];
      lift = [0, 0];
      if (lastPose) lastPose = { ...lastPose, body: [0, 0, ...lastPose.body.slice(2)] };
      layoutDirty = true;
    }
    delete el.dataset.act;
  }
  // A piece came to its end: carry over where it ended, then tell the life machine.
  function finishAct(pose) {
    const done = act;
    act = null;
    delete el.dataset.act;
    if (done.name === "step-aside") {
      const x = s.x + pose.body[0];
      if (clearAt(x, s.y, obstacles, 96)) s.x = x;
      layoutDirty = true;
    }
    if (done.name === "climb" && done.plan) {
      // Seated on the edge it climbed. If the page moved under it meanwhile, it lets go instead.
      s.x += pose.body[0];
      s.y += pose.body[1];
      const p = done.plan;
      if (!attach({ edge: p.edge, kind: "sit", x: p.x, y: p.y }, "climb")) model.toss(0, 0);
    }
    if (done.kind === "music" && done.name === "music-in" && musicPiece) {
      startLoop();
      return;
    }
    if (done.kind === "roam") {
      roamOn();
      return;
    }
    life.finished(done.kind === "activity" ? done.name : null);
  }
  // Carry out what the life machine decided.
  function obey(commands) {
    for (const c of commands) {
      if (c.do === "stop") {
        stopAct(true);
        if (outing?.life) {
          outing = null;
          tilt = 0;
          model.cancel();
        }
      } else if (c.do === "gesture") {
        if (c.pat && s.state === "PLAY") {
          // A pat replaces the plain pet's bounce with the temperament's own answer.
          s.state = "REST";
          s.squashV = 0;
        }
        const flip = cursor && !c.pat ? (cursor.x < s.x ? -1 : 1) : 1;
        let name = c.name;
        if (name === "step-aside" && !clearAt(s.x - 18 * flip, s.y, obstacles, 96)) name = "lean";
        const free = c.pat ? !hold && !outing && pointerId === null && visible && !still() : canAct();
        if (!free || !roomFor(name, flip) || !playAct(name, "gesture", { tempo: c.tempo, flip })) life.finished();
      } else if (c.do === "activity") {
        let started = false;
        if (canAct()) {
          if (c.name === "climb") {
            const plan = climbPlan();
            started = Boolean(plan) && playAct("climb", "activity", { tempo: c.tempo, flip: plan.flip, built: plan.act, plan });
          } else {
            const flip = roomFor(c.name, 1) ? (roomFor(c.name, -1) && actsPlayed % 2 ? -1 : 1) : roomFor(c.name, -1) ? -1 : 0;
            started = flip !== 0 && playAct(c.name, "activity", { tempo: c.tempo, flip });
          }
        }
        if (started) notify(`duh: ${DUH_ACTS[c.name].label.toLowerCase()}.`);
        else life.finished();
      } else if (c.do === "walk") {
        if (!canAct() || !wander(c)) life.finished();
        else request();
      } else if (c.do === "music") startMusic(c.piece, c.change);
      else if (c.do === "music-end") endMusic();
      else if (c.do === "aside") goAside(c.side);
      else if (c.do === "roam") {
        if (!canAct() || !playAct("stretch", "roam", { tempo: life.temperament.tempo })) life.finished();
      } else if (c.do === "return") backAside();
      else if (c.do === "rest") restPose = DUH_RESTS[c.pose] || DUH_RESTS.tucked;
    }
    if (commands.length) request();
  }

  // ---- Music: it drops what it is doing, takes up the instrument for the piece, and bows at the end.
  function startMusic(piece, change = false) {
    musicPiece = piece;
    if (hold) letGo({ hop: 60, fall: !still() });
    stopAct();
    if (outing && yields()) {
      outing = greetTarget = null;
      hugUntil = 0;
      model.cancel();
    }
    notify(piece.title ? `duh listens to ${piece.title}.` : "duh listens.");
    // A change of piece goes straight to the new loop; a first piece starts with a beat of surprise.
    // On a long trip back to the floor the landing is already an entrance.
    if (still() ? musicReady() : atRest(true)) {
      if (change || still() || arrival) startLoop();
      else playAct("music-in", "music", { tempo: 1, hold: piece.hold });
    }
  }
  // Under Pause motion or reduced motion the music pose is held, not played.
  const musicReady = () => visible && s.state === "REST" && !outing && !slide && !hold && pointerId === null;
  const playingMusic = () => act?.kind === "loop" || act?.kind === "music";
  function loopBpm() {
    return musicPiece.bpm / (life.temperament.halfTime ? 2 : 1);
  }
  function startLoop() {
    if (!musicPiece) return;
    const loop = DUH_HOLD_LOOP[musicPiece.hold] || "music-deck";
    playAct(loop, "loop", { hold: musicPiece.hold, bpm: loopBpm() });
  }
  function endMusic() {
    const piece = musicPiece;
    // The bow owns its instrument. A new gesture may interrupt the bow
    // before its final frame, but the record has already stopped.
    musicPiece = null;
    if (act && (act.kind === "loop" || act.name === "music-in") && !still()) {
      stopAct();
      playAct("music-out", "music", { tempo: 1, hold: piece?.hold });
    } else {
      stopAct();
      life.finished();
    }
  }
  function checkMusic() {
    clearTimeout(musicTimer);
    const evidence = window.siteSound?.evidence?.();
    let piece = duhPieceFor(evidence);
    if (evidence?.musicOn && !piece) {
      // Music is on but nothing says what: after a moment it is the page's own score.
      heard.since ||= s.time;
      if (s.time - heard.since > DUH_LIFE_TIMING.musicUnknown) piece = { key: "unknown", ...DUH_PIECES.unknown };
    } else heard.since = 0;
    const key = piece?.key ?? null;
    if (key !== heard.key && (piece || !evidence?.musicOn)) {
      heard.key = key;
      obey(life.music(piece));
    }
    if (evidence?.musicOn) musicTimer = setTimeout(checkMusic, 1200);
  }
  window.addEventListener("siteSoundChange", () => setTimeout(checkMusic, 60));

  // ---- Aside: it learned to keep out of the way. Small, at its side, only breath and eyes.
  function asideX(side) {
    const b = model.bounds();
    return side === "left" ? b.left + 6 : b.right - 6;
  }
  // A clear place at the side, as near its present height as there is one: the margin beside a card
  // or a picture is often taken at exactly this height.
  function asideSpot(side) {
    const b = model.bounds(),
      edge = asideX(side),
      inward = side === "left" ? 1 : -1,
      // On a page whose content runs nearly to the edge there is no margin: it keeps within the side band.
      band = view.width * DUH_LIFE_TIMING.asideBand * 0.9;
    for (let step = 0; step * 40 <= band - 40; step++) {
      const x = edge + inward * step * 40;
      for (const dy of [0, 60, -60, 120, -120, 200, -200, 300, -300, 420, -420]) {
        const y = s.y + dy;
        if (y < b.top + 8 || y > b.bottom - 8) continue;
        if (clearAt(x, y, obstacles, 96)) return { x, y };
      }
    }
    // Further up or down the screen, if somewhere in the band is clear at all.
    const p = chooseDuhPerch(view, b, { x: edge, y: s.y }, obstacles, main?.getBoundingClientRect());
    if (p && (side === "left" ? p.x < view.left + band : p.x > view.left + view.width - band)) return p;
    return { x: edge, y: s.y };
  }
  function goAside(side) {
    stopAct();
    notify("duh will keep to the side. Pick it up and set it down to invite it back.");
    // A retreat comes first; the margin is taken later, once it is free again.
    if (s.state === "RETREAT" || model.evidence().retreatPending) return;
    const target = asideSpot(side);
    if (Math.abs(target.x - s.x) < 8) return;
    moveAside(target);
  }
  function backAside() {
    if (!life.aside) return;
    if (outing?.life) outing = null;
    const target = asideSpot(life.aside);
    if (Math.abs(target.x - s.x) > 8) moveAside(target);
  }
  // To its side by a trip (a slide under reduced motion), if the spot there is clear, and kept where it
  // went, as a hand-placed Duh is, until the page scrolls. It used to be put there outright when it was
  // busy or the way was blocked (December 9: never a jump).
  function moveAside(target) {
    if (clearAt(target.x, target.y, obstacles, 96) && pointerId === null && !["HELD", "AIRBORNE"].includes(s.state)) {
      if (hold) letGo({ fall: false });
      travelTo(target, { placed: true });
      parked = false;
    } else layoutDirty = true;
  }
  // After a long quiet, aside: it stretches, then hops along its margin away from where the pointer was.
  function roamOn() {
    const b = model.bounds();
    const away = cursor && cursor.y > s.y ? -1 : 1;
    for (const dy of [away * 150, -away * 150, away * 80]) {
      const target = { x: s.x, y: clamp(s.y + dy, b.top + 8, b.bottom - 8) };
      if (Math.abs(target.y - s.y) > 30 && startOuting(target, "hop", { life: true })) return;
    }
    life.finished();
  }
  function impact(event) {
    if (!still() && s.time < audibleFlightUntil && event.speed > 80)
      gestureSound("land", event.speed * (0.58 + 0.42 * launchStrength), event.target?.reading ? "soft" : "hard");
    if (still() || readingLink || event.speed < 460 || s.time - lastImpact < 0.6 || getSelection()?.toString()) return;
    lastImpact = s.time;
    const close = event.target
      ? [event.target]
      : heavy.filter(({ rect: r }) => event.x > r.left - 100 && event.x < r.right + 100 && event.y > r.top - 100 && event.y < r.bottom + 100);
    for (const { node, rect, blockRect, reading } of close) {
      if (displaced.length >= 3 || displaced.some((p) => p.node === node)) continue;
      const box = blockRect || rect;
      const strength = clamp(event.speed / (reading ? 260 : 380), 1.5, reading ? 4 : 3);
      const dx = clamp(-(event.nx || -Math.sign(s.vx)) * strength, -Math.max(0, box.left - 6), Math.max(0, innerWidth - box.right - 6));
      const dy = clamp(-(event.ny || 0.2) * strength, -2, 2);
      const lever = clamp((event.y - (box.top + box.height / 2)) / Math.max(15, box.height / 2), -1, 1);
      const angle = clamp(
        (dx * lever - dy * Math.sign(event.x - box.left - box.width / 2)) * (reading ? 0.075 : 0.55),
        reading ? -0.35 : -1.8,
        reading ? 0.35 : 1.8
      );
      const residue = reading ? 0.22 : 0.3;
      // A small damped impulse around the contact, with the original semantic
      // nodes intact. Heavy objects have lower travel and slower settling.
      const keys = [0, 1, -0.42, 0.2, -0.07, residue].map((v, i) => ({
        translate: dx * v + "px " + dy * v + "px",
        rotate: angle * v + "deg",
        offset: [0, 0.16, 0.4, 0.63, 0.83, 1][i],
      }));
      const a = node.animate(keys, { duration: reading ? 650 : 1100, fill: "forwards", composite: "add", easing: "ease-in-out" });
      animations.add(a);
      displaced.push({ node, rect: box, dx: dx * residue, dy: dy * residue, angle: angle * residue, animation: a });
      pageContacts++;
    }
    tidyAt = s.time + 1.4;
    if (!close.some((t) => !t.reading) || pieces.length) return;
    for (const { node, rect: r } of parts) {
      if (r.bottom < 80 || r.top > innerHeight - 50) continue;
      const ghost = document.createElement("span");
      ghost.className = "duh-loose-piece";
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = node.textContent;
      const textStyle = getComputedStyle(node);
      ghost.style.font = textStyle.font;
      ghost.style.color = textStyle.color;
      ghost.style.left = `${r.left}px`;
      ghost.style.top = `${r.top}px`;
      document.body.append(ghost);
      const opacity = node.style.opacity;
      node.style.opacity = "0.25";
      const dx = clamp((r.left - event.x) * 0.25, -70, 70),
        dy = clamp(70, 0, innerHeight - r.bottom - 30);
      ghost.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 5}deg)`;
      const a = ghost.animate(
        [
          { transform: "translate(0) rotate(0)" },
          { transform: `translate(${dx * 0.4}px,-18px) rotate(${dx / 10}deg)`, offset: 0.35 },
          { transform: ghost.style.transform },
        ],
        { duration: 650, easing: "cubic-bezier(.2,.65,.3,1)" }
      );
      animations.add(a);
      a.finished.then(() => animations.delete(a)).catch(() => {});
      pieces.push({ ghost, source: node, opacity });
    }
    tidyAt = s.time + 3;
  }
  // Only read the house clock when the next activity is due, never on a frame
  // tick. The sun control also previews uncommitted hours while it is dragged.
  let previewMinute = window.siteTime?.preview;
  window.addEventListener("siteTimeChange", ({ detail }) => {
    if (detail?.committed) previewMinute = detail.preview;
  });
  let pacific;
  function activityMinute() {
    if (Number.isFinite(previewMinute)) return previewMinute;
    pacific ??= new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", hour: "2-digit" });
    return Number(pacific.format(new Date())) * 60;
  }
  // The life machine's clock is Duh's own (s.time), which also runs on the slow idle tick, so a
  // quiet minute counts while the frame loop sleeps.
  function live(dt) {
    const lifeDt = Math.max(0, s.time - lifeClock);
    lifeClock = s.time;
    const near = Boolean(cursor && fine.matches && Math.hypot(cursor.x - s.x, cursor.y - s.y) < DUH_LIFE_TIMING.attendRadius);
    if (glassDue) offerGlass(near);
    obey(
      life.step(lifeDt, {
        still: still(),
        hidden: document.hidden,
        // Peeking from the bottom edge it keeps its seat: no walks or pieces over the words above it.
        busy: !canAct() || peeking || Boolean(compact),
        quiet: quietPage(),
        near,
        // A visitor reaching for Duh must be able to take hold without a wave or step aside.
        resting: near && !cursor.overBody && s.time - cursor.at > 0.3,
        phone: narrow(),
        // Worked out only when an activity is due.
        get minute() {
          return activityMinute();
        },
        get available() {
          return available();
        },
      })
    );
    // Aside, and somewhere else (a throw that did not reach the side, a page that loaded it elsewhere):
    // it goes back to its side, trying again now and then if the way is not clear.
    // Seated on an edge or just set down counts as free here: only a hand, a flight or a piece holds it.
    const free = visible && !still() && !navigating() && pointerId === null && !act && !outing && !["AIRBORNE", "HELD", "RETREAT"].includes(s.state);
    const band = view.width * DUH_LIFE_TIMING.asideBand;
    const offSide = life.aside === "left" ? s.x > view.left + band : s.x < view.left + view.width - band;
    if (life.state === "aside" && free && initialized && s.time > asideTry && offSide) {
      asideTry = s.time + 5;
      backAside();
    }
    // Music: once it is free again (after a grab, a throw, a scroll) it takes the loop back up.
    if (life.state === "music" && musicPiece && !act && (canAct() || (still() && musicReady()))) startLoop();
    // A trip or a piece that ended some other way (a grab, a scroll) leaves nothing to wait for.
    if (["walk", "activity", "attend", "roam", "music-out"].includes(life.state) && !act && !outing) life.finished();
    actPose = null;
    if (act) {
      const pose = player.step(dt, { still: still(), pointer: pointerGaze() });
      if (!pose) act = null;
      else {
        blendAt += still() ? 1 : dt;
        actPose = blendFrom ? blendDuhPoses(blendFrom, pose, smoothstep(blendAt / 0.25)) : pose;
        if (blendAt >= 0.25) blendFrom = null;
        if (pose.done) {
          finishAct(pose);
          actPose = null;
        }
      }
    }
    // Peeking, its hands are on the edge it peeks over.
    if (!actPose && !act && sink > 0.02) actPose = PEEK_POSE;
    // On a crowded screen the song keeps playing below the edge. Borrow the
    // musician's tilt and squash on each beat, without lifting the instrument
    // into the text. The same loop continues when there's room to stand up.
    if (actPose && playingMusic() && sink > 0.02) {
      const [, , tilt, squash] = actPose.body;
      const listener = still() ? PEEK_POSE : { ...PEEK_POSE, body: [0, 0, tilt, squash, 0], blink: actPose.blink };
      actPose = blendDuhPoses(actPose, listener, smoothstep(sink));
    }
    // At rest, the temperament's own pose: Graphite noir keeps its arms folded.
    if (!actPose && restPose.show > 0 && life.state !== "music" && !act && musicReady() && !walkSettling && !arrival && s.time >= seatedUntil)
      actPose = restAsPose(restPose);
    if (paw) drawGlass();
    lastPose = actPose;
  }
  const PEEK_POSE = Object.freeze({
    body: [0, 0, 0, 0, 0],
    // Mittens on the edge either side of it, the arms behind the body, as over a wall.
    arms: [
      [-31, PEEK.eyes - 3, 1],
      [31, PEEK.eyes - 3, 1],
    ],
    legs: [
      [-10, 30, 0],
      [10, 30, 0],
    ],
    knees: null,
    gaze: [0, -0.12],
    mood: "content",
    show: 1,
    front: false,
    blink: false,
    prop: null,
  });
  const restAsPose = (key) => ({
    body: key.b,
    arms: key.a,
    legs: key.l,
    knees: key.k,
    gaze: key.e,
    mood: key.m,
    show: key.show,
    front: key.front,
    blink: false,
    prop: null,
  });
  function finishTidy() {
    outing = null;
    s.state = "TIDY";
    s.mood = "happy";
    tidyUntil = s.time + 1.1;
    repairs++;
    for (const { node, dx, dy, angle, animation } of displaced) {
      animation.cancel();
      animations.delete(animation);
      animations.add(
        node.animate(
          [
            { translate: dx + "px " + dy + "px", rotate: angle + "deg" },
            { translate: dx * 0.8 + "px " + dy * 0.8 + "px", rotate: angle * 0.8 + "deg", offset: 0.25 },
            { translate: "0px 0px", rotate: "0deg" },
          ],
          { duration: 1000, composite: "add", easing: "ease-in-out" }
        )
      );
    }
    for (const { ghost } of pieces)
      animations.add(
        ghost.animate([{ transform: ghost.style.transform }, { transform: "translate(0) rotate(0)" }], {
          duration: 1000,
          fill: "forwards",
          easing: "ease-in-out",
        })
      );
  }
  function tidy() {
    if (still()) {
      restorePieces();
      return;
    }
    tidyAt = Infinity;
    const r = displaced[0]?.rect || parts[0]?.rect;
    if (r) {
      gaze = [(r.left + r.width / 2 - s.x) / 100, (r.top - s.y) / 100];
      const b = model.bounds();
      for (const target of [
        { x: r.left - 54, y: r.top + r.height / 2 },
        { x: r.right + 54, y: r.top + r.height / 2 },
        { x: s.x, y: s.y - 18 },
      ]) {
        if (target.x > b.left && target.x < b.right && target.y > b.top && target.y < b.bottom && startOuting(target, "tidy")) return;
      }
    }
    finishTidy();
  }
  // A little smaller when it keeps aside.
  const smallTarget = () => (life.aside ? 1 : 0);
  const tuckTarget = () => (s.state === "RETREAT" ? 1 : 0);
  // Peeking, it sinks half behind the bottom edge; called (a tap, a focus, a recall), held, flying, on a
  // trip or in a piece other than the music, it is all the way out.
  const sinkTarget = () =>
    peeking &&
    s.time >= calledUntil &&
    (!act || playingMusic()) &&
    !outing &&
    !slide &&
    !hold &&
    pointerId === null &&
    ["REST", "PLAY"].includes(s.state)
      ? 1
      : 0;
  // Where the element sits: Duh's place plus a piece's lift, a little smaller when it keeps aside.
  function placeEl() {
    const k = compact ? 0.68 : 1 - 0.22 * asideSmall;
    const x = s.x + lift[0],
      y = s.y + lift[1] + sink * peekDepth();
    const offset = compact ? 29 * (1 - k) : 0;
    el.style.transform = `translate3d(${x - 48}px,${y - offset - 47}px,0)` + (k < 0.999 ? ` scale(${k.toFixed(3)})` : "");
    // The direct gesture owns Duh. During an automatic trip, type, buttons
    // and the picture stay in front even if the page reflows under the path.
    const movement = outing || slide;
    // A drop is still grabbable at its origin. The departing body is in
    // front of the card until it starts to move off the visitor's hand.
    const dropped = movement?.placed && handSpot && Math.hypot(s.x - movement.trip.from.x, s.y - movement.trip.from.y) < 24;
    const moving = movement || (sink > 0 && sink < 1 && s.time >= calledUntil);
    const blocks =
      moving && !dropped ? obstacles : picture && !placementOwned && pointerId === null && !hold && s.state === "REST" ? [picture] : null;
    el.style.clipPath = blocks ? duhTravelClip(x, y + 29 * (1 - k) - offset, k, blocks, 16) : "";
  }
  // Give a busy first paint two steady frames before the entrance. The
  // deadline is independent of asset loading. A still pose needs no runway.
  const mountedAt = performance.now();
  let entranceFrame = null,
    steady = 0;
  function frame(now) {
    if (recallDesk) {
      raf = 0;
      return;
    }
    // A scroll or resize at startup defers the first placement. Keep the
    // hidden companion out of the tab order until it has a seat.
    if (!arrived && navigating()) {
      raf = requestAnimationFrame(frame);
      return;
    }
    if (!arrived && !still() && performance.now() - mountedAt < 320) {
      steady = entranceFrame !== null && now - entranceFrame <= 34 ? steady + 1 : 0;
      entranceFrame = now;
      if (steady < 2) {
        raf = requestAnimationFrame(frame);
        return;
      }
    }
    const frameStart = performance.now();
    phaseAt = frameStart;
    for (const key in phases) phases[key] = 0;
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    const previousState = s.state;
    // A piece under way is not stopped mid-step to measure the page again (a full measure of a long page
    // is a frame of 100 ms and more on a slow phone, December 8): a change elsewhere on the page waits for
    // the piece to end, for at most 4 s. An idle scroll is measured once it settles.
    if ((layoutDirty || edgesDirty) && !navigating()) {
      if (act && !still() && (dirtySince === null || s.time - dirtySince < 4)) dirtySince ??= s.time;
      else {
        scan();
        dirtySince = null;
      }
    }
    phase("scan");
    const fromX = s.x,
      fromY = s.y;
    if (!paused) for (const contact of model.step(dt, reduced.matches)) impact(contact);
    if (throwPending && s.state === "AIRBORNE" && enterDesk()) return;
    if (s.state === "AIRBORNE" && !hold && !still()) catchEdge(fromX, fromY);
    // A fall in the open ends with a squash and getting up on its legs.
    if (previousState === "AIRBORNE" && !["AIRBORNE", "HELD"].includes(s.state) && !hold && !still()) getUpAt = s.time;
    // Where a throw ended: at the side of the screen, twice in a visit, and it learns to keep there.
    // A throw counts for the side it reached in flight: a hard one bounces off the edge of the screen
    // and lands nearer the middle, but it was still sent to that side.
    if (throwPending) {
      const band = view.width * DUH_LIFE_TIMING.asideBand;
      // A side it reached in the direction it was thrown (the drag from pick-up to release). Velocity
      // cannot tell: a hard throw meets the edge of the screen and turns back within a frame.
      if (s.x < view.left + band && throwDir < 0) throwSide = "left";
      else if (s.x > view.left + view.width - band && throwDir > 0) throwSide = "right";
    }
    if (throwPending && previousState === "AIRBORNE" && s.state !== "AIRBORNE") {
      throwPending = false;
      obey(life.thrown(throwSide));
    }
    if (outing?.kind === "journey") stepTrip(dt);
    else if (outing && !still()) {
      const t = s.time - outing.at - (outing.lead || 0);
      s.state = outing.kind === "tidy" ? "TIDY" : "PLAY";
      if (t < 0) {
        // Only the eyes have moved so far.
      } else if (t < outing.windup) s.squash = Math.sin(((t / outing.windup) * Math.PI) / 2) * (outing.kind === "walk" ? 0.05 : 0.15);
      else {
        const u = clamp((t - outing.windup) / outing.duration, 0, 1),
          eased = outing.profile ? outing.profile.at(t - outing.windup) : u * u * u * (10 + u * (-15 + 6 * u));
        const nx = outing.from.x + (outing.to.x - outing.from.x) * eased;
        const ny = outing.from.y + (outing.to.y - outing.from.y) * eased - Math.sin(u * Math.PI) * outing.arc;
        elevation = Math.sin(u * Math.PI) * outing.arc;
        groundY = ny + elevation;
        s.ax = clamp(((nx - s.x) / dt - s.vx) / dt, -16000, 16000);
        s.ay = clamp(((ny - s.y) / dt - s.vy) / dt, -16000, 16000);
        s.vx = (nx - s.x) / dt;
        s.vy = (ny - s.y) / dt;
        s.x = nx;
        s.y = ny;
        tilt =
          outing.kind === "roll"
            ? Math.sin(u * Math.PI) * Math.sign(outing.to.x - outing.from.x) * 0.85
            : outing.kind === "walk"
              ? 0
              : Math.sin(u * Math.PI * 2) * 0.12;
        if (outing.kind === "roll" && look.smudge && (!lastSmudge || Math.hypot(s.x - lastSmudge.x, s.y - lastSmudge.y) > 9)) {
          lastSmudge = { x: s.x, y: s.y };
          smudge(s.x, s.y + 25);
        }
        if (u === 1) {
          // A trip the life machine asked for is reported done by live() once nothing is under way.
          const kind = outing.kind;
          outing = null;
          tilt = 0;
          elevation = 0;
          s.vx = s.vy = 0;
          s.squashV = kind === "walk" ? 0.6 : 2;
          lastSmudge = null;
          if (kind === "walk") {
            s.state = "REST";
            walkSettling = true;
            // Sometimes it plops down to sit when it arrives.
            if (Math.random() < 0.45) {
              seatedUntil = s.time + 2.2 + Math.random();
              s.squashV = 2.6;
            }
          } else if (kind === "greet") {
            greetTarget = null;
            hugUntil = s.time + 1.1;
          } else if (kind === "tidy") finishTidy();
          else s.state = "REST";
        }
      }
    }
    const wasSliding = Boolean(slide);
    if (wasSliding) stepSlide(dt);
    // Just arrived: a roll wobbles on the spot, a jog's lean back from the skid springs past upright.
    if (arrival) {
      const a = !outing && !hold && pointerId === null && !act && !still() ? duhArrival(arrival.trip, s.time - arrival.at) : null;
      if (a) {
        tilt = a.tilt;
        tripTilt = true;
      } else arrival = null;
    }
    if (tripTilt && !arrival && outing?.kind !== "journey") {
      tilt = 0;
      tripTilt = false;
    }
    if (hold) updateHold(dt);
    if ((outing?.kind === "walk" || walkSettling) && !still()) {
      gaitPose = gait.update(dt, s.x, outing?.kind === "walk" ? clamp(s.vx, -120, 120) : 0);
      // Now and then a step wobbles too far and it catches itself.
      if (gaitPose.landed && s.time - wobbleAt > 1.2 && Math.random() < 0.14) wobbleAt = s.time;
      if (!outing && gaitPose.idle) walkSettling = false;
    } else if (walkSettling) walkSettling = false;
    if ((greetTarget || hugUntil) && !still()) s.state = "PLAY";
    if (hugUntil && s.time >= hugUntil) {
      hugUntil = 0;
      s.state = "REST";
    }
    if ((pieces.length || displaced.length) && s.state === "REST" && s.time > tidyAt) tidy();
    effort = tidyUntil ? Math.sin((tidyUntil - s.time) * Math.PI * 3) * 0.5 + 0.5 : 0;
    if (tidyUntil) s.squash = Math.sin((tidyUntil - s.time) * Math.PI * 4) * 0.08;
    if (tidyUntil && s.time > tidyUntil) {
      restorePieces();
      s.state = "REST";
      s.mood = "content";
    }
    if (previousState !== s.state) {
      if (s.state === "RETREAT") {
        restorePieces();
        notify("Taking a little breather. Tap the tucked-up duh to invite it back.");
      }
      if (s.state === "REST") {
        perch();
        if (previousState === "RETREAT") notify("Back again.");
      }
    }
    // Nothing leaves duh resting on a card, a canvas or a line of text: if something ended its
    // jump off them early, it settles again from where it stopped.
    if (
      !outing &&
      !slide &&
      !parked &&
      // A peek is a seat chosen because nothing was clear; only a change of the page moves it.
      !peeking &&
      !compact &&
      initialized &&
      visible &&
      s.state === "REST" &&
      pointerId === null &&
      !layoutDirty &&
      !navigating() &&
      !clearAt(s.x, s.y, obstacles, 72)
    )
      perch();
    // A pointer resting a little way off may bring it over (if its temperament comes over at all);
    // one resting close by gets a small answer from the life machine instead.
    if (
      cursor &&
      !cursor.overBody &&
      fine.matches &&
      !still() &&
      s.state === "REST" &&
      !act &&
      life.allowApproach() &&
      Math.hypot(cursor.x - s.x, cursor.y - s.y) > DUH_LIFE_TIMING.attendRadius &&
      s.time - cursor.at > 0.7 &&
      s.time > nextGreeting
    )
      greet();
    phase("move");
    if (!navigating()) autonomous();
    phase("choose");
    live(dt);
    phase("life");
    el.dataset.state = s.state;
    el.dataset.mood = s.mood;
    // Not drawn before its first seat on the page is chosen: it comes in from there, never from where it
    // was waiting to be placed.
    el.style.opacity = visible && arrived ? (navigating() && !hold ? "0.22" : "1") : "0";
    tuck += (tuckTarget() - tuck) * (still() ? 1 : 1 - Math.exp(-8 * dt));
    el.dataset.visible = String(visible);
    el.dataset.life = life.state;
    hit.tabIndex = visible ? 0 : -1;
    if (s.state === "RETREAT") hit.setAttribute("aria-label", "Invite duh back");
    else if (!paused) hit.setAttribute("aria-label", "Pet duh");
    if (!outing) {
      if (!["AIRBORNE", "HELD"].includes(s.state)) groundY = s.y;
      else if (s.state === "AIRBORNE") groundY = model.bounds().bottom;
      groundY = Math.max(groundY, s.y);
      elevation = clamp(groundY - s.y, 0, innerHeight);
    }
    updatePointerPolicy();
    const pose = limbTargets();
    // A piece moves the whole element (lift) rather than the body inside the canvas; the shadow stays
    // on the ground beneath.
    lift = actPose ? pose.offset : [0, 0];
    if (actPose) elevation = Math.max(elevation, -lift[1]);
    if (pointerId !== null || outing || slide || ["HELD", "AIRBORNE"].includes(s.state)) peeking = false;
    // A slide can use the full movement allowance on landing. Start sinking
    // on the next frame. A slide waiting to rise out of a peek still runs below.
    if (outing?.kind !== "journey" && !slide?.sunk && !(wasSliding && peeking)) {
      const goal = sinkTarget();
      if (still()) sink = goal > sink ? Math.min(goal, sink + dt / DUH_TRAVEL.sinkRamp) : Math.max(goal, sink - dt / DUH_TRAVEL.sinkRamp);
      else sink += (goal - sink) * (1 - Math.exp(-6 * dt));
      if (Math.abs(sink - goal) < 0.002) sink = goal;
    }
    asideSmall += (smallTarget() - asideSmall) * (still() ? 1 : 1 - Math.exp(-4 * dt));
    phase("pose");
    placeEl();
    phase("place");
    const drawTilt = still() ? 0 : tilt + pose.rock;
    const limbs = rig.update(dt, {
      body: { x: s.x + pose.offset[0], y: s.y + pose.offset[1] },
      tilt: drawTilt + pose.turn,
      show: pose.show,
      targets: pose.targets,
      still: still(),
    });
    phase("limbs");
    const propAt = (p) => {
      if (!p) return null;
      if (p.at === "h0" || p.at === "h1") {
        const end = limbs.limbs[p.at === "h0" ? 0 : 1].end;
        return { ...p, x: end[0], y: end[1] };
      }
      return p.at === "body" ? { ...p, x: s.x + lift[0] + p.x, y: s.y + lift[1] + p.y } : { ...p, x: s.x + p.x, y: s.y + p.y };
    };
    const watching = cursor && !life.aside && !peeking && !compact && canAct();
    const restingGaze = actPose?.gaze || (s.state === "REST" && !outing ? [0, 0] : gaze);
    portrait?.draw({
      dt,
      gaze: still() ? [0, 0] : watching ? pointerGaze(restingGaze) : restingGaze,
      attention: watching ? life.temperament.tempo : 0,
      headPat: Boolean(watching && cursor.overBody && overHead(cursor.x, cursor.y)),
      // A sitter's weight settles it a little onto the ledge.
      squash: still() ? 0 : s.squash + (hold?.kind === "sit" ? 0.06 : 0) + (actPose?.body[3] || 0),
      slowBlink: Boolean(hold),
      mood: paused ? "sleepy" : s.state === "RETREAT" ? "shy" : s.state === "AIRBORNE" ? "alert" : actPose?.mood || s.mood,
      theme: root.dataset.themeMode || "noon",
      blink: s.time < blinkUntil || Boolean(actPose?.blink),
      turn: pose.turn,
      rolling: outing?.kind === "roll" || outing?.trip?.style === "roll",
      performing: Boolean(actPose),
      prop: propAt(actPose?.prop),
      front: pose.front,
      still: still(),
      hug: Boolean(hugUntil) && !still(),
      velocity: [s.vx, s.vy],
      acceleration: [s.ax, s.ay],
      held: s.state === "HELD",
      tuck,
      grounded:
        !["AIRBORNE", "HELD"].includes(s.state) && (!outing || (outing.kind === "journey" && outing.trip.style !== "roll" && !outing.now?.air)),
      tilt: drawTilt,
      effort: still() ? 0 : effort,
      contactAngle: s.contactAngle,
      look,
      limbs,
      at: [s.x + lift[0], s.y + lift[1]],
      offset: actPose ? [0, 0] : pose.offset,
    });
    phase("draw");
    const footprint = portrait?.contact() || { bottom: 28, halfWidth: 28 };
    // The stylesheet seats the shadow at the resting foot (28 px below the
    // centre). Move with the foot without laying out the page on each step.
    const contactY = elevation > 0.5 ? 0 : footprint.bottom - 28;
    shadow.style.transform =
      "translate(" +
      (clamp(s.vx * 0.003, -5, 5) - lift[0]) +
      "px," +
      (elevation + contactY) +
      "px) scale(" +
      (1 + Math.min(elevation, 160) / 180) * (1 + s.squash * 0.7) * (1 - tuck * 0.38) +
      "," +
      (1 + Math.min(elevation, 160) / 110) +
      ")";
    shadow.style.opacity = hold
      ? "0"
      : String((root.dataset.themeMode === "evening" ? 0.32 : 0.19) * Math.exp(-elevation / 65) * (1 - tuck * 0.45) * (1 - sink));
    frames++;
    const active =
      navigating() ||
      layoutDirty ||
      edgesDirty ||
      slide ||
      arrival ||
      sink !== sinkTarget() ||
      (!still() &&
        (["HELD", "AIRBORNE", "PLAY", "TIDY"].includes(s.state) ||
          outing ||
          navigating() ||
          layoutDirty ||
          Math.abs(tuck - tuckTarget()) > 0.002 ||
          greetTarget ||
          hugUntil ||
          Math.abs(s.squash) > 0.001 ||
          s.time < blinkUntil ||
          portrait?.active() ||
          rig.active() ||
          walkSettling ||
          act ||
          Math.abs(asideSmall - smallTarget()) > 0.002 ||
          sink !== sinkTarget() ||
          s.time - getUpAt < 1 ||
          (hold && (!pendulum.resting() || hold.act || hold.moodUntil || hold.shimmy !== null)) ||
          (hold?.kind === "sit" && s.time - hold.since < 4)));
    // A held still pose breathes through a compositor transition (below); anything that moves
    // takes the canvas back to its plain size.
    if (breathing && !(hold && !still() && !active)) {
      breathing = false;
      canvas.style.transform = "";
    }
    // What a frame of Duh costs on the main thread, for the evidence (two clock reads a frame).
    const cost = performance.now() - frameStart;
    costs.push(cost);
    if (costs.length > 240) costs.shift();
    // The dearest frame since the evidence last asked, and where its time went.
    if (cost > worstFrame.ms) {
      phase("other");
      worstFrame = {
        ms: +cost.toFixed(2),
        act: act?.name || null,
        state: s.state,
        ...Object.fromEntries(Object.entries(phases).map(([k, v]) => [k, +v.toFixed(2)])),
      };
    }
    if (active) request();
    else {
      last = 0;
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          if (document.hidden || paused) return;
          // Advance semantic idle timers without replaying missed physics frames.
          s.time += s.state === "RETREAT" ? 0.25 : 1;
          if (hold && !still()) {
            // Holding still, it breathes: one small eased change per idle tick, run by a CSS
            // transition on the canvas, so the frame loop stays asleep. Now and then a slow blink.
            breathIn = !breathIn;
            breathing = true;
            canvas.style.transformOrigin = hold.kind === "hang" ? "64px 17px" : "64px 93px";
            canvas.style.transition = "transform 0.95s ease-in-out";
            canvas.style.transform = breathIn ? "scale(1.022, 1.04)" : "scale(1, 1)";
            if (s.time > nextHoldBlink) {
              blinkUntil = s.time + 0.3;
              nextHoldBlink = s.time + 4 + Math.random() * 5;
            }
          } else if (!still() && Math.floor(s.time) % 5 === 0) blinkUntil = s.time + 0.12;
          request();
        },
        s.state === "RETREAT" ? 250 : 1000
      );
    }
  }
  // A keyboard reaching it calls it out of a peek, as a tap does.
  hit.addEventListener("focus", () => {
    if (!peeking) return;
    calledUntil = s.time + 8;
    request();
  });
  // Transfer ownership only if the open desk accepts this throw. The same
  // button follows the shell so a click, Escape or a second T can call it back.
  function enterDesk(guided = false, from = s) {
    if (!window.homeDesk || recallDesk) return false;
    const home = guided ? { x: s.x, y: s.y } : { x: throwFrom, y: throwY };
    const recall = window.homeDesk.receiveDuh?.({
      from,
      home,
      vx: s.vx,
      vy: s.vy,
      guided,
      heardThrow: throwPending,
      page(state, x, y, k) {
        if (el.dataset.desk !== state) el.dataset.desk = state;
        el.style.clipPath = "";
        el.style.transform = `translate3d(${x - 48}px,${y - 47 - 29 * (1 - k)}px,0) scale(${k})`;
      },
      finish() {
        recallDesk = null;
        delete el.dataset.desk;
        model.reset(home.x, home.y);
        placeEl();
        syncPauseState();
        layoutDirty = true;
        last = 0;
        lastActivity = s.time;
        notify("Duh is back.");
        request();
      },
    });
    if (!recall) return false;
    recallDesk = recall;
    stopAct(true);
    throwPending = false;
    hold = pressedHold = null;
    clearGesture();
    parked = placed = placementOwned = false;
    suppressedClick = true;
    hit.setAttribute("aria-label", "Call Duh back from the desk");
    notify("On the desk. Press Escape to call Duh back.");
    return true;
  }

  hit.addEventListener("pointerdown", (event) => {
    if (recallDesk) {
      // Let the click land on this button before moving it back. Otherwise
      // pointerup can hit the paper and the browser clicks the page instead.
      event.preventDefault();
      suppressedClick = false;
      hit.setPointerCapture(event.pointerId);
      return;
    }
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) {
      clearGesture();
      request();
      return;
    }
    if (event.shiftKey) {
      reset();
      suppressedClick = true;
      return;
    }
    if (paused || s.state === "RETREAT") {
      pause(false);
      resetHere();
      pet();
      suppressedClick = true;
      return;
    }
    event.preventDefault();
    lastActivity = s.time;
    navigationUntil = 0;
    // Picked up: whatever it was doing stops (a music loop picks up again once it is put down).
    stopAct(true);
    throwPending = false;
    // Where it was picked up from: the side a throw starts on is not the side it was sent to.
    throwFrom = s.x;
    throwY = s.y;
    endTrip();
    tilt = 0;
    placed = parked = false;
    restorePieces();
    greetTarget = null;
    hugUntil = 0;
    pointerId = event.pointerId;
    compact = null;
    // Picking up a holding duh takes it off its edge; a tap without a move puts it back.
    pressedHold = hold;
    hold = null;
    carryVx = 0;
    walkSettling = false;
    seatedUntil = 0;
    // Picked up out of a peek: it is held where it is drawn, not at the seat above it.
    if (sink > 0) {
      model.reset(s.x, s.y + sink * peekDepth());
      sink = 0;
    }
    peeking = false;
    model.grab(event.clientX, event.clientY, event.timeStamp);
    dragSoundSpeed = 0;
    hit.setPointerCapture(pointerId);
    holdPoint = { x: event.clientX, y: event.clientY };
    holdTimer = setTimeout(() => {
      suppressedClick = true;
      pause(true);
    }, 700);
    request();
  });
  hit.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointerId) {
      if (holdPoint && Math.hypot(holdPoint.x - event.clientX, holdPoint.y - event.clientY) > 6) {
        clearTimeout(holdTimer);
        holdPoint = null;
      }
      const samples = event.getCoalescedEvents?.() || [];
      for (const sample of samples) model.drag(sample.clientX, sample.clientY, sample.timeStamp);
      model.drag(event.clientX, event.clientY, event.timeStamp);
      reachCue = s.state === "HELD" ? findHold() : null;
      carryVx += 0.3 * (s.vx - carryVx);
      if (!holdPoint) {
        dragSoundSpeed += 0.23 * (Math.min(1200, Math.hypot(s.vx, s.vy)) - dragSoundSpeed);
        gestureSound("drag", dragSoundSpeed);
      }
      request();
    }
  });
  hit.addEventListener("pointerup", (event) => {
    if (pointerId === event.pointerId) {
      clearTimeout(holdTimer);
      holdPoint = null;
      model.drag(event.clientX, event.clientY, event.timeStamp);
      placed = model.release(event.timeStamp, still());
      // Thrown (it flies off fast) or set down (it was carried and let go gently)? A throw is judged
      // where it lands; setting it down is an invitation back from the side it keeps to.
      const moved = placed,
        thrownFast = placed && s.state === "AIRBORNE" && Math.hypot(s.vx, s.vy) > 520;
      reachCue = null;
      if (placed && enterDesk()) return;
      const found = placed && Math.hypot(s.vx, s.vy) < 700 ? findHold() : null;
      if (!placed && pressedHold) {
        model.cancel();
        hold = pressedHold;
        s.state = hold.kind === "hang" ? "HANG" : "SIT";
        kickHold(event.clientX, event.clientY);
      } else if (found && attach(found)) placed = false;
      else if (placed) releaseSound();
      pressedHold = null;
      if (placed) placementOwned = true;
      if (s.state === "REST") layoutDirty = true;
      pointerId = null;
      if (hit.hasPointerCapture(event.pointerId)) hit.releasePointerCapture(event.pointerId);
      suppressedClick = true;
      if (moved) {
        if (thrownFast) {
          throwPending = true;
          throwSide = null;
          throwDir = Math.sign(s.x - throwFrom);
        } else obey(life.placed());
      }
      if (s.state === "PLAY") {
        // A tap on the top of its head is a pat, with its own answer; anywhere else is a poke.
        const head = overHead(event.clientX, event.clientY);
        pet(event.clientX, event.clientY, true);
        if (head && !inviteArmed) {
          obey(life.pat());
          notify("A pat on the head.");
        }
      }
      request();
    }
  });

  hit.addEventListener("click", (event) => {
    if (suppressedClick && event.detail !== 0) {
      suppressedClick = false;
      return;
    }
    suppressedClick = false;
    if (recallDesk) return recallDesk();
    if (event.detail === 0) {
      if (paused || s.state === "RETREAT") {
        pause(false);
        resetHere();
      }
      pet();
    }
  });
  hit.addEventListener("pointercancel", () => {
    clearGesture();
    request();
  });
  hit.addEventListener("lostpointercapture", () => {
    if (pointerId !== null) {
      clearGesture();
      request();
    }
  });
  function nudge(dx, dy) {
    if (paused) return;
    if (hold) letGo({ fall: false });
    clearGesture();
    const b = model.bounds();
    const x = clamp(s.x + dx, b.left, b.right),
      y = clamp(s.y + dy, b.top, b.bottom);
    if (!clearAt(x, y, obstacles, 100)) {
      notify("That spot is for reading. Try another direction.");
      return;
    }
    placed = parked = false;
    if (still()) slideTo({ x, y });
    else startOuting({ x, y }, "roll");
    placementOwned = true;
    visible = true;
    request();
  }
  hit.addEventListener("keydown", (event) => {
    if (recallDesk) {
      if (event.key === "Escape") event.stopPropagation();
      if (!event.repeat && ["escape", "t", "r"].includes(event.key.toLowerCase())) recallDesk();
      return;
    }
    if (event.key === "Escape") {
      recallDesk?.();
      clearGesture();
      layoutDirty = true;
      request();
    }
    if (event.key.toLowerCase() === "h") greet(true);
    if (event.key.toLowerCase() === "p") pause();
    if (event.key.toLowerCase() === "t" && !paused) {
      if (hold) letGo({ fall: false });
      if (enterDesk(true)) return;
      model.toss(s.x > innerWidth / 2 ? -450 : 450, -470, still());
      if (!still()) releaseSound();
      placementOwned = true;
      request();
    }
    if (event.key.toLowerCase() === "r") reset();
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault();
    const direction = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[event.key];
    if (direction) nudge(...direction);
  });
  function forgetPointer() {
    if (!cursor) return;
    // A long hover can outlast the idle clock. Let the face settle before Duh wanders
    // off or changes shape, just as after a pat.
    if (cursor.overBody) lastActivity = s.time;
    cursor = null;
    if (!still()) request();
  }
  document.addEventListener("pointerout", (event) => {
    const next = event.relatedTarget;
    if (event.pointerType !== "touch" && (!(next instanceof Node) || (cursor?.overBody && !el.contains(next)))) forgetPointer();
  });
  document.addEventListener(
    "pointermove",
    (event) => {
      if (pointerId !== null || event.pointerType === "touch" || !fine.matches || still()) return;
      obey(life.input("pointer"));
      const { clientX: x, clientY: y } = event;
      // Distant motion still postpones idle play. Don't restart the renderer or inspect
      // document selection for every mouse sample on the other side of a reading page.
      const nearby = Math.hypot(x - s.x, y - s.y) < 360;
      if (!nearby && !greetTarget && !hugUntil && !(outing && yields())) return forgetPointer();
      const overBody = Boolean(targetIn(event, ".duh-companion"));
      const available =
        !event.buttons &&
        (overBody || !targetIn(event, interactive)) &&
        !getSelection()?.toString() &&
        !document.activeElement?.matches("input,textarea,[contenteditable='true']");
      if ((!available || overBody) && (greetTarget || hugUntil || (outing && outing.kind !== "tidy" && yields()))) {
        restorePieces();
        greetTarget = null;
        hugUntil = 0;
        outing = null;
        tilt = 0;
        model.cancel();
      }
      if (!nearby || !available) return forgetPointer();
      // Track sub-pixel motion, but only reset the dwell clock outside a small dead band.
      if (!cursor || cursor.overBody !== overBody || Math.hypot(cursor.anchorX - x, cursor.anchorY - y) > 4)
        cursor = { x, y, anchorX: x, anchorY: y, overBody, at: s.time };
      else {
        cursor.x = x;
        cursor.y = y;
      }
      request();
    },
    { passive: true }
  );
  document.addEventListener(
    "pointerdown",
    (event) => {
      forgetPointer();
      if (inviteArmed && !targetIn(event, ".duh-companion")) {
        inviteArmed = false;
        cursor = null;
        nextGreeting = s.time + 12;
        const b = model.bounds();
        const target = { x: clamp(event.clientX, b.left, b.right), y: clamp(event.clientY, b.top, b.bottom) };
        if (!targetIn(event, interactive)) {
          throwFrom = s.x;
          throwY = s.y;
          if (enterDesk(false, target)) return;
        }
        if (!targetIn(event, interactive) && clearAt(target.x, target.y, obstacles, 96)) {
          clearGesture();
          if (still()) slideTo(target);
          else startOuting(target, "hop");
          placementOwned = true;
          lastActivity = s.time;
          cursor = null;
          nextGreeting = s.time + 12;
          request();
        } else notify("That spot needs room. Double-tap and try a clear spot.");
      }
      if (!targetIn(event, ".duh-companion") && (displaced.length || pieces.length)) {
        if (targetIn(event, interactive)) {
          // Freeze the clicked visual target until click dispatch selects its
          // native link/button action; moving it on pointer-down can lose a click.
          readingLink = true;
          for (const animation of animations) {
            // pause() alone waits for the next animation tick. Resolve its
            // hold time now so a pressed link cannot drift by one more frame.
            const time = animation.currentTime;
            animation.pause();
            if (time !== null) animation.currentTime = time;
          }
          model.cancel();
          outing = greetTarget = null;
          hugUntil = 0;
          tidyAt = Infinity;
        } else clearGesture();
        request();
      }
      if ((!event.isPrimary && pointerId !== null) || (pointerId !== null && pointerId !== event.pointerId)) {
        clearGesture();
        request();
      }
    },
    { passive: true }
  );
  document.addEventListener("click", () => {
    if (readingLink) {
      clearGesture();
      request();
    }
  });
  for (const event of ["pointercancel", "dragstart"])
    document.addEventListener(event, () => {
      if (readingLink) {
        clearGesture();
        request();
      }
    });
  document.addEventListener("keydown", (event) => {
    if (event.altKey && event.shiftKey && event.code === "KeyD") {
      event.preventDefault();
      reset();
      hit.focus();
      return;
    }
    if (!targetIn(event, ".duh-companion")) {
      obey(life.input("key"));
      if (greetTarget || hugUntil || (outing && yields())) model.cancel();
      restorePieces();
      if (yields()) {
        outing = null;
        tilt = 0;
      }
      forgetPointer();
      greetTarget = null;
      hugUntil = 0;
    }
    if (event.key === "Escape") {
      recallDesk?.();
      clearGesture();
      layoutDirty = true;
      request();
    }
  });
  document.addEventListener("selectionchange", () => {
    if (getSelection()?.toString()) {
      obey(life.input("select"));
      restorePieces();
      if (greetTarget || hugUntil || (outing && yields())) model.cancel();
      if (yields()) {
        outing = null;
        tilt = 0;
      }
      cursor = null;
      greetTarget = null;
      hugUntil = 0;
      request();
    }
  });
  function viewportChanged() {
    if (recallDesk) {
      // The desk owns placement during a visit. A layout-induced scroll
      // must leave the hit target with the visible 3D shell.
      lastScrollX = scrollX;
      lastScrollY = scrollY;
      readViewport();
      layoutDirty = true;
      return;
    }
    if (hold && pointerId === null) {
      // Holding on while the page moves: a scroll swings it, and edges are measured again once the
      // scroll ends.
      const dy = scrollY - lastScrollY;
      lastScrollX = scrollX;
      lastScrollY = scrollY;
      readViewport();
      layoutDirty = true;
      navigationUntil = performance.now() + 180;
      if (dy && !still() && hold.kind === "hang")
        pendulum.kick((Math.sign(pendulum.state.omega) || 1) * Math.min(2.2, Math.abs(dy) / 160), hold.edge.fixed ? 0 : clamp(dy * 1.2, -140, 140));
      if (dy && !still() && hold.kind === "sit") s.squashV = clamp(Math.abs(dy) / 120, 0, 1.5);
      request();
      return;
    }
    const scrolled = scrollX !== lastScrollX || scrollY !== lastScrollY;
    lastScrollX = scrollX;
    lastScrollY = scrollY;
    if (scrolled) obey(life.input("scroll"));
    // A real scroll (not the browser bar settling) ends a hand-chosen spot.
    if (handSpot && Math.abs(scrollY - handScrollY) > 40) handSpot = false;
    readViewport();
    layoutDirty = true;
    // Safari may resize browser chrome while a finger is captured. Its new
    // bounds do not end the gesture or reset the character's coordinates.
    if (pointerId === null) {
      if (!navigating()) {
        navigationPlacement = placementOwned || placed || parked;
        clearGesture({ keepTrip: true });
        lastActivity = s.time;
        nextWander = s.time + 6;
        nextGreeting = s.time + 12;
      }
      // Once the page moves under it, a hand-placed duh follows the ordinary reading rules again.
      placed = parked = false;
      navigationUntil = performance.now() + 180;
      if (scrolled && arrived && !navigationPlacement) {
        // A resting companion stays fixed and dimmed until navigation ends. Keep
        // layoutDirty for that frame. Moving bodies still need live contacts.
        const resting = s.state === "REST" && !outing && !slide && !act && !pieces.length && !displaced.length;
        if (!resting) scan({ duringScroll: true });
        el.dataset.visible = String(visible);
        placeEl();
        updatePointerPolicy();
      }
    }
    request();
  }
  window.addEventListener("scroll", viewportChanged, { passive: true });
  window.addEventListener("resize", viewportChanged, { passive: true });
  viewport?.addEventListener("resize", viewportChanged, { passive: true });
  viewport?.addEventListener("scroll", viewportChanged, { passive: true });
  window.addEventListener("blur", () => {
    clearGesture();
    last = 0;
    request();
  });
  document.addEventListener("visibilitychange", () => {
    clearGesture();
    last = 0;
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(timer);
    if (!document.hidden) request();
  });
  reduced.addEventListener("change", () => {
    syncP();
    clearGesture();
    notify(reduced.matches ? "Reduced motion: quiet poses, with all controls available." : "Here, quietly.");
    request();
  });
  applyLook();
  const themeObserver = new MutationObserver(() => {
    applyLook();
    syncP();
    request();
  });
  themeObserver.observe(root, { attributes: true, attributeFilter: ["data-theme-mode", "data-theme", "data-art-style"] });
  const reflow = () => {
    if (paw) leaveGlass();
    layoutDirty = true;
    request();
  };
  const resizeObserver = new ResizeObserver(reflow);
  if (main) resizeObserver.observe(main);
  // Body padding (for example the reading-progress setup) and ancestor
  // classes/transforms can move main without changing its content-box size.
  // Observe those low-frequency causes; do not measure layout every frame.
  const ancestorObserver = new MutationObserver(reflow);
  for (let node = main || document.body; node; node = node.parentElement)
    ancestorObserver.observe(node, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
  const contentObserver = new MutationObserver(reflow);
  if (main) contentObserver.observe(main, { childList: true, subtree: true });
  if (deskStage) contentObserver.observe(deskStage, { attributes: true, attributeFilter: ["data-desk-mode"] });
  document.fonts?.ready.then(reflow);
  document.addEventListener("load", reflow, true);
  window.addEventListener("pagehide", (event) => {
    clearGesture();
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(timer);
    if (!event.persisted) {
      disposed = true;
      themeObserver.disconnect();
      resizeObserver.disconnect();
      ancestorObserver.disconnect();
      contentObserver.disconnect();
      viewport?.removeEventListener("resize", viewportChanged);
      viewport?.removeEventListener("scroll", viewportChanged);
    }
  });
  window.addEventListener("pageshow", () => {
    last = 0;
    layoutDirty = true;
    request();
  });
  // An invitation starts at the current pose. The next act belongs to
  // this trip, so a grab or a newer invitation cancels it automatically.
  function invite(x, y, onArrival) {
    if (pointerId !== null) return;
    navigationUntil = 0;
    clearGesture();
    hold = null;
    stopAct();
    resetHere();
    obey(life.placed());
    placed = parked = navigationPlacement = peeking = false;
    compact = null;
    placementOwned = initialized = arrived = visible = true;
    lastActivity = s.time;
    nextGreeting = s.time + 1;
    layoutDirty = true;
    const b = model.bounds();
    const to = { x: clamp(x, b.left, b.right), y: clamp(y, b.top, b.bottom) };
    if (Math.hypot(s.x - to.x, s.y - to.y) < 1 && !sink) {
      placed = true;
      onArrival?.();
    } else {
      travelTo(to, { placed: true });
      (slide || outing).onArrival = onArrival;
    }
    request();
  }
  function inviteToPlayground(event) {
    navigationUntil = 0;
    const stage = document.querySelector("[data-duh-playground]")?.getBoundingClientRect();
    if (!stage) return;
    const b = model.bounds();
    const top = Math.max(b.top + 10, stage.top + 65);
    const bottom = Math.min(b.bottom - 23, stage.bottom - 100);
    if (bottom < top) return;
    const x = stage.left + Math.min(140, stage.width * 0.28),
      y = clamp(stage.top + 140, top, bottom);
    if (event) {
      paused = false;
      syncPauseState();
      return invite(x, y);
    }
    // Before the first paint this is an entrance, like any page's first seat.
    model.reset(x, y);
    lastActivity = s.time;
    nextGreeting = s.time + 1;
    layoutDirty = true;
    request();
  }
  document.querySelector("[data-duh-invite]")?.addEventListener("click", inviteToPlayground);
  inviteToPlayground();
  syncP();
  el.getDuhEvidence = () => ({
    ...model.evidence(),
    form: portrait?.form() || "dot",
    paused,
    reduced: reduced.matches,
    elevation,
    // A hop off the page's content after a drop (now a trip that keeps the placement's berth).
    recovering: outing?.kind === "recover" || (outing?.kind === "journey" && outing.placed),
    // A trip under way (duh-travel.mjs): roll, jog, hop, pop, rise or scoot, or a reduced-motion slide.
    journey: outing?.kind === "journey" ? outing.trip.style : slide ? "slide" : null,
    entering: outing?.kind === "journey" && outing.enter,
    arrived,
    navigating: navigating(),
    viewport: { ...view },
    bounds: model.bounds(),
    inviteArmed,
    visible,
    parked,
    placementOwned,
    navigationPlacement,
    // The obstacles that keep duh's current spot from being clear (the same box clearAt tests).
    blockers: obstacles
      .map((rect, i) => ({ rect, node: obstacleLabels[i] }))
      .filter(({ rect }) => !clearAt(s.x, s.y, [rect], 96))
      .slice(0, 6)
      .map(({ rect, node }) => ({
        node: node
          ? `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${node.classList?.length ? `.${[...node.classList].slice(0, 2).join(".")}` : ""}`
          : "?",
        rect: [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)],
      })),
    grabbable: hit.style.pointerEvents === "auto",
    frames,
    layoutScans,
    running: Boolean(raf),
    fragments: pieces.length,
    displaced: displaced.length,
    pageContacts,
    repairs,
    outings,
    outing: outing?.kind || null,
    body: portrait?.evidence(),
    pointerId,
    greeting: Boolean(greetTarget || hugUntil),
    theme: root.dataset.themeMode || "noon",
    gaze: [...gaze],
    lastActivity,
    look: look.id,
    chalk: look.chalk,
    hold: hold
      ? {
          kind: hold.kind,
          x: gripPoint().x,
          y: gripPoint().y,
          act: hold.act,
          bar: Boolean(hold.edge.bar),
          angle: pendulum.state.angle,
          energy: pendulum.energy(),
        }
      : null,
    reach: reachCue ? { kind: reachCue.kind, x: reachCue.x, y: reachCue.y } : null,
    edges: edges.map((e) => ({ kind: e.kind, y: e.y - (e.fixed ? 0 : scrollY - edgeScroll.y), x1: e.x1, x2: e.x2, bar: e.bar })),
    edgeStats: { ...edgeStats },
    refusals: [...refusals],
    limbs: rig.shown(),
    gait: {
      feet: gaitPose.feet.map((f) => ({ x: f.x, lift: f.lift, planted: f.planted })),
      steps: gaitPose.steps,
      walking: outing?.kind === "walk" || walkSettling,
    },
    seated: s.time < seatedUntil,
    smudges,
    life: life.evidence(),
    act: act?.name || null,
    actTime: act ? player.time : 0,
    desk: el.dataset.desk || null,
    throwing: throwPending ? throwSide || "open" : null,
    actLength: act ? player.act.duration / (player.options.tempo || 1) : 0,
    actsPlayed,
    pose: actPose ? { body: actPose.body.map((v) => +v.toFixed(2)), mood: actPose.mood, prop: actPose.prop?.k || null, front: actPose.front } : null,
    aside: life.aside,
    small: +asideSmall.toFixed(3),
    peek: peeking,
    compact: Boolean(compact),
    sink: +sink.toFixed(3),
    // Where its body is drawn on screen (in a peek, below its seat by the depth it has sunk).
    drawn: [+(s.x + lift[0]).toFixed(1), +(s.y + lift[1] + sink * peekDepth()).toFixed(1)],
    music: musicPiece ? { key: musicPiece.key, hold: musicPiece.hold, bpm: musicPiece.bpm } : null,
    // Main-thread milliseconds per frame over the last 240 frames.
    cost: (() => {
      const sorted = [...costs].sort((a, b) => a - b);
      const at = (q) => +(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] || 0).toFixed(3);
      const worst = worstFrame;
      worstFrame = { ms: 0 };
      return { frames: sorted.length, p50: at(0.5), p95: at(0.95), max: at(1), worst };
    })(),
  });
  // The studio (the hidden /duh/studio/ page) and the tests: each piece by name, music by piece,
  // a pat and a poke, a throw to the side, setting it down by hand.
  el.duhPlay = (name, { flip = 1, tempo = life.temperament.tempo, bpm, hold: instrument } = {}) => {
    const piece = DUH_ACTS[name];
    if (!piece || still()) return false;
    if (hold) letGo({ fall: false });
    clearGesture();
    stopAct();
    // The life machine keeps out of the way of a piece asked for by name, as of one of its own.
    if (piece.kind === "activity" || piece.kind === "gesture") obey(life.asked(piece.kind));
    if (name === "climb") {
      const plan = climbPlan();
      return Boolean(plan) && playAct("climb", "activity", { tempo, flip: plan.flip, built: plan.act, plan });
    }
    if (piece.kind === "loop") return playAct(name, "loop", { hold: instrument || "guitar", bpm: bpm || 100 });
    return playAct(name, piece.kind === "gesture" ? "gesture" : piece.kind === "music" ? "music" : "activity", { tempo, flip, hold: instrument });
  };
  el.duhMusic = (key = null) => {
    obey(life.music(key ? { key, ...(DUH_PIECES[key] || DUH_PIECES.unknown) } : null));
    return life.state;
  };
  el.duhPat = () => {
    pet(s.x, s.y - 24);
    obey(life.pat());
    return act?.name || null;
  };
  el.duhPoke = () => {
    pet(s.x + 12, s.y + 14);
    return s.mood;
  };
  el.duhThrown = (side) => {
    obey(life.thrown(side));
    return life.aside;
  };
  el.duhPlace = invite;
  // For the lab and tests: change form, as the autonomous morph does.
  el.duhForm = (form) => {
    portrait?.change(form, still());
    request();
    return portrait?.form();
  };
  // For the lab and tests: start a toddle of dx pixels, as a short wander would.
  el.duhWalk = (dx, kind = "walk") => {
    if (s.state !== "REST" || still()) return false;
    clearGesture();
    // Kept inside the bounds a wander keeps to, so a trip near the screen edge stops short of it.
    const b = model.bounds();
    const started = startOuting({ x: clamp(s.x + dx, b.left + 18, b.right - 18), y: s.y }, kind);
    request();
    return started;
  };
  // For the studio and tests: a trip to a place on the screen, as the page makes one (a roll, a jog, hops
  // over words in the way; a slide under reduced motion). It is kept where it arrives, as if set there.
  el.duhTravel = (x, y, { style = null } = {}) => {
    if (s.state === "RETREAT" || pointerId !== null || paused) return null;
    if (hold) letGo({ fall: false });
    clearGesture();
    const b = model.bounds();
    placed = parked = false;
    placementOwned = true;
    visible = true;
    lastActivity = s.time;
    travelTo({ x: clamp(x, b.left, b.right), y: clamp(y, b.top, b.bottom) }, { placed: true, style });
    return outing?.kind === "journey" ? outing.trip.style : slide ? "slide" : null;
  };
  request();
}
