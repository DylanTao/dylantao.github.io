---
layout: page
title: Build rhythm
description: My GitHub contributions, day by day and year by year.
permalink: /github-activity/
nav: false
hide_title: true
panel_wide: true
github_activity: true
---

{% assign calendar = site.data.github_contributions %}
{% assign latest = calendar.yearly | last %}

<section class="github-activity-page" data-github-activity data-state="{% if latest and calendar.daily.size > 0 %}loading{% else %}unavailable{% endif %}">
  <header class="github-activity-hero">
    <h1 id="github-activity-title">Build rhythm.</h1>
    <a data-rhythm-profile href="https://github.com/DylanTao"><span class="build-rhythm-visit">View on </span>GitHub <span aria-hidden="true">↗</span></a>
  </header>

  <section class="build-rhythm-overview" data-build-rhythm-overview aria-label="My GitHub contributions">
    <header class="build-rhythm-toolbar" data-duh-static>
      <div class="build-rhythm-summary" data-rhythm-summary aria-live="polite" aria-atomic="true">
        <strong data-rhythm-total></strong>
        <span data-rhythm-total-label></span>
        <span class="sr-only" data-rhythm-period></span>
      </div>
      <div class="github-activity-segments" role="group" aria-label="Chart view">
        <button type="button" data-rhythm-view="daily" aria-pressed="true">Daily</button>
        <button type="button" data-rhythm-view="weekly" aria-pressed="false">Weekly</button>
        <button type="button" data-rhythm-view="cumulative" aria-pressed="false">Cumulative</button>
      </div>
      <div class="build-rhythm-year-picker">
        <button type="button" data-rhythm-year aria-expanded="false" aria-controls="rhythm-years">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="3"/>
            <path d="M7.5 3v4m9-4v4M3 10h18M8 14h1m3 0h1m3 0h.1M8 17h1m3 0h1"/>
          </svg>
          <span></span>
        </button>
        <div id="rhythm-years" role="group" aria-label="Contribution year" data-duh-protect hidden></div>
      </div>
    </header>
    <p class="sr-only" id="rhythm-detail-instructions">Use up and down to move by day, left and right by week. Home and End go to the first and last reported dates.</p>
    <p class="sr-only" id="rhythm-history-instructions">Use left and right to explore dates. Home and End go to the first and last dates. Press Enter to see that day in the calendar.</p>
    <div class="build-rhythm-plot-stage">
      <svg class="build-rhythm-chart" data-rhythm-detail-chart aria-describedby="rhythm-detail-instructions"></svg>
      <svg class="build-rhythm-chart" data-rhythm-chart aria-label="Cumulative GitHub contributions" aria-describedby="rhythm-history-instructions" hidden></svg>
    </div>
    <div class="build-rhythm-caption">
      <p class="build-rhythm-coverage" data-rhythm-coverage></p>
      <p class="build-rhythm-readout" data-rhythm-readout></p>
      <p class="build-rhythm-readout" data-rhythm-history-readout hidden></p>
      <div class="build-rhythm-legend" aria-hidden="true">Less<i></i><i></i><i></i><i></i><i></i>More</div>
    </div>
  </section>

  <p class="github-activity-unavailable" data-personal-code-unavailable>Code history is being rebuilt.</p>
  <noscript>{% if latest %}<p>{{ latest.contributions }} GitHub contributions in {{ latest.year }} as of {{ calendar.through | date: "%b %-d, %Y" }}.</p>{% endif %}</noscript>
  <footer class="build-rhythm-footer">
    <details class="build-rhythm-disclosure" data-rhythm-method>
      <summary>About the data</summary>
      <div class="build-rhythm-method-copy">
        <p>I use the counts from my <a href="https://github.com/DylanTao/DylanTao/blob/main/docs/github-contributions.json">GitHub contribution calendar</a>. The site checks daily. The latest day can still change.</p>
        <p>More saturated squares mean more activity on a logarithmic scale. Weeks start on Sunday and include only dates in the selected year. The cumulative line adds up contributions through each day.</p>
        <details class="build-rhythm-records" data-rhythm-records>
          <summary>Daily contributions</summary>
          <div class="build-rhythm-table-wrap" role="region" aria-label="Daily GitHub contributions" tabindex="0">
            <table class="build-rhythm-table">
              <caption data-rhythm-table-caption>GitHub contributions by date</caption>
              <thead><tr><th scope="col">Date</th><th scope="col">Contributions</th></tr></thead>
              <tbody data-rhythm-table-body></tbody>
            </table>
          </div>
        </details>
        <p>Inspired by <a href="https://rhythm-of-food.net/">The Rhythm of Food</a> by Google News Lab and Truth &amp; Beauty, and by <a href="https://jrthomp.com/">John Thompson</a>. I drew on <a href="https://idl.cs.washington.edu/files/2017-VegaLite-InfoVis.pdf">Vega-Lite</a> and <a href="https://www.frank.computer/chartability/">Chartability</a> for the interactions and table.</p>
      </div>
    </details>
  </footer>
  <script id="github-calendar-data" type="application/json">{{ calendar | jsonify }}</script>
</section>
