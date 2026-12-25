# What travels with a reading page

The guide used to load the controls for the house and the publication wall. Now pages share the base sheet and a final sheet of details and looks. The house loads its own controls, posts their guide styles, and papers, projects with references and the home page their bibliography. The order matters. The looks still style the page last.

| Page                          | Earlier CSS (gzip) | Split CSS (gzip) | Saved |
| ----------------------------- | -----------------: | ---------------: | ----: |
| CV and blog index             |          126,661 B |         87,611 B |   31% |
| Portfolio guide               |          126,661 B |         92,454 B |   27% |
| Publications and DesignWeaver |          126,661 B |        100,843 B |   20% |
| Home                          |          126,661 B |        125,895 B |    1% |

One Docker preview on the Windows desktop, during integration. This table counts the CSS that replaced the old main sheet with gzip level 8 on each file. It excludes other styles, extra request costs, fonts and transfer headers. A fresh visitor to the home page makes three more stylesheet requests. Reading pages reuse the shared sheets. A byte saving alone cannot establish faster paint.

[The comparison](compare.cjs) switches the sheets on the same document with the same clock. All six pages had the same document height, matching heading heights and zero horizontal overflow at 390 and 1440 px in the default look. Supply a directory for pictures and the compiled main.css from before the split as the two arguments. It uses the Docker preview unless VISUAL_BASE_URL is set.

## The Field notes heading on Windows

![Before, three lines in Georgia. After, two lines in Newsreader on the same 390 px guide.](headings.webp)

Iowan Old Style was missing on the PC. The site already had the variable [Newsreader font](../../../../assets/fonts/newsreader/OFL.txt). The 390 px guide title fits on two lines with it. The paragraph face stays the same. This face loads when used, with a local system fallback during the swap. The [subset check](../../../../bin/subset_newsreader.py) preserves both variation axes, the metrics and all layout features. Common Latin headings use 166,776 bytes. The full 214,860-byte face remains available for other letters. Check the comparison on a Mac before treating it as a cross-platform result.

## What a cold visit showed

![First seconds in a throttled browser](opening.webp)

One pass during integration on the Windows desktop, Chromium, fourfold CPU slowdown, 10 Mbit/s down, 40 ms latency. Across the six fresh loads, first paint ranged from 1.84 to 2.49 s. The largest shift was 0.025 on Home. The opening still gave 14 to 15 blank samples on each route. Other checks were running and the Docker preview uses development assets. This is a diagnostic for the loading work, with no claim about production speed.

```powershell
node bin/measure_first_seconds.cjs --base=http://127.0.0.1:8080 --routes=home,post,blog,publications,cv,project --runs=1 --cpu=4 --seconds=3 --tail=5
```
