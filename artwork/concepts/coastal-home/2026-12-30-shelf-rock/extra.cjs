const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [dir] = process.argv.slice(2);
const read = (k) => fs.readFileSync(path.join(dir, k + ".cjs"), "utf8");
const put = (k, s) => fs.writeFileSync(path.join(dir, k + ".cjs"), s);
const guard = "if(!covered(incoming.sun)){return vec4f(0.);}";
const original = read("identity");
assert.equal(original.split(guard).length, 2);
const id = original.replace(guard, "");
put("identity", id);
let unbound = read("independent").replace(guard, "").replace('["dark","lit","repeat","restore"]', '["unbounded"]');
put("unbound", unbound);
for (const [axis, letter] of [
  [0, "x"],
  [1, "y"],
]) {
  const shader = id
    .replace('["identity","check"]', '["' + letter + '"]')
    .replace("intent[slot]=incoming.direct.z;", "intent[slot]=floor(incoming.sun[" + axis + "]/incoming.sun.w*2048.+.5);");
  assert(shader.includes("intent[slot]=floor("));
  put(letter, shader);
}
