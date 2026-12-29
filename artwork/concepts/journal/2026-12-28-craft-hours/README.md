# The library at five

December 28, 2026 · [B1](../../../../docs/todo.md) · [Context-Aware Encoding](../../../../_projects/context-aware-encoding.md) · `work/craft-hours-1228` from `132c0ae3a`

The original drawing lets you open the hours branch. The next paragraph asked you to imagine taking a sentence away. Could a reader try the shorter answer and see exactly when it fails?

![The original branch drawing and the paragraph about removing a sentence.](before.png)

## Same clock, two Fridays

| First Friday at 5 pm                                                   | Second Friday at 5 pm                                                             |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![The short answer says six. The doors are already closed.](first.png) | ![The Friday entry explains the exception. This week the doors open.](second.png) |

Changing the passage leaves the clock and doors alone. Change the day or move the clock to find the two hours when the short answer sends you to a locked door. The shelf, clock and sliding doors are an original illustration of the guide above them. The schedule is fixed. No model runs here.

The first phone version wrapped the third choice onto another line and left two blank lines after the short answer. Shorter labels and a caption that fits its text keep the controls together at 390 px.

## Checks

The [interaction test](../../../../test/visual/navigation-motion.spec.js) crossed both closing times by keyboard, compared the three passages and tapped the phone controls. Four Chromium widths passed. Light and dark captures at 390, 768, 1280 and 1440 px had no horizontal overflow. The doors slide for 320 ms and snap into place with reduced motion. Print and a missing module leave the explanation and the original route drawing.

The local preview served the production Jekyll fragment and compiled stylesheet over the existing article on port 8080. It omitted live reload and the WebGL footer. Full captures and measurements stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-craft-hours`.

## From the library

![The Rooms menu at 390 pixels and the clock after following its link.](door.webp)

Choose Library clock beside Paper Constellation. The link opens the experiment at the two Fridays. In the desktop and phone checks the two targets remained separate and the heading cleared the bar at the top.

## From the onsen

![The onsen menu at 390 pixels and the pool floor comparison reached from it.](bath.webp)

The onsen leads to [Light Paths](../../../../_projects/light-paths.md). Choose Light through water in Rooms to compare two ways of finding the bright patch on the pool floor. With reduced motion, the reader first sees the finished frames. The link measured 44 pixels high at 390 and 1440 pixels. The phone tap and keyboard checks both landed with the heading in view.

## Back to the bath

![Before, the portrait replaced the bath. After, Back opens the room again with the lantern lit.](back.webp)

December 29. Follow a craft in the same tab. The home entry in browser history remembers which room you came from. If the browser restores the live document, leave its camera alone. If it builds a new one, wait until the scene is ready, then use the same control as a visitor opening the room. That restores the room, without saving an exact camera pose or reopening fullscreen.

[The test](../../../../test/visual/desk-scene.spec.js) took the link by keyboard at 1440 px and by touch at 390 px. Both came back to the onsen and reloaded to the portrait. The browser clock stays native for this test because the simulated clock removes the navigation timing entry. A physical phone still needs a check.
