// Sample the site's La Jolla clock and convert web directions to Blender XYZ.
import { coastalDaylight } from "../../../../assets/js/home-scene/daylight.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const rows = ["date,minute,altitude,x,y,z"];
for (const date of ["2026-03-20", "2026-06-21", "2026-09-22", "2026-12-21"]) {
  for (let minute = 300; minute < 1230; minute++) {
    const {
      altitude,
      direction: [north, up, east],
    } = coastalDaylight(date, minute);
    rows.push([date, minute, altitude, north, -east, up].join(","));
  }
}
writeFileSync(join(process.argv[2], "sun.csv"), rows.join("\n") + "\n");
