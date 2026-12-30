// Sequential live captures. No server management or repeat of a used output path.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const root = process.env.WORK,
  mode = process.argv[2];
assert(["before", "after"].includes(mode) && root);
async function main() {
  const run = (name, label, ...args) => {
    const OUT = path.join(root, label);
    assert(!fs.existsSync(OUT), "Use a fresh capture directory");
    execFileSync(process.execPath, [path.join(root, name), ...args], { env: { ...process.env, OUT }, stdio: "inherit" });
  };
  const base = "http://127.0.0.1:8080/";
  assert.equal((await fetch(base)).status, 200);
  const version = mode === "after" ? "?v=fit-20261229" : "";
  const source = await fetch(base + "assets/js/home-scene/controller.mjs" + version);
  assert.equal(source.status, 200);
  const content = await source.text();
  const live = createHash("sha256").update(content).digest("hex");
  let runner = "matched.cjs",
    shadowHash = null;
  if (mode === "after") {
    const shadow = await fetch(base + "assets/js/home-scene/shadow-cache.mjs" + version);
    assert.equal(shadow.status, 200);
    const code = await shadow.text();
    assert(code.includes("queueBias") && content.includes("queueBias") && content.includes("shadow-cache.mjs" + version));
    shadowHash = createHash("sha256").update(code).digest("hex");
    console.log("shadow-cache", shadowHash);
    const body = fs.readFileSync(path.join(root, runner), "utf8");
    runner = "fixed.cjs";
    const updated = body.replace("ocean-spectrum|controller)", "ocean-spectrum|shadow-cache|controller)");
    assert.notEqual(body, updated);
    fs.writeFileSync(path.join(root, runner), updated);
  }
  console.log("controller", live);
  const prefix = mode === "after" ? "fixed-" : "";
  if (mode === "after") {
    const prior = JSON.parse(fs.readFileSync(path.join(root, "early/captures/frames.json"), "utf8")).hashes["controller.mjs"];
    assert.notEqual(live, prior, "The earlier controller is still being served");
  }
  run(runner, prefix + "early");
  run(runner, prefix + "late", "--late");
  if (mode === "after") {
    for (const name of ["fixed-early", "fixed-late"]) {
      const used = JSON.parse(fs.readFileSync(path.join(root, name, "captures/frames.json"), "utf8")).hashes;
      assert.equal(used["controller.mjs"], live);
      assert.equal(used["shadow-cache.mjs"], shadowHash);
    }
  }
  if (!prefix) run("window.cjs", "validation", "--late");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
