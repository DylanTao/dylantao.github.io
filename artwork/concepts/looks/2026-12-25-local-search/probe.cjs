// Run at the repository root. Only the public study records and authored questions enter this test.
// Use a local loopback origin with no page scripts or service workers. Never create a model session.
const { chromium, webkit } = require("playwright");
const { execFileSync } = require("node:child_process");
const { createServer } = require("node:http");
const { once } = require("node:events");
const sources = JSON.parse(
  execFileSync(
    "python",
    [
      "-c",
      `
from pathlib import Path
import yaml,json
def load(name):
    return yaml.safe_load(Path("_data",name+".yml").read_text(encoding="utf8"))
print(json.dumps({
 "paper":{p["slug"]:p["human"]["fit"]+" "+p["tldr"] for p in load("publication_context")["papers"].values()},
 "measure":{r["id"]:r["label"] for r in load("designweaver_findings")},
 "prompt":{str(c["id"]):c["image"]+" "+c["prompt"] for g in load("designweaver_prompts") for c in g["chairs"]}
}))
`,
    ],
    { encoding: "utf8" }
  )
);

const fixtures = [
  ["paper", "How do I describe a chair without the design jargon?", "designweaver"],
  ["paper", "How do I say what furniture I mean if I lack the vocabulary?", "designweaver"],
  ["paper", "They undid the edit. Can we learn the reason?", "what-happened-and-why"],
  ["measure", "Novelty", "novelty"],
  ["measure", "Did the chairs meet the requirements?", "brief"],
  ["measure", "Did people like what they got?", "satisfaction"],
  ["prompt", "Recycled plastic seats", "40"],
  ["prompt", "The one with an azure detail", "47"],
  ["prompt", "Which request rules out legs entirely?", "42"],
];
function runSearch({ sources, fixtures }) {
  const tokens = (text) => new Set(text.toLowerCase().match(/[a-z]{4,}/g) || []);
  return fixtures.map(([type, question, expected]) => {
    const words = tokens(question);
    const scores = Object.entries(sources[type]).map(([id, text]) => {
      const overlap = [...tokens(text)].filter((token) => words.has(token)).length;
      return [id, overlap];
    });
    const best = Math.max(...scores.map(([, score]) => score));
    const ties = scores.filter(([, score]) => score === best && score > 0).map(([id]) => id);
    return {
      type,
      question,
      expected,
      result: ties.length === 1 ? ties[0] : null,
      reason: best === 0 ? "no match" : ties.length === 1 ? "unique" : "tie",
    };
  });
}

(async () => {
  const server = createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end("<!doctype html><title>Offline retrieval test</title>");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const output = {};
  try {
    for (const engine of [chromium, webkit]) {
      const browser = await engine.launch();
      try {
        const page = await browser.newPage({ serviceWorkers: "block" });
        await page.goto("http://127.0.0.1:" + server.address().port + "/");
        const availability = await page.evaluate(async () => {
          const model = globalThis.LanguageModel;
          return { secure: isSecureContext, webGPU: !!navigator.gpu, languageModel: model?.availability ? await model.availability() : "API absent" };
        });
        const outcomes = await page.evaluate(runSearch, { sources, fixtures });
        output[engine.name()] = {
          version: browser.version(),
          availability,
          correct: outcomes.filter((r) => r.expected === r.result).length,
          total: outcomes.length,
        };
        if (!output.fixtures) output.fixtures = outcomes;
        else require("node:assert/strict").deepEqual(output.fixtures, outcomes);
      } finally {
        await browser.close();
      }
    }
    console.log(JSON.stringify(output, null, 2));
  } finally {
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
