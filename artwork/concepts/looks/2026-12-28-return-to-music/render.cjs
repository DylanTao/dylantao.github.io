// The room's recorded music before master volume. Nothing connects to a speaker.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const git = require("node:child_process").execFileSync;
const assert = require("node:assert/strict");
const output = process.env.OUT || ".jekyll-cache/return-to-music";
const base = "http://music.test";
const moduleFile = "assets/js/sound/coastal-music.mjs";
const label = process.argv[2] || "after";
assert.match(label, /^[a-z0-9-]+$/);
const player = label === "before" ? git("git", ["show", "132c0ae3a:" + moduleFile]) : fs.readFileSync(moduleFile);
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-gpu"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.origin !== base) return route.abort();
      if (u.pathname === "/") return route.fulfill({ body: "<title>Local score</title>", contentType: "text/html" });
      if (u.pathname === "/" + moduleFile) return route.fulfill({ body: player, contentType: "text/javascript" });
      const file = path.resolve("." + u.pathname);
      if (!file.startsWith(path.resolve("assets/audio") + path.sep)) return route.abort();
      return route.fulfill({ body: fs.readFileSync(file), contentType: file.endsWith(".mp3") ? "audio/mpeg" : "application/json" });
    });
    await page.goto(base + "/");
    const { data: result, excerpts } = await page.evaluate(async (old) => {
      const { createCoastalMusic, COASTAL_THEME_LEVELS } = await import("/assets/js/sound/coastal-music.mjs");
      const rate = 48000,
        frames = (s) => Math.round((s * rate) / 128) * 128;
      const decoder = new OfflineAudioContext(1, 128, rate);
      const audio = new Map();
      const looks = Object.keys(COASTAL_THEME_LEVELS);
      const meta = await (await fetch("/assets/audio/coastal-score/score.json")).json();
      for (const look of looks) {
        const file = look === "all-the-windows-open" ? "../desk-records/all-the-windows-open.mp3" : look + ".mp3";
        const bytes = await (await fetch("/assets/audio/coastal-score/" + file)).arrayBuffer();
        audio.set(file, await decoder.decodeAudioData(bytes));
      }
      const first = frames(1.2),
        hold = frames(0.384),
        length = frames(3.5);
      async function take(parts) {
        const c = new OfflineAudioContext(1, length, rate);
        // Run commands exactly between render quanta. Only expose the normal active state and predecoded takes.
        const context = new Proxy(c, {
          get(o, k) {
            if (k === "state") return "running";
            if (k === "decodeAudioData") return (file) => audio.get(file);
            const value = o[k];
            return typeof value === "function" ? value.bind(o) : value;
          },
        });
        const music = createCoastalMusic({ context, dry: c.destination }, { load: async (f) => (f === "score.json" ? meta : f) });
        const commands = async (look) => {
          if (look === null) return music.pause();
          if (look === "hard") return music.pause({ hard: true });
          music.select(look, { explicit: true });
          for (let i = 0; i < 32 && music.evidence().theme !== look; i++) await Promise.resolve();
          if (music.evidence().theme !== look) throw Error("track did not start: " + look);
        };
        await commands(parts[0][1]);
        const tasks = parts.slice(1).map(([frame, look]) =>
          c.suspend(frame / rate).then(async () => {
            if (Math.round(c.currentTime * rate) !== frame) throw Error("Clock is not on chosen sample");
            await commands(look);
            await c.resume();
          })
        );
        const [data] = await Promise.all([c.startRendering(), ...tasks]);
        return data.getChannelData(0);
      }
      const peak = (a, b, from, to, shift = 0) => {
        let n = 0;
        for (let i = from; i < to; i++) n = Math.max(n, Math.abs(a[i] - (b?.[i + shift] ?? 0)));
        return +n.toFixed(9);
      };
      const row = (a, b, after, mark, pair, ms, kind) => ({
        kind,
        pair,
        ms,
        before: peak(a, b, 0, mark),
        atSwitch: peak(a, b, mark, mark + 1),
        quiet: peak(a, null, mark + frames(0.24), mark + hold),
        resumed: peak(a, after, mark + hold + frames(0.735), length, -hold),
        level: peak(a, null, mark + hold + frames(0.735), length),
      });
      const data = [],
        excerpts = {};
      const reference = [];
      for (const id of looks) reference.push(await take([[0, id]]));
      for (let i = 0; i < looks.length; i++) {
        const next = (i + 1) % looks.length;
        const normal = await take([
          [0, looks[i]],
          [first, null],
          [first + hold, looks[i]],
        ]);
        data.push(row(normal, reference[i], reference[i], first, looks[i], 1200, "pause"));
        const pair = [
          [0, looks[i]],
          [first, looks[next]],
        ];
        const mix = await take(pair);
        for (const offset of [24, 96, 224, 360, 520, 696]) {
          const mark = first + frames(offset / 1000);
          const paused = await take([...pair, [mark, null], [mark + hold, looks[next]]]);
          // The second song starts at first. Shift that reference to the same sample timeline.
          const expected = new Float32Array(length);
          expected.set(reference[next].subarray(0, length - first), first);
          data.push(row(paused, mix, expected, mark, looks[i] + " to " + looks[next], offset, "change"));
          const third = (next + 1) % looks.length;
          const fast = await take([...pair, [mark, looks[third]]]);
          const shift = old ? 0 : Math.round(0.018 * rate);
          data.push({
            kind: "third",
            pair: looks[i] + " to " + looks[next] + " to " + looks[third],
            ms: offset,
            before: peak(fast, mix, 0, mark),
            atSwitch: peak(fast, mix, mark, mark + 1),
            quiet: "",
            resumed: peak(fast, reference[third], mark + frames(0.78), length, -mark - shift),
            level: peak(fast, null, mark + frames(0.78), length),
          });
          if (offset === 224) {
            const cut = mark + frames(0.01);
            const hard = await take([...pair, [mark, null], [cut, "hard"]]);
            if (peak(hard, null, cut, length) !== 0) throw Error("hard mute leaked");
            const restart = await take([...pair, [mark, looks[third]], [cut, null], [mark + hold, looks[third]]]);
            if (peak(restart, null, cut + frames(0.24), mark + hold) !== 0) throw Error("cancelled choice leaked");
            if (!old && peak(restart, reference[third], mark + hold + frames(0.74), length, -mark - hold) > 1e-6) throw Error("missed opening");
          }
          if (offset === 24 && looks[i] === "paint") {
            for (const [tag, clip] of Object.entries({ paused, fast })) {
              const pcm = Int16Array.from(clip, (x) => Math.round(x * 32767));
              const bytes = new Uint8Array(pcm.buffer);
              let str = "";
              for (let i = 0; i < bytes.length; i += 4096) str += String.fromCharCode(...bytes.subarray(i, i + 4096));
              excerpts[tag] = btoa(str);
            }
          }
        }
      }
      return { data, excerpts };
    }, label === "before");
    for (const [tag, encoded] of Object.entries(excerpts)) {
      const pcm = Buffer.from(encoded, "base64");
      const header = Buffer.alloc(44);
      header.write("RIFF");
      header.writeUInt32LE(pcm.length + 36, 4);
      header.write("WAVEfmt ", 8);
      header.writeUInt32LE(16, 16);
      header.writeUInt16LE(1, 20);
      header.writeUInt16LE(1, 22);
      header.writeUInt32LE(48000, 24);
      header.writeUInt32LE(96000, 28);
      header.writeUInt16LE(2, 32);
      header.writeUInt16LE(16, 34);
      header.write("data", 36);
      header.writeUInt32LE(pcm.length, 40);
      fs.writeFileSync(path.join(output, label + "-" + tag + ".wav"), Buffer.concat([header, pcm]));
    }
    assert.deepEqual(errors, []);
    assert.equal(result.length, 91);
    for (const row of result) {
      assert(row.before < 1e-6 && row.level > 0.001 && row.resumed < 1e-6, JSON.stringify(row));
      if (row.kind !== "third") assert.equal(row.quiet, 0);
      if (label !== "before") assert(row.atSwitch < 1e-6, JSON.stringify(row));
    }
    const keys = Object.keys(result[0]);
    fs.writeFileSync(path.join(output, label + ".csv"), [keys, ...result.map((r) => Object.values(r))].map((r) => r.join(",")).join("\n") + "\n");
    for (const kind of ["pause", "change", "third"]) {
      const rows = result.filter((r) => r.kind === kind);
      console.log(
        label,
        kind,
        rows.length,
        Object.fromEntries(keys.slice(3).map((k) => [k, Math.max(...rows.map((r) => r[k]))])),
        Math.min(...rows.map((r) => r.level))
      );
      console.log(rows.sort((a, b) => b.atSwitch - a.atSwitch)[0]);
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
