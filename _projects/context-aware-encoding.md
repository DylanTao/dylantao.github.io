---
layout: page
title: Context-Aware Encoding for LLMs
description: A language model starts with a summary and can follow one branch back to the original passage.
img: assets/img/project_pics/context-aware-encoding/context-aware-encoding-teaser.png
og_image: https://dylantao.github.io/assets/img/project_pics/context-aware-encoding/context-aware-encoding-teaser.png
image_aspect: 16 / 9
importance: 1
category: research
year: 2023
role: Builder
status: Prototype
github: https://github.com/DylanTao/CAC
hide_title: true
cinematic: true
---

<section class="project-case-hero">
  <div class="project-case-copy">
    <p class="project-case-kicker">2023 · Language model prototype</p>
    <h1>Context-Aware Encoding for LLMs</h1>
    <p class="project-case-lede">
      A summary can tell you that library hours vary by day and still leave out Friday’s closing time. I built a prototype that lets a language model ask for the missing detail.
    </p>
    <div class="project-case-facts">
      <span>Document retrieval</span>
      <span>Context trees</span>
    </div>
    <div class="project-case-actions">
      <a href="https://github.com/DylanTao/CAC" target="_blank" rel="noopener noreferrer">Read the algorithm</a>
    </div>
  </div>
  <div class="project-case-media">
    {% include figure.liquid loading="eager" path="assets/img/project_pics/context-aware-encoding/context-aware-encoding-teaser.png" width="1672" height="941" title="Context-aware encoding teaser" alt="Documents flowing into a branching context tree and an LLM interface" class="img-fluid" %}
  </div>
</section>

<section class="project-case-summary" aria-label="Context-aware encoding summary">
  <div>
    <span>Question</span>
    <p>How much of a long document does the model need to read to answer one question?</p>
  </div>
  <div>
    <span>Build</span>
    <p>I kept the passages at the tips of a tree. Each branch holds a summary of the passages below it.</p>
  </div>
  <div>
    <span>Lesson</span>
    <p>A useful summary needs to tell the model where to look next, even when it leaves out the answer.</p>
  </div>
</section>

## When to open another branch

The [prototype](https://github.com/DylanTao/CAC) starts with the question and the top summary. The model can answer or request a closer look. If it asks for the hours section, the next prompt pairs that section with the same question. The directions to the library can stay out of the prompt.

{% include figures/library-route.liquid %}

## What a summary can hide

Try taking the second sentence out of the hours summary. “The library closes at 6 pm on Fridays” now sounds like a complete answer. The model has little reason to ask for the Friday entry, even though the exception is still there. I would test whether a summary can signal when to keep reading.
