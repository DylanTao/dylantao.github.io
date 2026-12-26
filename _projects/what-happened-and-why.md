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
{% include publications/story_header.liquid byline=authors lead="Someone undoes three edits in a row. Are they trying to fix a mistake or comparing versions? We propose asking only when the answer could also help them make their next edit." %}

<h2 id="when-to-cite-heading" data-chapter-title="Lamp">One Undo, two possible reasons</h2>
<div class="paper-pair">
  <p>You’re sketching a desk lamp. You ask the design tool for another version. It changes two things at once. The round green shade becomes a flared copper one.</p>
  <p>You press Undo. The tool can put everything back. But what if you liked the copper? Try answering one question to keep the part you liked.</p>
</div>
<section class="trace-example" aria-label="Try the lamp example">
  {% include figures/trace-lamp.liquid %}
</section>

<h2 id="contributions-heading" data-chapter-title="Proposal">What could the people building the tool learn?</h2>
<p>Imagine you’re on the team that made the tool. You can see the few actions around Undo, the sketches on screen and the designer’s answer, if they gave one. We call this short record a <em>trace-guided micro-episode</em>. Here’s how it could point to a change worth testing.</p>

{% include figures/trace-episode.liquid %}

<section class="paper-compare" aria-label="How to test the proposal">
  <div>
    <h3>Would the answer help the team?</h3>
    <p>We could give one team the log and sketches, and another the same material plus the answer. Which team comes closer to the designer’s own account in a follow-up interview? How long does each team take?</p>
  </div>
  <div id="boundaries-heading">
    <h3>Is a question worth the interruption?</h3>
    <p>This workshop paper proposes the idea. We still need to test how often a question helps someone recover, how often it breaks their flow and whose preferences go missing when people skip it.</p>
  </div>
</section>

{% include publications/story_cite.liquid %}
