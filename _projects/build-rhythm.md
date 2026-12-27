---
layout: page
title: Build Rhythm
description: "A page for seeing when I build: daily code activity by source, read for cadence and change rather than as a score."
img: assets/img/project_pics/site-experiments/build-rhythm-commits-2026-09-29-1440-light.png
image_aspect: 1330 / 1142
card_avoid_scaling: true
importance: -30
category: fun
site_experiment: true
parent: website-revamp
debut_date: 2026-07-11T14:46:58-07:00
year: 2026
role: Designer, builder, reviewer
status: Site experiment
hide_title: true
design_story_class: sirui-editorial-story build-rhythm-story-page
ai_context:
  question: What can a daily code trace reveal about the cadence of making without turning activity into a productivity score?
  evidence:
    - The live explorer shows recorded Personal commits by day and week. The September screenshot preserves an earlier comparison of sources.
    - A taller commit plot and labeled square-root steps keep large bursts distinguishable without hiding ordinary days.
  boundary: The rhythm shows bunching, scale, and quiet stretches; it does not establish productivity, quality, effort, or why a day was busy.
  reproduction:
    - Keep one clock and expose the exact source table behind every chart.
    - Validate each source calendar and coverage window before rendering a history.
  source_urls:
    - https://dylantao.github.io/github-activity/
    - https://github.com/DylanTao/dylantao.github.io
    - https://rhythm-of-food.net/
---

<section class="project-case-hero site-experiment-hero">
  <div class="project-case-copy">
    <p class="project-case-kicker">One rhythm, never a score</p>
    <h1>Build Rhythm</h1>
    <p class="project-case-lede">
      Build Rhythm reveals when my making bunches up and when it goes quiet. It cannot tell me whether a busy day was productive or whether a large change was good. Those limits are the reason the page keeps one clock and its exact table in view, and the reason the two token clocks that once sat beside it are gone.
    </p>
    <p class="project-design-question"><span>Reading question</span> What can an activity trace help me notice without pretending to measure the quality of the work?</p>
    <div class="project-case-actions">
      <a href="{{ '/github-activity/' | relative_url }}">Open the live rhythm and table</a>
      <a href="{{ '/assets/downloads/site-experiments/build-rhythm-reproduction.md' | relative_url }}" download>Download the reproduction guide</a>
    </div>
  </div>
  <figure
    class="project-case-media site-experiment-evidence-figure"
    data-paper-static-accent="waves"
    data-evidence-kind="runtime-capture-live-data"
    data-capture-date="2026-09-29"
    data-capture-viewport="1440x1000"
    data-capture-theme="light"
    data-capture-interaction-state="three-years-readable-latest-label"
  >
    <img src="{{ '/assets/img/project_pics/site-experiments/build-rhythm-commits-2026-09-29-1440-light.png' | relative_url }}" alt="Build Rhythm's taller commit chart: total and authored commits per day with detailed square-root ticks, three-year window on the readable scale" loading="eager" width="1330" height="1142">
    <figcaption><strong>Live code history, captured September 29, 2026.</strong> This earlier version compared total and authored commits over three years. The live explorer now follows one history, Personal. <span class="project-visual-credit">Visual field: <a href="https://shaders.paper.design/waves" target="_blank" rel="noopener noreferrer">Paper Shaders' Waves</a> by <a href="https://paper.design/" target="_blank" rel="noopener noreferrer">Paper</a>.</span></figcaption>
  </figure>
</section>

<section class="build-rhythm-conclusion" aria-labelledby="build-rhythm-conclusion-title">
  <p class="project-case-kicker">The conclusion</p>
  <h2 id="build-rhythm-conclusion-title">The shape is useful; the score would be fiction.</h2>
  <p>Bursts can help me remember a release, a deadline, or a long iteration loop. Quiet stretches can prompt a question. Neither one ranks the work. I use the chart to find a moment worth inspecting, then use the table and source record to see what was actually counted.</p>
</section>

## Two questions, one clock

Pick a stretch of time in the live explorer, then choose a year. I use the two views to ask different questions about the same record.

<ol class="build-rhythm-questions" aria-label="Questions answered by the Build Rhythm chart">
  <li>
    <p class="project-case-kicker">Code cadence</p>
    <h3>When did the code work bunch up?</h3>
    <p>Follow the accumulated Personal history. A steeper stretch means more commits landed close together. Choose that year and switch to <strong>Weekly</strong> to see whether one week accounts for most of the rise.</p>
    <p class="build-rhythm-limit"><strong>It cannot establish:</strong> time spent, difficulty, quality, or whether a large diff mattered more.</p>
  </li>
  <li>
    <p class="project-case-kicker">Readable detail</p>
    <h3>What happens between the biggest bursts?</h3>
    <p>Switch to <strong>Daily</strong>. Point to a day or use the arrow keys to read its count. A verified zero means the record shows no commits that day. A missing value leaves the question open. For exact dates, open <strong>About the data</strong> and choose <strong>Read recorded daily values</strong>.</p>
    <p class="build-rhythm-limit"><strong>It cannot establish:</strong> whether a large change was good, how long it took, or what caused a burst.</p>
  </li>
</ol>

<aside class="project-story-note project-story-note--privacy" aria-labelledby="build-rhythm-privacy-title">
  <p class="project-case-kicker">Privacy boundary</p>
  <h2 id="build-rhythm-privacy-title">The public view stops at daily counts.</h2>
  <p>The calendar and the table show daily counts for Personal. No commit hashes, messages, repository names, or identities leave the source record.</p>
</aside>

I removed the additions and deletions chart because repository text churn was drawing attention away from the rhythm I wanted to see. The website and GitHub profile now give that space to commits.

## Why the pacing changed

John Thompson shared [The Rhythm of Food](https://rhythm-of-food.net/) during a design session on balancing performance, interactivity, and effort across SVG, Canvas, and WebGL. The lesson I carried over was pacing: make one relationship legible, then let the reader inspect the record. I used that principle without copying its visual language or implementation.

<details class="project-story-disclosure">
  <summary>Receipts: how the clocks came and went</summary>
  <div class="project-story-disclosure-body">
    <p>An earlier version put GitHub activity and source-linked token history in one workbench. They looked like one story even though they used different evidence and clocks. Later versions pulled them apart, and on September 8, 2026 the token clocks left the page for good: the site-build estimate could only see one machine's retained logs, and once every agent user has billions of tokens the total stopped saying anything.</p>
    <ol class="project-story-beats" aria-label="Build Rhythm turning points">
      <li class="project-story-beat">
        <p class="project-case-kicker">First version</p>
        <h3>I started with GitHub weeks.</h3>
        <p>The GitHub-only workbench at <a href="https://github.com/DylanTao/dylantao.github.io/commit/b4203f3eab8361f45ccf14bbe6f307b3f5a7f191"><code>b4203f3ea</code></a> made ordinary weeks visible: commits for cadence, line changes for scale. <a href="https://github.com/DylanTao/dylantao.github.io/commit/71b8f4c890f6d27b6c8da4b6f019af352c4882bd"><code>71b8f4c89</code></a> then placed Codex history beside it.</p>
      </li>
      <li class="project-story-beat">
        <p class="project-case-kicker">What went wrong</p>
        <h3>The side-by-side view blurred two different clocks.</h3>
        <p><a href="https://github.com/DylanTao/dylantao.github.io/commit/ed0d3ba40f2ed773c3242fabb8e6fc040a289742"><code>ed0d3ba40</code></a> pulled the GitHub and Codex views apart. At <a href="https://github.com/DylanTao/dylantao.github.io/commit/7e224db12c03c854924a282d66a91a6acafc9607"><code>7e224db12</code></a>, the public account view became one rounded checkpoint instead of a history that could expose its sources.</p>
      </li>
      <li class="project-story-beat">
        <p class="project-case-kicker">What stayed</p>
        <h3>One clock remained once the tokens stopped saying anything.</h3>
        <p><a href="https://github.com/DylanTao/dylantao.github.io/commit/6edea07f4c81efe60f7b6efaa6652fc153de19ae"><code>6edea07f4</code></a> brought back this site's rounded daily token estimate as a separate series, and the code explorer later carried completed personal agent days in an independently dated inset. On September 8, 2026 I removed both token clocks. The estimate saw one machine's retained Codex logs, so it undercounted the Claude work that built much of this site, and the tally of commits included the commits that refreshed the tally. The code explorer kept every interaction.</p>
      </li>
    </ol>
  </div>
</details>

<details class="project-story-disclosure">
  <summary>Receipts: full data and revision record</summary>
  <div class="project-story-disclosure-body">
    <p><strong>Hero evidence:</strong> the screenshot is a historical capture of the code-history explorer on September 29, 2026 at 1440 by 1000 in the light theme, three-year window, readable scale, latest label pinned. It uses the newly verified personal record through September 28 and preserves the intern source's declared coverage. Page navigation and the floating companion are hidden for this content-only capture.</p>
    <p><strong>Reading the September screenshot.</strong> Reported commits mark active calendar labels. The quiet outer line is the reported total across visible sources. The crisp inner line is authored commits, and the soft band between them is merges and deploys. Those two lines belong to the September design.</p>
    <p><strong>Data contract:</strong> One signal, never a score. Code history appears only after exact source-calendar coverage validates for every named source. The current schema carries only total and authored commits; the older four-metric schema remains readable during migration. Personal uses GitHub profile author-date labels completed in <code>America/Los_Angeles</code>; contributed feeds use UTC labels, so matching labels do not pretend to be one shared 24-hour window. The website now shows Personal by day or week. GitHub's broader contribution total also includes activities such as pull requests, issues and reviews.</p>
    <ol class="site-experiment-ledger" aria-label="Build Rhythm iteration record">
      <li><time datetime="2026-07-11">Jul 11</time><code>b4203f3ea</code><span>Introduced the activity view with keyboard inspection, an exact table, and a privacy-safe fallback.</span></li>
      <li><time datetime="2026-07-12">Jul 12</time><code>71b8f4c89</code><span>Added Codex token history beside the GitHub view, creating the crowded state that the next revision separated.</span></li>
      <li><time datetime="2026-07-12">Jul 12</time><code>ed0d3ba40</code><span>Separated the Codex and GitHub horizons after one overview implied a relationship the data could not support.</span></li>
      <li><time datetime="2026-07-13">Jul 13</time><code>d3f13be35</code><span>Removed causal and cost clutter so the evidence returned to cadence and change.</span></li>
      <li><time datetime="2026-07-14">Jul 14</time><code>1b07cea4c</code><span>Restored additions and deletions with readable and literal scales plus stronger responsive evidence.</span></li>
      <li><time datetime="2026-07-15">Jul 15</time><code>6b4b7bd59</code><span>Added a scroll-led reading that teaches cadence, magnitude, scale, and the separate Codex clock before handing control to the exact explorer.</span></li>
      <li><time datetime="2026-07-16">Jul 16</time><code>7e224db12</code><span>Replaced source-level account history with one identity-free direct checkpoint.</span></li>
      <li><time datetime="2026-07-16">Jul 16</time><code>6edea07f4</code><span>Restored the rounded repo-scoped token estimate as a separate series within the public boundary.</span></li>
      <li><time datetime="2026-09-05">Sep 5</time><code>90e9f613b</code><span>Moved the encoding key into an HTML strip with the profile SVG's words, plainer panel headings, an olive intern band with a seam, and per-source readout cells.</span></li>
      <li><time datetime="2026-09-08">Sep 8</time><code aria-hidden="true"></code><span>Retired both token clocks and their pipelines; the page now reads code cadence and change only, with a live capture as its hero.</span></li>
      <li><time datetime="2026-09-27">Sep 27</time><code aria-hidden="true"></code><span>Removed line-change metrics from the website and GitHub profile, giving commits the full chart height and finer logarithmic ticks.</span></li>
      <li><time datetime="2026-09-29">Sep 29</time><code aria-hidden="true"></code><span>Retired diff collection, refreshed the complete personal record, and changed Readable to a square-root scale so growing commit bursts remain distinguishable.</span></li>
    </ol>
  </div>
</details>

<aside class="site-experiment-reproduce" aria-labelledby="build-rhythm-reproduce-title">
  <p class="project-case-kicker">Reproduce the pattern</p>
  <h2 id="build-rhythm-reproduce-title">Build it from your own aggregate record.</h2>
  <p>The guide covers the data scope, chart sequence, accessible table, reduced-motion state, and checks I used on this page.</p>
  <a href="{{ '/assets/downloads/site-experiments/build-rhythm-reproduction.md' | relative_url }}" download>Download the coding-agent brief</a>
</aside>

## Credits

[The Rhythm of Food](https://rhythm-of-food.net/) was made by Google News Lab and Truth & Beauty. Thanks to [John Thompson](https://jrthomp.com/) for sharing it and starting the conversation about storytelling across web rendering systems.
