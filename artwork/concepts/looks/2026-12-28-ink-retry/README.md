# Drawing again

December 28, 2026 · Little La Jolla

When I blocked the pencil code, the switch still said Graphite noir. The house had flat colour and no pencil marks. Now a direct link gives the visitor a usable Photoreal room if the drawing fails twice. The page and switch agree with it. The visit still remembers the original choice.

![Four study visits with a failed download at left and the same view after the visitor chose the drawing again at right. Graphite noir, Brushwork, Field notes and Silkscreen.](recover.webp)

I interrupted each of these four visits twice, first on entry and again using the keyboard in the Style menu. The second interruption left the view and switch alone. Choosing the same drawing once more brought it back. All four ran with reduced motion in Chromium on the PC.

The browser can remember a failed module for as long as the page stays open. A failed download now gets a fresh address on retry. A frame never requests a drawing. Background loading has one attempt. A deliberate choice can try once more.

The [browser checks](../../../../test/visual/desk-scene.spec.js) hold a request to check the busy state, release it and compare the pictures. They also exercise Thermal print and changing direction mid-fade. The first view measured 4,148,071 bytes against the 4 MiB allowance. I rebuilt the lighting cache for the changed controller and compared the stored light values. They matched. The full captures, scripts and checks are in the local `2026-12-28-ink-retry` folder.
