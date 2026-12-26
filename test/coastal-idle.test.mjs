import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../assets/js/home.js", import.meta.url), "utf8");
const start = source.indexOf("  const homeControllerURL = ");
const end = source.indexOf("  const portrait = ", start);
assert.ok(start > 0 && end > start);

function visit(overrides = {}) {
  const fast = { effectiveType: "4g", saveData: false, downlink: 10 };
  const connection = overrides.network === null ? undefined : { ...fast, ...overrides.network };
  const location = new URL("https://example.org/al-folio/");
  const queued = new Set(),
    events = new Map(),
    fetches = [],
    scripts = [];
  if (connection) connection.addEventListener = (key, fn) => events.set(key, fn);
  const state = { pressed: false, intent: true };
  const button = { addEventListener: (key, fn) => events.set(key, fn), getAttribute: () => String(state.pressed), matches: () => state.intent };
  const document = {
    readyState: "loading",
    visibilityState: overrides.hidden ? "hidden" : "visible",
    addEventListener: (key, fn) => events.set(key, fn),
    head: { append: (node) => scripts.push(node) },
    createElement: () => ({
      remove() {
        scripts.length = 0;
      },
    }),
  };
  const queue = (callback) => {
    queued.add(callback);
    return callback;
  };
  const cancel = (callback) => queued.delete(callback);
  const window = {
    addEventListener: (key, fn) => events.set(key, fn),
    requestIdleCallback: overrides.noIdle ? undefined : queue,
    cancelIdleCallback: cancel,
    HTMLScriptElement: { supports: (type) => !overrides.noRules && type === "speculationrules" },
  };
  const context = {
    window,
    document,
    location,
    URL,
    AbortController,
    homeScriptBase: new URL("assets/js/home.js", location).href,
    navigator: { onLine: !overrides.offline, connection },
    setTimeout: queue,
    clearTimeout: cancel,
    fetch: async (url, init) => {
      fetches.push([url.href, init.priority]);
      throw new Error("optional hint failed");
    },
  };
  const container = { closest: () => ({ querySelector: () => ({}) }) };
  const controller = vm.runInNewContext(
    source.slice(start, end) + "\nofferHomeHints(button, createDeskCornerSceneController(container, [], []));homeControllerURL;",
    { ...context, button, container }
  );
  const fire = (key, detail = {}) => events.get(key)?.(detail);
  const tick = () => {
    const items = [...queued];
    queued.clear();
    items.forEach((callback) => callback());
  };
  return { document, navigator: context.navigator, state, connection, controller, fetches, scripts, fire, tick };
}

test("only a deliberate approach after load and idle requests the versioned manifest", async () => {
  const v = visit();
  v.fire("pointerenter");
  v.tick();
  assert.deepEqual(v.scripts, []);
  v.fire("load");
  assert.deepEqual(v.scripts, []);
  v.tick();
  assert.equal(v.scripts[0].type, "speculationrules");
  assert.deepEqual(JSON.parse(v.scripts[0].textContent), {
    prefetch: [{ source: "document", where: { href_matches: "https://example.org/al-folio/publications/" }, eagerness: "moderate" }],
  });
  assert.deepEqual(v.fetches, []);
  v.fire("pointerenter");
  v.tick();
  assert.deepEqual(v.fetches, []);
  v.tick();
  v.fire("focus");
  v.tick();
  v.tick();
  await new Promise((resolve) => setImmediate(resolve));
  const version = v.controller.searchParams.get("v");
  assert.ok(version);
  assert.equal(v.controller.pathname, "/al-folio/assets/js/home-scene/controller.mjs");
  assert.deepEqual(v.fetches, [["https://example.org/al-folio/assets/models/home/manifest.json?v=" + version, "low"]]);
});

test("hidden, offline, save-data, metered, slow and unsupported visits keep ordinary loading", () => {
  for (const config of [
    { hidden: true },
    { offline: true },
    { noIdle: true },
    { network: null },
    ...[{ saveData: true }, { metered: true }, { effectiveType: "3g" }, { effectiveType: "2g" }, { downlink: 2 }, { type: "cellular" }].map(
      (network) => ({ network })
    ),
  ]) {
    const v = visit(config);
    v.fire("load");
    v.tick();
    v.fire("pointerenter");
    v.tick();
    v.tick();
    assert.deepEqual(v.scripts, []);
    assert.deepEqual(v.fetches, []);
  }
});

test("leaving the switch, touching, clicking, losing eligibility or entering 3D cancel the pending hint", () => {
  for (const action of ["pointerleave", "blur", "click", "touch", "hide", "pressed", "slow", "no-longer-targeted"]) {
    const v = visit();
    v.fire("load");
    v.tick();
    v.fire("pointerenter", { pointerType: action === "touch" ? "touch" : "mouse" });
    v.tick();
    if (action === "hide") v.document.visibilityState = "hidden";
    else if (action === "pressed") v.state.pressed = true;
    else if (action === "slow") v.connection.saveData = true;
    else if (action === "no-longer-targeted") v.state.intent = false;
    else v.fire(action);
    v.tick();
    assert.deepEqual(v.fetches, [], action);
  }
});

test("keyboard intent can warm the manifest independently of speculation rules", () => {
  const v = visit({ noRules: true });
  v.fire("load");
  v.tick();
  v.fire("focus");
  v.tick();
  v.tick();
  assert.equal(v.scripts.length, 0);
  assert.equal(v.fetches.length, 1);
});

test("link hints follow tab and network eligibility without replaying a cancelled approach", () => {
  for (const transition of ["visibility", "connectivity", "metering"]) {
    const v = visit();
    const setEligible = (eligible) => {
      if (transition === "visibility") {
        v.document.visibilityState = eligible ? "visible" : "hidden";
        v.fire("visibilitychange");
      } else if (transition === "connectivity") {
        v.navigator.onLine = eligible;
        v.fire(eligible ? "online" : "offline");
      } else {
        v.connection.metered = !eligible;
        v.fire("change");
      }
    };
    v.fire("load");
    v.tick();
    assert.equal(v.scripts.length, 1);
    for (const afterDelay of [false, true]) {
      v.fire("pointerenter", { pointerType: "mouse" });
      if (afterDelay) v.tick();
      setEligible(false);
      assert.equal(v.scripts.length, 0, transition);
      setEligible(true);
      setEligible(true);
      assert.equal(v.scripts.length, 0, "the restored tab waits for idle");
      v.tick();
      v.tick();
      assert.equal(v.scripts.length, 1, "only one rule after repeated notifications");
      assert.deepEqual(v.fetches, [], "returning to a tab is not fresh intent");
    }
    v.fire("focus");
    v.tick();
    v.tick();
    assert.equal(v.fetches.length, 1);
    setEligible(false);
    setEligible(true);
    v.tick();
    v.fire("focus");
    v.tick();
    v.tick();
    assert.equal(v.fetches.length, 1, "a visit spends at most one manifest hint");
  }
});

test("a background load can offer hints later, only if still eligible at idle", () => {
  const v = visit({ hidden: true });
  v.fire("load");
  v.tick();
  v.document.visibilityState = "visible";
  v.fire("visibilitychange");
  v.navigator.onLine = false;
  v.fire("offline");
  v.tick();
  assert.deepEqual(v.scripts, []);
  v.navigator.onLine = true;
  v.fire("online");
  v.tick();
  assert.equal(v.scripts.length, 1);
  assert.deepEqual(v.fetches, []);
});
