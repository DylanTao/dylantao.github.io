# One sleeve during a pull-up

I wanted the outside of the lizard's sleeve to follow the bend of his arm. I kept the [fitted cuff](../2026-12-29-cuff/README.md). The simulated patch folded into the shirt as soon as the arm moved.

![Same bend at 100 ms, then counts of edge crossings over 300 ms](cuff.png)

## What I tried

I ran the [Neural Deformable Optimizer](https://github.com/zhojyu/nedo/tree/b857e4536ba1306a8d610349a8e7eb1da46634e9) in an isolated Linux container on an RTX 3080 Ti. The [sphere control](reference.jsonl) used five layers of 51 by 51 points, with 60 steps and seven finite snapshots. That established that the solver ran on this PC.

I used the actual mesh and 300 ms of a pull-up, starting 33.5% into the movement. Of the 322 vertices in an outer patch, 68 followed the animated boundary. That left 254 free. I kept all 574 triangles in the patch and used 194 arm triangles for contact. The surrounding shirt still followed the skeleton. I checked its intersections afterwards. The original and the trial used the same camera and poses.

| Across 91 samples at 300 Hz                       | Current sleeve | Simulated patch |
| ------------------------------------------------- | -------------: | --------------: |
| Samples with edges crossing the surrounding shirt |              0 |              90 |
| Samples with edges crossing the arm               |              0 |              88 |
| Most edges through the shirt in one sample        |              0 |             116 |
| Most edges through the arm in one sample          |              0 |               9 |

The [edge counts](crossings.csv) include crossings hidden from the camera. Trimming half a millimetre from each end still leaves peaks of 109 and nine. I found no patch self-crossings. These numbers describe one way of attaching a patch. A continuous shirt with its lining represented in the solver would be a different experiment.

The [smallest set of samples I tried](bytes.json) that kept maximum playback error under a millimetre used 19 poses and 9,901 bytes with gzip. That covers one side for 300 ms. It excludes normals and the playback code. The biggest first scene had 3,146 bytes free after the [shore changes](../2026-12-29-tide-walk/budget.csv). The lizard's own opening had 175,156 bytes free. This short clip would fit there. I stopped because of the intersections. A complete garment has no measured size yet. No solver, weights or clip ship to visitors.

## Repeat

Use a separate output directory. The extraction reads only the delivered public figure. The solver and checkpoint come from the linked commit. The scripts check the checkpoint digest. The local trial used Python 3.13, PyTorch 2.14.1+cu126, Warp 1.18.0+cu12, Triton 3.8.0, NumPy 2.5.3, SciPy 1.18.1 and trimesh 5.1.1.

1. From the website root run `node artwork/concepts/coastal-home/2026-12-29-nedo/extract.mjs OUT`.
2. In an isolated CUDA environment set `PYTHONPATH` to the inspected NeDO source. Run `python run.py OUT NEDO_SOURCE sphere` and `python run.py OUT NEDO_SOURCE cuff` from this directory with absolute paths.
3. Run `python verify.py OUT` to produce the measurements and the projection. A second extraction and CPU replay using the saved simulation produced identical CSV, JSON and SVG files.
