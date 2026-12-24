# Third-party notices

Atlas Drill's own source code (everything in `src/`, `build.js`, `build-data.js`, `template.html`, the tests and the workflows) is © 2026 Renato Teixeira and released under the **MIT License** (see [LICENSE](LICENSE)).

**The MIT license covers Renato's code only.** The data, flags, fonts and libraries listed below keep their original licenses. They are embedded in the built `atlas-drill.html`, so their notices apply to that file too.

## Data

| Package | What it is used for | License |
|---|---|---|
| [world-countries](https://github.com/mledoze/countries) 5.1.0 (Mohammed Le Doze) | Country list, names, translations, capitals, borders, coordinates | **ODbL 1.0**, [opendatacommons.org/licenses/odbl/1.0](https://opendatacommons.org/licenses/odbl/1.0/) |
| [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 (Mike Bostock), a TopoJSON repackaging of [Natural Earth](https://www.naturalearthdata.com/) | Country shapes on the map | Package: ISC. Natural Earth data: public domain |
| [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) 1.6.20 (catamphetamine) | Flag images | MIT |
| CIA World Factbook, "People and Society: Religions", through the archive [factbook/factbook.json](https://github.com/factbook/factbook.json) (commit `144d6977`) | Dominant religions of each country (`religions.json`, Religion Expansion) | Public domain (work of the United States government) |
| United Nations, World Population Prospects 2024, through the copy [datasets/world-population-prospects](https://github.com/datasets/world-population-prospects) (commit `ac1b6168`) | Population of each country in 2025 (`populations.json`: Population Expansion and Explore) | **CC BY 3.0 IGO**, [creativecommons.org/licenses/by/3.0/igo](https://creativecommons.org/licenses/by/3.0/igo/) |

**Attribution required by the ODbL:** *Contains information from the "countries" database by Mohammed Le Doze (mledoze/countries), made available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1.0/).* The country data embedded in `atlas-drill.html` (names, aliases, capitals, neighbours, Portuguese translations) is derived from that database and stays under the ODbL: if you publish a modified version of that data, you must credit the source, offer the derived database under the ODbL and keep it open. The ODbL does not apply to the flag images (see the note in the `world-countries` README) or to the program code.

The World Factbook was discontinued in February 2026; `religions.json` keeps its original wording and year for each country. Where that source was missing, unclear or doubtful (31 countries), the entry also names the second source it was checked against, such as Pew Research Center, national censuses or the US Department of State. Only facts were taken from those sources, not text. The figures are estimates, and their use here does not imply endorsement by the CIA or any other source.

**Attribution required by CC BY 3.0 IGO:** *United Nations, Department of Economic and Social Affairs, Population Division (2024). [World Population Prospects 2024](https://population.un.org/wpp/), Online Edition. © United Nations, made available under the [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/) license.* Changes made: `populations.json` keeps only the 2025 value (medium projection) of the 197 countries in the app, as whole numbers. The app rounds these values to up to 3 significant digits when it shows them, so what you see is approximate. Their use here does not imply endorsement by the United Nations.

Natural Earth asks for no attribution, but its work deserves a mention: "Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com."

## Libraries bundled into the app

All of them are by Mike Bostock and contributors.

| Package | License |
|---|---|
| d3-selection, d3-zoom, d3-transition, d3-drag, d3-dispatch, d3-interpolate, d3-color, d3-timer | ISC |
| d3-ease | BSD-3-Clause (includes Robert Penner's easing equations, © 2001) |

`d3-geo` and `topojson-client` (ISC) are used at build time only, to project the map; their code is not in the final file.

ISC License (as used by the packages above): *Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies. The software is provided "as is" and the author disclaims all warranties with regard to this software.* The full text ships with each package in `node_modules/<package>/LICENSE`.

## Fonts (embedded in the HTML as base64 woff2, latin subset)

| Font | Package | Copyright | License |
|---|---|---|---|
| Barlow Condensed 500, 600, 700 | `@fontsource/barlow-condensed` | © 2017 The Barlow Project Authors | SIL Open Font License 1.1 |
| Public Sans 400, 500, 600, 700 | `@fontsource/public-sans` | © 2015 The Public Sans Project Authors | SIL Open Font License 1.1 |
| JetBrains Mono 500 | `@fontsource/jetbrains-mono` | © 2020 The JetBrains Mono Project Authors | SIL Open Font License 1.1 |

The SIL OFL 1.1 allows the fonts to be embedded and redistributed with software. The license text is available at <https://openfontlicense.org> and in each package's `LICENSE` file.

## Build and test tools (not distributed)

`esbuild` (MIT), `@resvg/resvg-js` (MPL-2.0, renders the 180×180 touch icon), `playwright` (Apache-2.0). They run on the developer's machine only; none of their code is part of `atlas-drill.html`.
