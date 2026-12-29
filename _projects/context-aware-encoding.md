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

You need to pick up a book on Friday. How much of the library guide would you read before making the trip?

<link rel="stylesheet" href="{{ '/assets/css/library-hours.css' | relative_url }}?v={{ site.time | date: '%Y%m%d%H%M%S' }}">
<figure class="library-hours reading-text" aria-label="Try the library clock" hidden>
  <fieldset>
    <legend class="sr-only">Day of your visit</legend>
    <label><input type="radio" name="visit" value="first" checked> First Friday</label>
    <label><input type="radio" name="visit" value="second"> Second Friday</label>
  </fieldset>
  <svg viewBox="0 0 480 174" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
    <defs>
      <g id="library-shelf">
        <rect x="0" y="0" width="88" height="92" rx="2"/>
        <path d="M0 31h88M0 61h88M6 31V8h6v23m0-17h6v17m0-19h8v19m35 0V9h5v22m0-17h7v17m0-24h8v24M6 61V38h7v23m0-18h6v18m20 0V39h7v22m0-17h5v17m6 0 7-22 6 2-7 20M6 92V73h9v19m19 0V70h8v22m0-27h5v27m15 0V70h8v22m0-25h6v25"/>
        <path fill="var(--global-theme-color)" d="M29 31l6-21 6 2-6 19zm-7 30V36h7v25zm-7 31V69h8v23zm35 0V72h8v20z"/>
      </g>
    </defs>
    <path d="M6 161h468M46 168h89m226 0h54M53 161V53h374v108M44 53V43h392v10z"/>
    <path class="library-window" d="M54 54h372v106H54z" stroke="none"/>
    <use href="#library-shelf" x="62" y="62"/>
    <use href="#library-shelf" transform="translate(418 62) scale(-1 1)"/>
    <path d="M158 53v108m164-108v108M199 53v108m82-108v108"/>
    <path d="M240 54v20m-31 87v-26h62v26M205 135v-6h70v6z"/>
    <path class="library-lamp" d="M228 85q1-12 12-12t12 12zm7 0q5 11 10 0z"/>
    <path d="M215 129v-5h21v5m-17-5v-5h21v5m12 5-2-9h12l-2 9m-4-9q-8-4-7-10 7 1 7 10 2-11 8-11 2 8-8 11"/>
    <g class="library-door library-left">
      <rect x="199" y="57" width="41" height="104" rx="1"/>
      <path d="M234 101v13m-35 37h41m-33-73 11-11m-10 21 16-16"/>
    </g>
    <g class="library-door library-right">
      <rect x="240" y="57" width="41" height="104" rx="1"/>
      <path d="M246 101v13m-6 37h41"/>
    </g>
    <circle class="library-clock" cx="240" cy="30" r="27"/>
    <path d="M240 8v3m0 38v3m-22-22h3m38 0h3"/>
    <path class="library-hour" d="M240 30V17" stroke-width="3.5"/>
    <path class="library-minute" d="M240 30V12"/>
    <circle cx="240" cy="30" r="2" fill="currentColor"/>
  </svg>
  <label class="library-arrival">
    <span>Arrive at <strong>5 pm</strong></span>
    <input type="range" min="180" max="420" step="15" value="300" aria-label="Arrival time" aria-valuetext="5 pm">
  </label>
  <fieldset>
    <legend class="sr-only">What would you read?</legend>
    <label><input type="radio" name="passage-length" value="short" checked> Summary</label>
    <label><input type="radio" name="passage-length" value="full"> With clue</label>
    <label><input type="radio" name="passage-length" value="entry"> Friday entry</label>
  </fieldset>
  <figcaption>
    <span role="status" aria-atomic="true">
      <span data-source="short">The library closes at 6 pm on Fridays.</span>
      <span data-source="full">The library usually closes at 6 pm on Fridays. One Friday each month has a different schedule.</span>
      <span data-source="entry">On the first Friday of the month, the library closes at 4 pm for a staff meeting. Other Fridays, it closes at 6 pm.</span>
      <span class="library-outcome"></span>
    </span>
  </figcaption>
</figure>
<script type="module" src="{{ '/assets/js/library-hours.mjs' | relative_url | bust_file_cache }}"></script>

I’d test whether the phrase “one Friday each month” prompts the model to check the Friday entry. On the second Friday it can guess 6 pm and be right. On the first, that same answer could leave you outside a locked door.
