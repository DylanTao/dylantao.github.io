"""Compare the authored jamb corners with the delivered geometry after its load-time adjustment."""

import ast
import json
from pathlib import Path
import subprocess

source = Path("bin/refine_coastal_cliff_passage.py")
tree = ast.parse(source.read_text(encoding="utf8"))
lower = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "lower_gallery")
stone = next(
    node for node in tree.body if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "STONE"
)


# Only inspect the two block arguments. This check doesn't need to run Blender's bevel operator.
class Gallery:
    def __init__(self):
        self.blocks = []

    def block(self, part, material, low, high, bevel):
        assert part == "shore_portal" and material == "golden coastal sandstone" and bevel == 0.028
        self.blocks.append([low[0], low[2], -high[1], high[0], high[2], -low[1]])


env = {"CX": -13.51, "Vector": tuple, "arch": lambda *args, **kwargs: None, "wall_wash": lambda *args: None}
exec(compile(ast.Module(body=[stone, lower], type_ignores=[]), str(source), "exec"), env)
assembly = Gallery()
env["lower_gallery"](assembly)
assert len(assembly.blocks) == 2

script = """
import {loadNativeModel} from './test/helpers/coastal-native-avatar.mjs';
import {seatShorePortal} from './assets/js/home-scene/north-cap.mjs';
const {scene:s}=await loadNativeModel('home-shell.glb');
if (!seatShorePortal(s)) throw Error('wrong shell');
const g=s.getObjectByName('core_passage_finish_shore_portal__golden_coastal_sandstone').geometry;
const p=g.attributes.position;
const vertices=Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)]);
// Weld hard normals by position and walk each connected component starting from the foot.
const keys = vertices.map(v=>v.join(','));
const links = new Map();
for(let i=0;i<g.index.count;i+=3){
 const tri=[0,1,2].map(j=>keys[g.index.getX(i+j)]);
 for(const k of tri){
  if(!links.has(k)) links.set(k,new Set());
  for(const v of tri) links.get(k).add(v);
 }
}
const boxes=[1,-1].map(side=>{
 const start=vertices.findIndex(([,y,z])=>y<-6.7 && side*(z+12.96)>.58);
 const found = new Set([keys[start]]);
 for(const k of found) for(const v of links.get(k)) found.add(v);
 const points=vertices.filter((_,i)=>found.has(keys[i]));
 const xyz=[0,1,2];
 return [Math.min,Math.max].flatMap(f=>xyz.map(j=>f(...points.map(q=>q[j]))));
});
console.log(JSON.stringify(boxes));
"""
actual = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script], text=True))
for wanted, got in zip(assembly.blocks, actual, strict=True):
    delta = max(abs(x - y) for x, y in zip(wanted, got, strict=True))
    print("Maximum endpoint difference (mm)", round(delta * 1000, 3))
    assert delta < 0.001, (wanted, got)
