"""Compares a fresh conversion of data/uncorrected with the files in data/attestations.

    python3 scripts/normalize.py ../data/uncorrected /tmp/fresh
    python3 scripts/check_converted.py /tmp/fresh

The converted councils must match byte for byte. The only other councils allowed are those named in
data/site/added-councils.json, which were never on the first site. places.json must be exactly the
fresh one with the places of the added councils put in.
"""
import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
fresh = Path(sys.argv[1])
kept = DATA / "attestations"
read = lambda path: json.loads(path.read_text(encoding="utf-8"))

added = [c["data"].replace("_sees.geojson", ".json") for c in read(DATA / "site/added-councils.json")]
converted = {p.name for p in (fresh / "councils").iterdir()}
present = {p.name for p in (kept / "councils").iterdir()}
problems = [f"{name}: listed as added, but converted from the first site" for name in added if name in converted]
problems += [f"{name}: missing" for name in sorted((converted | set(added)) - present)]
problems += [f"{name}: neither converted nor listed as added" for name in sorted(present - converted - set(added))]
problems += [f"{name}: differs from the fresh conversion" for name in sorted(converted & present)
             if (fresh / "councils" / name).read_bytes() != (kept / "councils" / name).read_bytes()]

places = read(fresh / "places.json")
for name in added:
    if name not in present:
        continue
    for record in read(kept / "councils" / name)["records"]:
        place = places.setdefault(record["place"], {"pleiades_id": record["location"]["pleiades_id"], "attested_as": [], "records": []})
        if record["see"]["name"] not in place["attested_as"]:
            place["attested_as"].append(record["see"]["name"])
        place["records"].append(record["id"])
wanted = json.dumps(places, ensure_ascii=False, indent=1)
if wanted.strip() != (kept / "places.json").read_text(encoding="utf-8").strip():
    problems.append("places.json: differs from the fresh conversion with the added councils put in")

print("\n".join(problems) or f"{len(converted)} converted councils and {len(added)} added ones, all as they should be")
sys.exit(bool(problems))
