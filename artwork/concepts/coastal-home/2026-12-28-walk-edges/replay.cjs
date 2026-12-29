const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const { execFileSync } = require("node:child_process");
const base = "http://127.0.0.1:8080",
  c = ".jekyll-cache/pace",
  source = "assets/js/home-scene/colliders.mjs";
(async () => {
  const browser = await chromium.launchPersistentContext(c + "/inputs", { args: ["--disable-gpu"] });
  try {
    const p = browser.pages()[0];
    const before = execFileSync("git", ["show", "92cf65f51:" + source], { encoding: "utf8" });
    const after = fs.readFileSync(source, "utf8");
    const count = process.argv[2] === "--count";
    await p.route("**/*", (r) => r.fulfill({ body: "<title>Walk field replay</title>", contentType: "text/html" }));
    await p.goto(base);
    const result = await p.evaluate(
      async ({ before, after, pairs }) => {
        const req = indexedDB.open("walkEdges", 1);
        const db = await new Promise((res, rej) => {
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
        });
        const read = db.transaction("gate", "readonly").objectStore("gate").get("packets");
        const packets = await new Promise((res, rej) => {
          read.onsuccess = () => res(read.result);
          read.onerror = () => rej(read.error);
        });
        db.close();
        if (packets?.filter((p) => p.type === "snapshot").length !== 2 || packets[0].type !== "init") throw Error("Capture the entrance first");
        const workerCode = function () {
          let packets;
          self.onmessage = ({ data }) => {
            if (data.packets) packets = data.packets;
            // Counting and timing run in separate workers. Never wrap the timed calls.
            let lengths = 0;
            if (data.count) {
              const hypot = Math.hypot;
              Math.hypot = (...values) => {
                lengths++;
                return hypot(...values);
              };
            }
            const outputs = [],
              started = performance.now(),
              field = createWalkField(packets[0].bounds);
            for (const packet of packets) {
              if (packet.type === "batch") for (const job of packet.jobs) field.addGeometry(job);
              if (packet.type !== "snapshot") continue;
              const snapshot = field.snapshot();
              outputs.push({ snapshot, value: data.count ? lengths : performance.now() - started });
            }
            self.postMessage(
              outputs,
              outputs.flatMap(({ snapshot }) => [snapshot.lo.buffer, snapshot.hi.buffer, snapshot.count.buffer, snapshot.surface.buffer])
            );
          };
        };
        const workers = [before, after].map((source) => {
          const url = URL.createObjectURL(new Blob([source, "\n(", workerCode.toString(), ")()"], { type: "application/javascript" }));
          return new Worker(url, { type: "module" });
        });
        const runs = [];
        let expected;
        for (let pair = 0; pair <= pairs; pair++)
          for (const key of pair % 2 ? [1, 0] : [0, 1]) {
            const w = workers[key];
            const maps = await new Promise((res, rej) => {
              w.onerror = (e) => rej(Error(e.message));
              w.onmessage = ({ data }) => res(data);
              w.postMessage(pair === 0 ? { packets, count: pairs === 0 } : {});
            });
            if (!expected) expected = maps;
            else
              for (const [i, { snapshot }] of maps.entries()) {
                const ref = expected[i].snapshot;
                if (JSON.stringify(ref.stats) !== JSON.stringify(snapshot.stats)) throw Error("Sample counts changed");
                for (const name of ["lo", "hi", "surface", "count"]) {
                  const a = new Uint8Array(ref[name].buffer),
                    b = new Uint8Array(snapshot[name].buffer);
                  if (a.length !== b.length) throw Error("Length mismatch");
                  for (let j = 0; j < a.length; j++) if (a[j] !== b[j]) throw Error([pair, i, name, j].join(" "));
                }
              }
            runs.push([pair, key ? "after" : "before", ...maps.map((m) => +m.value.toFixed(2))]);
          }
        workers.forEach((w) => w.terminate());
        return {
          runs,
          fields: expected.map(({ snapshot }) => ({
            ...snapshot.stats,
            bytes: snapshot.lo.byteLength + snapshot.hi.byteLength + snapshot.surface.byteLength + snapshot.count.byteLength,
          })),
        };
      },
      { before, after, pairs: count ? 0 : 12 }
    );
    console.log(browser.browser().version(), result.fields);
    console.table(result.runs);
    if (count) return;
    for (const column of [2, 3]) {
      const series = ["before", "after"].map((label) => result.runs.filter((row) => row[0] && row[1] === label).map((row) => row[column]));
      const wins = series[1].filter((n, i) => n < series[0][i]).length;
      console.log(
        column,
        series.map((a) => {
          a.sort((x, y) => x - y);
          return (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2;
        }),
        wins
      );
    }
    fs.writeFileSync(path.join(c, "runs.csv"), ["pair,version,nearby_ms,complete_ms", ...result.runs.map((r) => r.join(","))].join("\n") + "\n");
  } finally {
    await browser.close();
  }
})();
