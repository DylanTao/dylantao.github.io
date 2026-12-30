import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../assets/js/home.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
function section(from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
}

// Run the page's image loader, initial selection, reveal and dropped card with no browser.
function visit({ connection, reduced = false, mode = "2d" } = {}) {
  const requests = [];
  const records = Array.from({ length: 4 }, (_, i) => ({ src: i + ".webp", cover: i + ".jpg", track: {} }));
  const element = () => ({
    dataset: {},
    classList: { add() {}, remove() {} },
    style: { setProperty() {} },
    setAttribute() {},
    addEventListener() {},
    append(child) {
      this.firstChild = child;
    },
  });
  const context = {
    records,
    navigator: { connection },
    stage: { dataset: { deskMode: mode } },
    document: { createElement: element },
    window: { matchMedia: () => ({ matches: reduced }), requestAnimationFrame() {} },
    Image: class {
      addEventListener() {}
      set src(url) {
        requests.push([url, this.fetchPriority]);
      }
    },
    portrait: element(),
    hoverLayer: element(),
    deskScene: { setActiveRecord() {} },
    recordScene: { setRecord() {}, setVisible() {} },
    syncRecordControls() {},
    syncRecordTheme() {},
    setPreviewing() {},
    trackElement: null,
    recordDeskVisible: () => false,
    recordIndex: 0,
    imageTicket: 0,
  };
  const actions = vm.runInNewContext(
    [
      section("    const preloadedRecords =", "    const droppedRecords ="),
      section("    const selectRecord =", "    const hideRecord ="),
      section("    const createRecordCard =", "    const pulseAlreadyFound ="),
      section("    selectRecord(0);\n    let initialDeskMode", "    let initialDeskMode"),
      "({show: (index) => showRecord(index,{vinyl:true}), drop: (i) => createRecordCard(records[i], i, 1)})",
    ].join("\n"),
    context
  );
  return { ...actions, requests, jackets: () => requests.filter(([url]) => url.endsWith(".jpg")) };
}

test("a cold visit and a preview load only the vinyl artwork", async () => {
  const page = visit();
  assert.deepEqual(
    page.requests.map(([url]) => url),
    ["0.webp", "1.webp", "2.webp", "3.webp"]
  );
  await page.show(0);
  await page.show(2);
  assert.deepEqual(page.jackets(), []);
});
test("only a discovered card requests a jacket, over the same record artwork", async () => {
  for (const options of [{}, { connection: { saveData: true } }, { reduced: true }, { mode: "3d" }]) {
    const page = visit(options);
    for (const i of [3, 1, 2, 0]) {
      await page.show(i);
      assert.equal(page.drop(i).firstChild.style.backgroundImage, `url("${i}.jpg"), url("${i}.webp")`);
    }
    assert.deepEqual(page.jackets(), []);
  }
});
