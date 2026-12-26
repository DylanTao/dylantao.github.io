---
layout: page
title: What Happened and Why?
permalink: /projects/what-happened-and-why/
description: When someone undoes an edit, the log leaves out why. We propose asking an optional question that also helps the person make their next edit.
img: assets/img/publication_preview/what-happened-teaser.svg
image_aspect: 16 / 9
importance: -2
category: research
venue: CHI 2026 Workshop
year: 2026
role: First author
status: Published
date: 2026-04-15
hide_title: true
design_story_class: paper-story
keywords: What Happened and Why, trace-guided micro-episodes, elicited user explanations, product iteration, creative activity traces, CHI 2026 workshop, Herding CATs, generative AI, design tools, Sirui Tao, William P. McCarthy, Steven P. Dow
og_image: https://dylantao.github.io/assets/img/publication_preview/herding_cats_why_what.png
og_image_width: 1376
og_image_height: 590
citation_title: "What Happened and Why? Trace-Guided Micro-Episodes with Elicited User Explanations for Product Iteration"
citation_authors:
  - "Tao, Sirui"
  - "McCarthy, William P."
  - "Dow, Steven P."
citation_publication_date: "2026/04/15"
citation_conference_title: "Herding CATs: Making Sense of Creative Activity Traces (CHI 2026 Workshop)"
citation_pdf_url: "https://dylantao.github.io/projects/what-happened-and-why/what-happened-and-why.pdf"
---

{% capture authors %}<a href="{{ '/' | relative_url }}">Sirui Tao</a>, <a href="https://wpmccarthy.com/">William P. McCarthy</a>, <a href="https://spdow.ucsd.edu/">Steven P. Dow</a>{% endcapture %}
{% include publications/story_header.liquid byline=authors lead="A designer presses Undo. The log records the click. Could one question help the designer keep what they liked and show the team which control was missing?" %}

<h2 id="when-to-cite-heading" data-chapter-title="Undo">The same Undo can mean two different things</h2>
<p>You ask for a variation on a round green desk lamp. The tool gives you a flared copper shade. You press Undo. Try giving two different reasons and watch what happens to the next sketch.</p>

{% include figures/trace-episode.liquid %}

<h2 id="contributions-heading" data-chapter-title="Joint">What an acceptance rate misses</h2>
<section class="trace-connection" aria-labelledby="contributions-heading">
  {% include figures/trace-joint.liquid %}
  <div>
    <p>Take the <a href="{{ '/projects/what-happened-and-why/what-happened-and-why.pdf' | relative_url }}#page=2">joint in the paper</a>. A designer accepts an automatic connection and then spends several minutes adjusting it. Are they trying different fits or repairing a mistake?</p>
    <p>Suppose the holes in the two plates don’t line up. The tool could ask, “Were you trying to align these holes?” A yes could put the plates in place and tell the team why the designer kept adjusting them. We call this exchange <a href="{{ '/projects/what-happened-and-why/what-happened-and-why.pdf' | relative_url }}#page=3">utility for rationale</a>.</p>
  </div>
</section>
<p>Put the actions around the edit, the sketches on screen and the designer’s optional explanation together. That short record is a <em>trace-guided micro-episode</em>.</p>

<h2 id="evaluation-heading" data-chapter-title="Tests">When is it worth asking?</h2>
<div class="paper-pair trace-tests">
  <p>We’d look for moments like several quick undos or repeated switches between versions. We’d ask only if the answer could help with the next edit.</p>
  <p>Across many episodes, repeated answers might suggest a missing control. Engineers could also try the edits on a new model to see if it preserves the details people wanted to keep.</p>
</div>
<section class="paper-compare" aria-label="How to test the proposal">
  <div>
    <h3>Does the explanation help?</h3>
    <p>One possible test would give two teams the same edits and sketches. Only one team sees the designers’ answers. Whose interpretation comes closer to what the designers tell us in a later interview?</p>
  </div>
  <div id="boundaries-heading">
    <h3>What does it cost the designer?</h3>
    <p>This workshop paper proposes a method. We still need to test whether it helps people recover, interrupts them or changes what they do. A designer’s explanation alone cannot establish cause and effect.</p>
  </div>
</section>

{% include publications/story_cite.liquid %}
