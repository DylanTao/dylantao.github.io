// Split the existing rock bundle once, preserving the measured GL draw order.
// No second camera update, texture allocation, depth adjustment or extra draw.
function interleave(source) {
  const start = source.indexOf("async function createRock(");
  const stop = source.indexOf("const createPost=", start);
  if (start < 0 || stop < start) throw Error("Flight host changed");
  let rock = source.slice(start, stop).replaceAll("\r\n", "\n");
  function patch(before, after) {
    if (rock.split(before).length !== 2) throw Error("Expected one rock anchor: " + before);
    rock = rock.replace(before, after);
  }
  patch(
    "const bundles = groups.map((rows) => {",
    `const bundles = groups.map((rows) => {
      if(rows.length !== 11) throw Error("Expected 11 cliff draws");
      return [[0,5],[5,11]].map(([first,last]) => {`
  );
  patch("rows.forEach(([local, lighting], i) => {", "rows.forEach(([local, lighting], i) => { if(i < first || i >= last) return;");
  patch("return b.finish();", "return b.finish(); });");
  patch(
    "  return {\n    lit: targets[0],",
    `  const resume = {
    colorAttachments: desc.colorAttachments.map(a => ({...a, loadOp:"load"})),
    depthStencilAttachment: {...desc.depthStencilAttachment, depthLoadOp:"load"}
  };
  return {
    lit: targets[0],`
  );
  patch("encode(encoder,camera) {", "encode(encoder,camera,between) {");
  patch(
    "p.executeBundles([bundles[i]]);\n      p.end();",
    `p.executeBundles([bundles[i][0]]);
      p.end();
      between();
      const tail = encoder.beginRenderPass(resume);
      tail.executeBundles([bundles[i][1]]);
      tail.end();`
  );
  return source.slice(0, start) + rock + source.slice(stop);
}
module.exports = { interleave };
