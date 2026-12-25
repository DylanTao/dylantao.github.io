// Standard library checks need no font packages. The generator's check command also
// compares individual glyph advances and outlines. The visitor study covers fallback.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url));
const dir = "assets/fonts/site-icons/";
const records = JSON.parse(read(dir + "provenance.json"));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const sheets = {
  solid: read("assets/css/site-icons.scss").toString(),
  academic: read("assets/css/academicons.min.css").toString(),
};

test("the small icon fonts are bound to the originals, with their own names and licensing", () => {
  const license = read(dir + "OFL.txt").toString();
  assert.match(license, /Fonticons, Inc\./);
  assert.match(license, /James Walsh, Katja Bercic/);
  assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.deepEqual(Object.keys(records).sort(), ["academic", "brands", "solid"]);
  for (const [key, entry] of Object.entries(records)) {
    const body = read(dir + key + ".woff2"),
      original = read(entry.source);
    assert.equal(body.subarray(0, 4).toString(), "wOF2");
    assert.equal(hash(body), entry.sha256);
    assert.equal(hash(original), entry.sourceSha256);
    assert.ok(body.length < original.length / 10, key);
    assert.match(entry.family, /^Portfolio /);
    const sheet = key === "academic" ? sheets.academic : sheets.solid;
    const face = sheet.match(/@font-face\s*\{[^}]*\}/g).find((block) => block.includes(entry.family));
    assert.ok(face?.includes('url("../fonts/site-icons/' + key + '.woff2")'), key);
    assert.match(face, /font-display:\s*swap/);
    assert.ok(face.includes("font-weight: " + (key === "solid" ? 900 : 400)));
  }
});

test("the small faces keep the original fallback families and match the CSS icon codes", () => {
  assert.match(sheets.solid, /--fa-family:\s*"Portfolio Solid",\s*"Font Awesome 7 Free"/);
  assert.match(sheets.solid, /--fa-family:\s*"Portfolio Brands",\s*"Font Awesome 7 Brands"/);
  assert.match(sheets.academic, /font-family:\s*"Portfolio Academic",\s*"Academicons"/);
  assert.match(sheets.solid, /@use "font-awesome\/regular"/);
  const variables = read("_sass/font-awesome/_variables.scss").toString();
  const fa = new Map([...variables.matchAll(/^\$var-([\w-]+):\s*\\([\da-f]+);/gm)].map((match) => [match[1], parseInt(match[2], 16)]));
  const ai = new Map(
    [...sheets.academic.matchAll(/\.ai-([\w-]+):before\s*\{content: "\\([\da-f]+)"/g)].map((match) => [match[1], parseInt(match[2], 16)])
  );
  for (const [key, entry] of Object.entries(records)) {
    const mapping = key === "academic" ? ai : fa;
    for (const [name, code] of Object.entries(entry.icons)) assert.equal(mapping.get(name), code, name);
  }
  for (const name of ["chevron-down", "arrow-right", "file-circle-xmark", "star"]) assert.ok(records.solid.icons[name], name);
  for (const name of ["github", "linkedin", "x-twitter", "bluesky"]) assert.ok(records.brands.icons[name], name);
  for (const name of ["cv", "google-scholar"]) assert.ok(records.academic.icons[name], name);
});
