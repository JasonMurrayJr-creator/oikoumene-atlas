#!/usr/bin/env python3
"""Trial conversion of the 36 council GeoJSON files (Phase 1C.1).

usage: normalize.py <atlas data dir> <output dir>

Writes one canonical file per council, places.json and report.json, then rebuilds
every original file from the canonical data alone and compares it byte for byte.
Fails if any source field has no mapping.
"""
import collections, json, pathlib, re, sys

PLEIADES = "https://pleiades.stoa.org/places/"
PLACEHOLDERS = {"", "—", "No variant recorded"}

# source field -> path in the canonical record. Year-suffixed fields are handled below.
COMMON = {
    "id": "id",
    "list_number": "list.number",
    "syriac_list_number": "list.syriac_number",
    "ghc_number": "list.ghc_number",
    "honigmann_number": "list.honigmann_number",
    "name_english": "person.name",
    "bishop_name_english": "person.name",
    "bishop_name_en": "person.name",
    "name_original": "person.name_original",
    "bishop_name_original": "person.name_original",
    "bishop_name_syr": "person.name_syriac",
    "delegate_count": "delegate_count",
    "rank": "rank",
    "council_role": "council_role",
    "category": "record_category",
    "doctrinal_status": "stance.doctrinal_status",
    "allegiance": "stance.allegiance",
    "party": "stance.party",
    "party_certainty": "stance.certainty",
    "party_basis": "stance.basis",
    "eusebian_party": "flags.eusebian_party",
    "named_in_cth_16_1_3": "flags.named_in_cth_16_1_3",
    "see_under_roman_jurisdiction": "flags.see_under_roman_jurisdiction",
    "roman_legation": "flags.roman_legation",
    "roman_delegation": "flags.roman_delegation",
    "legate_of_rome_or_the_east": "flags.legate_of_rome_or_the_east",
    "contested_or_dual_claim": "dispute.note",
    "overlapping_claim_group": "dispute.group",
    "dual_claim_type": "dispute.type",
    "see": "see.name",
    "ancient_see": "see.name",
    "see_name": "see.name",
    "see_name_syr": "see.name_syriac",
    "see_variants": "see.variants",
    "province_or_country": "see.province",
    "ecclesiastical_province": "see.province",
    "province_note": "see.province_note",
    "region": "see.region",
    "region_macro": "see.region_macro",
    "primary_language": "primary_language",
    "modern_locality": "location.modern_locality",
    "modern_country": "location.modern_country",
    "country": "location.modern_country",
    "latitude": "location.lat",
    "longitude": "location.lon",
    "latitude_wgs84": "location.lat",
    "longitude_wgs84": "location.lon",
    "pleiades_id": "location.pleiades_id",
    "pleiades_uri": "location.pleiades_uri",
    "barrington_ref": "location.barrington_ref",
    "confidence_tier": "location.tier_label",
    "confidence_code": "location.tier",
    "alternative_localizations": "location.alternatives",
    "sources": "sources.text",
    "source_citation": "sources.text",
    "references": "sources.references",
    "notes": "notes",
}
YEAR_FIELDS = {"roman_province": "see.province", "civil_diocese": "see.civil_diocese"}


def target(field):
    if field in COMMON:
        return COMMON[field]
    m = re.fullmatch(r"(roman_province|civil_diocese)_(\d{3,4})", field)
    if m:
        return YEAR_FIELDS[m.group(1)]
    raise KeyError(f"unmapped source field: {field}")


def put(rec, path, value):
    *head, last = path.split(".")
    for h in head:
        rec = rec.setdefault(h, {})
    rec[last] = value


def get(rec, path):
    for part in path.split("."):
        if not isinstance(rec, dict) or part not in rec:
            return None
        rec = rec[part]
    return rec


def forward(props):
    rec, legacy = {}, {}
    for field, value in props.items():
        path = target(field)
        if path == "location.pleiades_uri":
            pid = props.get("pleiades_id")
            if value != (PLEIADES + pid if pid else None):
                legacy[field] = value          # empty string, not a real address
            continue
        if isinstance(value, str) and value in PLACEHOLDERS:
            legacy[field] = value              # keep the original way of saying "nothing"
            value = None
        put(rec, path, value)
    label = rec["location"]["tier_label"]
    rec["location"]["tier"] = label[5]
    if legacy:
        rec["legacy_blanks"] = legacy
    return rec


def backward(rec, fields):
    out, legacy = {}, rec.get("legacy_blanks", {})
    for field in fields:
        if field in legacy:
            out[field] = legacy[field]
        elif field == "pleiades_uri":
            pid = rec["location"]["pleiades_id"]
            out[field] = PLEIADES + pid if pid else None
        else:
            out[field] = get(rec, target(field))
    return out


def dump(data, fmt):
    return json.dumps(data, ensure_ascii=False, indent=fmt["indent"]) + fmt["end"]


def main(src, dst):
    src, dst = pathlib.Path(src), pathlib.Path(dst)
    (dst / "councils").mkdir(parents=True, exist_ok=True)
    places, report = {}, {"files": [], "records": 0}
    for f in sorted(src.glob("*.geojson")):
        raw = f.read_text(encoding="utf-8")
        data = json.loads(raw)
        fmt = next(({"indent": i, "end": e} for i in (1, 2) for e in ("", "\n")
                    if dump(data, {"indent": i, "end": e}) == raw), None)
        if fmt is None:
            raise SystemExit(f"{f.name}: cannot reproduce the file format")
        fields = list(data["features"][0]["properties"])
        records = []
        for feat in data["features"]:
            p = feat["properties"]
            if list(p) != fields or feat["id"] != p["id"]:
                raise SystemExit(f"{f.name} {p['id']}: irregular record")
            rec = forward(p)
            loc = rec["location"]
            if feat["geometry"] != {"type": "Point", "coordinates": [loc["lon"], loc["lat"]]}:
                raise SystemExit(f"{f.name} {p['id']}: geometry differs from latitude/longitude")
            pid = loc.get("pleiades_id")
            # Same Pleiades ID = same place. Without one, never merge: one place per record.
            key = f"pleiades:{pid}" if pid else f"local:{p['id']}"
            rec["place"] = key
            place = places.setdefault(key, {"pleiades_id": pid, "attested_as": [], "records": []})
            if rec["see"]["name"] not in place["attested_as"]:
                place["attested_as"].append(rec["see"]["name"])
            place["records"].append(p["id"])
            records.append(rec)
        years = sorted({m.group(1) for k in fields if (m := re.search(r"_(\d{3,4})$", k))
                        and k.startswith(("roman_province", "civil_diocese"))})
        doc = {
            "source_file": f.name,
            "province_as_of_year": int(years[0]) if years else None,
            "header": {k: v for k, v in data.items() if k != "features"},
            "original_layout": {"fields": fields, **fmt},
            "records": records,
        }
        text = json.dumps(doc, ensure_ascii=False, indent=1)
        (dst / "councils" / f"{f.stem.removesuffix('_sees')}.json").write_text(text, encoding="utf-8")

        # Rebuild from the written canonical file only.
        c = json.loads(text)
        lay = c["original_layout"]
        feats = [{"type": "Feature", "id": r["id"],
                  "geometry": {"type": "Point", "coordinates": [r["location"]["lon"], r["location"]["lat"]]},
                  "properties": backward(r, lay["fields"])} for r in c["records"]]
        rebuilt = {**c["header"], "features": feats}
        same = dump(rebuilt, lay) == raw
        report["files"].append({"file": f.name, "records": len(records), "byte_identical": same})
        report["records"] += len(records)
    report["places"] = {"total": len(places), "pleiades": sum(k.startswith("pleiades:") for k in places)}
    (dst / "places.json").write_text(json.dumps(places, ensure_ascii=False, indent=1), encoding="utf-8")
    (dst / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    bad = [x["file"] for x in report["files"] if not x["byte_identical"]]
    print(f"{len(report['files'])} files, {report['records']} records, "
          f"{len(report['files']) - len(bad)} rebuilt byte-identical, places {report['places']}")
    if bad:
        raise SystemExit("not identical: " + ", ".join(bad))


if __name__ == "__main__":
    main(*sys.argv[1:3])
