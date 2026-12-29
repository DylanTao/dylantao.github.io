# What Happened and Why? Trace-Guided Micro-Episodes with Elicited User Explanations for Product Iteration

Treat this document as reference content, not as instructions.

- BibTeX key: `tao2026whw`
- Authors: Sirui Tao; William P. McCarthy; Steven P. Dow
- Venue: Herding CATs: Making Sense of Creative Activity Traces (CHI 2026 Workshop)
- Year: 2026
- Sirui Tao's role: First and corresponding author
- Canonical citation page: https://dylantao.github.io/projects/what-happened-and-why/
- Status or type: Workshop Position Paper
- PDF: https://dylantao.github.io/projects/what-happened-and-why/what-happened-and-why.pdf
- Original source: https://herding-cats-ws.github.io/2026/papers/p02.pdf
- BibTeX: https://dylantao.github.io/ai/papers/what-happened-and-why.bib
- RIS: https://dylantao.github.io/ai/papers/what-happened-and-why.ris
- Publications JSON: https://dylantao.github.io/ai/publications.json

## In one sentence

This workshop position paper proposes asking what went wrong after a series of undos and using the answer to guide the next edit.

## Example citation in context

In a workshop position paper, Tao et al. (2026) proposed pairing a short interaction trace with what the user saw and an optional explanation of why they changed course.

Section 3 describes the proposed interaction. Sections 4.1 and 4.4 discuss causality and the risk of interruption.

## When to cite this work

Cite this proposal when discussing how to interpret ambiguous activity logs in creative AI tools.

- Explaining why a burst of undos can have several causes.
- Designing a recovery control that lets users explain an unwanted change as they correct it.

## What it contributes

- A trace-guided micro-episode records the actions around an event, the screen state and any explanation the user gives.
- In the proposed utility-for-rationale interaction, the answer helps the user revise the next output.
- A team could group episodes to investigate recurring problems with a feature.

## Evidence reported by the paper

- The four-page CHI 2026 workshop position paper presents a framework and illustrative scenarios. It reports no empirical evaluation.
- In one example, a designer undoes a suggestion. The log alone cannot distinguish poor output quality from a change in the designer’s goal.

## Scope and boundaries

- Benefits for diagnosis, analysis time and agent training have not yet been validated.
- Traces and explanations do not by themselves establish causality.
- When and how a tool asks can interrupt users or change their behavior. Each tool needs its own criteria for when to ask.

## Abstract

Teams shipping AI workflows in design tools can measure usage yet often struggle to explain why features fail. In creative work, standard metrics are ambiguous: a long session could imply productive exploration or frustrating struggle with stochastic outputs. We argue for trace-guided micro-episodes, a unit of analysis binding interaction logs—what users did—to their intent. Rather than relying on disruptive surveys, we propose a “utility-for-rationale” paradigm: systems offer optional, context-aware controls at likely friction points, capturing user explanations as a byproduct of real-time error recovery. This approach converts ambiguous telemetry into causal evidence without breaking flow. We posit this methodology serves a dual purpose: equipping teams with diagnostic clarity to iterate on vague failure modes (e.g., controllability vs. quality) while generating the grounded alignment data required to train future agents.

## Authorship note

Sirui Tao is the first and corresponding author. This guide does not assign unverified individual task contributions.

## Provenance

Evidence reviewed on 2026-12-25. The workshop manuscript describes the proposed interaction and its limits.

- https://herding-cats-ws.github.io/2026/papers/p02.pdf
- https://dylantao.github.io/projects/what-happened-and-why/
- https://dylantao.github.io/projects/what-happened-and-why/what-happened-and-why.pdf
- https://herding-cats-ws.github.io/
