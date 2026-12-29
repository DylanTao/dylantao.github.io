# Waiting at the gate

## The question

Sirui wants walking to feel immediate. The previous change let me [press Walk while the room was opening](../2026-12-28-one-press/README.md). Can I stand at the gate any sooner if the graphics driver gets the same work in a different order?

## Nine visits

![Time from the request for full screen to standing at the entrance. The current range was 6.97 to 8.10 seconds. The three trials overlapped that range or took longer.](timing.webp)

[Timing and frame intervals for each visit](walk.csv). In Chromium on the Windows PC I chose the entrance from the study, pressed Walk as it opened and held W after the first standing frame. I used the same lizard, viewport and moving reflection. In the last three visits I also captured a picture at the gate before moving. That capture falls outside the time to stand and can affect the later frame intervals.

## What I kept

I kept the current order. The three visits with it took 6.97, 7.69 and 8.10 seconds. Combining the incoming furniture and rooms took 7.46 and 7.40 seconds. That saved a queue entry on one visit. It also put the furniture in a separate list, where it could stay even after the visitor left the room.

Increasing the last pass from six materials to 24 at a time took 7.99 and 7.52 seconds. Finally I limited that pass to the animals and the new detail at the entrance. In one visit this part took only 23 milliseconds. I still had to wait for the rest of the house and a floor to stand on. The two visits took 8.65 and 8.72 seconds.

The spread is large for nine visits. None of these trials gave me a consistent reason to change the site. Across all nine visits, the collision builder started within 2 to 8 milliseconds of the last room attachment. Its first reply arrived 202 to 1,145 milliseconds after that attachment. In six visits the guide stood up within 3 milliseconds of the reply. The [earlier trial](../2026-12-28-first-footing/README.md) already tried starting the worker at full screen. From launch to the first reply took 195 to 1,140 milliseconds. Of that, 43 to 114 milliseconds elapsed between field initialization and preparing the first reply inside the worker. The rest includes startup, message delivery and competition for time on the page. These traces cannot assign a cost to each of those three.

## Record

Local main at `ef0cebae5`, December 28, 2026. The scripts, traces and paired entrance pictures are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-step-timing/`. The trial scripts changed the responses in test pages only.
