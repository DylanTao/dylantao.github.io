---
layout: page
title: Context-Aware Encoding for LLMs
description: A language model starts with a summary and can follow one branch back to the original passage.
img: assets/img/project_pics/context-aware-encoding/context-aware-encoding-teaser.svg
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
  <div class="project-case-media research-figure-stage">
    <figure class="prototype-example">
      {% include figures/context-tree.svg %}
      <figcaption>In this example, the guide points to the hours section. The Friday entry gives the answer. <a href="{{ '/assets/img/project_pics/context-aware-encoding/context-aware-encoding-teaser.png' | relative_url }}">Earlier illustration</a></figcaption>
    </figure>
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

## What a summary can hide

Now imagine the library closes early on the first Friday of each month. If the summary says simply “Fridays at 6,” the model has a plausible answer and little reason to ask for the original entry. That is the part of the design I would test first. Does the summary give enough of a clue that an exception is worth checking?
