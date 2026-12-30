from pathlib import Path
import sys

here=Path(__file__).resolve().parent
d=Path(sys.argv[1]).resolve()
d.mkdir(exist_ok=False)
s=Path('assets/js/home-scene/entrance-cull.mjs').read_text(encoding='utf8')
new=['core_speakeasy_plinth__warm_cut_stone','core_study_loggia__warm_cut_stone','coast_continuous_cliff_foundation_1']
s=s.replace('function inside(', 'const proposed=new Set('+repr(new)+');\nfunction inside(')
s=s.replace('    extra = new WeakSet();','    nextFloors=new WeakSet(),extra = new WeakSet();').replace('    if (slabs.has(mesh.name))','    if(proposed.has(mesh.name))nextFloors.add(mesh);\n    if (slabs.has(mesh.name))')
s=s.replace('    const reflected = water != null;', '    const reflected = water != null;\n    const test=reflected&&window.trimMirror;window.currentCutCount=0;')
s=s.replace('reflected ? floors.has(item.object)', 'reflected ? (floors.has(item.object)||(test&&nextFloors.has(item.object)))').replace('(reflected && floors.has(opaque[i].object))','(reflected && (floors.has(opaque[i].object)||(test&&nextFloors.has(opaque[i].object))))')
s=s.replace('    opaque.length = write;', '    window.currentCutCount=opaque.length-write;opaque.length = write;')

(d/'entrance-cull.mjs').write_text(s,encoding='utf8')
src=Path('assets/js/home-scene/reflection.mjs').read_text(encoding='utf8')
assert src.count("      captures++;")==1
instrument=(here/"measure.js").read_text(encoding="utf8").replace("export function install","function installProbe")
src=src.replace("      captures++;","      installProbe.call(this,renderer,mirror,target,THREE,camera);\n      captures++;")
(d/'reflection.mjs').write_text(instrument+"\n"+src,encoding="utf8")
