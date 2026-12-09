# Duh at rest, before

Duh's drawn pixels (the canvas's own alpha over 25%, so limbs and forms count) at rest, per page and size over 8 scroll positions from top to bottom. Each cell: the worst position's value, and in brackets in how many positions it was not zero. Measured at positions where Duh sits fully out; a deliberate peek is counted on its own, on the right.

- Outside: px of the drawing past the visual viewport's edge.
- Text, people, controls, floating: px² of drawing over lines of words, photographs of a person, controls under 40,000 px² (buttons, links, switches), and fixed or sticky things (the top bar, the chapter pill, back to top).
- Peeks: positions where Duh waits half behind the bottom edge on purpose; its strip's px² over words, and over people, controls or floating things, beside the least any place along the bottom edge could cover (where a full-width button or a wrapped link fills the whole bottom strip, no place covers nothing).
- Large surfaces (not a rule, for reading): px² over interactive things of 40,000 px² or more (the 3D home's picture, the footer's La Jolla scene, a card that is one link).

| page         | size    | outside px | over text px² | over people px² | over controls px² | over floating px² | hidden | peeks | peek strip over words px² | peek over people, controls, floating px² | least possible anywhere along the edge px² | large surfaces px² |
| ------------ | ------- | ---------- | ------------- | --------------- | ----------------- | ----------------- | ------ | ----- | ------------------------- | ---------------------------------------- | ------------------------------------------ | ------------------ |
| home         | 390x844 | 0          | 260 (3/8)     | 0               | 260 (1/8)         | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 251 (1/8)          |
| home-3d      | 390x844 | 0          | 0             | 0               | 0                 | 0                 | 0      | 0/1   | 0                         | 0                                        | 0                                          | 1470 (1/1)         |
| portfolio    | 390x844 | 0          | 1095 (7/8)    | 0               | 260 (1/8)         | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (2/8)         |
| norman       | 390x844 | 0          | 989 (3/8)     | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| blog         | 390x844 | 0          | 415 (3/8)     | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (2/8)         |
| project      | 390x844 | 0          | 377 (2/8)     | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1486 (1/8)         |
| publications | 390x844 | 0          | 1141 (6/8)    | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| cv           | 390x844 | 0          | 195 (1/8)     | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| home         | 360x740 | 0          | 1030 (5/8)    | 0               | 402 (1/8)         | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| portfolio    | 360x740 | 0          | 1022 (3/8)    | 1480 (1/8)      | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| norman       | 360x740 | 0          | 749 (2/8)     | 0               | 651 (1/8)         | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| blog         | 360x740 | 0          | 340 (2/8)     | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1460 (2/8)         |
| project      | 360x740 | 0          | 756 (6/8)     | 0               | 0                 | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| publications | 360x740 | 0          | 1067 (6/8)    | 0               | 577 (2/8)         | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |
| cv           | 360x740 | 0          | 169 (3/8)     | 0               | 84 (2/8)          | 0                 | 0      | 0/8   | 0                         | 0                                        | 0                                          | 1480 (1/8)         |

## The chapter pill at 390 (not Duh; for a separate decision)

Over 40 scroll positions on each post:

| post      | pill shown | covers words | worst px² | mean px² when it covers | e.g.                                        |
| --------- | ---------- | ------------ | --------- | ----------------------- | ------------------------------------------- |
| portfolio | 34/40      | 31/34        | 24779     | 6730                    | It is not only jobs. / It used to take code |
| norman    | 0/0        | 0/0          | 0         | 0                       |                                             |
