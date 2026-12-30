const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [edge, room, dir] = process.argv.slice(2);
const read = (d, k) => fs.readFileSync(path.join(d, k), "utf8").replaceAll("\r\n", "\n");
const write = (k, s) => fs.writeFileSync(path.join(dir, k), s);
fs.mkdirSync(dir, { recursive: true });
let s = read(room, "study/assets.cjs");
function patch(a, b) {
  assert.equal(s.split(a).length, 2, a);
  s = s.replace(a, () => b);
}
patch(
  "const source=[",
  `const source=[
 ['home-shell',37,'cut','core_estate_terrace__warm_cut_stone002'],
 ['home-shell',38,'paving','core_estate_terrace__travertine_paving_stone002'],
 ['room-library-upper',2,'honed','library-upper__honed_travertine'],`
);
patch("const kind=", "const kind=group==='cut'?4:group==='paving'?5:");
patch("roughness:kind===2?", 'roughness:kind===4?.89:(kind===5||group==="honed")?.62:kind===2?');
patch("envMapIntensity:f.wood.values.envMapIntensity", "envMapIntensity:kind>=4?.7:f.wood.values.envMapIntensity");
patch(
  "const color=get('COLOR_0',4,true);",
  "const rgb=doc.accessors[primitive.attributes.COLOR_0].type==='VEC3';const color=rgb?get('COLOR_0'):get('COLOR_0',4,true);"
);
patch(
  "assert(color.every(x=>x===255),name);",
  "if(!rgb)assert(color.every(x=>x===255),name);else console.log(group,Math.min(...color),Math.max(...color));"
);
patch("const proof={file", "if(rgb)attrs.color=Array.from({length:coords},(_,i)=>Array.from(color.subarray(i*3,i*3+3)));const proof={file");
write("assets.cjs", s);
s = read(edge, "build.cjs");
patch(
  "write('room.wgsl',code);",
  `code=code.replace('let nv=terms.xyz;', 'let rock=rockTerms(p,eye,geometric,kind); let nv=select(terms.xyz,rock.n,kind>=4u);')
 .replace('let color=diffBrass*paint;', 'let color=diffBrass*paint*select(vec3f(1.),rock.paint,kind>=4u);');
code+=read(__dirname,'stone.wgsl');
write('room.wgsl',code);`
);
patch("report.groups.filter(g=>g.covered)", "report.groups.filter(g=>g.covered||['cut','paving'].includes(g.group))");
patch(
  "write('room.wgsl',code);",
  `code=code.replace("if(incoming.direct.x==0.){return vec4f(0.);}","if(incoming.direct.x==0.){return vec4f(0.);}if(!covered(incoming.sun)){return vec4f(0.);}");
write('room.wgsl',code);`
);
write("build.cjs", s);
write("stone.wgsl", read(__dirname, "stone.wgsl") + "\n");
s = read(room, "study/preflight.py");
patch(
  "    visible=[v[:,4:] for v in candidates if len(v)]",
  `    def covered(v):
        if not len(v):return False
        tex=np.floor(v[:,4:]*size+.5).astype(int)
        return bool(np.all(tex.min(0)-2>minimum) and np.all(tex.max(0)+1<maximum))
    ranges=[]
    for iTri,v in enumerate(candidates):
        ready=covered(v)
        if not ranges or ready!=ranges[-1]['ready']:ranges.append(dict(ready=ready,start=draw['start']+iTri*3,count=0))
        ranges[-1]['count']+=3
    assert sum(r['count'] for r in ranges)==draw['count']
    visible=[v[:,4:] for v in candidates if len(v)]`
);
patch(
  "return dict(group=item",
  'return dict(triangles=sum(r["count"]//3 for r in ranges if r["ready"]),ranges=ranges if item["kind"]>=4 else [],group=item'
);
write("preflight.py", s);
for (const m of ["lights.wgsl", "draw.wgsl"]) write(m, read(edge, m));
