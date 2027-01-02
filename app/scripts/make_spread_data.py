"""Makes data/site/spread.json, which the map of the patriarchates draws.

Towns come from two places: the lists of bishops in data/attestations/councils, and data/spread/early-places.json,
which holds what was read from Harnack and Duchesne. Each town gets a zone from its province. The zones follow the rules
in data/spread/rules.json. Run from app/:  python3 scripts/make_spread_data.py
"""
import json, math, re, unicodedata
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
LAST = 787
load = lambda p: json.loads((DATA / p).read_text())

ZONES = [  # the first pattern that fits decides
    ("persia", r"Adiabene|Ad[iu]rbai?gan|^Beth |Gilan|Gurgan|Khorasan|Maishan|^Media|^Persi[as]|Fars|Segestan|^Nisibis|Exterior|Chorasan"),
    ("armenia", r"Ayrarat|Basean|Siunik|Tarawn|Turuberan|Vaspurakan|Armenia Ma"),
    ("cyprus", r"Cyprus"),
    ("palestine", r"Pal(a)?estin"),
    ("egypt", r"Egypt|Aegypt|Augustamnica|Libya|Arcadia|Theba|Cyrenaica"),
    ("ethiopia", r"Ethiopia"),
    ("africa", r"^(Province not given|Africa|Byzacena|Mauretania|Numidia|Proconsular|Tripolitan)"),
    ("isauria", r"Isauria"),
    ("east", r"Arabia|Cilicia|Euphratensis|Mesopotamia|Osrhoene|Ph(o)?enic|Syria|^Coele"),
    ("dacia", r"Dacia|Dardania|Moesia I\b|Moesia Prima|Moesia Superior|Pr(a)?evalitana"),
    ("macedonia", r"Acha(e|i)a|Cret|Epirus|Macedonia|Thessal"),
    ("crimea", r"Gott?hia|Bospor|Scythia \(heading|Chersonesus Taurica"),
    ("south", r"Sicil|Calabria|Brutti"),
    ("northitaly", r"Aemilia|Flaminia|Liguria|Lombard|Venetia|Istria|Alpes (Cott|Graiae)|Italia Annon"),
    ("danube", r"Dalmatia|Noric|Pannon|Raetia|Savia|Valeria \(Pann"),
    ("italy", r"Apulia|Campania|Corsica|Lucania|Pentapolis and Pic|Picenum|^Rom(e|a)|Samnium|Sardinia|Suburbicar|Tusc|Umbria|Valeria|^Italy"),
    ("britain", r"Brit"),
    ("spain", r"Baetica|Carthagini?ensis|Gallaecia|Lusitania|Tarraconensis|Hispania|Spain"),
    ("gaul", r"Alpes|Aquitan|Belgica|^Gaul|Germania|Lugdunensis|Sequan|Narbonensis|Novempop|Viennensis|Prefecture of Gaul|Septimania"),
    ("pontus", r"Armenia|Bithynia|Cappadocia|Galatia|[Hh]elenopont|Diospontus|Honorias|Paphlagonia|Pont|Lazica|Abasgia"),
    ("thrace", r"Constantinople|Europa|Haemimont|Moesia|Rhodope|Scythia|Thrac"),
    ("asia", r"Asia|Caria|Hellesp|Insul|Islands|Lesbos|Lycaonia|Lycia|Lydia|Pamphylia|Phrygia|Pisidia"),
]
# Towns whose province in a list would mislead.
BY_PLACE = {"pleiades:520985": "constantinople", "pleiades:874623": "nisibis", "pleiades:481987": "dacia", "pleiades:491731": "macedonia"}
# Entries whose record contradicts itself. See the note in the commit.
LEFT_OUT = {"E449-072"}


# One town under two spellings or two numbers, less than 5 km apart. Checked by eye.
ONE_TOWN = [set(x.split("|")) for x in (
    "Jerusalem", "Constantinopolis|Byzantium", "Nahargor|Nehargur", "Nuhadra|Beth Nuhadra", "Ostan d-Arzon|Beth ʿAustan d-Arzon", "Shoshtera|Shushter",
    "Nicopolis", "Antioch|Antioch in Pisidia", "Dvin|Armenia", "Casae|Cassae", "Segestan|Segistan", "Imola", "Ravenna", "Siena|Saena", "Cotyaeum|Cotiaeum",
    "Theoupolis (Prusa)|Prusa ad Olympum", "Thermae|Therma|Basilika Therma", "Tium|Tieum", "Dios Hieron|Christopolis (Dios Hieron)",
    "Irenopolis in Isauria|Irenopolis (Isauria)", "Kadoi|Cadi", "Kukusos|Cucusus", "Mistia|Misthia", "Syllion|Sillyum|Sylaeum", "Combe|Comba", "Settae|Saittae", "Tropaea|Tropea",
)]


def zone_of(province, macro):
    for zone, pattern in ZONES:
        if re.search(pattern, province or ""):
            return zone
    return None


def near(a, b):
    return math.hypot((a["lat"] - b["lat"]) * 111, (a["lon"] - b["lon"]) * 111 * math.cos(math.radians(a["lat"])))


def same(a, b):
    """Two entries close together are one town if they share a name, or if both are firmly placed.
    Towns nobody can place share a mark in the middle of their province, and those stay apart."""
    bare = lambda t: {re.sub(r"[^a-z]", "", re.sub(r"\(.*?\)", "", unicodedata.normalize("NFD", n).lower())) for n in t["names"]}
    numbered = a["id"].startswith("pleiades:") and b["id"].startswith("pleiades:")
    return any({a["name"], b["name"]} <= pair for pair in ONE_TOWN) or (not numbered and (bool(bare(a) & bare(b)) or a["tier"] == b["tier"] == "A"))


def share_of(out):
    """Which region of data/spread/share.json each city stands in. The first region that fits is taken.
    A city without a province follows the nearest city of its zone that has one. A coast is within 20 km of the sea."""
    regions = load("spread/share.json")
    shore = [(ring[i], ring[i + 1]) for ring in load("geography/land.json") for i in range(0, len(ring), 2)]
    for t in out:
        province = t["province"]
        if not province:
            known = [o for o in out if o["zone"] == t["zone"] and o["province"]]
            province = min(known, key=lambda o: near(o, t))["province"] if known else ""
        for r in regions:
            if t["zone"] not in r["zones"] or ("names" in r and t["name"] not in r["names"]) or ("provinces" in r and not re.search(r["provinces"], province)):
                continue
            if r.get("coast") and not any(abs(y - t["lat"]) < 0.2 and abs(x - t["lon"]) < 0.4 and near({"lat": y, "lon": x}, t) < 20 for x, y in shore):
                continue
            t["share"] = r["id"]
            break
        else:
            raise SystemExit(f"{t['name']}: no region for zone {t['zone']}")


def main():
    councils = {c["data"].replace("_sees.geojson", ".json"): c for c in load("site/councils.json")["councils"]}
    sets = {c["record"]: c["set"] for c in load("attestations/corrections.json")}
    towns, unzoned, unplaced = {}, Counter(), 0
    for f in sorted((DATA / "attestations/councils").glob("*.json"), key=lambda p: int(p.stem.rsplit("_", 1)[1])):
        council = councils[f.name]
        if council["year"] > LAST:
            continue
        for r in load(f"attestations/councils/{f.name}")["records"]:
            if r["id"] in LEFT_OUT:
                continue
            fix = sets.get(r["id"], {})
            L = {**r["location"], **fix.get("location", {})}
            see = {**r["see"], **fix.get("see", {})}
            if L.get("lat") is None:
                unplaced += 1
                continue
            key = fix.get("place", r["place"])
            zone = BY_PLACE.get(key) or zone_of(see.get("province"), see.get("region_macro"))
            if not zone:
                unzoned[f"{see.get('province')} / {see['name']} / {council['id']}"] += 1
            t = towns.setdefault(key, {"id": key, "name": see["name"], "lat": L["lat"], "lon": L["lon"], "tier": L["tier"], "modern": "", "zones": [], "lists": [], "names": set()})
            t["names"].add(see["name"])
            t["zones"].append(zone)
            t["province"] = see.get("province")
            t["modern"] = t["modern"] or ", ".join(x for x in (L.get("modern_locality"), L.get("modern_country")) if x)
            if [council["id"], r["id"]] not in t["lists"]:
                t["lists"].append([council["id"], r["id"]])
    # A town can stand in one list with a Pleiades number and in another without.
    main_ones, joined = [], {}
    order = lambda t: (not t["id"].startswith("pleiades:"), "ABC".index(t["tier"]), -len(t["lists"]))
    for t in sorted(towns.values(), key=order):
        unknown = lambda m: t["tier"] == "C" and m["province"] == t["province"] and m["name"] == t["name"]
        twin = next((m for m in main_ones if (near(m, t) < 5 and same(m, t)) or unknown(m)), None)
        if twin:
            for k in ("zones", "lists"):
                twin[k] += t[k]
            twin["names"] |= t["names"]
            joined[t["id"]] = twin["id"]
            del towns[t["id"]]
        else:
            main_ones.append(t)
    early = load("spread/early-places.json")
    for e in early:
        t = towns.get(joined.get(e.get("place"), e.get("place", ""))) or next((m for m in main_ones if "lat" in e and m["tier"] != "C" and near(m, e) < 5), None)
        if not t:
            if "lat" not in e:
                raise SystemExit(f"{e['name']}: no place {e['place']} in the lists")
            t = towns[f"early:{re.sub(r'[^a-z]+', '-', e['name'].lower()).strip('-')}"] = {"id": "", "lat": e["lat"], "lon": e["lon"], "tier": e.get("tier", "B"), "zones": [], "lists": [], "names": set(), "province": None}
            t["hand"] = True
        t.update(name=e["name"], modern=e["modern"], early={k: e[k] for k in ("by", "source", "locator", "note", "doubt") if e.get(k)})
        t["names"].add(e["name"])
        if e.get("zone"):
            t["zones"].append(e["zone"])
    year_of = {c["id"]: c["year"] for c in councils.values()}
    out = []
    for key, t in towns.items():
        zones = [z for z in t["zones"] if z]
        lists = sorted(t["lists"], key=lambda x: year_of[x[0]])
        first = min([year_of[c] for c, _ in lists] + ([t["early"]["by"]] if "early" in t else []))
        zone = BY_PLACE.get(key) or (Counter(zones).most_common(1)[0][0] if zones else "unknown")
        row = {"id": key, "name": t["name"], "modern": t["modern"], "lat": round(t["lat"], 4), "lon": round(t["lon"], 4), "tier": t["tier"], "zone": zone, "province": t["province"], "first": first, "lists": lists}
        other = sorted(n for n in t["names"] if n != t["name"])
        if other: row["other"] = other
        if "early" in t: row["early"] = t["early"]
        if t.get("hand"): row["hand"] = True
        out.append(row)
    out.sort(key=lambda t: (t["first"], t["name"]))
    share_of(out)
    wanted = set(re.findall(r'"(claim:[^"]+)"', (DATA / "spread/rules.json").read_text()))
    claims = {c["id"]: c for f in DATA.glob("*/council-act-claims.json") for c in json.loads(f.read_text()) if c["id"] in wanted}
    if missing := wanted - set(claims):
        raise SystemExit(f"No such statement: {sorted(missing)}")
    (DATA / "site/spread.json").write_text(json.dumps({"towns": out, "claims": claims}, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(out), "towns;", unplaced, "records without a place;", Counter(t["zone"] for t in out))
    print("tiers", Counter(t["tier"] for t in out), "first", sorted(Counter(t["first"] for t in out).items()))
    for t in out:
        z = {z for z in towns[t["id"]]["zones"] if z}
        if len(z) > 1: print("  more than one zone:", t["name"], dict(Counter(towns[t["id"]]["zones"])))
    print("no zone:", dict(unzoned))


main()
