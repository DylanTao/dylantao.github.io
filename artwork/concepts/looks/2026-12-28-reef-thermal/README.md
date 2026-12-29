# A school in Thermal print

December 28, 2026 · Little La Jolla

Halfway out from the beach I could see the kelp, but I kept swimming past the school. The fish were about the same temperature as the water. Turning up the heat would have made the thermometer tell a different story.

![Four views of a school among kelp. In each pair, a dark outline on the left becomes a fine light and dark edge on the right.](four.webp)

The top pairs are 1440 and 390 pixels wide in the browser. Below them are 1280 and 768. These are crops. I held the camera and clock still in each pair. The top row uses a 1 pm clock and the lower row 7:10 pm.

## Drawing over a reading

An infrared view from above [measures the skin of the sea](https://www.star.nesdis.noaa.gov/goesr/product_sst.php). The dive here is an imagined instrument. I borrowed a distinction from [FLIR's description of MSX](https://www.flir.com/discover/professional-tools/what-is-msx/). A detail that helps me recognise an object can sit on top of the temperature image.

The old line fell mostly outside the fish. With the same five depth samples the drawing now puts a pale stroke on the near side and a dark one beyond the silhouette. Subtracting the two depth changes cancels a steady slope. The line fades between 4 and 10.5 metres. The [drawing](../../../../assets/js/home-scene/deferred/thermal-world.mjs) still leaves the meter alone.

## Checking the result

I hid the school and measured how much the same view changed when it returned. At the middle stop I counted pixels with at least 25 levels of change in display luma out of 255.

| Browser width | Earlier |   Now |
| ------------: | ------: | ----: |
|          1440 |     755 | 1,688 |
|          1280 |     577 | 1,284 |
|           768 |     376 |   821 |
|           390 |     363 |   806 |

These counts describe contrast in the image. [Twenty pairs of views](probes.csv) also gave identical readings at 25 points per view. The level and range agreed throughout. A [WebGL test](../../../../test/coastal-transport-rendering.test.mjs) checks a nearby silhouette, a slope, open water, a distant object and a dry view.

On a Windows RTX 3080 Ti, four timed draws of each version at 1440 gave medians of 0.403 and 0.414 ms. At 390 the medians were 0.182 and 0.189 ms from four and three draws. These small samples cover one pass with reduced motion. A phone still needs a visit. The PC archive for `2026-12-28-reef-thermal` keeps the camera replay, earlier versions and full captures.
