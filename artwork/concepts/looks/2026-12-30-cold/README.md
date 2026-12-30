# Publications cold-load probe

With the site running at http://127.0.0.1:8080 and the root Playwright dependency installed, set SITE_ROOT to the absolute repository directory and run node matched.cjs from a temporary output directory. The output is matched.json and element captures. Optional pixel comparison uses python inspect_compare.py with Pillow.

Each trial uses an empty Chromium context, GPU and WebGL disabled, no HTTPS, 3× CPU throttling, 40 ms latency and 10 Mbps download. The document is fulfilled from the same in-memory local response, subresources use the real local server. This isolates the script and image changes, not end-to-end delivery. The script restores the former opt-in if it is absent. Forced live motion avoids mistaking Playwright's normal still state for an unused script.

- old uses the opt-in for GSAP, ScrollTrigger and cinematic.js. Both widths had a live cinematic layer, zero matching targets and zero scroll triggers.
- trim removes only the opt-in class and the three corresponding deferred scripts. Their response bodies totaled 124,309 bytes. Separate gzip level 6 on the local responses gives an estimated 48,702 bytes. Do not infer a speed improvement from these single timing pairs. Layout bounds, full page height and shift scores match at 390 and 1440 CSS px, DPR 1. The 390px teaser crop is identical, with max per-channel difference of 1/255 on desktop.
- both also offers the existing generated workshop WebPs. Chromium picks the 480px WebP at DPR 1 and 2, cutting 30,106 bytes. The workshop subtitle and colored confetti soften, so keep the PNG.

No production timing, mobile hardware, or GPU claims. Scope excludes the other pages that still use GSAP.
