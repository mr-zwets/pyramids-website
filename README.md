# Pyramids website

Seven static pages about the pyramids of Giza, for readers without background knowledge. Part of the project
"Building the pyramids"; the computer model behind the numbers lives in [its own repository](https://github.com/mr-zwets/building-the-pyramids).

Online at <https://building-the-pyramids.vercel.app/>.

| Page | Address | Content |
|---|---|---|
| The pyramids of Giza | `/` | The short story: who and when, rooms inside, short answers, discoveries |
| Stone and people | `/stone-and-people/` | Quarries, the Nile, granite, tools, workers, written sources |
| Questions and mysteries | `/questions/` | Tombs, traps, tunnels, sky, maths, other views |
| The Giza plateau in 3D | `/map/` | 3D map, 2500 BC and today; plain map; why Giza |
| How was the Great Pyramid built? | `/building/` | What was found, the four families of ideas, pulling, corners |
| The simulations | `/simulations/` | Twelve plans compared with the project's model, with 3D films |
| The pyramid quiz | `/quiz/` | Three levels, ten questions a round |

## How it works

- `source.html` is the only file to edit. It holds the text, the styles, the drawing code and the 3D code. It also works as a single page on its own.
- `build.mjs` opens it in Chromium once, stores every drawing in the HTML, and writes seven pages to `site/`. Text and drawings therefore work without scripts; the 3D views and sliders need them.
- `check.mjs` opens the built pages in Chromium: phone and desktop, light and dark, without scripts, all links, all twelve plans in 3D and the buttons on the map.
- The lines `//@part`, `//@end`, `//@test` and `//@endtest` in `source.html` mark which code goes to which page. The test code is left out of the site.

```bash
node build.mjs                          # build without an address
node build.mjs https://example.org/     # with an address: adds link previews, canonical links and a site map
node check.mjs                          # check the result
python3 -m http.server -b 127.0.0.1 -d site 8000   # look at it on http://127.0.0.1:8000
```

`node sizes.mjs` measures what the 3D models and drawings really draw and compares it with published sizes. It is also part of `check.mjs`. Add a line there for every new object with a known size.

To put a checked version online:

```bash
node build.mjs https://building-the-pyramids.vercel.app/
vercel deploy site --prod --scope mr-zwets-projects --project building-the-pyramids
```

Needs Node 22 or newer and Chromium (set `CHROME` for another program name). There are no packages to install.

The years, headcounts and tables in `source.html` are copied from the reports of the simulations by hand. After a change in the model they must be updated there too.

## Files from others

All are served from the site itself, so visitors load nothing from other companies.

| File | Version | Licence |
|---|---|---|
| `photos/film-*.jpg`, `photos/map-plateau.jpg` | Stills from this site's own 3D views | own work |
| `photos/pyramid-khufu.jpg` | [Jorge Láscar, cropped](https://commons.wikimedia.org/wiki/File:The_Great_Pyramid_of_Giza_%28Pyramid_of_Cheops_or_Khufu%29_%2814797814994%29.jpg) | CC BY 2.0 |
| `photos/pyramid-khafre.jpg` | [Jerome Bon, cropped](https://commons.wikimedia.org/wiki/File:Khafre%27s_Pyramid_at_Giza_%282428311384%29.jpg) | CC BY 2.0 |
| `photos/pyramid-menkaure.jpg` | [Ricardo Liberato, cropped](https://commons.wikimedia.org/wiki/File:Pyramids_at_Gizah.jpg) | CC BY-SA 2.0 |
| `photos/ask-casing.jpg` | [Rigelus, cropped](https://commons.wikimedia.org/wiki/File:SohranivshiesaFragmentyOblizovkiPyramidyKhufy.jpg) | CC BY-SA 3.0 |
| `photos/ask-obelisk.jpg` | [Diego Delso, cropped](https://commons.wikimedia.org/wiki/File:Obelisco_inacabado,_Asu%C3%A1n,_Egipto,_2022-04-01,_DD_166.jpg) | CC BY-SA 4.0 |
| `photos/ask-hauling.jpg` | [Kurohito, cropped](https://commons.wikimedia.org/wiki/File:Ptahchepses5.JPG) | CC BY-SA 3.0 |
| `photos/ask-coffin.jpg` | [Andrew Currie, cropped](https://commons.wikimedia.org/wiki/File:Khufu_Pyramid_-_King%27s_Chamber.jpg) | CC BY 2.0 |
| `photos/ask-gallery.jpg` | [Keith Adler, cropped](https://commons.wikimedia.org/wiki/File:Great_Pyramid_of_Giza_Grand_Gallery.jpg) | CC BY-SA 4.0 |
| `photos/ask-names.jpg` | [John Shae Perring, cropped](https://commons.wikimedia.org/wiki/File:Perring1839bd1_0017_%28north_wall%29.jpg) | Public domain |
| `photos/later-skin.jpg` | [Olaf Tausch, cropped](https://commons.wikimedia.org/wiki/File:Giseh_19.jpg) | CC BY 3.0 |
| `photos/later-gash.jpg` | [Vincent Brown, cropped](https://commons.wikimedia.org/wiki/File:Menkaure%27s_Gash_%2848393402126%29.jpg) | CC BY 2.0 |
| `photos/later-boat.jpg` | [Matthäus Wander, cropped](https://commons.wikimedia.org/wiki/File:GEM_Khufus_Boat_front_2025.jpg) | CC0 |
| `photos/nile-flood.jpg` | [Bonfils, Library of Congress, cropped](https://commons.wikimedia.org/wiki/File:Egypt._Village_and_pyramids_during_the_flood-time._ca._189-_LCCN2001705532.jpg) | Public domain |
| `photos/king-khufu.jpg` | [Djehouty, cropped](https://commons.wikimedia.org/wiki/File:%C3%84gyptisches_Museum_Kairo_2019-11-09_Cheops_01.jpg) | CC BY-SA 4.0 |
| `photos/king-khafre.jpg` | [Olaf Tausch, cropped](https://commons.wikimedia.org/wiki/File:Kairo_Museum_Sitzstatue_Chephren_02.jpg) | CC BY 3.0 |
| `photos/king-menkaure.jpg` | [Miguel Hermoso Cuesta, cropped](https://commons.wikimedia.org/wiki/File:Menkaura_y_Khamerernebti_01.jpg) | CC BY-SA 4.0 |
| `static/assets/three-r128.min.js` | three.js r128 | MIT |
| `static/assets/fonts/figtree-*` | Figtree v9 | SIL Open Font License 1.1 |
| `static/assets/fonts/gabarito-*` | Gabarito v9 | SIL Open Font License 1.1 |
