# Oikoumene: A Historical Atlas of the Christian World

An open, citable digital humanities atlas of the Christian world. Its first part maps the bishops and episcopal sees recorded in the surviving subscription lists of early Christian councils and synods. The homepage section "Beyond the Councils" sets out the research roadmap.

- **Author:** Jason Murray, University of Notre Dame
- **Live site:** https://jasonmurrayjr-creator.github.io/oikoumene-atlas/
- **Repository:** https://github.com/JasonMurrayjr-Creator/oikoumene-atlas

## How the Repository Is Laid Out

| Folder | What it holds |
|---|---|
| `app/` | The source of the site: the home page, the map of the saints and the council pages. `app/README.md` explains how it works and how to add to it |
| `built/` and the `.html` files at the top | What visitors load. The rebuilt pages are written here from `app/`; do not edit them by hand |
| `data/` | Every council's list as GeoJSON, one file each, with the same corrections as the maps. `data/README.md` explains the fields. `data/uncorrected/` keeps the lists as first transcribed |
| `archive/first-site/` | The first version of the site, whole and unchanged: https://jasonmurrayjr-creator.github.io/oikoumene-atlas/archive/first-site/ |

## Publishing Updates

GitHub Pages serves the `main` branch, folder `/ (root)`. After a change in `app/`, run these in that folder and commit the result to `main`:

```text
npm ci
npm test
npm run build
node scripts/publish.mjs
```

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

1. Place the new self-contained `<council-year>.html` file in the root folder and its `.geojson` file in `data/uncorrected/`.
2. Add a matching link in the `<nav class="site-nav">` bar across the map pages.
3. On `index.html`, add the council to the `COUNCILS` list in the script at the bottom, and regenerate `assets/atlas-data.js` so the journey includes its sees.
4. Commit and push. GitHub Pages redeploys within a minute or two.

## How to Cite

> Murray, Jason. *Oikoumene: A Historical Atlas of the Christian World*. Independent digital humanities research project, 2026. https://jasonmurrayjr-creator.github.io/oikoumene-atlas/.
