# Reproducing the Paper List / Paper Constellation pattern

This guide describes how to add an optional relationship view to a publication page without weakening its bibliography, accessibility, or privacy boundaries.

## 1. Start with the authoritative record

Keep bibliographic facts in one canonical source. On this site, `_bibliography/papers.bib` owns titles, authors, venues, dates, and paper links. `_data/publication_lens.yml` owns display classifications, authorship roles, and volatile lifetime citation totals. The constellation data is an editorial overlay; it must not duplicate or override those facts.

The HTML order should be:

1. the canonical bibliography, visible by default;
2. the optional constellation, server-rendered but hidden by default;
3. a view switch that is itself hidden until JavaScript initializes.

With JavaScript disabled, the switch stays hidden and the full bibliography remains available.

## 2. Use a small deterministic overlay

Create one reviewed data file with these concepts:

- three stable threads with labels, summaries, and anchor coordinates;
- accepted-paper keys that must exactly match the canonical bibliography;
- explicit paper memberships such as `primary`, `bridge`, or `adjacent`;
- bounded x/y coordinates rather than runtime force simulation;
- a short, explicit edge list whose endpoints must resolve;
- anonymous future markers with neutral IDs, size, status, thread and position.

Validate every coordinate as an integer from 0 through 100. Validate every paper and edge endpoint against the canonical sources. Keeping geometry deterministic makes comparison, debugging, screenshots, and explanation easier.

## 3. Treat future work as a privacy schema

Do not store private names and then hide them with CSS. Never place private titles, collaborators, unannounced submission plans, descriptive hints, or codenames in source, comments, generated HTML, downloads, analytics, alt text, or commit messages.

Use neutral identifiers such as `future-major-01`. Render a question mark on its thread. A solid outline means ongoing work and a dashed outline means planned work. Keep rejection receipts off the map, including alt text and screenshots. They can link anonymous markers to public records.

Before release, inspect the YAML, Liquid, JavaScript, built HTML, download files, analytics calls, and outgoing commit messages. A screenshot that looks anonymous is not enough.

A workshop can connect earlier and later papers if each brings a distinct question. Describe whose interpretation it is. Keep the event and rejected drafts out of the bibliography and citation totals. This map identifies the two drafts only by venue and year. The first draft leads to the second. Both have visible links to anonymous work. Keep titles, reviews, correspondence and files outside the public project.

## 4. Project existing evidence instead of copying it

Let the publication filter remain the source of truth. Dispatch a small local event containing only accepted-paper keys when its role or format changes. The constellation should disable and remove filtered papers from the tab order while leaving their dimmed positions visible as context.

When someone previews or pins an accepted paper in the constellation, send its canonical key back to the existing citation lens. Do not create another citation table or fetch path. Moving away restores the pinned paper or the open reading path. The percentage divides the paper’s lifetime citations by the lifetime total for the current selection. The yearly bars use a separate snapshot.

No event needs future-work details, and no analytics event should carry them.

## 5. Make interaction equivalent across inputs

Desktop interaction:

- hover or focus previews immediate neighbors even when a different paper is pinned,
- select a paper title or Paper page for HTML and PDF for the document,
- publish only paper-to-paper bridges and extensions in the catalog, with both keys and the shared topic,
- click or Enter pins the paper and opens its detail;
- clicking the selected paper, clicking the background, using the clear control, or pressing Escape clears it,
- focus returns to the control that created the pinned state.

Narrow-screen interaction:

- replace the plotted desktop atlas with one chronological vertical trail;
- draw three visible Design, Evaluate, and Situate rails behind the rows;
- render seven accepted-paper buttons, nine anonymous future nodes, seven secondary-membership stubs, and all twenty canonical edges in the trail SVG;
- derive every SVG path from measured anchors, then recompute after layout or font changes with `ResizeObserver`; do not use force simulation or move nodes at runtime;
- place detail for the selected paper immediately below its row; Escape clears the selection, restores focus to that paper button, and returns the detail panel to its neutral dock;
- preserve the same filtering, Scholar Lens synchronization, major/minor sizing, and privacy boundary.

Hover or focus a question mark to trace its origins back through earlier questions and drafts. Click or tap to keep those paths visible. The trace stops at published papers and leaves the names of ongoing work private. On the 2D desktop map, select either outline to trace a group. Double-click a paper or focus it and press **+** to see its original figure and its immediate neighbors. Press **−** to return to the overview with the same paper selected. Both layouts draw the same paths between the same anonymous endpoints.

On wide screens, load the optional 3D view on demand. Project each point onto a triangle using editorial weights for the three questions and use the publication year for height. Keep the original paths as the sole source of neighbors. Show the three estimates at the corners when a point has focus. They add up to 100%. Use the same citation bands in both views. Let readers drag and use the arrow keys to turn and tilt. Home restores the camera without clearing the selected point. Keep each projected point fixed to its coordinates. Let its label slide away from nearby text and draw a short leader back to the point. At an edge-on view, check the previous label positions before searching for a free space. Draw connections to the visible marks. Keep a clear path straight and try shallow arcs when a line would cross another mark. Follow the links within each group so unrelated points stay outside its highlight as the view turns. On selection, leave the camera, both outlines and all points in place. Dim unrelated work and leave it clickable. Use the side panel to name the published papers behind an open question. Keep any number that distinguishes anonymous points in the accessible label. Do not attach a thumbnail, URL or identifying copy to it.

For reduced motion, render the final map immediately, remove transitions, and keep every state change understandable through text, color, and focus—not animation alone.

## 6. Keep freshness claims precise

Lifetime citation totals and annual per-paper contribution bars may come from different snapshots. Name both dates separately, for example:

- `totals_last_synced`
- `yearly_snapshot_as_of`

The ordinary totals updater should update only the lifetime totals date. Do not imply that an older annual breakdown was refreshed at the same time.

## 7. Acceptance evidence

At minimum, verify:

- exactly seven accepted-paper records project from the bibliography;
- exactly nine anonymous future records across Design (3), Evaluate (2) and Situate (4), with seven ongoing projects and two plans. Two markers are major and seven are minor.
- no future record contains a receipt, a link or an identifying hint;
- twenty paths on the mobile trail and thirty-two on the desktop map. Selecting the workshop shows its twelve paths to four papers, two anonymous drafts and six ongoing questions. One stands for the group of four. The phone presents the connections in the workshop card.
- the narrow trail exposes three visible rails, seven nonzero secondary-membership stubs, and twenty nonzero relationship paths;
- the narrow trail keeps seven accepted-paper controls at least 44px tall with readable copy, and pins detail directly below the selected row;
- font and container resizing recompute the measured paths without moving the chronological rows;
- Paper List is the initial JavaScript state and the only visible no-JavaScript state;
- filtered nodes are disabled, have `tabindex=-1`, and are absent from the accessibility tree;
- hover, focus, Enter, click, clear, and Escape reach equivalent states;
- reduced motion reveals a stable final composition;
- no horizontal overflow or console error at 1440x1000, 1280x800, 768x1024, and 390x1000;
- light and dark themes preserve legibility;
- origin, citation-context, project, and download links resolve;
- the built HTML and outgoing changes contain no private future-work identity.

## 8. Record schema inception and public debut separately

Keep the first reviewed data contract distinct from the visitor-facing implementation checkpoint. For this site:

- the privacy-safe data-contract commit `855f1bce8` has author timestamp `2026-07-15T04:10:52-07:00`;
- the list/constellation implementation commit `eeb0a5764` has author timestamp `2026-07-15T16:51:26-07:00`.

The chronological project card uses the second author timestamp because every experiment card uses its originating feature commit's author time. Git records `eeb0a5764` landing at `2026-07-15T16:58:59-07:00`, and the first matching `gh-pages` artifact at `2026-07-15T18:03:16-07:00`; do not describe the author timestamp as deployment or first visitor availability. Preserve the checkpoints separately so later agents do not confuse schema inception, implementation, commit landing, and deployment.

## 9. Credit the interaction lineage

This pattern adapts interaction principles from Nadieh Bremer's [Royal Constellations](https://royalconstellations.visualcinnamon.com/) and its [process story](https://www.datasketch.es/project/royal-constellations), shared with Sirui by [John Thompson](https://jrthomp.com/). It does not copy their data, visual assets, layout, code, D3 force-directed SVG implementation, or shortest-path behavior.
