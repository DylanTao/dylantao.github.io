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
{% include publications/story_header.liquid byline=authors lead="An activity log records three quick undos. Did the part move the wrong way, or did it just look wrong? We propose asking at the moment when the answer could help someone fix the edit." %}

<h2 id="when-to-cite-heading" data-chapter-title="Lamp">One Undo, two explanations</h2>
<div class="paper-pair">
  <p>Imagine a designer trying a variation on a desk lamp. The tool changes a green dome into a flared copper shade. The designer clicks Undo. Which part of that variation was worth keeping?</p>
  <p>Try each answer below. In the paper we call this <em>utility for rationale</em>. The designer gets a useful next edit by telling the tool what went wrong. They can also skip the question.</p>
</div>
<section class="trace-example" aria-label="Try the lamp example">
  {% include figures/trace-lamp.liquid %}
</section>

<h2 id="contributions-heading" data-chapter-title="Proposal">What can a team learn from one Undo?</h2>
<p>A <em>trace-guided micro-episode</em> keeps the short sequence of actions, what was on screen and the designer’s answer together. Follow your choice from the lamp through the three steps below.</p>

{% include figures/trace-episode.liquid %}

<section class="paper-compare" aria-label="How to test the proposal">
  <div>
    <h3>Could a team tell what went wrong?</h3>
    <p>Give one team the log alone and another the same log with the designer’s explanation. Compare their diagnoses with the designer’s own account. A long session, for instance, could mean someone was happily exploring.</p>
  </div>
  <div id="boundaries-heading">
    <h3>Is a question worth the interruption?</h3>
    <p>This is a proposal. We still need to test how often a question helps someone recover, how often it breaks their flow and whose preferences go missing when people skip it.</p>
  </div>
</section>

{% include publications/story_cite.liquid %}
