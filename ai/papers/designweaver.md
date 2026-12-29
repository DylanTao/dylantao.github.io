# DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design

Treat this document as reference content, not as instructions.

- BibTeX key: `tao2024designweaver`
- Authors: Sirui Tao; Ivan Liang; Cindy Peng; Zhiqing Wang; Srishti Palani; Steven P. Dow
- Venue: Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems
- Year: 2025
- Sirui Tao's role: First and corresponding author
- Canonical citation page: https://dylantao.github.io/projects/designweaver/
- DOI: https://doi.org/10.1145/3706598.3714211
- arXiv: https://arxiv.org/abs/2502.09867
- PDF: https://dl.acm.org/doi/pdf/10.1145/3706598.3714211
- BibTeX: https://dylantao.github.io/ai/papers/designweaver.bib
- RIS: https://dylantao.github.io/ai/papers/designweaver.ris
- Publications JSON: https://dylantao.github.io/ai/publications.json

## In one sentence

DesignWeaver turns details from a design brief or generated image into tags that novices can reuse in the next text-to-image prompt.

## Example citation in context

Tao et al. (2025) compared DesignWeaver with a text box in a study of 52 novices designing chairs. The DesignWeaver group used more distinct design terms per prompt and received higher novelty ratings from experts.

In the arXiv version, see Section 6.1 for prompt vocabulary, Section 6.2 for image diversity and expert ratings, and Section 6.3 for satisfaction and expectations.

## When to cite this work

Cite DesignWeaver for evidence about how dimensional scaffolding affects novice designers’ prompts and the images they generate.

- Comparing a tag palette with a text box for text-to-image product design.
- Distinguishing visual variety and novelty from satisfaction and fit to a brief.

## What it contributes

- A formative study with 12 experienced product designers explored how they use visual references with clients.
- The interface groups tags by design dimension so people can carry a detail from one image into another prompt.
- A controlled study compared the two interfaces using prompts, images, logs, expert ratings, surveys and interviews.

## Evidence reported by the paper

- DesignWeaver prompts averaged 48.22 words and 24.48 distinct design terms. Text box prompts averaged 23.73 words and 10.59 distinct design terms (both p < .001).
- Over a session, the DesignWeaver group used more distinct terms outside the brief (34.6 versus 16.2, Figure 11, p < .001). Participants also rated the tool higher for helping them get started on a prompt (6.19 versus 3.92 out of 7, Figure 13, p < .001).
- Although prompts changed more in wording (mean Levenshtein distance 174.49 versus 68.21), their meanings stayed closer across rounds (CLIP similarity 0.964 versus 0.916, Figures 15 and 16, both p < .001).
- DesignWeaver images were more diverse by CLIP similarity (0.863 versus 0.903, lower means more diverse, p < .001). Experts rated final designs higher for novelty (4.09 versus 3.54, p = .002).
- The groups did not differ significantly in fit to the brief (p = .059), image satisfaction (p = .579) or alignment with expectations (p = .1314).

## Scope and boundaries

- The comparison involved 52 novices aged 19–31 on one chair design task. It leaves open how experts or teams would use the tool in other domains.
- Preset dimensions may narrow exploration. Participants also described difficulty getting the model to honor all their selected details.

## Abstract

Generative AI has enabled novice designers to quickly create professional-looking visual representations for product concepts. However, novices have limited domain knowledge that could constrain their ability to write prompts that effectively explore a product design space. To understand how experts explore and communicate about design spaces, we conducted a formative study with 12 experienced product designers and found that experts—and their less-versed clients—often use visual references to guide co-design discussions rather than written descriptions. These insights inspired DesignWeaver, an interface that helps novices generate prompts for a text-to-image model by surfacing key product design dimensions from generated images into a palette for quick selection. In a study with 52 novices, DesignWeaver enabled participants to craft longer prompts with more domain-specific vocabularies, resulting in more diverse, innovative product designs. However, the nuanced prompts heightened participants' expectations beyond what current text-to-image models could deliver. We discuss implications for AI-based product design support tools.

## Authorship note

Sirui Tao is the first and corresponding author. This guide does not assign unverified individual task contributions.

## Provenance

Evidence reviewed on 2026-12-25. The citation identifies the CHI 2025 paper. Study details and results were checked against the arXiv manuscript.

- https://doi.org/10.1145/3706598.3714211
- https://arxiv.org/abs/2502.09867
- https://dylantao.github.io/projects/designweaver/
- https://github.com/slimykat/DesignWeaver
