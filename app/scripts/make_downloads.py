#!/usr/bin/env python3
"""Writes the public GeoJSON files in ../data from the same records and corrections the pages use.

usage: python3 scripts/make_downloads.py          (from the app folder)
       python3 scripts/make_downloads.py --check  (writes nothing, fails if a file is out of date)

The lists as they were before any correction are in ../data/uncorrected, which normalize.py converts.
"""
import collections, json, pathlib, re, sys

from normalize import backward, dump

APP = pathlib.Path(__file__).resolve().parent.parent
DATA = APP / "data"
read = lambda path: json.loads(path.read_text(encoding="utf-8"))


def merge(record, changes):
    """The same rule as src/corrections.ts: nested fields are merged, everything else is replaced."""
    out = dict(record)
    for key, value in changes.items():
        out[key] = merge(out[key], value) if isinstance(value, dict) and isinstance(out.get(key), dict) else value
    return out


RULES = read(DATA / "attestations" / "wording-rules.json")


def reworded(text, rule="phrases"):
    for was, now in RULES[rule].items():
        text = text.replace(was, now)
    return text


def in_one_wording(record):
    """The same rule as inOneWording in src/corrections.ts."""
    at, sources = record["location"], record["sources"]
    record = {**record, "location": {**at, "modern_country": RULES["countries"].get(at["modern_country"], at["modern_country"])}}
    if record.get("notes"):
        record["notes"] = reworded(record["notes"], "notes")
    if (record.get("dispute") or {}).get("note"):
        record["dispute"] = {**record["dispute"], "note": reworded(record["dispute"]["note"], "notes")}
    return {**record, "sources": {**sources, "text": reworded(sources["text"])}} if sources["text"] else record


def corrected(record, correction, fields, reference):
    """One feature. A corrected value replaces the old way of writing a blank."""
    if correction:
        record = merge(record, correction["set"])
        original = record.get("legacy_blanks", {})
        blanks = {f: v for f, v in original.items() if backward({**record, "legacy_blanks": {}}, [f])[f] is None}
        record = {**record, "legacy_blanks": blanks}
    record = in_one_wording(record)
    at = record["location"]
    props = backward(record, fields)
    if correction:
        props["correction"] = f'{correction["why"]} ({reference})'
    point = None if at["lat"] is None else {"type": "Point", "coordinates": [at["lon"], at["lat"]]}
    return {"type": "Feature", "id": record["id"], "geometry": point, "properties": props}


CHECKED = "compared with the edition in December 2026"


def after_check(text):
    """The same rule as afterCheck in src/corrections.ts, and for the basis of the whole list."""
    text = text.replace("not yet checked against the edition", CHECKED)
    return re.sub("Not yet checked against (the edition|Regel)", CHECKED.capitalize().replace("december", "December"), text)


def main(check):
    checks = read(DATA / "attestations" / "edition-checks.json")
    corrections = {c["record"]: c for c in read(DATA / "attestations" / "corrections.json")}
    sources = {s["id"]: s["short"] for f in [*DATA.glob("**/sources.json"), DATA / "council-sources.json"] for s in read(f)}
    added = read(DATA / "attestations" / "added-records.json")
    stale, used = [], set()
    for path in sorted((DATA / "attestations" / "councils").glob("*.json")):
        council = read(path)
        layout = council["original_layout"]
        features = []
        for r in council["records"]:
            c = corrections.get(r["id"])
            features.append(corrected(r, c, layout["fields"], f'{sources[c["source"]]}, {c["locator"]}' if c else None))
        extra = added.get(path.name)
        if extra:
            for f in features:
                if f["id"] in extra["records"]:
                    f["properties"]["addition"] = f'{extra["why"]} ({sources[extra["source"]]}, {extra["locator"]})'
        changed = [f["id"] for f in features if "correction" in f["properties"]]
        used.update(changed)
        header = dict(council["header"])
        if "metadata" in header:
            header["metadata"] = {k: reworded(v) if isinstance(v, str) else v for k, v in header["metadata"].items()}
        done = checks.get(path.name)
        if done:
            for f in features:
                key = "sources" if "sources" in f["properties"] else "source_citation"
                f["properties"][key] = after_check(f["properties"][key])
            meta = {k: after_check(v) if isinstance(v, str) else v for k, v in header["metadata"].items()}
            if done["unplaced"]:
                entries = [dict(e) for e in meta["unmapped_entries"]]
                for u in done["unplaced"]:
                    assert entries[u["entry"]]["see_as_written"] == u["was"], (path.name, u)
                    entries[u["entry"]].update(u["set"])
                meta["unmapped_entries"] = entries
            header["metadata"] = meta
        if changed or extra:
            meta = dict(header["metadata"])
            tiers = collections.Counter(f["properties"]["confidence_tier"] for f in features)
            if "tier_breakdown" in meta:
                meta["tier_breakdown"] = {k: tiers[k] for k in meta["tier_breakdown"]}
                assert sum(meta["tier_breakdown"].values()) == len(features), path.name
            if "pleiades_verified" in meta:
                meta["pleiades_verified"] = sum(bool(f["properties"].get("pleiades_id")) for f in features)
            if extra:
                for key in ("total_features", "total_representatives"):
                    meta[key] = len(features)
                if "party_counts" in meta:
                    parties = collections.Counter(f["properties"]["party"] for f in features)
                    meta["party_counts"] = {k: parties[k] for k in meta["party_counts"]}
                meta["added_records"] = extra["records"]
                meta["additions_note"] = "These records are not in the list as first transcribed. Each gives the reason and the source under addition."
        if changed:
            meta["corrected_records"] = changed
            meta["corrections_note"] = "These records differ from the list as first transcribed. Each gives the reason and the source under correction. The earlier values are in data/uncorrected."
        if changed or extra:
            header["metadata"] = meta
        text = dump({**header, "features": features}, layout)
        target = APP.parent / "data" / council["source_file"]
        if check:
            if not target.exists() or target.read_text(encoding="utf-8") != text:
                stale.append(target.name)
        else:
            target.write_text(text, encoding="utf-8")
    missed = set(corrections) - used
    if missed:
        raise SystemExit("corrections without a record: " + ", ".join(sorted(missed)))
    if stale:
        raise SystemExit("out of date, run scripts/make_downloads.py: " + ", ".join(stale))
    print(f"{len(used)} corrected records" + (", all files up to date" if check else " written"))


if __name__ == "__main__":
    main("--check" in sys.argv)
