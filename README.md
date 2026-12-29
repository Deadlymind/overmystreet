# Over My Street

Fly a bat over a real or program-made town. A call reveals the scene for about two seconds. Catch golden moths for energy and follow the arrow to your roof in 60 seconds.

## Start

Run `node tools/serve.mjs` and open [the game](http://127.0.0.1:4403/). No build or installation is needed. The separate [one-minute grey box flight](http://127.0.0.1:4403/trial.html) is available to try the controls first.

Drag to turn and climb, or use the arrows. Shift speeds up. Space calls. P pauses or resumes. Use Enter to activate focused buttons. Calm flight turns more slowly, keeps the horizon level and suppresses the animated ripples and flapping. It starts on for people who prefer reduced motion. Pause if you feel dizzy.

The bat automatically gains height near buildings. Fly over the actual roof footprint to win. If you are lined up on the last 48 metres, releasing the controls helps you land. Going more than 520 metres from home ends the flight. Calls cost 12 energy. A moth restores 23 and waiting restores 1.6 per second.

## Local data and map services

The sample and sounds are made in your browser. After the first visit the service worker caches the game for offline play. A paused flight stays in the tab, including on a reload. A saved map can resume while its tiles are cached. A browser can remove cached data. Privacy → Clear saved places removes searches, tiles and the current flight.

Choosing a real town sends tile numbers to [OpenFreeMap](https://openfreemap.org/). Data by [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Building outlines, heights, street names and the nearest roof can be incomplete or approximate. Trees, moths, windows and lighting are illustrative. Tiles are saved for up to seven days and 80 tiles. The example was made by a program.

**[Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)** governs address searches. Pressing Search sends only an uncached text query to OpenStreetMap’s public service with an identifying site referrer. Keep private information out. Latitude and longitude can instead be entered as a pair to bypass the geocoder. Requests are spaced at least 1.15 seconds apart locally, and paired with a browser lock where available. Results stay on this device. Both providers can see your IP address.

The public service allows **one request per second for the entire application across all users**. A static client cannot enforce this globally. A big crowd needs another service. Before attracting traffic, configure a rate-limited compatible endpoint or disable lookup by setting `search` to an empty string in `services.json`. The game reads that deployment file on each uncached search. No autocomplete, polling or background lookup.

## Proof

Run `node test/proof.mjs`. Two generated layouts each of old town, high-rises, suburb, village and coast pass through the normal town builder. The pilot starts 360 metres away, deliberately veers off course and steers back using the compass. The test checks every position for collisions, stalls, jumps, the correct destination, time and rendering budgets.

- 10 of 10 correct roofs, 27.4–35.5 seconds, 9,454 simulation frames.
- Up to 54 draw calls including worst-case overlay allowance, and 10,828 scene triangles per frame. Limits are 200 and 400,000.
- All frames submit the same geometry as the game. 80 frames also run through the software rasterizer with instrumented Canvas operations. Counts cover submitted triangle batches, a pixel buffer transfer and Canvas fills and strokes. GPU internals are outside these numbers.
- On each push to main GitHub Actions runs this proof and Playwright in Chromium, Firefox and WebKit. Browser checks use synthetic saved geocoder and map responses, including a 380-house vector tile. Passing checks replace the files in the `live` release.

## Not tested

Real addresses and external services, a physical phone, battery use, player comfort and how much fun it is to fly. The proof measures submitted work, not the frame rate of a given phone.

## Code

Plain JavaScript modules. Map geometry and tile loading adapted from Down My Street. The renderer uses a software depth buffer. [Earcut 3.3.0](https://github.com/mapbox/earcut) triangulates roof polygons, including holes. Its ISC licence is included in `vendor/`. The interface copy lives in `src/en.js`.
