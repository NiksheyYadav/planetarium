# Tonight at the planetarium

An interactive planetarium that runs in the browser. It shows the real sky for a chosen place and date, and gives a guided tour built from what is up that night: the Moon, planets, constellations and meteor showers.

## Run it

There is no build step, but the page loads its own files, so it needs a web server rather than a double-click:

```sh
npm start          # or: python3 -m http.server 8000
```

Then open <http://localhost:8000>. It needs a browser with WebGL2. Any static host will serve it as it is.

## Where things are

| Path | What it does |
| --- | --- |
| `js/app.js` | State, camera, search, info card, tour player and controls |
| `js/sky.js` | Places, time zones, positions, rise and set times, twilight |
| `js/tour.js` | Writes the tour for a given night |
| `js/facts.js` | Nebulae and clusters, meteor showers, notes on stars |
| `js/render.js` | WebGL2: sky colour, Milky Way, stars, star trails, skyline |
| `js/overlay.js` | Canvas 2D: constellation lines, labels, planets, pointer, meteors |
| `js/globe.js` | The telescope view of the Moon and planets |
| `data/`, `img/` | Star, constellation, Milky Way and Moon data, made by `tools/build_data.py` |
| `lib/` | Astronomy Engine 2.1.19, unmodified |

In the browser console, `window.planetarium` exposes the running state. For example, `planetarium.stop(3)` jumps to the fourth stop while a tour is playing.

## Test it

```sh
npm install && npx playwright install chromium
npm run test:tours     # builds 1,968 tours (84 cities, 12 months, 2 times of day); no browser needed
npm run test:browser   # drives the page in Chromium
```

The tour sweep takes a few minutes. To split it, run `node test/tours.mjs all 0 4` to `all 3 4` at the same time. To read one tour, run `node test/tours.mjs "New Delhi" 2026-12-22T13:00Z`.

`npm run format` runs Prettier on `js/`.

Only Chromium is covered. Safari, Firefox, real phones and the spoken narration have not been tested.

## Rebuild the data

```sh
pip install numpy pillow OpenEXR
python tools/build_data.py
```

## Licence

The code is under the [MIT License](LICENSE). The star, constellation, Milky Way and Moon files and the bundled library come from other people and keep their own terms, listed in [NOTICE.md](NOTICE.md). In particular, the star data is CC BY-SA 4.0, which applies if you share it.
