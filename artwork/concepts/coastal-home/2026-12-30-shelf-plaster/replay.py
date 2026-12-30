"""Run from the repo root with reconstructed shelf-wide and shelf-room-edge inputs."""
from pathlib import Path
import argparse
import json
import os
import subprocess
import sys

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("wide",type=Path,help="Wide run containing capture/ and work/")
parser.add_argument("edge",type=Path,help="Original shelf-room-edge run containing supported/")
parser.add_argument("output",type=Path,help="Fresh external output directory")
args=parser.parse_args()
root=Path(__file__).resolve().parent
repo=Path.cwd()
capture=args.wide.resolve()/'capture'
p=capture/'trial/measurement/captures'
out=args.output.resolve()
out.mkdir(parents=True,exist_ok=False)
prev=args.wide.resolve()/'work'
env=dict(os.environ,OLD=str(root.parent/'2026-12-30-transmission'),NODE_PATH=str(repo/'node_modules'))
def run(*cmd):
    subprocess.run(cmd,env=env,check=True)

for part in ['lime','books','sediment']:
    src=root/part
    dest=out/part
    work=dest/'run'
    final=dest/'lime'
    run(sys.executable,src/'prepare.py',prev,work)
    run('node',work/'assets.cjs',repo,capture,work)
    if part=='sediment':
        run('node',src/'geology.mjs',repo,capture,work)
        run(sys.executable,src/'proof.py',p)
    run('node',work/'build.cjs',capture,work/'expanded','expanded')
    run(sys.executable,work/'preflight.py',capture,work)
    run('node',work/'build.cjs',capture,work/'supported','supported')
    run('node',work/'supported/variants.cjs',work/'supported')
    clip=root.parent/'2026-12-30-shelf-clip'
    run('node',clip/'rig.mjs',repo,capture,work)
    run('node',clip/'attach.cjs',work,work)
    run('node',root.parent/'2026-12-30-shelf-rock/extra.cjs',work/'rigged')
    run('node',root.parent/'2026-12-30-shelf-sky-rock/late.cjs',work,final)
    for case in ['identity','coverage','samples','independent']:
        run('node',final/f'rigged/{case}.cjs',p,final/'rigged')
    # Store this run's fresh hashes in the external folder. Never update the retained trial.
    scorer=dest/'score.py'
    scorer.write_bytes((src/'score.py').read_bytes())
    run(sys.executable,scorer,capture,final,args.edge.resolve(),'--record','--strict')
    prior=json.loads((src/'lime.json').read_bytes())
    current=json.loads((dest/'lime.json').read_bytes())
    for k in ['raw','stored','dark','lit']:
        assert current['checks'][k]['n']==prior['checks'][k]['n']
    if part=='sediment':
        run('node',src/'swap.cjs',final,final/'flip')
        run('node',final/'flip/samples.cjs',p,final/'flip')
        run(sys.executable,src/'direction.py',p,final)
        run('node',root.parent/'2026-12-30-shelf-wide/view.cjs',final,dest/'stone.png')
    prev=work
