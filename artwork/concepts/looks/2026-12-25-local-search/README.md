# What might a reader want to find without knowing its name?

December 25, 2026. Y26. Before asking visitors to download a model, identify something it could do for them.

| Visitor task                      | Question to test                                             | What a useful answer must do                                                                 |
| --------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Find the paper behind a question  | How do I say what furniture I mean if I lack the vocabulary? | Return the DesignWeaver page and its example with the chair.                                 |
| Look up the right measure         | Did the chairs meet the requirements?                        | Go to fit to the brief, keep the inconclusive result visible and avoid substituting novelty. |
| Recover a half-remembered example | Which request rules out legs entirely?                       | Point to P42’s original prompt, even though other participants also mention legs.            |

Each task has three [authored queries](probe.cjs). The [results](results.json) cover five public paper summaries, 17 measures and ten chair prompts. The baseline counts distinct overlapping English words of four or more letters, returning a single candidate only when it wins outright. It got four of nine right on both engines. The remaining queries produced one incorrect paper, two ties and two misses. This is a small diagnostic fixture. It does not measure real visitor success or the production command palette, which uses a different matcher.

## Check the cost first

Run `node artwork/concepts/looks/2026-12-25-local-search/probe.cjs` from the repo root. The script uses a blank loopback page, public local files and Playwright’s bundled engines. It checks availability without creating a model session. Chromium 145 exposed WebGPU here, WebKit 26 did not, and neither exposed the LanguageModel API. These are two particular test engines. A branded desktop browser or a phone may differ.

[Chrome’s Prompt API guide](https://developer.chrome.com/docs/ai/prompt-api) lists platform, storage and compute requirements. A [readiness check](https://developer.mozilla.org/en-US/docs/Web/API/LanguageModel/availability_static) can distinguish a ready model from one requiring a download. Even the [8-bit MiniLM weights](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/main/onnx) are about 23 MB before a runtime and tokenizer. No external model, session, inference service or search logging was added.

## What changed on the site

A separate check opened site search in Chromium on a 390 × 850 viewport and recorded the first result for each of ten authored queries. Section links brought the expected first result from three queries to ten. A second pass narrowed the destination for ergonomics from the start of the results to the dimension plot and added a direct route to image similarity.

| Query                                   | Expected first result            | Before | After |
| --------------------------------------- | -------------------------------- | ------ | ----- |
| `designweaver`, `what happened`, `undo` | The corresponding paper          | 3/3    | 3/3   |
| `chair prompts`, `no legs`              | Chair prompts                    | 0/2    | 2/2   |
| `novelty`, `fit to the brief`           | Novelty and fit                  | 0/2    | 2/2   |
| `p-value`, `significance`, `ergonomics` | Study plots or Design dimensions | 0/3    | 3/3   |

These checks use phrases chosen while writing the links. They establish that the destinations work for those terms. They cannot tell us how often people will find what they need. The [browser test](../../../../test/visual/reading-effects.spec.js) also opens the result with Enter from the paper and from another page.

## Decision

Keep the experiment outside the shipped site. A direct link to a known section costs less and leaves the study numbers under the authors’ control. Revisit local ranking when an actual visitor browser has a model ready without a new download. Use held-out paraphrases and compare against the site’s search with the new section links. Track first-choice accuracy, wrong-paper answers, abstentions and response time separately. Candidate output should be an existing destination. All numbers and quotations must stay attached to the public record.
