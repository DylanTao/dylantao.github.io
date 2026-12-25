---
layout: page
title: crafts
display_title: Crafts.
permalink: /projects/
description: "Open a project to see what I made, the question that started it, and what I learned along the way."
nav: true
nav_order: 2
panel_wide: true
display_categories: [research, fun]
horizontal: false
project_cards_interactive: true
worlds: [la-jolla, house-in-the-cliff, homepage-desk-scene, graphics-lab, graphics-performance, light-paths, not-a-good-driver]
cinematic: true
---

<!-- pages/projects.md -->
<div class="projects">
<p class="sr-only" data-project-card-status aria-live="polite" aria-atomic="true"></p>
{% if site.enable_project_categories and page.display_categories %}
  <!-- Display categorized projects -->
  {% for category in page.display_categories %}
  {% assign category_label = category | capitalize %}
  <div class="project-category-heading">
    <a class="project-category-link" id="{{ category }}" href=".#{{ category }}">
      <h2 class="category">{{ category_label }}</h2>
    </a>
    {% if category == 'research' and page.display_categories contains 'fun' and page.project_cards_interactive %}
    <a class="craft-skip" href="#fun">Worlds &amp; interfaces <span aria-hidden="true">&nbsp;↓</span></a>
    {% endif %}
  </div>
  {% comment %} A project with a parent (Light Paths in the Graphics Lab) is listed on its parent's page, not here. {% endcomment %}
  {% assign categorized_projects = site.projects | where: "category", category | where_exp: "project", "project.parent == nil" %}
  {% assign sorted_projects = categorized_projects | sort: "importance" %}
  <!-- Generate cards for each project -->
  {% if category == 'fun' and page.project_cards_interactive %}
  {% include craft-shelves.liquid %}
  {% assign site_experiments = categorized_projects | where: "site_experiment", true | sort: "debut_date" | reverse %}
  {% assign other_fun_projects = categorized_projects | where_exp: "project", "project.site_experiment != true" | sort: "importance" %}
  {% comment %}
    The experiments nest (2026-10-18): the website revamp holds the 3D home and the other site experiments,
    the 3D home holds the Graphics Lab, and the lab holds its experiments. Each level opens in place as a deck
    (assets/js/project-decks.mjs); the trail and #deck/<slug> say where the reader is.
  {% endcomment %}
  {% assign site_experiment_feature = false %}
  {% if site_experiments.size == 1 %}
    {% assign site_experiment_feature = true %}
  {% endif %}
  {% comment %}
    A lone top deck (the website revamp) opens by default on wide screens (2026-10-19), so its projects and the
    names of what the 3D home holds are in view without a click; phones and tablets keep it closed with its names
    on the face. A shared #deck/<slug> link still wins.
  {% endcomment %}
  <section
    class="site-experiment-index"
    aria-labelledby="site-experiments-title"
    data-project-deck-stage
    {% if site_experiment_feature %}
      data-project-deck-default="{{ site_experiments.first.slug }}" data-project-deck-default-media="(min-width: 992px)"
    {% endif %}
  >
    <div class="site-experiment-index-heading">
      <h3 id="site-experiments-title">Site experiments</h3>
      <p>
        My homepage began as a paper desk. Open the website redesign to follow it into the house, the graphics experiments and the things you can play with.
      </p>
    </div>
    <nav class="project-deck-trail" aria-label="Where you are in the site experiments" data-project-deck-trail hidden>
      <ol></ol>
    </nav>
    <div class="project-card-grid project-deck-root" data-project-card-grid data-site-experiment-grid aria-label="Site experiments, newest first">
      {% for project in site_experiments %}
        {% include projects.liquid heading_level=4 deck_depth=1 deck_feature=site_experiment_feature %}
      {% endfor %}
    </div>
    <script>
      // A shared #deck/<slug> link opens its level before the first paint, and so does the default deck on a wide
      // screen; project-decks.mjs takes over from here.
      (function () {
        // Restore the lists before the browser restores the scroll position on Back.
        var shelves = Array.from(document.querySelectorAll('.craft-shelf'));
        var saved = history.state && history.state.craftShelves;
        shelves.forEach(function (shelf, index) {
          if (saved && saved[index]) shelf.open = true;
          shelf.addEventListener('toggle', function () {
            var open = shelves.map(function (item) { return item.open; });
            history.replaceState(Object.assign({}, history.state, { craftShelves: open }), '');
          });
        });

        var match = /^#deck\/([a-z0-9-]+)$/.exec(window.location.hash);
        var stage = document.querySelector('[data-project-deck-stage]');
        var fallback = stage && stage.getAttribute('data-project-deck-default');
        var media = stage && stage.getAttribute('data-project-deck-default-media');
        var slug = match ? match[1] : fallback && media && window.matchMedia && window.matchMedia(media).matches ? fallback : null;
        var deck = slug && document.querySelector('[data-project-deck="' + slug + '"]');
        if (!deck) return;
        var path = [];
        for (var node = deck; node; node = node.parentElement && node.parentElement.closest('[data-project-deck]')) path.unshift(node);
        document.documentElement.setAttribute('data-project-deck-path', path.map(function (item) { return item.getAttribute('data-project-deck'); }).join('/'));
        path.forEach(function (item, index) {
          item.classList.add('is-open');
          if (index === path.length - 1) item.classList.add('is-current');
          var kids = item.querySelector(':scope > [data-project-deck-children]');
          if (kids) kids.removeAttribute('hidden');
          Array.prototype.forEach.call(item.parentElement.children, function (sibling) {
            if (sibling !== item) sibling.classList.add('is-folded');
          });
        });
        // A shared link brings its level into view now, before the page's scripts load (the browser's own scroll
        // restoration still wins on Back and reload). The default deck opens where it stands.
        if (!match) return;
        var nav = document.getElementById('navbar');
        var top = stage.getBoundingClientRect().top + window.scrollY - (nav ? nav.getBoundingClientRect().height : 0) - 18;
        window.scrollTo(0, Math.max(0, top + (stage.querySelector('.site-experiment-index-heading') || stage).offsetHeight));
        document.documentElement.setAttribute('data-project-deck-scrolled', '');
      })();
    </script>

  </section>
  {% if other_fun_projects.size > 0 %}
  <section class="project-subsection" aria-labelledby="other-fun-projects-title">
    <div class="project-subsection-heading">
      <h3 id="other-fun-projects-title">Other playful builds</h3>
    </div>
    <div class="project-card-grid" data-project-card-grid>
      {% for project in other_fun_projects %}
        {% include projects.liquid heading_level=4 %}
      {% endfor %}
    </div>
  </section>
  {% endif %}
  {% elsif page.horizontal %}
  <div class="container">
    <div class="row row-cols-1 row-cols-md-2">
    {% for project in sorted_projects %}
      {% include projects_horizontal.liquid %}
    {% endfor %}
    </div>
  </div>
  {% else %}
  {% if page.project_cards_interactive %}
  <div class="project-card-grid" data-project-card-grid>
  {% else %}
  <div class="row row-cols-1 row-cols-md-3">
  {% endif %}
    {% for project in sorted_projects %}
      {% include projects.liquid %}
    {% endfor %}
  </div>
  {% endif %}
  {% endfor %}

{% else %}

<!-- Display projects without categories -->

{% assign sorted_projects = site.projects | where_exp: "project", "project.parent == nil" | sort: "importance" %}

  <!-- Generate cards for each project -->

{% if page.horizontal %}

  <div class="container">
    <div class="row row-cols-1 row-cols-md-2">
    {% for project in sorted_projects %}
      {% include projects_horizontal.liquid %}
    {% endfor %}
    </div>
  </div>
  {% else %}
  {% if page.project_cards_interactive %}
  <div class="project-card-grid" data-project-card-grid>
  {% else %}
  <div class="row row-cols-1 row-cols-md-3">
  {% endif %}
    {% for project in sorted_projects %}
      {% include projects.liquid %}
    {% endfor %}
  </div>
  {% endif %}
{% endif %}
<div class="project-browser-origin">
  <a href="{{ '/projects/ikea-project-cards/' | relative_url }}">How this card view began</a>
</div>
<p class="project-inspiration-credit" id="project-index-end">
  Interaction note: card opening pattern inspired by <a href="https://www.ikea.com/global/en/stories/design/ikea-ps-2026-collection/" target="_blank" rel="noopener noreferrer">IKEA's PS 2026 collection story</a>; adapted here for an academic project browser.
</p>
</div>
