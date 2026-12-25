# The council lists

Each `*_sees.geojson` file holds one council. The files are written from the same records and corrections as the maps (`app/scripts/make_downloads.py`), so a download and its map agree. Do not edit them by hand.

- `uncorrected/` keeps the lists as they were first transcribed, before any correction. Use them only to see what was changed.
- `*_acts.json` holds the step-by-step acts of Ephesus (431), Chalcedon (451) and the Lateran (649).
- Every correction, with its reason, source and page, is in [`app/data/attestations/corrections.json`](../app/data/attestations/corrections.json).

## What an entry is

One feature is one entry in a list: a name, usually with a see. It is not a count of different bishops or towns. Some names stand twice in the same list (nine pairs in 879–80), a see can send two people, and a bishop who came to two councils is in both files. Some entries are not bishops, such as legates, abbots, cardinals and the vacant see in the list of 484.

Names whose see has no known place are in `metadata.unmapped_entries`. An entry whose see is still unsettled has `geometry: null`.

Most lists have not been checked by a specialist. `metadata.primary_textual_basis` says which edition each one follows and what was not checked.

## Fields

The names differ a little from file to file.

| Field | Meaning |
|---|---|
| `id` | The entry's permanent name in the atlas |
| `list_number` | Its number in the edition followed |
| `name_english`, `name_original` | The person's name, and as written in the source language where recorded |
| `rank`, `council_role` | Office, and what the person did at the council |
| `see`, `see_variants` | The see, and other spellings in the lists |
| `province_or_country`, `roman_province_<year>`, `civil_diocese_<year>`, `region` | Province and wider region |
| `latitude`, `longitude` | WGS 84 |
| `confidence_tier` | A: a known site. B: the district is known, or the identification is probable. C: uncertain, disputed, or placed at a regional point |
| `pleiades_id`, `barrington_ref` | The place in Pleiades and in the Barrington Atlas |
| `contested_or_dual_claim` | Doubt over which see or person is meant |
| `party`, `party_certainty`, `party_basis` | Where the person stood, whether that rests on the person's own act (Documented) or on the group (Group-level), and why |
| `sources`, `notes` | Edition and page, and remarks |
| `correction` | Only on corrected entries: what was wrong, with the source |
