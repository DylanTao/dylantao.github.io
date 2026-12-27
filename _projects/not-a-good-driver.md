---
layout: page
title: Not A Good Driver
description: "A small VRChat world where one person drives, one rides along, and everyone else watches the chaos."
img: assets/img/project_pics/not-a-good-driver/not-a-good-driver-teaser.png
image_aspect: 3 / 2
card_image_fit: contain
importance: 0
category: fun
year: 2024
role: World builder
status: VRChat world
hide_title: true
---

<section class="project-case-hero">
  <div class="project-case-copy">
    <p class="project-case-kicker">VRChat world - social play experiment</p>
    <h1>Not A Good Driver</h1>
    <p class="project-case-lede">
      I built a small VRChat world around three ways into one joke: drive the road, share the ride, or watch the chaos unfold.
    </p>
    <div class="project-case-facts">
      <span>Driver</span>
      <span>Passenger</span>
      <span>Spectator</span>
      <span>Live VRChat world</span>
    </div>
    <div class="project-case-actions">
      <a href="https://vrchat.com/home/launch?worldId=wrld_ef581bd6-9d93-457e-b6a3-7d7f297f1cab" target="_blank" rel="noopener noreferrer">Try it in VRChat</a>
      <a href="{{ '/assets/downloads/site-experiments/not-a-good-driver-reproduction.md' | relative_url }}" download>Download the role-map brief</a>
    </div>
  </div>
  <div class="project-case-media">
    {% include figure.liquid loading="eager" path="assets/img/project_pics/not-a-good-driver/not-a-good-driver-teaser.png" width="1536" height="1024" title="Not A Good Driver concept artwork" alt="Illustrative low-poly concept artwork with drivers on a winding suspended road and spectators watching from a cliff" class="img-fluid" %}
  </div>
</section>

<section class="project-case-summary" aria-label="Not A Good Driver summary">
  <div>
    <span>Why</span>
    <p>Driving badly is funnier when a friend can ride along and someone else can watch the failure coming.</p>
  </div>
  <div>
    <span>What</span>
    <p>A small VRChat world with a winding road, a shared cab, and a lookout for three ways into the same joke.</p>
  </div>
  <div>
    <span>How</span>
    <p>I placed the road, passenger seat, and spectator view so all three roles could follow the same mishap.</p>
  </div>
</section>

## One road, three ways into the joke

The world does not need a long tutorial. Pick a role: cause the trouble, ride through it, or watch it become a show.

<div class="project-storyboard" data-driver-role-story role="list" aria-label="Driver passenger spectator story">
  <article class="project-storyboard-step" role="listitem">
    <h3>Driver · create the action</h3>
    <p>The driver commits to the road and gives everyone else something to react to. The route needs to read fast enough that steering, surprise, and recovery can all happen in public.</p>
  </article>
  <article class="project-storyboard-step" role="listitem">
    <h3>Passenger · share the ride</h3>
    <p>The passenger joins the action without choosing the route. Sitting next to the driver leaves room for conversation and for watching someone else's bad decision arrive.</p>
  </article>
  <article class="project-storyboard-step" role="listitem">
    <h3>Spectator · make it a show</h3>
    <p>The spectator sees enough of the road to understand the setup and spot trouble early. They can join the laugh without getting in the vehicle.</p>
  </article>
</div>

<figure class="driver-role-map" data-evidence-kind="conceptual-role-and-sightline-anatomy">
  <svg viewBox="0 0 800 250" role="img" aria-labelledby="driver-role-map-title driver-role-map-description">
    <title id="driver-role-map-title">Two seats in the car, one view from the hill</title>
    <desc id="driver-role-map-description">A driver and a passenger take a bend together. The spectator on the ridge can see both of them and the road ahead.</desc>
    <path class="driver-role-map-road" d="M30 226Q105 194 216 196C470 202 411 90 599 143Q721 181 774 117"></path>
    <path class="driver-role-map-stripe" d="M30 226Q105 194 216 196C470 202 411 90 599 143Q721 181 774 117"></path>
    <path class="driver-role-map-sightline" d="M600 67 287 94M601 82 484 137"></path>
    <g class="driver-role-map-stop" transform="translate(231 145)">
      <g class="driver-cab">
        <path d="M-95 26v-34l16-56q5-15 20-15H59q15 0 20 15L95-8v34Z"></path>
        <circle cx="-36" cy="-42" r="18"></circle>
        <circle cx="36" cy="-42" r="18"></circle>
        <path d="M-66-5q5-36 30-9 25-27 30 9M9-5a27 19 0 0 1 54 0"></path>
        <circle cx="-36" cy="-4" r="20"></circle>
        <path d="M-53-11l17 8 17-8M-36-3v14M-80 22v19h24V22M56 22v19h24V22"></path>
        <rect x="-96" y="-4" width="192" height="36" rx="12"></rect>
        <path d="M-75 14h19m112 0h19m-95 0h40"></path>
      </g>
    </g>
    <g class="driver-role-map-stop" transform="translate(642 65)">
      <circle r="42"></circle>
      <path d="M-29 0Q0-35 29 0 0 35-29 0Z"></path>
      <circle r="9"></circle>
    </g>
  </svg>
  <div class="driver-role-labels" aria-hidden="true"><span>Driver + passenger</span><span>Spectator</span></div>
  <figcaption>Only one person steers. The passenger sees the bend from inside the car. From up on the ridge, a friend can see what’s about to go wrong.</figcaption>
</figure>

## What I designed

I placed the route, shared cab, and lookout so a newcomer could find the action and choose a role without reading much. The scenery supports that choice, then leaves the actual social moment unscripted.

AI helped me block out rough world assets. I decided where people could drive, ride, watch, and what stayed unscripted.

<aside
  class="project-story-note"
  data-driver-teaser-kind="illustrative-concept-art"
  data-driver-runtime-capture="not-preserved"
  data-driver-historical-comparison="not-supported"
  aria-labelledby="driver-evidence-boundary-title"
>
  <p class="project-case-kicker">Evidence boundary</p>
  <h2 id="driver-evidence-boundary-title">What the surviving evidence supports</h2>
  <p>The teaser is illustrative concept art, and the linked VRChat world is the current artifact. Because no historical runtime capture survives, the role story describes design intent rather than observed player behavior.</p>
</aside>

<details class="project-story-disclosure">
  <summary id="driver-technical-summary">Artifact and provenance notes</summary>
  <div class="project-story-disclosure-body" aria-labelledby="driver-technical-summary">
    <ul>
      <li><strong>Live artifact:</strong> the page links to VRChat world <code>wrld_ef581bd6-9d93-457e-b6a3-7d7f297f1cab</code>.</li>
      <li><strong>Teaser:</strong> <code>not-a-good-driver-teaser.png</code> is 1536 × 1024 illustrative concept artwork, added to this repository at <code>9dcac07f0</code> on May 25, 2026.</li>
      <li><strong>Missing history:</strong> no exact historical world commit, runtime capture state, viewport, theme, or comparable earlier version is preserved in this repository.</li>
      <li><strong>AI scope:</strong> “AI-assisted prototyping” records the author's workflow description. No retained model, prompt, or controlled comparison supports a stronger causal claim.</li>
    </ul>
  </div>
</details>

<aside class="site-experiment-reproduce" aria-labelledby="driver-reproduce-title">
  <p class="project-case-kicker">Reproduce the pattern</p>
  <h2 id="driver-reproduce-title">Design the view around the roles.</h2>
  <p>The brief starts with driving, riding, and watching before it asks for scenery. It keeps this role map conceptual, requires validation in the live world, and does not invent a version history.</p>
  <div class="project-case-actions">
    <a href="{{ '/assets/downloads/site-experiments/not-a-good-driver-reproduction.md' | relative_url }}" download>Download the coding-agent brief</a>
  </div>
</aside>
