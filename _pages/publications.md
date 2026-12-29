---
layout: page
permalink: /publications/
title: publications
display_title: Publications.
description: Read the papers by year or explore the questions that connect them.
nav: true
nav_order: 1
panel_wide: true
wall_of_rejection: true
publication_lens: true
publication_constellation: true
publication_collection: true
cinematic: true
design_story_class: publications-page
---

<div class="publication-workbench" data-publication-workbench data-publication-view="list">
  <div class="publication-lens-column">
    <div class="publication-sidebar" data-publication-sidebar>
      {% include publications/scholar_lens.liquid %}
    </div>
  </div>

  <div class="publication-list-column">
    <div class="publication-list-tools">
<div class="publication-view-switcher" id="paper-constellation" data-publication-view-switcher hidden>
  <div role="group" aria-label="Choose publication view">
    <button
      class="publication-view-button publication-view-button-active"
      type="button"
      data-publication-view-button="list"
      aria-controls="publication-list-view"
      aria-pressed="true"
    >
      {% include icon.liquid name='list' %}
      <span>Paper List</span>
    </button>
    <button
      class="publication-view-button"
      type="button"
      data-publication-view-button="constellation"
      aria-controls="paper-constellation-view"
      aria-pressed="false"
    >
      {% include icon.liquid name='waypoints' %}
      <span>Paper Constellation</span>
    </button>
  </div>
  <p class="sr-only" data-publication-view-status aria-live="polite">Paper List shown.</p>
</div>
      {% include bib_search.liquid %}
    </div>
    <div id="publication-list-view" data-publication-view-panel="list">

      <div class="publications">

      {% capture papers_by_year %}{% bibliography %}{% endcapture %}
      {% assign workshop_year = '<h2 class="bibliography">2027</h2>' %}
      {% capture workshop_group %}{{ workshop_year }}{% include publications/workshop.liquid %}{% endcapture %}
      {{ papers_by_year | replace_first: workshop_year, workshop_group }}

      </div>
    </div>

    <div id="paper-constellation-view" data-publication-view-panel="constellation" hidden>
      {% include publications/paper_constellation.liquid %}
    </div>

  </div>
</div>

{% include publications/wall_of_rejection.liquid %}

<p class="publication-spooder-cta">
  <a href="{{ '/projects/hci-spooder-man/' | relative_url }}">The Spooder-Man remix kit behind this wall {% include icon.liquid name='arrow-right' class='site-icon--forward' %}</a>
</p>
