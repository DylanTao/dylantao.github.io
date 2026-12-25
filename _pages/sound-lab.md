---
layout: default
title: Sound lab
permalink: /sound-lab/
description: Every interface and object sound on the site, with before and after for the December 2026 restraint pass.
nav: false
sitemap: false
search: false
robots: noindex, nofollow
---

<div class="sound-lab" data-sound-lab data-sound="none">
  <p class="sound-lab-intro">
    Compare the original sounds with their quieter versions. The retired button press plays only here. Numbers are
    measured at the site's output at full volume (peak and RMS in dBFS, centre of the spectrum, share above 2 kHz, time to fall 40 dB, rise time). The homepage records run near -26 dBFS RMS over their loudest ten seconds.
  </p>
  <label class="sound-lab-volume">
    <span>Volume <strong data-sound-lab-volume-value>100</strong></span>
    <input type="range" min="0" max="100" step="1" value="100" aria-label="Volume, shared with the whole site" data-sound-lab-volume>
  </label>
  <ul class="sound-lab-list" data-sound-lab-list></ul>
</div>

<script type="application/json" id="sound-lab-measurements">{"latch":{"after":{"peakDb":-39.3,"rmsDb":-50.9,"centroidHz":577,"above2kPct":0,"fall40Ms":107,"attackMs":4.4},"before":{"peakDb":-30.9,"rmsDb":-43.4,"centroidHz":683,"above2kPct":0.3,"fall40Ms":132,"attackMs":4.3}},"detent":{"after":{"peakDb":-41,"rmsDb":-53.5,"centroidHz":458,"above2kPct":0,"fall40Ms":146,"attackMs":9.5},"before":{"peakDb":-29.1,"rmsDb":-42.3,"centroidHz":949,"above2kPct":3.4,"fall40Ms":252,"attackMs":7}},"pet":{"after":{"peakDb":-29.8,"rmsDb":-42,"centroidHz":282,"above2kPct":0,"fall40Ms":282,"attackMs":19},"before":{"peakDb":-29.8,"rmsDb":-42,"centroidHz":282,"above2kPct":0,"fall40Ms":282,"attackMs":19}},"land-soft-0.08":{"after":{"peakDb":-33.3,"rmsDb":-45.7,"centroidHz":178,"above2kPct":0.1,"fall40Ms":241,"attackMs":14.3},"before":{"peakDb":-33.3,"rmsDb":-45.7,"centroidHz":178,"above2kPct":0.1,"fall40Ms":241,"attackMs":14.3}},"land-soft-0.3":{"after":{"peakDb":-28.5,"rmsDb":-40.8,"centroidHz":178,"above2kPct":0.1,"fall40Ms":241,"attackMs":14.3},"before":{"peakDb":-28.5,"rmsDb":-40.8,"centroidHz":178,"above2kPct":0.1,"fall40Ms":241,"attackMs":14.3}},"land-soft-0.6":{"after":{"peakDb":-24.5,"rmsDb":-36.8,"centroidHz":178,"above2kPct":0.1,"fall40Ms":241,"attackMs":14.3},"before":{"peakDb":-24.5,"rmsDb":-36.8,"centroidHz":178,"above2kPct":0.1,"fall40Ms":241,"attackMs":14.3}},"land-hard-0.08":{"after":{"peakDb":-33.4,"rmsDb":-46.8,"centroidHz":289,"above2kPct":0.1,"fall40Ms":265,"attackMs":8.8},"before":{"peakDb":-33.4,"rmsDb":-46.8,"centroidHz":289,"above2kPct":0.1,"fall40Ms":265,"attackMs":8.8}},"land-hard-0.3":{"after":{"peakDb":-28.5,"rmsDb":-41.9,"centroidHz":289,"above2kPct":0.1,"fall40Ms":265,"attackMs":8.8},"before":{"peakDb":-28.5,"rmsDb":-41.9,"centroidHz":289,"above2kPct":0.1,"fall40Ms":265,"attackMs":8.8}},"land-hard-0.6":{"after":{"peakDb":-24.5,"rmsDb":-37.9,"centroidHz":289,"above2kPct":0.1,"fall40Ms":265,"attackMs":8.8},"before":{"peakDb":-24.5,"rmsDb":-37.9,"centroidHz":289,"above2kPct":0.1,"fall40Ms":265,"attackMs":8.8}},"land-ceramic-0.08":{"after":{"peakDb":-45.5,"rmsDb":-57.3,"centroidHz":184,"above2kPct":0,"fall40Ms":143,"attackMs":4.7},"before":{"peakDb":-31.5,"rmsDb":-46,"centroidHz":1252,"above2kPct":8.1,"fall40Ms":333,"attackMs":4.4}},"land-ceramic-0.3":{"after":{"peakDb":-40.6,"rmsDb":-52.5,"centroidHz":184,"above2kPct":0,"fall40Ms":143,"attackMs":4.7},"before":{"peakDb":-26.6,"rmsDb":-41.2,"centroidHz":1252,"above2kPct":8.1,"fall40Ms":333,"attackMs":4.4}},"land-ceramic-0.6":{"after":{"peakDb":-36.6,"rmsDb":-48.5,"centroidHz":184,"above2kPct":0,"fall40Ms":143,"attackMs":4.7},"before":{"peakDb":-22.8,"rmsDb":-37.3,"centroidHz":1253,"above2kPct":8.1,"fall40Ms":333,"attackMs":4.3}},"pour-0.2":{"after":{"peakDb":-37.8,"rmsDb":-55.5,"centroidHz":1490,"above2kPct":10.8,"fall40Ms":339,"attackMs":21.7},"before":{"peakDb":-28.7,"rmsDb":-46.4,"centroidHz":1490,"above2kPct":10.8,"fall40Ms":338,"attackMs":21.7}},"pour-0.8":{"after":{"peakDb":-28.9,"rmsDb":-46.2,"centroidHz":1215,"above2kPct":4.5,"fall40Ms":292,"attackMs":23.7},"before":{"peakDb":-19.8,"rmsDb":-37.1,"centroidHz":1215,"above2kPct":4.5,"fall40Ms":292,"attackMs":23.7}},"rail":{"after":{"peakDb":-43.4,"rmsDb":-57.1,"centroidHz":1514,"above2kPct":17.1,"fall40Ms":110,"attackMs":36.3},"before":{"peakDb":-37.4,"rmsDb":-51.1,"centroidHz":1514,"above2kPct":17.1,"fall40Ms":110,"attackMs":36.3}},"drag":{"after":{"peakDb":-36.3,"rmsDb":-49.5,"centroidHz":1409,"above2kPct":18.7,"fall40Ms":119,"attackMs":36.2},"before":{"peakDb":-36.3,"rmsDb":-49.5,"centroidHz":1409,"above2kPct":18.7,"fall40Ms":119,"attackMs":36.2}},"throw":{"after":{"peakDb":-36.1,"rmsDb":-54,"centroidHz":1296,"above2kPct":11.9,"fall40Ms":88,"attackMs":6.2},"before":{"peakDb":-36.1,"rmsDb":-54,"centroidHz":1296,"above2kPct":11.9,"fall40Ms":88,"attackMs":6.2}},"drip":{"after":{"peakDb":-42.7,"rmsDb":-54.5,"centroidHz":1303,"above2kPct":13.5,"fall40Ms":55,"attackMs":0.9},"before":{"peakDb":-35.8,"rmsDb":-47.7,"centroidHz":1303,"above2kPct":13.5,"fall40Ms":55,"attackMs":0.9}},"engine-tap":{"after":{"peakDb":-25.3,"rmsDb":-38.3,"centroidHz":1216,"above2kPct":0.6,"fall40Ms":38,"attackMs":1.1},"before":{"peakDb":-25.3,"rmsDb":-48.5,"centroidHz":1216,"above2kPct":0.6,"fall40Ms":515,"attackMs":1.1}},"engine-open":{"after":{"peakDb":-16.3,"rmsDb":-30,"centroidHz":645,"above2kPct":0.3,"fall40Ms":184,"attackMs":1.1},"before":{"peakDb":-15.8,"rmsDb":-32.1,"centroidHz":645,"above2kPct":0.3,"fall40Ms":937,"attackMs":1.1}},"engine-close":{"after":{"peakDb":-19.2,"rmsDb":-33.4,"centroidHz":630,"above2kPct":0.3,"fall40Ms":190,"attackMs":1.3},"before":{"peakDb":-18.4,"rmsDb":-37.3,"centroidHz":645,"above2kPct":0.3,"fall40Ms":912,"attackMs":1.3}},"engine-switch-on":{"after":{"peakDb":-15.4,"rmsDb":-29.4,"centroidHz":713,"above2kPct":0.7,"fall40Ms":227,"attackMs":1.7},"before":{"peakDb":-15.3,"rmsDb":-31.9,"centroidHz":697,"above2kPct":0.6,"fall40Ms":1203,"attackMs":1.6}},"engine-point-2":{"after":{"peakDb":-25.1,"rmsDb":-37.2,"centroidHz":569,"above2kPct":0.2,"fall40Ms":213,"attackMs":1.3},"before":{"peakDb":-24.8,"rmsDb":-41.4,"centroidHz":583,"above2kPct":0.2,"fall40Ms":975,"attackMs":2.8}}}</script>
<script type="module" src="{{ '/assets/js/sound/sound-lab-page.mjs' | relative_url | bust_file_cache }}"></script>

<style>
  .sound-lab {
    max-width: 72rem;
    margin: 0 auto;
  }
  .sound-lab-intro {
    color: var(--global-text-color-light);
    margin-bottom: 0.75rem;
  }
  .sound-lab-volume {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin: 0 0 1rem;
    font-weight: 600;
  }
  .sound-lab-volume span {
    min-width: 7.5rem;
  }
  .sound-lab-volume strong {
    display: inline-block;
    min-width: 2.5rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .sound-lab-volume input {
    flex: 1;
    max-width: 28rem;
    height: 0.75rem;
    appearance: none;
    border-radius: 999px;
    background: linear-gradient(
      to right,
      var(--global-theme-color) 0 var(--fill, 100%),
      var(--global-divider-color) var(--fill, 100%) 100%
    );
  }
  .sound-lab-volume input::-webkit-slider-thumb {
    appearance: none;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: var(--global-theme-color);
    border: 3px solid var(--global-bg-color);
  }
  .sound-lab-volume input::-moz-range-thumb {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: var(--global-theme-color);
    border: 3px solid var(--global-bg-color);
  }
  .sound-lab-volume input:focus-visible {
    outline: var(--md-lite-focus-ring);
    outline-offset: 4px;
  }
  .sound-lab-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 25rem), 1fr));
    gap: 0.25rem 1.5rem;
  }
  .sound-lab-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid var(--global-divider-color);
  }
  .sound-lab-text {
    font-size: 0.92rem;
    line-height: 1.3;
  }
  .sound-lab-text small {
    display: block;
    color: var(--global-text-color-light);
    font-size: 0.74rem;
    font-variant-numeric: tabular-nums;
  }
  .sound-lab-buttons {
    display: flex;
    gap: 0.4rem;
    flex: none;
  }
  .sound-lab-play {
    min-width: 4.5rem;
    min-height: 2.75rem;
    border-radius: 999px;
    border: 1px solid var(--global-divider-color);
    background: var(--global-card-bg-color);
    color: var(--global-text-color);
    font-weight: 600;
    cursor: pointer;
  }
  .sound-lab-play[data-which="after"] {
    border-color: var(--global-theme-color);
  }
  .sound-lab-play:hover {
    background: color-mix(in srgb, var(--global-text-color) 8%, var(--global-card-bg-color));
  }
  .sound-lab-play:focus-visible {
    outline: var(--md-lite-focus-ring);
    outline-offset: 2px;
  }
</style>
