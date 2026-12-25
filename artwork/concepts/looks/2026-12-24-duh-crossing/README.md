# A seat beside the switch

December 24, 2026 · Duh

## The question

Sirui wanted the little companion to travel between places. On a phone, a peek above the bottom of the screen could put his head over the house. A safe destination could still send him across a line of text or a live button.

## Two views and a performance

![The same 390 px screen. On the left Duh covers part of the 3D picture. On the right he sits between the welcome and the view switch.](seat.webp)

[Play Street dance at its page size](dance.webm). The 128 × 128 frame preserves the canvas size and the dancer's rise and fall. A hairline marks the floor. The recording uses a plain background to keep the thin strokes visible. On [/duh/studio/](https://dylantao.github.io/duh/studio/) there is room for the whole stage.

## What I would keep

I counted visible canvas pixels with alpha at least 64 over the active picture. At 390 × 844, 1,066 of the 1,355 visible pixels were inside it on the first screen. In the revision the count was zero at all six scroll samples for each of 390 × 844 and 390 × 1000 in daylight and 360 × 740 after dark. The switch was on 3D and the menus were shut. These are Chromium phone emulations.

The gap has just enough room for the round body at 68%. He keeps that shape there. In transit he curves around a short obstruction where possible and passes behind unavoidable ink, controls and the house. A hand dragging him still has priority. The separate test puts a full-height button across the route and checks the hit target frame by frame.

In the dance I can follow the turn into the handstand and the pause on two hands. The fastest sweep of one thin arm is easy to miss. I would keep the hold. The clock produced 612 poses in 9.8 seconds. The WebM uses a real-time recorder and can drop frames. This is my read of the performance, pending Sirui's own viewing.

## Record

Branch `work/duh-1224` from `767466d86`. The original crops, recording and measurement scripts are here. Full screens, per-frame measurements and an 18-pose sheet were captured under `C:/dev/site-takeover-worktrees/duh-1224/.jekyll-cache/visual-qa/duh/`. Run the scripts with Node from the site root and a Docker baseline at `127.0.0.1:8080`. Run `check.cjs before` against the original page, then `check.cjs after all` and `motion.cjs` to supply the checkout's companion modules. `contact.cjs` makes the paired crop and plays the recording at its native size.
