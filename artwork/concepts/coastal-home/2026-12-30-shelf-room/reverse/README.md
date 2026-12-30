# Reverse depth changes visible faces

**Keep the forward projection for this comparison.** Reversing floating-point depth recovers both missing handrail samples to within 3.73 × 10⁻⁹ in linear RGB. It introduces 930 new draw-ID disagreements with the recorded WebGL image.

| WebGPU depth convention                            | Different IDs across 921,600 samples | Original misses remaining |
| -------------------------------------------------- | -----------------------------------: | ------------------------: |
| Forward depth24plus                                |                                    2 |                         2 |
| Forward depth32float                               |                                    2 |                         2 |
| Reversed depth32float, converted projection matrix |                                  930 |                         0 |
| Reversed depth32float, vertex clip subtraction     |                                  921 |                         0 |

The main reversed run computes the new projection row (w − z)/2 before uploading float32 uniforms, clears depth to zero, reverses comparisons and negates bias. The second reversed control performs the subtraction after transforming the vertex. All four draws use the same saved geometry, camera, draw order and four-sample layout in isolated Chromium on NVIDIA hardware. Each mode requires exact repeat output. Only the main reversed and original runs were scored for shading.

## Why lighting differs

Of the 930 changed ownership samples, 500 switch from smoked oak to honey ash and 168 from travertine to cut stone. Draw IDs alone miss further changes inside each object. A separate pass expands indexed triangles in submission order and packs the unique draw, instance and triangle number into two 11-bit planes. Decoding those planes back to draw IDs matches each indexed hardware run on every sample.

Between the two projections, 6,058 samples change triangle, 5,126 of them within the same draw. Every one of the 2,291 failed RGB comparisons coincides with such a triangle change, including 1,707 inside the same draw. This comparison cannot determine which of two nearly coincident surfaces the designer intended.

The scorer fixes the mask to the native 618,891 supported slots, so even the two previously omitted rail samples count as failures in the forward control. The reversed variant fails the 1/1024 bound on 2,291 slots before and after half storage and on 2,023 of 153,905 complete pixels under each lamp state. Unsupported materials still occlude independently. No native radiance enters opaque shading. The comparison stops before glass. It measures neither speed nor the live site.

## Reproduce

Run `python verify.py` for internal consistency. Add `--strict` for the expected rejection. [Recorded results](result.json) include hashes and group counts. For hardware replay, ROOM is the previous raw shelf-room output including supported and assets.json. CROSS is the raw shelf-cross root. CODE is this folder. Use the same Python, NumPy, Playwright, NODE_PATH and OLD settings as the room study. RUN is an empty scratch directory.

```powershell
$p="$cross/trial/measurement/captures"
node "$code/build.cjs" $room $run
foreach($tag in @("forward","float","reverse","direct")){
    $d="$run/$tag"
    node "$d/identity.cjs" $p $d
    if($tag -in @("forward","reverse")){node "$d/primitive.cjs" $p $d}
}
foreach($name in @("coverage","independent","samples")){
    node "$run/reverse/$name.cjs" $p "$run/reverse"
}
python "$code/score.py" $cross $room $run --strict
```

The final command checks exact archived results before returning nonzero for the retained rejection. Use a copy of the code with `--record` to preserve results from another driver separately.
