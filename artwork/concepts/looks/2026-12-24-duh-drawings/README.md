# The same dance, seven drawings

December 24, 2026 · Duh

## The question

Sirui wanted the whole site to change with the look, right down to the little companion. How much can a visitor tell from a body about 56 pixels across?

## The drawings

![The old drawings. Six looks share the same shaded ball and red apple. Only the pencil drawing changes.](before.webp)

![Seven revised drawings. Each column shows the round body by day, the apple after dark and the body turning at speed.](after.webp)

Each panel takes the portrait's actual 128 px canvas. The backgrounds are swatches of the page colours. The first and last rows use noon. The middle one uses evening. The third row gives each drawing the same six frames of movement.

## What I would keep

At this scale the difference between the violet arc of Field notes and the solid cutout in Silkscreen is readable in a glance. The first [brush test](first-brush.webp) looked striped. I kept the same sweep but interrupted the ends of the strokes with shorter dabs. The brush changes its placement when the body stops. The dots on the cel travel with the body. The speed lines and the short trail of warmth point back along its path.

The simulation still places feet and tests obstacles on every frame. Cosmic cel holds its rolling and performing drawings for two film frames. A one-second test at 60 Hz produced 12 different drawings. In Thermal print the trail had disappeared after 45 frames at rest. Under reduced motion the first still frame had no trail or speed lines. Both checks passed in Chromium at desktop and phone sizes. The seven noon and seven evening drawings were distinct in each run. Photoreal and Graphite noir retain their previous rendering.

## Record

Branch `work/duh-1224`, after `2a53d68af`. All three full-size sheets are here. The [capture script](sheet.cjs) runs with Node from the site root against Docker at `127.0.0.1:8080`. With `before` it uses the served modules. With no argument it uses the current checkout's companion modules. The original work directory is `C:/dev/site-takeover-worktrees/duh-1224/.jekyll-cache/visual-qa/duh/drawings/`. The drawing checks are in `test/visual/duh.spec.js`.
