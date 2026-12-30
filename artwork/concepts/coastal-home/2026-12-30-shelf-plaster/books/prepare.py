from pathlib import Path
import shutil,sys
source,out=map(Path,sys.argv[1:3])
out.mkdir(exist_ok=True,parents=True)
for f in ['build.cjs','preflight.py','stone.wgsl','draw.wgsl','lights.wgsl']:
 shutil.copyfile(source/f,out/f)
s=(source/'assets.cjs').read_text()
s=s.replace("const source=[","""const source=[
 ['room-library-upper',3,'pages','library-upper__library_warm_paper_edges'],
 ['detail-stair-hall',15,'celadon','core_private_bar_ware__celadon_glaze'],
 ['detail-stair-hall',16,'clay','core_private_bar_ware__library_clay_cloth'],
 ['detail-stair-hall',17,'olive','core_private_bar_ware__library_olive_cloth'],
 ['detail-stair-hall',18,'slate','core_private_bar_ware__library_slate_cloth'],
 ['detail-stair-hall',25,'paper','core_private_bar_ware__library_warm_paper_edges'],
 ['room-onsen',9,'cedar','onsen_privacy__cedar_wood'],""")
(out/'assets.cjs').write_text(s,encoding="utf8",newline='\n')
