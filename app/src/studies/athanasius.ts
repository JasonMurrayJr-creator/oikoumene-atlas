import linkClaims from "../../data/athanasius/relationship-claims.json";
import stayClaims from "../../data/athanasius/stays.json";
import councilRows from "../../data/athanasius/councils.json";
import councilClaims from "../../data/athanasius/council-claims.json";
import actRows from "../../data/athanasius/council-acts.json";
import actClaims from "../../data/athanasius/council-act-claims.json";
import workRows from "../../data/athanasius/works.json";
import workClaims from "../../data/athanasius/work-claims.json";
import lifeRows from "../../data/athanasius/life.json";
import lifeClaims from "../../data/athanasius/life-claims.json";
import ideaRows from "../../data/athanasius/ideas.json";
import topicClaims from "../../data/athanasius/topic-claims.json";
import tieClaims from "../../data/athanasius/tie-claims.json";
import personClaims from "../../data/athanasius/person-claims.json";
import exileRows from "../../data/athanasius/exiles.json";
import routeIds from "../../data/athanasius/route.json";
import nicaea from "../../data/attestations/councils/nicaea_325.json";
import serdica from "../../data/attestations/councils/serdica_343.json";
import { createStudy, type Signer } from "../atlas-data";

interface Seat { id: string; person: { name: string | null }; see: { name: string }; rank: string; notes: string | null; location: { lat: number; lon: number; tier: string }; sources: { text: string } }
const signer = (r: Seat, sign: Signer["sign"]): Signer => ({
  id: r.id, name: r.person.name ?? "Name not given", see: r.see.name, rank: r.rank, note: r.notes, tier: r.location.tier,
  at: { lon: r.location.lon, lat: r.location.lat }, locator: r.sources.text, sign,
});

/* These lists already stand on their own pages of the atlas. Serdica holds the names of both sides, which met apart. */
const LISTS: Record<string, () => Signer[]> = {
  "atlas:nicaea-325": () => nicaea.records.map((r) => signer(r, r.stance.doctrinal_status.startsWith("Refused") ? "refused" : "signed")),
  "atlas:serdica-343:west": () => serdica.records.filter((r) => r.stance.party !== "east").map((r) => signer(r, "signed")),
  "atlas:serdica-343:east": () => serdica.records.filter((r) => r.stance.party === "east").map((r) => signer(r, "opposed")),
};

export const athanasius = createStudy({
  id: "athanasius",
  self: "person:athanasius",
  words: {
    name: "St. Athanasius", title: "St. Athanasius of Alexandria", medallion: "St. Athanasius",
    heading: "St. Athanasius of Alexandria and the councils of his case, on one map",
    intro: "Between 325 and 362, fourteen councils had to do with St. Athanasius of Alexandria. This part of the map shows those councils, the people for and against him, and the places his five exiles took him.",
    sides: { for: "On the side of St. Athanasius", against: "Against St. Athanasius" }, key: { for: "on his side", against: "against him" }, opposed: "Signed against St. Athanasius",
    after: { when: "2 May 373", text: "He had been bishop for almost forty-five years. St. Peter, one of his presbyters, followed him." },
    home: "Back to the Mediterranean view",
  },
  initials: {
    athanasius: "Ἀθ", "alexander-alexandria": "Ἀλ", antony: "Ἀν", serapion: "Σε", julius: "Ἰο", hosius: "Ὅσ", marcellus: "Μα", "paul-constantinople": "Πα", constans: "Κω", "constantine-ii": "Κων", constantine: "Κων", constantius: "Κω",
    julian: "Ἰου", jovian: "Ἰο", "valens-emperor": "Οὐ", arius: "Ἄρ", "eusebius-nicomedia": "Εὐ", "gregory-cappadocian": "Γρ", "george-cappadocian": "Γε", lucius: "Λο", ursacius: "Οὐρ", "valens-mursa": "Οὐ", "john-archaph": "Ἰω", ischyras: "Ἰσ",
    arsenius: "Ἀρ", philagrius: "Φι", syrianus: "Συ", liberius: "Λι", lucifer: "Λου", "eusebius-vercelli": "Εὐ", "paulinus-antioch": "Πα", dracontius: "Δρ", orsisius: "Ὀρ", basil: "Βα", frumentius: "Φρ", "peter-ii": "Πέ", pachomius: "Πα",
  },
  short: {
    "alexander-alexandria": "St. Alexander", antony: "St. Anthony", serapion: "St. Serapion", julius: "Pope St. Julius", hosius: "St. Hosius", marcellus: "Marcellus", "paul-constantinople": "St. Paul", constans: "Constans", "constantine-ii": "Constantine II", constantine: "St. Constantine",
    constantius: "Constantius", julian: "Julian the Apostate", jovian: "Jovian", "valens-emperor": "Valens", "eusebius-nicomedia": "Eusebius", "gregory-cappadocian": "Gregory", "george-cappadocian": "George", "valens-mursa": "Valens of Mursa",
    "john-archaph": "John Archaph", liberius: "Pope St. Liberius", lucifer: "Lucifer", "eusebius-vercelli": "St. Eusebius of Vercelli", "paulinus-antioch": "Paulinus", basil: "St. Basil", "peter-ii": "St. Peter",
  },
  years: {
    first: 295, last: 374, ticks: [300, 310, 320, 330, 340, 350, 360, 370],
    beginnings: [{ id: "birth", label: "His birth", from: 295, at: 298.6 }, { id: "bishop", label: "Nicaea", from: 323, at: 325.3 }],
  },
  /* Five months a second. He lived about seventy-five years and moved forty times. */
  pace: 5 / 12,
  home: [5, 21, 39.5, 50.2],
  homeZoom: 6,
  follow: true,
  mapNames: [
    { text: "Mediterranean Sea", at: [18.2, 34.6], sea: true }, { text: "Black Sea", at: [34, 43.3], sea: true }, { text: "Red Sea", at: [36.6, 23.6], sea: true },
    { text: "Gaul", at: [3.2, 47] }, { text: "Spain", at: [-4, 40.2] }, { text: "Italy", at: [13.4, 42.9] }, { text: "Africa", at: [8.5, 34.4] }, { text: "Libya", at: [22.6, 30.6] }, { text: "Egypt", at: [29.2, 28.6] },
    { text: "Thebaid", at: [31.3, 25.2] }, { text: "Syria", at: [38.2, 34.7] }, { text: "Asia Minor", at: [32.2, 38.7] }, { text: "Illyricum", at: [19, 43.9] }, { text: "Aksum", at: [38.4, 15.2] },
  ],
  route: routeIds,
  works: workRows, councils: councilRows, acts: actRows, institutions: [], ideas: ideaRows, life: lifeRows, exiles: exileRows,
  claims: { stays: stayClaims, links: linkClaims, ties: tieClaims, councils: councilClaims, acts: actClaims, works: workClaims, topics: topicClaims, life: lifeClaims, person: personClaims },
  signers: (card) => (card.signatures ? LISTS[card.signatures]!() : []),
});
