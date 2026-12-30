from pathlib import Path
import shutil,sys
work=Path(sys.argv[1]);out=Path(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
for f in ['build.cjs','preflight.py','stone.wgsl','draw.wgsl','lights.wgsl']:
 shutil.copyfile(work/f,out/f)
s=(work/'assets.cjs').read_text()
s=s.replace('const source=[',"""const source=[
 ['home-shell',0,'plaster','core__chalk_limestone'],
 ['home-shell',1,'trim','core_stair_handrail_1',1],""").replace('group,name] of source','group,name,part=0] of source').replace('primitives[0]','primitives[part]').replace('const kind=','const kind=(group==="plaster"||group==="trim")?6:').replace('roughness:kind===4?', 'roughness:kind===6?.62:kind===4?')
(out/'assets.cjs').write_text(s,encoding='utf8',newline='\n')
s=(work/'stone.wgsl').read_text()
s=s.replace('paint:vec3f };','paint:vec3f, burnish:f32 };')
s=s.replace('let height=select','let lime=limeTerms(p,normal,width);\n let baseHeight=select').replace('var x=dpdx','let height=select(baseHeight,fade*lime.height,kind==6u);\n var x=dpdx')
s=s.replace('return Rock(norm,select(base,pigment,kind==5u));','return Rock(norm,select(select(base,pigment,kind==5u),lime.paint,kind==6u),select(0.,lime.burnish,kind==6u));')
(out/'stone.wgsl').write_text(s+'\n'+Path(__file__).with_name('lime.wgsl').read_text(),encoding='utf8',newline='\n')
s=(work/'build.cjs').read_text().replace('let roughBrass=roughMetals[ix];','let roughBrass=mix(roughMetals[ix],.30,rock.burnish);')
(out/'build.cjs').write_text(s,encoding='utf8',newline='\n')
