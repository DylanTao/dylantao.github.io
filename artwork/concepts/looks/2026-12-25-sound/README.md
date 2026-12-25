# Five Inks at Noon

Silkscreen used to play Field notes’ guitar and violin. In [its own recording](../../../../assets/audio/coastal-score/silkscreen.mp3), a fingerpicked guitar plays alone for eleven seconds. A whistle answers three times. At 26.6 seconds the guitar takes the tune back. The [sleeve](../../../../assets/img/record-sleeves/silkscreen.svg) uses the house’s five noon inks on bare paper.

The original OpenAI Sound take cut off before the guitar came home. The edit returns to the second guitar phrase, then lets the opening chord die away. A 48 Hz high-pass filter removes rumble. A broad cut at 1,350 Hz (−9.4 dB, Q 1.4) brings the whistle closer to the strings. The final stereo MP3 runs 34.07 seconds at 112 kb/s and takes 478,168 bytes. The volume display shows 108 equal-time RMS windows measured from the encoded file.

## The same volume setting

Chromium decoded both files in stereo at 24 kHz. Each passed through its own gain and [the site’s master graph](../../../../assets/js/sound/engine.mjs) at full volume. FFmpeg measured the complete rendered PCM using loudnorm. At an initial gain of 0.55 the whistle piece measured −23.27 LUFS. A second listen through the graph at 0.22 kept the whistle clear.

| Look        | Gain | Integrated LUFS | True peak dBTP |
| ----------- | ---: | --------------: | -------------: |
| Field notes | 0.46 |          −30.15 |         −15.41 |
| Silkscreen  | 0.22 |          −30.18 |         −19.11 |

## What to listen for

Choose Silkscreen in Style. The sleeve and waveform appear before any score downloads. Press Play. A selection, a first scroll and a threshold crossing borrow different attacks from the guitar already in memory. Each has a short fade at both ends. Music plays through once.

With music and interaction sounds enabled, select a paper in the constellation for its note. Inspect an active day or week in Build Rhythm for three short beats starting there. The following slots with no recorded activity leave rests. The thermal instrument rises through the hour’s scale with the sampled heat level. Reduced motion and Pause motion silence those replies.
