# Agent Guidelines for al-folio (v1.x)

`al-folio` is the starter repo for the pluginized v1 architecture. This customized fork also carries Dylan/Sirui site-specific content, layouts, analytics, SEO, and interaction overrides.

## Read This First

- Start with `.github/copilot-instructions.md` for architecture, ownership boundaries, and CI expectations.
- Use `.codex/skills/al-folio-upstream-sync/SKILL.md` before syncing upstream al-folio into this customized site.
- Use `docs/BOUNDARIES.md` as the source of truth for starter-vs-plugin ownership.
- Use `docs/todo.md` for everything open, in priority order, for any model on either machine: each item's state, Sirui's words, references with links and images, analysis, next steps, and which machine it needs.
- Use `docs/creative-direction.md` for Sirui’s November 19 handover of creative direction and development to Codex, Claude’s original briefs and the reference works that set the quality bar.
- Use `docs/what-sirui-wants.md` for what Sirui wants and the questions to judge work by, in his own words. He asked for it on December 7 so that later models can run the critique loop for him; add to it when he says something new about what he likes.
- Use `docs/look-worlds.md` before touching any look (art style) of the site or the 3D home: one contract per look, covering colour, type, controls, motion, Duh, sound, loading and the scene.
- Use `artwork/concepts/journal/README.md` for the design journal and its keep-rule (December 8): nothing made along the way is deleted. Drawings, plots, measurements and the scripts that made them move to the dated concept archive when they leave the live site, and each job adds the one to five pieces that show its decision.
- Use `.agents/skills/al-folio-bootstrap/SKILL.md` for new-site setup tasks.
- Use `.agents/skills/al-folio-v1-migration/SKILL.md` when planning a full customized-fork migration.
- Use `.codex/skills/tacit-knowledge-to-skill/SKILL.md` when deciding whether a living heuristic should stay human-facing, become a new Codex skill, or update an existing skill.
- Use `.codex/skills/website-design-critique/SKILL.md` for rendered critique, responsive polish, accessibility, and restrained design passes; compare the intended visitor benefit with the observed result.
- Use `.codex/skills/portfolio-writing-voice/SKILL.md` for blog, project, CV, discovery summaries, and site-copy edits that need Sirui's research voice and source-credit habits.
- Use `.codex/skills/homepage-desk-scene/SKILL.md` for the homepage 2D/3D desk, album, coffee-stain, and cliff-cave scene.
- Use `.github/agents/customize.agent.md` for site customization work.
- Use `.github/agents/docs.agent.md` for documentation work.

## First-Run Checklist

Before changing this customized site:

1. Run `git status --short --branch`; preserve unrelated work and confirm the intended branch. Sirui prefers ordinary work directly on `main` in this single-owner checkout. Use temporary branches only when requested or when isolation is necessary; integrate and remove them after verification. See `.github/GIT_WORKFLOW.md` for safe branch cleanup.
2. Classify the request as starter/plugin work, sitewide design/content work, homepage desk-scene work, or publish work.
3. Read the matching skill and its canonical human document before editing. Skills route the work; canonical documents carry the detailed contract.
4. Inspect the current rendered route before making visual judgments. Capture one comparable representative baseline during iteration; reserve the full viewport/theme matrix for a checkpoint or release.
5. State the intended files, explicit non-goals, and verification evidence. Stage and commit only explicit paths.
6. Before choosing what to improve, run `python bin/site_analytics_report.py --if-older-than 7` and read its summary of real visitors (it needs this machine's read-only Analytics key in Downloads; skip it if there is none). Never copy the key or the visitor data into the repository.

## Parallel Work Contract

- Use `$website-design-critique` with `$portfolio-writing-voice` for the sitewide UI/content stream. Use `$homepage-desk-scene` for the 2D/3D album-room stream.
- Parallel agents may inspect the same site, but they must not write the same worktree or file concurrently. Use separate named worktrees/branches for independent implementation, or serialize edits in one shared Codex worktree.
- Give every concurrently served visual worktree a unique `VISUAL_PORT` (for example, `$env:VISUAL_PORT=4101; npm.cmd run test:visual:site`). Server reuse is off by default so a collision fails clearly; set `VISUAL_REUSE_SERVER=1` only when you intentionally own the existing server on that port. Use `NO_WEBSERVER=1` with `VISUAL_BASE_URL` for an externally managed server; the harness rejects that URL otherwise so it cannot start one server and inspect another.
- The public Playwright command intentionally runs sitewide routes and WebGL scene cases as separate Chromium processes, with one worker per process in CI. Linux Chromium can reject later page captures after image-heavy and WebGL work share a process; keep this isolation unless a Linux full-matrix run proves combined capture stable. Keep their output and HTML-report directories separate so the second process cannot erase the first process's acceptance evidence. The legacy interaction projects provide the second-engine check: Chromium desktop and WebKit/iPhone mobile, so both browser installs are intentional.
- Treat `assets/js/home.js`, `_sass/_home.scss`, `_includes/home/hero.liquid`, and desk-scene interaction tests as high-conflict paths. Reserve each overlapping file to one writer at a time and hand it back through the coordinator before another stream edits it.
- The sitewide stream must not change desk-scene state, geometry, album behavior, or scene-only selectors. The desk-scene stream must not rewrite posts, projects, general homepage narrative, or global chrome.
- Integrate verified checkpoints onto `main` through one coordinator. Worker branches do not push independently.
- The coordinator owns the final integration commit, push, and deployed smoke check after parallel workers stop.

## Proportional Visual QA

- Keep one owned server alive through a design loop. `npm.cmd run test:visual:iterate` defaults to `http://127.0.0.1:4101`, one `home` route, one light-theme `1440x1000` viewport, one worker, no trace, and no server or Jekyll startup.
- Narrow the fast capture with `VISUAL_ROUTE_IDS`, `VISUAL_ROUTE_HASH`, and `VISUAL_CAPTURE_SELECTOR`; change `VISUAL_VIEWPORT`, `VISUAL_THEME`, or reduced-motion state only when the design question needs it.
- After a direction is promising, set an explicit comma-separated `VISUAL_ROUTE_IDS` list and run `npm.cmd run test:visual:checkpoint`. The command intentionally refuses to run without that scope and covers the four standard viewports plus light/dark route checks.
- Run `npm.cmd run test:visual` only for release-scale proof. Do not invoke the full matrix after each local CSS, shader, motion, or copy adjustment.
- Prefer the Playwright artifact under `.jekyll-cache/visual-qa/` plus local `view_image` inspection. Keep captures there so Jekyll does not rebuild in response to its own QA output. If browser control or capture stalls once, stop retrying it unless the browser-only interaction is itself under test.
- The fast lane fails closed after a one-minute global budget. If it is unexpectedly slow, set `VISUAL_TIMINGS=1` for one diagnostic run and act on the reported phase instead of repeating untimed captures.
- If page work finishes but Chromium teardown dominates, stop after that diagnostic. A persistent-browser worker is a separate harness task; route-specific asset omissions are not valid visual evidence when those assets affect the design judgment.

## What This Repo Owns

- Starter wiring (`Gemfile`, `_config.yml`)
- Starter content and documentation
- Cross-plugin integration tests
- Visual regression tests
- This fork's site identity, content, analytics, SEO, custom layouts, custom scripts, and custom assets

Runtime/component logic belongs in owning plugin repos (`al_folio_core`, `al_folio_distill`, `al_search`, `al_icons`, `al_cookie`, and other `al-*` gems). Local overrides are valid when they are intentional site customizations.

### Customized-Fork Precedence

This repository is both a v1 starter and Dylan/Sirui's deployed personal site. For work in this checkout, explicit site identity, content, analytics, SEO, local layouts, Sass, scripts, interactions, and assets are owned here even when they shadow plugin paths. Use `docs/BOUNDARIES.md` to decide whether a fix is site-specific or should be ported to a shared plugin; do not use the thin-starter framing to erase an intentional local contract. Review shadowed plugin files with the override audit.

## Validated Local Command Set

Run from repo root. Windows PowerShell is the primary local shell for this checkout: call `npm.cmd`, `npx.cmd`, and `curl.exe` explicitly because bare `npm` and `curl` can resolve to PowerShell wrappers or aliases instead of the intended executables. The integration scripts require a working Git Bash or WSL `bash`; a missing or misconfigured Bash runtime is a failure, not a skipped/pass result.

```powershell
npm.cmd ci
npm.cmd run lint:prettier
npm.cmd run lint:style-contract
python -m unittest discover -s test -p "test_*.py"
bundle exec jekyll build --baseurl /al-folio
bash test/integration_comments.sh
bash test/integration_plugin_toggles.sh
bash test/integration_distill.sh
bash test/integration_bootstrap_compat.sh
bash test/integration_upgrade_cli.sh
npx.cmd playwright install chromium webkit
npm.cmd run test:visual:iterate
# Set VISUAL_ROUTE_IDS before the checkpoint command.
npm.cmd run test:visual:checkpoint
npm.cmd run test:visual
bundle exec al-folio upgrade audit
bundle exec al-folio upgrade overrides audit
bundle exec al-folio upgrade report
docker compose up -d
curl.exe -fsS http://127.0.0.1:8080/ | Out-Null
docker compose logs --tail=80
docker compose down
```

The checked-in Docker Compose configuration serves this customized personal site at `http://localhost:8080/` with an empty `baseurl`. The separate production Jekyll build above covers the starter-compatible `/al-folio` baseurl.

## Verification By Change Type

| Change                              | Minimum evidence                                                                                                                                                                                                                                                       |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent guidance or repo-local skills | Targeted Prettier check, `python -m unittest discover -s test -p "test_*.py"`, quick-validate every changed skill, and `git diff --check`                                                                                                                              |
| Markdown/content                    | Prettier, style contract, production Jekyll build, and rendered inspection of the affected route/excerpt                                                                                                                                                               |
| Sitewide rendered UI                | Iterate on one representative state with `test:visual:iterate`; checkpoint explicit affected routes at 1440x1000, 1280x800, 768x1024, and 390x1000; run the full matrix only for release. Check light/dark, focus, motion, overflow, and console errors when relevant. |
| Homepage desk scene                 | The desk-scene brief's acceptance evidence map plus targeted Playwright/browser states; confirm nonblank WebGL and visible drag/zoom pixel changes                                                                                                                     |
| Plugin-owned local override         | Relevant checks above plus `bundle exec al-folio upgrade overrides audit` and reviewed `.al-folio-overrides.yml` state                                                                                                                                                 |

Source checks are not a substitute for rendered inspection when public UI changed. Use Docker or the production Jekyll build before publish, then verify the deployed commit rather than relying on HTTP 200 alone.

## Living Heuristics And Codex Skills

- `WEBSITE_DESIGN_HEURISTICS.md` remains the canonical human-readable, copy-pastable design and writing memory.
- `docs/homepage-desk-scene-brief.md` remains the canonical desk-scene brief and handoff prompt.
- `docs/material-lite-revamp.md` remains the canonical Material-Lite design-grammar intent: orange is the identity source color, the `--md-lite-*` token set is preferred over one-off values, and the navbar brand-mark rules live there.
- `docs/design-experiment-backlog.md` remains the durable queue for unproven visual and interaction ideas, including hypothesis, licensing, visitor benefit, evidence, Sirui's decision, and revisit trigger.
- `docs/creative-direction.md` (November 17, 2026) holds the roles, the references Sirui set as the bar with their makers and links, and the creative director's briefs. Where it and Sirui's own words in the takeover notes disagree, his words win.
- `docs/november-2026-takeover.md` is the resume point from November 13, 2026: the open todo list, an ideas ledger, and a notebook of what was tried and why. Add to it as you work.
- `docs/october-2026-handoff.md` holds Sirui's intent by stream and the working conventions up to that date. Read its `Codex continuation brief` and `Opus continuation checklist`; the sections further down are history. Reconcile current statuses and evidence before treating an old checkbox or parked WIP as remaining work.
- `docs/site-experience-roadmap.md` preserves the historical September 2026 plan for accessibility, tokens, wayfinding, motion, hidden-page hygiene and the scene handoff. Its dated model assignments and open lists do not supersede the current handoff or design contracts.
- `.github/GIT_WORKFLOW.md` remains the canonical commit-message and branch convention.
- Repo-local `.codex/skills/` files are concise Codex overlays that read those living docs by heading or path. Do not duplicate the long heuristic lists into skills unless the user explicitly asks for a source-of-truth migration.

## Publish Freshness Gate

The only data freshness check that gates publishing is Google Scholar. The agentic usage ledger (the homepage token, agent-hour, commit, and kWh counters, the desk-scene tally, the Build Rhythm token clocks, and their audit tooling) was retired on 2026-09-08; nothing in the publish path refreshes or audits it.

- Google Scholar runs daily in `.github/workflows/update-citations.yml`; locally run `python bin/update_scholar_citations.py --force` only if `_data/citations.yml` is more than one day stale or publication pages changed.
- Stage only intended files; do not sweep unrelated dirty files into a data refresh.
- The project-local Codex hook in `.codex/hooks.json` inspects `git commit`/`git push`: it blocks `git commit -a`, blocks publication commits whose Scholar snapshot is not from today or that stage `_data/citations.yml` without `_data/publication_lens.yml`, and adds an advisory note when Scholar data is more than one day stale. Review and trust it with `/hooks` when Codex reports a new or changed hook.

### End-of-batch commit activity refresh (Sirui's standing rule, 2026-10-24)

When you finish a batch of work, check the latest commit touching `_data/code_activity.json`. If that refresh is more than 12 hours old, refresh Build Rhythm and the GitHub profile before stopping. Don't wait to be asked, and don't make it a publish gate.

1. Fast-forward `D:\dev\github-metrics-private`, then run the scheduled task "Dylan Local GitHub Metrics Refresh". Do not push the site repository while its scan runs; a deploy moves `gh-pages`.
2. If the scan fails "Personal GitHub contribution parity", compare its `.local/scan-cache.json` rows with GitHub's per-repository, per-day calendar (`gh api graphql` contributionsCollection). Only public repositories count.
   - The latest day can be short because of pushes made after the scan. That is not a gap.
   - Sirui gave standing approval: when a recount of the pinned `main` and `gh-pages` heads by raw author-date label exactly matches the scan and GitHub credits fewer, add a bounded reviewed entry to `EXPECTED_PUBLIC_CONTRIBUTION_DAY_GAPS` in `scripts/build_repository_inventory.py`, with the recount in its comment.
   - Stop and ask Sirui instead if the scan counts more than the recount or the difference is unexplained.
3. When the scan and profile publish succeed, run `python bin/import_code_activity.py --personal-repo D:\dev\DylanTao --repo-root .` with `--check` first. Run its tests (`test_import_code_activity.py`, `test_github_activity_privacy.py`, `test_build_rhythm_story.py`), commit `_data/code_activity.json` as `chore: refresh code activity`, and push.

## Agent Routing Rules

- If change is starter wiring/docs/integration/visual testing: edit here.
- If change is runtime feature behavior shared by al-folio users: route to the owning plugin repo.
- If change is Dylan/Sirui site identity, content, analytics, SEO, custom layouts, custom scripts, or custom assets: preserve the local override.
- Do not add starter-local npm build scripts for theme/runtime assets.
- Keep docs aligned with pluginized v1 ownership.
- If you create or keep local overrides of plugin-owned files, run `bundle exec al-folio upgrade overrides audit` and commit `.al-folio-overrides.yml` after review when feasible.
