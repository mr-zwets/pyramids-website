# Pyramids website

Six static pages about the pyramids of Giza, for readers without background knowledge. Part of the project
"Building the pyramids"; the computer model behind the numbers lives in its own repository, the simulations.

| Page | Address | Content |
|---|---|---|
| The pyramids of Giza | `/` | The short story: who and when, rooms inside, short answers, discoveries |
| Stone and people | `/stone-and-people/` | Quarries, the Nile, granite, tools, workers, written sources |
| Questions and mysteries | `/questions/` | Tombs, traps, tunnels, sky, maths, other views |
| The Giza plateau in 3D | `/map/` | 3D map, 2500 BC and today; plain map; why Giza |
| How was the Great Pyramid built? | `/building/` | What was found, the four families of ideas, pulling, corners |
| The simulations | `/simulations/` | Twelve plans compared with the project's model, with 3D films |

## How it works

- `source.html` is the only file to edit. It holds the text, the styles, the drawing code and the 3D code. It also works as a single page on its own.
- `build.mjs` opens it in Chromium once, stores every drawing in the HTML, and writes six pages to `site/`. Text and drawings therefore work without scripts; the 3D views and sliders need them.
- `check.mjs` opens the built pages in Chromium: phone and desktop, light and dark, without scripts, all links, all twelve plans in 3D and the buttons on the map.
- The lines `//@part`, `//@end`, `//@test` and `//@endtest` in `source.html` mark which code goes to which page. The test code is left out of the site.

```bash
node build.mjs                          # build without an address
node build.mjs https://example.org/     # with an address: adds link previews, canonical links and a site map
node check.mjs                          # check the result
python3 -m http.server -b 127.0.0.1 -d site 8000   # look at it on http://127.0.0.1:8000
```

Needs Node 22 or newer and Chromium (set `CHROME` for another program name). There are no packages to install.

The years, headcounts and tables in `source.html` are copied from the reports of the simulations by hand. After a change in the model they must be updated there too.

## Files from others

All are served from the site itself, so visitors load nothing from other companies.

| File | Version | Licence |
|---|---|---|
| `photos/film-*.jpg`, `photos/map-plateau.jpg` | Stills from this site's own 3D views | own work |
| `static/assets/three-r128.min.js` | three.js r128 | MIT |
| `static/assets/fonts/figtree-*` | Figtree v9 | SIL Open Font License 1.1 |
| `static/assets/fonts/gabarito-*` | Gabarito v9 | SIL Open Font License 1.1 |
