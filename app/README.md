# Oikoumene app

The home page, the unified map and the council pages, built with React, TypeScript, Vite and MapLibre. Together they are the live site.

- `index.html`: the home page, with all 63 councils on one line of time, the three saints, how sure the places are, and the data
- `nicaea-325.html` and 62 more, one for each council: who took part, where they came from and how sure the place is. All 63 share one design
- `ephesus-431-acts.html`, `chalcedon-451-acts.html` and `lateran-649-acts.html`: the acts of these three councils, step by step
- `patriarchates.html`: the towns with Christians on record from the first community to 787, and the see each one looked to in a given year. `data/spread/rules.json` holds the rules, turning points and ties, each with its source, `data/spread/early-places.json` the places before 325 and the early Irish churches, and `data/spread/share.json` how large a part of each region was Christian, which sets the strength of the shading. After a change to these or to a council list, run `python3 scripts/make_spread_data.py`. The shading is our drawing: 90 km around a town, and never past the halfway line to the next one
- `atlas.html`: one map across time. It holds three saints so far: St. Maximus the Confessor, with six councils from 636 to 681 and his three exiles; St. Gregory Palamas, with the councils of 1341 to 1368, and St. Athanasius of Alexandria, with fourteen councils from Nicaea in 325 to Alexandria in 362 and his five exiles. A strip of centuries above the timeline leads from one to the other
- `search.html`: all the results of one search, at an address such as `search.html?q=theodoret`. The Search button in the bar opens the same search over any page, and so do `/` and Ctrl+K
- `method.html`: how the atlas is made, every work cited and every correction. Its lists are in `data/site/method.json`, written by `node scripts/make_method_data.mjs`; changes of wording are added by hand to `data/site/changes.json`
- `palamas-death-date.html`: the dispute over the year Gregory Palamas died

## Run it

Needs Node 24.

    npm ci
    npm run dev       # work on the pages
    npm test          # check the data
    npm run build     # check types and write dist/

To walk through the map in a real browser at several sizes, with and without WebGL, start the preview server as below and run `node tests/atlas-check.mjs`. `node tests/athanasius-check.mjs` does the same for St. Athanasius, and fails if he is out of sight at any stop on his road. Run these one at a time: together they slow the browser enough to fail. `node tests/acceptance-check.mjs` walks the sixteen steps of the charter's acceptance test; `docs/acceptance-test.md` records the result.

These need `npm run build`, then `npm run preview -- --port 4173` in a second terminal, and the path of a browser in `CHROME`:

- `node tests/councils-check.mjs` compares each council page with its page on the first site, record by record: every value, colour, filter, region and search. Name councils after it to check only those. It reports differences on three pages, and they are right: the old buttons "Lands taken from the Visigoths" (Orléans 511) and "From the mission in Kent" (Paris 614) found nobody, and a metropolitan of 1590 whose name is not known was called "—".
- `node tests/acts-check.mjs` compares every step of the acts of Ephesus and Chalcedon in the same way. The acts of 649 are new, so the first site has nothing to compare them with; `npm test` checks that their steps, sees and lists agree.
- `node tests/nicaea-check.mjs` does it for Nicaea, then opens it and the home page on a desktop and a phone.

## Where things are

| Folder | Contents |
| --- | --- |
| `data/attestations/councils` | All 63 council files (5,871 records). The first 36 were converted from `../data/uncorrected`: do not edit those by hand. The 22 added in December 2026 were made here from the sources each one names, and so were the five synods of the Church of the East added in January 2027. |
| `data/attestations/corrections.json` | What has been found wrong in those records since, with the reason, source and page. The pages apply it on top of the converted files, and `scripts/make_downloads.py` writes the same result to the public files in `../data` |
| `data/attestations/added-records.json` | Records put into a converted file afterwards, because the list on the first site left them out. Each has its reason, source and page |
| `data/attestations/edition-checks.json` | The lists that have been compared with their printed edition, and what that changed in the names that cannot be placed. It also turns “not yet checked against the edition” into the date of the check |
| `data/councils` | How a council page is shown: filters, colours, views, names on the map |
| `data/site` | What the home page and the line of councils need: `councils.json`, `points.json` and, for the opening scroll, `sides.json`. Written by `node scripts/make_home_data.mjs`; do not edit by hand. `wording.json` is the exception: it holds the words of the home page that have been corrected since the first site, and the script applies it |
| `data/geography/roman-325.json` | Main roads and the frontier, sketched by hand on the old page. They have no source |
| `data/*.json` | People, sources, relationships, claims and disputes |
| `data/palamas` | Stays, relationship claims and councils for the map, each with its source and page. `route.json` lists the stays drawn as the journey. A relationship can have several claims, one for each stretch of time, and every link with Palamas has a `stance`: how the person stood to him then, and after it where that is known. The rings follow it. |
| `data/palamas/works.json` | Everything Palamas wrote that can be dated, with recipients. `work-claims.json` holds the date of each, its page and where scholars differ |
| `data/palamas/council-acts.json` | What each council did: what happened, its decisions, its definitions, and the canons it issued or relied on. The text and its pages are in `council-act-claims.json`. Councils of any century can use the same form. One without definitions or canons must carry a note saying so. An optional `reception` tells how the council was received, in episodes. Each needs an account from both sides, and the page opens there with `#reception` (Chalcedon has one) |
| `data/people.json` | Everyone on the map. `saint` names the calendar or feast in which a person is venerated; the name then carries “St.”, and a check keeps the two together. `portrait` says what a picture rests on. The pictures are in `src/portraits`: `<name>-face.webp`, 176 px square, for the map, and `<name>.webp`, 760 px wide, for the panel. Without `portrait` a person is shown by letters |
| `data/saint-signers.json` | The bishops in the council lists who have been checked and are venerated, with their feasts. The map puts “St.” before their names. The rest of the lists have not been checked one by one |
| `data/palamas/institutions.json`, `ideas.json` | What each panel says, as a list of claims under headings. The claims are in `topic-claims.json`, and the people tied to them in `tie-claims.json`. Each idea also has `guides`: the scholars it follows first (Pino and Torrance), with the work to read. Russell is the main source for history, not for ideas |
| `data/palamas/life.json` | The life of Palamas in chapters, as a list of claims. The text and its pages are in `life-claims.json` |
| `data/athanasius` | The same files for St. Athanasius, kept apart from those of Palamas, with his own people, places, sources and disputes. `exiles.json` holds the exiles and the claims they rest on. Every record is a `candidate`: drafted from the sources and not yet reviewed |
| `data/ecumenical` | What the councils of 381, 431, 451, 553 and 787 decided, and their canons, from Percival's translation (NPNF2-14) |
| `data/western`, `data/persian`, `data/byzantine` | The same for the 52 councils that belong to none of the saints: the Latin councils from 256 to 1870, the synods of the Church of the East from 410 to 775, those of the Armenians in 506 and 607, and the councils of the Christian East from 268 to 1672. Their sources are in `council-sources.json` and their places in `council-places.json` |
| `data/maximus` | The same for St. Maximus the Confessor. Every record is a `candidate`, and he has no idea pages yet. `node tests/maximus-check.mjs` walks through his map. |
| `src/studies` | One file for each saint: which data belongs to them, their words, their years and their view of the map. `src/studies.ts` lists them in order of time. To add a saint, add a data folder, a file here and a line there |
| `data/attestations/palamite` | Names from the Tomoi of 1347 (four lists) and 1368. `later` marks a name added after the council |
| `data/search/same-man.json` | Which entries in different council lists are the same man, where the rule cannot know: what the records state, one name in two spellings, doubtful cases, and entries the rule must keep apart. `people` ties the people on the maps of the saints to their entries |
| `data/places.json` | Coordinates, how certain they are (A, B, C) and where they come from |
| `scripts/make_relief.py` | Paints the relief in `src/relief` (`world` for councils that drew bishops from every continent, `wide` for the whole empire, `relief` for the eastern half, `aegean` close up) and cuts the coastlines |
| `scripts/make_downloads.py` | Writes the GeoJSON files people download, from the converted records and `corrections.json`. `--check` says whether they are up to date, and `npm test` compares them with the pages |
| `scripts/normalize.py` | Converts `../data/uncorrected`, then rebuilds every original file and compares it byte for byte |
| `scripts/check_converted.py` | Compares a fresh conversion with `data/attestations`, and allows only the councils in `added-councils.json` beside it. GitHub runs it on every push |
| `src/schema.ts` | The rules the data must pass |

After a change in `corrections.json`: `python3 scripts/make_downloads.py`, then `node scripts/make_home_data.mjs` and `node scripts/make_method_data.mjs`. To convert again after a change in `../data/uncorrected`, first run `python3 scripts/normalize.py ../data/uncorrected data/attestations`. It also writes `report.json`, which is not kept.

After any change to a council, a city, a person, a work, an idea or a correction, also run `node scripts/make_search_data.mjs`, last of all. It writes what the search reads (`search.json`, `search-texts.json` and `same-man.json` in `data/site`), and `npm test` fails if they are out of date.

## The search of the whole site

`src/search-model.ts` finds and ranks, `src/SearchResults.tsx` shows, and `src/SiteSearch.tsx` is the button and the window in the bar. The data is loaded only when the search is opened. Accents, case and the usual Greek, Latin and English spellings do not matter.

Entries of different councils are joined into one man by `scripts/make_search_data.mjs`. A step from one council to the next is *stated* when a record says so, *probable* when the name and the city are the same and at most 25 years lie between, and *doubtful* up to 45 years, or when another bishop stands between, or the name or city is in doubt. Doubtful entries are never joined: each points to the other with the reason. `chalcedon-451.html#act-…` opens one statement, and `#unplaced-3` one name that cannot be placed. `node tests/search-check.mjs` walks through it in a browser.

## The shared look

`src/look.css` holds what every page has in common: the colours of Midnight and Vellum, the type, the bar at the top, the glass cards, the painted ground and the line of councils. A page adds only its own layout. Gold marks what is chosen or can be pressed. Dots, squares and hollow diamonds always mean a place that is firm, within its district, or uncertain.

## Putting it on the live site

`npm run build`, then `node scripts/publish.mjs`, copies the pages to the top of the repository and what they load to `built/`. GitHub Pages serves the `main` branch from there. The old site stays whole in `archive/first-site`, and the checks compare the new pages with it.

## Adding or changing a council page

1. The records are in `data/attestations/councils/<id>.json`, and `data/councils/<id>.json` says how to show them: the facts, filters, colours, views and names on the map. The filters and colours name fields in the records, so no code changes. `src/council-model.ts` describes every field.
2. Add the council to `data/site/added-councils.json`, run `python3 scripts/make_downloads.py` and `node scripts/make_home_data.mjs`, then run `node scripts/make_council_pages.mjs`, which writes the HTML files. A council that met where no bishop on the map had his see has `seat` in place of `host`. The build, the home page and the line of councils pick it up from there. Run `node scripts/make_search_data.mjs` last.
3. A mistake in one record is corrected in `data/attestations/corrections.json`. A wording used in many records, such as the name of a modern country, is settled in `data/attestations/wording-rules.json`. The pages and the downloads follow both.
4. What a council decided goes in `council-acts.json` and `council-act-claims.json`, in `data/ecumenical`, `data/western`, `data/persian` or `data/byzantine`, or in the folder of the saint it belongs to. `story` in the council's file points to it. A council without one says on its page that its decisions are not written up yet.
5. The three pages of acts read `../data/<id>_acts.json`. Their wording for the key and the notes is in `data/acts/<id>.json`, which also chooses what stands beside the map: `seating` for the nave of Chalcedon, `accused` for the men on trial in 649, and otherwise the two councils of Ephesus.

## City pages

A city's words are in `data/cities/<id>.json`: one entry for each council, with the record it rests on, whether the bishop took part, sent someone, opposed the council or stayed away, and any other records it covers (`with`). `places` are the city's place ids, `also` adds single records filed under another place, and `skip` leaves a wrong record out and says why. `same` and `maybe` mark a man already listed, and `none` a person who was not the bishop. Where the councils met is in `data/city-places.json`. Run `node scripts/make_city_data.mjs` after a change: it writes the data, the HTML pages and the list on `cities.html`, and notes every gap of 80 years or more by itself (`gapNotes` adds a sentence). A record without an entry of its own gets its words from `data/council-words.json`, which says what each part in each council amounts to; `more` in the city file adds to them for a single record or replaces them, and a bishop with the same name as one up to 30 years before is marked as perhaps the same man. So a new council needs one line for each kind of part there, and not one for each city. The script stops and names the missing line if there is none.

## Rules the data checks enforce

A claim needs evidence. A source that was not opened directly must name the work it is cited through. A disputed date keeps all its alternatives, and only one can be preferred.

An institution stands at a place but is never the same record as the place: Thessalonica the city, its see and the patriarchate are separate. An idea has no place. Everything a panel says about either is a claim with a page.

A place known only as a region, such as his hiding places in the desert, has a `region` with a centre and a radius in place of coordinates. The map draws a dashed circle there and never a point. The circles are drawn by eye.

`data/saint-links.json` holds what ties two saints to each other, such as a quotation or a shared argument. Each card names two saints, its statements (in `saint-link-claims.json`) and the ideas it touches, and the map shows it in the panels of both saints and of those ideas. Any two saints with a study can be linked.

Whether a council or a person stands for or against is always said of one saint, so each study has its own list of councils and its own stances.

## Links

The address always names what is on the screen, for example `atlas.html#person-akindynos--at-1344-50--off-ally`. The first part is the subject (`person-`, `council-`, `work-`, `see-`, `institution-`, `idea-` or `map`). Later parts are the year, `controversy` for the shorter timeline, the layers that are off, and the position of the map. A link to St. Athanasius carries `--athanasius` after the subject; one without a name leads to Palamas, so links shared before there were two saints still work. Only letters, digits and hyphens are used. Do not rename an id once it is published, or its links break. `src/address.ts` reads and writes them. If the page is shown inside another page, `<meta name="atlas-address" content="…">` gives the address that "Copy link" should use.

## The saint network card

On a wide screen a press on "Saint network" folds the card on the left down to its heading, and the timeline takes the free width. The browser remembers the choice for all three saints. On a phone the Layers button opens and closes the card.

## The card of the moment

The card that says where the saint is (`src/EventCard.tsx`) can be dragged anywhere above the timeline, with a mouse, a finger, or the arrow keys on its six dots. On a phone too short for that, it may stand over the timeline. One button makes it smaller with every word kept, and another, shown once it has been moved, puts it back. The browser remembers place and size for all three saints. When the saint would arrive under a card that has been moved, the map shifts to show him. `node tests/card-check.mjs` checks all this at four sizes.

## Councils by date

A council and the cities of its bishops come onto the map shortly before it meets and fade some while after (`src/meetings.ts`). With all years shown there are none. A switch in the layers sets one by hand, which a link keeps as `on-` or `off-` and its name; "By date" gives them all back to the timeline. The council or see that is open is always drawn.

## Playback

"Next event" steps through the councils and each move Palamas made. Playback (`src/playback.ts`) runs at three speeds. Normal is one month a second for Palamas and five months a second for Athanasius, whose life is longer and less closely dated, and it holds each of Palamas's stays long enough to read the card beside it. Palamas always travels: his route draws itself behind him, and a jump in time sends him gliding to the new place. `node tests/travel-check.mjs` follows him frame by frame and fails if he leaps. The road only joins known places; no source records the way between them.

The dates of the writings come from Sinkewicz's inventory of 2002, compared with Russell 2020, Meyendorff 1964, Sinkewicz 1988 and Veniamin. A date that rests on one scholar's judgement is marked `inferred`. Homilies 6, 19 and 40 are left out because only a latest date is known for them. A range stays a range on the timeline. Letters run as lines to the reader's city or see while they may have been written.

Every Palamas record on the map is `under_review`. A place without a known location stays in the data and off the map. The arrival on Athos is disputed: the journey uses Russell's March 1320, with 1314 and 1316 kept beside it. The entry into Thessalonica is disputed: the journey uses autumn 1350, and Rigo's dates and Russell's date for Lemnos are kept beside it, each under its own name.

## Credits

Elevation: Terrain Tiles on AWS (Mapzen and its data providers, https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Coasts, lakes and rivers: Natural Earth, public domain.

Library PDFs never go in this repository.

## The scrolling opening and the logo

`src/Journey.tsx` is the opening of the home page. Everything on its stage follows from one number, how far the reader has scrolled. The opening and Nicaea run from 0 to 1, with their times in `AT`. The six stops after them are in `src/stops.ts`, where each has its part of the map, its names and its roads. `src/camera.ts` moves the view over the painted ground. Instrument Serif (`--display`) is for the name and for large titles only.

`scripts/make_logo.py` draws the logo, the halo and dot, in `src/brand` from the letters of that font: with the subtitle for the home page, the name alone for the bar on every page, the symbol alone, and the picture for the browser tab.
