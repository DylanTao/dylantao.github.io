# Why the terrace stones disagreed

**With unchanged eligibility, all 750,743 supported samples pass the 1/1024 bound.** The new material pair supplies 90,201 slots and 22,320 additional complete pixels. The earlier 13 draws retain identical colors. The full 921,600-slot ownership pass still matches the WebGL reference.

| Offscreen replay             | Raw sample failures | Failed resolved pixels per light state |
| ---------------------------- | ------------------: | -------------------------------------: |
| Original 15-draw diagnostic  |              83,639 |                                 20,722 |
| Scene environment intensity  |                 222 |                                     61 |
| Same intensity, delayed mask |                   0 |                                      0 |

## Two independent changes

The physical material initializer sets the rock environment intensity to 0.7. In the captured setup there is no per-material environment texture. The deployed Three.js r164 renderer uses scene.environmentIntensity when MeshStandardMaterial draws under scene.environment with a null envMap. The six captured uniform sets all report 1, including wood authored at 0.7 and linen at 0.35. [The first control](work.json) restores that measured scene uniform. Its checker also verifies that all other asset values match the earlier experiment.

Of the remaining 222 failures, 193 occur at the first two eligible columns of the artificial shadow crop. Returning from some fragment lanes before evaluating finite differences can deprive their neighbours of data used by the bump normal. [The second control](late.json) computes the same output mask after the lighting calculation instead. The sampling function retains its bounds check. Neither the shadow taps, selection nor depth changes. Only the two generated shading scripts differ between controls. Both replay the complete ID and coverage passes and score against the same native samples. Maximum errors are 0.00007579 before storage, 0.00024414 after storage and 0.00024414 for 186,392 complete pixels under each light.

61,165 stone samples still lack the required depth rectangle or guard. Independent coverage here applies to the available area in one opaque camera view. The experiment measures no speed.

## Reproduce

Run `python verify.py` for internal consistency. Use the same settings as the preceding stone archive. ROCK is the previous raw shelf-rock directory including study, work and confirmed. CODE is this archive. Begin in a fresh external directory.

```powershell
$env:NODE_PATH="$repo/node_modules"
$env:OLD="$old"
$p="$edge/trial/measurement/captures"
node "$code/patch.cjs" "$rock/study" .
node prepare.cjs $edge $room work
node work/assets.cjs $repo $edge work
node work/build.cjs $edge work/expanded expanded
python work/preflight.py $edge work
node work/build.cjs $edge work/supported supported
node work/supported/variants.cjs work/supported
Copy-Item -LiteralPath "$clip/raw/rig.json" -Destination work/rig.json
node "$clip/study/attach.cjs" work work
node extra.cjs work/rigged
node "$code/late.cjs" work late
foreach($d in @("work","late")){
    foreach($name in @("identity","coverage","independent","samples")){
        node "$d/rigged/$name.cjs" $p "$d/rigged"
    }
}
python "$code/score.py" $edge work $rock
python "$code/score.py" $edge late $rock --strict
```

Adding `--strict` to the work control deliberately rejects the earlier 222 failures. The scorer checks both the prior partial trial and the independent 13-draw control.
