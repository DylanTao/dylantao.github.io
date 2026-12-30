# Smaller indices in the house

![House, coastal garden and beach from the first offshore camera](coast.webp)

The [WebGPU trial](../2026-12-30-coast-loop/README.md) suggested checking how the live site stores mesh indices. The files already use Draco compression. After decoding, even small meshes held each local vertex number in four bytes.

Only the freshly fitted house shell, coast and outdoor plants now try the smaller representation. Check every number, keep restart index 65535 reserved and skip mutable data or unsupported meshes. This runs before uploading. Later index selection still belongs to the existing detail controls. The visitor downloads the same model files.

## Checks

The three source groups in [the CPU test](../../../../test/coastal-index-width.test.mjs) have 1,790,130 indices. Converting them saves 3,580,260 bytes. The controller also adds meshes and switches detail. In the outdoor view we counted each attached index attribute once, including off-camera objects under those three roots.

| Attached arrays | Four-byte baseline with existing small indices |     After |
| --------------- | ---------------------------------------------: | --------: |
| House           |                                      4,714,008 | 3,253,836 |
| Coast           |                                      1,535,760 |   767,880 |
| Plants          |                                      2,684,952 | 1,342,476 |
| Total bytes     |                                      8,934,720 | 5,364,192 |

The saving in this state is **3,570,528 bytes**. This is the size of the active arrays. GPU memory, spare detail levels and process memory have different lifetimes. The rebuilt lighting field changed only its input signature and timings. The lighting samples and the lounge geometry match.

In three matched exterior poses, indexed submissions including instances stayed at 15,113,268 elements. The number using 16-bit indices rose from 937,002 to 6,216,690. The fourth view repeats the third. Preserve it for image identity only, since a secondary pass can be cached.

The two independent visits had different raw image hashes. In their screenshots, 18, 15, 12 and 12 pixels respectively differed by more than one channel step. All were along the planted ridge in the first 169 rows. A separate startup control on the current build switches off only the three conversions. It restores the old array sizes and submission counts. All four raw render hashes still equal those of the compact visit. The corresponding screenshots differ by at most one channel step. This rules out index width as the cause of the earlier ridge differences in these views. Their precise source remains unresolved. To isolate the width, [the control](match.cjs) renders a compact frame, widens all 554 active small attributes including the eight already small, then restores the originals and renders again. Those three color buffers match byte for byte at each pose. The second compact visit also repeats the first compact visit's raw hashes. [Numbers and hashes](proof.json).

## Repeat

Serve the root preview on port 8080. With the browser idle, run `node review.cjs` from the repository root using the path to the script and an absolute scratch output directory named `before` on the parent revision. Repeat into `fresh` with this change. On the same build, pass `--wide` after the output directory to capture `wide`. Run `node match.cjs` on the new version into `alternating`. Pass their common directory to `compare.py` with NumPy and Pillow. The probes use the camera sequence of [the shadow study](../2026-12-30-sun-source/capture.cjs). The root references stay in the Playwright page.
