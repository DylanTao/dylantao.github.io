# A leopard shark over the sand

December 28, 2026 · Little La Jolla

I used to swim straight for the kelp. Now there is a reason to look to the right on the way out. In summer, take the lift down from the Speakeasy, walk past the seals and dive as soon as the water is deep enough. Wait by the first patch of open sand.

![A spotted shark crosses the sand beneath the house. Its tail follows the turn and the moving bars of light run across the body.](passage.webp)

The camera stayed still. These are 72 frames of the browser scene at intervals of 1/18 second, cropped around the crossing. The visible light and the animation belong to the scene. Capture speed says nothing about the frame rate on a phone.

## A local visitor

In [Andrew Nosal’s La Jolla study](https://escholarship.org/uc/item/6q76v2sh), most of the sampled sharks were female. The females averaged 138.9 cm long. The [daytime tracks](https://doi.org/10.1007/s10641-012-0083-5) put them in two metres of water or less about 80% of the time. I drew one 1.39 m adult and chose June 21 through December 5 in San Diego for its visits. The precise dates, the forty-second circuit and the number of animals are choices for this cove.

I used the [Florida Museum species profile](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/leopard-shark/) and [the FAO identification drawing, page 433](https://www.fao.org/4/ad123e/AD123e22.pdf#page=8) for the snout, the position of the fins and the notch in the upper tail. The first spots came out square. Drawing the saddles in the coordinates of the skin lets them bend with the fish, even on the smaller mesh.

![Two views at eye level. Above, the spot shapes follow the mesh. Below, the smaller dark spots break away from the saddles along the back.](spots.webp)

## Room for the tail

[Webb and Keyes, table 1](https://spo.nmfs.noaa.gov/sites/default/files/pdf-content/1982/804/webb.pdf#page=5) gave me a starting beat of 1.12 Hz and a tail sweep of about a fifth of the body length. The body bends around the turn while the wave travels down it. The sand under the front and back of the trunk sets the pitch. Its shadow follows the same curve along the refracted sunlight.

I first checked the distance from the centre of the animal. A swimmer waiting in a bend could still get brushed by the tail. I sampled 25 points along the moving spine against a grid captured from the beach. At 60 Hz, the nearest horizontal approach in the original 192 crossings was under 3 mm. The final [2,352 crossings](clearance.csv) included a stationary swimmer, approaches from the side, head-on and from behind, a swim out from shore and a crossing with the water clock held. The closest sampled spine point stayed 45 cm or more from the eye.

I also sampled the whole high-detail mesh ten times per second over one undisturbed circuit. The lowest vertex stayed at least 18 cm above the sampled floor. This measures the model against the bed survey and clearances at sampled times. The water above the dorsal fin still moves with each wave.

## Which ink holds the shape?

![The same shark over sand and blue water. On the left the first print loses the pale flank. On the right a dark back, fins and saddles hold a blue shape against both backgrounds.](inks.webp)

The hour’s palette already had the two inks I needed. From the side, the fins and saddles carry the dark ink. From above, the same ink covers more of the back. The sand stays bare paper.

[The mesh and motion](../../../../assets/js/home-scene/undersea/leopard.mjs) join [the reef](../../../../assets/js/home-scene/pacific-underwater.mjs) on approach. In season, the last range of the kelp draw carries the shark. That adds 2,310 triangles at full detail or 1,378 in the smaller mesh. There is no new texture or draw. On the winter visit the plant buffers held only kelp.

[The tests](../../../../test/sea-leopard.test.mjs) check both detail levels, the calendar, the bend, the exclusions, a new dive, and the return to a cold season. I inspected the Windows Chromium scene at widths of 1440, 1280, 768 and 390, with reduced motion and a fixed August or December clock. I checked all seven drawings at 1440 and 390. Touch here was emulated on the PC. A physical phone still needs a swim. The PC archive `2026-12-28-tide-bend` keeps the replay scripts, rejected paths, ink trials and uncropped stills.
