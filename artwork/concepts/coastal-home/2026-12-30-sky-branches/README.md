# A software check of the distant coast

The two GLSL routines already assign every result. The near or regional height always returns, and the sky routine sets both output arguments before choosing land, sky or sea. The D3D11 compiler still reported X4000 for the translated functions. Initializing locals alone left all three warnings. Giving each routine one return removed its own warnings independently.

The [scores](score.json) cover 10 views in daylight and at night. All 143,360 linear RGBA32F pixels agreed exactly. Five negative controls disabled land, near terrain, marine fog, sky or sea in turn. Each changed output by more than 0.00001 on at least one of three control views.

## Repeat the check

Run `python path/to/audit.py` from the site root with 64-bit Windows Python 3.10 or newer, NumPy and Node. The script uses the installed Playwright Chromium 1223 ANGLE libraries. Set `ANGLE_DIR` to the directory containing both libEGL.dll and libGLESv2.dll to test a different installed version. The script creates an explicit D3D11 WARP software device, checks the renderer and prints JSON. It requires no running server.

The test expands the site's actual sky fragment and shared atmospheric functions. It supplies a full-screen ray field and synthetic sky, terrain and canopy textures. It omits Three’s final display conversion. The test checks the compiler diagnostics and equivalence on these inputs. It cannot establish the cause of a scene artifact or predict hardware performance.

## Three cameras on the coast

![The same three views before and after the shader change](cameras.jpg)

The upper row uses the original branches. Below it, the same three cameras repeat at 13:20. The [reflection probe](../2026-12-30-stone-and-water/README.md) recorded the outside, lagoon and shore views at 1280 × 800 with Chromium on an RTX 3080 Ti. The frames differed at 4, 0 and 4 pixels respectively. The largest difference was a single step on an 8-bit channel. The browser logs lost the two terrain and sky function diagnostics. ANGLE still reports two unrelated dynamic vector index warnings.
