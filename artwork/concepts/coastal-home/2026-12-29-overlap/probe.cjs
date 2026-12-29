const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const fixture = (p) => fs.readFileSync(path.join(__dirname, "overlap", p), "utf8");
const controller = fixture("controller.mjs"),
  driver = fixture("program-warmup.mjs");
const build = new Function(
  "prepareFramePrograms",
  "fullscreen",
  "labEnabled",
  `
  let disposed=false, programPending=0, programQueue=Promise.resolve(), programProbe={}, compositionReady=true;
  const renderer={}, scene={}, camera={}, finish=null;
  ${controller.slice(controller.indexOf("function compilePrograms("), controller.indexOf("// The loading sketch (loading-sketch.mjs)"))}
  return {compilePrograms,pending:()=>programPending,abort:()=>{disposed=true}};
`
);
const mkq = new Function(
  "programAlive",
  driver.slice(driver.indexOf("function programsOf"), driver.indexOf("// Normally reserve half")) + ";return createCompileQueue"
)((p) => p?.program !== undefined);
const tick = () => new Promise((r) => setImmediate(r));
async function schedule({ fullscreen = true, lab = false, broken = false, dispose = false, furniture = true } = {}) {
  let after,
    launched = [],
    sawComplete = false;
  const pending = new Promise((r) => (after = r));
  const api = build(
    async (r, s, c, { roots, onSubmitted, shouldContinue }) => {
      launched.push(roots.length);
      assert(shouldContinue());
      if (roots.length === 1) {
        if (broken) throw Error("fixture");
        onSubmitted?.();
        await pending;
      }
    },
    { mode: fullscreen },
    lab
  );
  const fine = api.compilePrograms(null, { roots: [1], furniturePass: furniture }).then(() => (sawComplete = true));
  const rooms = api.compilePrograms(null, { roots: [2, 3] });
  if (dispose) api.abort();
  await tick();
  if (dispose) assert.deepEqual(launched, []);
  else if (broken || (fullscreen && furniture && !lab)) assert.deepEqual(launched, [1, 2]);
  else assert.deepEqual(launched, [1]);
  if (!dispose && !broken) {
    assert.equal(sawComplete, false);
    assert.equal(api.pending(), launched.length === 2 ? 1 : 2);
  }
  after();
  await Promise.all([fine, rooms]);
  assert.equal(api.pending(), 0);
  assert.deepEqual(launched, dispose ? [] : [1, 2]);
}
async function links({ loss = false, retired = false, replaced = false } = {}) {
  let glLost = false,
    polls = 0,
    n = 0,
    ready = false;
  const program = {
    program: {},
    isReady() {
      polls++;
      return ready;
    },
    getUniforms() {
      n++;
    },
    getAttributes() {},
  };
  const material = { programs: new Map([["k", program]]) };
  const r = { getContext: () => ({ isContextLost: () => glLost }), properties: { get: (m) => m } };
  const compile = () => {
    const q = mkq(r, 500, () => true);
    q.add([material]);
    return q.drain(0);
  };
  const visits = [compile(), compile()];
  assert.equal(polls, 2);
  if (retired) program.program = undefined;
  if (loss) glLost = true;
  ready = true;
  assert.deepEqual(await Promise.all(visits), [!loss, !loss]);
  assert.equal(n, retired || loss ? 0 : 1);
  if (loss || retired) {
    assert.equal(polls, 2);
    return;
  }
  if (replaced) program.program = {};
  assert(await compile());
  assert.equal(n, replaced ? 2 : 1);
}
(async () => {
  for (const opts of [{}, { fullscreen: false }, { lab: true }, { dispose: true }, { broken: true }, { furniture: false }]) await schedule(opts);
  for (const opts of [{}, { replaced: true }, { retired: true }, { loss: true }]) await links(opts);
  console.log("6 submission/disposal cases and 4 shared-link/loss cases passed");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
