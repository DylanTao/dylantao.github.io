import test from "node:test";
import assert from "node:assert/strict";
import { coastGroup, coastPlate, storedSun } from "../assets/js/footer-coast/plates.mjs";

test("the two coast models keep the beach, roofs, glazing, lights, palms and people distinct", () => {
  const families = [
    ["Board formed concrete", "Limestone trim"],
    ["Palm frond", "New palm frond", "Coastal groundcover"],
    ["Sandstone stratum 0", "Fine dry sand", "Tidal sand", "Miniature continuous sandstone"],
    ["Terracotta", "Sunlit clay", "Bougainvillea petals"],
    ["Pacific blue glazing", "Sky in glass", "Village glazing"],
    ["Charcoal anodized fins", "Harbor seal warm grey"],
    ["Third floor studio light", "Village lamplight", "Firelight"],
    ["Warm oak", "Brockton weathered cedar"],
    ["Sea foam", "Rider board white stringer"],
    ["CoastPeople·body"],
  ];
  for (const [id, names] of families.entries()) {
    for (const name of names) {
      assert.equal(coastGroup(name), id, name);
      assert.ok(id * 128 + 127 <= 2047);
    }
  }
});

test("continuous sun and a jump to the same hour give the same stored warmth", () => {
  for (const day of [
    { sunrise: 420, sunset: 1000 },
    { sunrise: 335, sunset: 1190 },
  ]) {
    for (let minute = 0; minute < 1440; minute += 23) {
      const values = storedSun(minute, day);
      assert.deepEqual(values, storedSun(minute - 1440, day));
      const exposure = Math.sin(Math.PI * Math.max(0, Math.min(1, (minute + 7.5 - day.sunrise) / (day.sunset - day.sunrise))));
      const next = storedSun(minute + 15, day);
      for (const [i, tau] of [38, 173, 498].entries()) {
        assert.ok(values[i] >= 0 && values[i] <= 1);
        const carried = exposure + (values[i] - exposure) * Math.exp(-15 / tau);
        assert.ok(Math.abs(next[i] - carried) < 1e-10);
      }
    }
  }
  const [sand, stone, sea] = storedSun(1200);
  assert.ok(sand < stone && stone < sea);
});

test("midday and late afternoon have distinct thermal states even with the same surface colour", () => {
  const at = (minute) => coastPlate("thermal", null, "noon", minute).stored;
  assert.ok(at(720)[0] > at(960)[0]);
  assert.ok(at(720)[2] < at(960)[2]);
  assert.deepEqual(coastPlate("thermal", null, "noon").stored, at(720));
  assert.notDeepEqual(at(0), at(720));
});

test("Silkscreen uses the sheet and exactly the five site inks for this hour", (t) => {
  const inks = ["#f3eee3", "#f2c25a", "#3a5254", "#7d4a66", "#3c4573", "#181727"];
  const tokens = ["paper", "light", "green", "accent", "cool", "dark"];
  const previous = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ getPropertyValue: (key) => inks[tokens.indexOf(key.slice("--silk-".length))] });
  t.after(() => {
    if (previous) globalThis.getComputedStyle = previous;
    else delete globalThis.getComputedStyle;
  });
  const plate = coastPlate("silkscreen", {}, "evening");
  assert.deepEqual(
    plate.inks.map(
      (rgb) =>
        "#" +
        rgb
          .map((x) =>
            Math.round(255 * x)
              .toString(16)
              .padStart(2, "0")
          )
          .join("")
    ),
    inks
  );
  const looks = ["cosmic", "field-guide", "paint", "thermal", "silkscreen"];
  assert.equal(new Set(looks.map((id) => coastPlate(id, {}, "noon").shader)).size, looks.length);
});
