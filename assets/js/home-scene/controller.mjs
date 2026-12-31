import { shirtFor } from "./guide-cloth.mjs";
import { holdFieldBook, bookGrip, fieldBookTexture, openFieldBook, fitReading } from "./study-book.mjs";
import * as THREE from "../three.module.min.js";
import { coastFloorProbe, coastPreviewGeometry } from "./far-field.mjs";
import { createModelLoader, downloadModelBytes, fetchModelBytes } from "./model-loader.mjs?v=transfer-20261228";
import { createArtDirection } from "./materials.mjs";
import { createPacific, setMirrorSize } from "./environment.mjs";
import { createFinish, physicalTime, surfaceLook } from "./realism.mjs";
import { readLook } from "./look.mjs";
import { createPrintLook, DRAWN_LOOKS, PUBLIC_DRAWN_LOOKS, readDrawnLook, writeDrawnLook } from "./print-look.mjs";
import { createSeatHeat, measureThermalSeat, THERMAL_CHAIR } from "./thermal-seat.mjs";
import { createThermalSwing, findThermalSwing } from "./thermal-swing.mjs";
import { createSectionCut } from "./section-cut.mjs";
import { createRoofLift } from "./roof-lift.mjs?v=upper-roofs-20261224";
import { createExplorationState, resolveRoutine, routineRoom, formatMinute, chooseArrivalAvatar, pacificClock } from "./routine.mjs?v=day-20261229";

import { createFootContacts } from "./locomotion.mjs";
import { createResolutionGovernor, detailFor } from "./resolution.mjs";
import {
  createQualityGovernor,
  initialTier,
  lowerTier,
  QUALITY_CAP_KEY,
  QUALITY_TIERS,
  requestedTier,
  targetMemory,
} from "./quality.mjs?v=air-20261230";
import { createShadowCache } from "./shadow-cache.mjs?v=fit-20261229";
import { installUniformCache } from "./uniform-cache.mjs?v=light-20261225";
import { coastShadowFit } from "./shadow-fit.mjs?v=orbit-20261230";
import { createEntranceCull } from "./entrance-cull.mjs";
import { sortOpaqueByProgram } from "./draw-order.mjs";
import {
  envelopeFor,
  orbitDrag,
  wildlifeEnvelope,
  constrainOrbit,
  frontEnvelope,
  keepCameraClear,
  cameraTerrainHeight,
  cameraArm,
  hardArm,
  inwardRadius,
  steerOrbit,
  cushion,
  farView,
  outsideClearance,
  portraitFov,
  standingYaw,
  tripodLook,
  ORBIT_DIRECTION,
  BLOCKING,
  INSIDE,
} from "./camera.mjs";
import { createCameraField, createStudyArm } from "./camera-field.mjs";
import { COFFEE_TIMELINE, activityPose, createHandContacts } from "./activities.mjs?v=counter-20261227";
import { createLiftRig, fitLizardCuffs } from "./lift-rig.mjs?v=wrist-20261230";
import { createDynamicCover, breathAt } from "./bedding-breath.mjs?v=chalk-air-20261225";
import { createGymProps, createTrainingScreen } from "./gym-props.mjs?v=gym-board-20261206";
import { createTeaSet } from "./tea-set.mjs?v=tea-set-20261211";
import { createTeaLantern } from "./tea-lantern.mjs?v=washi-20261211";
import { createRakedGravel } from "./raked-gravel.mjs?v=tea-set-20261211";
import { createGardenMaple } from "./garden-maple.mjs?v=tea-set-20261211";
import { createCardioStations } from "./gym-cardio.mjs?v=reach-20261230";
import { createGymDashboard } from "./gym-dashboard.mjs?v=gym-board-20261206";
import { sessionPose } from "./gym-session.mjs";
import { sessionState, trainingAt } from "./training.mjs";
import { resolveWristTargets } from "./grip-targets.mjs";
import { roomRoute, sampleRoute } from "./navigation.mjs";
import { roomTransfer, createRoomJourney, createJourneyCamera, verifiedRoomTransfer } from "./room-journey.mjs";
import { createPlantedFeet, createRoomStride, WALK_SECONDS_PER_METRE } from "./planted-feet.mjs";
import { fitSeatToSurface } from "./seat-surface.mjs";
import { companion, pipProjectUrl } from "../companion/bridge.mjs";
import { createRecordMotion } from "./record-motion.mjs";
import { createListeningRecord, listeningPerspective } from "./listening-record.mjs";
import { createCameraMotion, createInertia } from "./camera-motion.mjs";
import {
  compileVisitorRail,
  createFilmScoreCue,
  createVisitorClearance,
  createVisitorRailPlayer,
  sampleVisitorShot,
} from "./visitor-rails.mjs?v=views-20261228";
import { FILM_STAIR_EYE, frameFilmShot, visitorRailRegions, visitorRailShots } from "./visitor-rail-shots.mjs?v=views-20261228";
import { bindVisitorRailUi } from "./visitor-rail-ui.mjs?v=views-20261228";
import { coastalDaylight, LA_JOLLA } from "./daylight.mjs";
import { createLoadingSketch } from "./loading-sketch.mjs?v=pen-motion-20261228";
import { createLightWell } from "./light-well.mjs";
import { bindContactLighting, withoutContactLighting } from "./contact-occlusion.mjs";
import { advanceCharacterMixer, createCharacterPerformance, fitTyping } from "./character-performance.mjs?v=typing-20261228";
import { createOcclusionRegion } from "./occlusion-region.mjs";
import { createSkinDiffusion } from "./skin-diffusion.mjs";
import { createOnsenWater } from "./onsen-water.mjs?v=bath-return-20261227";
import { measurePoolGeometry } from "./pool-geometry.mjs";
import { createPoolStroke } from "./pool-stroke.mjs?v=skim-20261228";
import { createPoolActivity, poolActivityRoom } from "./pool-activity.mjs";
import { createCoastalWind } from "./coastal-wind.mjs?v=olive-twigs-20261119";
import { coastWind, livePacificMinute, COAST_SHELTER } from "./wind-field.mjs";
import { syncOceanWind } from "./ocean-spectrum.mjs";
import { SEA_LEVEL } from "./sea-optics.mjs";
import { createCurtainRig } from "./curtain-rig.mjs?v=sunlight-20261230";
import { fitTerraceTracks } from "./terrace-tracks.mjs";
import { createBedroomCurtains } from "./bedroom-curtains.mjs?v=sunlight-20261230";
import { createWarmPracticals, practicalSourcesFor } from "./warm-practicals.mjs?v=washi-20261229";
import { createSteamDensity } from "./steam-density.mjs?v=bath-air-20261226";
import { createSteamVolume } from "./steam-volume.mjs";
import { createStaticLightField, staticLightRegions } from "./static-light-field.mjs?v=pairs-20261230";
import { arrivalExposureGain, createInteriorExposure, exposureMeterPoint } from "./interior-exposure.mjs";
import { canPreparePrograms, prepareFramePrograms, submitPrograms, waitForPrograms } from "./program-warmup.mjs?v=loss-20261228";
import { createSceneDissolve } from "./scene-dissolve.mjs?v=arrival-20261229";
import { afterPaint, setBusy } from "./scene-busy.mjs";
import { retireCompiledMaterials } from "./program-lifetime.mjs";
import { createCabGlazing, createGlazing, glaze, GLASS_NAME } from "./glazing.mjs";
import { createWorldFullscreen } from "./world-fullscreen.mjs?v=back-20261230";
import { createWalkMode, readPinch, WALK } from "./walk-entry.mjs?v=rotate-20261230";
import { arrivalStandingView } from "./arrival-view.mjs?v=garden-arrival-20261120";
import {
  SHOT_MOVE_SECONDS,
  breakfastOrbit,
  hourShotFor,
  lookAngles,
  roomArrival,
  sampleShotMove,
  shotTransition,
  wantsHourShot,
} from "./hour-shots.mjs?v=framing-20261227";
import { createLightInstallations, roomLightSources } from "./light-installations.mjs?v=strip-20261230";
import { createFurniture } from "./furniture.mjs?v=habitat-20261230";
import { createTerraceHearth } from "./terrace-hearth.mjs";
import { createDining } from "./dining.mjs?v=counter-20261227";
import { createAtmosphere } from "./atmosphere.mjs";
import { createHaze, HOUSE_INTERIOR } from "./haze.mjs?v=fronds-20261228";
import { createInfinityPool } from "./infinity-pool.mjs";
import { createArrivalRill } from "./arrival-rill.mjs?v=ink-20261229";
import { createInteriorReflections } from "./interior-reflections.mjs?v=glass-20261229";
import { createWalkPresence } from "./walk-presence.mjs?v=palm-20261228";
import { createPlantBrush, createSceneFoley } from "./scene-foley.mjs";
import { createEstateDoors, nearDoor } from "./estate-doors.mjs";
import { createCoastalRain } from "./coastal-rain.mjs?v=rain-contact-20261102";
import { compactFreshModelIndices, configureStaticModelIndices } from "./static-triangle-index.mjs?v=indices-20261230";
import { createRainRoofField } from "./rain-roof-field.mjs";
import { createLibraryLadder } from "./library-ladder.mjs";
import { createShorePassage } from "./shore-passage.mjs?v=turn-20261230";
import { bindCliffLift } from "./cliff-lift.mjs?v=sills-20261229";
import { fitPoolRims, joinBeachSand, joinShoreStones, seatShorePortal, seatTidePools, settleNorthCap } from "./north-cap.mjs?v=portal-20261230";
import { bindWorldMenu } from "./world-menu.mjs?v=crafts-20261228";

const manifestUrl = new URL("../../models/home/manifest.json", import.meta.url);
manifestUrl.searchParams.set("v", new URL(import.meta.url).searchParams.get("v") || "diffuse-20261103");
const clamp = THREE.MathUtils.clamp;
const stored = (key, fallback) => {
  try {
    return sessionStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};
const remember = (key, value) => {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* Private browsing may disable storage. */
  }
};

// The lamp each former outdoor-portal diffuser now glows with (bound with the shell's diffusers below).
const PORTAL_GLOW_OWNERS = { core_onsen_passage_paper: "onsen-side-oak-cove", core_listening_gallery_shades: "supper-bench" };

// Look-lab tone curves (look.mjs). Exposure factors keep each curve's mean frame brightness close to
// ACES, so a comparison shows tone and color rather than a brighter or darker picture.
const TONE_MAPPING = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping };
const TONE_EXPOSURE = { aces: 1, agx: 1.08, neutral: 1.24 };
const canvasLabel = (roomCount) =>
  `Sirui’s coastal home. Drag or use arrow keys to look around; Shift-drag, right-drag or Shift+arrows move the view; plus and minus or Page Up and Page Down zoom, and zooming out past a room shows the whole house, then the coast. Home recentres the view. In the whole house, click a room or press 1 to ${Math.min(roomCount, 9)} to visit it. N visits a coastal neighbour, D discovers a record, Escape returns inside. F opens full screen; Escape leaves it. In full screen, V walks: W A S D or the arrow keys move, Shift runs, Page Up and Page Down look up and down, and dragging or a click to capture the mouse looks around; V again returns to orbiting.`;

export function createCoastalHome(container, records, artifacts, opening = null) {
  const stage = container.closest("[data-home-artifact-stage]");
  const ui = stage.querySelector("[data-home-world-controls]");
  const cliffLiftButton = stage.querySelector("[data-world-cliff-lift]");
  const cliffLiftLabel = cliffLiftButton?.querySelector("span");
  const stationPanel = ui?.querySelector("[data-world-gym-stations]");
  const stationSelect = stationPanel?.querySelector("[data-world-station]");
  const papers = ui.querySelector("[data-world-papers]");
  const paperLinks = new Map(Array.from(papers?.querySelectorAll("a") || [], (link) => [link.getAttribute("href"), link]));
  const openPaper = ui.querySelector("[data-world-open-paper]");
  const listeningPanel = ui?.querySelector("[data-world-listening]");
  const recordSelect = listeningPanel?.querySelector("select");
  const spinButton = listeningPanel?.querySelector("button");
  const status = ui.querySelector("[data-world-status]");
  const walkButton = stage.querySelector("[data-world-walk]");
  let roomSelection = 0;
  let roomFinishing = false;
  let openingNotice = "";
  // The line a walk's preparation announced over, restored when it ends.
  let announced = null;
  // The clock and the camera write the same line. While a place is still
  // opening its loading notice stays, however long the download takes.
  function captionView(caption) {
    if (!openingNotice && status.textContent !== caption) status.textContent = caption;
  }
  function setRoomFinishing(value, message = "", destination = null) {
    const requested = roomFinishing && walkMode?.finishOpening();
    const acceptsWalk = value && walkMode?.beginOpening(destination);
    // The public map writes the destination on arrival. In the lab the
    // caption belongs to the routine. Retire only our own loading notice,
    // including when another choice cancels it, leaving any error intact.
    if (message) status.textContent = message;
    else if (labEnabled && openingNotice && status.textContent === openingNotice && routine) status.textContent = routineStatus();
    openingNotice = message;
    roomFinishing = value;
    if (walkButton) walkButton.disabled = value && !acceptsWalk;
    return requested;
  }
  function cancelPendingRoom() {
    if (roomFinishing) {
      roomSelection++;
      setRoomFinishing(false);
    }
  }
  const clockLabel = ui.querySelector("[data-world-clock]");
  const explore = createExplorationState();
  const recordMotion = createRecordMotion();
  const houseRecord = createListeningRecord();
  const houseJacket = new URL("../../img/album_covers/a-pocketful-of-sky.webp", import.meta.url).href;
  const cabinetPoint = new THREE.Vector3();
  let listeningRoomBounds = null;
  let houseSleeve = true;
  let listenerStamp = "";
  const cameraMotion = createCameraMotion();
  const interiorExposure = createInteriorExposure(),
    exposurePoint = [0, 0, 0];
  let exposureMeter = exposurePoint;
  // A released drag coasts (orbit in radians, pan in metres); see camera-motion.mjs.
  const inertia = createInertia();
  const { loader, decoder } = createModelLoader();
  const shirtPrint = { value: 0 };
  const art = createArtDirection({ shirtPrint });
  let lookStorage = null;
  try {
    lookStorage = window.sessionStorage;
  } catch {
    /* Storage can be blocked; the URL flags still apply. */
  }
  const look = readLook(location.search, lookStorage);
  // A named lab URL can still choose a legacy drawing independently of the page.
  const lookQuery = new URLSearchParams(location.search);
  const requestedLook = lookQuery.get("look");
  const explicitLook = requestedLook === "realistic" || DRAWN_LOOKS.includes(requestedLook) || lookQuery.has("print");
  const printLook = createPrintLook({
    shirtPrint,
    look: explicitLook ? readDrawnLook(location.search, lookStorage) : window.siteArt?.look,
    // A drawn look's own code arrives after the frame that wanted it (print-look.mjs LOOK_CODE).
    onCode: (name) => name === printLook.look && requestFrame(),
  });
  // A staged style may still be cancelled. Its schedule changes only on commit.
  let dayLook = printLook.look;
  const seatHeat = createSeatHeat();
  const heatSeatButton = ui.querySelector("[data-world-heat-seat]");
  const heatSwingTools = ui.querySelector("[data-world-heat-swing-tools]");
  let heatChair = null,
    heatSwing = null;
  // The lifted roof's seats read as cut material (section-cut.mjs). ?section=0 keeps the bare rock.
  const sectionCut = new URLSearchParams(location.search).get("section") === "0" ? null : createSectionCut();
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  const terraceHearth = createTerraceHearth(world);
  scene.add(world);
  const roofLift = createRoofLift(scene);
  const perspective = new THREE.PerspectiveCamera(38, 1, 0.05, 300);
  const orthographic = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.05, 300);
  let camera = orthographic,
    aspect = 1,
    pacific,
    finish,
    skinDiffusion,
    onsenWater,
    coastalWind,
    warmPracticals,
    lightInstallations,
    steamVolume,
    staticLightField,
    interiorReflections,
    atmosphere,
    coastalRain,
    daylight;
  const rainWind = [0, 0, 0];
  const lightBakeAbort = new AbortController();
  let lightBakeStarted = false,
    lightBakeError = null,
    lightBakePromise = null,
    lightCache = { state: "unavailable", reason: null },
    steamSetupPromise = null;
  const target = new THREE.Vector3(0, 0.7, 0),
    desiredTarget = target.clone();
  let yaw = 0.36,
    pitch = 0.75,
    radius = 8.0,
    desiredRadius = radius,
    desiredFov = perspective.fov;
  let visit = null,
    visitPreview = null;
  const visitFields = [],
    filmLookWait = new Set();
  let cameraYaw = yaw,
    cameraPitch = pitch;
  // The spring arm's current length (it shortens at once and lengthens smoothly), the look point
  // above the target while the coast camera is lifted over the cliff, and the clip planes.
  let armShown = null,
    armWanted = null,
    armDeficit = 0,
    outsideLift = 0;
  const aim = new THREE.Vector3();
  let config,
    renderer,
    initPromise,
    activation = 0,
    disposed = false,
    visible = false,
    inViewport = true;
  // Sirui's furniture at the house's anchors, by level of detail (furniture.mjs).
  let furniture = null;
  // Meals and drinks at their settings, and the hands that use them (dining.mjs).
  let dining = null;
  // The drawing buffer's pixel budget and adaptive density (resolution.mjs) and the cached static sun
  // shadow (shadow-cache.mjs).
  let resolution = null,
    entranceCull = null,
    shadowCache = null;
  const compactTouch = matchMedia("(pointer: coarse)").matches && Math.min(innerWidth, innerHeight) < 768;
  // Walking in full screen (walk-controls.mjs), and the house model its collision field is sized to.
  let walkMode = null,
    walkPresence = null,
    estateDoors = null,
    libraryLadder = null,
    studyArm = null,
    cliffLift = null,
    shorePassage = null,
    shellRoot = null;
  let frame = 0,
    lastFrame = 0,
    elapsed = 0,
    frames = 0,
    clockTimer = 0,
    lastCameraMove = -Infinity,
    restFrame = 0,
    coastFrame = 0;
  const lastCameraPose = new Float64Array(16);
  let compositionReady = false,
    startupStart = 0,
    firstFrameMilliseconds = null;
  // Work the first composed view does not need, started once that view is drawn.
  const afterFirstFrame = [];
  const startupStages = [],
    modelTimings = [];
  const textureLoads = new Set();
  // Realistic is the only active treatment, including the authoring lab.
  const style = "realistic";
  const detailFlags = new URLSearchParams(location.search);
  const labEnabled = detailFlags.get("scene-lab") === "1";
  // Hardware quality tiers (quality.mjs): standard draws the home as before, measured frames may move
  // a device to high or low, and ?quality=low|standard|high pins one. Automation draws standard and
  // holds it, as it holds the cinematic layer still, unless the URL asks (?quality=auto or a tier).
  // ?perf=1 adds a corner readout of the live numbers (perf-overlay.mjs) for reports from devices.
  const qualityAutomated =
      Boolean(navigator.webdriver) && !requestedTier(location.search) && new URLSearchParams(location.search).get("quality") !== "auto",
    qualityPinned = requestedTier(location.search) ?? (qualityAutomated ? "standard" : null),
    perfRequested = new URLSearchParams(location.search).get("perf") === "1";
  let quality = null,
    qualitySwitch = null,
    perfOverlay = null,
    rendererName;
  const qualitySettings = () => QUALITY_TIERS[quality?.tier ?? "standard"];
  let avatarId,
    activeGripOffsets,
    actor,
    mixer,
    actions,
    currentAction,
    avatarTicket = 0;
  // The Find your way map and the bar's reasons (world-menu.mjs), bound with the controls.
  let worldMenu = null;
  let routine,
    currentRoom = "study",
    currentRecord = 0,
    spinning = false,
    paused = false;
  let dropped = [],
    callbacks = {},
    focused = null,
    animalFocus = null,
    travel = null,
    footContacts,
    plantedFeet,
    avatarContacts = null,
    transferSourceError = null,
    bedSeatFit = null,
    transferPoseActive = false,
    handContacts,
    poolStroke,
    poolVisit,
    poolFootContacts,
    characterPerformance,
    sequenceStart = 0,
    sequencePose = null,
    coffeeCup = null,
    coffeeHand = null,
    liftRig = null,
    liftActive = false,
    gymProps = null,
    teaSet = null,
    teaSetRoom = null,
    cardioStations = null,
    gymScreen = null,
    gymDashboard = null,
    sessionClock = { second: -1, minute: 0 },
    labSession = null,
    worldCompanion,
    actorGoal = null;
  const coffeePieces = [];
  const cupTarget = new THREE.Vector3();
  const cupRotation = new THREE.Quaternion();
  let pointer = null,
    pendingTrainingClick = null,
    followClock = true,
    selectedProp,
    propHand,
    vinyl,
    vinylLabel,
    barLabel,
    barSleeve,
    walkPlace = null,
    walkCaption = null,
    displayedVinylRecord = -1,
    pendingVinylRecord = null,
    vinylTransfer = null,
    tonearm,
    water,
    portraitMaterial;
  let poolOccupied = false,
    infinityPool = null,
    arrivalRill = null,
    gardenRill = null;
  let steamReady = false,
    steamSetupMilliseconds = 0;
  const touches = new Map();
  let pinch;
  const rooms = new Map(),
    pendingRooms = new Map(),
    picks = [],
    sleeves = [],
    paperItems = [],
    floorCards = [];
  const resources = new Set(),
    textureCache = new Map(),
    trainingCollectorFaces = new Map(),
    cleanup = [],
    reducedQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const frameTimings = [];
  const quantile = (key, fraction) => {
    const values = frameTimings.map((sample) => sample[key]).sort((a, b) => a - b);
    return values[Math.min(values.length - 1, Math.floor(values.length * fraction))] || 0;
  };
  const modelRequests = new Set();
  // Full screen (world-fullscreen.mjs): the stage fills the screen with a way back to the page, and
  // the drawing buffer and the detail that follows it switch to the full-screen profile (resize).
  const fullscreen = createWorldFullscreen({ stage, scene: container, ui, onChange: fullscreenChanged });
  cleanup.push(() => fullscreen.dispose());
  let reduced = reducedQuery.matches;
  const hemi = new THREE.HemisphereLight(0xe5ecff, 0xb28d57, 2.8);
  const sun = new THREE.DirectionalLight(0xffe0aa, 3.2);
  sun.position.set(-4, 9, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 0.1, far: 65 });
  sun.shadow.bias = -0.00005;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 3;
  scene.add(hemi, sun, sun.target);
  // The sun's shadow map follows the view. Rooms and the whole house keep a tight 20 m square on
  // the house; on the coast the square is centred on what the camera looks at and sized to the
  // zoom (12 m half-width close up, 36 m at the authored 48 m view, 120 m at the 160 m far view,
  // where one 12 cm shadow texel is about one screen pixel), so walking along the cliff keeps fine
  // shadows under every tree and rock. The centre is snapped to whole shadow texels along the
  // light's axes, so moving the camera never makes shadow edges crawl.
  // While the view moves on the coast, the square moves in steps instead, its size along a ladder
  // and its centre held until the focus drifts (shadow-fit.mjs), so zooming, panning and walking
  // neither shimmer the shadows' texels nor redraw the static shadow cache every frame. Once the
  // view has rested 0.6 s it returns to the exact fit above, so a still view is drawn as before.
  const shadowCentre = new THREE.Vector3(),
    shadowFocus = new THREE.Vector3(),
    shadowHeld = new THREE.Vector3(),
    shadowSnapped = new THREE.Vector3(),
    sunDirection = new THREE.Vector3(-4, 9, 5).normalize(),
    shadowAxes = [new THREE.Vector3(), new THREE.Vector3()];
  let shadowExtent = 10,
    shadowHeldValid = false;
  function fitSunShadow(force = false) {
    const outside = currentRoom === "outside";
    const walking = Boolean(walkMode?.active);
    const resting = performance.now() - lastCameraMove > 600;
    const sameFocus = shadowHeldValid && shadowHeld.equals(target);
    const coast = outside && coastShadowFit(radius, shadowExtent, walking, resting, force, sameFocus);
    const extent = outside ? coast.extent : config?.retreat ? 16 : 10;
    // A fixed complete-house square retains the static-shadow cache while walking indoors.
    // The coast follows the actual walker's eye instead of an unseen orbit's old target.
    const focus = outside
      ? shadowFocus.copy(walking ? camera.position : target)
      : shadowCentre.fromArray(config?.retreat ? config.views.overview.target : [0, 0, 0]);
    let centre = focus;
    if (outside) {
      if (force || resting || !shadowHeldValid || extent !== shadowExtent || shadowHeld.distanceTo(focus) > coast.drift) shadowHeld.copy(focus);
      shadowHeldValid = true;
      centre = shadowHeld;
    } else shadowHeldValid = false;
    const direction = sunDirection;
    const right = shadowAxes[0].set(0, 1, 0).cross(direction).normalize(),
      up = shadowAxes[1].copy(direction).cross(right);
    const texel = (2 * extent) / sun.shadow.mapSize.x;
    const snap = (v) => Math.round(v / texel) * texel;
    const snapped = shadowSnapped
      .set(0, 0, 0)
      .addScaledVector(right, snap(centre.dot(right)))
      .addScaledVector(up, snap(centre.dot(up)))
      .addScaledVector(direction, centre.dot(direction));
    const reach = extent * 2.5 + 40;
    sun.target.position.copy(snapped);
    sun.position.copy(snapped).addScaledVector(direction, reach);
    if (force || extent !== shadowExtent) {
      shadowExtent = extent;
      Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.1, far: reach * 2 });
      // Biases scale with the texel: two and a half texels of normal offset on the coast.
      const normalBias = outside ? texel * 2.5 + 0.03 : 0.04;
      const bias = -0.004 / (reach * 2);
      if (shadowCache) shadowCache.queueBias(bias, normalBias);
      else Object.assign(sun.shadow, { bias, normalBias });
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.target.updateMatrixWorld();
    // Three draws the sun every frame with autoUpdate. Forcing an update
    // here would also redraw the benchmark's deliberately frozen map.
  }

  function listen(targetObject, event, fn, options) {
    targetObject.addEventListener(event, fn, options);
    cleanup.push(() => targetObject.removeEventListener(event, fn, options));
  }

  function own(resource) {
    resources.add(resource);
    return resource;
  }

  // Shader programs compile on the GPU driver's worker threads (KHR_parallel_shader_compile)
  // while the page stays responsive. Drawing a material first and asking for its program log
  // instead blocked the main thread for 0.3-1.8 s per program: 13 s before the first composed
  // view and another 6 s when the remaining rooms streamed in (docs/evidence/coastal-startup-2026-10-04).
  let wholeHomeWarmup = null;
  let programProbe = null,
    programQueue = Promise.resolve(),
    programPending = 0;
  // `wait: false` submits without waiting for the driver (program-warmup.mjs): the next call starts
  // at once, and the one that waits covers what is still compiling.
  // `roots` limits the work to late arrivals (a streamed detail, the coast's planting) compiled
  // against the scene's lights while they are still hidden.
  function compilePrograms(onProgress, { wait = true, roots = null, lift = null } = {}) {
    programPending++;
    programQueue = programQueue
      .then(async () => {
        if (!renderer || disposed) return;
        // The beauty pass draws into a linear, untoned half-float target; programs are keyed by
        // that output state, so they are prepared while an equivalent target is bound.
        programProbe ||= own(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
        const ready = await prepareFramePrograms(renderer, scene, camera, {
          target: programProbe,
          ...finish?.programWarmup,
          shouldContinue: () => !disposed,
          onProgress,
          wait,
          roots,
          lift,
          collectArrivals: !compositionReady && !wait && !roots,
        });
        if (lift && wait) wholeHomeWarmup.ready = ready;
      })
      .catch(() => {})
      .finally(() => programPending--);
    return programQueue;
  }

  // The loading sketch (loading-sketch.mjs) follows the work: it receives each stage with the
  // visitor's opening view once it is known, and every change of the progress bar's fills.
  let loadingSketch = null,
    sketchRoom = null;
  // The drawing starts before the controls exist and can outlive the first frame.
  listen(reducedQuery, "change", (event) => {
    reduced = event.matches;
    loadingSketch?.setReduced(reduced);
  });
  function clearOpeningView() {
    if (container.dataset.sceneState === "ready") loadingSketch?.dispose();
  }
  function loadingStage(stage, message) {
    startupStages.push({ stage, milliseconds: performance.now() - startupStart });
    container.dataset.loadingStage = stage;
    status.textContent = message;
    progressBar?.setAttribute("aria-valuetext", message);
    ui.querySelector("[data-world-view]").disabled = stage !== "ready";
    const places = ui.querySelector("[data-world-places]");
    places.inert = stage !== "ready";
    places.querySelector("summary").setAttribute("aria-disabled", String(stage !== "ready"));
    loadingSketch?.stage(stage, sketchRoom);
  }

  // Network retries in one visit keep their high-water marks. A new controller
  // reuses the desk's progress bar, including any state left by a previous visit.
  const progressBar = ui.querySelector("[data-world-progress]");
  const progressFill = { house: 0, coast: 0, room: 0, sirui: 0, view: 0 };
  function progress(step, fill) {
    if (disposed || !progressBar || !(step in progressFill) || !(fill > progressFill[step])) return;
    progressFill[step] = Math.min(1, fill);
    loadingSketch?.progress?.(progressFill);
    progressBar.querySelector(`[data-progress-step="${step}"]`)?.style.setProperty("--fill", progressFill[step].toFixed(3));
    const steps = Object.values(progressFill);
    progressBar.setAttribute("aria-valuenow", String(Math.round((100 * steps.reduce((sum, value) => sum + value, 0)) / steps.length)));
    progressBar.classList.toggle("is-settling", progressFill.view === 0.9);
  }

  // GitHub Pages gzips models, so Content-Length counts compressed bytes while the stream yields
  // decompressed ones; the fraction is held short of complete until the last byte arrives.
  // Without a length every chunk still reports, at zero, so a caller can tell a slow body from a
  // stalled one.
  async function readWithProgress(response, report) {
    const length = Number(response.headers.get("content-length")) || 0;
    if (!response.body) return response.arrayBuffer();
    const reader = response.body.getReader(),
      chunks = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      report(length ? Math.min(0.97, received / length) : 0);
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes.buffer;
  }

  function modelTiming(url) {
    return { asset: new URL(url).pathname.split("/").pop(), startMilliseconds: performance.now() - startupStart };
  }

  function modelReader(step, timing) {
    return async (response) => {
      timing.headersMilliseconds = performance.now() - startupStart;
      const bytes = await (step ? readWithProgress(response, (fraction) => progress(step, 0.85 * fraction)) : response.arrayBuffer());
      timing.downloadedMilliseconds = performance.now() - startupStart;
      timing.bytes = bytes.byteLength;
      return bytes;
    };
  }

  // Fetch in parallel but decode in loadModel order so furniture never queues ahead of the house.
  const prefetched = new Map();
  function prefetch(url, { step = null, priority = "low" } = {}) {
    if (prefetched.has(url)) return;
    const abort = new AbortController();
    const timing = modelTiming(url);
    timing.prefetched = true;
    modelRequests.add(abort);
    const bytes = fetchModelBytes(url, { signal: abort.signal, priority }, modelReader(step, timing)).finally(() => modelRequests.delete(abort));
    // Observe early failures until loadModel consumes the promise.
    bytes.catch(() => {});
    prefetched.set(url, { bytes, timing });
  }

  async function loadModel(url, step = null) {
    const bindAvatar = async (model, bytes) => {
      if (config?.rooms.some((room) => room.bedTransfer) && /\/sirui-[^/]+\.glb$/.test(new URL(url).pathname) && crypto.subtle)
        model.coastalSourceSha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
          .map((value) => value.toString(16).padStart(2, "0"))
          .join("");
      return model;
    };
    const early = prefetched.get(url);
    prefetched.delete(url);
    const abort = new AbortController();
    const timing = early?.timing ?? modelTiming(url);
    modelTimings.push(timing);
    modelRequests.add(abort);
    try {
      const bytes = await downloadModelBytes(url, abort.signal, modelReader(step, timing), early?.bytes);
      timing.parseStartMilliseconds = performance.now() - startupStart;
      if (step) progress(step, 0.85);
      const model = await loader.parseAsync(bytes, new URL(".", url).href);
      timing.parsedMilliseconds = performance.now() - startupStart;
      if (step) progress(step, 1);
      return bindAvatar(model, bytes);
    } finally {
      modelRequests.delete(abort);
    }
  }

  function material(color, extra = {}) {
    const result = own(bindContactLighting(new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...extra }), finish?.contactLighting));
    staticLightField?.bindMaterial(result);
    lightInstallations?.bindMaterial(result);
    return result;
  }

  function mesh(geometry, mat, position, action) {
    const object = new THREE.Mesh(own(geometry), mat);
    object.position.set(...position);
    object.castShadow = object.receiveShadow = true;
    if (action) {
      object.userData.action = action;
      picks.push(object);
    }
    object.userData.fixedMaterial = true;
    world.add(object);
    return object;
  }

  function labelTexture(artifact, link) {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 800;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fffdf5";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#b7613e";
    ctx.fillRect(0, 0, c.width, 22);
    ctx.font = "600 30px sans-serif";
    ctx.fillText(artifact.label.toUpperCase(), 48, 94, 545);
    ctx.fillStyle = "#283735";
    ctx.font = "700 74px sans-serif";
    const title = link?.textContent.trim() || artifact.title;
    let line = "";
    let y = 196;
    for (const word of title.split(" ")) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > 550) {
        ctx.fillText(line, 48, y, 550);
        y += 84;
        line = word;
      } else line = next;
    }
    ctx.fillText(line, 48, y, 550);
    const tex = own(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;

    // Print the same mark as the project page. Give the detached SVG its
    // own inks, since a canvas image doesn't inherit the page's CSS.
    const mark = link?.querySelector("svg")?.cloneNode(true);
    if (mark) {
      mark.setAttribute("width", "360");
      mark.setAttribute("height", "360");
      mark.setAttribute("color", "#283735");
      mark.querySelector(".paper-mark__orange")?.setAttribute("fill", "#ed803f");
      mark.style.setProperty("--global-bg-color", "#fffdf5");
      const image = new Image();
      image.onload = () => {
        if (disposed) return;
        ctx.drawImage(image, 140, 380);
        tex.needsUpdate = true;
        requestFrame();
      };
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(mark));
    }
    return tex;
  }

  function imageTexture(url) {
    if (textureCache.has(url)) return textureCache.get(url);
    let settled;
    const pending = new Promise((resolve) => (settled = resolve));
    textureLoads.add(pending);
    const tex = new THREE.TextureLoader().load(
      url,
      () => {
        tex.userData.ready = true;
        settled();
        textureLoads.delete(pending);
        requestFrame();
      },
      undefined,
      () => {
        tex.userData.failed = true;
        settled();
        textureLoads.delete(pending);
        requestFrame();
      }
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    textureCache.set(url, tex);
    return own(tex);
  }

  function roomPoint(id, point) {
    const offset = config.rooms.find((r) => r.id === id)?.offset || [0, 0, 0];
    return point.map((v, i) => v + offset[i]);
  }

  // Where the desk's interactive props stand. The manifest can place them (rooms[study].desk, world
  // coordinates); the code below works in the study's offset frame, so its points are taken back
  // into that frame, and every prop falls back to the original desk's layout.
  function deskLayout() {
    const study = config.rooms.find((r) => r.id === "study");
    const offset = study?.offset || [0, 0, 0];
    const desk = study?.desk || {};
    const local = (point, fallback) => (point ? point.map((v, i) => v - offset[i]) : fallback);
    return { desk, local };
  }

  function makeDeskObjects() {
    const previousObjects = new Set(world.children);
    const cream = material(0xf4ecd8),
      ink = material(0x252c29);
    const { desk, local } = deskLayout();
    const deck = local(desk.turntable, [0.84, 0.91, -2.18]);
    const near = (base, d) => base.map((v, i) => v + d[i]);
    mesh(new THREE.BoxGeometry(0.68, 0.07, 0.43), material(0x71512b), deck);
    vinyl = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.017, 48), ink, near(deck, [-0.01, 0.046, 0.01]), { type: "spin" });
    vinylLabel = new THREE.Mesh(own(new THREE.CircleGeometry(0.063, 32)), material(0xffffff));
    vinylLabel.rotation.x = -Math.PI / 2;
    vinylLabel.position.y = 0.011;
    vinylLabel.userData.fixedMaterial = true;
    vinyl.add(vinylLabel);
    pendingVinylRecord = currentRecord;
    if (spinning && !reduced) recordMotion.cue(true);
    tonearm = new THREE.Group();
    tonearm.name = "Pivoted study tonearm";
    tonearm.position.set(...near(deck, [0.2, 0.076, -0.11]));
    const armMetal = material(0xa7b2b5, { metalness: 1, roughness: 0.28 });
    const addArm = (geometry, mat, position) => {
      const part = new THREE.Mesh(own(geometry), mat);
      part.position.set(...position);
      part.castShadow = part.receiveShadow = true;
      part.userData.fixedMaterial = true;
      tonearm.add(part);
      return part;
    };
    addArm(new THREE.CylinderGeometry(0.017, 0.02, 0.025, 16), armMetal, [0, 0, 0]);
    const armPath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, 0),
      new THREE.Vector3(-0.016, 0.01, 0.09),
      new THREE.Vector3(-0.075, 0.01, 0.18),
      new THREE.Vector3(-0.105, 0.01, 0.23),
    ]);
    addArm(new THREE.TubeGeometry(armPath, 18, 0.005, 8, false), armMetal, [0, 0, 0]);
    addArm(new THREE.CylinderGeometry(0.016, 0.016, 0.025, 12), armMetal, [0.004, 0.01, -0.025]);
    addArm(new THREE.BoxGeometry(0.022, 0.012, 0.028), ink, [-0.105, 0.002, 0.23]);
    addArm(new THREE.ConeGeometry(0.004, 0.018, 8), armMetal, [-0.105, -0.012, 0.23]).rotation.z = Math.PI;
    world.add(tonearm);
    for (let i = 0; i < records.length; i++) {
      const face = material(0xffffff, { map: imageTexture(records[i].cover) });
      const at = local(desk.records?.[i], [-1.22, 1.68, -2.14 + i * 0.36]);
      const sleeve = mesh(new THREE.BoxGeometry(0.34, 0.35, 0.025), [cream, cream, cream, cream, face, cream], at, {
        type: "record",
        index: i,
      });
      sleeve.rotation.y = desk.recordYaw ?? Math.PI / 2 + 0.08;
      sleeve.userData.home = { position: sleeve.position.clone(), rotation: sleeve.rotation.clone(), scale: sleeve.scale.clone() };
      sleeves.push(sleeve);
    }
    artifacts.forEach((a, index) => {
      const face = material(0xffffff, { map: labelTexture(a, paperLinks.get(a.url)) });
      const at = local(desk.papers?.[index], [-0.72 + index * 0.35, 0.884, -2.16]);
      const paper = mesh(new THREE.BoxGeometry(0.29, 0.4, 0.009), [cream, cream, cream, cream, face, cream], at, {
        type: "artifact",
        index,
      });
      paper.rotation.set(-Math.PI / 2, 0, index * 0.11 - 0.1 + (desk.paperYaw || 0));
      paper.userData.home = { position: paper.position.clone(), rotation: paper.rotation.clone(), scale: paper.scale.clone() };
      paperItems.push(paper);
    });
    const glass = mesh(
      new THREE.PlaneGeometry(2.45, 2.3),
      material(0xbee0dc, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
      local(desk.window, [0, 1.3, -3.13]),
      { type: "window" }
    );
    glass.rotation.y = desk.windowYaw || 0;
    glass.castShadow = false;
    glass.userData.noOcclusion = true;
    // Move all interactive desk objects with the upper study, including their
    // stored return positions. Album identity stays independent of room layout.
    world.children
      .filter((o) => !previousObjects.has(o))
      .forEach((o) => {
        o.position.fromArray(roomPoint("study", o.position.toArray()));
        if (o === tonearm) o.userData.restY = o.position.y;
        if (o.userData.home) o.userData.home.position.copy(o.position);
      });
    // One informal capybara print for the home, independent of its inhabitant, on the wall the
    // manifest's wallArt names (position on the wall, front facing [sin(yaw), 0, cos(yaw)]).
    const wallArt = new THREE.Group();
    wallArt.position.fromArray(config.wallArt.position ?? [-3.15, 1.38, 0.2325]);
    wallArt.rotation.y = config.wallArt.yaw ?? Math.PI;
    world.add(wallArt);
    wallArt.add(mesh(new THREE.BoxGeometry(0.88, 0.88, 0.035), material(0xb68b59), [0, 0, 0.0175]));
    wallArt.add(mesh(new THREE.BoxGeometry(0.82, 0.82, 0.039), cream, [0, 0, 0.0235]));
    portraitMaterial = material(0xffffff, { roughness: 0.9, map: imageTexture(new URL(config.wallArt.file, manifestUrl).href) });
    const portrait = mesh(new THREE.PlaneGeometry(0.73, 0.73), portraitMaterial, [0, 0, 0.0465]);
    wallArt.add(portrait);
    portrait.name = "Capybara beach party print";
    portrait.userData.fixedMaterial = true;
    updateRecords();
  }

  // The bed keeps a made duvet until someone lies down in it, then shows the pillow and duvet
  // fitted to that avatar (bin/refresh_coastal_bedding.py). Only the made bed is static light.
  const beddings = [];
  // The onsen's vault stays in the sun's shadow map while the cutaway lifts it, so the bath is lit
  // through its light well (light-well.mjs). ?onsen-light=open restores the open cutaway sun there.
  const shadowOnly = own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })),
    openOnsen = new URLSearchParams(location.search).get("onsen-light") === "open";
  let lightWell = null;
  // The glass front and terrace balustrade (glazing.mjs), and the two sliding doors, which stand
  // open in their rock jambs while the house is up by day and close at dusk.
  const glazing = own(createGlazing()),
    facadeDoors = [];
  let doorsPlaced = false,
    cabGlass;
  const facadeBounds = new Map();
  const actorDoorPosition = new THREE.Vector3();
  const actorDoorPose = { active: false, position: [0, 0, 0] };
  const railDoorPose = { active: false, position: [0, 0, 0] };
  const approachingRailDoor = { active: false, position: [0, 0, 0] };
  const doorVisitors = [actorDoorPose, null, railDoorPose, approachingRailDoor];
  let arrivalDoorSeconds = 0;
  function placeRailFoot(pose, [x, y, z]) {
    pose.active = true;
    pose.position[0] = x;
    pose.position[1] = y - (config.entrance?.straightDescent ? FILM_STAIR_EYE : WALK.eyeHeight);
    pose.position[2] = z;
  }
  function prepareArrivalDoor(shot, seconds, step) {
    if (shot.id !== "arrival" || !estateDoors) return;
    // The oak pivot takes 600 ms. Give it a cue on the admitted path one
    // swing ahead, then test the actual leaf before the camera takes a step.
    placeRailFoot(railDoorPose, visit.player.pose.eye);
    placeRailFoot(approachingRailDoor, sampleVisitorShot(shot, (seconds + step + 0.6) / shot.duration).eye);
    if (estateDoors.update(step, { visitors: doorVisitors })) refreshVisitBlocks();
    arrivalDoorSeconds += step;
  }
  function syncFacadeDoors() {
    if (!routine || !daylight) return;
    const open = daylight.daylight > 0.3 && routine.id !== "sleep";
    for (const door of facadeDoors) door.scheduledOpen = open;
  }
  function stepFacadeDoors(delta, moving, walk = null, visitors = null) {
    let changed = false;
    for (const door of facadeDoors) {
      if (door.closedBounds) continue;
      door.closedBounds = new THREE.Box3().setFromObject(door.object);
      if (!facadeBounds.has(door.id)) facadeBounds.set(door.id, new THREE.Box3());
      facadeBounds.get(door.id).union(door.closedBounds);
    }
    for (const door of facadeDoors) {
      // Nighttime closure must never turn a visible living-to-patio doorway into a dead end.
      const bounds = facadeBounds.get(door.id);
      const visitor = nearDoor(bounds, walk, 2.4) || visitors?.some((pose) => nearDoor(bounds, pose, 2.4));
      door.target = door.scheduledOpen || visitor ? door.slideX : 0;
      if (!doorsPlaced || !moving) door.offset = door.target;
      // A heavy lift-and-slide panel: about two seconds from closed to stacked, no overshoot.
      else door.offset += (door.target - door.offset) * (1 - Math.exp(-delta * 2.4));
      if (Math.abs(door.target - door.offset) < 0.0005) door.offset = door.target;
      const x = door.restX + door.offset;
      if (door.object.position.x !== x) changed = true;
      door.object.position.x = x;
    }
    doorsPlaced = facadeDoors.length > 0 && Boolean(routine && daylight);
    return changed;
  }

  // One wind for the coast (wind-field.mjs): the scene's active clock drives its gust fronts, the
  // Pacific minute its sea-breeze cycle, and the doors how much of it the house lets in. It moves with
  // the scene and holds still with it; an explicit change of time or motion recomposes it. The facade
  // curtains (curtain-rig.mjs) hang in it.
  let windCompose = true,
    curtainRig = null,
    bedroomCurtains = null;
  function stepWind(moving) {
    if (!moving && !windCompose) return;
    windCompose = false;
    const minute = routine && !routine.live ? routine.minute : livePacificMinute(config?.timeZone);
    coastWind.update({ seconds: elapsed, minute, doors: curtainRig?.doorOpenFraction ?? 0 });
    syncOceanWind(coastWind.state);
  }
  const covers = new Map();
  function syncBedding() {
    const sleeper =
      !walkMode?.active && container.dataset.animation === "sleep" && beddings.some((o) => o.userData.bedding === avatarId) ? avatarId : "empty";
    for (const object of beddings) object.visible = object.userData.bedding === sleeper;
    if (!walkMode?.active && rooms.has("sleep") && container.dataset.animation === "sleep" && sleeper === "empty")
      loadBedding(avatarId).catch(() => {});
  }
  // The visible sleeper's cover rises and falls around the chest; any other cover rests.
  function breatheBedding(moving, delta) {
    const chest = new THREE.Vector3();
    let found = false;
    for (const object of beddings) {
      if (object.userData.bedding === "empty") continue;
      object.traverse((mesh) => {
        if (!mesh.isMesh) return;
        if (!object.visible || !actor || reduced) return covers.get(mesh)?.reset();
        // The bedroom is occluded in other room/exterior views. Hold its state until it can be seen.
        if (currentRoom !== "sleep" && currentRoom !== "overview") return;
        if (!moving) return;
        if (/pillow/i.test(mesh.name)) return; // The fitted pillow is a static support, not another duvet island.
        if (!covers.has(mesh)) covers.set(mesh, createDynamicCover(mesh));
        const cover = covers.get(mesh);
        if (!cover) return;
        if (!found) {
          // Between the spine joint and the shoulders: where a lying chest lifts the cover.
          const spine = new THREE.Vector3(),
            left = new THREE.Vector3(),
            right = new THREE.Vector3();
          actor.traverse((o) => {
            if (!o.isBone) return;
            const name = o.name.replaceAll(".", "");
            if (name === "Spine") o.getWorldPosition(spine);
            if (name === "ArmL") o.getWorldPosition(left);
            if (name === "ArmR") o.getWorldPosition(right);
          });
          chest.copy(left).add(right).multiplyScalar(0.5).lerp(spine, 0.4);
          found = true;
        }
        cover.update(mesh.worldToLocal(chest.clone()), breathAt(elapsed), delta);
      });
    }
  }

  function receiverForRoom(id) {
    if (config?.retreat?.version && id === "study") return "library";
    if (config?.retreat?.version && id === "library-upper") return "upper";
    if (config?.installationReceivers?.groups?.[id]) return id;
    if (["study", "sleep", "onsen"].includes(id)) return "upper";
    return id === "outside" ? "exterior" : "living";
  }

  function receiverAt(position) {
    const groups = config?.installationReceivers?.groups;
    if (!groups) return null;
    const order = config.installationReceivers.order || [
      "bath-living",
      "bath-bedroom",
      "library",
      "library-upper",
      "gallery-lower",
      "gallery-upper",
      "gym",
      "living",
      "upper",
    ];
    for (const id of order) {
      const bounds = Array.isArray(groups[id]) ? groups[id] : [groups[id]];
      if (
        bounds.some(
          (box) =>
            box &&
            position.x >= box.min[0] &&
            position.x <= box.max[0] &&
            position.z >= box.min[2] &&
            position.z <= box.max[2] &&
            position.y >= box.min[1] - 0.12 &&
            position.y < box.max[1] - 0.5
        )
      )
        return id;
    }
    return "exterior";
  }

  const receiverBindings = new WeakMap();
  // The section tags are authored on the models. Keep the objects themselves so
  // the lift and its moving plants still see each change of pose and visibility.
  const cutawayRoofs = [];
  const cutawayCeilings = [];
  const cutawayPlantSupports = [];
  const plantBrush = createPlantBrush();
  const sceneFoley = createSceneFoley({
    emit: (detail) => document.dispatchEvent(new CustomEvent("coastal:foley", { detail })),
    plantAt: plantBrush.near,
  });
  function bindReceiver(root, group, { outdoor = false, temporary = false } = {}) {
    if (!lightInstallations || !root || receiverBindings.get(root) === group) return false;
    lightInstallations.bindModel(root, { group });
    root.traverse((object) => {
      if (!object.isMesh || object.userData.outline) return;
      for (const material of [object.material].flat()) {
        if (material === glazing) continue;
        staticLightField?.bindMaterial(material);
        if (outdoor) continue;
        const handle = skinDiffusion?.bind(material, material.name === "Sirui shirt" ? { surface: true, enabled: false } : {});
        if (handle) material.userData.skinDiffusion = handle;
        lightWell?.bindMaterial(material);
      }
    });
    if (!temporary) receiverBindings.set(root, group);
    return true;
  }

  function prepareModel(root, { outdoor = false, group = null, plantSupport = root } = {}) {
    root.traverse((o) => {
      entranceCull?.register(o);
      terraceHearth.bind(o);
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true;
      }
      if (o.userData.renderStyle) o.visible = o.userData.renderStyle === style;
      if (o.userData.shadowOnly && o.isMesh) {
        o.visible = !openOnsen;
        o.material = shadowOnly;
        o.receiveShadow = false;
        o.frustumCulled = false;
        o.userData.fixedMaterial = o.userData.noOcclusion = o.userData.noContactOcclusion = o.userData.noVolumeDepth = true;
      }
      if (o.userData.bedding) {
        beddings.push(o);
        if (o.userData.bedding !== "empty") o.userData.dynamic = true;
      }
      if (o.isMesh && [o.material].flat().some((m) => m?.name === GLASS_NAME)) {
        // Reflections of the cabin belong to the moving seaward leaves alone.
        const cabin = o.userData.cliffLiftPart === "cabDoorBeach" && config.cliffLift;
        glaze(o, cabin ? (cabGlass ??= own(createCabGlazing(config.cliffLift))) : glazing);
      }
      if (o.userData.facadeDoor) {
        facadeDoors.push({ object: o, id: o.userData.facadeDoor, slideX: o.userData.slideX, restX: o.position.x, offset: 0, target: 0 });
        o.traverse((part) => (part.userData.dynamic = true));
      }
      if (o.userData.libraryLadder) o.userData.dynamic = true;
      if (o.userData.caveRoof) cutawayRoofs.push(o);
      else if (o.userData.roomCeilingFor || o.userData.bathroomCeilingFor) cutawayCeilings.push(o);
      const cutawaySupport = o.userData.cutawayCompanionSupport ?? o.userData.cutawayVegetationSupport;
      if (cutawaySupport) {
        const name = THREE.PropertyBinding.sanitizeNodeName(cutawaySupport);
        const support = root.getObjectByName(name) || world.getObjectByName(name);
        if (support) cutawayPlantSupports.push({ plant: o, support });
      }
      // GLTFLoader splits a multi-material node into meshes. bindModel
      // inherits the node's lights unless a mesh supplies its own group.
      if (o.isMesh && o.name.startsWith("core_") && !o.userData.installationGroup && !o.parent?.userData.installationGroup) {
        if (
          /^core_estate_(terrace|pool|pavilion|garden|portal|sink)/.test(o.name) ||
          /^core_retreat_(clifftop|private_arrival|arrival)/.test(o.name) ||
          o.name === "core_infinity_water"
        )
          o.userData.installationGroup = "exterior";
        else if (/^core_retreat_library/.test(o.name)) o.userData.installationGroup = "library";
        else if (/^core_estate_library_mezzanine_finish/.test(o.name)) o.userData.installationGroup = "library-upper";
        else if (/^core_gym/.test(o.name)) o.userData.installationGroup = "gym";
        else o.userData.installationGroup = "architecture";
      }
      if (o.isMesh && [o.material].flat().some((material) => /(?:warm opal diffuser|festoon bulb glass)/.test(material?.name || ""))) {
        if (group === "library" || group === "library-upper") o.userData.roomLight = group;
        else if (o.name.startsWith("core_estate_structure")) o.userData.installationGlow = "gallery-lower";
        else if (o.name.startsWith("core_estate_pavilion")) o.userData.installationGlow = "outdoor-pavilion";
        else if (o.name.startsWith("core_estate_garden")) o.userData.installationGlow = "garden-path";
      }
      // Two diffusers still carry the "outdoor-portal" tag of the pavilion lamp the opened stair hall
      // retired (portal-brow, December 7); untended, they glowed at full strength day and night. Each now
      // glows with the lamp it sits beside: the onsen-side oak cove, and the supper gallery's bench.
      if (o.isMesh && o.userData.installationGlow === "outdoor-portal") {
        const owner = Object.entries(PORTAL_GLOW_OWNERS).find(([prefix]) => o.name.startsWith(prefix))?.[1];
        if (owner) o.userData.installationGlow = owner;
        else delete o.userData.installationGlow;
      }
    });
    syncBedding();
    syncFacadeDoors();
    art.apply(root, style);
    coastalWind?.bind(root, plantSupport);
    plantBrush.add(root);
    bindReceiver(root, group || (outdoor ? "exterior" : "architecture"), { outdoor });
    configureStaticModelIndices(root, style);
    pacific?.invalidateReflection?.();
    return root;
  }

  function bindOnsenStone(root) {
    if (!onsenWater) return;
    root.traverse((stone) => {
      if (stone.isMesh)
        for (const material of [stone.material].flat()) if (/warm cut stone/i.test(material?.name || "")) onsenWater.bindCausticReceiver(material);
    });
  }

  async function loadRoom(id, step = null) {
    if (rooms.has(id)) return rooms.get(id);
    if (pendingRooms.has(id)) return pendingRooms.get(id);
    const entry = config.rooms.find((r) => r.id === id);
    if (!entry) return null;
    const furnished = furniture?.load(id);
    const equipment = id === "gym" ? import("./deferred/gym-equipment.mjs?v=seat-20261230").catch(() => null) : null;
    const pending = loadModel(new URL(entry.file, manifestUrl).href, step)
      .then(async (gltf) => {
        const gym = equipment ? await equipment : null;
        if (disposed) {
          release(gltf.scene);
          return null;
        }
        gym?.dressGymEquipment(gltf.scene);
        if (id === "study") warmPracticals.bindStudy(gltf.scene);
        const root = prepareModel(gltf.scene, { group: receiverForRoom(id) });
        root.name = `room-${id}`;
        world.add(root);
        root.traverse((o) => {
          // Collect the authored cup in the room's existing load pass. Before
          // the kitchen arrives there is nothing to look for in the world.
          if (o.userData.activityProp === "coffee-cup") coffeePieces.push(o);
          if (o.isMesh && o.name.startsWith("onsen_water")) {
            water = o;
            water.updateWorldMatrix(true, false);
            const pool = measurePoolGeometry(water, root),
              tint = [water.material].flat()[0];
            // Let the shallow bath show the stone through the steam. The same
            // absorption colours the return to the eye and the caustic receiver.
            if (tint?.isMeshPhysicalMaterial) {
              tint.transmission = 0.96;
              tint.attenuationDistance = 0.34;
            }
            // The light reaching the stone crosses the same turquoise water the view does.
            onsenWater = createOnsenWater({
              ...pool,
              absorption: tint?.attenuationColor
                ? tint.attenuationColor.toArray().map((c) => -Math.log(Math.max(c, 1e-3)) / tint.attenuationDistance)
                : undefined,
            });
            // The basin's stone takes the hand's ripples as caustics (onsen-water.mjs).
            bindOnsenStone(root);
            prepareSteam(pool);
            const geometry = onsenWater.surfaceGeometry().applyMatrix4(water.matrixWorld.clone().invert());
            water.geometry.dispose();
            water.geometry = geometry;
            water.geometry.boundingSphere.radius += 0.035;
            for (const m of [water.material].flat()) {
              m.thickness = pool.depth;
              onsenWater.bindMaterial(m, water);
            }
            water.customDepthMaterial = own(new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide }));
            water.customDepthMaterial.colorWrite = false;
            onsenWater.bindMaterial(water.customDepthMaterial, water);
            // A transmissive interface must not cast an opaque shadow across
            // the bath floor or become an opaque normal-depth AO occluder.
            // The stone receiver above handles focusing through the surface.
            water.castShadow = false;
            water.userData.fixedMaterial = true;
            water.userData.noContactOcclusion = true;
          }
        });
        // The initial reveal waits for the default pieces, including their embedded textures.
        // A timeout here exposed placeholder furniture, then replaced it in front of the visitor.
        // Later, deliberately streamed detail keeps the bounded attach wait.
        if (firstFrameMilliseconds === null) await furnished;
        // The room's furniture joins it before its programs compile.
        await furniture?.attach(id, root, furnished);
        await dining?.attach(id, root);
        if (disposed) return null;
        // The arrival room compiles with the first composed view. Rooms streamed afterwards stay
        // hidden until their programs are ready, so the visible view keeps drawing meanwhile.
        if (firstFrameMilliseconds !== null) {
          root.visible = false;
          await compilePrograms();
          if (disposed) return null;
          root.visible = true;
        }
        rooms.set(id, root);
        // The opaque face's dark diffuse material must exist before the static
        // collector starts. Moving equipment retains its later composition timing.
        if (id === "gym" && config.training && !gymScreen) {
          gymScreen = createTrainingScreen({ room: root, training: config.training });
          gymScreen.drawBoard(boardInfo());
          picks.push(...gymScreen.objects());
          cleanup.push(() => gymScreen?.dispose());
        }
        if (id === "sleep") refreshBedSeat();
        cameraField?.addRoot(root);
        requestFrame();
        prepareStaticLight();
        return root;
      })
      .finally(() => pendingRooms.delete(id));
    pendingRooms.set(id, pending);
    return pending;
  }

  const detailPending = new Map();
  const detailRoots = new Map();
  // Measure the visitor path. The lab would preload every file before the press.
  const detailTimings = detailFlags.get("detail-timing") === "1" ? new Map() : null;
  let overviewTiming = null;
  const detailCarriers = new THREE.Group();
  const detailCamera = new THREE.Vector3();
  const textureSlots = [
    "map",
    "metalnessMap",
    "roughnessMap",
    "normalMap",
    "aoMap",
    "specularIntensityMap",
    "specularColorMap",
    "sheenColorMap",
    "sheenRoughnessMap",
    "clearcoatMap",
    "clearcoatRoughnessMap",
    "clearcoatNormalMap",
  ];
  cleanup.push(() => release(detailCarriers));

  // A streamed finish copied onto a material already on screen, and the way back to what it was.
  function applyDonor(material, donor) {
    for (const slot of textureSlots) if (donor[slot]) material[slot] = donor[slot];
    if (material.userData.streamedFinishColor && donor.map) material.color.copy(donor.color);
    if (donor.normalMap) material.normalScale.copy(donor.normalScale);
    if (donor.aoMap) material.aoMapIntensity = donor.aoMapIntensity;
    if (donor.clearcoatNormalMap) material.clearcoatNormalScale.copy(donor.clearcoatNormalScale);
    material.needsUpdate = true;
  }
  function holdFinish(material) {
    const slots = Object.fromEntries(textureSlots.map((slot) => [slot, material[slot]])),
      color = material.color?.clone(),
      normalScale = material.normalScale?.clone(),
      aoMapIntensity = material.aoMapIntensity,
      clearcoatNormalScale = material.clearcoatNormalScale?.clone();
    return () => {
      Object.assign(material, slots);
      if (color) material.color.copy(color);
      if (normalScale) material.normalScale.copy(normalScale);
      material.aoMapIntensity = aoMapIntensity;
      if (clearcoatNormalScale) material.clearcoatNormalScale.copy(clearcoatNormalScale);
      material.needsUpdate = true;
    };
  }
  const detailReports = new Map();
  // Late arrivals come in under one soft dissolve once the view is nearly still (scene-dissolve.mjs);
  // with reduced or paused motion they appear at once, as before.
  let sceneDissolve = null;
  function revealSoftly(change, groupReady) {
    if (!sceneDissolve || holdingVisitFrame() || reduced || paused || window.siteMotion?.paused || document.hidden) {
      change();
      requestFrame();
      return Promise.resolve();
    }
    return sceneDissolve.reveal(change, { groupReady });
  }
  const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
  // Details that arrive together compile together: the driver works on all of their programs at
  // once instead of one model after another (a walk's eleven models took 6 s in turn).
  let arrivalBatch = null;
  function compileArrival(root) {
    if (!arrivalBatch) {
      const batch = { roots: [], prepared: 0 };
      // A short gather: models requested together finish parsing within a few hundred ms.
      batch.promise = programQueue
        .then(() => new Promise((resolve) => setTimeout(resolve, 180)))
        .then(() => {
          if (arrivalBatch === batch) arrivalBatch = null;
          return compilePrograms(null, { roots: batch.roots });
        });
      arrivalBatch = batch;
    }
    arrivalBatch.roots.push(root);
    return arrivalBatch;
  }

  // The extra transparent programs used to link synchronously in the first
  // moving frame. Submit them alongside the detail downloads, without adding
  // work to the initial view or borrowing materials from the visible roof.
  function prepareOpening(roots) {
    if (!wholeHomeWarmup || !programProbe || disposed) return null;
    const group = roofLift.openingVariants(roots);
    if (!group) return null;
    // Both submission and the driver's later readiness check are optional.
    // Leave compilation to the first draw if either fails, so the room still opens.
    try {
      const materials = submitPrograms(renderer, scene, camera, { target: programProbe, roots: [group] });
      return materials && waitForPrograms(renderer, materials, { shouldContinue: () => !disposed }).catch(() => false);
    } catch {
      return null;
    }
  }
  // Textures upload on their first draw, one main-thread copy each. Uploading them a task apiece
  // before a model appears keeps its first frame from paying for all of them at once.
  async function uploadTextures(materials) {
    const textures = new Set();
    for (const material of materials)
      for (const value of Object.values(material)) if (value?.isTexture && !value.isRenderTargetTexture) textures.add(value);
    for (const texture of textures) {
      if (disposed) return;
      if (renderer.properties.get(texture).__webglTexture) continue;
      renderer.initTexture(texture);
      await nextTask();
    }
  }
  // Materials already on screen that take a streamed finish: each one's new programs are created
  // with the finish applied, the material returns to what is drawn now while the driver compiles,
  // and the finish is applied for good once those programs are ready.
  async function prepareFinishes(changes) {
    const ready = new Set();
    let lastYield = performance.now();
    for (const [material, { donor, meshes }] of changes) {
      const restore = holdFinish(material);
      let submitted;
      try {
        applyDonor(material, donor);
        submitted = submitPrograms(renderer, scene, camera, {
          target: programProbe,
          overrides: finish?.programWarmup?.overrides,
          roots: [...meshes],
        });
      } finally {
        restore();
      }
      if (!submitted) continue;
      for (const entry of submitted) ready.add(entry);
      // Cached variants are cheap. Yield for actual work instead of waiting
      // an entire frame behind the running scene after each piece of joinery.
      if (performance.now() - lastYield >= 4) {
        await nextTask();
        if (disposed) return;
        lastYield = performance.now();
      }
    }
    await uploadTextures(Array.from(changes.values(), ({ donor }) => donor));
    if (!disposed) await waitForPrograms(renderer, ready, { shouldContinue: () => !disposed });
  }

  // Once the scene is drawing, a detail joins hidden. Its programs compile on the driver's threads
  // and its textures upload a task at a time, so it never stops the page; then it arrives under
  // a soft dissolve (revealSoftly) instead of popping in. `report` hears "loaded" and "prepared".
  function loadSceneDetail(entry, report) {
    if (!entry || disposed) return Promise.resolve(null);
    if (detailRoots.has(entry.file)) return Promise.resolve(detailRoots.get(entry.file));
    if (typeof report === "function") {
      if (!detailReports.has(entry.file)) detailReports.set(entry.file, new Set());
      detailReports.get(entry.file).add(report);
    }
    if (detailPending.has(entry.file)) return detailPending.get(entry.file);
    const timing = detailTimings && { requested: performance.now() - startupStart };
    if (timing) detailTimings.set(entry.file, timing);
    // Fetch the optional finish alongside the terrace GLB. Keep the original
    // planting if the module is unavailable and leave other rooms untouched.
    const seating = entry.file === "detail-listening-bar.glb" ? import("./deferred/listening-seat.mjs?v=vault-20261229").catch(() => null) : null;
    const garden = entry.file === "detail-ocean-baths.glb" ? import("./deferred/workout-garden.mjs?v=joint-20261229").catch(() => null) : null;
    const pending = loadModel(new URL(entry.file, manifestUrl).href)
      .then(async ({ scene: root }) => {
        if (timing) timing.parsed = performance.now() - startupStart;
        detailReports.get(entry.file)?.forEach((hear) => hear("loaded"));
        if ((garden || seating) && !disposed) {
          try {
            const seat = await seating;
            if (!disposed && seat) {
              seat.dressListeningSeat(root);
              seat.joinLoggiaRail(root);
              seat.mapVaultCuts(shellRoot);
            }
            const finish = await garden;
            if (!disposed) await finish?.dressWorkoutGarden(root, shellRoot, () => disposed);
            if (!disposed) finish?.knitGarden(root, shellRoot);
          } catch (error) {
            release(root);
            throw error;
          }
        }
        const host = entry.room ? rooms.get(entry.room) : shellRoot;
        if (disposed || !host) {
          release(root);
          if (!disposed) throw new Error("Detail has no room: " + entry.file);
          return null;
        }
        const live = firstFrameMilliseconds !== null && Boolean(programProbe);
        const finishes = new Set(entry.finishMaterials || []);
        const donors = new Map();
        const carriers = [];
        const members = entry.members && new Set(entry.members.map((name) => THREE.PropertyBinding.sanitizeNodeName(name)));
        root.traverse((o) => {
          if (!o.isMesh) return;
          if (finishes.size) {
            for (const material of [o.material].flat()) if (finishes.has(material.name)) donors.set(material.name, material);
          }
          if (!members) return;
          for (let p = o; p && p !== root; p = p.parent) if (members.has(p.name)) return;
          carriers.push(o);
        });
        for (const name of finishes) {
          if (!donors.has(name)) {
            release(root);
            throw new Error("Missing streamed material " + name);
          }
        }
        // Carrier meshes keep their texture ownership until disposal. They are
        // never attached to the rendered world or any collision/light collector.
        for (const mesh of carriers) detailCarriers.add(mesh);
        const restyled = new Map();
        // Most details add geometry only. Only a finish can change the host's existing meshes.
        if (donors.size) {
          host.traverse((o) => {
            if (!o.isMesh) return;
            for (const material of [o.material].flat()) {
              const donor = donors.get(material.name);
              if (!donor) continue;
              if (live) {
                let change = restyled.get(material);
                if (!change) {
                  change = { donor, meshes: new Set() };
                  restyled.set(material, change);
                }
                change.meshes.add(o);
              } else applyDonor(material, donor);
            }
          });
        }
        if (live) root.visible = false;
        host.add(root);
        const supportsBefore = cutawayPlantSupports.length;
        try {
          prepareModel(root, { group: entry.room ? receiverForRoom(entry.room) : null, plantSupport: host });
          if (entry.room) interiorReflections?.attach(entry.room, root);
        } catch (error) {
          release(root);
          throw error;
        }
        root.name = "streamed:" + entry.file;
        if (live) {
          if (timing) timing.queued = performance.now() - startupStart;
          // Prepare finishes while the new geometry joins its batch. No donor
          // is left on a visible mesh until its room is ready.
          const batch = compileArrival(root);
          const arrival = batch.promise;
          const finishing = restyled.size && canPreparePrograms(renderer) ? prepareFinishes(restyled) : null;
          const ready = finishing ? Promise.all([arrival, finishing]) : arrival;
          if (cutawayPlantSupports.length > supportsBefore) {
            const plants = cutawayPlantSupports.slice(supportsBefore).map(({ plant }) => plant);
            await Promise.all([ready, prepareOpening(plants)]);
          } else await ready;
          if (disposed) return null;
          if (timing) timing.programs = performance.now() - startupStart;
          const materials = new Set();
          root.traverse((o) => o.isMesh && [o.material].flat().forEach((material) => material && materials.add(material)));
          await uploadTextures(materials);
          if (timing) timing.textures = performance.now() - startupStart;
          // Software and synchronous renderers only need the texture upload.
          if (restyled.size && !finishing) await uploadTextures(Array.from(restyled.values(), ({ donor }) => donor));
          if (disposed) return null;
          if (timing) timing.prepared = performance.now() - startupStart;
          detailReports.get(entry.file)?.forEach((hear) => hear("prepared"));
          // A room with more textures can miss its siblings' fade by a frame.
          // Only count models already in this compile, never later downloads.
          batch.prepared++;
          await revealSoftly(
            () => {
              for (const [material, { donor }] of restyled) applyDonor(material, donor);
              root.visible = true;
            },
            () => batch.prepared === batch.roots.length
          );
          if (disposed) return null;
          if (timing) timing.revealed = performance.now() - startupStart;
        }
        warmPracticals.bindModel(root);
        if (entry.room === "onsen") bindOnsenStone(root);
        if (entry.room !== "sleep") {
          cameraField?.addRoot(root);
          visitFields.forEach((field) => field.addRoot(root));
        }
        detailRoots.set(entry.file, root);
        if (timing) timing.attached = performance.now() - startupStart;
        if (entry.room === "sleep") {
          refreshBedSeat();
          syncBedding();
        }
        // Attached and decoded geometry is ready for orbit or physics.
        if (!disposed) requestFrame();
        return root;
      })
      .finally(() => {
        detailPending.delete(entry.file);
        detailReports.delete(entry.file);
      });
    detailPending.set(entry.file, pending);
    return pending;
  }

  function loadBedding(variant) {
    const file = config?.streamedBedding?.[variant];
    return loadSceneDetail(file && { file, room: "sleep" });
  }

  function loadAllDetail() {
    return Promise.all([
      ...(config?.streamedDetails || []).map((entry) => loadSceneDetail(entry)),
      ...Object.keys(config?.streamedBedding || {}).map(loadBedding),
    ]);
  }

  function walkDetailReady() {
    return (
      (config?.streamedDetails || []).every((entry) => detailRoots.has(entry.file)) &&
      (!config?.streamedBedding?.empty || detailRoots.has(config.streamedBedding.empty))
    );
  }

  // Everything a walk needs, with `onProgress(fraction)` filled by the work itself: each detail
  // counts once fetched and parsed, again once its programs and textures are ready, and fully once
  // it is in the scene.
  function loadWalkDetail(onProgress) {
    const bedding = config?.streamedBedding?.empty;
    const entries = [...(config?.streamedDetails || []), ...(bedding ? [{ file: bedding, room: "sleep" }] : [])];
    const done = new Map(entries.map((entry) => [entry.file, detailRoots.has(entry.file) ? 1 : 0]));
    const tell = () => onProgress?.([...done.values()].reduce((sum, value) => sum + value, 0) / Math.max(1, done.size));
    const hear = (file) => (stage) => {
      done.set(file, Math.max(done.get(file), stage === "loaded" ? 0.45 : 0.85));
      tell();
    };
    tell();
    return Promise.all(
      entries.map((entry) =>
        loadSceneDetail(entry, typeof onProgress === "function" ? hear(entry.file) : undefined).then((root) => {
          done.set(entry.file, 1);
          tell();
          return root;
        })
      )
    );
  }

  function firstDetails(id) {
    return (config.streamedDetails || []).filter((entry) => entry.firstFrame?.includes(id));
  }

  function loadDestinationDetail(destination, timing = null) {
    const selected = (config?.streamedDetails || []).filter((entry) => entry.places.includes(destination) || entry.firstFrame?.includes(destination));
    let needsPrograms = selected.some((entry) => !detailRoots.has(entry.file));
    const needed = selected.map((entry) => loadSceneDetail(entry));
    const exterior = ["entrance", "overview", "outside"].includes(destination) || config?.walk?.places?.[destination]?.room === "outside";
    if (exterior && pacific && !pacific.neighboursReady) {
      needed.push(pacific.loadNeighbours());
      needsPrograms = true;
    }
    if (destination === "sleep" && config?.streamedBedding) {
      const variant = container.dataset.animation === "sleep" ? avatarId : "empty";
      needsPrograms ||= !detailRoots.has(config.streamedBedding[variant]);
      needed.push(loadBedding(variant));
    }
    // The path crosses into the garden lamp's shadow a couple of steps from the gate.
    // Submit its clipped body shaders alongside the scenery. Never hold the view for them.
    if (destination === "entrance" && config?.installationReceivers?.groups?.["entry-garden"]) {
      const ticket = avatarTicket;
      walkPresence
        ?.prepare({
          scene,
          camera,
          bindEntrance: (root) => bindReceiver(root, "entry-garden", { temporary: true }),
          shouldContinue: () => !disposed && ticket === avatarTicket,
        })
        .catch(() => {}); // An optional warmup can fall back to the first draw.
    }
    const opening = destination === "overview" ? prepareOpening(cutawayRoofs) : null;
    if (!needsPrograms) return opening;
    if (opening) needed.push(opening);
    return Promise.all(needed).then(() => {
      // The public destination also waits for the scene-wide submission queue.
      if (timing) timing.files = performance.now() - startupStart;
      if (firstFrameMilliseconds !== null) return compilePrograms(null, { wait: false });
    });
  }

  function approachDetail() {
    if (firstFrameMilliseconds === null) {
      detailCamera.copy(camera.position);
      return;
    }
    if (detailCamera.distanceToSquared(camera.position) < 0.0625) return;
    detailCamera.copy(camera.position);
    for (const entry of config?.streamedDetails || []) {
      if (
        !detailRoots.has(entry.file) &&
        !detailPending.has(entry.file) &&
        entry.near &&
        camera.position.toArray().every((v, i) => entry.near.min[i] <= v && v <= entry.near.max[i])
      ) {
        loadSceneDetail(entry).catch(() => {});
      }
    }
  }

  // The clifftop planting (bin/refresh_coastal_flora.py) is only seen from the coast, so it loads the
  // first time the visitor goes outside and appears once its programs are ready.
  let floraLoad = null,
    hinterlandLoad = null,
    coastWarmups = 0;
  function loadCoast({ includeFlora = true, surveyBeforeReveal = false } = {}) {
    const flora = includeFlora && config.flora && !floraLoad ? attachFlora() : null,
      hinterland = config.hinterland && !hinterlandLoad ? attachHinterland({ surveyBeforeReveal }) : null;
    if (flora || hinterland) {
      // Attach everything this destination needs before starting one scene-wide warmup.
      // Keep a successful model and allow a failed download to retry on another visit.
      const revealed = revealCoast([flora, hinterland]);
      if (flora)
        floraLoad = revealed.then(async () => {
          if (!(await flora)) floraLoad = null;
        });
      if (hinterland)
        hinterlandLoad = revealed.then(async () => {
          if (!(await hinterland)) hinterlandLoad = null;
        });
    }
    return Promise.all([includeFlora ? floraLoad : null, hinterlandLoad]);
  }
  async function revealCoast(attachments) {
    const prepared = (await Promise.all(attachments)).filter(Boolean);
    if (disposed || !prepared.length) return;
    coastWarmups++;
    try {
      // Only the new land and planting: the rest of the scene's programs are already prepared.
      const roots = prepared.map((reveal) => reveal.root).filter(Boolean);
      await compilePrograms(null, { roots: roots.length ? roots : null });
    } finally {
      coastWarmups--;
    }
    if (disposed) return;
    const show = () => prepared.forEach((reveal) => reveal());
    // A guided visit holds its frame until the coast is ready, so it takes the coast at once.
    if (visit || pendingVisit) show();
    else await revealSoftly(show);
    requestFrame();
  }
  async function attachFlora() {
    try {
      // Start the small relief map alongside the planting. Never stall the
      // entire coast on a slow optional image or compile it on a weak tier.
      const model = loadModel(new URL(config.flora, manifestUrl).href);
      const detail =
        !navigator.connection?.saveData && quality?.tier !== "low" && canPreparePrograms(renderer)
          ? Promise.all([import("./iceplant.mjs"), new THREE.ImageLoader().loadAsync(new URL("iceplant.webp", manifestUrl).href)]).catch(() => null)
          : null;
      const gltf = await model;
      if (disposed) return release(gltf.scene);
      if (detail) {
        let timer;
        const ready = await Promise.race([detail, new Promise((resolve) => (timer = setTimeout(resolve, 250, null)))]);
        clearTimeout(timer);
        if (disposed) return release(gltf.scene);
        if (ready) {
          const [{ shadeIceplant }, image] = ready;
          const mesh = gltf.scene.getObjectByName("core_flora_red_iceplant");
          const tile = new THREE.Texture(image);
          if (shadeIceplant(mesh, tile)) {
            tile.needsUpdate = true;
            own(tile);
            await uploadTextures([mesh.material]);
            if (disposed) return release(gltf.scene);
          } else tile.dispose();
        }
      }
      compactFreshModelIndices(gltf.scene);
      const root = prepareModel(gltf.scene, { outdoor: true });
      root.name = "clifftop-flora";
      palm = root.getObjectByName("core_flora_palm_fronds");
      // Foliage moves in the breeze, so it stays out of the static light field.
      root.traverse((o) => (o.userData.dynamic = true));
      root.visible = false;
      world.add(root);
      return Object.assign(
        () => {
          root.visible = true;
        },
        { root }
      );
    } catch {
      // The coast still reads without its planting.
    }
  }

  // ── Hinterland (bin/build_coastal_hinterland.py) ──────────────────────────────────────────────
  // The land beyond the mainland's walls (the mesa and its canyons, both coasts, the lookout and
  // the gliderport) streams the first time the visitor goes outside or zooms out to the whole
  // house, and appears once its programs are ready, like the planting above. hinterland.mjs poses
  // the gliders from the scene clock, turns the gliderport's wind sock in the coast wind and extends
  // the camera's terrain grid over the new land.
  let ridgeFlights = null,
    coastRoot = null;
  function surveyCoves(root) {
    try {
      pacific?.quietSand(root);
      pacific?.captureSeabedAsync([coastRoot, root], () => requestFrame());
    } catch {
      // The near coast still supplies the water depth if the distant survey is unavailable.
    }
  }
  // Borrow the cliff's live sandstone program and the scene's existing light.
  // The temporary surface owns only its geometry. A failed request keeps it
  // for the next visit, a successful one swaps it under the same dissolve.
  let coastPreview = null,
    coastFloor = null;
  function showCoastPreview() {
    if (coastPreview || !coastRoot) return;
    let rock;
    coastRoot.traverse((o) => {
      if (!rock && o.isMesh && o.material?.name === "golden coastal sandstone") rock = o.material;
    });
    if (!rock) return;
    const geometry = coastPreviewGeometry(config.hinterland.cameraGrid);
    if (!geometry) return;
    coastPreview = new THREE.Mesh(geometry, rock);
    coastPreview.name = "coast-preview";
    coastPreview.raycast = () => {};
    coastPreview.receiveShadow = true;
    Object.assign(coastPreview.userData, {
      fixedMaterial: true,
      dynamic: true,
      noOcclusion: true,
      noContactOcclusion: true,
      noVolumeDepth: true,
      walk: "through",
    });
    world.add(coastPreview);
    coastFloor = coastFloorProbe(coastPreview);
  }
  function retireCoastPreview() {
    if (!coastPreview) return;
    coastPreview.removeFromParent();
    coastPreview.geometry.dispose();
    coastPreview = null;
    pacific?.invalidateReflection?.();
  }
  cleanup.push(() => {
    retireCoastPreview();
    coastFloor = null;
  });
  async function attachHinterland({ surveyBeforeReveal = false } = {}) {
    try {
      const coast = Promise.all([loadModel(new URL(config.hinterland.file, manifestUrl).href), import("./hinterland.mjs")]);
      if (!surveyBeforeReveal) showCoastPreview();
      const [gltf, { bindHinterland, growCoastalScrub }] = await coast;
      if (disposed) return release(gltf.scene);
      growCoastalScrub(gltf.scene);
      const root = prepareModel(gltf.scene, { outdoor: true });
      root.name = "coastal-hinterland";
      // Distant ground, planting and gliders stay out of the static light field.
      root.traverse((o) => (o.userData.dynamic = true));
      ridgeFlights = bindHinterland(root, config, physicalTime).gliders;
      if (daylight) ridgeFlights.setSunHeight(daylight.altitude);
      root.visible = false;
      world.add(root);
      // A guided visit waits for the headland. Read its coves while the driver
      // prepares the materials, so the water also has its depth at the first note.
      if (surveyBeforeReveal) surveyCoves(root);
      return Object.assign(
        () => {
          root.visible = true;
          retireCoastPreview();
          coastFloor = coastFloorProbe(root);
          if (!surveyBeforeReveal) surveyCoves(root);
        },
        { root }
      );
    } catch {
      // The house and its coast still read without the land around them.
    }
  }
  // ── end hinterland ─────────────────────────────────────────────────────────────────────────────

  function release(root) {
    art.forget(root);
    const skeletons = new Set(),
      retiredMaterials = new Set();
    root.traverse((o) => {
      if (o.isSkinnedMesh && o.skeleton) skeletons.add(o.skeleton);
      if (!o.isMesh || o.userData.outline) return;
      o.geometry.dispose();
      resources.delete(o.geometry);
      const materials = [o.userData.baseMaterial || o.material, ...Object.values(o.userData.styleMaterials || {})].flat();
      for (const material of materials) retiredMaterials.add(material);
      if (o.userData.inkOutline) retiredMaterials.add(o.userData.inkOutline.material);
    });
    skeletons.forEach((skeleton) => skeleton.dispose());
    root.removeFromParent();
    retireCompiledMaterials(renderer, retiredMaterials, { isDisposed: () => disposed, onDispose: (material) => resources.delete(material) }).catch(
      (error) => console.error("Could not retire a model material", error)
    );
  }

  async function setAvatar(id, step = null) {
    if (!config) return;
    const entry = config.avatars.find((a) => a.id === id) || config.avatars[0];
    const ticket = ++avatarTicket;
    ui.setAttribute("aria-busy", "true");
    try {
      // Contact data is small and independent of the model download. Still verify both
      // sources together before allowing a transfer, and keep the normal still on failure.
      const needsContacts = config.rooms.some((room) => room.bedTransfer);
      const [gltf, contacts] = await Promise.all([
        loadModel(new URL(entry.file, manifestUrl).href, step),
        needsContacts
          ? fetch(new URL("character-contacts.json", manifestUrl))
              .then((response) => (response.ok ? response.json() : null))
              .catch(() => null)
          : null,
      ]);
      let contact = null,
        bindingError = null;
      if (needsContacts) {
        try {
          if (!contacts) throw new Error("Character support unavailable");
          const measured = contacts.avatars[entry.id],
            native = config.rooms.find((room) => room.bedTransfer).bedTransfer.footSourceGlbSha256?.[entry.id];
          if (!gltf.coastalSourceSha256 || measured?.lounge.sourceGlbSha256 !== gltf.coastalSourceSha256 || native !== gltf.coastalSourceSha256)
            throw new Error("Character support does not match the delivered model");
          contact = measured;
        } catch (error) {
          bindingError = error.message;
          // Preserve the ordinary still and room controls when a support source
          // cannot be bound. An unverified bed transfer is never attempted.
        }
      }
      if (disposed || ticket !== avatarTicket) {
        release(gltf.scene);
        return;
      }
      if (actor) {
        walkPresence?.setSource(null);
        poolStroke?.reset();
        characterPerformance?.dispose();
        mixer.stopAllAction();
        mixer.uncacheRoot(actor);
        liftRig?.release();
        release(actor);
      }
      fitLizardCuffs(gltf.scene, entry.id);
      actor = prepareModel(gltf.scene, { group: receiverForRoom(routine?.room || currentRoom) });
      actor.name = "active-Sirui";
      coffeeHand = null;
      actor.traverse((bone) => {
        if (bone.isBone && bone.name.replaceAll(".", "") === "HandR") coffeeHand = bone;
      });
      activeGripOffsets = entry.gripWristOffsets;
      footContacts = createFootContacts(actor, config.terrain);
      poolFootContacts = poolVisit ? createFootContacts(actor, poolVisit.terrain) : null;
      handContacts = createHandContacts(actor);
      liftRig = createLiftRig(actor, entry.id);
      liftActive = false;
      poolStroke = createPoolStroke(actor);
      characterPerformance = createCharacterPerformance(actor, entry.id);
      world.add(actor);
      mixer = new THREE.AnimationMixer(actor);
      actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(fitReading(fitTyping(clip), entry.id))]));
      currentAction = null;
      selectedProp = null;
      avatarId = entry.id;
      avatarContacts = contact;
      transferSourceError = bindingError;
      plantedFeet = contact ? createPlantedFeet(actor, contact.lounge.legs) : null;
      refreshBedSeat();
      container.dataset.avatar = avatarId;
      syncBedding();
      remember("sirui-scene-avatar", avatarId);
      ui.querySelector("[data-world-avatar]").value = avatarId;
      updateRoutine(true);
      // The wrapper survives avatar changes, but the replacement's materials are new.
      if (walkPresence) receiverBindings.delete(walkPresence.object);
      walkPresence?.setSource(actor, gltf.animations);
      const prepareWalk = () => walkPresence?.prepare({ scene, camera, shouldContinue: () => !disposed && ticket === avatarTicket });
      // The first composed view never draws the walking body, whose head-cut variants were most
      // of the room stage (eight programs, about 30 s of D3D compiler time on the Intel Arc
      // laptop). They compile right after that view instead; a later avatar change waits as before.
      if (compositionReady) await prepareWalk();
      else afterFirstFrame.push(prepareWalk);
    } catch (error) {
      if (disposed) return;
      status.textContent = "This character couldn’t load. Try another.";
      ui.querySelector("[data-world-avatar]").value = avatarId;
      if (!actor) throw error;
    } finally {
      if (ticket === avatarTicket) ui.removeAttribute("aria-busy");
    }
  }

  function playClip(name, walkingSpeed = 1.5, cut = false) {
    characterPerformance?.restore();
    if (transferPoseActive) {
      mixer.stopAllAction();
      transferPoseActive = false;
      currentAction = null;
    }
    const next = actions?.get(name) || actions?.get("idle");
    if (!next) return;
    const timeScale = name === "walk" ? WALK_SECONDS_PER_METRE * Math.max(0.1, walkingSpeed) : 1;
    if (next === currentAction) {
      next.setEffectiveTimeScale(timeScale);
      return;
    }
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(timeScale).play();
    if (reduced || paused || cut) {
      const stillTimes = { typing: 1, reading: 1.5, eat: 1.7, drink: 1.8, workout: 1.3, soak: 1, lounge: 1.5, sleep: 1 };
      next.time = stillTimes[name] || 0;
    }
    if (currentAction) {
      if (reduced || paused || cut) currentAction.stop();
      else next.crossFadeFrom(currentAction, /pullup|dip/.test(name) || /pullup|dip/.test(container.dataset.animation) ? 1.2 : 0.45, false);
    }
    currentAction = next;
    container.dataset.animation = name;
    syncBedding();
  }

  function refreshBedSeat() {
    bedSeatFit = null;
    const room = config?.rooms.find((entry) => entry.bedTransfer),
      root = room && rooms.get(room.id),
      meshes = [];
    if (!root || !avatarContacts) return;
    root.traverse((object) => {
      if (object.isMesh && object.userData.bedding === "empty" && /duvet/i.test(object.name)) meshes.push(object);
    });
    try {
      bedSeatFit = fitSeatToSurface({
        contact: avatarContacts.lounge,
        seat: room.bedTransfer.seat.position,
        facing: room.bedTransfer.seat.facing,
        meshes,
      });
    } catch {
      // No center-plane or nominal-offset fallback can establish cloth support.
    }
  }

  function transferFor(room, clip) {
    return roomTransfer(room, clip, { seatedRoot: bedSeatFit?.position, avatarId });
  }

  function poseTransfer(pose) {
    characterPerformance?.restore();
    mixer.stopAllAction();
    const blend = pose.blend,
      weights = blend
        ? [
            [blend.from, 1 - blend.weight],
            [blend.to, blend.weight],
          ]
        : [[pose.clip, 1]];
    for (const [name, weight] of weights) {
      const action = actions.get(name);
      action.reset().play().setEffectiveWeight(weight).setEffectiveTimeScale(0);
      action.time = 0;
    }
    mixer.update(0);
    transferPoseActive = true;
    currentAction = null;
    container.dataset.animation = blend ? (blend.weight < 0.5 ? blend.from : blend.to) : pose.clip;
    syncBedding();
    if (pose.feet) plantedFeet?.apply(pose.feet, pose.plantedWeight || 0);
  }

  let bookMap;
  function propFor(kind) {
    // The setting's own cutlery, cups and glasses replace the primitive props (dining.mjs).
    if (dining?.provides(kind)) kind = null;
    propHand = null;
    if (selectedProp) {
      release(selectedProp);
      selectedProp = null;
    }
    container.dataset.prop = kind || "none";
    if (!kind || !actor) return;
    let hand;
    actor.traverse((o) => {
      if (o.isBone && o.name === "HandR") hand = o;
    });
    if (!hand)
      actor.traverse((o) => {
        if (o.isBone && /Hand[._]?R$/.test(o.name)) hand = o;
      });
    if (!hand) return;
    const group = new THREE.Group();
    const put = (g, m, p = [0, 0, 0]) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(...p);
      group.add(o);
      return o;
    };
    if (kind === "dumbbell") {
      put(new THREE.CylinderGeometry(0.018, 0.018, 0.25, 12), material(0x82877e)).rotation.z = Math.PI / 2;
      [-0.11, 0.11].forEach((x) => {
        put(new THREE.CylinderGeometry(0.078, 0.078, 0.055, 18), material(0x333a38), [x, 0, 0]).rotation.z = Math.PI / 2;
      });
    } else if (kind === "book") {
      group.userData.grip = bookGrip(avatarId);
      bookMap ??= own(fieldBookTexture());
      openFieldBook(put, material(0x22565c), material(0xffffff, { map: bookMap }));
    } else if (kind === "fork") {
      put(new THREE.BoxGeometry(0.012, 0.14, 0.012), material(0xbdc1b2));
      put(new THREE.SphereGeometry(0.031, 12, 8), material(0xc4893c), [0, 0.075, 0]);
    } else if (kind === "cocktail") {
      const glass = material(0xf2eee0, { transparent: true, opacity: 0.55, roughness: 0.12 });
      put(new THREE.CylinderGeometry(0.06, 0.012, 0.07, 24), glass, [0, 0.07, 0]);
      put(new THREE.CylinderGeometry(0.047, 0.01, 0.047, 24), material(0xd79543), [0, 0.062, 0]);
      put(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 12), glass, [0, 0, 0]);
      put(new THREE.CylinderGeometry(0.038, 0.038, 0.008, 20), glass, [0, -0.04, 0]);
      const peel = put(new THREE.TorusGeometry(0.027, 0.006, 6, 12, Math.PI), material(0xedb746), [0.043, 0.11, 0]);
      peel.rotation.y = Math.PI / 2;
    } else {
      const coffee = kind === "coffee";
      const height = kind === "beer" ? 0.18 : coffee ? 0.14 : 0.12;
      put(
        new THREE.CylinderGeometry(coffee ? 0.072 : 0.06, coffee ? 0.063 : 0.05, height, 24),
        material(coffee ? 0xf1e8cb : 0xcda56a, { transparent: !coffee, opacity: coffee ? 1 : 0.68 })
      );
      put(new THREE.CylinderGeometry(coffee ? 0.062 : 0.05, coffee ? 0.062 : 0.05, 0.008, 24), material(coffee ? 0x4b2c1f : 0xba7627), [
        0,
        height / 2,
        0,
      ]);
      if (kind === "beer") put(new THREE.CylinderGeometry(0.046, 0.046, 0.026, 24), material(0xf4e6bc), [0, height / 2 - 0.009, 0]);
      if (kind === "whiskey") {
        const ice = material(0xe0eff1, { transparent: true, opacity: 0.64, roughness: 0.1 });
        put(new THREE.BoxGeometry(0.027, 0.026, 0.026), ice, [-0.016, 0.057, 0.009]).rotation.y = 0.6;
        put(new THREE.BoxGeometry(0.025, 0.025, 0.025), ice, [0.016, 0.06, -0.009]);
      }
      if (coffee) {
        const handle = put(new THREE.TorusGeometry(0.039, 0.01, 8, 16), material(0xf1e8cb), [0.075, 0, 0]);
        handle.rotation.y = Math.PI / 2;
      }
    }
    group.position.set(0, 0.035, -0.025);
    hand.add(group);
    selectedProp = group;
    propHand = hand;
    group.userData.kind = kind;
    group.userData.activityProp = kind;
    art.apply(group, style);
    container.dataset.prop = kind;
  }

  const propRotation = new THREE.Quaternion(),
    propWorldRotation = new THREE.Quaternion(),
    propOffset = new THREE.Vector3(),
    vertical = new THREE.Vector3(0, 1, 0);
  function orientProp() {
    if (!selectedProp || !propHand || selectedProp.userData.kind === "dumbbell") return;
    if (selectedProp.userData.kind === "book") return holdFieldBook(selectedProp, actor.rotation.y);
    // A wrist bone's Y axis points down the hand. Keep a carried cup upright,
    // then tip it toward the mouth near the top of the authored sipping arc.
    const nearMouth = Math.max(0, Math.min(1, (currentAction?.time || 0) / 4));
    const sip = routine?.clip === "drink" ? (1 - Math.cos(nearMouth * Math.PI * 2)) * 0.2 : 0;
    propWorldRotation.setFromEuler(new THREE.Euler(-sip, actor.rotation.y, 0, "YXZ"));
    propHand.getWorldQuaternion(propRotation).invert();
    // The stylized closed hand is wider than a human grip. Seat the object
    // beyond the fingers so its cup surface is not buried in the fist.
    propOffset.set(0, -0.025, 0.07).applyAxisAngle(vertical, actor.rotation.y).applyQuaternion(propRotation);
    selectedProp.position.set(0, 0.035, -0.025).add(propOffset);
    selectedProp.quaternion.copy(propRotation.multiply(propWorldRotation));
  }

  // The key light follows the sky (atmosphere.mjs): the sun through the coast's air, gold and dim
  // when low, or once its light is gone the moon at its true place and phase.
  const keyColor = new THREE.Color();
  // `ease`: the visitor moved to another room, so the lamps come up and go down like a dimmer
  // (dimmer.mjs) while the scene is live. A change already on its way keeps easing when the clock
  // ticks a minute under it. A still, a paused scene and `snap` (a mirror being prepared with its
  // room lit) get the new levels at once.
  function updateInstallations(visit = currentRoom, lightDaylight = daylight?.daylight, { ease = false, snap = false } = {}) {
    if (routine && daylight) {
      const eased = !snap && !reduced && !paused && (ease || Boolean(lightInstallations?.settling || warmPracticals?.settling));
      warmPracticals?.update(lightDaylight, { ...routine, schedule: routine.weekend ? config.weekend : config.weekday }, visit, { ease: eased });
      const levels = lightInstallations?.update({ minute: routine.minute, daylight: lightDaylight, activity: routine.id, visit, ease: eased });
      staticLightField?.setPracticalPowers([
        ...warmPracticals.lights.map((light) => light.intensity),
        ...(lightInstallations?.indirectPowers() || []),
      ]);
      interiorReflections?.bind(levels);
    }
  }
  // One frame of the dimmer: the lamps, the bounce they send into the light field, and, once they
  // have arrived, the mirrors that show them.
  function settleInstallations(seconds) {
    if (!lightInstallations?.settling && !warmPracticals?.settling) return false;
    lightInstallations?.settle(seconds);
    warmPracticals?.settle(seconds);
    staticLightField?.setPracticalPowers([...warmPracticals.lights.map((light) => light.intensity), ...(lightInstallations?.indirectPowers() || [])]);
    if (!lightInstallations?.settling && !warmPracticals?.settling) interiorReflections?.bind(lightInstallations?.levels);
    return true;
  }
  function updateLight() {
    if (!routine) return;
    daylight = coastalDaylight(routine.dateKey, routine.minute);
    ridgeFlights?.setSunHeight(daylight.altitude);
    const evening = daylight.daylight < 0.15;
    // A live clock lets the stars turn with the page clock between minutes (stars.mjs).
    pacific?.setPalette(routine.palette, { ...daylight, live: Boolean(routine.live), film: visit?.kind === "film" });
    const sky = style === "realistic" ? pacific?.sky?.() : null;
    if (sky) {
      const moonKey = sky.light.moonLuminance > sky.light.sunLuminance,
        color = moonKey ? sky.light.moonColor : sky.light.sunColor,
        luminance = 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2],
        direction = moonKey ? sky.moonDirection : sky.sun;
      keyColor.fromArray(color.map((v) => v / Math.max(luminance, 1e-6)));
      sun.color.copy(keyColor);
      sun.intensity = luminance;
      // A grazing key would skim the shadow map; a sun under 1.7 degrees casts from there.
      sunDirection.set(direction[0], Math.max(direction[1], 0.03), direction[2]).normalize();
      // Before the probe field is baked, the hemisphere light carries the sky's irradiance.
      const colors = pacific.lightColors();
      hemi.color.fromArray(colors.zenith.map((v, k) => (v + colors.horizon[k]) * 0.5 * Math.PI));
      hemi.groundColor.fromArray(colors.ground.map((v) => v * Math.PI));
      hemi.intensity = 1;
    } else {
      hemi.color.set(evening ? 0x97b2dc : 0xffead1);
      hemi.groundColor.set(evening ? 0x473426 : 0x8b7659);
      hemi.intensity = style === "realistic" ? (evening ? 0.65 : 0.62) : 1.5;
      sun.color.set(style === "illustrated" ? (evening ? 0xc7a1ef : 0xffc773) : evening ? 0xb6c4f1 : 0xffe2b0);
      sun.intensity = style === "realistic" ? 0.18 + daylight.sunlight * 2.35 : evening ? 1.05 : 2.5;
      sunDirection.fromArray(daylight.keyDirection).normalize();
    }
    fitSunShadow(true);
    updateInstallations();
    syncFacadeDoors();
    if (staticLightField && pacific) {
      const colors = pacific.lightColors();
      staticLightField.setLighting({
        zenith: colors.zenith,
        horizon: colors.horizon,
        ground: sky ? colors.ground : hemi.groundColor.clone().multiplyScalar(hemi.intensity).toArray(),
        sun:
          config.staticLightFieldCache?.loungeSolar && sky && daylight.altitude > 0 && sky.light.sunLuminance >= sky.light.moonLuminance
            ? [sunDirection.toArray(), sky.light.sunColor]
            : null,
        practicalPowers: [...warmPracticals.lights.map((light) => light.intensity), ...(lightInstallations?.indirectPowers() || [])],
      });
    }
    if (steamVolume) {
      const ambient = new THREE.Color()
          .fromArray(pacific.lightColors().horizon)
          .multiplyScalar(0.6)
          .add(hemi.color.clone().multiplyScalar(hemi.intensity * 0.15))
          .add(hemi.groundColor.clone().multiplyScalar(hemi.intensity * 0.05)),
        midpoint = new THREE.Vector3(onsenWater.uniforms.poolCenter.value.x, onsenWater.surfaceY + 0.18, onsenWater.uniforms.poolCenter.value.y);
      for (const light of warmPracticals.lights) {
        const distance = Math.max(0.2, light.position.distanceTo(midpoint)),
          falloff = Math.max(0, 1 - (distance / light.distance) ** 4) ** 2;
        ambient.add(light.color.clone().multiplyScalar((light.intensity * falloff * 0.35) / (distance * distance * 4 * Math.PI)));
      }
      // The pool light glows up through the vapour it sits under.
      if (lightInstallations) ambient.add(lightInstallations.irradianceAt(midpoint).multiplyScalar(0.35 / (4 * Math.PI)));
      steamVolume.setLighting({
        ambient: ambient.toArray(),
        directional: sun.color.clone().multiplyScalar(sun.intensity).toArray(),
        direction: sunDirection.toArray(),
      });
    }
    if (lightWell && pacific) {
      const sky = pacific.lightColors();
      lightWell.setSun(
        daylight.keyDirection,
        sun.color
          .clone()
          .multiplyScalar(daylight.sunlight > 0 ? sun.intensity : 0)
          .toArray(),
        sky.zenith.map((value, k) => (value + sky.horizon[k]) / 2)
      );
    }
    container.dataset.scenePalette = routine.palette;
  }

  function prepareSteam(pool) {
    const start = performance.now(),
      padding = pool.radius + 0.1,
      field = createSteamDensity({
        grid: [18, 18, 18],
        center: pool.center,
        radius: pool.radius,
        surfaceY: pool.surfaceY,
        bounds: {
          min: [pool.center[0] - padding, pool.surfaceY, pool.center[1] - padding],
          max: [pool.center[0] + padding, pool.surfaceY + 0.72, pool.center[1] + padding],
        },
      });
    steamVolume = createSteamVolume(field, { extinction: 0.34 });
    steamVolume.object.visible = false;
    scene.add(steamVolume.object);
    // The camera looks into the steam, never from inside it.
    cameraField?.addSolid(
      [pool.center[0] - padding, pool.surfaceY - 0.05, pool.center[1] - padding],
      [pool.center[0] + padding, pool.surfaceY + 0.72, pool.center[1] + padding]
    );
    if (lightWell) steamVolume.setWell(config.lightWell);
    lightWell?.setPool(pool.center, pool.radius, pool.surfaceY);
    lightInstallations?.setPool(pool.center, pool.radius, pool.surfaceY, pool.depth);
    // The steam, the water and the dust in the light well share one opaque-depth capture.
    finish.setVolume({
      object: {
        get visible() {
          return steamVolume.object.visible || Boolean(lightWell?.object.visible);
        },
      },
      setDepth(opaque, transmission, camera) {
        if (camera.isPerspectiveCamera && quality?.tier !== "low") onsenWater?.setReflectionDepth(opaque);
        steamVolume.setDepth(opaque, transmission, camera);
        lightWell?.setDepth(opaque, camera);
      },
      clearDepth() {
        onsenWater?.setReflectionDepth(null);
      },
    });
    // Prepare a mature static composition one short task at a time. This
    // setup never increments the visitor's animation clock or owns a RAF.
    steamSetupPromise = field
      .prewarmAsync(6, { yieldTask: () => new Promise((resolve) => setTimeout(resolve, 0)), shouldContinue: () => !disposed })
      .then((complete) => {
        if (!complete || disposed) return;
        steamReady = true;
        steamSetupMilliseconds = performance.now() - start;
        steamVolume.sync();
        updateLight();
        requestFrame();
      });
  }

  // The cached light is requested, checked and parsed with the arrival's first requests, while the
  // page is idle; restoring it after the rooms is a copy. Fetched only then, under compile load,
  // its 8 s budget ran out before the body was read, and the fallback was the 10-60 s runtime
  // bake (2026-10-24). Only a stalled request gives up now: 20 s without a byte. A slow phone
  // connection that is still delivering always finishes, since the bake would cost far more.
  const LIGHT_CACHE_STALL = 20000;
  let lightCachePrefetch = null;
  let loungeSolarLoad = null,
    loungeSolarBound = false;
  function approachLoungeSolar() {
    const cache = config?.staticLightFieldCache;
    if (loungeSolarLoad || !loungeSolarBound || !cache?.loungeSolar) return;
    if (currentRoom !== "lounge" && !staticLightField.nearLounge(camera.position)) return;
    loungeSolarLoad = import("./deferred/lounge-solar.mjs")
      .then(({ fetchLoungeSolar }) => fetchLoungeSolar(cache, manifestUrl, lightBakeAbort.signal))
      .then((sample) => {
        if (!disposed && staticLightField.setLoungeSolar(sample)) requestFrame();
      })
      .catch(() => {});
  }
  function prefetchLightCache() {
    const cache = config?.staticLightFieldCache;
    if (lightCachePrefetch || !cache?.url || !cache.signature) return lightCachePrefetch;
    lightCache.state = "loading";
    lightCachePrefetch = (async () => {
      const cacheAbort = new AbortController(),
        abortCache = () => cacheAbort.abort();
      let stall = setTimeout(abortCache, LIGHT_CACHE_STALL);
      const progressed = () => {
        clearTimeout(stall);
        stall = setTimeout(abortCache, LIGHT_CACHE_STALL);
      };
      lightBakeAbort.signal.addEventListener("abort", abortCache, { once: true });
      let bytes;
      try {
        const cacheUrl = new URL(cache.url, manifestUrl);
        if (cache.sha256) cacheUrl.searchParams.set("v", cache.sha256);
        lightCache.url = cacheUrl.href;
        const response = await fetch(cacheUrl.href, { signal: cacheAbort.signal, priority: "low" });
        if (!response.ok) throw new Error(`Cached light unavailable: ${response.status}`);
        progressed();
        bytes = await readWithProgress(response, progressed);
      } finally {
        clearTimeout(stall);
        lightBakeAbort.signal.removeEventListener("abort", abortCache);
      }
      if (cache.sha256) {
        const hash = await crypto.subtle.digest("SHA-256", bytes);
        const actual = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
        if (actual !== cache.sha256) throw new Error("Cached light checksum does not match");
      }
      return JSON.parse(new TextDecoder().decode(bytes));
    })();
    lightCachePrefetch.catch(() => {});
    return lightCachePrefetch;
  }

  function prepareStaticLight() {
    if (!staticLightField || lightBakeStarted || rooms.size !== config.rooms.length || disposed) return lightBakePromise;
    lightBakeStarted = true;
    staticLightField.addRoot(world, { id: "coastal-house" });
    staticLightField.addRoot(warmPracticals.root, { id: "warm-fixtures" });
    lightBakePromise = (async () => {
      if (labEnabled) await loadAllDetail();
      const cache = config.staticLightFieldCache;
      if (cache?.url && cache.signature) {
        try {
          const snapshot = await prefetchLightCache();
          const restored = staticLightField.restoreSnapshot(snapshot, { signature: cache.signature });
          if (!restored) throw new Error("Cached light does not match this home");
          loungeSolarBound = Boolean(cache.loungeSolarGeometry && snapshot.loungeSolarGeometry === cache.loungeSolarGeometry);
          lightCache.state = "restored";
          return;
        } catch (error) {
          if (disposed || lightBakeAbort.signal.aborted) throw error;
          lightCache = { state: "miss", reason: error.message };
        }
      }
      if (!labEnabled) await loadAllDetail();
      await staticLightField.bake({
        signal: lightBakeAbort.signal,
        yieldTask: () => new Promise((resolve) => setTimeout(resolve, 0)),
        observeGeometry: labEnabled ? globalThis.coastalLightBakeGeometry : undefined,
      });
    })()
      .then(() => {
        if (disposed) return;
        updateLight();
        requestFrame();
      })
      .catch((error) => {
        if (disposed || error.name === "AbortError") return;
        // Retain native indirect light when the bounded component cannot bake.
        lightBakeError = error.message;
        requestFrame();
      });
    return lightBakePromise;
  }

  function shirtStyle() {
    shirtPrint.value = shirtFor(printLook.look, routine?.id);
  }
  function wardrobe() {
    shirtStyle();
    if (!actor) return;
    actor.traverse((o) => {
      if (!o.isMesh || o.userData.outline) return;
      const base = [o.userData.baseMaterial || o.material].flat();
      [o.material].flat().forEach((m) => {
        if (m.name !== "Sirui shirt") return;
        // Keep the existing garment opaque in the bath. Privacy cannot depend
        // on animated steam or the particular viewing angle.
        if (routine?.id === "soak") m.color.set(0x5d8078);
        else m.color.copy(base.find((b) => b.name === "Sirui shirt").color);
        if (m.isMeshStandardMaterial) m.roughness = routine?.id === "soak" ? 0.96 : 0.9;
        m.userData.skinDiffusion?.setEnabled(false);
      });
    });
  }

  function garmentEvidence() {
    const materials = [];
    actor?.traverse((o) => {
      if (!o.isMesh || o.userData.outline) return;
      for (const m of [o.material].flat())
        if (m.name === "Sirui shirt")
          materials.push({
            color: m.color.getHex(),
            opacity: m.opacity,
            transparent: m.transparent,
            roughness: m.roughness,
            skinDiffusion: m.userData.skinDiffusion?.enabled || false,
          });
    });
    return { design: shirtPrint.value, kind: routine?.id === "soak" ? "opaque spa textile" : "authored shirt", materials };
  }

  function resumeRoutine() {
    // Preserve an unchanged performance or journey. A new clock activity
    // composes on return instead of rerouting from an obsolete destination.
    updateRoutine(false, true);
  }

  // Where today's training session stands. The live clock reads the real second (the minute is
  // refreshed once a second); a preview runs on from the chosen minute while the scene animates.
  function trainingSession() {
    const t = routine?.training;
    if (!t?.plan) return null;
    let seconds;
    if (labSession) seconds = labSession.seconds + (elapsed - labSession.start);
    else if (routine.live) {
      const now = Date.now(),
        second = Math.floor(now / 1000);
      if (second !== sessionClock.second) sessionClock = { second, minute: pacificClock(new Date(now), config.timeZone).minute };
      seconds = (sessionClock.minute - t.window[0]) * 60 + (second % 60) + (now % 1000) / 1000;
    } else seconds = (t.minute - t.window[0]) * 60 + (elapsed - sequenceStart);
    return { ...t, state: sessionState(t.timeline, seconds) };
  }
  // What the whiteboard shows: the session as it stands, or today's plan (or a rest day).
  function boardInfo() {
    if (!config?.training || !routine) return null;
    if (routine.training?.plan) return trainingSession();
    return trainingAt(config.training, routine.dateKey, routine.minute);
  }

  function refreshTrainingScreen(info = boardInfo()) {
    if (gymProps?.drawBoard(info)) gymDashboard?.update(info);
  }

  function trainingPanelChanged(open) {
    inertia.stop();
    inertia.clearTrack();
    pointer = pinch = null;
    pendingTrainingClick = null;
    touches.clear();
    walkMode?.suspendInput(open);
    if (open) ui.querySelector("[data-world-places]").open = false;
    requestFrame();
  }

  function selectWalkObject(event) {
    const canvas = renderer.domElement,
      bounds = canvas.getBoundingClientRect();
    const point = document.pointerLockElement === canvas ? { clientX: bounds.x + bounds.width / 2, clientY: bounds.y + bounds.height / 2 } : event;
    const object = pick(point, true);
    const type = object?.userData.action?.type;
    if (type === "bar-disc" || type === "bar-sleeves") {
      activate(object);
      return true;
    }
    if (type !== "training-screen") return false;
    // Complete the native click before showing a modal. A touch compatibility
    // click otherwise focuses whatever panel appears beneath the released finger.
    pendingTrainingClick = { time: event.timeStamp };
    return true;
  }

  function updateRoutine(force = false, composeOnChange = false) {
    if (!config) return;
    const next = resolveRoutine(config, new Date(), visitPreview ?? explore.preview, visit ? "realistic" : dayLook);
    // Scrubbing the preview clock within a session restarts it from the chosen minute.
    if (routine && next.sequence === "session" && !next.live && routine.minute !== next.minute) sequenceStart = elapsed;
    if (gymProps && config.training) queueMicrotask(() => refreshTrainingScreen());
    const changed = !routine || routine.id !== next.id || routine.prop !== next.prop || routine.clip !== next.clip;
    const compose = force || (composeOnChange && changed);
    // A deliberate change of time, activity or motion recomposes the wind, even in a still.
    if (force || changed || routine?.live !== next.live) windCompose = true;
    const priorRoutine = routine;
    routine = next;
    clockLabel.textContent = `${routine.live ? "" : "Preview · "}${formatMinute(routine.minute)} · La Jolla`;
    ui.querySelector("[data-world-now]").setAttribute("aria-pressed", String(explore.following && followClock && routine.live));
    if (container.dataset.sceneState === "ready" && (labEnabled || (explore.following && followClock))) {
      const caption = routineStatus();
      // The next minute can also turn while a walk is being prepared: give the
      // new caption back when that notice ends.
      if (!openingNotice && announced && status.textContent === announced.text) announced.over = caption;
      else captionView(caption);
    }
    syncVisitorNavigation();
    container.dataset.activity = routine.id;
    container.dataset.clockMode = routine.live ? "now" : "preview";
    ui.querySelector("[data-world-time]").value = routine.minute;
    ui.querySelector("[data-world-activity]").value = routine.id;
    updateLight();
    wardrobe();
    if ((changed || force) && actor) {
      travel?.stride?.restore();
      poolStroke?.reset();
      // Release the rowing or lifting rig before evaluating a new clip.
      // Otherwise a paused cut restores the bind pose over the new pose.
      // A second mixer.update(0) would skip the unchanged animation tracks.
      if (liftActive) {
        liftRig?.release();
        liftActive = false;
      }
      // The five-second breakfast cut opens after the walk back from the
      // grinder. The ordinary clock and the visitor's preview play the walk.
      sequenceStart = elapsed - (visitPreview?.activity === "breakfast" ? COFFEE_TIMELINE.food : 0);
      sequencePose = null;
      const room = routineRoom(config, routine);
      const goal = new THREE.Vector3(...room.actor);
      loadRoom(room.id).catch(() => {
        if (!disposed) status.textContent = "Room detail unavailable. You can still explore.";
      });
      const priorRoom = routineRoom(config, priorRoutine),
        transferEnabled = config.rooms.some((entry) => entry.bedTransfer),
        bedMove = priorRoom?.bedTransfer || room.bedTransfer,
        supportedTransfer =
          !bedMove || (bedSeatFit && plantedFeet && verifiedRoomTransfer(priorRoom, avatarId) && verifiedRoomTransfer(room, avatarId));
      if (actorGoal && !compose && actor.position.distanceTo(goal) > 0.5 && !reduced && !paused && visible && inViewport && supportedTransfer) {
        const departure = transferEnabled && priorRoom ? transferFor(priorRoom, priorRoutine.clip) : null,
          arrival = transferEnabled ? transferFor(room, routine.clip) : null,
          route = roomRoute(config, priorRoom, room, departure ? priorRoom.walkActor : actor.position.toArray()),
          journey = transferEnabled ? createRoomJourney({ route, departure, arrival }) : null;
        travel = {
          route,
          journey,
          // Start between rendered frames without counting time before this
          // routine changed as part of the new walk.
          start: elapsed + (lastFrame ? Math.max(0, (performance.now() - lastFrame) / 1000) : 0),
          duration: journey?.duration || Math.max(2.5, route.length / 1.5),
          goal,
          facing: room.facing,
        };
        propFor(null);
        if (!departure) playClip("walk");
      } else {
        travel = null;
        actor.position.copy(goal);
        actor.rotation.y = room.facing;
        playClip(routine.clip, 1.5, Boolean(visit));
        propFor(routine.prop);
      }
      actorGoal = goal;
      if (travel?.journey && hourShotWanted() && cameraField?.ready && (!freeLook || freeLook.hourShot)) {
        shotTicket++;
        shotMove = null;
        refreshVisitBlocks();
        travel.camera = createJourneyCamera(travel.journey.walking, cameraField.grid, visitBlocks);
      } else if (explore.following && followClock) {
        setRoom(room.id, false);
        // In full screen the clock's camera is the hour's shot.
        if (fullscreen.mode) showHourShot();
      }
    }
    // An unchanged clip evaluation would erase the paused wrist correction.
    if ((reduced || paused || visit) && (changed || force)) mixer?.update(0);
    requestFrame();
  }

  function bindBarRecords(root) {
    if (!records.length) return;
    root.updateWorldMatrix(true, true);
    let floor, lintel;
    root.traverse((piece) => {
      // The lighting group reaches the outdoor hearth. Music leaves the
      // enclosed room at the edge of its own laid stone floor.
      if (piece.isMesh && piece.name.startsWith("core_speakeasy_paving__")) floor = new THREE.Box3().setFromObject(piece);
      if (piece.isMesh && piece.name.startsWith("core_speakeasy_lintel__")) lintel = new THREE.Box3().setFromObject(piece);
      const part = piece.userData.barRecordPart;
      if (!piece.isMesh || !part) return;
      const action = { type: part.includes("sleeve") ? "bar-sleeves" : "bar-disc" };
      piece.userData.action = action;
      picks.push(piece);
      if (part !== "label" && part !== "featured_sleeve") return;
      const bounds = new THREE.Box3().setFromObject(piece);
      const centre = bounds.getCenter(new THREE.Vector3());
      if (part === "label") {
        centre.y = bounds.max.y + 0.001;
        const disc = new THREE.CircleGeometry((bounds.max.x - bounds.min.x) * 0.49, 24).rotateX(-Math.PI / 2);
        barLabel = mesh(
          disc,
          material(0xffffff, { map: imageTexture(houseSleeve ? houseJacket : records[currentRecord].src) }),
          centre.toArray(),
          action
        );
        barLabel.castShadow = false;
      } else {
        const size = bounds.getSize(new THREE.Vector3());
        const facingEast = size.x < size.z;
        if (facingEast) centre.x = bounds.max.x + 0.001;
        else centre.z = bounds.min.z - 0.001;
        const plane = new THREE.PlaneGeometry((facingEast ? size.z : size.x) - 0.005, size.y - 0.005);
        barSleeve = mesh(
          plane,
          material(0xffffff, { map: imageTexture(houseSleeve ? houseJacket : records[currentRecord].cover) }),
          centre.toArray(),
          action
        );
        barSleeve.rotation.y = facingEast ? Math.PI / 2 : Math.PI;
        barSleeve.castShadow = false;
      }
    });
    if (floor && lintel) listeningRoomBounds = { min: floor.min.toArray(), max: [floor.max.x, lintel.max.y, floor.max.z] };
  }

  function updateRecords() {
    container.dataset.activeDeskRecord = String(currentRecord);
    container.dataset.recordSpinning = String(spinning);
    if (recordSelect) recordSelect.value = houseSleeve ? "house" : String(currentRecord);
    if (barSleeve && records[currentRecord]) barSleeve.material.map = imageTexture(houseSleeve ? houseJacket : records[currentRecord].cover);
    container.dataset.droppedRecords = dropped.join(",");
    sleeves.forEach((s, i) => {
      s.visible = !dropped.includes(i);
    });
    floorCards.forEach((o) => {
      const p = picks.indexOf(o);
      if (p >= 0) picks.splice(p, 1);
      release(o);
    });
    floorCards.length = 0;
    dropped.forEach((index, i) => {
      const face = material(0xffffff, { map: imageTexture(records[index].cover) });
      const drop = deskLayout().desk.drop;
      const card = mesh(
        new THREE.BoxGeometry(0.36, 0.43, 0.012),
        [material(0xece1c7), face, face, face, face, face],
        drop
          ? drop.origin.map((v, k) => v + i * drop.step[k] + (i % 2) * (drop.alternate?.[k] || 0))
          : roomPoint("study", [-0.82 + i * 0.42, 0.024 + i * 0.002, -0.2 + (i % 2) * 0.09]),
        { type: "source", index }
      );
      card.rotation.set(-Math.PI / 2, 0, (i - 1.5) * 0.14);
      floorCards.push(card);
    });
    requestFrame();
  }

  function transferVinylRecord(pose) {
    if (pendingVinylRecord === null || !(vinylLabel || barLabel)) return;
    if (spinning && !reduced && pose.lift <= 0.44) return;
    const next = pendingVinylRecord,
      texture = imageTexture(records[next].src);
    if (!texture.userData.ready && !texture.userData.failed) return;
    if (texture.userData.ready && vinylLabel) {
      vinylLabel.material.map = texture;
      vinylLabel.material.needsUpdate = true;
      displayedVinylRecord = next;
      vinylTransfer = { ...pose, index: next };
    }
    if (barLabel && (houseSleeve || texture.userData.ready)) barLabel.material.map = houseSleeve ? imageTexture(houseJacket) : texture;
    pendingVinylRecord = null;
    recordMotion.completeCue();
  }

  function clearFocus() {
    if (focused?.userData.home) {
      const home = focused.userData.home;
      focused.position.copy(home.position);
      focused.rotation.copy(home.rotation);
      focused.scale.copy(home.scale);
    }
    focused = null;
    animalFocus = null;
    if (openPaper) {
      openPaper.hidden = true;
      openPaper.removeAttribute("href");
    }
    container.removeAttribute("data-focused-desk-object");
    container.removeAttribute("data-coastal-neighbour");
    container.dataset.deskView = currentRoom === "outside" ? "outside" : "room";
    renderer?.domElement.setAttribute("aria-label", canvasLabel(config.rooms.length));
  }

  function inspectNeighbour(id) {
    const neighbour = pacific?.neighbours().find((item) => item.id === id);
    if (!neighbour) return;
    if (animalFocus?.id === id) {
      setRoom("outside");
      return;
    }
    if (currentRoom !== "outside") setRoom("outside");
    clearFocus();
    inertia.stop();
    animalFocus = neighbour;
    explore.explore();
    followClock = false;
    desiredTarget.fromArray(neighbour.worldCenter);
    desiredRadius = Math.max(2.6, neighbour.radius * 3.6);
    const front = neighbour.front || [0, 0, -1];
    yaw = Math.atan2(front[0], front[2]) + 0.4;
    pitch = neighbour.id.startsWith("rabbit-") ? 0.46 : 0.2;
    {
      // Choose a readable initial angle through the actual coast. This runs
      // only on selection; orbiting and tracking never raycast the whole coast.
      const selectionStarted = performance.now();
      // Streamed wildlife and P materials arrive outside the house finish
      // binding. Bind their authored shaders before a close contact view;
      // the binder leaves already-bound house materials unchanged.
      scene.traverse((object) => {
        if (!object.isMesh || object.userData.noContactOcclusion) return;
        for (const material of [object.material].flat()) {
          if (!material) continue;
          bindContactLighting(material, finish?.contactLighting);
          staticLightField?.bindMaterial(material);
        }
      });
      // A burst of selections can precede the first exterior frame. Score
      // against the final cutaway now, not the preceding inside roof state.
      syncCutaway(0, true);
      scene.updateMatrixWorld(true);
      const occluders = [];
      // Wildlife and P are sibling scene roots, outside the house group.
      // They must remain legitimate occluders of another selected animal.
      scene.traverse((object) => {
        if (!object.isMesh || object.userData.noOcclusion) return;
        let parent = object;
        while (parent) {
          if (!parent.visible || parent === neighbour.root) return;
          parent = parent.parent;
        }
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.some((mat) => mat && (!mat.transparent || mat.opacity > 0.9))) occluders.push(object);
      });
      const visibilityRay = new THREE.Raycaster(),
        origin = new THREE.Vector3(),
        direction = new THREE.Vector3(),
        head = new THREE.Vector3(...(neighbour.eyeAnchor || neighbour.headAnchor || neighbour.worldCenter));
      if (!neighbour.eyeAnchor) head.y += neighbour.radius * 0.12;
      const samples = (neighbour.faceAnchors?.length ? neighbour.faceAnchors : [head.toArray()]).map((point) => new THREE.Vector3(...point));
      samples.push(desiredTarget.clone());
      const facing = Math.atan2(front[0], front[2]);
      let best = -Infinity,
        rays = 0,
        selectedVisibility = null;
      // The raccoon's intact mainland habitat slopes behind its former lifted roof. Low-only
      // candidates can all finish behind rock; score higher real-mesh sightlines as well.
      const elevations = neighbour.id.startsWith("rabbit-")
        ? [0.46, 0.72]
        : neighbour.id === "raccoon-0"
          ? [0.72, 0.92, 0.4, 0.2]
          : neighbour.id === "balcony-gull-0"
            ? [0.2, 0.4, 0.72]
            : [0.2, 0.4];
      // Include the actual frontal gap. Side-only candidates missed a narrow
      // clear opening in the authored scrub even after a full orbit found it.
      const candidates = [],
        arrivalBounds = new THREE.Box3();
      samples.forEach((point) => arrivalBounds.expandByPoint(point));
      // The balcony bird faces inland. Its front semicircle lies above the
      // cliff or behind the house; retain Pacific-side and rear arrivals too.
      for (const offset of [0, 0.4, -0.4, 0.85, -0.85, 1.25, -1.25, 1.7, -1.7, 2.3, -2.3, Math.PI]) {
        for (const elevation of elevations) {
          const angle = facing + offset;
          const position = new THREE.Vector3(
            desiredTarget.x + Math.sin(angle) * Math.cos(elevation) * desiredRadius,
            desiredTarget.y + Math.sin(elevation) * desiredRadius,
            desiredTarget.z + Math.cos(angle) * Math.cos(elevation) * desiredRadius
          );
          // Score the camera visitors will actually receive. A clear ray from an authored
          // orbit can still be compressed against a rail by the geometry spring arm.
          if (cameraField?.ready) {
            const at = desiredTarget.toArray(),
              distance = Math.min(
                desiredRadius,
                armFor(at, angle, elevation, desiredRadius),
                hardArm(cameraField.grid, config.cameraCollision, at, angle, elevation, desiredRadius, cameraField.footprint)
              );
            position.copy(desiredTarget).addScaledVector(new THREE.Vector3(...ORBIT_DIRECTION(angle, elevation)), distance);
          } else keepCameraClear(position, config, neighbour.id === "balcony-gull-0" ? "study" : "outside");
          candidates.push({ offset, elevation, angle, position });
          arrivalBounds.expandByPoint(position);
        }
      }
      const region = createOcclusionRegion(occluders, arrivalBounds.expandByScalar(0.05));
      try {
        for (const { offset, elevation, angle, position } of candidates) {
          origin.copy(position);
          // A clear camera lifted onto the cliff can make the animal tiny.
          // Prefer a nearby side angle over that distant overhead composition.
          let score =
            -Math.abs(offset) * 0.02 -
            Math.abs(elevation - elevations[0]) * 0.01 -
            Math.max(0, origin.distanceTo(desiredTarget) / desiredRadius - 1) * 2 -
            Math.max(0, 0.8 - origin.distanceTo(desiredTarget) / desiredRadius) * 6;
          let visibleFaceSamples = 0,
            visibleBody = false;
          samples.forEach((point, i) => {
            direction.copy(point).sub(origin);
            visibilityRay.far = Math.max(0.01, direction.length() - 0.05);
            visibilityRay.set(origin, direction.normalize());
            rays++;
            if (!visibilityRay.intersectObjects(region.objects, false).length) {
              score += i < samples.length - 1 ? 3 / (samples.length - 1) : 1;
              if (i < samples.length - 1) visibleFaceSamples++;
              else visibleBody = true;
            }
          });
          if (score > best) {
            best = score;
            yaw = angle;
            pitch = elevation;
            selectedVisibility = {
              visibleFaceSamples,
              faceSamples: samples.length - 1,
              visibleBody,
              cameraDistance: origin.distanceTo(desiredTarget),
              requestedDistance: desiredRadius,
            };
          }
          // Prefer the first readable nearby arrival over marginal scoring
          // differences. Repeated full-coast traversals otherwise stall input.
          if (
            visibleFaceSamples === samples.length - 1 &&
            visibleBody &&
            origin.distanceTo(desiredTarget) >= desiredRadius * 0.8 &&
            origin.distanceTo(desiredTarget) <= desiredRadius * 1.12
          )
            break;
        }
      } finally {
        region.dispose();
      }
      animalFocus.arrival = { ...selectedVisibility, rays, ...region.evidence, milliseconds: performance.now() - selectionStarted };
    }
    container.dataset.coastalNeighbour = neighbour.id;
    renderer.domElement.setAttribute(
      "aria-label",
      `${neighbour.name}. Drag or use arrow keys to look around, plus and minus to zoom, N for the next coastal neighbour, Enter for the coastline, Escape to return inside.`
    );
    requestFrame();
  }

  async function nextNeighbour() {
    if (pacific && !pacific.neighboursReady) {
      const selection = roomSelection;
      const room = currentRoom;
      await pacific.loadNeighbours();
      if (disposed || !visible || room !== currentRoom || selection !== roomSelection || walkMode?.active) return;
    }
    const neighbours = pacific?.neighbours() || [];
    if (!neighbours.length) return;
    const index = neighbours.findIndex((item) => item.id === animalFocus?.id);
    inspectNeighbour(neighbours[(index + 1) % neighbours.length].id);
  }

  // Visitors can lean in closer than the authored framings (Sirui, 2026-10-14): the zoom-in limit is
  // about half the authored one, never nearer than 1.6 m in a room, 7 m for the house or 10 m outside.
  const nearerEnvelopes = new WeakMap();
  const cardioEnvelope = { yaw: null, pitch: [-0.12, 1.05], radius: [1.1, 4.9] };
  // The authoring lab (?scene-lab=1) can place the camera anywhere for close inspection.
  let labFreeCamera = false;
  // The gym camera works like a tripod in the corner (camera.mjs tripodLook): from each arrival
  // until the visitor orbits, pans or zooms, it keeps the authored position and turns to the station
  // Sirui is working at, because the lifts span more of the room than one fixed frame holds.
  let stationLook = false;
  let breakfastZ = null;
  function followBreakfast() {
    // Use the same springs and collision arm as a visitor-controlled orbit.
    // A manual turn, room choice, pan or zoom owns the view from here.
    if (currentRoom !== "kitchen" || routine?.sequence !== "coffee" || travel || freeLook || !hourShotWanted()) {
      breakfastZ = null;
      return;
    }
    const portrait = fullscreen.mode && aspect < 1;
    const coffee = config.equipment.coffee;
    const position = sequencePose?.position ?? coffee.seat;
    const next = portrait ? position[2] : null;
    if (next === breakfastZ) return;
    breakfastZ = next;
    const view = portrait ? breakfastOrbit(coffee, position) : activityView(currentRoom);
    if (!view) return;
    desiredTarget.fromArray(view.target);
    yaw = view.yaw;
    pitch = view.pitch;
    desiredRadius = view.radius;
  }
  const lookBones = { actor: null, bones: [] },
    lookBox = new THREE.Box3(),
    lookPoint = new THREE.Vector3();
  function followStation() {
    if (currentRoom !== "gym" || labFreeCamera || animalFocus || travel || !actor || routine?.sequence !== "session" || !sequencePose) return;
    if (lookBones.actor !== actor) {
      lookBones.actor = actor;
      lookBones.bones = [];
      actor.traverse((o) => o.isBone && /^(Head|HandL|HandR|FootL|FootR)$/.test(o.name) && lookBones.bones.push(o));
    }
    if (!lookBones.bones.length) return;
    lookBox.makeEmpty();
    for (const bone of lookBones.bones) lookBox.expandByPoint(bone.getWorldPosition(lookPoint));
    lookBox.getCenter(lookPoint);
    const room = config.rooms.find((r) => r.id === "gym");
    if (!room?.camera) return;
    const look = constrainOrbit(tripodLook({ target: room.target, ...room.camera }, lookPoint.toArray()), cameraEnvelope());
    desiredTarget.copy(lookPoint);
    // Unwrapped next to the current yaw, so the turn takes the short way round.
    yaw += Math.atan2(Math.sin(look.yaw - yaw), Math.cos(look.yaw - yaw));
    pitch = look.pitch;
    desiredRadius = look.radius;
  }
  const labSettings = { reflection: true };
  // A room's authored envelope frames its arrival. Once the collision field is ready the orbit
  // opens (October 15): free yaw, pitch from slightly below eye level to nearly overhead, and
  // half as far again as the authored framing, with walls, screens, furniture and rock ending
  // the orbit instead of a hand-set arc. Every room gets this, including ones added later; a room
  // can bound it with camera.explore ({ yaw, pitch, radius }).
  const exploringEnvelopes = new WeakMap();
  const activityView = (id) => {
    const view = id === routine?.room && config.activities[routine.id]?.view;
    return view && (view.room ?? id) === id ? view : null;
  };
  // `orbitYaw` and `orbitPitch` say which orbit the envelope is for: the requested one by default,
  // or the shown, still-settling one (the whole-house view's limits depend on where the orbit is).
  function cameraEnvelope(orbitYaw = yaw, orbitPitch = pitch) {
    if (labFreeCamera) return null;
    if (animalFocus) return wildlifeEnvelope(animalFocus.radius);
    if (currentRoom === "gym" && routine?.sequence === "cardio") return cardioEnvelope;
    const own = activityView(currentRoom)?.envelope;
    if (own) return own;
    const authored = envelopeFor(config, currentRoom);
    if (!authored) return authored;
    let envelope = nearerEnvelopes.get(authored);
    if (!envelope) {
      const [scale, floor] = currentRoom === "outside" ? [0.5, 10] : currentRoom === "overview" ? [0.7, 7] : [0.55, 1.6];
      const near = Math.min(authored.radius[0], Math.max(floor, authored.radius[0] * scale));
      envelope = { ...authored, radius: [near, authored.radius[1]] };
      nearerEnvelopes.set(authored, envelope);
    }
    if (currentRoom === "overview") return frontEnvelope(envelope, orbitYaw, orbitPitch);
    if (currentRoom === "outside" || !cameraField?.ready) return envelope;
    let open = exploringEnvelopes.get(envelope);
    if (!open) {
      const camera = config.rooms.find((r) => r.id === currentRoom)?.camera || {},
        bound = camera.explore || {};
      open = {
        ...envelope,
        yaw: bound.yaw || null,
        pitch: [Math.min(envelope.pitch[0], bound.pitch?.[0] ?? -0.12), Math.max(envelope.pitch[1], bound.pitch?.[1] ?? 1.25)],
        radius: [envelope.radius[0], Math.max(envelope.radius[1], bound.radius?.[1] ?? (camera.radius || envelope.radius[1]) * 1.5)],
      };
      exploringEnvelopes.set(envelope, open);
    }
    return open;
  }

  // The spring arm runs in rooms and selected wildlife (the visible path to the target, against the collision field and
  // then the terrain) and the whole house (only somewhere in open air to stand: its target sits
  // behind interior partitions the view is meant to look across). Outside, the camera rides over
  // the terrain instead (a terrace target hidden by the cliff would otherwise pull it into the
  // terrace). The collision field itself is built by camera-field.mjs as the models load.
  let cameraField = null;
  let freeLook = null;
  const armActive = () => !freeLook && !labFreeCamera && (Boolean(animalFocus) || currentRoom !== "outside") && Boolean(config) && !walkMode?.active;
  const armReady = () => (currentRoom === "overview" ? Boolean(config?.cameraCollision) : Boolean(cameraField?.ready));
  const targetPoint = [0, 0, 0];
  function studyLimit(at, orbitYaw, orbitPitch, length) {
    return studyArm && currentRoom === "study" && !animalFocus ? studyArm.limit(at, orbitYaw, orbitPitch, length) : length;
  }
  function armFor(at, orbitYaw, orbitPitch, length, limit = studyLimit(at, orbitYaw, orbitPitch, length)) {
    return Math.min(
      limit,
      cameraArm(cameraField?.grid, config.cameraCollision, at, orbitYaw, orbitPitch, length, {
        footprint: cameraField?.footprint,
        stand: currentRoom === "overview",
      })
    );
  }
  // The shortest arm a visitor can steer into: a view pressed closer than this to its target
  // (behind a screen, against the back wall, wedged behind the kitchen island) stops the orbit
  // instead. It scales with the requested distance, so a wide view never collapses to a close-up.
  function minimumArm() {
    const near = cameraEnvelope()?.radius?.[0] ?? 1.6;
    const floor = currentRoom === "overview" ? near * 0.75 : Math.max(1.15, near * 0.6);
    return Math.min(desiredRadius * 0.95, Math.max(floor, desiredRadius * 0.4));
  }
  const cameraDistance = () => (armShown === null ? radius : Math.min(radius, armShown));

  function startFreeLook() {
    if (visit) return stopVisit({ keepView: true });
    if (!config || walkMode?.active || animalFocus || ["outside", "overview"].includes(currentRoom)) return false;
    if (!cameraField?.ready || cameraField.grid.flagAt(camera.position.x, camera.position.y, camera.position.z) & (BLOCKING | INSIDE)) return false;
    if (travel?.camera) {
      explore.explore();
      followClock = false;
    }
    const direction = camera.getWorldDirection(new THREE.Vector3());
    freeLook = {
      position: camera.position.clone(),
      yaw: Math.atan2(direction.x, direction.z),
      pitch: Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1)),
    };
    freeLook.shownYaw = freeLook.yaw;
    freeLook.shownPitch = freeLook.pitch;
    stationLook = false;
    inertia.stop();
    cameraMotion.stop();
    syncVisitorNavigation();
    return true;
  }

  function turnFreeLook(dYaw, dPitch) {
    const previous = freeLook.pitch;
    freeLook.yaw += dYaw;
    freeLook.pitch = THREE.MathUtils.clamp(freeLook.pitch - dPitch, -1.52, 1.52);
    return { yaw: dYaw, pitch: previous - freeLook.pitch, stoppedYaw: false, stoppedPitch: previous === freeLook.pitch, blocked: false };
  }

  // Orbit input from drags, keys and coasting. Envelope edges cushion a drag; collision steering
  // keeps the requested view on the visible side of walls, slabs, screens and rock. Returns which
  // axes stopped, so coasting halts against them.
  function orbitBy(dYaw, dPitch, { cushioned = true, continueLook = false } = {}) {
    if (freeLook) return turnFreeLook(dYaw, dPitch);
    stationLook = false;
    const envelope = cameraEnvelope();
    const fromYaw = yaw,
      fromPitch = pitch;
    let nextYaw = cushioned && envelope?.yaw ? cushion(yaw, dYaw, envelope.yaw) : yaw + dYaw,
      nextPitch = cushioned && envelope?.pitch ? cushion(pitch, dPitch, envelope.pitch) : pitch + dPitch;
    if (envelope) {
      const constrained = constrainOrbit({ yaw: nextYaw, pitch: nextPitch, radius: desiredRadius }, envelope);
      // Keep an unwrapped exterior yaw (the full orbit accumulates turns).
      nextYaw = envelope.yaw ? constrained.yaw : nextYaw;
      nextPitch = constrained.pitch;
    }
    let blocked = false;
    if (armActive() && armReady() && (nextYaw !== fromYaw || nextPitch !== fromPitch)) {
      desiredTarget.toArray(targetPoint);
      const steered = steerOrbit(
        (y, p) => armFor(targetPoint, y, p, desiredRadius),
        { yaw: fromYaw, pitch: fromPitch },
        { yaw: nextYaw, pitch: nextPitch },
        minimumArm()
      );
      nextYaw = steered.yaw;
      nextPitch = steered.pitch;
      blocked = steered.blocked;
    }
    // A public desktop drag can reach a shelf or wall in either axis. Keep its already-safe
    // camera position and continue turning from there, rather than freezing the pointer or
    // moving through the obstacle. Touch retains its established orbit; Look freely is available
    // in Rooms on every device. Home/Reset view restores the authored framing.
    if (blocked && continueLook && startFreeLook()) {
      showHint("Looking from here · Home resets the view", 3200);
      return turnFreeLook(dYaw, dPitch);
    }
    yaw = nextYaw;
    pitch = nextPitch;
    const appliedYaw = yaw - fromYaw,
      appliedPitch = pitch - fromPitch;
    return {
      yaw: appliedYaw,
      pitch: appliedPitch,
      stoppedYaw: Boolean(dYaw) && Math.abs(appliedYaw) < Math.abs(dYaw) * 0.5,
      stoppedPitch: Boolean(dPitch) && Math.abs(appliedPitch) < Math.abs(dPitch) * 0.5,
      blocked,
    };
  }

  // Semantic zoom (Sirui, 2026-10-14): zooming out past a room's widest view opens the whole house,
  // and past that the coast; zooming in walks back, into the room under the pointer. A view changes
  // only when the visitor keeps zooming after reaching its limit, so one hard flick still stops at
  // the edge, and a 0.7 s lull forgets a partial push. Where a wall or the cliff stops the spring
  // arm short of the envelope, that is the room's widest view.
  let zoomPush = 0,
    zoomPushAt = 0;
  function zoomBy(factor, event = null) {
    if (!(factor > 0) || factor === 1) return;
    stationLook = false;
    explore.explore();
    followClock = false;
    inertia.stop();
    if (freeLook) {
      desiredFov = THREE.MathUtils.clamp(desiredFov * factor, 24, 70);
      requestFrame();
      return;
    }
    if (focused) clearFocus();
    const [near, envelopeFar] = cameraEnvelope()?.radius || [0, Infinity];
    const beforeZoom = desiredRadius;
    let far = envelopeFar;
    let enclosed = false;
    if (armActive() && armReady() && Number.isFinite(envelopeFar)) {
      desiredTarget.toArray(targetPoint);
      if (factor < 1 && currentRoom !== "overview" && cameraField?.ready) {
        const flags = cameraField.grid.flagAt(...targetPoint);
        enclosed = flags > 0 && Boolean(flags & (BLOCKING | INSIDE));
      }
      far = Math.max(near, Math.min(envelopeFar, armFor(targetPoint, yaw, pitch, envelopeFar)));
      // Zooming in starts from where the arm holds the camera, not from an unreachable request.
      if (factor < 1) desiredRadius = Math.min(desiredRadius, far);
    }
    const now = performance.now();
    if (now - zoomPushAt > 700) zoomPush = 0;
    const atLimit = factor > 1 ? desiredRadius >= far * 0.985 : desiredRadius <= near * 1.015;
    if (!atLimit) {
      zoomPush = 0;
      desiredRadius *= factor;
      if (enclosed) desiredRadius = inwardRadius((r) => armFor(targetPoint, yaw, pitch, r), beforeZoom, Math.max(near, desiredRadius));
      // A request past the arm's reach would only be a dead zone before zooming back in.
      if (factor > 1) desiredRadius = Math.min(desiredRadius, far);
    } else {
      zoomPush += Math.log(factor);
      zoomPushAt = now;
      const next = Math.abs(zoomPush) > 0.32 ? (factor > 1 ? outerView() : innerView(event)) : null;
      if (next) {
        zoomPush = 0;
        visitRoom(next);
      }
    }
    requestFrame();
  }
  const outerView = () => (animalFocus || currentRoom === "overview" ? "outside" : currentRoom === "outside" ? null : "overview");
  const innerView = (event) =>
    currentRoom === "outside" && !animalFocus ? "overview" : currentRoom === "overview" ? roomAt(event) || routine?.room || "study" : null;

  // The room under the pointer in the whole-house view, from each streamed room's bounds.
  const roomBounds = new WeakMap(),
    roomHit = new THREE.Vector3();
  function roomAt(event) {
    if (!event || !renderer) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2),
      camera
    );
    let best = null,
      nearest = Infinity;
    for (const [id, root] of rooms) {
      if (!root) continue;
      let box = roomBounds.get(root);
      if (!box) roomBounds.set(root, (box = new THREE.Box3().setFromObject(root)));
      if (!ray.ray.intersectBox(box, roomHit)) continue;
      const distance = roomHit.distanceTo(ray.ray.origin);
      if (distance < nearest) {
        nearest = distance;
        best = id;
      }
    }
    return best;
  }

  // Moving the viewpoint (Shift-, right- or middle-drag, two fingers, Shift+arrows) slides the target
  // over the floor within the view's reach (an optional camera.pan in the manifest; otherwise 1.8 m
  // in a room once its collision field is ready, 1 m before, 8 m across the house, and on the coast
  // 26 m or 45% of the zoom, whichever is larger), so the house never drifts out of frame. Inside,
  // the target stops at furniture and walls; outside it rides up the clifftop instead of sinking
  // into it.
  function panReach() {
    if (animalFocus || !config) return 0;
    const view = config.views[currentRoom] || config.rooms.find((r) => r.id === currentRoom)?.camera;
    const authored = view?.pan ?? (currentRoom === "outside" ? 26 : currentRoom === "overview" ? 8 : cameraField?.ready ? 1.8 : 1);
    return currentRoom === "outside" ? Math.max(authored, desiredRadius * 0.45) : authored;
  }
  const panOrigin = new THREE.Vector3(),
    panFrom = new THREE.Vector3(),
    panDirection = [0, 0, 0];
  function panWorld(dx, dz) {
    const reach = panReach();
    if (!reach || !config) return { x: 0, z: 0, stopped: true };
    panFrom.copy(desiredTarget);
    desiredTarget.x += dx;
    desiredTarget.z += dz;
    const view = config.views[currentRoom] || config.rooms.find((r) => r.id === currentRoom);
    if (view?.target) {
      panOrigin.fromArray(view.target);
      const ox = desiredTarget.x - panOrigin.x,
        oz = desiredTarget.z - panOrigin.z,
        distance = Math.hypot(ox, oz);
      if (distance > reach) {
        desiredTarget.x = panOrigin.x + (ox / distance) * reach;
        desiredTarget.z = panOrigin.z + (oz / distance) * reach;
      }
      if (currentRoom === "outside") {
        const ground = cameraTerrainHeight(desiredTarget.x, desiredTarget.z, config.cameraCollision);
        desiredTarget.y = Math.max(view.target[1], ground + 1.2);
      }
    }
    let stopped = false;
    if (armActive() && currentRoom !== "overview" && cameraField?.ready) {
      const length = panFrom.distanceTo(desiredTarget);
      if (length > 1e-6) {
        desiredTarget.clone().sub(panFrom).divideScalar(length).toArray(panDirection);
        const step = new THREE.Vector3(...panDirection);
        // The target may pass close to furniture but not into it. One that already sits inside a
        // solid (the onsen's steam around the bather) slides freely until it leaves.
        let allowed = length;
        if (!(cameraField.grid.flagAt(panFrom.x, panFrom.y, panFrom.z) & (BLOCKING | INSIDE))) {
          const hit = cameraField.grid.march(panFrom.toArray(), panDirection, length + 0.1, BLOCKING | INSIDE);
          if (hit.blocked) {
            allowed = Math.max(0, Math.min(length, hit.distance - 0.1));
            stopped = true;
          }
        }
        // The orbit around the moved target must stay open: a pan that would press the camera
        // against a wall shortens instead.
        const minArm = minimumArm(),
          armFrom = armFor(panFrom.toArray(), yaw, pitch, desiredRadius),
          open = (distance) => {
            const at = panFrom.clone().addScaledVector(step, distance).toArray();
            const arm = armFor(at, yaw, pitch, desiredRadius);
            return arm >= minArm || arm >= armFrom - 0.001;
          };
        if (allowed > 0 && !open(allowed)) {
          let lo = 0,
            hi = allowed;
          for (let i = 0; i < 5; i++) {
            const mid = (lo + hi) / 2;
            if (open(mid)) lo = mid;
            else hi = mid;
          }
          allowed = lo;
          stopped = true;
        }
        desiredTarget.copy(panFrom).addScaledVector(step, allowed);
      }
    }
    const moved = { x: desiredTarget.x - panFrom.x, z: desiredTarget.z - panFrom.z };
    return { ...moved, stopped: stopped || Math.hypot(moved.x, moved.z) < Math.hypot(dx, dz) * 0.5 };
  }
  function panBy(dx, dy) {
    if (freeLook) setRoom(currentRoom);
    if (!panReach() || !renderer || !config) return { x: 0, z: 0, stopped: true };
    stationLook = false;
    explore.explore();
    followClock = false;
    if (focused) clearFocus();
    const height = renderer.domElement.getBoundingClientRect().height || 1;
    const perPixel = (2 * Math.tan(THREE.MathUtils.degToRad(perspective.fov) / 2) * cameraDistance()) / height,
      along = dy / Math.max(0.35, Math.sin(cameraPitch));
    const moved = panWorld(
      (-dx * Math.cos(cameraYaw) - along * Math.sin(cameraYaw)) * perPixel,
      (dx * Math.sin(cameraYaw) - along * Math.cos(cameraYaw)) * perPixel
    );
    requestFrame();
    return moved;
  }

  // A quiet, transient line over the scene: how to zoom, or the room under the pointer.
  const hint = document.createElement("p");
  hint.className = "home-world-hint";
  hint.setAttribute("aria-hidden", "true");
  let hintTimer = 0,
    zoomHints = 0;
  function showHint(text, milliseconds = 0) {
    clearTimeout(hintTimer);
    if (!text) {
      hint.dataset.visible = "false";
      return;
    }
    if (!hint.isConnected) container.append(hint);
    hint.textContent = text;
    hint.dataset.visible = "true";
    if (milliseconds) hintTimer = setTimeout(() => (hint.dataset.visible = "false"), milliseconds);
  }
  const zoomHint = /Mac|iPhone|iPad/.test(navigator.platform) ? "Hold ⌘ and scroll to zoom" : "Hold Ctrl and scroll to zoom";

  function syncCutaway(dt = 0, instant = false, enclose = false) {
    const guestEnclosure = visit ? visit.player.pose.room !== "overview" : Boolean(walkMode?.active || freeLook?.thermalView || enclose);
    // Library and bedroom cameras sit inside their enclosure. The stable
    // library-upper ID visits the private living floor in the current estate.
    const enclosedRoom =
      currentRoom === "sleep" || currentRoom === "library" || currentRoom === (config?.retreat?.version ? "study" : "library-upper");
    const closedRoof = currentRoom === "outside" || (routine?.sequence === "pool" && currentRoom === routine.room) || enclosedRoom || guestEnclosure;
    // Only the lower-room inspection opens a stacked bath's slab. Walking always keeps the floor above.
    for (const object of cutawayCeilings)
      object.visible = enclosedRoom || currentRoom !== (object.userData.roomCeilingFor || object.userData.bathroomCeilingFor) || guestEnclosure;
    // The smaller rock bays open with the whole-home section. Their real
    // ceilings stay seated when entering a named room or walking.
    roofLift.sync(cutawayRoofs, cutawayPlantSupports, !closedRoof, {
      dt,
      // The overnight bath cuts directly to a daytime architectural section.
      // Its first image is the finished section on the same beat as the score.
      instant: instant || Boolean(walkMode?.active) || visit?.kind === "film",
      overview: currentRoom === "overview",
    });
    sectionCut?.sync(roofLift.sectionPieces, roofLift.sectionOpen);
  }

  function focusObject(o) {
    if (!o || !o.visible) return;
    if (focused === o) {
      const action = o.userData.action;
      clearFocus();
      if (action.type === "record") callbacks.playRecord?.(action.index);
      else if (action.type === "artifact") callbacks.openArtifact?.(artifacts[action.index].url);
      requestFrame();
      return;
    }
    clearFocus();
    setRoom("study");
    focused = o;
    const { type, index } = o.userData.action;
    const link = type === "artifact" && paperLinks.get(artifacts[index].url);
    if (link && openPaper) {
      openPaper.href = link.href;
      openPaper.textContent = link.textContent.trim() + "\u00a0→";
      openPaper.hidden = false;
    }
    o.position.fromArray(deskLayout().desk.focus || roomPoint("study", [0.05, 1.45, -0.7]));
    o.scale.setScalar(2.4);
    o.quaternion.copy(camera.quaternion);
    container.dataset.deskView = "object";
    container.dataset.focusedDeskObject = `${o.userData.action.type}-${o.userData.action.index}`;
    requestFrame();
  }

  function dropRecord(index) {
    clearFocus();
    if (!dropped.includes(index)) dropped = [...dropped, index];
    callbacks.dropRecord?.(index);
    updateRecords();
    setRoom("study");
  }

  // Only an explicit room choice moves the next Walk. Let setRoom end any
  // active walk first, then cancel a pending one even if its module is in flight.
  function visitRoom(id, destination = id, options) {
    setRoom(id, true, options);
    walkMode?.chooseDestination(destination === "overview" ? null : destination);
  }
  let framedRoom = null;
  function frameArrival(id, wide, portrait, tall = roomArrival(id, routine?.room, true)) {
    const view = portrait ? tall : wide;
    framedRoom = { id, wide, tall, view, portrait };
    desiredTarget.fromArray(view.target);
    yaw = view.yaw;
    pitch = view.pitch;
    desiredRadius = view.radius;
    desiredFov = view.fov;
  }
  function setRoom(id, manual = true, { detailRequested = false } = {}) {
    if (!config) return;
    if (freeLook?.thermalView) leaveThermalView();
    if (visit) stopVisit({ focus: false });
    // A room visit, Now or the routine taking the camera ends a walk where the visitor stood.
    if (walkMode?.active) walkMode.exit({ restore: false });
    freeLook = null;
    labFreeCamera = false;
    stationLook = id === "gym";
    framedRoom = null;
    breakfastZ = null;
    inertia.stop();
    if (manual) {
      cancelPendingRoom();
      explore.explore();
      followClock = false;
    }
    // Following the clock into a different room can reveal a detail that
    // wasn't needed for the first view. Manual visits load the full destination.
    if (!manual && compositionReady && id !== currentRoom) {
      for (const entry of firstDetails(id)) loadSceneDetail(entry).catch(() => {});
    }
    currentRoom = id;
    if (manual && compositionReady && !detailRequested) loadDestinationDetail(id)?.catch(() => {});
    updateInstallations(undefined, undefined, { ease: true });
    desiredFov = 38;
    fitSunShadow(true);
    if (compositionReady) {
      const coast = id === "outside" || (routine?.sequence === "pool" && id === routine.room);
      if (coast || id === "overview") loadCoast({ includeFlora: coast });
    }
    clearFocus();
    container.dataset.room = id;
    container.dataset.deskView = id === "outside" ? "outside" : "room";
    ui.querySelector("[data-world-view]").innerHTML =
      id === "outside" ? 'Back inside <span aria-hidden="true">↙</span>' : 'Look around <span aria-hidden="true">↗</span>';
    if (id === "overview" || id === "outside") {
      const view = config.views[id];
      desiredTarget.fromArray(view.target);
      desiredRadius = view.radius;
      yaw = view.yaw;
      pitch = view.pitch;
      config.rooms.forEach((r) => {
        loadRoom(r.id).catch(() => {});
      });
    } else {
      const room =
        config.rooms.find((r) => r.id === id) || (routine?.sequence === "pool" && routine.room === id ? poolActivityRoom(config, id) : null);
      if (!room) return;
      desiredTarget.fromArray(room.target);
      desiredRadius = room.camera?.radius || 4.4;
      yaw = room.camera?.yaw ?? 0.65;
      pitch = room.camera?.pitch ?? 0.24;
      desiredFov = room.camera?.fov ?? 38;
      // An activity's own view frames him where the room's would not (a cardio station, the coffee walk,
      // a whiskey by the library fire): in its room, or in the one it names.
      const view = activityView(id) ?? roomArrival(id, routine?.room);
      if (id === "sleep" || id === "onsen") {
        frameArrival(id, view ?? { ...room.camera, target: room.target }, Boolean(fullscreen.mode && aspect < 1));
      } else if (id === "gym" && routine?.id === "rowing" && view) {
        // Keep the same eye beside the bike. On a phone aim between the flywheel
        // and the seat so the rower's shoulders stay inside the right edge.
        const target = [10.19, 0.84, 3.74];
        const tall = { ...view, target, ...tripodLook(view, target), portrait: { minAspect: 0.76, max: 96 } };
        frameArrival(id, view, Boolean(fullscreen.mode && aspect < 1), tall);
      } else if (view) {
        desiredTarget.fromArray(view.target);
        yaw = view.yaw;
        pitch = view.pitch;
        desiredRadius = view.radius;
        desiredFov = view.fov;
      }
      loadRoom(id).catch(() => {});
    }
    if (reduced) {
      target.copy(desiredTarget);
      radius = desiredRadius;
    }
    ui.querySelectorAll("[data-world-room]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.worldRoom === id)));
    syncVisitorNavigation();
    requestFrame();
  }

  function namedWalkingPlace(position) {
    for (const [id, place] of Object.entries(config.walk?.places || {})) {
      if (place.bounds && position.every((value, axis) => value >= place.bounds.min[axis] && value <= place.bounds.max[axis])) return id;
    }
    for (const id of ["speakeasy", "ocean-baths"]) {
      const bounds = config.installationReceivers?.groups?.[id];
      if (bounds && position.every((value, axis) => value >= bounds.min[axis] && value <= bounds.max[axis])) return id;
    }
    return null;
  }

  function walkingPlace(pose) {
    if (!pose?.active) return null;
    // The clifftop and patio both belong to "outside". Keep the entrance
    // named while crossing the approach from the gate to the first tread.
    const entry = config.entrance,
      gate = config.walk?.places?.entrance?.position;
    if (entry?.straightDescent && gate && entry.portal) {
      const [x, y, z] = pose.position,
        [px, py, pz] = entry.portal;
      if (Math.abs(x - px) <= entry.stairWidth / 2 && Math.abs(y - py) < 0.5 && z >= pz && z <= gate[2] + 0.5) return "entrance";
    }
    if (pose.workoutLawn) return "garden";
    return pose.stairPlace || namedWalkingPlace(pose.position);
  }

  function walkingCaption(pose, place) {
    const passage = shorePassage?.(cliffLift?.boarded ? null : pose);
    if (!pose?.active) return null;
    if (pose.waterStatus) return pose.waterStatus;
    if (cliffLift?.boarded) return "In the lift";
    if (passage) return passage;
    if (place !== "speakeasy") return null;
    const [, y, z] = pose.position;
    // The same edge of the paving separates the room from the fire in the sound mix.
    if (listeningRoomBounds && z < listeningRoomBounds.min[2] && y < listeningRoomBounds.max[1]) return "Walking · Fire terrace";
    return null;
  }

  function syncVisitorNavigation(pose = walkMode?.pose(), place = walkingPlace(pose)) {
    walkPlace = place;
    walkCaption = walkingCaption(pose, place);
    syncThermalControls();
    const viewedDestination = walkPlace || freeLook?.destination || currentRoom;
    // The open gallery faces the planted cliff even though it shares the
    // study's room. A direct visit need never cross the patio below.
    if (viewedDestination === "supper-gallery" && compositionReady && !floraLoad) loadCoast();
    if (papers) papers.hidden = viewedDestination !== "study" || !paperLinks.size;
    const atGym = viewedDestination === "gym";
    gymDashboard?.setAvailable(atGym);
    if (listeningPanel) listeningPanel.hidden = viewedDestination !== "speakeasy" || !records.length;
    if (stationSelect) {
      stationPanel.hidden = !atGym || !cardioStations || Boolean(walkMode?.active);
      stationSelect.value = ["session", "cardio"].includes(routine?.sequence) ? routine.id : "";
    }
    const arrivalHall = ui.querySelector('[data-world-destination="arrival-hall"]');
    if (arrivalHall) arrivalHall.hidden = !config?.walk?.places?.["arrival-hall"];
    ui.querySelectorAll("[data-world-destination]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.worldDestination === viewedDestination))
    );
    const look = ui.querySelector("[data-world-look]");
    look.disabled = Boolean(walkMode?.active || animalFocus || (["outside", "overview"].includes(currentRoom) && !freeLook?.destination));
    look.setAttribute("aria-pressed", String(Boolean(freeLook)));
    const lookLabel = freeLook?.destination === "entrance" ? "Coast view" : freeLook ? "Orbit view" : "Look freely";
    const lookText = look.querySelector("[data-world-look-label]") || look;
    if (lookText.textContent !== lookLabel) lookText.textContent = lookLabel;
    worldMenu?.sync({ viewed: viewedDestination, room: routine?.room, activity: routine?.label });
    if (!labEnabled && container.dataset.sceneState === "ready" && !(explore.following && followClock)) {
      const label =
        viewedDestination === "entrance"
          ? "Main entrance"
          : config?.walk?.places?.[viewedDestination]?.label ||
            config?.rooms.find((r) => r.id === currentRoom)?.label ||
            (currentRoom === "overview" ? "Whole home" : "Patio & coast");
      const caption = walkMode?.active
        ? walkCaption || `Walking · ${label}`
        : !freeLook?.destination && currentRoom === "gym" && routine?.sequence === "cardio"
          ? routine.label
          : label;
      captionView(caption);
    }
  }

  // Every visit, the first included, opens on Sirui where he is at this minute (December 7: "why
  // not show what sirui is doing"). The clifftop arrival is a destination ("Find your way",
  // entrance) and where Walk begins when chosen there, not the default.
  function frameStandingView(destination) {
    const place = config.walk?.places?.[destination];
    const entry =
      destination === "entrance"
        ? arrivalStandingView(config, { eyeHeight: WALK.eyeHeight, fov: WALK.fov })
        : place && {
            ...place,
            destination,
            yaw: standingYaw(place, aspect),
            position: [place.position[0], place.position[1] + WALK.eyeHeight, place.position[2]],
          };
    if (entry) {
      freeLook = { ...entry, position: new THREE.Vector3().fromArray(entry.position), shownYaw: entry.yaw, shownPitch: entry.pitch };
      desiredFov = entry.fov;
      inertia.stop();
      cameraMotion.stop();
      syncVisitorNavigation();
    } else {
      desiredTarget.fromArray(config.walk.start.position).add(new THREE.Vector3(0, 1, 0));
      desiredRadius = 10;
      yaw = config.walk.start.yaw + Math.PI;
      pitch = 0.5;
    }
  }

  function syncThermalControls() {
    const hidden = printLook.look !== "thermal" || Boolean(visit || walkMode?.active);
    if (heatSwingTools && heatSwingTools.hidden !== hidden) heatSwingTools.hidden = hidden;
    if (!heatSeatButton) return;
    if (heatSeatButton.hidden !== hidden) heatSeatButton.hidden = hidden;
    if (heatSeatButton.disabled !== !heatChair) heatSeatButton.disabled = !heatChair;
    const seated = seatHeat.occupied;
    const label = seated ? "Stand and see the warmth" : "Sit by the window";
    if (heatSeatButton.textContent !== label) heatSeatButton.textContent = label;
  }

  function leaveThermalView() {
    seatHeat.occupy(false);
    if (freeLook?.thermalView) freeLook = null;
    syncThermalControls();
  }

  function frameThermalView(eye, at, view, fov) {
    const direction = at.sub(eye).normalize();
    const yaw = Math.atan2(direction.x, direction.z);
    const pitch = Math.asin(direction.y);
    freeLook = { position: eye, yaw, pitch, shownYaw: yaw, shownPitch: pitch, thermalView: view };
    desiredFov = fov;
    inertia.stop();
    cameraMotion.stop();
    syncVisitorNavigation();
    requestFrame();
  }

  function pushThermalSwing() {
    if (printLook.look !== "thermal" || walkMode?.active || visit) return;
    leaveThermalView();
    if (currentRoom !== "lounge") setRoom("lounge");
    else clearFocus();
    explore.explore();
    followClock = false;
    if (!heatSwing) {
      syncCutaway(0, true, true);
      const support = findThermalSwing(world);
      if (!support) {
        showHint("The swing is unavailable from this view.", 3500);
        return;
      }
      heatSwing = createThermalSwing(world, support);
      cleanup.push(() => heatSwing.dispose());
    }
    const { eye, target, fov } = heatSwing.view;
    frameThermalView(eye.clone(), target.clone(), "swing", fov);
    heatSwing.push(reduced || paused);
    ui.querySelector("[data-world-places]").open = false;
    renderer.domElement.focus({ preventScroll: true });
  }

  function useThermalSeat() {
    if (printLook.look !== "thermal" || !heatChair || walkMode?.active || visit) return;
    const wasSeated = seatHeat.occupied;
    if (currentRoom !== "lounge") setRoom("lounge");
    else clearFocus();
    explore.explore();
    followClock = false;
    seatHeat.occupy(!wasSeated, reduced || paused);
    const { anchor, centre, forward } = heatChair;
    const eye = wasSeated ? anchor.localToWorld(new THREE.Vector3(0.59, 1.29, 0.32)) : centre.clone().add(new THREE.Vector3(0, 0.72, 0));
    const at = wasSeated
      ? centre
      : eye
          .clone()
          .add(forward)
          .add(new THREE.Vector3(0, -0.16, 0));
    frameThermalView(eye, at, "seat", wasSeated ? 48 : 43);
    showHint(wasSeated ? "Watch the warmth spread and fade." : "The leather warms as you sit.", 4200);
  }

  function setStyle() {
    camera = style === "realistic" ? perspective : orthographic;
    if (renderer) renderer.toneMappingExposure = (style === "realistic" ? 1.05 : 1.18) * TONE_EXPOSURE[look.tone];
    world.traverse((o) => {
      if (o.userData.renderStyle) o.visible = o.userData.renderStyle === style;
    });
    art.apply(world, style);
    configureStaticModelIndices(world, style);
    interiorReflections?.bind(lightInstallations?.levels);
    pacific?.setStyle(style);
    updateLight();
    wardrobe();
    container.dataset.renderStyle = style;
    requestFrame();
  }

  const ray = new THREE.Raycaster();
  function pick(event, selecting = false) {
    const rect = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2),
      camera
    );
    const hits = ray.intersectObjects(
      picks.filter((o) => o.visible && o.parent),
      false
    );
    // The invisible ocean hotspot is a fallback, not a pane that can steal
    // clicks from the papers or album sleeves seen through its projected area.
    const hit = hits.find((entry) => entry.object.userData.action?.type !== "window") || hits[0];
    const bot = worldCompanion?.pick(ray);
    const animal = currentRoom === "outside" ? pacific?.pick(ray) : null;
    const interactive = [hit, bot, animal].filter(Boolean).sort((a, b) => a.distance - b.distance);
    const first = interactive.find((entry) => entry.object.userData.action?.type !== "window") || interactive[0];
    if (
      selecting &&
      (first === animal || ["library-ladder", "training-screen", "bar-disc", "bar-sleeves"].includes(first?.object.userData.action?.type))
    ) {
      // Reject clicks through opaque scenery; hover keeps the cheaper pick path.
      const blocker = ray.intersectObject(world, true).find((entry) => {
        if (entry.distance >= first.distance - 0.015 || entry.object.userData.action) return false;
        if (first.object.userData.action?.type === "training-screen" && walkPresence?.hidesPrimaryHit(entry)) return false;
        let node = entry.object;
        while (node) {
          if (!node.visible) return false;
          node = node.parent;
        }
        const materials = Array.isArray(entry.object.material) ? entry.object.material : [entry.object.material];
        return materials.some((mat) => mat && (!mat.transparent || mat.opacity > 0.9));
      });
      if (blocker) return null;
    }
    return first?.object;
  }

  function activate(o) {
    const a = o?.userData.action;
    if (!a) return;
    if (a.type === "pip") location.assign(pipProjectUrl);
    else if (a.type === "record" || a.type === "artifact") focusObject(o);
    else if (a.type === "spin") callbacks.toggleSpin?.();
    else if (a.type === "bar-disc") toggleHouseRecord();
    else if (a.type === "bar-sleeves") chooseBarSleeve(houseSleeve ? "0" : currentRecord + 1 < records.length ? String(currentRecord + 1) : "house");
    else if (a.type === "window") setRoom("outside");
    else if (a.type === "wildlife") inspectNeighbour(a.id);
    else if (a.type === "library-ladder") rollLibraryLadder();
    else if (a.type === "training-screen") gymDashboard?.open(renderer.domElement);
    else if (a.type === "source" && records[a.index].source) window.open(records[a.index].source, "_blank", "noopener,noreferrer");
  }

  function ladderAvailable(pose = walkMode?.pose()) {
    if (!libraryLadder?.objects.length) return false;
    if (!pose?.active) return !freeLook?.destination && (currentRoom === "library" || currentRoom === "study");
    const pivot = config.estateLibrary.ladder.pivot;
    return Math.abs(pose.position[1] - pivot[1]) < 1.2 && Math.hypot(pose.position[0] - pivot[0], pose.position[2] - pivot[2]) < 4.8;
  }
  function rollLibraryLadder() {
    if (!ladderAvailable()) return;
    libraryLadder.activate();
    explore.explore();
    followClock = false;
    requestFrame();
  }

  function syncCliffLiftControl() {
    if (!cliffLiftButton) return;
    const control = walkMode?.liftControl();
    if (cliffLiftButton.hidden !== !control) cliffLiftButton.hidden = !control;
    if (control) {
      if (cliffLiftButton.disabled !== control.disabled) cliffLiftButton.disabled = control.disabled;
      if (cliffLiftLabel.textContent !== control.label) cliffLiftLabel.textContent = control.label;
    }
  }

  function toggleHouseRecord(event) {
    const starting = !spinning;
    if (starting) houseRecord.choose();
    callbacks.toggleSpin?.();
    if (event?.isTrusted) {
      if (starting) window.siteSound?.playMusic?.();
      else window.siteSound?.pauseMusic?.();
    }
  }

  function chooseBarSleeve(value) {
    if (value !== "house" && !records[Number(value)]) return;
    houseSleeve = value === "house";
    if (!houseSleeve) callbacks.selectRecord?.(Number(value));
    if (barSleeve) barSleeve.material.map = imageTexture(houseSleeve ? houseJacket : records[Number(value)].cover);
    if (barLabel) {
      pendingVinylRecord = currentRecord;
      if (spinning && !reduced) recordMotion.cue(true);
    }
    if (recordSelect) recordSelect.value = value;
    requestFrame();
  }

  function cabinetPlayback() {
    if (!houseRecord.tracking || !barLabel || !visible || reduced || paused || visit || !camera) return null;
    barLabel.getWorldPosition(cabinetPoint);
    camera.worldToLocal(cabinetPoint);
    const acoustics = listeningPerspective(camera.position, cabinetPoint, listeningRoomBounds);
    return acoustics && { ...acoustics, seconds: houseRecord.seconds };
  }

  function syncCabinetAudio() {
    if (!houseRecord.tracking && !listenerStamp) return;
    const pose = document.documentElement.dataset.music === "on" ? cabinetPlayback() : null;
    const stamp = pose ? [Math.round(pose.gain * 100), Math.round(pose.pan * 40), Math.round(pose.cutoff / 100)].join("/") : "";
    if (stamp !== listenerStamp) {
      listenerStamp = stamp;
      container.dispatchEvent(new Event("coastal:record"));
    }
  }

  function bindControls() {
    if (cliffLiftButton)
      listen(cliffLiftButton, "click", () => {
        // Walk listens on the canvas. The button loses focus when the car starts.
        if (walkMode?.useCliffLift()) renderer.domElement.focus({ preventScroll: true });
      });
    if (recordSelect) {
      recordSelect.replaceChildren();
      recordSelect.add(new Option("A Pocketful of Sky", "house"));
      records.forEach((record, index) => recordSelect.add(new Option(record.title, String(index))));
      recordSelect.value = "house";
      listen(recordSelect, "change", () => chooseBarSleeve(recordSelect.value));
      listen(spinButton, "click", toggleHouseRecord);
    }
    const ladderButton = stage.querySelector("[data-world-ladder]");
    if (ladderButton) listen(ladderButton, "click", rollLibraryLadder);
    const motionButton = ui.querySelector("[data-world-pause]");
    function syncMotionPreference() {
      motionButton.disabled = reduced;
      const label = reduced ? "Motion reduced by system preference" : paused ? "Resume motion" : "Pause motion";
      motionButton.setAttribute("aria-label", label);
      motionButton.title = label;
      motionButton.querySelector("i").className = `fa-solid fa-${paused ? "play" : "pause"}`;
    }
    syncMotionPreference();
    const places = ui.querySelector("[data-world-places]");
    worldMenu = bindWorldMenu(ui, { stage, listen, hint: showHint });
    cleanup.push(worldMenu.dispose);
    listen(ui, "keydown", (event) => {
      if (event.key === "Escape" && event.repeat) return;
      if (event.key === "Escape" && event.target === openPaper && !places.open) {
        event.preventDefault();
        event.stopPropagation();
        clearFocus();
        renderer.domElement.focus({ preventScroll: true });
        requestFrame();
        return;
      }
      if (event.key === "Escape" && visit && !places.open) {
        event.preventDefault();
        event.stopPropagation();
        stopVisit();
        return;
      }
      if (event.key !== "Escape" || !places.open) return;
      event.preventDefault();
      event.stopPropagation();
      cancelPendingVisit();
      places.open = false;
      places.querySelector("summary").focus({ preventScroll: true });
    });
    listen(document, "pointerdown", (event) => {
      if (places.open && !places.contains(event.target)) places.open = false;
    });
    function closePlaces() {
      places.open = false;
      renderer.domElement.focus({ preventScroll: true });
    }
    listen(ui, "click", async (event) => {
      const b = event.target.closest("button");
      if (!b) return;
      if (!b.matches(":disabled, [aria-disabled=true]")) clearOpeningView();
      if (b.dataset.worldDestination || b.matches("[data-world-follow], [data-world-now], [data-world-view]")) cancelPendingVisit();
      if (b.matches("[data-world-follow], [data-world-now], [data-world-recenter], [data-world-look], [data-world-view]")) cancelPendingRoom();
      if (b.dataset.worldDestination && b.getAttribute("aria-disabled") !== "true") {
        const destination = b.dataset.worldDestination;
        const selection = ++roomSelection;
        // Chosen with a pointer, the sheet closes and the scene takes the keys; chosen from the
        // keyboard, the visitor is browsing the map, so it stays open with focus where it was.
        if (!worldMenu?.keyboard(event)) closePlaces();
        const timing = detailTimings && destination === "overview" ? { requested: performance.now() - startupStart } : null;
        if (timing) overviewTiming = timing;
        const finishing = loadDestinationDetail(destination, timing);
        // B9 trial. Only a prepared lift may overlap detail loading. The same
        // promise owns the request and the completion, even if the visitor leaves.
        const early = Boolean(
          destination === "overview" &&
          finishing &&
          wholeHomeWarmup?.ready &&
          !roomFinishing &&
          !walkMode?.active &&
          !visit &&
          !pendingVisit &&
          detailFlags.get("early-lift") === "1"
        );
        if (timing) timing.early = early;
        if (early) {
          if (timing) timing.selected = performance.now() - startupStart;
          visitRoom("overview", null, { detailRequested: true });
        }
        setRoomFinishing(
          Boolean(finishing),
          finishing ? (early ? "Whole home · Loading details…" : `Opening ${b.textContent.trim()}…`) : "",
          destination === "overview" ? null : destination
        );
        let requestedWalk;
        if (finishing) {
          // aria-disabled, not disabled: a disabled cell would drop a keyboard visitor's focus to the page.
          b.setAttribute("aria-disabled", "true");
          try {
            await finishing;
            if (timing) timing.submitted = performance.now() - startupStart;
          } catch {
            if (selection === roomSelection) {
              setRoomFinishing(false);
              status.textContent = "This view could not finish loading. Try again.";
            }
            return;
          } finally {
            b.removeAttribute("aria-disabled");
            if (roomFinishing && selection === roomSelection) requestedWalk = setRoomFinishing(false);
          }
          if (selection !== roomSelection || disposed || !visible) return;
          if (early) {
            // Do not move the camera again if the visitor has already dragged it.
            syncVisitorNavigation();
            return;
          }
        }
        if (timing) timing.selected = performance.now() - startupStart;
        const place = config.walk?.places?.[destination];
        visitRoom(place?.room || (destination === "entrance" ? "outside" : destination), destination);
        // The bedroom's safe walking position faces the closed curtains.
        // Keep the bed in view until the visitor actually starts Walk.
        if ((place && destination !== "sleep") || destination === "entrance") frameStandingView(destination);
        // Only this successful arrival owns the request. The camera and Walk's
        // spawn must both point at the new room before it can be honoured.
        if (requestedWalk === destination) walkMode.startHere(destination);
        requestFrame();
      }
      if (b.hasAttribute("data-world-recenter")) {
        const standingDestination = freeLook?.destination;
        setRoom(currentRoom);
        if (standingDestination) frameStandingView(standingDestination);
        closePlaces();
      }
      if (b.hasAttribute("data-world-follow")) {
        const details = loadDestinationDetail(resolveRoutine(config, new Date(), null, dayLook).room);
        if (details) {
          const selection = ++roomSelection;
          setRoomFinishing(true);
          try {
            await details;
          } catch {
            if (selection === roomSelection) status.textContent = "This view could not finish loading. Try again.";
            return;
          } finally {
            if (selection === roomSelection) setRoomFinishing(false);
          }
          if (selection !== roomSelection || disposed || !visible) return;
        }
        explore.now();
        followClock = true;
        updateRoutine(true);
        walkMode?.chooseDestination(null);
        closePlaces();
      }
      if (b.hasAttribute("data-world-look")) {
        if (freeLook) setRoom(currentRoom);
        else startFreeLook();
        closePlaces();
        requestFrame();
      }
      if (b.dataset.worldRoom) {
        visitRoom(b.dataset.worldRoom);
        if (fullscreen.mode) {
          const menu = b.closest("details");
          if (menu) menu.open = false;
          renderer.domElement.focus({ preventScroll: true });
        }
      }
      // The same semantic zoom as the wheel and plus/minus keys, so touch visitors reach the house
      // and the far coast too.
      if (b.dataset.worldZoom) zoomBy(b.dataset.worldZoom === "in" ? 1 / 1.25 : 1.25);
      if (b.hasAttribute("data-world-now")) {
        explore.now();
        followClock = true;
        updateRoutine(true);
      }
      if (b.hasAttribute("data-world-view")) {
        if (currentRoom === "outside") {
          explore.now();
          followClock = true;
          updateRoutine(true);
          walkMode?.chooseDestination(null);
        } else {
          visitRoom("outside");
        }
      }
      if (b.hasAttribute("data-world-pause")) {
        paused = !paused;
        lastFrame = 0;
        b.setAttribute("aria-pressed", String(paused));
        syncMotionPreference();
        requestFrame();
      }
      if (b.dataset.worldRecord != null) focusObject(sleeves[Number(b.dataset.worldRecord)]);
      if (b.dataset.worldPaper != null) focusObject(paperItems[Number(b.dataset.worldPaper)]);
      if (b.hasAttribute("data-world-drop"))
        dropRecord(
          focused?.userData.action.type === "record"
            ? focused.userData.action.index
            : dropped.length < records.length
              ? records.findIndex((_, i) => !dropped.includes(i))
              : currentRecord
        );
    });
    listen(ui.querySelector("[data-world-avatar]"), "change", (e) => setAvatar(e.target.value).catch(() => {}));
    listen(ui.querySelector("[data-world-time]"), "input", (e) => {
      explore.setTime(Number(e.target.value));
      followClock = false;
      updateRoutine(true);
    });
    listen(ui.querySelector("[data-world-activity]"), "change", (e) => {
      const id = e.target.value;
      explore.setActivity(id, config.activities[id].minute);
      followClock = false;
      updateRoutine(true);
      setRoom(config.activities[id].room);
    });
    if (stationSelect)
      listen(stationSelect, "change", (e) => {
        const id = e.target.value;
        if (!config.activities[id]) return;
        explore.setActivity(id, id === "workout" ? config.activities[id].minute : routine.minute);
        followClock = false;
        updateRoutine(true);
        visitRoom("gym");
        ui.querySelector("[data-world-places]").open = false;
        renderer.domElement.focus({ preventScroll: true });
      });
    const canvas = renderer.domElement;
    const dragThreshold = 5;
    let landscapeTouch = false;
    const distanceFromPress = (event) => Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
    canvas.className = "home-desk-corner-canvas";
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", canvasLabel(config.rooms.length));
    // Right-drag moves the viewpoint, so the canvas keeps its own context menu out of the way.
    listen(canvas, "contextmenu", (e) => e.preventDefault());
    // A touch, a wheel or a key that steers the view stops a move to the hour's shot where it is.
    listen(
      canvas,
      "pointerdown",
      () => {
        clearOpeningView();
        interruptShotMove();
      },
      { capture: true }
    );
    if (walkButton) listen(walkButton, "click", clearOpeningView);
    listen(canvas, "wheel", interruptShotMove, { capture: true, passive: true });
    listen(
      canvas,
      "keydown",
      (e) => {
        if (!["f", "F", "Escape", "Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) {
          clearOpeningView();
          interruptShotMove();
        }
      },
      { capture: true }
    );
    listen(canvas, "click", (event) => {
      const pending = pendingTrainingClick;
      pendingTrainingClick = null;
      if (!pending || !event.isTrusted || event.timeStamp - pending.time > 1000) return;
      event.preventDefault();
      event.stopPropagation();
      gymDashboard?.open(canvas);
    });
    listen(canvas, "pointerdown", (e) => {
      if (visit || e.button > 2) return;
      // Catching a coasting view holds it where it is.
      inertia.stop();
      inertia.clearTrack();
      if (e.pointerType === "touch") {
        if (!touches.size) landscapeTouch = window.innerWidth > window.innerHeight;
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size > 1) {
          // A third finger cancels the pair. Never promote it to a new drag.
          pinch = readPinch(touches);
          pointer = null;
          canvas.setPointerCapture(e.pointerId);
          return;
        }
      } else if (touches.size || pointer) return;
      // Shift- or right-drag (or the middle button) moves the viewpoint; plain drag orbits.
      const pan = e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey);
      pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        object: pan ? null : pick(e, true),
        dragged: false,
        pan,
      };
      canvas.setPointerCapture(e.pointerId);
      explore.explore();
      followClock = false;
    });
    listen(canvas, "pointermove", (e) => {
      if (visit) return;
      if (!pointer && !reduced && !paused && e.pointerType !== "touch") {
        const rect = canvas.getBoundingClientRect();
        characterPerformance?.notice(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
          camera,
          printLook.look
        );
      }
      if (e.pointerType === "touch" && !touches.has(e.pointerId)) return;
      if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && touches.has(e.pointerId)) {
        // Two fingers pinch to zoom and slide together to move the viewpoint.
        const next = readPinch(touches);
        zoomBy(pinch.distance / next.distance);
        panBy(next.x - pinch.x, next.y - pinch.y);
        pinch = next;
        return;
      }
      if (pointer ? pointer.id !== e.pointerId : touches.size) return;
      if (!pointer) {
        const object = pick(e),
          room = !object && currentRoom === "overview" ? roomAt(e) : null;
        canvas.style.cursor = object || room ? "pointer" : "grab";
        if (currentRoom === "overview") showHint(room ? `${config.rooms.find((r) => r.id === room)?.label || room} · click to visit` : null);
        return;
      }
      // Returning to the point of contact is still part of the same orbit.
      pointer.dragged ||= distanceFromPress(e) > dragThreshold;
      if (pointer.dragged) {
        // What the drag actually moved (after cushions and collision steering) feeds the release
        // velocity, so a drag pressed against a wall never flings into it.
        if (pointer.pan) {
          const moved = panBy(e.clientX - pointer.lastX, e.clientY - pointer.lastY);
          inertia.track(e.timeStamp / 1000, { x: moved.x, z: moved.z });
        } else {
          const rect = canvas.getBoundingClientRect();
          const moved = orbitBy(...orbitDrag(e.clientX - pointer.lastX, e.clientY - pointer.lastY, rect.width, rect.height, e.pointerType), {
            continueLook: !labEnabled && e.pointerType !== "touch",
          });
          inertia.track(e.timeStamp / 1000, { yaw: moved.yaw, pitch: moved.pitch });
        }
      }
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      requestFrame();
    });
    listen(canvas, "pointerup", (e) => {
      if (touches.delete(e.pointerId)) pinch = null;
      if (!pointer || pointer.id !== e.pointerId) return;
      // The last move may have been coalesced. Use the actual release
      // position for a flick or record drop, and the whole path for a tap.
      const distance = distanceFromPress(e);
      const flick = pointer.dragged && distance > dragThreshold;
      if (flick && !reduced && !paused && inertia.release(e.timeStamp / 1000, { yaw: 7, pitch: 3, x: 40, z: 40 })) requestFrame();
      if (!pointer.dragged && distance <= dragThreshold && !pointer.pan) {
        // A thermal reading is a synchronous one-pixel GPU read. Only take it
        // if a listening sound engine asks, never on pointer moves or a drag.
        if (e.isTrusted && e.button === 0 && printLook.look === "thermal") {
          let level;
          container.dispatchEvent(
            new CustomEvent("coastal:thermal", {
              detail: {
                get level() {
                  if (level !== undefined) return level;
                  const meter = printLook.thermalEvidence();
                  const rect = canvas.getBoundingClientRect();
                  if (!meter || !rect.width || !rect.height || !(meter.span > 0)) return null;
                  const x = Math.floor(((e.clientX - rect.left) * canvas.width) / rect.width);
                  const y = Math.floor(((e.clientY - rect.top) * canvas.height) / rect.height);
                  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return null;
                  const temperature = meter.temperatureAt(x, y);
                  level = Number.isFinite(temperature) ? clamp((temperature - meter.level) / meter.span, 0, 1) : null;
                  return level;
                },
              },
            })
          );
        }
        // In the whole-house view, a click on a room visits it.
        const room = !pointer.object && currentRoom === "overview" ? roomAt(e) : null;
        if (room) {
          showHint(null);
          visitRoom(room);
        } else if (pointer.object?.userData.action?.type === "training-screen") selectWalkObject(e);
        else activate(pointer.object);
      } else if (pointer.dragged && distance > 70 && pointer.object?.userData.action.type === "record")
        dropRecord(pointer.object.userData.action.index);
      pointer = null;
    });
    listen(canvas, "pointerleave", () => {
      if (currentRoom === "overview" && !pointer) showHint(null);
    });
    const clearGesture = () => {
      pointer = null;
      pinch = null;
      touches.clear();
      inertia.clearTrack();
    };
    const cancelGesture = (event) => {
      if (pointer?.id === event.pointerId || touches.has(event.pointerId)) clearGesture();
    };
    listen(canvas, "pointercancel", cancelGesture);
    listen(canvas, "lostpointercapture", cancelGesture);
    listen(window, "blur", clearGesture);
    // A phone can rotate without pointercancel. Drop coordinates from the
    // old axes, but keep a drag alive while the browser toolbar slides.
    listen(window, "resize", () => {
      if (touches.size && landscapeTouch !== window.innerWidth > window.innerHeight) clearGesture();
    });
    listen(
      canvas,
      "wheel",
      (e) => {
        // A trackpad pinch arrives as Ctrl+wheel; Ctrl/⌘+scroll zooms without focusing the scene.
        // Plain scrolling stays with the page until the scene is focused, with a brief reminder.
        const pinching = e.ctrlKey || e.metaKey;
        if (!pinching && document.activeElement !== canvas && !pointer) {
          if (zoomHints < 3 && hint.dataset.visible !== "true") {
            zoomHints++;
            showHint(zoomHint, 1800);
          }
          return;
        }
        e.preventDefault();
        clearOpeningView();
        const lines = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 320 : 1;
        // A pinch reports small steps; a mouse notch (also with Ctrl) is about 100.
        const pinchStep = pinching && Math.abs(e.deltaY * lines) < 40;
        // A wheel tick moves about 12 percent (17.5 felt fast in the audit of November 17).
        zoomBy(Math.exp(e.deltaY * lines * (pinchStep ? 0.01 : 0.0011)), e);
      },
      { passive: false }
    );
    listen(canvas, "keydown", (e) => {
      // A held movement or zoom key still advances. Discrete actions, including
      // dropping a record or visiting a neighbour, wait for a new key press.
      if (e.repeat && /^(?:[tdln1-9]|Enter|Escape|Home)$/i.test(e.key)) return;
      if (visit) {
        if (e.key === "Escape") stopVisit();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      // Shift+arrows move the viewpoint; in the whole house, number keys visit rooms in order.
      if (e.shiftKey && e.key.startsWith("Arrow")) {
        e.preventDefault();
        inertia.stop();
        const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
        if (step) panBy(...step);
        return;
      }
      if (currentRoom === "overview" && /^[1-9]$/.test(e.key) && config.rooms[Number(e.key) - 1]) {
        e.preventDefault();
        visitRoom(config.rooms[Number(e.key) - 1].id);
        return;
      }
      // Arrow keys turn in exact steps (three left and three right return to the same view); they
      // still stop short of a wall instead of passing behind it.
      const keys = {
        t: () => currentRoom === "gym" && gymDashboard?.open(canvas),
        T: () => currentRoom === "gym" && gymDashboard?.open(canvas),
        l: rollLibraryLadder,
        L: rollLibraryLadder,
        ArrowLeft: () => orbitBy(0.18, 0, { cushioned: false }),
        ArrowRight: () => orbitBy(-0.18, 0, { cushioned: false }),
        ArrowUp: () => orbitBy(0, 0.1, { cushioned: false }),
        ArrowDown: () => orbitBy(0, -0.1, { cushioned: false }),
        "+": () => zoomBy(1 / 1.16),
        "=": () => zoomBy(1 / 1.16),
        "-": () => zoomBy(1.16),
        PageUp: () => zoomBy(1 / 1.16),
        PageDown: () => zoomBy(1.16),
        // Recentre the current view on its authored framing (a lost visitor's way back).
        Home: () => {
          if (animalFocus) {
            const id = animalFocus.id;
            animalFocus = null;
            inspectNeighbour(id);
          } else setRoom(currentRoom);
        },
        Escape: () => setRoom("study"),
        Enter: () => (animalFocus ? setRoom("outside") : focused && activate(focused)),
        n: nextNeighbour,
        d: () => {
          if (dropped.length === records.length) records.forEach((_, i) => callbacks.dropRecord?.(i));
          else dropRecord(records.findIndex((_, i) => !dropped.includes(i)));
        },
      };
      keys.D = keys.d;
      keys.N = keys.n;
      if (keys[e.key]) {
        e.preventDefault();
        explore.explore();
        followClock = false;
        inertia.stop();
        keys[e.key]();
        requestFrame();
      }
    });
    listen(document, "visibilitychange", () => {
      if (document.hidden) cancelFrame();
      else {
        lastFrame = 0;
        resumeRoutine();
        requestFrame();
      }
    });
    listen(window, "pagehide", (event) => {
      visible = false;
      cancelFrame();
      // A cached document retains its controller and pending first-room load.
      // Aborting that load would turn a normal return into the 2D failure path.
      if (!event.persisted) modelRequests.forEach((request) => request.abort());
    });
    listen(window, "pageshow", (event) => {
      if (event.persisted && stage.dataset.deskMode === "3d") {
        visible = true;
        resize();
        resumeRoutine();
        requestFrame();
      }
    });
    listen(reducedQuery, "change", () => {
      lastFrame = 0;
      syncMotionPreference();
      updateRoutine(true);
    });
  }

  // Resizing a canvas clears it. A resize made after a frame has been drawn (an adaptive
  // resolution step or a quality switch at the end of a frame, a ResizeObserver callback, which
  // runs after the frame's drawing) left that cleared canvas on screen until the next frame: one
  // blank flash, measured three times in 40 s at rest in a drawn look on a 4K buffer (November 14,
  // 2026; Sirui: "i see flash again"). Those callers ask for the resize instead, and the next
  // frame makes it in the same task that draws the new size.
  let resizePending = false,
    labFactor = null,
    labHolds = false;
  function resizeBeforeNextFrame() {
    resizePending = true;
    requestFrame();
  }
  // `redraw: false` is for the frame that is about to draw the new size: asking for another frame
  // from inside one would hold the next input's frame behind it.
  function resize({ redraw = true } = {}) {
    resizePending = false;
    if (!renderer) return;
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // The page embed keeps a 2.1 MP budget; full screen draws up to a 4K screen's native 8.3 MP and,
    // when large, adapts to frame time (resolution.mjs). The renderer keeps the pixel ratio the
    // composer was built with, so the one size handed to both moves them together.
    const size = resolution?.size(rect.width, rect.height) ?? rect;
    renderer.setSize(size.width, size.height, false);
    const nextAspect = rect.width / rect.height;
    if (framedRoom && !freeLook && !labFreeCamera && !walkMode?.active && !visit && !focused) {
      const { id, wide, tall, view, portrait } = framedRoom;
      const narrow = Boolean(fullscreen.mode && nextAspect < 1);
      // Preserve a visitor's orbit, pan or zoom through a rotation.
      if (
        yaw !== view.yaw ||
        pitch !== view.pitch ||
        desiredRadius !== view.radius ||
        view.target.some((x, i) => desiredTarget.getComponent(i) !== x)
      )
        framedRoom = null;
      else if (portrait !== narrow) frameArrival(id, wide, narrow, tall);
    }
    if (freeLook?.portrait && nextAspect !== aspect) {
      const place = config.walk.places[freeLook.destination];
      // Recompose an untouched arrival when the embed opens or the device turns.
      // A visitor who has already looked around keeps that line of sight.
      if (freeLook.yaw === standingYaw(place, aspect)) freeLook.yaw = freeLook.shownYaw = standingYaw(place, nextAspect);
    }
    aspect = nextAspect;
    perspective.aspect = aspect;
    perspective.updateProjectionMatrix();
    refreshHourShot();
    applyDetail();
    finish?.resize(size.width, size.height);
    if (redraw) requestFrame();
  }

  // Detail that follows the drawing buffer (resolution.mjs detailFor): multisampling and the contact
  // pass's size (realism.mjs), the sun's shadow map, the sea mirror (reflection.mjs) and texture
  // filtering. The page embed's values never change; full screen raises them and leaving restores
  // them. ?msaa=0|2|4 pins the samples and ?fullscreen-detail=embed keeps the embed's profile and
  // detail in full screen, for comparisons.
  const pinnedSamples = ["0", "2", "4"].includes(detailFlags.get("msaa")) ? Number(detailFlags.get("msaa")) : null;
  const embedDetailOnly = detailFlags.get("fullscreen-detail") === "embed";
  let detail = null;
  let palm = null,
    crown = null,
    crownLoad = null;
  const crownBudget = 1536 * 1536 * 12;
  // The ordinary multisampled pipeline keeps its own shader, memory and requests.
  // Only the full-size, single-sampled coast needs extra coverage on the fronds.
  function prepareCrown(view, outside) {
    if (
      !palm ||
      !outside ||
      !finish?.haze ||
      !fullscreen.mode ||
      detail?.samples !== 0 ||
      pinnedSamples !== null ||
      quality?.tier === "low" ||
      atmosphere?.state?.weather?.rain > 0
    ) {
      crown?.release();
      return;
    }
    const { width, height } = renderer.domElement;
    if (width * height <= 6000000) {
      crown?.release();
    } else if (crown) {
      crown.begin(view, width, height, atmosphere?.state);
    } else if (!crownLoad && highTierFits() && qualityMemory(true) + crownBudget <= QUALITY_TIERS.high.memoryBudget) {
      crownLoad = import("./palm-crown.mjs")
        .then(({ createPalmCrown }) => {
          if (disposed) return;
          const pass = createPalmCrown(scene, palm, HOUSE_INTERIOR);
          finish.haze.installCrown(pass);
          crown = pass;
          if (visible && fullscreen.mode) requestFrame();
        })
        .catch(() => {
          /* The ordinary full-resolution mesh stays visible. */
        });
    }
  }
  function fullscreenChanged(mode) {
    if (!mode) crown?.release();
    ui.querySelector("[data-world-places]").open = false;
    if (!mode) gymDashboard?.close();
    // A full-screen scene is visible even while an IntersectionObserver still
    // carries the embed's old offscreen entry. Do not cancel its resize draw.
    if (mode) {
      inViewport = true;
      lastFrame = 0;
    }
    const profile = mode && !embedDetailOnly ? "fullscreen" : "embed";
    resolution?.setProfile(profile);
    resize();
    // Walking's detail and collision field are prepared in idle time once full screen opens;
    // leaving full screen ends a walk.
    if (mode) walkMode?.prewarm();
    else {
      stopVisit({ focus: false });
      walkMode?.exit();
    }
    if (mode) enterHourShot();
    else leaveHourShot();
  }

  // Full screen's own picture (hour-shots.mjs). With no choice of the visitor's own this visit,
  // opening full screen travels from the card's framing to a composed shot of what Sirui is doing
  // at this hour, and leaving returns to the card's framing of the same place. A visitor who chose a
  // room, a destination or a view keeps it; Back to Sirui then offers the shot.
  let shotMove = null,
    shotTicket = 0;
  const orbitEye = new THREE.Vector3(),
    orbitAim = new THREE.Vector3();
  const hourShotEvidence = { state: "idle", id: null, shape: null, transition: null, requested: 0, started: 0, settled: 0 };
  const stillMotion = () => reduced || paused || Boolean(window.siteMotion?.paused);
  // ?shot-slowdown=8 stretches the move and the dissolve, so a capture can sample them frame by frame.
  const shotSlowdown = clamp(Number(detailFlags.get("shot-slowdown")) || 1, 1, 20);
  const currentView = () => ({ eye: camera.position.toArray(), target: aim.toArray(), fov: perspective.fov });
  const showingHourShot = () => Boolean(freeLook?.hourShot || shotMove?.shot);
  function currentHourShot() {
    return hourShotFor(routine, aspect, { look: printLook.look });
  }
  // After a drag the shot is still the origin of the free look. Only change
  // the composition while following the clock, even during a style preview.
  function refreshHourShot() {
    if (!freeLook?.hourShot || !fullscreen.mode || !hourShotWanted() || travel?.camera) return;
    const shot = currentHourShot();
    if (shot?.id === freeLook.hourShot && (shot.shape !== freeLook.shape || shot.look !== freeLook.look)) placeHourShot(shot);
  }
  function hourShotWanted(allowPending = false) {
    return wantsHourShot({
      following: explore.following,
      followClock,
      visit: Boolean(visit || (!allowPending && pendingVisit)),
      walking: Boolean(walkMode?.active),
      focused: Boolean(focused || animalFocus),
      // The lab inspects authored views and its tests measure them: full screen keeps them there.
      lab: labEnabled || labFreeCamera,
    });
  }
  // A wall between the two eyes (the camera collision field): the change dissolves instead.
  function shotPathBlocked(from, to) {
    const grid = cameraField?.grid;
    if (!grid?.ready) return false;
    const d = to.map((v, i) => v - from[i]);
    const length = Math.hypot(...d);
    if (!(length > 0.05)) return false;
    return Boolean(
      grid.march(
        from,
        d.map((v) => v / length),
        length,
        BLOCKING
      ).blocked
    );
  }
  function placeHourShot(shot) {
    const { yaw: lookYaw, pitch: lookPitch } = lookAngles(shot);
    freeLook = {
      position: new THREE.Vector3(...shot.eye),
      yaw: lookYaw,
      pitch: lookPitch,
      shownYaw: lookYaw,
      shownPitch: lookPitch,
      hourShot: shot.id,
      shape: shot.shape,
      look: shot.look,
      exactLens: true,
    };
    hourShotEvidence.shape = shot.shape;
    desiredFov = shot.fov;
    perspective.fov = shot.fov;
    perspective.updateProjectionMatrix();
    inertia.stop();
    cameraMotion.stop();
    syncVisitorNavigation();
    requestFrame();
  }
  // The status names what the hour's shot shows: the routine's label, or the shot's own caption
  // where the label would not fit the frame (a whiskey by the library fire, the house he sleeps in);
  // a caption of his own room holds in the card too.
  function routineStatus() {
    const shot = shotMove?.shot ?? currentHourShot();
    return ((freeLook?.hourShot || shotMove?.shot || shot?.room === routine.room) && shot?.caption) || routine.label;
  }
  function settleHourShot() {
    hourShotEvidence.state = "settled";
    hourShotEvidence.settled = performance.now();
  }
  // Starts the way to the hour's shot from the picture on screen now. Returns false when there is
  // nothing to go to (not full screen, a choice of the visitor's own, no shot for this activity).
  function showHourShot() {
    if (travel?.camera) return false;
    if (!fullscreen.mode || !config || !routine || !compositionReady || !hourShotWanted()) return false;
    const shot = currentHourShot();
    if (!shot) return false;
    const from = currentView();
    const ticket = ++shotTicket;
    shotMove = null;
    Object.assign(hourShotEvidence, {
      state: "waiting",
      id: shot.id,
      shape: shot.shape,
      transition: null,
      requested: performance.now(),
      started: 0,
      settled: 0,
    });
    if (shot.room !== currentRoom) setRoom(shot.room, false);
    captionView(shot.caption || routine.label);
    // No downloads of its own: the shot shows the room the first frame furnished, and any detail
    // nearer the new eye streams in softly as the scene's detail always does (approachDetail).
    const to = { eye: shot.eye, target: shot.target, fov: shot.fov };
    let kind = shotTransition(from, to, { still: stillMotion(), blocked: shotPathBlocked(from.eye, to.eye) });
    if (kind === "dissolve" && !sceneDissolve) kind = "cut";
    hourShotEvidence.transition = kind;
    hourShotEvidence.started = performance.now();
    if (kind === "cut") {
      placeHourShot(shot);
      settleHourShot();
    } else if (kind === "dissolve") {
      hourShotEvidence.state = "dissolving";
      sceneDissolve
        .after(
          () => {
            if (ticket !== shotTicket) return;
            const latest = currentHourShot();
            placeHourShot(latest?.id === shot.id ? latest : shot);
          },
          { milliseconds: 700 * shotSlowdown, settle: 2 }
        )
        .then(() => setTimeout(() => ticket === shotTicket && settleHourShot(), 700 * shotSlowdown));
    } else {
      hourShotEvidence.state = "moving";
      freeLook = null;
      shotMove = { from, to, shot, start: performance.now(), duration: SHOT_MOVE_SECONDS * 1000 * shotSlowdown };
      requestFrame();
    }
    return true;
  }
  // Full screen opens on the card's picture at the new size for a moment, then travels.
  function enterHourShot() {
    if (!hourShotWanted()) {
      if (!labEnabled && compositionReady && config && !visit && !walkMode?.active && currentHourShot())
        showHint("Your view stays. Back to Sirui, under Rooms, shows what he is doing now.", 5000);
      return;
    }
    const ticket = ++shotTicket;
    // Two frames at full size first, so the move begins from the settled card framing.
    requestAnimationFrame(() => requestAnimationFrame(() => ticket === shotTicket && showHourShot()));
  }
  // Leaving full screen returns the camera to the card's framing of the same place.
  function leaveHourShot() {
    shotTicket++;
    if (travel?.camera) return;
    const showing = showingHourShot();
    const from = currentView();
    shotMove = null;
    if (!showing) return;
    hourShotEvidence.state = "idle";
    captionView(routine.label);
    const room = routineRoom(config, routine);
    setRoom(room?.id ?? currentRoom, false);
    if (stillMotion()) return;
    shotMove = { from, to: null, shot: null, start: performance.now(), duration: SHOT_MOVE_SECONDS * 700 };
    requestFrame();
  }
  // The visitor's hand during the move: it stops where it is and the view is theirs.
  function interruptShotMove() {
    if (!shotMove?.shot) return;
    shotMove = null;
    shotTicket++;
    hourShotEvidence.state = "interrupted";
    const view = currentView();
    const { yaw: lookYaw, pitch: lookPitch } = lookAngles(view);
    freeLook = { position: camera.position.clone(), yaw: lookYaw, pitch: lookPitch, shownYaw: lookYaw, shownPitch: lookPitch, exactLens: true };
    desiredFov = view.fov;
    cameraMotion.stop();
  }
  // Stay with a departure until the walker reaches the floor. Hand the
  // picture back before the seated transfer, including the exterior at night.
  function followJourney() {
    // A pending tour still has no picture of its own. Keep following until
    // it actually starts. Only accepted camera inputs revoke followClock.
    if (!hourShotWanted(true)) {
      travel.camera = null;
      hourShotEvidence.state = "interrupted";
      syncVisitorNavigation();
      return;
    }
    const seconds = elapsed - travel.start - travel.journey.departureSeconds;
    if (seconds < 0) return;
    const view = seconds < travel.journey.walkingSeconds && travel.camera(seconds, aspect);
    if (!view) {
      travel.camera = null;
      setRoom(routine.room, false);
      captionView(routineStatus());
      if (!fullscreen.mode || !showHourShot()) hourShotEvidence.state = "idle";
      return;
    }
    if (!freeLook?.journey) {
      setRoom(routine.room, false);
      freeLook = { position: new THREE.Vector3(), exactLens: true, journey: true };
      cameraMotion.stop();
      syncVisitorNavigation();
      hourShotEvidence.state = "walking";
    }
    const angles = lookAngles(view);
    freeLook.position.fromArray(view.eye);
    freeLook.shownYaw = freeLook.yaw = angles.yaw;
    freeLook.shownPitch = freeLook.pitch = angles.pitch;
    desiredFov = view.fov;
    if (perspective.fov !== view.fov) {
      perspective.fov = view.fov;
      perspective.updateProjectionMatrix();
    }
  }
  // One frame of the move: the camera and the point it looks at, after the orbit and free look.
  function stepShotMove() {
    const t = Math.min(1, (performance.now() - shotMove.start) / shotMove.duration);
    // The screen can still be settling into its full size: aim for the shot of its present shape.
    const fresh = shotMove.shot && currentHourShot();
    // On the return to the card there is no named shot. The destination follows the orbit below.
    if (fresh && fresh.id === shotMove.shot.id && (fresh.shape !== shotMove.shot.shape || fresh.look !== shotMove.shot.look)) {
      shotMove.shot = fresh;
      shotMove.to = { eye: fresh.eye, target: fresh.target, fov: fresh.fov };
      hourShotEvidence.shape = fresh.shape;
    }
    const to = shotMove.to ?? { eye: orbitEye.toArray(), target: orbitAim.toArray(), fov: perspective.fov };
    const pose = sampleShotMove(shotMove.from, to, t);
    camera.position.fromArray(pose.eye);
    aim.fromArray(pose.target);
    if (shotMove.to && Math.abs(perspective.fov - pose.fov) > 1e-5) {
      perspective.fov = pose.fov;
      perspective.updateProjectionMatrix();
    }
    if (t < 1) return requestFrame();
    const { shot } = shotMove;
    shotMove = null;
    if (shot) {
      placeHourShot(shot);
      settleHourShot();
    }
  }

  // Walk mode's hooks (walk-controls.mjs). Starting a walk opts out of the clock's camera, like any
  // exploration; the walker's room drives what the orbit's room would (the cutaway, the bath's
  // steam and water, the sun's shadow square, the coast's reflections and planting).
  function enterWalk() {
    if (freeLook?.thermalView) leaveThermalView();
    freeLook = null;
    syncBedding();
    explore.explore();
    followClock = false;
    inertia.stop();
    stationLook = false;
    labFreeCamera = false;
    pointer = pinch = null;
    touches.clear();
    if (focused || animalFocus) clearFocus();
    showHint(null);
    syncVisitorNavigation();
  }
  function walkRoomChanged(id) {
    if (!id || id === currentRoom) return;
    currentRoom = id;
    if (!labEnabled && !visit && walkMode?.active && config.rooms.some((room) => room.id === id)) {
      container.dispatchEvent(new CustomEvent("coastal:threshold", { bubbles: true, detail: { look: printLook.look } }));
    }
    updateInstallations(undefined, undefined, { ease: true });
    container.dataset.room = id;
    container.dataset.deskView = id === "outside" ? "outside" : "room";
    fitSunShadow(true);
    if (id === "outside" && compositionReady) loadCoast();
    ui.querySelector("[data-world-view]").innerHTML =
      id === "outside" ? 'Back inside <span aria-hidden="true">↙</span>' : 'Look around <span aria-hidden="true">↗</span>';
    ui.querySelectorAll("[data-world-room]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.worldRoom === id)));
    syncVisitorNavigation();
    requestFrame();
  }
  // The orbit resumes from the walker's own view: its target a little ahead of the eyes and the
  // camera at the eyes, so the springs carry it from there to the room's framing.
  function leaveWalk({ eye, yaw: lookYaw, pitch: lookPitch, room }, { restore = true } = {}) {
    syncBedding();
    const lead = 1.2,
      ahead = [Math.sin(lookYaw) * Math.cos(lookPitch), Math.sin(lookPitch), Math.cos(lookYaw) * Math.cos(lookPitch)];
    target.set(eye[0] + ahead[0] * lead, eye[1] + ahead[1] * lead, eye[2] + ahead[2] * lead);
    desiredTarget.copy(target);
    radius = desiredRadius = lead;
    cameraYaw = yaw = lookYaw + Math.PI;
    cameraPitch = pitch = -lookPitch;
    armShown = armWanted = null;
    armDeficit = 0;
    cameraMotion.stop();
    if (!restore || !config) return;
    setRoom(room === "outside" || config.rooms.some((r) => r.id === room) ? room : routine?.room || "study");
  }
  function applyDetail() {
    const canvas = renderer.domElement,
      large = resolution?.profile === "fullscreen";
    // Detail follows the budgeted buffer before adaptation (2026-10-24): an adaptive step changed
    // MSAA, the sun's shadow map and the mirror's size with it, reallocating them mid-motion and
    // visibly switching edge quality; it now changes only the pixel count.
    const adapted = resolution?.evidence()?.factor || 1;
    const tier = qualitySettings();
    const next = detailFor({
      width: canvas.width / adapted,
      height: canvas.height / adapted,
      fullscreen: large,
      compact: compactTouch,
      maxTextureSize: renderer.capabilities.maxTextureSize,
      maxSamples: renderer.capabilities.maxSamples,
      tier,
    });
    if (pinnedSamples !== null) next.samples = Math.min(pinnedSamples, renderer.capabilities.maxSamples);
    next.anisotropy = Math.min(large ? tier.anisotropy.fullscreen : tier.anisotropy.embed, renderer.capabilities.getMaxAnisotropy());
    finish?.setDetail({ samples: next.samples, contactLongSide: next.contactLongSide });
    applyTierDetail();
    if (sun.shadow.mapSize.x !== next.shadowMapSize) {
      // three allocates the light's map again on its next shadow pass; the shadow cache follows the
      // new map (shadow-cache.mjs), and the texel snapping and biases follow the new texel.
      sun.shadow.mapSize.set(next.shadowMapSize, next.shadowMapSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      fitSunShadow(true);
    }
    setMirrorSize(...next.reflection);
    if (next.anisotropy !== detail?.anisotropy) {
      // Only the image textures (album sleeves, labels, the print, the gym board) have maps; the
      // floors, walls and terrain are shaded procedurally in realism.mjs.
      world.traverse((object) => {
        if (!object.isMesh) return;
        for (const material of [object.material].flat()) {
          const map = material?.map;
          if (!map || map.isRenderTargetTexture) continue;
          map.userData.baseAnisotropy ??= map.anisotropy;
          const wanted = Math.max(next.anisotropy, map.userData.baseAnisotropy);
          if (map.anisotropy !== wanted) {
            map.anisotropy = wanted;
            map.needsUpdate = true;
          }
        }
      });
    }
    detail = next;
  }
  // What a tier sets beyond the buffer's detail: the bathroom mirrors' size and the haze march.
  function applyTierDetail() {
    const tier = qualitySettings();
    interiorReflections?.setSize(tier.mirrorSize);
    finish?.haze?.setQuality({ steps: tier.hazeSteps, divisor: tier.hazeDivisor });
  }
  // High is offered only on a GPU with large textures, a device that does not report little memory,
  // and where the high tier's targets at this screen's full-screen size fit its memory budget.
  function highTierFits() {
    const { maxTextureSize, maxSamples } = renderer.capabilities;
    if (compactTouch || maxTextureSize < 8192 || (Number.isFinite(navigator.deviceMemory) && navigator.deviceMemory < 8)) return false;
    const high = QUALITY_TIERS.high,
      density = Math.min(globalThis.devicePixelRatio || 1, high.fullscreen.maxDensity),
      native = screen.width * screen.height * density * density,
      cap = Math.min(1, Math.sqrt(high.fullscreen.pixelBudget / Math.max(1, native))),
      width = screen.width * density * cap,
      height = screen.height * density * cap;
    const next = detailFor({ width, height, fullscreen: true, maxTextureSize, maxSamples, tier: high });
    const reserve = next.samples === 0 ? crownBudget : 0;
    return targetMemory({ width, height, ...next, mirrorSize: high.mirrorSize, reserveSceneCopy: true }) + reserve <= high.memoryBudget;
  }
  // A tier change reallocates the drawing buffer and what follows it, once and while the view rests.
  // The first frame drawn after it, and the interval to the next, are kept as what the change cost.
  // `afterFrame`: the governor decides at the end of a frame, so its resize waits for the next one.
  function applyQuality(tier, { afterFrame = false } = {}) {
    qualitySwitch = { tier, at: performance.now(), frame: frames, firstFrameMs: null, nextIntervalMs: null };
    resolution?.setTier(QUALITY_TIERS[tier]);
    if (afterFrame) resizeBeforeNextFrame();
    else resize();
  }
  function qualityMemory(reserveSceneCopy = false) {
    if (!renderer || !detail) return null;
    const { width, height } = renderer.domElement,
      pixels = width * height;
    const hazeDivisor = Math.max(2, (pixels > 1.4e6 ? 4 : pixels > 5e5 ? 3 : 2) + qualitySettings().hazeDivisor);
    return (
      (crown?.bytes ?? 0) +
      targetMemory({
        reserveSceneCopy,
        width,
        height,
        ...detail,
        shadowMapSize: sun.shadow.mapSize.x,
        mirrorSize: interiorReflections?.evidence().size ?? 256,
        hazeDivisor,
      })
    );
  }
  // The numbers ?perf=1 shows and copies (perf-overlay.mjs).
  function perfSummary() {
    if (rendererName === undefined && renderer) {
      const gl = renderer.getContext(),
        info = gl.getExtension("WEBGL_debug_renderer_info");
      rendererName = (info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || null;
    }
    const memory = qualityMemory();
    return {
      readyMs: firstFrameMilliseconds,
      stage: container.dataset.loadingStage || null,
      tier: quality?.tier ?? null,
      frameP50: frameTimings.length ? quantile("interval", 0.5) : null,
      frameP95: frameTimings.length ? quantile("interval", 0.95) : null,
      frameSamples: frameTimings.length,
      gpuMs: finish?.evidence.gpu.medianMs ?? null,
      buffer: renderer ? [renderer.domElement.width, renderer.domElement.height] : null,
      factor: resolution?.evidence()?.factor ?? 1,
      samples: detail?.samples ?? null,
      shadowMap: sun.shadow.mapSize.x,
      memoryMB: memory === null ? null : Math.round(memory / 2 ** 20),
      programs: renderer?.info.programs?.length ?? null,
      draws: renderer?.info.render.calls ?? null,
      view: currentRoom,
      dpr: globalThis.devicePixelRatio || 1,
      cores: navigator.hardwareConcurrency ?? null,
      parallelCompile: renderer ? renderer.extensions.has("KHR_parallel_shader_compile") : null,
      renderer: rendererName ?? null,
    };
  }
  async function showPerfOverlay() {
    const { createPerfOverlay } = await import("./perf-overlay.mjs");
    if (disposed) return;
    perfOverlay = createPerfOverlay(stage, perfSummary, { anchor: container });
    cleanup.push(() => perfOverlay?.dispose());
  }

  function cancelFrame() {
    roofLift.settle();
    sceneFoley.setActive(false);
    cameraMotion.stop();
    inertia.stop();
    characterPerformance?.restore();
    characterPerformance?.update(0, { active: false, clip: container.dataset.animation });
    if (frame) cancelAnimationFrame(frame);
    clearTimeout(coastFrame);
    coastFrame = frame = 0;
    lastFrame = 0;
  }
  const visitBlocks = [];
  const visitDoorBox = new THREE.Box3();

  const visitReady = () => Boolean(cameraField?.ready && visitFields.every((field) => field.ready));

  function visitClearance() {
    return createVisitorClearance({
      grid: cameraField?.grid,
      regions: visitFields.map((field) => field.grid),
      terrain: config.cameraCollision,
      waterAt: pacific?.waterAt,
      seabedAt: pacific?.seabedAt,
      blockers: () => visitBlocks,
    });
  }

  function refreshVisitBlocks() {
    visitBlocks.length = 0;
    for (const leaf of [
      ...facadeDoors.map((door) => door.object),
      ...(estateDoors?.objects ?? []),
      ...(libraryLadder?.objects ?? []),
      ...(cliffLift?.gateObjects ?? []),
    ]) {
      if (!leaf?.visible) continue;
      visitDoorBox.setFromObject(leaf);
      if (!visitDoorBox.isEmpty()) visitBlocks.push({ min: visitDoorBox.min.toArray(), max: visitDoorBox.max.toArray() });
    }
  }

  const filmScore = labEnabled ? null : createFilmScoreCue((detail) => document.dispatchEvent(new CustomEvent("coastal:score", { detail })));
  let pendingVisit = null;
  let visitCoastPrepared = false;
  function holdingVisitFrame() {
    return pendingVisit && pendingVisit.mode === fullscreen.mode && !visitCoastPrepared;
  }
  function cancelPendingVisit() {
    if (!pendingVisit) return;
    pendingVisit = null;
    syncVisit({ ready: visitReady() });
    showHint(null);
    requestFrame();
  }
  function startVisit(kind) {
    if (freeLook?.thermalView) leaveThermalView();
    if (visit || !visitReady() || !compositionReady || !["film", "boat"].includes(kind) || walkMode?.evidence().inputSuspended || cliffLift?.boarded)
      return false;
    if (!walkDetailReady() || !visitCoastPrepared) {
      if (!pendingVisit) {
        const request = { kind, mode: fullscreen.mode };
        pendingVisit = request;
        // The entrance frame already hides incoming detail. Finish any
        // reveals waiting for a draw before awaiting those same models.
        if (holdingVisitFrame()) sceneDissolve?.finishReveals();
        syncVisit({ ready: false, pending: kind });
        // A visitor can start the film while the entrance is already marked
        // outside. Prepare the coast here so it is present at the first note.
        // The drawn looks its shots cut to (print-look.mjs LOOK_CODE) are fetched with the coast.
        const { shots, boat } = visitorRailShots(config),
          looks = new Set([...shots, ...boat].map((shot) => shot.look));
        Promise.all([loadWalkDetail(), loadCoast({ surveyBeforeReveal: true }), ...[...looks].map((look) => printLook.loadDrawing(look))])
          .then(() => {
            visitCoastPrepared = true;
            requestFrame();
          })
          .catch(() => {
            if (pendingVisit !== request) return;
            pendingVisit = null;
            showHint("This route could not finish loading. Try again.", 4000);
            requestFrame();
          });
        requestFrame();
      }
      return true;
    }
    const itinerary = visitorRailShots(config);
    const shots = (kind === "boat" ? itinerary.boat : itinerary.shots).filter((shot) => !shot.lift || cliffLift?.filmAvailable);
    refreshVisitBlocks();
    const program = compileVisitorRail(shots, itinerary.landmarks, visitClearance());
    const player = createVisitorRailPlayer(program, visitClearance(), { reduced, film: kind === "film" });
    if (!player.pose) {
      showHint("This route is unavailable right now.", 4000);
      return false;
    }
    visit = {
      kind,
      program,
      player,
      startLook: printLook.look,
      lookOverride: false,
      saved: {
        room: currentRoom,
        followClock,
        journey: Boolean(travel?.camera && followClock),
        freeLook,
        labFreeCamera,
        stationLook,
        armShown,
        armWanted,
        armDeficit,
        target: target.clone(),
        desiredTarget: desiredTarget.clone(),
        yaw,
        pitch,
        radius,
        desiredRadius,
        desiredFov,
        cameraYaw,
        cameraPitch,
        fov: perspective.fov,
        cameraPoint: camera.position.clone(),
        cameraView: camera.quaternion.clone(),
      },
    };
    followClock = false;
    stationLook = labFreeCamera = false;
    inertia.stop();
    cameraMotion.stop();
    pointer = pinch = null;
    touches.clear();
    walkMode?.suspendInput(true);
    sceneFoley.resetWalk();
    stage.classList.add("is-world-visit");
    ui.querySelector("[data-world-places]").open = false;
    showHint(null);
    syncVisit({ ready: true, state: player.state, pose: player.pose });
    requestFrame();
    return true;
  }

  function visitFrame(pose) {
    return visit.kind === "film" ? frameFilmShot(pose, aspect, printLook.look, reduced) : pose;
  }
  function stopVisit({ keepView = false, focus: returnFocus = true } = {}) {
    if (!visit) return false;
    const { saved, player, startLook, lookOverride, kind } = visit;
    const pose = visitFrame(player.pose);
    if (kind === "film") filmScore?.stop(printLook.look);
    visit = null;
    visitPreview = null;
    sceneFoley.resetWalk();
    cliffLift?.releaseFilm();
    stage.classList.remove("is-world-visit");
    walkMode?.suspendInput(false);
    followClock = saved.followClock;
    // The look shown before the film: its code was here then. If not (a failed fetch), the change
    // goes through chooseDrawing, which keeps the film's look until the code lands.
    if (!lookOverride && printLook.look !== startLook) {
      if (printLook.ready(startLook)) printLook.setLook(startLook);
      else chooseDrawing(startLook);
    }
    showLook();
    walkRoomChanged(saved.room);
    updateRoutine(true);
    // A film may outlast the entire walk. Keep the fresh clock composition
    // instead of restoring an empty passage from the start of the film.
    if (!saved.journey) {
      ({
        freeLook,
        labFreeCamera,
        stationLook,
        yaw,
        pitch,
        radius,
        desiredRadius,
        desiredFov,
        cameraYaw,
        cameraPitch,
        armShown,
        armWanted,
        armDeficit,
      } = saved);
      target.copy(saved.target);
      desiredTarget.copy(saved.desiredTarget);
      camera.position.copy(saved.cameraPoint);
      camera.quaternion.copy(saved.cameraView);
      perspective.fov = saved.fov;
      perspective.updateProjectionMatrix();
    }
    cameraMotion.stop();
    refreshVisitBlocks();
    if (keepView && pose?.lift === null && !visitClearance()(pose.eye, pose.kind, true)) {
      if (walkMode?.active) walkMode.exit({ restore: false });
      followClock = false;
      explore.explore();
      walkRoomChanged(pose.room);
      const [dx, dy, dz] = pose.target.map((value, i) => value - pose.eye[i]);
      const distance = Math.hypot(dx, dy, dz);
      const lookYaw = Math.atan2(dx, dz);
      const lookPitch = Math.asin(dy / distance);
      freeLook = { position: new THREE.Vector3(...pose.eye), yaw: lookYaw, pitch: lookPitch, shownYaw: lookYaw, shownPitch: lookPitch };
      target.fromArray(pose.target);
      desiredTarget.copy(target);
      desiredFov = pose.fov;
      perspective.fov = fullscreen.mode ? portraitFov(pose.fov, aspect) : pose.fov;
      perspective.updateProjectionMatrix();
      camera.position.fromArray(pose.eye);
      camera.lookAt(target);
      cameraYaw = yaw = lookYaw + Math.PI;
      cameraPitch = pitch = -lookPitch;
      radius = desiredRadius = distance;
      stationLook = labFreeCamera = false;
      armShown = armWanted = null;
      armDeficit = 0;
    } else refreshHourShot();
    syncVisit({ ready: visitReady() });
    syncVisitorNavigation();
    if (returnFocus) renderer.domElement.focus({ preventScroll: true });
    requestFrame();
    return true;
  }

  function updateVisit(delta) {
    if (pendingVisit && fullscreen.mode !== pendingVisit.mode) pendingVisit = null;
    if (pendingVisit && visitCoastPrepared && walkDetailReady() && visitReady()) {
      const { kind } = pendingVisit;
      pendingVisit = null;
      startVisit(kind);
    }
    if (!visit) {
      syncVisit({ ready: visitReady(), pending: pendingVisit?.kind });
      return null;
    }
    refreshVisitBlocks();
    const { player, lookOverride, kind } = visit;
    player.reduce(reduced);
    const pose = player.tick(paused ? 0 : delta, kind === "film" ? prepareArrivalDoor : undefined);
    if (pose.lift !== null) cliffLift?.stageFilm(pose.lift);
    else cliffLift?.releaseFilm();
    if (currentRoom !== pose.room) walkRoomChanged(pose.room);
    if (visitPreview?.minute !== pose.minute || visitPreview?.activity !== pose.activity) {
      visitPreview = { minute: pose.minute, activity: pose.activity };
      updateRoutine(false, true);
    }
    if (kind === "film" && !lookOverride) {
      const drawn = pose.look ?? "realistic";
      // A shot's look shows only once its code is here (the film's preparation fetches it); until
      // then the previous shot's look holds, and a failed fetch is retried after a few seconds.
      if (printLook.look !== drawn) {
        if (printLook.ready(drawn)) {
          printLook.setLook(drawn);
          showLook();
        } else if (!filmLookWait.has(drawn)) {
          filmLookWait.add(drawn);
          printLook.loadDrawing(drawn).then(
            () => filmLookWait.delete(drawn),
            () => setTimeout(() => filmLookWait.delete(drawn), 3000)
          );
        }
      }
    }
    const state = player.state;
    if (kind === "film") filmScore?.update(printLook.look, !reduced && !paused && !state.paused, state);
    syncVisit({ ready: true, state, pose });
    return pose;
  }

  function requestFrame() {
    // Resizing, routine changes and streamed models can request a frame during
    // initialization. Compiling an incomplete house blocks room/avatar decode
    // and then compiles again when they arrive. Draw the composed view first.
    if (!compositionReady) return;
    if (config && !visit) {
      const envelope = cameraEnvelope(),
        orbit = constrainOrbit({ yaw, pitch, radius: desiredRadius }, envelope);
      yaw = orbit.yaw;
      pitch = orbit.pitch;
      // Retain the visitor's zoom request while a narrow room angle dollies
      // inward. Returning to the open angle then restores that requested zoom.
      desiredRadius = envelope?.clearance ? clamp(desiredRadius, ...envelope.radius) : orbit.radius;
    }
    if (!frame && renderer && visible && inViewport && !document.hidden && !disposed) frame = requestAnimationFrame(render);
  }

  // What the thermal look's heat field reads: the routine (for what was on and who sat where),
  // the figure, the lamp registries and the walls (the camera's collision field, and the regional
  // ones of the visitor's film, which alone reach the stair hall).
  function heatContext() {
    return {
      config,
      routine,
      actor,
      installations: lightInstallations,
      grid: cameraField?.grid,
      grids: visitFields.map((field) => field.grid),
      visit: currentRoom,
      floor: config?.rooms.find((room) => room.id === currentRoom)?.floor ?? 0,
      quality: quality?.tier ?? "standard",
    };
  }

  function fitTeaGarden() {
    // The tea garden as painted (W19): a turned tea set in place of the house file's three cylinders
    // (tea-set.mjs), a round paper shade, gravel raked around a stone and a potted maple.
    // The kitchen model carries the garden. Fit the pieces once per model.
    const kitchenRoom = rooms.get("kitchen");
    if (kitchenRoom && kitchenRoom !== teaSetRoom) {
      if (!teaSetRoom) cleanup.push(() => teaSet?.forEach((piece) => piece?.dispose()));
      teaSet?.forEach((piece) => piece?.dispose());
      teaSetRoom = kitchenRoom;
      teaSet = [
        createTeaSet({ room: kitchenRoom, material }),
        createTeaLantern({ room: kitchenRoom, material }),
        createRakedGravel({ room: kitchenRoom, material }),
        createGardenMaple({ room: kitchenRoom, material }),
      ];
    }
  }

  function render(now) {
    frame = 0;
    if (!visible || !inViewport || disposed || document.hidden) return;
    // A queued frame can run after the driver stops but before the
    // webglcontextlost event returns the visitor to the desk.
    if (renderer.getContext().isContextLost()) return;
    // Hold the last complete entrance frame while the coast and its shaders arrive. Drawing
    // half-attached rooms in the sea mirror would synchronously link their unfinished programs.
    // Readiness, cancellation and a fullscreen change each request a frame of their own.
    if (holdingVisitFrame()) {
      lastFrame = 0;
      return;
    }
    const submitStart = performance.now(),
      consecutive = lastFrame > 0;
    // Routes, clips, and water are sampled in time; capping their clock makes
    // every journey run in slow motion on a software renderer. Pause, reduced
    // motion, and visibility recovery reset lastFrame before animation resumes.
    const delta = lastFrame ? Math.max((now - lastFrame) / 1000, 0) : 1 / 60;
    const frameDelta = Math.min(delta, 1);
    lastFrame = now;
    const priorArrival = visit?.player.pose?.shot === "arrival" ? visit.player.pose : null;
    const arrivalTime = priorArrival ? visit.player.state.seconds : 0;
    arrivalDoorSeconds = 0;
    approachingRailDoor.active = false;
    const railPose = updateVisit(delta);
    if (resizePending) resize({ redraw: false });
    const tourPose = railPose && visitFrame(railPose);
    const moving = !reduced && !paused && (!tourPose || !visit.player.state.paused);
    sceneFoley.setActive(moving && document.documentElement.dataset.sound === "on");
    if (priorArrival && tourPose?.shot === "arrival" && moving && sceneFoley.active) {
      const [x, y, z] = tourPose.eye;
      sceneFoley.walk({
        x,
        z,
        foot: y - (config.entrance?.straightDescent ? FILM_STAIR_EYE : WALK.eyeHeight),
        moved: Math.hypot(...priorArrival.eye.map((n, i) => n - tourPose.eye[i])),
        dt: visit.player.state.seconds - arrivalTime,
        grounded: true,
        wet: false,
        depth: 0,
        material: "stone",
      });
    }
    if (!moving && resolution?.restore()) resize();
    if (moving) elapsed += delta;
    if (moving) seatHeat.step(delta);
    if (heatSwing) {
      heatSwing.root.visible = printLook.look === "thermal" && freeLook?.thermalView === "swing";
      if (heatSwing.root.visible && moving) heatSwing.update(frameDelta);
    }
    physicalTime.value = elapsed;
    stepWind(moving);
    coastalWind?.update(elapsed, { reduced, coast: coastWind });
    // Camera settling follows elapsed time, including on software renderers.
    // Pausing leaves a composed still instead of an unfinished camera journey.
    const stillCamera = reduced || paused;
    if (animalFocus) {
      const current = pacific.neighbour(animalFocus.id);
      if (current) desiredTarget.fromArray(current.worldCenter);
    }
    // A released flick coasts, through the same envelope cushions, collision steering and pan
    // bounds as the drag that started it; an axis that meets a limit stops.
    if (inertia.active) {
      if (stillCamera || pointer || pinch) inertia.stop();
      else {
        const moved = inertia.step(frameDelta);
        if (moved.yaw || moved.pitch) {
          const result = orbitBy(moved.yaw || 0, moved.pitch || 0);
          if (result.stoppedYaw) inertia.stop("yaw");
          if (result.stoppedPitch) inertia.stop("pitch");
        }
        if (moved.x || moved.z) {
          const result = panWorld(moved.x || 0, moved.z || 0);
          if (result.stopped) {
            inertia.stop("x");
            inertia.stop("z");
          }
        }
        const orbit = constrainOrbit({ yaw, pitch, radius: desiredRadius }, cameraEnvelope());
        yaw = orbit.yaw;
        pitch = orbit.pitch;
      }
    }
    if (travel?.camera) followJourney();
    if (stationLook) followStation();
    if (routine?.sequence === "coffee" || breakfastZ !== null) followBreakfast();
    for (const axis of ["x", "y", "z"]) target[axis] = cameraMotion.step(axis, target[axis], desiredTarget[axis], frameDelta, stillCamera);
    radius = cameraMotion.step("radius", radius, desiredRadius, frameDelta, stillCamera);
    // A portrait screen in full screen keeps the authored horizontal coverage; page embeds keep the lens.
    const lens = freeLook ? { max: freeLook.portrait?.maxFov } : framedRoom?.id === currentRoom ? framedRoom.view.portrait : undefined;
    const framedFov = fullscreen.mode && !freeLook?.exactLens ? portraitFov(desiredFov, aspect, lens) : desiredFov;
    const fov = cameraMotion.step("fov", perspective.fov, framedFov, frameDelta, stillCamera);
    // A composed still reaches the exact lens, including a residual smaller
    // than the live camera's projection-update threshold.
    if (fov !== perspective.fov && (reduced || paused || Math.abs(fov - perspective.fov) > 0.00001)) {
      perspective.fov = fov;
      perspective.updateProjectionMatrix();
    }
    const yawDelta = Math.atan2(Math.sin(yaw - cameraYaw), Math.cos(yaw - cameraYaw));
    cameraYaw = cameraMotion.step("yaw", cameraYaw, cameraYaw + yawDelta, frameDelta, stillCamera, 20);
    cameraPitch = cameraMotion.step("pitch", cameraPitch, pitch, frameDelta, stillCamera, 20);
    // Roll first so even a reduced-motion jump cannot put a rail through the
    // lens for one frame. In Walk the ladder waits for the visitor's new pose.
    const rollBeforeOrbit = currentRoom === "study" && armActive();
    if (rollBeforeOrbit && libraryLadder?.update(frameDelta, { walk: null, reduced, paused })) studyArm?.moved();
    const safeOrbit = constrainOrbit({ yaw: cameraYaw, pitch: cameraPitch, radius }, cameraEnvelope(cameraYaw, cameraPitch));
    if (safeOrbit.yaw !== cameraYaw) cameraMotion.stop("yaw");
    if (safeOrbit.pitch !== cameraPitch) cameraMotion.stop("pitch");
    if (safeOrbit.radius !== radius) cameraMotion.stop("radius");
    cameraYaw = safeOrbit.yaw;
    cameraPitch = safeOrbit.pitch;
    radius = safeOrbit.radius;
    // The spring arm keeps the camera on the target's side of walls, slabs, screens, furniture and
    // rock. It shortens quickly and lengthens gently, and never passes the hard limit, so the near
    // plane stays out of every blocking surface even mid-motion.
    if (armActive()) {
      target.toArray(targetPoint);
      const liveLimit = studyLimit(targetPoint, cameraYaw, cameraPitch, radius);
      armWanted = armFor(targetPoint, cameraYaw, cameraPitch, radius, liveLimit);
      const hard = hardArm(
        cameraField?.grid,
        config.cameraCollision,
        targetPoint,
        cameraYaw,
        cameraPitch,
        radius,
        cameraField?.footprint,
        currentRoom === "overview"
      );
      // Smooth the shortfall against the orbit radius, not the length itself, so an unobstructed
      // zoom is exactly as quick as before.
      const wanted = radius - armWanted;
      if (armShown === null || stillCamera) {
        armDeficit = wanted;
        cameraMotion.stop("arm");
      } else armDeficit = cameraMotion.step("arm", armDeficit, wanted, frameDelta, false, wanted > armDeficit ? 24 : 9);
      armShown = Math.max(0, Math.min(radius - Math.max(0, armDeficit), hard, liveLimit + 0.1));
    } else {
      armDeficit = 0;
      armShown = armWanted = null;
      cameraMotion.stop("arm");
    }
    const distance = cameraDistance(),
      direction = ORBIT_DIRECTION(cameraYaw, cameraPitch);
    camera.position.set(target.x + direction[0] * distance, target.y + direction[1] * distance, target.z + direction[2] * distance);
    aim.copy(target);
    let groundClearance = Infinity;
    if (currentRoom === "outside" && !animalFocus && !labFreeCamera) {
      // Keep the eye above the physical coast while retaining the selected
      // architectural focus. Lifting the aim with the eye sends a low orbit
      // into empty sky when the hillside raises the camera by many metres.
      // Before the full survey is bound, the mainland still has priority
      // inside its footprint. A low orbit beyond it must clear the new hills
      // as soon as they are drawn, even with the download stalled.
      const { x, z } = camera.position;
      let floor = SEA_LEVEL;
      if (coastFloor && (x < -36 || x >= 74 || z >= 32)) {
        const grid = config.hinterland.cameraGrid;
        // The final mainland column was exported as water. Keep the camera
        // over the adjacent surveyed rock as it crosses the join.
        const seam = x >= 74 && x <= 78 && z <= 32;
        floor = cameraTerrainHeight(seam ? 78 : x, z, grid, SEA_LEVEL);
        if (seam || x <= -128 || x >= 176 || z >= 106 || z <= -42) floor = Math.max(floor, coastFloor(x, z));
      }
      const ground = cameraTerrainHeight(x, z, config.cameraCollision, floor);
      outsideLift = Math.max(0, ground + outsideClearance(radius, config.cameraCollision?.clearance) - camera.position.y);
      camera.position.y += outsideLift;
      groundClearance = camera.position.y - ground;
    } else outsideLift = 0;
    // The gallery rail is inside the carved home. A mainland height field
    // would lift its inspection camera onto the cliff and into the sandstone.
    // A selected animal may stand below the terrace. The real geometry arm already
    // keeps that camera clear; projecting it onto the cliff's height field would
    // lift a valid under-deck view into a pier or the pool's underside.
    if (!(animalFocus && cameraField?.ready))
      keepCameraClear(camera.position, config, animalFocus?.id === "balcony-gull-0" ? "study" : currentRoom, {
        walls: !(armActive() && cameraField?.ready),
      });
    orbitEye.copy(camera.position);
    orbitAim.copy(aim);
    if (freeLook && !walkMode?.active) {
      freeLook.shownYaw = cameraMotion.step("look-yaw", freeLook.shownYaw, freeLook.yaw, frameDelta, stillCamera, 20);
      freeLook.shownPitch = cameraMotion.step("look-pitch", freeLook.shownPitch, freeLook.pitch, frameDelta, stillCamera, 20);
      camera.position.copy(freeLook.position);
      const direction = ORBIT_DIRECTION(freeLook.shownYaw, freeLook.shownPitch);
      aim.set(camera.position.x + direction[0], camera.position.y + direction[1], camera.position.z + direction[2]);
    }
    // Walking puts the camera at the visitor's eyes (walk-controls.mjs). The orbit above keeps
    // settling unseen, so leaving the walk resumes from wherever its springs are.
    cliffLift?.update(frameDelta);
    const walking = Boolean(walkMode?.active && !tourPose);
    if (walking) {
      walkMode.frame(frameDelta);
      groundClearance = Infinity;
    }
    syncCliffLiftControl();
    const walkPose = walking ? walkMode.pose() : null;
    const place = walkingPlace(walkPose);
    if (walkPlace !== place || walkCaption !== walkingCaption(walkPose, place)) syncVisitorNavigation(walkPose, place);
    if (walking && walkPose) {
      // Native eyes sit slightly forward of the neck-root. Keep the optical origin within
      // the existing capsule; frame() resets it each draw so this offset cannot accumulate.
      const eyeForward = Math.min(0.14, Math.max(0, walkPresence?.opticalForwardOffset || 0));
      camera.position.x += Math.sin(walkPose.yaw) * eyeForward;
      camera.position.z += Math.cos(walkPose.yaw) * eyeForward;
    }
    // Far coast views: haze, clip planes and the sky dome follow the zoom (camera.mjs farView).
    if (tourPose) {
      camera.position.fromArray(tourPose.eye);
      aim.fromArray(tourPose.target);
      const railFov = fullscreen.mode ? portraitFov(tourPose.fov, aspect) : tourPose.fov;
      if (railFov !== perspective.fov) {
        perspective.fov = railFov;
        perspective.updateProjectionMatrix();
      }
    }
    if (shotMove && !tourPose && !walking) stepShotMove();
    const exteriorRange = tourPose ? camera.position.distanceTo(aim) : !walking && currentRoom === "outside" && !animalFocus ? radius : 0;
    const far = farView(exteriorRange, tourPose ? Infinity : groundClearance);
    if (perspective.near !== far.near || perspective.far !== far.far) {
      perspective.near = far.near;
      perspective.far = far.far;
      perspective.updateProjectionMatrix();
    }
    if (scene.fog) {
      scene.fog.near = far.fogNear;
      scene.fog.far = far.fogFar;
    }
    pacific?.followCamera?.(camera.position, far.far * 0.85);
    if (camera.isOrthographicCamera) {
      const half = tourPose ? camera.position.distanceTo(aim) * Math.tan((perspective.fov * Math.PI) / 360) : radius * Math.tan((38 * Math.PI) / 360);
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
    }
    if (!walking) camera.lookAt(aim);
    syncCutaway(frameDelta, !moving);
    poolStroke?.restore();
    characterPerformance?.restore();
    if (liftActive && moving) {
      liftRig?.release();
      liftActive = false;
    }
    let faceDelta = delta;
    if (moving && mixer) {
      travel?.stride?.restore();
      faceDelta = advanceCharacterMixer(mixer, elapsed, delta, style === "illustrated" || printLook.enabled, printLook.look);
    }
    if (travel && moving) {
      const t = clamp((elapsed - travel.start) / travel.duration, 0, 1);
      const sample = travel.journey ? travel.journey.pose(elapsed - travel.start) : sampleRoute(travel.route, t);
      actor.position.fromArray(sample.position);
      if (sample.transfer) {
        actor.rotation.y = sample.facing;
        poseTransfer(sample);
      } else {
        if (travel.journey) playClip("walk", sample.walkingSpeed);
        actor.rotation.y +=
          Math.atan2(Math.sin(sample.facing - actor.rotation.y), Math.cos(sample.facing - actor.rotation.y)) * Math.min(1, delta * 12);
        if (travel.journey && avatarContacts && travel.stride === undefined) {
          travel.stride = createRoomStride(actor, avatarContacts.lounge.legs, travel.route, actions.get("walk")?.getClip().duration);
        }
        if (!travel.stride?.apply(sample)) footContacts?.(sample.onStairs);
      }
      travel.phase = sample.phase;
      container.dataset.activityPhase = sample.phase || "walking to the next room";
      if (t === 1) {
        travel.stride?.restore();
        actor.position.copy(travel.goal);
        actor.rotation.y = travel.facing;
        const resumeStudy = travel.resumeStudy;
        travel = null;
        playClip(routine.clip);
        // Starting the destination action restores its bindings before the
        // next animation tick. Evaluate now so that frame never shows the
        // standing bind pose under the sleeper's newly selected duvet.
        mixer.update(0);
        propFor(routine.prop);
        sequenceStart = elapsed;
        if (resumeStudy) resumeRoutine();
      }
    }
    let liftThisFrame = false;
    let holdingHandle = false;
    let panFrame = null;
    fitTeaGarden();
    // The gym's bars, dumbbells and board exist whenever its room is loaded.
    if (!gymProps && config?.equipment?.gym && rooms.get("gym")) {
      gymProps = createGymProps({ room: rooms.get("gym"), world, gym: config.equipment.gym, training: config.training, material, screen: gymScreen });
      cardioStations = createCardioStations(rooms.get("gym"), {
        onContact(name, strength, position) {
          if (!sceneFoley.active || currentRoom !== "gym") return;
          const distance = camera.position.distanceTo(position);
          const proximity = Math.max(0, 1 - distance / 8);
          if (proximity > 0) sceneFoley.contact(name, strength * proximity);
        },
      });
      syncVisitorNavigation();
      cleanup.push(() => gymProps?.dispose());
      refreshTrainingScreen();
    }
    const station = cardioStations?.update(
      actor && liftRig && !travel && routine?.sequence === "cardio" ? routine.id : null,
      elapsed - sequenceStart,
      frameDelta,
      { moving, reduced, avatar: avatarId }
    );
    if (station) {
      actor.position.copy(station.origin);
      actor.rotation.y = station.facing;
      actor.updateMatrixWorld(true);
      if (moving || reduced || !liftActive || sequencePose?.station !== routine.id) cardioStations.observeContact(liftRig.applyStation(station));
      liftActive = liftThisFrame = true;
      sequencePose = { phase: station.phase, clip: "workout", station: routine.id };
      container.dataset.activityPhase = station.phase;
    } else if (actor && !travel && poolVisit && routine?.sequence === "pool") {
      if (moving || reduced || !sequencePose) {
        sequencePose = poolVisit.pose(elapsed - sequenceStart, { reduced });
        const pose = sequencePose;
        playClip(pose.clip, pose.walkingSpeed);
        actor.position.fromArray(pose.position);
        if (moving)
          actor.rotation.y +=
            Math.atan2(Math.sin(pose.facing - actor.rotation.y), Math.cos(pose.facing - actor.rotation.y)) * (1 - Math.exp(-delta * 6));
        else actor.rotation.y = pose.facing;
        poolFootContacts?.(pose.onStairs);
        container.dataset.activityPhase = pose.phase;
      }
    } else if (actor && !travel && routine?.sequence === "session" && routine.training?.plan && config.equipment?.gym) {
      const info = trainingSession();
      if (info?.state) {
        // Paused, the last pose holds; a reduced-motion still shows the start of the current lift.
        // Paused, the frame freezes as it was (the pose, the turn in progress, the props); a
        // reduced-motion still, or a pose composed while paused, faces exactly and sets the props.
        const compose = moving || reduced || !sequencePose?.bars;
        if (compose) sequencePose = sessionPose(info, config.equipment.gym);
        const pose = sequencePose;
        playClip(pose.clip);
        actor.position.fromArray(pose.position);
        const turn = Math.atan2(Math.sin(pose.facing - actor.rotation.y), Math.cos(pose.facing - actor.rotation.y));
        if (moving) actor.rotation.y += turn * (1 - Math.exp(-delta * 8));
        else if (compose) actor.rotation.y += turn;
        actor.updateMatrixWorld(true);
        let rig = null;
        // Paused, the bones already hold this pose; solving again would only add rounding noise.
        if (pose.lift && liftRig) {
          if (compose) {
            if (pose.lift.name === "pan-raise" && !sequencePose.panGrip) sequencePose.panGrip = furniture?.grip("gym-pan");
            rig = liftRig.apply(
              pose.lift.name,
              reduced ? 0 : pose.lift.u,
              pose.lift.name === "pan-raise" && sequencePose.panGrip ? { ...pose.lift.ctx, grip: sequencePose.panGrip } : pose.lift.ctx,
              pose.lift.weight
            );
          }
          if (pose.pan && rig?.hands?.R) panFrame = { target: rig.hands.R.toArray(), yaw: actor.rotation.y + Math.PI, tilt: rig.panTilt || 0 };
          liftActive = liftThisFrame = true;
        }
        if (propFor && selectedProp) propFor(null);
        if (compose) gymProps?.update(walking ? null : pose, walking ? null : rig, frameDelta, moving);
        refreshTrainingScreen(info);
        container.dataset.activityPhase = pose.phase;
      }
    } else if (actor && !travel && routine?.sequence && moving) {
      const room = config.rooms.find((r) => r.id === routine.room);
      sequencePose = activityPose(routine.sequence, elapsed - sequenceStart, config.equipment, room);
      if (sequencePose) {
        const pose = sequencePose;
        playClip(pose.clip);
        actor.position.fromArray(pose.position);
        actor.rotation.y +=
          Math.atan2(Math.sin(pose.facing - actor.rotation.y), Math.cos(pose.facing - actor.rotation.y)) * (1 - Math.exp(-delta * 8));
        if ((selectedProp?.userData.kind || null) !== (pose.prop || null)) propFor(pose.prop || null);
        const carrying = pose.cup && pose.clip === "walk";
        if (!walking && (carrying || pose.cupLift != null)) {
          holdingHandle = dining?.carryCoffee(actor, pose.cupLift ?? 1, cupTarget, cupRotation);
        }
        if (!holdingHandle) {
          let contacts = pose.hands;
          if (carrying) {
            const grip = new THREE.Vector3(0.16, 0.91, 0.3).applyQuaternion(actor.quaternion).add(actor.position);
            contacts = [null, grip.toArray()];
          }
          handContacts?.solve(resolveWristTargets(contacts, pose.clip, activeGripOffsets, actor.rotation.y), pose.contactBlend ?? 1);
        }
        container.dataset.activityPhase = pose.phase;
      }
    } else if (!paused || reduced || !actor || travel || !routine?.sequence) sequencePose = null;
    if (!paused || reduced || !sequencePose?.pan || walking)
      furniture?.hold("gym-pan", walking ? null : panFrame?.target, panFrame?.yaw, panFrame?.tilt);
    if (liftActive && !liftThisFrame) {
      liftRig?.release();
      liftActive = false;
      if (!moving) mixer?.update(0);
    }
    if (gymProps && routine?.sequence !== "session") gymProps.update(null, null, frameDelta, moving);
    if (container.dataset.animation === "sleep" || covers.size) breatheBedding(moving, delta);
    // A meal or drink at its setting: the hands, lean and bites after the clip (dining.mjs).
    const meal = dining?.pose({
      routine,
      actor,
      sequencePose,
      seconds: elapsed - sequenceStart,
      moving,
      reduced,
      paused,
      walking,
      travel: Boolean(travel),
      hands: handContacts,
    });
    if (meal?.phase) container.dataset.activityPhase = meal.phase;
    // Reapply contact locks and pause resets even during a held drawing.
    characterPerformance?.update(faceDelta, {
      active: moving && !travel,
      look: printLook.look,
      clip: liftThisFrame ? "workout" : meal?.protectHead ? "drink" : container.dataset.animation,
    });
    const holdActivityProps = paused && !reduced && Boolean(sequencePose);
    let cupCreated = false;
    // Move the authored cup itself; there is never a second coffee cup in a hand.
    if (!coffeeCup && coffeePieces.length && config?.equipment?.coffee) {
      coffeeCup = new THREE.Group();
      cupCreated = true;
      coffeeCup.position.fromArray(config.equipment.coffee.cup);
      world.add(coffeeCup);
      world.updateMatrixWorld(true);
      coffeePieces.forEach((piece) => coffeeCup.attach(piece));
      coffeePieces.length = 0;
    }
    if (coffeeCup && (!holdActivityProps || cupCreated || walking)) {
      if (holdingHandle) {
        coffeeCup.position.copy(cupTarget);
        coffeeCup.quaternion.copy(cupRotation);
      } else {
        const coffee = config.equipment.coffee;
        cupTarget.fromArray(coffee.cup);
        if (sequencePose?.cup && !walking) coffeeHand?.getWorldPosition(cupTarget);
        if (moving) coffeeCup.position.lerp(cupTarget, 1 - Math.exp(-frameDelta * 16));
        else coffeeCup.position.copy(cupTarget);
        coffeeCup.rotation.set(0, coffee.facing - Math.PI / 2, 0);
      }
    }
    dining?.props({ cup: coffeeCup, moving, frameDelta });
    if (vinyl || barLabel) {
      if (moving) recordMotion.advance(delta);
      else if (reduced) recordMotion.compose();
      const pose = recordMotion.evidence();
      if (houseRecord.advance(pose)) callbacks.toggleSpin?.();
      transferVinylRecord(pose);
      if (vinyl) vinyl.rotation.y = pose.angle;
      if (barLabel) barLabel.rotation.y = pose.angle;
      if (tonearm) {
        tonearm.rotation.y = pose.yaw;
        tonearm.position.y = tonearm.userData.restY + (pose.lift - 0.1) * 0.06;
      }
    }
    syncCabinetAudio();
    if (onsenWater) {
      // The room can finish loading before the parallel avatar request.
      const occupied = Boolean(actor) && !walking && routine?.id === "soak" && !travel;
      // Explicit arrivals may compose a still frame; unchanged paused/hiding
      // frames never advance the solver or add another impulse.
      if (occupied !== poolOccupied) {
        onsenWater.setBather(occupied ? { x: actor.position.x, z: actor.position.z, radius: 0.17 } : null);
        poolOccupied = occupied;
        poolStroke?.reset();
      }
      const contacts = occupied
        ? poolStroke?.update(delta, {
            active: moving,
            look: printLook.look,
            surfaceY: onsenWater.uniforms.poolSolidElevation.value + onsenWater.surfaceY,
            depth: onsenWater.depth,
            elapsed,
          }) || []
        : [];
      // Like the steam below, the ripples evolve only where they can be seen: the bath's own room
      // and the cutaway overview. From the coast the pool is a few pixels, and its solver was about
      // a tenth of the outside frame (2.7 of 30 ms on the test laptop's integrated GPU).
      if (moving && (currentRoom === "onsen" || currentRoom === "overview")) {
        onsenWater.advance(delta, { contacts });
      }
    }
    if (moving) pacific?.update(elapsed, delta);
    const submerged = pacific?.updateUnderwater(camera, walking || (labEnabled && labFreeCamera && !tourPose), reduced, printLook.look);
    coastalRain?.update({
      seconds: elapsed,
      rain: atmosphere?.state?.weather?.rain ?? 0,
      camera,
      wind: coastWind.sample(camera.position.x, camera.position.y, camera.position.z, elapsed, rainWind),
      daylight: daylight?.daylight ?? 0,
    });
    pacific?.finishRainFrame(elapsed, atmosphere?.state?.weather?.rain ?? 0);
    infinityPool?.update(elapsed, { paused: !moving && !walking, delta: frameDelta });
    if (currentRoom === "outside") fitSunShadow();
    actorDoorPose.active = Boolean(actor?.visible && compositionReady);
    if (actorDoorPose.active) actor.getWorldPosition(actorDoorPosition).toArray(actorDoorPose.position);
    doorVisitors[1] = worldCompanion?.doorPose || null;
    railDoorPose.active = tourPose?.shot === "arrival";
    if (railDoorPose.active) placeRailFoot(railDoorPose, tourPose.eye);
    else approachingRailDoor.active = false;
    const facadeMoved = stepFacadeDoors(frameDelta, moving, walkPose, doorVisitors);
    const doorMoved = estateDoors?.update(Math.max(0, frameDelta - arrivalDoorSeconds), {
      walk: walkPose,
      visitors: doorVisitors,
      reduced: reduced || paused || (railDoorPose.active && visit.player.state.paused),
    });
    const ladderMoved = !rollBeforeOrbit && libraryLadder?.update(frameDelta, { walk: walkPose, reduced, paused });
    if (doorMoved || ladderMoved || arrivalDoorSeconds > 0) {
      studyArm?.moved();
      if (currentRoom === "study" && armActive()) requestFrame();
    }
    if (travel?.camera && (doorMoved || facadeMoved || ladderMoved)) refreshVisitBlocks();
    if (tourPose && visit) {
      refreshVisitBlocks();
      if (visitClearance()(tourPose.eye, tourPose.kind, true)) stopVisit({ focus: false });
    }
    const ladderButton = stage.querySelector("[data-world-ladder]");
    if (ladderButton) {
      const hidden = !ladderAvailable(walkPose);
      if (ladderButton.hidden !== hidden) ladderButton.hidden = hidden;
      const blocked = Boolean(libraryLadder?.blocked);
      const description = blocked ? "Step clear of the ladder to roll it (L)" : "Roll library ladder (L)";
      if (ladderButton.title !== description) {
        ladderButton.title = description;
        ladderButton.setAttribute("aria-label", description);
        if (blocked) showHint("Step clear of the ladder to roll it.", 1800);
      }
    }
    // In Graphite noir linen hangs in a lighter hand and vapour lingers.
    // The wind, door schedule, character and film still share real time.
    const weight = printLook.look === "pencil" ? 0.65 : 1;
    curtainRig?.step({
      weight,
      walk: !submerged ? walkPose : null,
      resident: !walking && travel && actor?.visible ? actor.position : null,
      avatarId,
      heading: actor?.rotation.y,
      delta,
      moving,
      reduced,
      time: elapsed,
      doors: facadeDoors,
      daylight,
      routine,
      visit: currentRoom,
      camera,
      canvasHeight: renderer.domElement.height,
    });
    bedroomCurtains?.step({ weight, delta, moving, reduced, time: elapsed, routine, camera, canvasHeight: renderer.domElement.height });
    lightInstallations?.tick(elapsed, moving);
    terraceHearth.update(camera, elapsed, frameDelta, routine?.minute ?? 720, daylight?.daylight ?? 1, reduced || paused, printLook.look);
    if (settleInstallations(moving ? Math.min(delta, 0.1) : Infinity)) requestFrame();
    furniture?.update({
      camera,
      bufferHeight: renderer.domElement.height,
      fullscreen: fullscreen.mode,
      seconds: elapsed,
      reduced,
      reach: qualitySettings().lodReach,
      look: printLook?.look || "realistic",
    });
    if (steamVolume) {
      // The small volume is a close bath detail. Do not capture two complete
      // coast depth buffers or evolve hidden steam in distant exterior views.
      steamVolume.object.visible = steamReady && currentRoom === "onsen";
      if (lightWell) {
        lightWell.object.visible = currentRoom === "onsen" && lightWell.open > 0 && daylight?.sunlight > 0;
        if (moving && lightWell.object.visible) lightWell.uniforms.wellTime.value = elapsed;
      }
      if (moving && steamVolume.object.visible) {
        // The vapour drifts in the house's air: the coast's breeze through the glass front, sheltered
        // by the alcove's cedar screens.
        const pool = onsenWater.uniforms.poolCenter.value;
        steamVolume.field.setWind(coastWind.indoorDrift(pool.x, pool.y, 0.5));
        steamVolume.field.advance(delta, { fieldTime: elapsed, rise: weight });
      }
      steamVolume.sync();
    }
    companion.paused = paused;
    worldCompanion?.update(Math.min(delta, 0.25), elapsed, camera, currentRoom, moving);
    orientProp();
    const surface = !submerged && walkPose?.wet && !walkPose.grounded ? camera.userData.pacificDepth : null;
    walkPresence?.update({
      ...walkPose,
      active: Boolean(walkPose?.active && (!submerged || walkPose.diving)),
      reef: surface != null || (submerged && walkPose?.diving) ? pacific.reef : null,
      surface,
      elapsed,
      reduced,
      paused,
    });
    if (actor && bindReceiver(actor, receiverAt(actor.position))) wardrobe();
    if (walkPresence?.object.visible && bindReceiver(walkPresence.object, receiverAt(walkPresence.object.position))) walkPresence.refreshMaterials();
    // The marine fog drifts with the coast's breeze on the scene's clock (haze.mjs).
    finish?.haze?.advance(elapsed, coastWind.state);
    renderer.info.reset();
    // Animation and placement have finished. Mirrors, depth and colour now
    // draw the same pose. Keep three's normal updates for out-of-band renders
    // such as a still photo, shader warm-up, or a newly streamed room.
    const autoUpdate = scene.matrixWorldAutoUpdate;
    // Once the water has absorbed all the light, geometry beyond it cannot
    // contribute to this view. Preserve the camera used on land and for photos.
    const coastFar = camera.far;
    if (submerged && style === "realistic" && scene.fog?.far > 0) {
      camera.far = Math.min(coastFar, Math.max(18, scene.fog.far * 1.6));
      camera.updateProjectionMatrix();
    }
    if (autoUpdate) scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    try {
      withoutContactLighting(finish?.contactLighting, () =>
        pacific?.reflect(
          camera,
          !submerged && style === "realistic" && currentRoom === "outside" && labSettings.reflection,
          moving && consecutive ? now : undefined
        )
      );
      interiorReflections?.update(camera, { room: currentRoom, now });
      const exposureRoom = config?.rooms.find((room) => room.id === currentRoom);
      exposureMeter = exposureMeterPoint(camera.position.toArray(exposurePoint), exposureRoom?.target, {
        firstPerson: Boolean(walkMode?.active || freeLook),
        outside: currentRoom === "outside",
      });
      const arrivalGain = walkPose?.arrivalHall ? arrivalExposureGain(staticLightField, exposureMeter, config, WALK.eyeHeight) : undefined;
      const exposureGain = interiorExposure.update(arrivalGain === undefined ? staticLightField?.ambientAt(exposureMeter) : null, frameDelta, {
        instant: reduced || paused || style !== "realistic",
        arrivalGain,
      });
      renderer.toneMappingExposure = (style === "realistic" ? 1.05 * exposureGain : 1.18) * TONE_EXPOSURE[look.tone];
      // The drawn looks cut their cast shadows from the key light's own shadow map.
      gardenRill?.setPencil(printLook.look === "pencil");
      printLook.prepare(camera, {
        scene,
        minute: routine?.minute,
        seconds: elapsed,
        still: reduced || paused,
        key: sun,
        day: daylight?.sunlight ?? 1,
        sea: SEA_LEVEL,
        outdoors: currentRoom === "outside",
        room: currentRoom,
        sky: atmosphere?.state,
        thermalSeat: heatChair ? { seat: heatChair, sample: seatHeat.sample() } : null,
        thermal: printLook.look === "thermal" ? heatContext() : null,
      });
      entranceCull?.begin(
        printLook.look === "realistic" && (currentRoom === "outside" || walkPose?.arrivalHall) ? camera : null,
        quality?.reduceSubmissions
      );
      walkPresence?.withoutHead(() => {
        if (style === "realistic" && finish) {
          prepareCrown(camera, currentRoom === "outside" && !animalFocus && !submerged && printLook.look === "realistic");
          finish.render(
            camera,
            (currentRoom === "outside" && !animalFocus) || Boolean(submerged),
            JSON.stringify([currentRoom, avatarId, routine?.minute, paused, reduced, consecutive, Boolean(submerged)])
          );
        } else {
          crown?.release();
          renderer.render(scene, camera);
        }
      });
    } finally {
      entranceCull?.end();
      scene.matrixWorldAutoUpdate = autoUpdate;
      if (camera.far !== coastFar) {
        camera.far = coastFar;
        camera.updateProjectionMatrix();
      }
    }
    // Any change of the camera's pose (a drag, a zoom, a pan, coasting, walking, a view's springs
    // settling) holds adaptive resolution until the view has rested 0.6 s. The first frame's pose
    // is where the view starts, not a move.
    const cameraPose = camera.matrixWorld.elements;
    for (let i = 0; i < 16; i++)
      if (Math.abs(lastCameraPose[i] - cameraPose[i]) > 1e-6) {
        if (frames) lastCameraMove = now;
        lastCameraPose.set(cameraPose);
        break;
      }
    if (moving && consecutive) {
      const submit = performance.now() - submitStart;
      frameTimings.push({ interval: delta * 1000, submit });
      if (frameTimings.length > 120) frameTimings.shift();
      // Background shader jobs contend for CPU cores; a longer interval there is not evidence
      // that drawing fewer pixels helps. Start a clean adaptive window once their work finishes.
      if (programPending) {
        resolution?.reset();
        quality?.reset();
      } else {
        const holding = now - lastCameraMove < 600;
        // The lab's requested factor takes the governor's own path, here at the end of a frame, and
        // holds: once the lab has asked, the governor's own measurements no longer move the factor.
        const forced = labFactor !== null && resolution?.force(labFactor);
        labFactor = null;
        if (forced || (!labHolds && resolution?.observe(delta * 1000, submit, { holding }))) resizeBeforeNextFrame();
        // The GPU's time is read only when the tier governor is ready to decide.
        const tier = quality?.observe(delta * 1000, () => finish?.evidence.gpu.medianMs, { holding, submitMs: submit });
        if (tier) applyQuality(tier, { afterFrame: true });
      }
    }
    if (qualitySwitch && frames > qualitySwitch.frame) {
      if (qualitySwitch.firstFrameMs === null) qualitySwitch.firstFrameMs = Math.round(performance.now() - qualitySwitch.at);
      else if (qualitySwitch.nextIntervalMs === null) qualitySwitch.nextIntervalMs = Math.round(delta * 1000);
    }
    frames++;
    sceneDissolve?.frameDrawn();
    approachDetail();
    if (firstFrameMilliseconds === null) {
      firstFrameMilliseconds = performance.now() - startupStart;
      progress("view", 1);
      container.dataset.sceneState = "ready";
      container.removeAttribute("aria-busy");
      if (progressBar) progressBar.hidden = true;
      loadingStage("ready", routineStatus());
      syncVisitorNavigation();
      // The pen sketch hands over to the drawn view. It must never stop the render loop, so a
      // failure only removes it.
      try {
        loadingSketch?.finish();
      } catch {
        loadingSketch?.dispose();
      }
      // All base interior rooms and their indirect lighting are already composed. Coast-only
      // planting/hinterland and close furniture detail remain lazy, without rebuilding this view.
      // Deferred preparation runs in later tasks; the browser scheduler is not virtualized by a
      // paused test clock, which may stop timers right after this frame.
      for (const task of afterFirstFrame.splice(0)) {
        const run = async () => {
          try {
            await task();
          } catch {
            /* Optional preparation; the draw that needs it compiles on demand. */
          }
        };
        if (globalThis.scheduler?.postTask) globalThis.scheduler.postTask(run, { priority: "user-visible" }).catch(() => {});
        else setTimeout(run, 0);
      }
      // Warm the public paper and ink in the background. Only a request for the thermal
      // instrument should fetch its field and physics.
      const fetchLooks = () =>
        PUBLIC_DRAWN_LOOKS.forEach((next) => {
          if (next !== "thermal") printLook.loadDrawing(next, { background: true }).catch(() => {});
        });
      if (globalThis.scheduler?.postTask) globalThis.scheduler.postTask(fetchLooks, { priority: "background" }).catch(() => {});
      else setTimeout(fetchLooks, 0);
    }
    approachLoungeSolar();
    const settledRadius = constrainOrbit({ yaw, pitch, radius: desiredRadius }, cameraEnvelope()).radius;
    const interactiveFrame =
      inertia.active ||
      (visit && !visit.player.state.paused) ||
      (walking && walkMode.busy) ||
      (walking && infinityPool?.busy) ||
      estateDoors?.moving ||
      cliffLift?.busy ||
      roofLift.busy ||
      libraryLadder?.moving ||
      (armWanted !== null && Math.abs(armDeficit - (radius - armWanted)) > 0.003) ||
      target.distanceTo(desiredTarget) > 0.003 ||
      Math.abs(radius - settledRadius) > 0.003 ||
      Math.abs(Math.atan2(Math.sin(yaw - cameraYaw), Math.cos(yaw - cameraYaw))) > 0.003 ||
      Math.abs(cameraPitch - pitch) > 0.003;
    const coastIdle = coastWarmups && currentRoom === "outside" && !visit && !pointer && !pinch && now - lastCameraMove > 200;
    if (interactiveFrame || (moving && !coastIdle)) requestFrame();
    // Leave the driver's warmup tasks a short turn between settled exterior draws. Input and
    // camera transitions still request their own frames; elapsed time is sampled on each draw.
    else if (moving) {
      if (!coastFrame)
        coastFrame = setTimeout(() => {
          coastFrame = 0;
          requestFrame();
        }, 120);
    }
    // A paused or reduced-motion view draws nothing once it settles, so a coast view that has just
    // stopped would keep its moving shadow fit (fitSunShadow). One more frame after the 0.6 s rest
    // returns it to the exact fit.
    else if (currentRoom === "outside" && !restFrame && now - lastCameraMove <= 600)
      restFrame = setTimeout(
        () => {
          restFrame = 0;
          requestFrame();
        },
        620 - (now - lastCameraMove)
      );
  }

  function fail(message) {
    cancelFrame();
    compositionReady = false;
    container.dataset.sceneState = "failed";
    container.dataset.loadingStage = "failed";
    loadingSketch?.dispose();
    loadingSketch = null;
    if (progressBar) progressBar.hidden = true;
    container.removeAttribute("aria-busy");
    status.textContent = message;
    container.dispatchEvent(new CustomEvent("home-scene-unavailable", { bubbles: true }));
  }

  // The index can outlast a short visit. Hold the transition to the much
  // larger model requests until the visitor returns, or the page disposes.
  let resumeOpening = null;
  const waitForReturn = () =>
    new Promise((resolve) => {
      resumeOpening = () => {
        resumeOpening = null;
        resolve();
      };
    });

  async function initialize() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      startupStart = performance.now();
      // The opening look's own drawing code (none for the realistic picture) is fetched beside the
      // house and waited for before the first frame, below.
      const openingLook = printLook.look;
      const openingDrawing = printLook.loadDrawing(openingLook).catch(() => {});
      const openingBloom = look.bloom ? import("../vendor/three-r164/postprocessing/UnrealBloomPass.js").catch(() => null) : null;
      if (perfRequested) showPerfOverlay().catch(() => {});
      container.dataset.sceneState = "loading";
      container.setAttribute("aria-busy", "true");
      if (progressBar) {
        progressBar.hidden = false;
        progressBar.setAttribute("aria-valuenow", "0");
        progressBar.classList.remove("is-settling");
        for (const segment of progressBar.querySelectorAll("[data-progress-step]")) segment.style.removeProperty("--fill");
      }
      // A pen sketch fills the empty scene until the first frame replaces it. Automation keeps the
      // plain loading state unless the URL asks for the live layer, as the cinematic layer does.
      if (!navigator.webdriver || new URLSearchParams(location.search).get("cinematic") === "live") {
        loadingSketch = createLoadingSketch(container, { reduced, onDispose: () => (loadingSketch = null) });
        cleanup.push(() => loadingSketch?.dispose());
      }
      loadingStage("home", "Opening the little home.");
      // Failed hints and standalone entry points still get the ordinary request.
      config = await opening?.data;
      opening = null;
      if (!visible && !disposed) await waitForReturn();
      if (disposed) return;
      if (!config) {
        const response = await fetch(manifestUrl);
        if (!response.ok) throw new Error("Scene manifest unavailable");
        config = await response.json();
        if (!visible && !disposed) await waitForReturn();
        if (disposed) return;
      }
      printLook.setPencilHearth(config.furniture?.find((entry) => entry.id === "living-fireplace")?.position);
      poolVisit = config.infinityPool?.activity?.path ? createPoolActivity(config.infinityPool.activity) : null;
      // The arrival avatar is still chosen later, so seeded captures draw it at the same point.
      const shellUrl = new URL(config.shell, manifestUrl);
      shellUrl.search = manifestUrl.search;
      prefetch(shellUrl.href, { step: "house", priority: "high" });
      prefetch(new URL(config.coast, manifestUrl).href, { step: "coast", priority: "high" });
      for (const room of config.rooms) prefetch(new URL(room.file, manifestUrl).href);
      prefetchLightCache();
      furniture = createFurniture({
        config,
        baseUrl: manifestUrl,
        loadModel,
        loader,
        prepare: (root) => prepareModel(root),
        compile: (roots) => compilePrograms(null, { roots }),
        requestFrame: () => requestFrame(),
        roomRoot: (id) => rooms.get(id),
        anisotropy: () => detail?.anisotropy ?? 1,
        override: detailFlags.get("furniture-detail"),
        aeronVariant: detailFlags.get("aeron"),
      });
      cleanup.push(() => furniture?.dispose());
      cleanup.push(
        furniture.onShow((placement) => {
          if (placement.anchor.id !== THERMAL_CHAIR) return;
          heatChair = measureThermalSeat(placement.group) || heatChair;
          syncThermalControls();
        })
      );
      dining = createDining({
        config,
        baseUrl: manifestUrl,
        loadModel,
        prepare: (root, room) => prepareModel(root, { group: receiverForRoom(room) }),
        requestFrame: () => requestFrame(),
        roomRoot: (id) => rooms.get(id),
      });
      cleanup.push(() => dining?.dispose());
      if (disposed) return;
      // The coast's wind starts at this Pacific minute, so the spray and dust prewarm in today's breeze.
      coastWind.setShelter({ glassZ: COAST_SHELTER.glassZ + (Number(config.retreat?.setbackMetres) || 0) });
      coastWind.update({ seconds: elapsed, minute: livePacificMinute(config.timeZone) });
      syncOceanWind(coastWind.state);
      // The field is classified once, when the arrival's models are in (held below until then):
      // each earlier pass was a full-grid classification, about 4 s of worker time apiece.
      cameraField = createCameraField({ config, world, onReady: () => requestFrame(), hold: true });
      for (const region of visitorRailRegions(config).slice(0, 2)) {
        const regionalConfig = { ...config, cameraCollision: { ...config.cameraCollision, grid: region } };
        visitFields.push(createCameraField({ config: regionalConfig, world, hold: true, clipToGrid: true, onReady: requestFrame }));
      }
      cleanup.push(() => visitFields.forEach((field) => field.dispose()));
      cleanup.push(() => cameraField?.dispose());
      // The composer multisamples its own target and finishes with one full-screen triangle, so a
      // multisampled canvas would only add a resolve without changing a pixel.
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
      // The device can go away while we are still waiting for the house,
      // well before bindControls runs. The loss event will not be replayed.
      listen(renderer.domElement, "webglcontextlost", (e) => {
        e.preventDefault();
        try {
          sessionStorage.setItem(QUALITY_CAP_KEY, lowerTier(quality?.tier ?? "standard"));
        } catch {
          /* Storage can be refused; the retry then starts at the device's own tier. */
        }
        fail("3D paused. Switch to 3D again to retry.");
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = TONE_MAPPING[look.tone];
      renderer.toneMappingExposure = 1.18 * TONE_EXPOSURE[look.tone];
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.info.autoReset = false;
      sceneDissolve = createSceneDissolve({
        canvas: renderer.domElement,
        getCamera: () => camera,
        requestFrame,
        // The scene's own drawn frames: other renders (probes, maps) never reach the canvas.
        frameCount: () => frames,
        isReduced: () => reduced || paused || Boolean(window.siteMotion?.paused),
      });
      cleanup.push(() => sceneDissolve?.dispose());
      // Identical uniform-array uploads are dropped (uniform-cache.mjs); pixels are unchanged.
      installUniformCache(renderer.getContext());
      walkPresence = createWalkPresence({ renderer });
      world.add(walkPresence.object);
      cleanup.push(() => walkPresence?.dispose());
      // Comparison flags: ?resolution=fixed keeps the pixel budget without the adaptive density;
      // ?shadow-cache=0 and ?draw-order=material restore three's own behaviour.
      const flags = new URLSearchParams(location.search);
      resolution = createResolutionGovernor({
        basePixelRatio: renderer.getPixelRatio(),
        compact: compactTouch,
        enabled: flags.get("resolution") !== "fixed",
      });
      let qualityCap = null;
      try {
        qualityCap = sessionStorage.getItem(QUALITY_CAP_KEY);
      } catch {
        /* Storage can be refused; the device then starts at its own tier. */
      }
      quality = createQualityGovernor({
        tier: initialTier({
          pinned: qualityPinned,
          cap: qualityCap,
          compact: compactTouch,
          maxTextureSize: renderer.capabilities.maxTextureSize,
          deviceMemory: navigator.deviceMemory ?? null,
        }),
        pinned: Boolean(qualityPinned),
        cap: qualityCap,
        canPromote: highTierFits(),
      });
      resolution.setTier(qualitySettings());
      // Full screen opened while the scene was still loading.
      if (fullscreen.mode && !embedDetailOnly) resolution.setProfile("fullscreen");
      shadowCache = createShadowCache(renderer, sun, { enabled: flags.get("shadow-cache") !== "0" });
      if (!labEnabled || flags.get("entrance-cull") !== "0") {
        entranceCull = createEntranceCull(renderer, scene);
        cleanup.push(() => entranceCull.dispose());
      }
      if (flags.get("draw-order") !== "material") sortOpaqueByProgram(renderer);
      cleanup.push(() => shadowCache?.dispose());
      surfaceLook.sheen = look.sheen;
      // Fetch the halo alongside the house. A slow or missing effect must never strand the room.
      // Choose once so a late response cannot flash the lights or rebuild the composer mid-walk.
      let bloom = null;
      if (openingBloom) {
        let timer;
        try {
          bloom = await Promise.race([openingBloom, new Promise((resolve) => (timer = setTimeout(resolve, 1500, null)))]);
        } finally {
          clearTimeout(timer);
        }
      }
      const temporal = labEnabled && flags.get("antialias") === "temporal" ? await import("./temporal-aa.mjs") : null;
      if (disposed) return;
      // The sky, the sun and the coast's air (atmosphere.mjs, haze.mjs): the dome and the haze pass
      // share one set of tables. ?haze=0 keeps three's linear fog for comparison.
      atmosphere = createAtmosphere(renderer);
      cleanup.push(() => atmosphere?.dispose());
      const rainRoofs = createRainRoofField(world);
      cleanup.push(() => rainRoofs.dispose());
      coastalRain = createCoastalRain({
        scene,
        compact: compactTouch,
        terrainHeight: (x, z, endX, endZ) =>
          Math.max(
            cameraTerrainHeight(x, z, config.cameraCollision),
            cameraTerrainHeight(endX, endZ, config.cameraCollision),
            rainRoofs.height(x, z, endX, endZ)
          ),
        surfaceAt: (x, z, t, bottom, top) => {
          const solid = Math.max(cameraTerrainHeight(x, z, config.cameraCollision), rainRoofs.height(x, z));
          let water = infinityPool?.sample(x, z);
          if (water) water = { ...water, kind: "water" };
          const ocean = pacific?.rainAt(x, z, t, bottom, top);
          if (ocean && (!water || ocean.y > water.y)) water = ocean;
          return water && water.y > solid
            ? water
            : { kind: "solid", id: "conservative-terrain-roof-mask", y: Number.isFinite(solid) ? solid : -1000 };
        },
        onWaterImpact: (event) => {
          if (event.water === "pacific") pacific?.rainImpact(event);
        },
        waterMaximumAt: (x, z) => Math.max(pacific?.rainMaximumHeight ?? Infinity, infinityPool?.maximumRainHeightAt(x, z) ?? -Infinity),
        roofEvidence: () => rainRoofs.evidence(),
      });
      cleanup.push(() => coastalRain?.dispose());
      finish = createFinish(renderer, scene, perspective, {
        // The GPU timer samples one frame in eight; it also decides whether a device earns high.
        profileGPU: labEnabled || perfRequested || (quality.evidence().canPromote && !qualityPinned),
        temporalFactory: temporal?.createTemporalAA,
        print: printLook,
        // 1.6 sits above sunlit walls (no bloom at midday) and below the lamps and sconces.
        bloom: bloom && { Pass: bloom.UnrealBloomPass, strength: 0.28, radius: 0.42, threshold: 1.6 },
        // ?light-air=0 keeps the haze analytic (no march for shafts, marine fog or sunbeams).
        haze: flags.get("haze") === "0" ? null : createHaze(atmosphere, scene, sun, { volume: flags.get("light-air") !== "0", section: sectionCut }),
      });
      finish.programWarmup.passes.push(...printLook.openingPasses);
      applyTierDetail();
      skinDiffusion = createSkinDiffusion();
      coastalWind = createCoastalWind();
      warmPracticals = createWarmPracticals(scene, (m) => bindContactLighting(m, finish.contactLighting), { sources: practicalSourcesFor(config) });
      printLook.setDrawingLamp(warmPracticals.sources.find((source) => source.id === "study")?.light);
      staticLightField = createStaticLightField({
        regions: staticLightRegions(config),
        practicalSources: [...warmPracticals.sources, ...roomLightSources(config)],
        maxDiffuseBounces: 3,
        bouncePracticals: false,
        acceptMesh(mesh) {
          if (mesh.geometry?.attributes.coastalPlantWeight) return false;
          const screenFace = gymScreen?.objects().includes(mesh);
          for (let parent = mesh; parent; parent = parent.parent) {
            if (
              parent === actor ||
              parent.userData.libraryLadder ||
              ((parent.userData.activityProp || parent.userData.action) && !(parent === mesh && screenFace))
            )
              return false;
          }
          if (labEnabled && screenFace) {
            const geometry = mesh.geometry,
              material = mesh.material;
            trainingCollectorFaces.set(mesh, {
              name: mesh.name,
              material: material.name,
              opaque: !material.transparent && material.opacity >= 0.999 && !(material.transmission > 0) && !(material.alphaTest > 0),
              diffuse: material.color.toArray().map((x) => clamp(x * (1 - (material.metalness || 0)), 0, 0.95)),
              emissive: material.emissive.toArray(),
              dynamic: Boolean(mesh.userData.dynamic),
              position: Array.from(geometry.attributes.position.array),
              index: geometry.index ? Array.from(geometry.index.array) : null,
              drawRange: { ...geometry.drawRange, count: Number.isFinite(geometry.drawRange.count) ? geometry.drawRange.count : null },
              matrixWorld: mesh.matrixWorld.toArray(),
              preRoiTriangles: Math.floor(
                Math.min(geometry.drawRange.count, (geometry.index?.count ?? geometry.attributes.position.count) - geometry.drawRange.start) / 3
              ),
            });
          }
          return true;
        },
      });
      warmPracticals.root.traverse((mesh) => {
        if (mesh.isMesh) for (const material of [mesh.material].flat()) staticLightField.bindMaterial(material);
      });
      // Scheduled light installations (light-installations.mjs) light every material they can reach,
      // so, like the light well, they exist before the first model is prepared.
      lightInstallations = createLightInstallations(config, { bind: (m) => bindContactLighting(m, finish.contactLighting) });
      scene.add(lightInstallations.root);
      for (const mesh of [...warmPracticals.root.children, ...lightInstallations.root.children])
        if (mesh.isMesh) for (const material of [mesh.material].flat()) lightInstallations.bindMaterial(material);
      cleanup.push(() => lightInstallations?.dispose());
      art.setContactLighting(finish.contactLighting);
      // The light well over the onsen (light-well.mjs) binds every material it might light, so it
      // exists before the first model is prepared.
      if (config.lightWell && !openOnsen) {
        const setback = Number(config.retreat?.setbackMetres) || 0;
        lightWell = createLightWell(config.lightWell, { region: { min: [1.9, 0, 1.2 + setback], max: [5.3, 0, 5.6 + setback] } });
        scene.add(lightWell.object);
        cleanup.push(() => lightWell?.dispose());
      }
      container.append(renderer.domElement);
      loadingSketch?.cover(renderer.domElement);
      const shell = await loadModel(shellUrl.href, "house");
      if (disposed) {
        release(shell.scene);
        return;
      }
      fitTerraceTracks(shell.scene);
      seatShorePortal(shell.scene);
      compactFreshModelIndices(shell.scene);
      world.add(prepareModel(shell.scene));
      shellRoot = shell.scene;
      bindBarRecords(shellRoot);
      cliffLift = bindCliffLift(shellRoot, config.cliffLift, requestFrame, lightInstallations.setCliffLiftOffset);
      shorePassage = cliffLift ? createShorePassage(config.cliffLift) : null;
      estateDoors = createEstateDoors(shellRoot, config.estateDoors || []);
      cleanup.push(() => estateDoors?.dispose());
      cameraField?.addRoot(shell.scene);
      visitFields.forEach((field) => field.addRoot(shell.scene));
      loadingStage("coast", "Opening the coast.");
      pacific = createPacific(scene, renderer, config, { atmosphere, requestFrame, deferWildlife: true });
      afterFirstFrame.push(pacific.loadNeighbours);
      infinityPool = createInfinityPool(shellRoot, { waterSky: () => pacific?.waterSky(), requestFrame });
      cleanup.push(() => infinityPool?.dispose());
      arrivalRill = createArrivalRill(shellRoot, config.entrance?.rill, physicalTime);
      gardenRill = createArrivalRill(shellRoot, config.estateOutdoors?.gardenRill, physicalTime, ["garden collecting water", "garden falling water"]);
      cleanup.push(() => {
        arrivalRill?.dispose();
        gardenRill?.dispose();
      });
      pacific.bindLamps(lightInstallations, warmPracticals);
      const coast = await loadModel(new URL(config.coast, manifestUrl).href, "coast");
      if (disposed) {
        release(coast.scene);
        return;
      }
      settleNorthCap(coast.scene);
      joinShoreStones(coast.scene);
      joinBeachSand(coast.scene);
      if (seatTidePools(coast.scene)) fitPoolRims(coast.scene, config.terrain.tidePools);
      compactFreshModelIndices(coast.scene);
      world.add(prepareModel(coast.scene, { outdoor: true }));
      cameraField?.addRoot(coast.scene);
      visitFields.forEach((field) => field.addRoot(coast.scene));
      // The sea reads its seabed from the coast's own sand and rock (bathymetry.mjs). The beach slopes
      // under the water within a shadow texel of it, so the sand casts no sun shadow (it shaded the
      // shallows lying on it); rock, animals and the cliff still do.
      coastRoot = coast.scene;
      pacific.captureSeabed([coastRoot]);
      pacific.quietSand(coastRoot);
      // Only the retained P page can hand its companion to the house. Duh
      // stays on the page, so his visits need neither P's rig nor its GLB.
      if (document.querySelector(".pip-companion")) {
        worldCompanion = await import("./companion.mjs")
          .then(({ createWorldCompanion }) => (disposed ? null : createWorldCompanion(scene, config, container, loader)))
          .catch(() => null);
        if (disposed) {
          worldCompanion?.dispose();
          return;
        }
        cleanup.push(() => worldCompanion?.dispose());
        listen(window, "pip:change", requestFrame);
      }
      scene.traverse((mesh) => {
        if (mesh.isMesh && !mesh.userData.outline) for (const material of [mesh.material].flat()) staticLightField.bindMaterial(material);
      });
      makeDeskObjects();
      const lab = ui.querySelector("[data-world-lab]");
      lab.hidden = !labEnabled;
      lab.inert = !labEnabled;
      avatarId = chooseArrivalAvatar(
        config.avatars.map((a) => a.id),
        stored("sirui-scene-avatar", "")
      );
      // A retry reuses the desk that held the last successfully loaded avatar.
      // A page refresh starts with an empty desk and keeps the new arrival.
      const returning = container.dataset.avatar;
      if (returning && config.avatars.some((entry) => entry.id === returning)) avatarId = returning;
      delete container.dataset.avatar;
      const roomSelect = ui.querySelector("[data-world-room-list]");
      const destinations = ui.querySelector("[data-world-destinations]");
      roomSelect.replaceChildren();
      destinations.querySelectorAll("[data-world-unmapped]").forEach((button) => button.remove());
      for (const room of config.rooms) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.worldRoom = room.id;
        button.textContent = room.label;
        button.setAttribute("aria-pressed", "false");
        roomSelect.append(button);
        // The map (bin/build_home_map.mjs) draws every room; one it does not know yet still gets a
        // plain button, so a stale map never makes a room unreachable.
        if (destinations.querySelector(`[data-world-destination="${room.id}"]`)) continue;
        const destination = document.createElement("button");
        destination.type = "button";
        destination.className = "home-world-map-cell is-unmapped";
        destination.dataset.worldDestination = room.id;
        destination.dataset.worldUnmapped = "";
        destination.textContent = room.label;
        destination.setAttribute("aria-pressed", "false");
        destinations.append(destination);
      }
      const avatars = ui.querySelector("[data-world-avatar]");
      avatars.replaceChildren();
      config.avatars.forEach((a) => avatars.add(new Option(a.label, a.id)));
      if (labEnabled) {
        const label = document.createElement("label");
        label.textContent = "Aeron finish ";
        const select = document.createElement("select");
        select.dataset.worldAeron = "";
        select.add(new Option("Carbon", "carbon"));
        select.add(new Option("Mineral", "mineral"));
        select.value = furniture.evidence().aeronVariant;
        listen(select, "change", () => furniture.setVariant(select.value));
        label.append(select);
        avatars.parentElement.after(label);
        cleanup.push(() => label.remove());
        for (const [kind, caption, angle] of [
          ["filler", "Swing pot filler", 0.9],
          ["fridge", "Open refrigerator", 1.1],
        ]) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = caption;
          button.dataset.furniturePart = kind;
          button.setAttribute("aria-pressed", "false");
          listen(button, "click", () => {
            const open = button.getAttribute("aria-pressed") !== "true";
            furniture.articulate(kind, open ? angle : 0);
            button.setAttribute("aria-pressed", String(open));
          });
          label.after(button);
          cleanup.push(() => button.remove());
        }
      }
      const activitySelect = ui.querySelector("[data-world-activity]");
      activitySelect.replaceChildren();
      // Controls survive a graphics retry. Keep just the authored station prompt.
      if (stationSelect) stationSelect.length = 1;
      for (const [id, activity] of Object.entries(config.activities)) {
        activitySelect.add(new Option(activity.label, id));
        if (activity.room === "gym") stationSelect?.add(new Option(activity.label, id));
      }
      const items = ui.querySelector("[data-world-desk-items]");
      items.replaceChildren();
      records.forEach((r, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.worldRecord = i;
        b.textContent = r.title;
        items.append(b);
      });
      artifacts.forEach((a, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.worldPaper = i;
        b.textContent = a.title;
        items.append(b);
      });
      walkMode = createWalkMode({
        camera: perspective,
        canvas: renderer.domElement,
        stage,
        container,
        world,
        getConfig: () => config,
        houseRoots: () => [shellRoot, ...rooms.values()],
        geometryReady: walkDetailReady,
        viewReady: () => !roomFinishing,
        loadGeometry: loadWalkDetail,
        getActor: () => (walkPresence?.object.visible ? null : actor),
        doors: () => [
          ...facadeDoors.map((door) => door.object),
          ...(estateDoors?.objects || []),
          ...(libraryLadder?.objects || []),
          ...(cliffLift?.gateObjects || []),
        ],
        getCliffLift: () => cliffLift,
        view: () => ({ room: currentRoom, routineRoom: routine?.room, camera: camera.position.toArray(), aspect, standing: freeLook }),
        isFullscreen: () => Boolean(fullscreen.mode),
        isReady: () => compositionReady,
        isReduced: () => reduced || paused,
        waterAt: (x, z) => infinityPool?.sample(x, z) || pacific?.waterAt(x, z),
        onWaterImpact: (event) => event.water.id === "infinity" && infinityPool?.impact(event),
        foley: sceneFoley,
        hint: showHint,
        // Once through the live region as preparation starts; null hands the line back.
        announce: (text) => {
          if (text) {
            if (status.textContent !== text) announced = { text, over: status.textContent };
            status.textContent = text;
            return;
          }
          // The line the announcement replaced comes back unless something newer took it.
          if (announced && status.textContent === announced.text) status.textContent = announced.over;
          announced = null;
          if (!roomFinishing) syncVisitorNavigation();
        },
        requestFrame,
        onEnter: enterWalk,
        onRoom: walkRoomChanged,
        onExit: leaveWalk,
        onSelect: selectWalkObject,
      });
      cleanup.push(() => walkMode?.dispose());
      if (config.training) {
        gymDashboard = createGymDashboard({
          stage,
          controls: ui,
          canvas: renderer.domElement,
          training: config.training,
          getInfo: boardInfo,
          onOpenChange: trainingPanelChanged,
        });
        cleanup.push(() => gymDashboard?.dispose());
        gymDashboard.setAvailable(currentRoom === "gym");
      }
      bindControls();
      const resizeObserver = new ResizeObserver(resizeBeforeNextFrame);
      resizeObserver.observe(container);
      cleanup.push(() => resizeObserver.disconnect());
      const viewportObserver = new IntersectionObserver((entries) => {
        inViewport = Boolean(fullscreen.mode) || entries[0].isIntersecting;
        if (inViewport) {
          lastFrame = 0;
          resumeRoutine();
          requestFrame();
        } else cancelFrame();
      });
      viewportObserver.observe(container);
      cleanup.push(() => viewportObserver.disconnect());
      updateRoutine();
      // The curtains join the scene before the first view's programs compile (program-warmup.mjs).
      if (facadeDoors.length)
        curtainRig = createCurtainRig({
          scene,
          tracks: facadeDoors,
          offset: [0, 0, Number(config.retreat?.setbackMetres) || 0],
          startTime: elapsed,
          reduced,
          plan: { routine, daylight, visit: currentRoom },
          bindMaterial: (m) => (staticLightField?.bindMaterial(m), lightInstallations?.bindMaterial(m)),
        });
      // The house, coast, desk and companion are in, and the sky has set the scene's fog and
      // environment, so their programs keep their keys from here on. Their compiles (the cliff's
      // sandstone and the plaster walls are the slowest, 10-25 s each on ANGLE/D3D11) start now,
      // while the rooms download; the warmup before the first frame waits for every program.
      // Prepare the lift while the rooms download. On drivers without a parallel
      // compiler the normal draw path is cheaper than building unused copies.
      const lift = canPreparePrograms(renderer) ? roofLift.warmupRoot(shellRoot) : null;
      if (lift) wholeHomeWarmup = { copies: lift.children.length, ready: false };
      compilePrograms(null, { wait: false, lift });
      // The camera still says study until the avatar arrives. Start the
      // scheduled room's transfers beside the furniture, without attaching
      // its detail to a room that may not have arrived yet.
      sketchRoom = explore.following && followClock ? (routineRoom(config, routine)?.id ?? currentRoom) : currentRoom;
      loadingStage("room", "Furnishing the home.");
      for (const entry of firstDetails(sketchRoom)) prefetch(new URL(entry.file, manifestUrl).href);
      let furnishedRooms = 0;
      // The cutaway shows adjacent rooms too. Loading only the occupied room left a visibly
      // unfinished house, then populated it and changed the whole light field after the reveal.
      await Promise.all([
        ...config.rooms.map(async (room) => {
          await loadRoom(room.id);
          progress("room", ++furnishedRooms / config.rooms.length);
        }),
        setAvatar(avatarId, "sirui"),
        ...(sketchRoom === "outside" || sketchRoom === "overview" ? [pacific.loadNeighbours()] : []),
      ]);
      if (disposed) return;
      // setAvatar reads the clock again. A change of activity during the
      // download must show the details for the view that actually opens.
      await Promise.all(firstDetails(currentRoom).map((entry) => loadSceneDetail(entry)));
      if (disposed) return;
      if (currentRoom === "sleep" || routine?.room === "sleep") await loadBedding(routine?.clip === "sleep" ? avatarId : "empty");
      if (disposed) return;
      warmPracticals.bindModel(rooms.get("sleep"));
      if (config.retreat && rooms.get("sleep"))
        bedroomCurtains = createBedroomCurtains({
          scene,
          room: rooms.get("sleep"),
          floor: config.rooms.find((room) => room.id === "sleep").floor,
          coast: coastWind,
          reduced,
          startTime: elapsed,
          routine,
          bindMaterial: (material) => (staticLightField?.bindMaterial(material), lightInstallations?.bindMaterial(material)),
        });
      cameraField?.release();
      visitFields.forEach((field) => field.release());
      progress("room", 1);
      progress("sirui", 1);
      if (config.estateLibrary?.ladder) {
        libraryLadder = createLibraryLadder(world, config.estateLibrary.ladder);
        picks.push(...libraryLadder.objects);
        cleanup.push(() => libraryLadder?.dispose());
      }
      studyArm = createStudyArm(estateDoors?.objects, libraryLadder?.objects);
      setStyle();
      resize();
      loadingStage("lighting", "Warming the light.");
      const drawing = printLook.look === openingLook ? openingDrawing : printLook.loadDrawing(printLook.look).catch(() => {});
      await Promise.all([prepareStaticLight(), steamSetupPromise, ...textureLoads, drawing]);
      if (disposed) return;
      // A cold start has no previous picture to keep. Leave the saved preference alone.
      const requested = printLook.look;
      if (!printLook.ready(requested)) {
        printLook.setLook("realistic");
        syncStudyLook();
        showLook();
        if (window.siteArt?.look === requested) {
          pageFollows = true;
          try {
            window.siteArt.set("realistic", false);
          } finally {
            pageFollows = false;
          }
        }
      }
      interiorReflections = createInteriorReflections({
        renderer,
        scene,
        world,
        shell: shellRoot,
        rooms,
        compact: compactTouch,
        withoutContact: (draw) => withoutContactLighting(finish?.contactLighting, draw),
        getDynamicRoots: () => (walkPresence?.object.visible ? [walkPresence.object] : [actor, selectedProp].filter(Boolean)),
        getContentVersion: () => `${avatarId}|${elapsed}|${walkPresence?.contentVersion}`,
        getLighting: () => ({
          levels: lightInstallations?.levels,
          lightKey: JSON.stringify([routine?.dateKey, routine?.minute]),
        }),
      });
      applyTierDetail();
      loadingStage("first-frame", "Preparing the view.");
      // The mirrors draw the beauty pass's own programs (their hooks are installed above), so the
      // batched warmup prepares them too; each mirror's owned compilation snapshot then finds them
      // ready. Run first, it submitted every program of the house at once, starving the page.
      // Gravel and maple otherwise first exist in render(), after the program list is closed.
      if (lift) fitTeaGarden();
      await compilePrograms((fraction) => progress("view", 0.8 * fraction), { lift });
      if (disposed) return;
      await interiorReflections.prepare({
        camera,
        lightRoom: (id) => updateInstallations(id, 0, { snap: true }),
        restoreLight: updateLight,
        shouldContinue: () => !disposed,
      });
      if (disposed) return;
      progress("view", 0.9);
      compositionReady = true;
      clockTimer = window.setInterval(() => {
        if (visible && !document.hidden) updateRoutine();
      }, 30000);
      requestFrame();
    })().catch((error) => {
      if (disposed) return;
      fail("3D couldn’t load. The 2D desk is ready.");
      throw error;
    });
    return initPromise;
  }

  if (labEnabled)
    container.labScene = { scene, sun, settings: labSettings, requestFrame: () => requestFrame(), collisionGrid: () => cameraField?.grid };
  // Rooms shares the site's published styles. Graphics studies can also audition a new medium.
  const lookButtons = [...ui.querySelectorAll("[data-world-drawing]")];
  const showLook = () => {
    shirtStyle();
    container.dataset.drawing = printLook.look;
    for (const button of lookButtons) button.setAttribute("aria-pressed", String(button.dataset.worldDrawing === printLook.look));
    syncThermalControls();
  };
  showLook();
  // One draw of a look's preparation pass (print-look.mjs warm), compiled instead of drawn. A scene
  // drawn under an override material compiles that material once per kind of mesh it meets, which
  // is what selects its program variants, instead of once per mesh (0.5 s for the whole house).
  function compileDraw(target, view) {
    const override = target.overrideMaterial;
    if (!override) return renderer.compile(target, view);
    const kinds = new Map();
    target.traverse((object) => {
      if (!object.isMesh) return;
      const geometry = object.geometry;
      const kind = [
        object.isSkinnedMesh,
        object.isInstancedMesh,
        object.isBatchedMesh,
        object.receiveShadow,
        Object.keys(geometry?.morphAttributes || {}).join(),
        object.morphTargetInfluences?.length || 0,
        Boolean(geometry?.attributes?.color),
        geometry?.attributes?.color?.itemSize,
        Boolean(object.instanceColor),
        // The structure pass draws each mesh with its own material's side.
        [object.material].flat()[0]?.side,
      ].join("|");
      if (!kinds.has(kind)) kinds.set(kind, object);
    });
    const side = override.side;
    for (const object of kinds.values()) {
      const material = object.material;
      override.side = [material].flat()[0]?.side ?? side;
      object.material = override;
      try {
        renderer.compile(object, view, target);
      } finally {
        object.material = material;
        override.side = side;
      }
    }
    return [override];
  }
  // A drawn look's first frame is prepared off the critical path: the painted look's strokes are
  // scattered in slices, and every program its passes draw compiles on the driver's threads.
  const preparedLooks = new Set(["realistic"]);
  async function prepareLook(next) {
    if (preparedLooks.has(next) || !renderer || !compositionReady) return;
    // The look's own code first (print-look.mjs LOOK_CODE): the painted look's strokes are in it.
    await printLook.load(next);
    if (disposed) return;
    if (next === "paint") {
      // A still view is painted in one go at its first frame, so all of it is scattered here; a
      // moving one gets a head start and fills in over its first frames as before.
      const still = reduced || paused || Boolean(window.siteMotion?.paused),
        until = performance.now() + (still ? Infinity : 900);
      while (!disposed && printLook.primePaint(12) && performance.now() < until)
        await new Promise((resolve) => (globalThis.scheduler?.postTask ? scheduler.postTask(resolve) : setTimeout(resolve, 0)));
    }
    if (disposed) return;
    const materials = printLook.warm(renderer, next, compileDraw);
    if (!materials) return;
    // While they compile, the thermal look's field reads the routine and marches its sight maps.
    let compiled = false;
    const priming =
      next === "thermal" &&
      (async () => {
        do await new Promise((resolve) => (globalThis.scheduler?.postTask ? scheduler.postTask(resolve) : setTimeout(resolve, 0)));
        while (!disposed && !compiled && printLook.primeThermal(heatContext(), 6));
      })();
    if (materials.length) await waitForPrograms(renderer, materials, { shouldContinue: () => !disposed });
    compiled = true;
    await priming;
    preparedLooks.add(next);
  }
  let lookTicket = 0;
  // `page` changes the page's own look (theme.js siteArt) in the same frame as the scene's, so the
  // page and the picture turn together; the chosen button's busy cue covers the wait.
  let pageFollows = false;
  function syncStudyLook() {
    if (dayLook === printLook.look) return;
    dayLook = printLook.look;
    if (visit || routine?.room !== "study" || explore.preview?.activity) return;
    // Finish the walk to the chair before taking up the book or keyboard.
    if (travel) travel.resumeStudy = true;
    else resumeRoutine();
  }
  function publishDrawing() {
    const chosen = printLook.look;
    syncStudyLook();
    if (chosen !== "thermal" && freeLook?.thermalView) leaveThermalView();
    refreshHourShot();
    writeDrawnLook(chosen, lookStorage);
    showLook();
    requestFrame();
  }

  // The Style and Drawn as sliders share one view transition. Render the new
  // look under the previous frame first. Waiting for animation frames in a
  // view transition update would stall on browsers that suspend painting.
  let undoPreview = null;
  container.stagePageLook = async (next, current, fade = true) => {
    undoPreview?.();
    const showing = () => fade && compositionReady && sceneDissolve && visible && inViewport && !document.hidden && !stillMotion();
    // Even with reduced motion, keep the old page and house together on a failed selection.
    if (!printLook.ready(next)) {
      await printLook.loadDrawing(next).catch(() => {});
      if (!current() || disposed || !printLook.ready(next)) return false;
    }
    if (!showing() || next === printLook.look) return;
    const ticket = ++lookTicket;
    const owns = () => ticket === lookTicket && !disposed;
    await prepareLook(next).catch(() => {});
    if (!owns() || !current() || !printLook.ready(next)) return false;
    if (!showing()) return;
    let staged = false;
    const release = await new Promise((resolve) => {
      sceneDissolve.after(
        () => {
          if (!owns() || !current()) return;
          const previous = printLook.look;
          const tour = visit;
          const override = tour?.lookOverride;
          if (tour) tour.lookOverride = true;
          undoPreview = () => {
            undoPreview = null;
            if (tour && visit === tour) tour.lookOverride = override;
            printLook.setLook(previous);
            refreshHourShot();
            requestFrame();
          };
          printLook.setLook(next);
          refreshHourShot();
          staged = true;
        },
        { settle: 3, handoff: true, onFade: resolve }
      );
    });
    // Only this choice may publish its camera, controls and saved preference.
    // A reversal while preparing or capturing leaves the prior look intact.
    return (commit) => {
      let accepted = false;
      try {
        if (!owns() || !staged) return;
        if (!current()) return undoPreview?.();
        undoPreview = null;
        publishDrawing();
        accepted = true;
        pageFollows = true;
        commit();
      } finally {
        pageFollows = false;
        release?.(staged && !accepted);
      }
    };
  };
  const chooseDrawing = (next, page = null) => {
    undoPreview?.();
    if (visit) visit.lookOverride = true;
    const ticket = ++lookTicket;
    const turnPage = () => {
      if (!page || ticket !== lookTicket) return;
      pageFollows = true;
      try {
        page();
      } finally {
        pageFollows = false;
      }
    };
    const show = () => {
      printLook.setLook(next);
      publishDrawing();
    };
    const chosenButton = lookButtons.find((entry) => entry.dataset.worldDrawing === next);
    // The places panel closes on a choice during a visit, so its Rooms toggle carries the cue too.
    const placesToggle = ui.querySelector("[data-world-places] > summary");
    const busy = (on) => {
      setBusy(chosenButton, on);
      setBusy(placesToggle, on);
    };
    // Softly while the scene draws: the old picture is held until the new look has settled for a
    // few frames, and the button stays busy and the page turns as it begins to fade.
    const showSoftly = () =>
      sceneDissolve.after(show, {
        milliseconds: 450,
        settle: 3,
        onFade() {
          if (ticket === lookTicket) busy(false);
          turnPage();
        },
      });
    lookButtons.forEach((entry) => setBusy(entry, false));
    setBusy(placesToggle, false);
    // Never a plain frame: until the look's own code is here (print-look.mjs LOOK_CODE) the shown
    // look stays, the button is busy, and the choice is made again when the code lands (unless a
    // later choice replaced it). A failed fetch leaves the shown look.
    if (!printLook.ready(next)) {
      busy(true);
      printLook
        .loadDrawing(next)
        .catch(() => {})
        .then(() => {
          if (ticket !== lookTicket || disposed) return;
          busy(false);
          if (printLook.ready(next)) chooseDrawing(next, page);
        });
      return;
    }
    // Before the scene draws, or for a look already prepared, the change is made at once (softly
    // while the scene is drawing); otherwise the chosen button is busy while the look prepares.
    if (!compositionReady || preparedLooks.has(next) || !DRAWN_LOOKS.includes(next)) {
      if (compositionReady && sceneDissolve && next !== printLook.look) showSoftly();
      else {
        show();
        turnPage();
      }
      return;
    }
    busy(true);
    afterPaint(() =>
      prepareLook(next)
        .catch(() => {})
        .then(() => {
          if (ticket !== lookTicket || disposed) return busy(false);
          if (sceneDissolve) showSoftly();
          else {
            busy(false);
            show();
            turnPage();
          }
        })
    );
  };
  listen(window, "siteArtChange", (event) => {
    if (!pageFollows) chooseDrawing(event.detail.look);
  });
  if (heatSeatButton) listen(heatSeatButton, "click", useThermalSeat);
  if (heatSwingTools) listen(heatSwingTools.querySelector("[data-world-heat-swing]"), "click", pushThermalSwing);
  for (const button of lookButtons)
    listen(button, "click", () => {
      const next = button.dataset.worldDrawing;
      if (window.siteArt?.worlds.some((entry) => entry.id === next) && window.siteArt.look !== next)
        chooseDrawing(next, () => window.siteArt.set(next));
      else chooseDrawing(next);
      if (visit) {
        ui.querySelector("[data-world-places]").open = false;
        ui.querySelector("[data-world-visit-return]").focus({ preventScroll: true });
      }
    });
  const syncVisit = bindVisitorRailUi(ui, listen, {
    start: startVisit,
    cancel: cancelPendingVisit,
    stop: stopVisit,
    togglePause() {
      if (!visit) return;
      visit.player.pause(!visit.player.state.paused);
      requestFrame();
    },
    seek({ seconds, view }) {
      if (!visit) return;
      refreshVisitBlocks();
      visit.player.pause();
      sceneFoley.resetWalk();
      if (view !== undefined) visit.player.seekView(view);
      else visit.player.seek(seconds);
      requestFrame();
    },
    skip(direction) {
      if (!visit) return;
      refreshVisitBlocks();
      sceneFoley.resetWalk();
      visit.player.skip(direction);
      requestFrame();
    },
  });
  if (labEnabled) {
    container.labScene.visitorRailPrograms = () => {
      const itinerary = visitorRailShots(config);
      const clearance = visitClearance();
      return {
        film: compileVisitorRail(itinerary.shots, itinerary.landmarks, clearance),
        boat: compileVisitorRail(itinerary.boat, itinerary.landmarks, clearance),
      };
    };
    container.labScene.exportStaticLightSnapshot = (signature) => staticLightField?.exportSnapshot({ signature });
    container.labScene.captureInkStudy = async (surfaceInk = true) => {
      const { captureInkStudy } = await import("./ink-study.mjs");
      return captureInkStudy({ world, camera, sun, surfaceInk });
    };
    container.labScene.captureStillPhoto = async (samples = 8) => {
      const { captureStillPhoto } = await import("./still-photo.mjs");
      // A spatial reference cannot contain history from a different jitter sequence.
      const temporalWasEnabled = finish?.evidence.temporal?.requested;
      finish?.setTemporalEnabled(false);
      try {
        return await captureStillPhoto({
          renderer,
          camera,
          samples,
          isFrozen: () => Boolean(!disposed && compositionReady && (paused || reduced) && routine && !routine.live),
          stateKey: () =>
            JSON.stringify([
              elapsed,
              routine?.minute,
              currentRoom,
              avatarId,
              camera.position.toArray(),
              camera.quaternion.toArray(),
              camera.fov,
              camera.aspect,
              camera.uuid,
              desiredTarget.toArray(),
              yaw,
              pitch,
              desiredRadius,
              desiredFov,
              currentRecord,
              displayedVinylRecord,
              pendingVinylRecord,
              renderer.info.memory,
              labSettings,
              renderer.domElement.width,
              renderer.domElement.height,
              look,
            ]),
          renderFrame: () => {
            if (disposed) return;
            withoutContactLighting(finish?.contactLighting, () =>
              pacific?.reflect(camera, style === "realistic" && currentRoom === "outside" && labSettings.reflection)
            );
            interiorReflections?.update(camera, { room: currentRoom });
            walkPresence?.withoutHead(() => {
              if (style === "realistic" && finish) finish.render(camera, currentRoom === "outside" && !animalFocus);
              else renderer.render(scene, camera);
            });
          },
        });
      } finally {
        finish?.setTemporalEnabled(temporalWasEnabled);
        finish?.resetTemporal("still photo");
      }
    };
    container.labScene.printLook = printLook;
    // Ask for an adaptive-resolution factor as the governor would, at the end of the next moving
    // frame. The lab then holds that factor; `null` hands it back to the governor.
    container.labScene.stepResolution = (factor) => {
      labHolds = factor !== null;
      labFactor = factor;
      requestFrame();
    };
    let surfStudyTime = 0;
    container.labScene.captureSurfTime = (seconds) => {
      if (!(reduced || paused) || !Number.isFinite(seconds) || seconds < surfStudyTime || seconds > 16) return false;
      while (surfStudyTime + 0.1 <= seconds) {
        surfStudyTime += 0.1;
        pacific?.update(surfStudyTime);
      }
      surfStudyTime = seconds;
      pacific?.update(seconds);
      requestFrame();
      return true;
    };
    container.labScene.surfEvidence = (x, z) => pacific?.surfEvidence(x, z);
    container.labScene.classifyWaterAt = (x, y, z) => pacific?.classifyWaterAt(x, y, z);
    container.labScene.sectionCut = sectionCut;
    container.labScene.setTemporalEnabled = (value) => {
      finish?.setTemporalEnabled(value);
      requestFrame();
    };
    const output = ui.querySelector("[data-world-study-output]");
    const status = ui.querySelector("[data-world-study-status]");
    for (const [selector, capture] of [
      [
        "[data-world-photo]",
        async () => {
          const { canvas, evidence } = await container.labScene.captureStillPhoto();
          return [{ image: canvas.toDataURL("image/png"), label: "8-sample still photo", evidence }];
        },
      ],
      [
        "[data-world-ink]",
        async () => [
          { ...(await container.labScene.captureInkStudy(false)), label: "Screen-space ink · static geometry" },
          { ...(await container.labScene.captureInkStudy(true)), label: "Surface ink · static geometry" },
        ],
      ],
    ]) {
      const button = ui.querySelector(selector);
      if (!button || !output || !status) continue;
      listen(button, "click", async () => {
        button.disabled = true;
        status.textContent = "Preparing the study…";
        try {
          const results = await capture();
          if (disposed) return;
          output.replaceChildren();
          for (const result of results) {
            const figure = document.createElement("figure"),
              image = document.createElement("img"),
              caption = document.createElement("figcaption");
            image.src = result.image;
            image.alt = result.label;
            image.style.width = "100%";
            caption.textContent = result.label;
            figure.append(image, caption);
            output.append(figure);
          }
          container.labScene.lastStudy = results.map((result) => result.evidence);
          status.textContent = "Study ready. The active home keeps its Realistic treatment.";
        } catch (error) {
          status.textContent = error.message;
        } finally {
          button.disabled = false;
          requestFrame();
        }
      });
    }
  }
  // Lab only: compare the next frame's cached sun shadow with a full redraw of it (shadow-cache.mjs).
  if (labEnabled)
    container.labScene.verifyShadowCache = () => {
      const result = shadowCache?.verify() ?? null;
      requestFrame();
      return result;
    };
  // Lab only: stand the walker somewhere ({ position: [x, foot, z], yaw, pitch }); false if no room there.
  if (labEnabled) container.setLabWalk = (pose) => walkMode?.labPlace(pose) ?? false;
  // Lab only: run today's training session from a chosen second (null returns to the clock).
  if (labEnabled)
    container.setLabSessionSeconds = (seconds) => {
      labSession = seconds == null ? null : { seconds, start: elapsed };
      sequencePose = null;
      requestFrame();
    };
  if (labEnabled)
    container.setLabCamera = ({ target: at, yaw: y, pitch: p, radius: r, fov, free = true }) => {
      labFreeCamera = free;
      if (Number.isFinite(fov)) desiredFov = clamp(fov, 24, 80);
      desiredTarget.fromArray(at);
      yaw = y;
      pitch = p;
      desiredRadius = r;
      explore.explore();
      followClock = false;
      requestFrame();
    };
  // Lab only: switch the quality tier now, to compare tiers and time a switch (quality.mjs).
  if (labEnabled) container.setQualityTier = (tier) => Boolean(quality?.set(tier, "lab") && (applyQuality(tier), true));
  // Read the cut again when a recording finishes decoding. A slow connection
  // can span an edit, a scrub or the visitor leaving the film.
  container.getFilmPlayback = () => {
    if (visit?.kind !== "film") return null;
    const state = visit.player.state;
    return { shot: state.shot, nextShot: state.nextShot, shotSeconds: state.shotSeconds, playing: !reduced && !paused && !state.paused };
  };
  container.getListeningPlayback = cabinetPlayback;
  container.finishListeningRecord = () => {
    if (!houseRecord.tracking || !spinning) return;
    houseRecord.finish();
    callbacks.toggleSpin?.();
  };
  container.getSceneEvidence = () => ({
    hourShot: {
      ...hourShotEvidence,
      shown: freeLook?.hourShot ?? null,
      look: freeLook?.look ?? null,
      moving: Boolean(shotMove),
      fullscreen: fullscreen.mode ?? null,
    },
    ready: container.dataset.sceneState === "ready",
    style,
    avatarId,
    portrait: world.getObjectByName("Capybara beach party print")?.material.map?.image?.src || null,
    currentRoom,
    activity: routine?.id,
    activityFloor: config?.rooms.find((r) => r.id === routine?.room)?.floor,
    activityOffset: config?.rooms.find((r) => r.id === routine?.room)?.offset,
    traveling: Boolean(travel),
    navigation: travel
      ? {
          progress: clamp((elapsed - travel.start) / travel.duration, 0, 1),
          duration: travel.duration,
          length: travel.journey?.length || travel.route.length,
          phase: travel.phase || null,
          position: actor.position.toArray(),
          plantedFeet: plantedFeet?.evidence(),
        }
      : null,
    bedTransfer: {
      bound: Boolean(avatarContacts && plantedFeet),
      enabled: verifiedRoomTransfer(
        config?.rooms.find((room) => room.bedTransfer),
        avatarId
      ),
      error: transferSourceError,
      clothFit: bedSeatFit,
    },
    animationSeconds: elapsed,
    fullscreen: fullscreen.mode,
    palette: routine?.palette,
    daylight: daylight ? { ...daylight, location: LA_JOLLA } : null,
    clockMode: routine?.live ? "now" : "preview",
    following: explore.following && followClock,
    animation: container.dataset.animation,
    activityPhase: sequencePose?.phase || null,
    cupOwner: sequencePose?.cup && !walkMode?.active ? "hand" : "counter",
    weightOwner: gymProps?.evidence().weightOwner || (sequencePose?.weight ? "hand" : "rack"),
    cupPosition: coffeeCup?.position.toArray() || null,
    weightPosition: gymProps?.evidence().weightPosition || null,
    gym: gymProps
      ? {
          ...gymProps.evidence(),
          cardio: cardioStations?.evidence(),
          collectorFaces: [...trainingCollectorFaces.values()],
          dashboard: gymDashboard?.evidence(),
          lift: sequencePose?.lift?.name || null,
          segment: sequencePose?.segment || null,
          rep: sequencePose?.rep || null,
        }
      : null,
    liftHead: liftRig ? { min: liftRig.dims.head.min.toArray(), max: liftRig.dims.head.max.toArray() } : null,
    // Placement is separate from the animated Root bone (seated clips lower that bone).
    actorPosition: actor ? actor.position.toArray() : null,
    actorFacing: actor ? actor.rotation.y : null,
    gripDrift: handContacts?.evidence() || [],
    gripTargetMode: activeGripOffsets?.[sequencePose?.clip] ? "anatomical-wrist" : "equipment-anchor",
    characterPerformance: characterPerformance?.evidence(),
    garment: garmentEvidence(),
    animations: actions ? [...actions.keys()] : [],
    roomCount: rooms.size,
    actorCount: actor ? 1 : 0,
    frames,
    loading: {
      waitingForReturn: Boolean(resumeOpening),
      coastPreview: coastPreview?.geometry.index.count / 3 || 0,
      stages: startupStages.map((stage) => ({ ...stage })),
      wholeHomeWarmup: wholeHomeWarmup && { ...wholeHomeWarmup },
      firstFrameMilliseconds,
      models: modelTimings.map((timing) => ({ ...timing })),
      streamedDetails: {
        ready: [...detailRoots.keys()],
        pending: [...detailPending.keys()],
        ...(detailTimings && { timings: Array.from(detailTimings, ([file, timing]) => ({ file, ...timing })) }),
        ...(overviewTiming && { overview: { ...overviewTiming } }),
      },
      progress: { ...progressFill },
      lightCache: { ...lightCache },
    },
    frameTiming: {
      samples: frameTimings.length,
      scope: "Consecutive moving frames, including intervals >=500ms; reset after visibility/pause changes.",
      medianFrameMs: quantile("interval", 0.5),
      p95FrameMs: quantile("interval", 0.95),
      maximumFrameMs: quantile("interval", 1),
      medianSubmitMs: quantile("submit", 0.5),
      p95SubmitMs: quantile("submit", 0.95),
      maximumSubmitMs: quantile("submit", 1),
    },
    framePending: Boolean(frame),
    drawCalls: renderer?.info.render.calls,
    triangles: renderer?.info.render.triangles,
    resources: renderer ? { ...renderer.info.memory } : {},
    projection: camera.isOrthographicCamera ? "orthographic" : "perspective",
    coastDetail: style,
    look: { ...look },
    companion: worldCompanion?.evidence(),
    ecology: pacific?.evidence(),
    underwater: pacific?.underwaterEvidence(),
    rendering: finish?.evidence,
    thermalSeat: { ...seatHeat.sample(), points: heatChair?.points.map((point) => point.toArray()) ?? null },
    thermalSwing: heatSwing?.evidence() ?? null,
    thermal: printLook.thermalEvidence() ?? null,
    section: sectionCut?.evidence() ?? null,
    roofLift: roofLift.evidence(),
    simulation: {
      arrivalRill: arrivalRill?.evidence(),
      gardenRill: gardenRill?.evidence(),
      rain: { ...coastalRain?.evidence(), ocean: pacific?.rainEvidence() },
      infinityPool: infinityPool
        ? {
            ...infinityPool.evidence(),
            activity:
              routine?.sequence === "pool" && sequencePose
                ? {
                    ...sequencePose,
                    entrySeconds: poolVisit?.entrySeconds,
                    duration: poolVisit?.duration,
                    supportScope: "activity-local; excluded from first-person Walk",
                  }
                : null,
          }
        : null,
      skin: skinDiffusion?.evidence,
      onsen: onsenWater
        ? {
            ...onsenWater.evidence(),
            stroke: poolStroke?.evidence(),
            optics: {
              ior: water.material.ior,
              transmission: water.material.transmission,
              thicknessMeters: water.material.thickness,
              attenuationDistanceMeters: water.material.attenuationDistance,
              method: "Three r164 screen-space refracted background / Beer-Lambert attenuation",
              path: "refracted ray to floor or round wall",
              reflectionSource: "environment, with steam depth and transmission colour on perspective views above low quality",
              extraBackgroundPass: true,
              opaqueShadow: water.castShadow,
              normalDepthOccluder: !water.userData.noContactOcclusion,
            },
          }
        : null,
      wind: coastalWind ? { ...coastalWind.evidence(), coast: coastWind.evidence() } : null,
      curtains: curtainRig?.evidence() ?? null,
      bedroomCurtains: bedroomCurtains?.evidence() ?? null,
      practicals: warmPracticals?.evidence(),
      installations: lightInstallations?.evidence(),
      interiorReflections: interiorReflections?.evidence(),
      estateDoors: estateDoors?.evidence(),
      cliffLift: cliffLift?.evidence(),
      libraryLadder: libraryLadder?.evidence(),
      facade: {
        doors: facadeDoors.map((d) => ({
          id: d.id,
          scheduledOpen: Boolean(d.scheduledOpen),
          open: d.target !== 0,
          offset: d.offset,
          slideX: d.slideX,
        })),
        glazedMeshes: (() => {
          let count = 0;
          world.traverse((o) => (count += o.userData.glazing ? 1 : 0));
          return count;
        })(),
      },
      lightField: staticLightField ? { ...staticLightField.evidence(), error: lightBakeError } : null,
      interiorExposure: {
        ...interiorExposure.evidence(),
        meter: {
          mode: walkPlace === "arrival-hall" ? "arrival-hall" : exposureMeter === exposurePoint ? "eye" : "room-subject",
          point: [...exposureMeter],
        },
      },
      steam: steamVolume
        ? { ready: steamReady, setupMilliseconds: steamSetupMilliseconds, visible: steamVolume.object.visible, ...steamVolume.evidence() }
        : null,
    },
    backdropImages: 0,
    visitorRailGeometry: visitReady(),
    visitorRail: visit ? { kind: visit.kind, ...visit.player.state, pose: visitFrame(visit.player.pose) } : null,
    camera: camera.position.toArray(),
    orbitFocusNDC: target.clone().project(camera).toArray(),
    cameraOrbit: { yaw: cameraYaw, pitch: cameraPitch, radius },
    freeLook: freeLook ? { position: freeLook.position.toArray(), yaw: freeLook.shownYaw, pitch: freeLook.shownPitch } : null,
    cameraVelocity: cameraMotion.evidence(),
    cameraFov: perspective.fov,
    cameraEnvelope: config ? cameraEnvelope() : null,
    // Navigation (camera.mjs): the spring arm's length against the orbit radius, the collision
    // field it reads, the outside terrain lift, coasting velocities, and the far-view planes.
    cameraArm: {
      active: config ? armActive() : false,
      distance: armShown,
      wanted: armWanted,
      limited: armShown !== null && armShown < radius - 0.01,
      minimum: config && armActive() ? minimumArm() : null,
      lift: outsideLift,
    },
    cameraCollision: cameraField
      ? {
          ...cameraField.evidence(),
          cameraFlags: cameraField.ready ? cameraField.grid.flagAt(camera.position.x, camera.position.y, camera.position.z) : null,
        }
      : null,
    cameraInertia: inertia.evidence(),
    cameraClip: { near: perspective.near, far: perspective.far, fogNear: scene.fog?.near ?? null, fogFar: scene.fog?.far ?? null },
    panReach: config ? panReach() : null,
    target: target.toArray(),
    currentRecord,
    spinning,
    recordMechanics: recordMotion.evidence(),
    displayedVinylRecord,
    vinylCuePending: pendingVinylRecord !== null,
    vinylTransfer,
    dropped: [...dropped],
    focused: container.dataset.focusedDeskObject || null,
    inspection: animalFocus ? { id: animalFocus.id, name: animalFocus.name, radius: animalFocus.radius, arrival: animalFocus.arrival } : null,
    neighbours: (pacific?.neighbours() || []).map(({ id, name, worldCenter, radius, faceAnchorSource }) => {
      const projected = new THREE.Vector3(...worldCenter).project(camera);
      return {
        id,
        name,
        worldCenter,
        radius,
        faceAnchorSource,
        projected: { x: (projected.x + 1) / 2, y: (1 - projected.y) / 2, depth: projected.z },
      };
    }),
    canvasWidth: renderer?.domElement.width,
    canvasHeight: renderer?.domElement.height,
    resolution: resolution?.evidence() ?? null,
    quality: quality
      ? { ...quality.evidence(), settings: qualitySettings(), memoryBytes: qualityMemory(), lastSwitch: qualitySwitch && { ...qualitySwitch } }
      : null,
    detail: detail ? { ...detail, shadowMap: sun.shadow.mapSize.x } : null,
    walk: walkMode?.evidence() ?? null,
    walkPresence: walkPresence?.evidence() ?? null,
    entranceCull: entranceCull?.evidence(),
    shadowCache: shadowCache?.evidence() ?? null,
    furniture: furniture?.evidence() ?? null,
    terraceHearth: terraceHearth.evidence(),
    dining: dining?.evidence() ?? null,
    prop: selectedProp
      ? {
          kind: selectedProp.userData.kind,
          position: selectedProp.getWorldPosition(new THREE.Vector3()).toArray(),
          size: new THREE.Box3().setFromObject(selectedProp).getSize(new THREE.Vector3()).toArray(),
          ancestorsVisible: (() => {
            let o = selectedProp;
            while (o) {
              if (!o.visible) return false;
              o = o.parent;
            }
            return true;
          })(),
        }
      : (dining?.heldProp() ?? null),
    targets: picks
      .filter((o) => o.visible && o.parent)
      .map((o) => {
        const point = (
          o.userData.action?.type === "training-screen"
            ? new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())
            : o.getWorldPosition(new THREE.Vector3())
        ).project(camera);
        return { ...o.userData.action, x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
      }),
    joints: actor
      ? Object.fromEntries(
          (() => {
            const a = [];
            actor.traverse((o) => {
              if (o.isBone && /Root|Hips|Hand|Foot|Head/.test(o.name)) a.push([o.name, o.getWorldPosition(new THREE.Vector3()).toArray()]);
            });
            return a;
          })()
        )
      : {},
  });

  return {
    preload() {
      /* Scene assets are requested only after choosing 3D. */
    },
    async setVisible(value) {
      const ticket = ++activation;
      visible = value;
      if (!value) crown?.release();
      if (!value) cancelPendingRoom();
      if (!value) gymDashboard?.close();
      if (!value) companion.paused = false;
      container.classList.toggle("is-visible", value);
      container.setAttribute("aria-hidden", String(!value));
      ui.hidden = !value;
      ui.inert = !value;
      if (!value) fullscreen.exit();
      if (value) {
        resumeOpening?.();
        try {
          await initialize();
          // The same model load can span a return to 2D and another visit.
          if (disposed || !visible || ticket !== activation) return;
          resize();
          resumeRoutine();
          requestFrame();
        } catch {
          /* The 2D recovery event handles this. */
        }
      } else cancelFrame();
    },
    setActiveRecord(index) {
      if (currentRecord !== index) {
        if (spinning && !reduced) recordMotion.cue(true);
        pendingVinylRecord = index;
      }
      currentRecord = index;
      if (renderer) updateRecords();
    },
    setSpinning(value) {
      spinning = value;
      if (!value) houseRecord.lift();
      if (spinButton) {
        spinButton.textContent = value ? "Pause record" : "Spin record";
        spinButton.setAttribute("aria-pressed", String(value));
      }
      recordMotion.setPlaying(value);
      if (value && pendingVinylRecord !== null && !reduced) recordMotion.cue(true);
      if (reduced) recordMotion.compose();
      container.dataset.recordSpinning = String(value);
      requestFrame();
    },
    setDroppedRecords(indices) {
      dropped = [...indices];
      if (renderer) updateRecords();
    },
    setCallbacks(value) {
      callbacks = value;
    },
    resetView() {
      clearFocus();
      setRoom("study");
    },
    setStyle,
    setAvatar,
    setRoom,
    setTimePreview(minute) {
      explore.setTime(minute, true);
      updateRoutine(true);
    },
    returnToNow() {
      explore.now();
      followClock = true;
      updateRoutine(true);
    },
    dispose() {
      disposed = true;
      if (openPaper) openPaper.hidden = true;
      if (papers) papers.hidden = true;
      resumeOpening?.();
      opening?.cancel();
      avatarTicket++;
      cancelFrame();
      clearInterval(clockTimer);
      cleanup.forEach((fn) => fn());
      terraceHearth.dispose();
      modelRequests.forEach((request) => request.abort());
      lightBakeAbort.abort();
      staticLightField?.dispose();
      interiorReflections?.dispose();
      mixer?.stopAllAction();
      characterPerformance?.dispose();
      onsenWater?.dispose();
      warmPracticals?.dispose();
      steamVolume?.dispose();
      skinDiffusion?.dispose();
      coastalWind?.dispose();
      curtainRig?.dispose();
      bedroomCurtains?.dispose();
      liftRig?.release();
      [...world.children].forEach(release);
      resources.forEach((r) => r.dispose());
      art.dispose();
      pacific?.dispose();
      finish?.dispose();
      sectionCut?.dispose();
      roofLift.dispose();
      decoder.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
      delete container.stagePageLook;
      delete container.getSceneEvidence;
      delete container.getFilmPlayback;
      delete container.getListeningPlayback;
      delete container.finishListeningRecord;
    },
  };
}
