# Oikoumene app

The unified map and two companion pages, built with React, TypeScript, Vite and MapLibre. They sit beside the live site and change none of its files.

- `atlas.html`: one map with the Palamite councils of 1341 to 1368, the people around Gregory Palamas, his journeys and a timeline
- `constantinople-1351.html`: the Palamite councils of 1341 and 1351
- `palamas-death-date.html`: the dispute over the year Gregory Palamas died

## Run it

Needs Node 24.

    npm ci
    npm run dev       # work on the pages
    npm test          # check the data
    npm run build     # check types and write dist/

To walk through the map in a real browser at several sizes, with and without WebGL, start the preview server as below and run `node tests/atlas-check.mjs`.

To compare the council page with the live one, run `npm run build`, then `npm run preview -- --port 4173`, then `node tests/compare-live.mjs` in a second terminal.

## Where things are

| Folder | Contents |
| --- | --- |
| `data/attestations` | All 36 council files (4,370 records) converted from `../data`. Do not edit by hand. |
| `data/councils` | How a council page is shown: filters, colours, views |
| `data/*.json` | People, sources, relationships, claims and disputes |
| `data/palamas` | Stays, relationship claims and councils for the map, each with its source and page. `route.json` lists the stays drawn as the journey. |
| `data/palamas/works.json` | Everything Palamas wrote that can be dated, with recipients. `work-claims.json` holds the date of each, its page and where scholars differ |
| `data/attestations/palamite` | Names from the Tomoi of 1347 (four lists) and 1368. `later` marks a name added after the council |
| `data/places.json` | Coordinates, how certain they are (A, B, C) and where they come from |
| `scripts/make_relief.py` | Paints the relief in `src/relief` and cuts the coastlines |
| `scripts/normalize.py` | Converts `../data`, then rebuilds every original file and compares it byte for byte |
| `src/schema.ts` | The rules the data must pass |

To convert again after a change in `../data`: `python3 scripts/normalize.py ../data data/attestations`. It also writes `report.json`, which is not kept.

## Rules the data checks enforce

A claim needs evidence. A source that was not opened directly must name the work it is cited through. A disputed date keeps all its alternatives, and only one can be preferred.

"Next event" steps through the councils and each move Palamas made. Playback (`src/playback.ts`) runs at three speeds. Normal is one month a second, and it holds each of Palamas's stays long enough to read the card beside it. Palamas always travels: his route draws itself behind him, and a jump in time sends him gliding to the new place. `node tests/travel-check.mjs` follows him frame by frame and fails if he leaps. The road only joins known places; no source records the way between them.

The dates of the writings come from Sinkewicz's inventory of 2002, compared with Russell 2020, Meyendorff 1964, Sinkewicz 1988 and Veniamin. A range stays a range on the timeline. Letters run as lines to the reader's city or see while they may have been written.

Every record on the map is `under_review`. A place without a known location stays in the data and off the map. The entry into Thessalonica is disputed: the journey uses autumn 1350, and Rigo's dates and Russell's date for Lemnos are kept beside it, each under its own name.

## Credits

Elevation: Terrain Tiles on AWS (Mapzen and its data providers, https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Coasts, lakes and rivers: Natural Earth, public domain.

Library PDFs never go in this repository.
