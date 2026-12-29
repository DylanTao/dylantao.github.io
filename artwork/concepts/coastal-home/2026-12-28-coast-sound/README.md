# The last step before silence

December 28, 2026 · Interaction sounds

Switching off effects could cut a footstep or a coffee pour in the middle of a wave. Each active contact now fades from its current level over 18 milliseconds. Within 20 milliseconds its source has stopped. The page soundtrack can keep going. If the tab disappears, the sound cuts off immediately and the fading voices cannot return.

[The comparison](contacts.csv) covers 22 different moments in each of eight sounds, from a step on stone to a pour. I rendered each in Chromium at 48 kHz against the same uninterrupted take. The largest change to the first sample after the switch fell from 0.12152 to 0.00000484 on a scale where 1 is full amplitude. The samples before the switch stayed identical. Every take was silent by 20 milliseconds. These measurements are on the dry signal before the master gain. They do not tell me which mix Sirui prefers.

The middle trial in the CSV used the audio engine’s hold command. It left a jump of 0.05719 on the worst take. The final version pins the current level at the instant of the switch, even when the gain previously had no scheduled changes. [Offline checks](../../../../test/site-sound-silence.test.mjs) compare a wading step and the coffee loop.

## When the steps never arrive

A single failed download or decode of [the contact recordings](../../../../assets/audio/coastal-foley/CREDITS.md) used to silence the steps, swimming and gym equipment for the whole visit. A later approach or contact can now try again. The first retry waits for two seconds of running audio. Repeated failures double the delay up to 30 seconds. No timer fetches anything and the lost steps stay in the past.

In a separate Chromium visit with effects off I saw no sound modules requested after the switch script and no audio context. After enabling effects, I interrupted the first request with a 503. Five attempts to play a step during the delay made no requests. A later wading step retrieved the recording. The next swim stroke played once. Turning off effects during that stroke and a pour released both sounds and let the context suspend. [Retry and release tests](../../../../test/scene-foley.test.mjs).

The PC concept archive under `2026-12-28-coast-sound` keeps the isolated renders, comparison scripts and trials. On this machine the existing record fade test sometimes missed the start. A diagnostic run against the earlier code recorded a running audio context with its clock and the record position both at zero through the first 700 ms. Two corresponding runs on this revision and a further run on the original reached full level in time. The final run passed all 51 sound tests.
