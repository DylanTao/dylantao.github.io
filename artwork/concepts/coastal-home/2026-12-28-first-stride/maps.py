"""Prepare two controllers from the same revision. No edits to the live site."""

from os import environ
from pathlib import Path
from subprocess import check_output

out = Path(environ["OUT"])
out.mkdir(exist_ok=True, parents=True)
source = check_output(["git", "show", "4f1c02567:assets/js/home-scene/controller.mjs"], encoding="utf-8")
(out / "current.mjs").write_text(source, encoding="utf-8")

start = source.index("          const ready = finishing ?")
end = source.index("          // Software and synchronous renderers", start)
assert "await uploadTextures(materials)" in source[start:end]
trial = """          const materials = new Set();
          root.traverse((o) => o.isMesh && [o.material].flat().forEach((material) => material && materials.add(material)));
          const ready = [arrival, uploadTextures(materials)];
          if (finishing) ready.push(finishing);
          if (cutawayPlantSupports.length > supportsBefore) {
            const plants = cutawayPlantSupports.slice(supportsBefore).map(({ plant }) => plant);
            ready.push(prepareOpening(plants));
          }
          await Promise.all(ready);
          if (disposed) return null;
          if (timing) timing.programs = timing.textures = performance.now() - startupStart;
"""
(out / "maps.mjs").write_text(source[:start] + trial + source[end:], encoding="utf-8")
