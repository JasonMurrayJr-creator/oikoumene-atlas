# Oikoumene app (Phase A sample)

Two sample pages built with React, TypeScript, Vite and MapLibre. They sit beside the live site and change none of its files.

- `constantinople-1351.html`: the Palamite councils of 1341 and 1351
- `palamas-death-date.html`: the dispute over the year Gregory Palamas died

## Run it

Needs Node 24.

    npm ci
    npm run dev       # work on the pages
    npm test          # check the data
    npm run build     # check types and write dist/

To compare the council page with the live one, run `npm run build`, then `npm run preview -- --port 4173`, then `node tests/compare-live.mjs` in a second terminal.

## Where things are

| Folder | Contents |
| --- | --- |
| `data/attestations` | All 36 council files (4,370 records) converted from `../data`. Do not edit by hand. |
| `data/councils` | How a council page is shown: filters, colours, views |
| `data/*.json` | People, sources, relationships, claims and disputes |
| `scripts/normalize.py` | Converts `../data`, then rebuilds every original file and compares it byte for byte |
| `src/schema.ts` | The rules the data must pass |

To convert again after a change in `../data`: `python3 scripts/normalize.py ../data data/attestations`. It also writes `report.json`, which is not kept.

## Rules the data checks enforce

A claim needs evidence. A source that was not opened directly must name the work it is cited through. A disputed date keeps all its alternatives, and only one can be preferred.

Library PDFs never go in this repository.
