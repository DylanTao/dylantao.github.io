"""Every authored diffuser glow tag in the house's models is scheduled by a lamp in the manifest."""
import json
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "bin"))
from pack_coastal_streamed_models import read_glb  # noqa: E402

# The opened stair hall (December 7) retired the pavilion lamp that scheduled "outdoor-portal"
# (portal-brow). The scene binds the diffusers still carrying that tag to the lamp beside them
# (PORTAL_GLOW_OWNERS in assets/js/home-scene/controller.mjs) until the models are next exported.
CONTROLLER = (ROOT / "assets/js/home-scene/controller.mjs").read_text(encoding="utf8")


def portal_owners():
    match = re.search(r"const PORTAL_GLOW_OWNERS = \{([^}]*)\}", CONTROLLER)
    return dict(re.findall(r'(\w+): "([\w-]+)"', match.group(1)))


class GlowOwnerTest(unittest.TestCase):
    def test_every_glow_tag_has_a_scheduled_lamp(self):
        config = json.loads((ROOT / "assets/models/home/manifest.json").read_text(encoding="utf8"))
        sources = {s["glowTag"]: s for s in config["installationLines"] + config["installationPoints"] if s.get("glowTag")}
        owners = portal_owners()
        self.assertEqual(set(owners.values()), {"onsen-side-oak-cove", "supper-bench"})
        for tag in owners.values():
            self.assertIn(tag, sources, f"{tag} carries no glowTag")
            self.assertEqual(sources[tag]["id"], tag)
        unscheduled = []
        for path in sorted((ROOT / "assets/models/home").glob("*.glb")):
            document, _ = read_glb(path)
            for node in document.get("nodes", []):
                tag = (node.get("extras") or {}).get("installationGlow")
                if not tag:
                    continue
                if tag == "outdoor-portal":
                    tag = next((owner for prefix, owner in owners.items() if node["name"].startswith(prefix)), None)
                if tag not in sources:
                    unscheduled.append(f"{path.name} {node['name']} {tag}")
        self.assertEqual(unscheduled, [])

    def test_the_builders_tag_their_diffusers_with_their_own_lamps(self):
        for script, tag in (("coastal_passage_renovation.py", "onsen-side-oak-cove"), ("coastal_supper_gallery.py", "supper-bench")):
            source = (ROOT / "bin" / script).read_text(encoding="utf8")
            self.assertNotIn('"outdoor-portal"', source)
            self.assertIn(f'obj["installationGlow"] = "{tag}"', source)
            self.assertIn(f'"glowTag": "{tag}"', source)


if __name__ == "__main__":
    unittest.main()
