# When the room won't open

Choosing 3D used to return the reader to a greeting if the room failed to load. The explanation went away with the scene. A keyboard user focused on Full screen lost their place, and the tab still remembered 3D for the next visit.

| Before at 390 pixels                                       | After at 390 pixels                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| ![The greeting returns without an explanation](before.png) | ![A short notice next to the focused 3D switch](after.png) |

Interrupting the scene module now leaves the notice beside 2D and 3D and saves 2D. A reader using a scene control lands on the button that tries again. A reader who already moved to the theme button keeps that focus. Leaving for 2D on purpose keeps the greeting. The heading measured 44 pixels high in both states, even at 320.

![The recovery message and focus ring at 320 pixels](small.png)

The test holds the scene module before any WebGL work, moves focus into the card and then deliberately fails the import. It checks recovery. The cause of the earlier failure on a real visit remains unknown.

## Full screen

![Graphite noir's loading card at 390 pixels](graphite.png)

The outlined icon sits inside the controls at 390. It is 44 pixels square and its accessible name is Full screen. At 576 the visible label used 6 pixels of the gap before Rooms. It now returns at 600, where it fits. The loading check covers the card before a room opens.
