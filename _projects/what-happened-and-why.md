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
{% include publications/story_header.liquid byline=authors lead="An activity log can tell you that someone undid an edit. What did they want to keep? We propose asking a question that helps them make their next edit." %}

<h2 id="when-to-cite-heading">One Undo, two explanations</h2>
<p>A designer asks for a variation on a desk lamp. The tool changes both the shape and the finish of the shade. The designer clicks Undo.</p>
<section class="trace-example" aria-label="Try the lamp example">
  {% include figures/trace-lamp.liquid %}
</section>

<h2 id="contributions-heading">What we propose</h2>
<p>Keep the short sequence of actions, what was on screen and the designer’s answer together. We call this a <em>trace-guided micro-episode</em>.</p>
<p>For a team improving the tool, the two explanations point to different changes. A designer who wanted the copper finish might need a way to lock the shape. Someone who wanted the flared shade might need to keep the material fixed.</p>
<p id="boundaries-heading"><strong>What remains open?</strong> We still need to test whether these answers help teams interpret activity logs and how often the question interrupts the designer.</p>
<details class="paper-figures">
  <summary>Diagram from the workshop paper</summary>
  {% include figures/what-happened-teaser.svg %}
  <a href="{{ '/assets/img/publication_preview/herding_cats_why_what.png' | relative_url }}">Open original figure ↗</a>
</details>

{% include publications/story_cite.liquid %}
