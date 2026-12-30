"""Prepare external-only archive scripts. Validating a later pair never merges runs."""
import sys,base64,json
from pathlib import Path
def one(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)
if sys.argv[1]=='prepare':
 cross,room,dest=map(Path,sys.argv[2:])
 dest.mkdir(exist_ok=False)
 for script in ('opal.cjs','cross-check.cjs'):
  src=(cross/'trial'/script).read_text()
  (dest/script).write_text(one(src,'const rect={x:1280,y:1280,width:768,height:512};','const rect={x:1216,y:1280,width:832,height:512};'))
 src=(room/'study/build.cjs').read_text()
 # Limit substitutions to the actual runtime shader. No global replacements of texture sizes.
 replacement="""code=code.replace("vec2i(1280,1280)","vec2i(1216,1280)")
 .replace("vec2i(768,512)","vec2i(832,512)")
 .replace("c.x+768*c.y","c.x+832*c.y");
const crop=f.surface.shadow;
assert.deepEqual([crop.x,crop.y,crop.width,crop.height],[1216,1280,832,512]);
assert.equal(Buffer.from(crop.bytes,"base64").length,832*512*4);
for(const a of ["vec2i(1216,1280)","vec2i(832,512)","c.x+832*c.y"])assert(code.includes(a));
write('room.wgsl',code);"""
 for s in ['vec2i(1280,1280)','vec2i(768,512)','c.x+768*c.y']:
  assert (room/'supported/room.wgsl').read_text().count(s)==1
 (dest/'build.cjs').write_text(one(src,"write('room.wgsl',code);",replacement))
 for script in ('draw.wgsl','lights.wgsl'):(dest/script).write_bytes((room/'study'/script).read_bytes())
elif sys.argv[1] in ('compare','repeat'):
 def load(path,extent):
  f=json.loads((Path(path)/'frames.json').read_text())
  assert not f['errors']
  a=f['data'][0]
  b=a['surface']
  crop=b['shadow']
  assert tuple(crop[k] for k in ('x','y','width','height'))==extent
  raw=base64.b64decode(crop['bytes'],validate=True)
  assert len(raw)==extent[2]*extent[3]*4
  keys=['directionalShadowMatrix[0]','directionalLightShadows[0].shadowMapSize','directionalLightShadows[0].shadowNormalBias','directionalLightShadows[0].shadowBias']
  return [a['projCam']]+[b['values'][k] for k in keys],raw
 a,x=load(sys.argv[2],(1280,1280,768,512))
 left,width=(1216,832) if sys.argv[1]=='compare' else (1280,768)
 b,y=load(sys.argv[3],(left,1280,width,512))
 assert a==b,'Camera or shadow parameters changed'
 assert b''.join(y[(width*i+width-768)*4:width*(i+1)*4] for i in range(512))==x,'Existing shadow rectangle changed'
 print('Camera projection, directional shadow parameters and original depth rectangle match.')
 if sys.argv[1]=='compare':
  old,new=map(Path,sys.argv[2:])
  for name in ('0-xyz*.bin','0-idx*.bin','0-sampleIds*.bin','0-sample32q*.bin','0-sample16q*.bin','0-blackOpaqueMip0.bin','0-bothOpaqueMip0.bin'):
   files=sorted(f.name for f in old.glob(name))
   assert files and files==sorted(f.name for f in new.glob(name))
   assert all((old/f).read_bytes()==(new/f).read_bytes() for f in files),name
  originals=[]
  for folder in (old,new):
   data=json.loads((folder/'frames.json').read_text())['data'][0]
   del data['surface']['shadow']
   originals.append(data)
  assert originals[0]==originals[1],'Capture metadata changed. Review or rebuild references.'
  print('Geometry, selected native reference files and all other capture metadata match.')
else: raise SystemExit('Use prepare, repeat or compare')
