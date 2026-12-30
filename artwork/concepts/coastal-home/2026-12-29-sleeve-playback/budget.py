"""Read the existing first-scene accounting directly without writing to the checkout."""
from pathlib import Path
import ast
import os
import csv

path = Path("test/test_coastal_assets.py").resolve()
tree = ast.parse(path.read_text(encoding="utf8"))
fn = next(n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name.startswith("test_complete_first_scene_budget"))
check = fn.body[-1].value
assert check.func.attr == "assertLess"
code = ast.Module(body=[node for node in tree.body if isinstance(node, (ast.Import, ast.ImportFrom, ast.Assign, ast.FunctionDef))] + fn.body[:-2], type_ignores=[])
scope = {"__file__": str(path)}
exec(compile(code, str(path), "exec"), scope)
used, ceiling = (eval(compile(ast.Expression(expr), str(path), "eval"), scope) for expr in check.args)
assert ceiling == 4 * 1024 ** 2
print("Scene, ceiling, spare", used, ceiling, ceiling - used)

out = Path(os.environ["OUT"])
rows = list(csv.DictReader((out / "sizes.csv").open()))
roster = {a["id"]: a for a in scope["MANIFEST"]["avatars"]}
assert len(rows) == len(roster) == 5
with (out / "budget.csv").open("w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["figure","first_scene","ceiling","spare","with_player_and_pair","remaining"])
    for row in rows:
        a = roster[row["figure"]]
        actor = scope["transfer_size"](scope["ASSETS"] / a["file"]) + scope["first_bedding_size"](a)
        base = used - scope["largest_actor"] + actor
        projected = base + int(row["total_gzip"])
        w.writerow([row["figure"],base,ceiling,ceiling-base,projected,ceiling-projected])
