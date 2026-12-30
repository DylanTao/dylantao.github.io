from pathlib import Path
import shutil,sys
source,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
for f in ['build.cjs','preflight.py','stone.wgsl','draw.wgsl','lights.wgsl']:
 shutil.copyfile(source/f,out/f)
s=(source/'assets.cjs').read_text()
s=s.replace("const source=[","""const source=[
 ['home-shell',87,'arrival','core_arrival_wall__golden_coastal_sandstone'],""")
s=s.replace('const kind=',"const kind=group==='arrival'?7:").replace('roughness:kind===6?', 'roughness:kind===7?.89:kind===6?')
(out/'assets.cjs').write_text(s,encoding="utf8",newline='\n')
file=Path(__file__).with_name('sediment.wgsl')
s=(source/'stone.wgsl').read_text()
s=s.replace('let height=select(baseHeight,fade*lime.height,kind==6u);','''let sedimentTerms=sediment(p,normal,width,kind);
 let height=select(select(baseHeight,fade*lime.height,kind==6u),sedimentTerms.height,kind>=7u);''')
s=s.replace('paint:vec3f, burnish:f32 };','paint:vec3f, burnish:f32, rough:f32 };')
s=s.replace('return Rock(norm,select(select(base,pigment,kind==5u),lime.paint,kind==6u),select(0.,lime.burnish,kind==6u));','return Rock(norm,select(select(select(base,pigment,kind==5u),lime.paint,kind==6u),sedimentTerms.paint,kind>=7u),select(0.,lime.burnish,kind==6u),sedimentTerms.rough);')
(out/'stone.wgsl').write_text(s+'\n'+file.read_text(),encoding='utf8',newline='\n')
s=(source/'build.cjs').read_text().replace('let roughBrass=mix(roughMetals[ix],.30,rock.burnish);','let roughBrass=select(mix(roughMetals[ix],.30,rock.burnish),rock.rough,kind>=7u);')
(out/'build.cjs').write_text(s,encoding='utf8',newline='\n')
