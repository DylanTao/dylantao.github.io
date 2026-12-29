---
layout: page
title: Not A Good Driver
description: "Drive a winding road in VRChat, ride beside a friend or watch from a lookout."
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
    <p class="project-case-kicker">VRChat world · 2024</p>
    <h1>Not A Good Driver</h1>
    <p class="project-case-lede">
      I built a winding road in VRChat so friends could drive together or watch from a lookout.
    </p>
    <div class="project-case-actions">
      <a href="https://vrchat.com/home/launch?worldId=wrld_ef581bd6-9d93-457e-b6a3-7d7f297f1cab" target="_blank" rel="noopener noreferrer">Try it in VRChat</a>
      <a href="{{ '/assets/downloads/site-experiments/not-a-good-driver-reproduction.md' | relative_url }}" download>Download the design brief</a>
    </div>
  </div>
  <div class="project-case-media">
    {% include figure.liquid loading="eager" path="assets/img/project_pics/not-a-good-driver/not-a-good-driver-teaser.png" width="1536" height="1024" title="Not A Good Driver concept artwork" alt="Illustrative low-poly concept artwork with drivers on a winding suspended road and spectators watching from a cliff" class="img-fluid" %}
  </div>
</section>

<section class="project-case-summary" aria-label="Not A Good Driver summary">
  <div>
    <span>Why</span>
    <p>I wanted friends to have something to do together even when only one person could steer.</p>
  </div>
  <div>
    <span>What</span>
    <p>A two-seat car, a suspended road and a spot on the ridge to watch the drive.</p>
  </div>
  <div>
    <span>How</span>
    <p>I put the passenger beside the driver and gave the lookout a clear view of the bends.</p>
  </div>
</section>

## Who can see the turn coming?

This sketch shows the same bend from both seats and the ridge.

<figure class="driver-ride" aria-label="Illustrated drive around a bend" hidden>
  <fieldset>
    <legend class="sr-only">Choose a viewpoint</legend>
    <label><input type="radio" name="driver-view" value="driver"><span>Driver</span></label>
    <label><input type="radio" name="driver-view" value="passenger"><span>Passenger</span></label>
    <label><input type="radio" name="driver-view" value="spectator" checked><span>Spectator</span></label>
    <label><input type="radio" name="driver-view" value="map"><span>Map</span></label>
  </fieldset>
  <div class="driver-ride-frame">
    <canvas width="1440" height="720" role="img" aria-label="A car takes a bend on a raised road above the sea" aria-describedby="driver-ride-caption"></canvas>
    <label class="driver-ride-route">
      <span>Approach</span>
      <input type="range" min="0" max="100" value="46" aria-label="Car position through the bend">
      <span>Exit</span>
    </label>
  </div>
  <figcaption id="driver-ride-caption" aria-live="polite"></figcaption>
</figure>
<script type="module" src="{{ '/assets/js/driver-ride.mjs' | relative_url | bust_file_cache }}"></script>

<div class="project-storyboard" data-driver-role-story role="list" aria-label="Driver passenger spectator story">
  <article class="project-storyboard-step" role="listitem">
    <h3>Driver</h3>
    <p>Watch the roadside arrows and decide when to steer.</p>
  </article>
  <article class="project-storyboard-step" role="listitem">
    <h3>Passenger</h3>
    <p>Ride beside the driver and point out the turn.</p>
  </article>
  <article class="project-storyboard-step" role="listitem">
    <h3>Spectator</h3>
    <p>Look down from the ridge to see the car and the bend together.</p>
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
  <figcaption>The driver and passenger share the car. A friend on the ridge can see the road ahead of them.</figcaption>
</figure>

## What I designed

From the passenger seat, I wanted a friend to be able to call out a turn. From the ridge, I wanted someone who’d just arrived to see where the car was headed before deciding whether to join.

I used AI to rough out some of the scenery. I chose where the road went, where people sat and what they could see.

<aside
  class="project-story-note"
  data-driver-teaser-kind="illustrative-concept-art"
  data-driver-runtime-capture="not-preserved"
  data-driver-historical-comparison="not-supported"
  aria-labelledby="driver-evidence-boundary-title"
>
  <h2 id="driver-evidence-boundary-title">About the illustrations</h2>
  <p>The teaser and the sketch are illustrations. They show how I designed each view. I don’t have a recording of the original world, so the sketch can’t tell us how people actually played. You can try the current version in VRChat.</p>
</aside>

<details class="project-story-disclosure">
  <summary id="driver-technical-summary">Project files and credits</summary>
  <div class="project-story-disclosure-body" aria-labelledby="driver-technical-summary">
    <ul>
      <li><strong>VRChat world:</strong> the page links to VRChat world <code>wrld_ef581bd6-9d93-457e-b6a3-7d7f297f1cab</code>.</li>
      <li><strong>Teaser:</strong> <code>not-a-good-driver-teaser.png</code> is 1536 × 1024 illustrative concept artwork, added to this repository at <code>9dcac07f0</code> on May 25, 2026.</li>
      <li><strong>Missing history:</strong> no exact historical world commit, runtime capture state, viewport, theme, or comparable earlier version is preserved in this repository.</li>
      <li><strong>AI scope:</strong> “AI-assisted prototyping” records the author's workflow description. No retained model, prompt, or controlled comparison supports a stronger causal claim.</li>
    </ul>
  </div>
</details>

<aside class="site-experiment-reproduce" aria-labelledby="driver-reproduce-title">
  <p class="project-case-kicker">Reproduce the pattern</p>
  <h2 id="driver-reproduce-title">Design the view around the roles.</h2>
  <p>The brief walks through where to put the seats and lookout, then how to check each view in VRChat.</p>
  <div class="project-case-actions">
    <a href="{{ '/assets/downloads/site-experiments/not-a-good-driver-reproduction.md' | relative_url }}" download>Download the design brief</a>
  </div>
</aside>
