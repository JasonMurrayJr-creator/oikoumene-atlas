# Oikoumene: A Historical Atlas of the Christian World

An open, citable digital humanities atlas of the Christian world. Its first part maps the bishops and episcopal sees recorded in the surviving subscription lists of early Christian councils and synods. The homepage section "Beyond the Councils" sets out the research roadmap.

- **Author:** Jason Murray, University of Notre Dame
- **Live site:** https://jasonmurrayjr-creator.github.io/oikoumene-atlas/
- **Repository:** https://github.com/JasonMurrayjr-Creator/oikoumene-atlas

## Folder Structure

```text
oikoumene-atlas/
├── index.html                           # Scroll homepage: the journey from Nicaea (325) to Nicaea II (787), the map index, data and citation
├── nicaea-325.html                      # First Council of Nicaea (AD 325), 206 sees (self-contained)
├── constantinople-381.html              # First Council of Constantinople (AD 381), 147 sees (self-contained)
├── dadisho-424.html                     # Synod of Mar Dadishoʿ (AD 424), 50 sites (self-contained)
├── ephesus-431.html                     # Council of Ephesus (AD 431), both assemblies, 269 sees (self-contained)
├── chalcedon-451.html                   # Council of Chalcedon (AD 451), 475 sees (self-contained)
├── constantinople-553.html              # Second Council of Constantinople (AD 553), 164 sees (self-contained)
├── constantinople-681.html              # Third Council of Constantinople (AD 680-681), 166 sees (self-contained)
├── nicaea-787.html                      # Second Council of Nicaea (AD 787), 292 sees (self-contained)
├── assets/
│   ├── atlas-data.js                    # Coastline and see positions for the homepage journey, generated from data/
│   ├── mobile-maps.css / mobile-maps.js # Phone layout for the map pages (same data, compact controls)
│   ├── lenis.min.js                     # Lenis 1.3.11 smooth scrolling (MIT licence)
│   └── lenis.css
├── data/
│   ├── nicaea_325_sees.geojson          # Open GeoJSON dataset for Nicaea (206 features)
│   ├── constantinople_381_sees.geojson  # Open GeoJSON dataset for Constantinople I (147 features)
│   ├── synod_of_dadisho_424_sees.geojson # Open GeoJSON dataset for Dadishoʿ (50 features)
│   ├── ephesus_431_sees.geojson         # Open GeoJSON dataset for Ephesus (269 features)
│   ├── chalcedon_451_sees.geojson       # Open GeoJSON dataset for Chalcedon (475 features)
│   ├── constantinople_553_sees.geojson  # Open GeoJSON dataset for Constantinople II (164 features)
│   ├── constantinople_681_sees.geojson  # Open GeoJSON dataset for Constantinople III (166 features)
│   └── nicaea_787_sees.geojson          # Open GeoJSON dataset for Nicaea II (292 features)
└── README.md                            # Project overview
```

Each map page is self-contained (its basemap and dataset are embedded in the page). The homepage reads its map from `assets/atlas-data.js`, so keep the `assets/` folder next to `index.html`. Fonts load from Google Fonts; without them the pages fall back to system fonts.

## The Homepage

The homepage is a scroll-driven journey. As you scroll, a pinned map travels through the eight assemblies in order (325, 381, 424, 431, 451, 553, 680-681, 787): the route draws itself from one meeting place to the next, the year counts forward, and each council's sees appear on the map, spreading outward from where the bishops met, drawn by confidence tier. It ends on all eight lists together, then leads into the map index, the GeoJSON downloads and the citation. Visitors who have reduced motion switched on get a still map with no camera movement.

## Publishing Updates

The site is served by GitHub Pages from the `main` branch of `oikoumene-atlas`, folder `/ (root)`. To update it in the browser, open the repository, choose **Add file → Upload files**, drag in the changed files and folders (keeping `assets/` and `data/` as folders), and commit to `main`. Pages redeploys within a minute or two.

## Theological Parties Layer

Every council map after Nicaea except the Synod of Dadishoʿ has a **Theological Parties** switch in the layer controls. It is off by default. When on, it recolours the sees by party and swaps the legend; clicking a see shows the party, whether the assignment is *Documented* (an individual source) or *Group-level*, and the source behind it. Sees with no recorded individual stance are left unassigned rather than guessed. The same fields (`party`, `party_certainty`, `party_basis`) are in each GeoJSON file, and each file's `metadata` states its sources and what was not checked.

### Sources for Ephesus (431) and Chalcedon (451)

- **Ephesus (431):** R. Price and T. Graumann, *The Council of Ephesus of 431: Documents and Proceedings* (Translated Texts for Historians 72, Liverpool 2020). Each bishop is placed by the lists he appears in, read through the translators' index of bishops and Appendix 1. Bishops who signed the protest of 21 June and later appear in Cyril's lists are shown as having changed sides. Three bishops listed on both sides, and Rabbula of Edessa, whose presence the translators doubt, are flagged.
- **Chalcedon (451):** R. Price and M. Gaddis, *The Acts of the Council of Chalcedon* (Translated Texts for Historians 45, Liverpool 2005). The map takes the signatures to the Definition (session VI), Dionysius Exiguus' Latin list, the attendance list of session I, and the absent bishops named by their metropolitans (VI.9 nos 342-450), read through the translators' index of bishops and Appendix 2. Party colours follow the Acts: the presidents of 449 (I.1068), the crossings in session I (I.282-98), attendance at Ephesus II (I.78, 884, 1067), and the Egyptian bishops of session IV.
### Sources for Constantinople II (553), Constantinople III (680-681) and Nicaea II (787)

- **Lists:** the subscriptions to the sentence of session VIII of 553 (ed. J. Straub, ACO IV.1, 1971, pp. 220-231); the subscriptions to the definition of session XVIII of 681 (ed. R. Riedinger, ACO ser. 2 II.2, 1992, pp. 778-797); and the subscriptions to the horos of session VII of 787, numbered as in E. Lamberz, ACO ser. 2 III.3 (2016), with the Latin version (Mansi XIII, cols. 379-398) as a variant.
- **Checking:** these three maps start from the open transcription and placements in I. Lazaridis' *ecumenical-councils* dataset (github.com/iosiflazaridis/ecumenical-councils), then checked line by line. 553 against R. Price, *The Acts of the Council of Constantinople of 553* (TTH 51, Liverpool 2009), Appendix II, which adds Firmus of Tipasa and Phocas of Stobi (in the attendance list but missing from the subscriptions), identifies Sebaste in Palestine I and Dionysopolis in Phrygia, and marks the bishops who signed but were not in the attendance list. 681 against the Greek and Latin of Riedinger's edition. 787 against R. Price, *The Acts of the Second Council of Nicaea (787)* (TTH 68, Liverpool 2018), which corrects four sees and identifies eleven that the Latin list leaves unclear. Each see cites the page it was checked on.
- **Party layers:** 553 marks the patriarchs and those signing for Jerusalem, Theodore Askidas, and the sees of Illyricum and Africa that took part while Pope Vigilius stayed away. 680-681 marks the Roman legation and the patriarchs, and adds Macarius of Antioch, deposed as a monothelete, who did not sign. 787 marks Tarasius, the papal legates, the monks for the eastern patriarchs, and the eleven former iconoclast bishops received back in sessions I-III (Price, TTH 68, pp. 94-5, 197-8, 209). Two of them, Theodosius of Amorium and Leo of Carpathos, were present at session VII but are not in its subscription list; they are mapped from the attendance list.
- **Regions:** from 553 on, the colour key is labelled by region (the late Roman dioceses) rather than as a civil diocese of that year, and the 4th-century limes layer is off by default.
- Locations come from the Pleiades Gazetteer and the Barrington Atlas. Sees that could not be located are placed at the centre of their province and marked Tier C.

## Adding Future Councils

To add a new council map later:

1. Place the new self-contained `<council-year>.html` file in the root folder and its `.geojson` file in `data/`.
2. Add a matching link in the `<nav class="site-nav">` bar across the map pages.
3. On `index.html`, add the council to the `COUNCILS` list in the script at the bottom, and regenerate `assets/atlas-data.js` so the journey includes its sees.
4. Commit and push. GitHub Pages redeploys within a minute or two.

## How to Cite

> Murray, Jason. *Oikoumene: A Historical Atlas of the Christian World*. University of Notre Dame, 2026. https://jasonmurrayjr-creator.github.io/oikoumene-atlas/.
