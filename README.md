# Over My Street

[Play Over My Street](https://overmystreet.deadlymind.com/). Fly a bat over a real or program-made town. Each call reveals the scene for about two seconds. Catch golden moths for energy and follow the arrow to your roof before dawn.

## Start

Run `node tools/serve.mjs` and open [the game](http://127.0.0.1:4403/). No build or installation is needed. The separate [one-minute grey box flight](http://127.0.0.1:4403/trial.html) is available to try the controls first.

The classic game opens first. [Try the second design](http://127.0.0.1:4403/?look=new) with a folded-wing bat, a city skyline, and light and dark palettes. The two designs use the same flight, map cache and saved times. Switching in flight pauses the game. Both pages are cached for offline use. A shared link from the new design opens it for the visit.

Drag to turn and climb, or use the arrows. Shift speeds up. Space calls. P pauses or resumes. Use Enter to activate focused buttons. Calm flight turns more slowly, keeps the horizon level and suppresses the animated ripples and flapping. It starts on for people who prefer reduced motion. Pause if you feel dizzy.

The bat automatically gains height near buildings. Fly over the actual roof footprint to win. If you are lined up on the last 48 metres, releasing the controls helps you land. Going more than 520 metres from home ends the flight. Calls cost 12 energy. A moth restores 23 and waiting restores 1.6 per second.

Easy gives 90 seconds, Normal 60 and Hard 40. A standard gamepad works once the flight starts. Use the stick or directional pad, A to call, B to sprint and Menu to pause. Tap Resume to continue. Your best time for each place and level stays in this browser.

Pause for **Save picture** or **Flight file**. The picture shows the flight without the controls or address. The JSON file restores this flight, including the exact place. Keep it private. **Send my street** copies a link containing the level and the precise coordinates after the #, never the search words or your record. Share only public places. The recipient chooses whether to load a real map. A changed map can have a different target.

## Local data and map services

The sample and sounds are made in your browser. After the first visit the service worker caches the game for offline play. A flight stays in the tab, including on a reload. If map tiles expire, the game keeps your flight and offers to reload them. Privacy → Clear saved places removes searches, tiles, best times and this tab’s flight. Undo is one step, held in memory until another change or navigation. A browser can remove cached or saved data. Use a flight file to keep a separate copy.

If you change the design with the button at the top, a cookie remembers your choice for a year, in all Loadout apps. It holds nothing else, and changing back deletes it.

Choosing a real town sends tile numbers to [OpenFreeMap](https://openfreemap.org/). Data by [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Building outlines, heights, street names and the nearest roof can be incomplete or approximate. Trees, moths, windows and lighting are illustrative. Tiles are saved for up to seven days and 80 tiles. The example was made by a program.

**[Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)** governs address searches. Pressing Search sends only an uncached text query to OpenStreetMap’s public service with an identifying site referrer. Keep private information out. Latitude and longitude can instead be entered as a pair to bypass the geocoder. Requests are spaced at least 1.15 seconds apart locally, and paired with a browser lock where available. Results stay on this device. Both providers can see your IP address.

The public service allows **one request per second for the entire application across all users**. A static client cannot enforce this globally. A big crowd needs another service. Before attracting traffic, configure a rate-limited compatible endpoint or disable lookup by setting `search` to an empty string in `services.json`. The game reads that deployment file on each uncached search. No autocomplete, polling or background lookup.

## Proof

Run `node test/proof.mjs`. Two generated layouts each of old town, high-rises, suburb, village and coast pass through the normal town builder. The pilot starts 360 metres away, deliberately veers off course and steers back using the compass. The test checks every position for collisions, stalls, jumps, the correct destination, time and rendering budgets.

- 10 of 10 correct roofs, 27.4–35.5 seconds, 9,454 simulation frames.
- Up to 54 draw calls including worst-case overlay allowance, and 10,828 scene triangles per frame. Limits are 200 and 400,000.
- All frames submit the same geometry as the game. 80 frames also run through the software rasterizer with instrumented Canvas operations. Counts cover submitted triangle batches, a pixel buffer transfer and Canvas fills and strokes. GPU internals are outside these numbers.
- The builder repeated an independent calculation in 30 more towns. All 30 reached the right roof, with zero collisions in 35,480 frames and a largest vertical step of 0.68 m. In a short Chromium sample at four times CPU slowdown the flight drew about 23 frames per second. This does not predict a phone’s speed.
- On pushes to next and main GitHub Actions runs this proof and Playwright in Chromium, Firefox and WebKit. Browser checks use synthetic saved geocoder and map responses, including a 380-house vector tile. Only passing main checks replace the files in the `live` release.

## Not tested

Real addresses and external services, a physical phone or controller, battery use, player comfort and how much fun it is to fly. The proof measures submitted work, not the frame rate of a given phone.

## Code

Plain JavaScript modules. Map geometry and tile loading adapted from Down My Street. The renderer uses a software depth buffer. [Earcut 3.3.0](https://github.com/mapbox/earcut) triangulates roof polygons, including holes. Its ISC licence is included in `vendor/`.

The globe switches between 20 languages. Changing the language pauses a flight and keeps its position, remaining time, level and energy. The address parameter `?lang=ja` takes priority over your saved choice, then browser languages and finally English. The selected language and English are available offline once cached. Street links leave language up to the recipient.

`src/en.js` and `locales/*.json` supply controls, messages, accessible labels, picture text, the trial and the 404 page. Open `/?lang=qps` for the bracket test. The hosted workflow checks keys, phrases and placeholders, then runs `tools/pages.mjs` to write translated HTML and manifests into the static site. The hosted language check captures both designs at three widths and reopens flight files and pictures in Arabic, Japanese, Russian, German and Hindi.

The second design uses Big Shoulders and Outfit. The fonts and their SIL Open Font Licences are in `fonts/`. The hosted design test uses Caddy on loopback with a second local hostname to check cross-app cookies, the offline cache and flight preservation.
