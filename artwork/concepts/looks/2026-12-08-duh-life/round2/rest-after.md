# Duh at rest, after

Duh's drawn pixels (the canvas's own alpha over 25%, so limbs and forms count) at rest, per page and size over 8 scroll positions from top to bottom. Each cell: the worst position's value, and in brackets in how many positions it was not zero. Measured at positions where Duh sits fully out; a deliberate peek is counted on its own, on the right.

- Outside: px of the drawing past the visual viewport's edge.
- Text, people, controls, floating: px² of drawing over lines of words, photographs of a person, controls under 40,000 px² (buttons, links, switches), and fixed or sticky things (the top bar, the chapter pill, back to top).
- Peeks: positions where Duh waits half behind the bottom edge on purpose; its strip's px² over words, and over people, controls or floating things, beside the least any place along the bottom edge could cover (where a full-width button or a wrapped link fills the whole bottom strip, no place covers nothing).
- Large surfaces (not a rule, for reading): px² over interactive things of 40,000 px² or more (the 3D home's picture, the footer's La Jolla scene, a card that is one link).

| page         | size    | outside px | over text px² | over people px² | over controls px² | over floating px² | hidden | peeks | peek strip over words px² | peek over people, controls, floating px² | least possible anywhere along the edge px² | large surfaces px² |
| ------------ | ------- | ---------- | ------------- | --------------- | ----------------- | ----------------- | ------ | ----- | ------------------------- | ---------------------------------------- | ------------------------------------------ | ------------------ |
| home         | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 675                       | 106                                      | 106                                        | 2527 (2/8)         |
| home-3d      | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 1/1   | 0                         | 0                                        | 0                                          | 1988 (1/1)         |
| portfolio    | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 1074                      | 12                                       | 12                                         | 1322 (1/8)         |
| norman       | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 553                       | 2226                                     | 2205                                       | 1322 (1/8)         |
| blog         | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 6/8   | 829                       | 1015                                     | 870                                        | 2527 (2/8)         |
| project      | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 5/8   | 868                       | 0                                        | 0                                          | 2527 (1/8)         |
| publications | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 1229                      | 0                                        | 0                                          | 1322 (1/8)         |
| cv           | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 248                       | 54                                       | 54                                         | 1322 (1/8)         |
| home         | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 1381                      | 940                                      | 940                                        | 2527 (1/8)         |
| portfolio    | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 869                       | 2137                                     | 2137                                       | 1322 (1/8)         |
| norman       | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 1369                      | 1271                                     | 1219                                       | 1322 (2/8)         |
| blog         | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 6/8   | 1114                      | 0                                        | 0                                          | 2527 (2/8)         |
| project      | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 678                       | 0                                        | 0                                          | 2527 (1/8)         |
| publications | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 1667                      | 1828                                     | 1828                                       | 1257 (1/8)         |
| cv           | 360x740 | 0          | 0             | 0               | 0                 | 0                 | 0      | 8/8   | 484                       | 0                                        | 0                                          | 1322 (1/8)         |

Peeks: 106 of 113 positions. Visible height 27 to 27 px of a body about 56 px tall; the strip covers at most 1667 px² of words.

## The chapter pill at 390 (not Duh; for a separate decision)

Over 40 scroll positions on each post:

| post      | pill shown | covers words | worst px² | mean px² when it covers | e.g.                                        |
| --------- | ---------- | ------------ | --------- | ----------------------- | ------------------------------------------- |
| portfolio | 34/40      | 31/34        | 24779     | 6828                    | There is a second re / There is a second re |
| norman    | 0/0        | 0/0          | 0         | 0                       |                                             |
