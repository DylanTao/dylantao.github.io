# A shorter route

December 25, 2026. Sirui asked for “uniformity across sites” and an “illustration of the paper concept”. The two 2023 research prototypes already had a full diagram each. My reading was that the original figures gave a good overview on a laptop and too little detail to follow a single choice on a phone.

## Where can the message go?

![Two copies of the same chain. The first traces seven edges in blue. The second adds two virtual nodes and the highlighted path takes three edges.](messages.webp)

[GraphHSCN](../../../../_projects/graphhscn.md) describes three kinds of connections. The diamonds in the second drawing represent the virtual nodes. Counting the edges in this example says how many hops the message needs. It leaves open how much information arrives.

## Which detail changes the answer?

![Three stages of the library example. The introductory guide leads to opening hours and then to the exception in the original Friday entry.](hours.webp)

[Context-Aware Encoding](../../../../_projects/context-aware-encoding.md) uses a library as a teaching example. The schedule is invented. In the middle view, the second sentence gives the reader a reason to ask for the original passage. The final view reveals what changes on the first Friday.

The original drawings and source links stay in place. The new examples use native controls and inline SVG. A short line follows the selected route when motion is enabled. An early phone pass caught the last line stopping before the calendar and a paragraph moving when the answer was shorter. The final examples reserve room for the longest answer and render every caption on paper.

The frames above were taken after the site's CSS cleanup ran on the affected pages. At 390 px, the light pair uses Chromium with JavaScript off and the dark sequence uses WebKit. Each example held the same height across choices. Desktop and phone checkpoints also exercise the arrow keys and the accessible description of each control.

On `main` in `3751d48a5`. Original captures and the comparison script are under `C:/dev/site-takeover-worktrees/tools/out/20261225-papers/`, including the `postcss/` folder.
