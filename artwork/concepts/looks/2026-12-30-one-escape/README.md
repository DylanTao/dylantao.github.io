# One Escape, one layer

Open the theme controls over a paper you pinned, then press Escape. The first key should return to the sun button. A second Escape can dismiss the paper. The open research deck on Crafts should follow the same rule.

![Before, the paper disappears and Crafts jumps to another section](before.jpg)

![After, both views keep the same position and selection](after.jpg)

The left half of each pair shows the open menu. On the right the menu has closed. The key used to reach a second handler on the document. The visible control now owns that key, including when focus has returned to the toggle.

## Changing the time

A pending keyboard preview could interrupt a new drag. A lost pointer could keep scrubbing after release. The knob now commits the last sample once, ignores extra touches and retires its old timer. A normal pointer release uses its own coordinates. Pressing Escape during a drag also closes the menu.

Recheck with `navigation-motion.spec.js`, filtering for `Escape closes the theme dialog alone|theme stops|sun arc` on desktop and `theme stops|sun arc retires` at phone width. The tests cover two layers of Escape, focus and scroll, delayed commit, lost capture, blur and two contacts. Phone-width simulation leaves real-device input to the device pass.
