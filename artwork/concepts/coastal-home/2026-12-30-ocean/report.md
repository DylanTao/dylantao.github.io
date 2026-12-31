## Offline capture transport

With Playwright on the Node module path and the ocean study's `binary.cjs` beside this file, run `node transfer.cjs`. The script writes JSON to stdout and diagnostic timings to stderr.

One headless Chromium session ran offline with GPU and WebGL disabled. Playwright supplied the page and intercepted all POST requests locally. The test generated four deterministic typed-array views once in each process, with nonzero byte offsets and padding. They match the size of two RGBA Float32 targets, one Float32 depth target and one byte ID target at 1280 × 720. Each collector read the same browser buffers. Every key and byte was compared with the Node copy after each transfer.

The timer includes collection through availability of Node buffers and cleanup, including Blob file deletion. Browser startup, payload generation and equality checks are outside it. One warm-up pair preceded six alternating pairs. For 34,099,200 bytes the POST median was 2,416.74 ms and the Blob median was 180.56 ms. Blob finished first in all six pairs. All 14 transfers passed. The ratio of medians was 13.38 on this Windows machine. These measurements apply only to the local diagnostic harness. No scene rendering or visitor-facing page was measured.
