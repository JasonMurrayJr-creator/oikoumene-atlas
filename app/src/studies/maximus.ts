import linkClaims from "../../data/maximus/relationship-claims.json";
import stayClaims from "../../data/maximus/stays.json";
import councilRows from "../../data/maximus/councils.json";
import councilClaims from "../../data/maximus/council-claims.json";
import actRows from "../../data/maximus/council-acts.json";
import actClaims from "../../data/maximus/council-act-claims.json";
import workRows from "../../data/maximus/works.json";
import workClaims from "../../data/maximus/work-claims.json";
import lifeRows from "../../data/maximus/life.json";
import lifeClaims from "../../data/maximus/life-claims.json";
import personClaims from "../../data/maximus/person-claims.json";
import exileRows from "../../data/maximus/exiles.json";
import routeIds from "../../data/maximus/route.json";
import corrections from "../../data/attestations/corrections.json";
import lateran from "../../data/attestations/councils/lateran_649.json";
import { applyCorrections } from "../corrections";
import constantinople from "../../data/attestations/councils/constantinople_681.json";
import { createStudy, type Signer } from "../atlas-data";

interface Seat { id: string; person: { name: string | null }; see: { name: string }; rank: string; notes: string | null; location: { lat: number; lon: number; tier: string }; sources: { text: string } }
const signer = (r: Seat, sign: Signer["sign"]): Signer => ({
  id: r.id, name: r.person.name ?? "Name not given", see: r.see.name, rank: r.rank, note: r.notes, tier: r.location.tier,
  at: { lon: r.location.lon, lat: r.location.lat }, locator: r.sources.text, sign,
});

/* These lists already stand on their own pages of the atlas. Three bishops signed the Lateran acts after the council. */
const LISTS: Record<string, () => Signer[]> = {
  "atlas:lateran-649": () => (applyCorrections(lateran.records, corrections) as unknown as typeof lateran.records).map((r) => signer(r, r.stance.party === "later" ? "later" : "signed")),
  "atlas:constantinople-681": () => constantinople.records.map((r) => signer(r, r.stance.party === "macarius" ? "refused" : "signed")),
};

export const maximus = createStudy({
  id: "maximus",
  self: "person:maximus",
  words: {
    name: "St. Maximus", title: "St. Maximus the Confessor", medallion: "St. Maximus",
    heading: "St. Maximus the Confessor and the dispute over the two wills of Christ, on one map",
    intro: "St. Maximus the Confessor fled the wars of the seventh century, settled in Africa and Rome, and was exiled three times for teaching that Christ has a human will as well as a divine one. This part of the map shows his road, the people for and against him, and six councils from 636 to 681.",
    sides: { for: "On the side of St. Maximus", against: "Against St. Maximus" }, key: { for: "on his side", against: "against him" }, opposed: "Signed against St. Maximus",
    after: { when: "13 August 662", text: "He died at Schemaris in the Caucasus. In 680 and 681 a council in Constantinople taught what he had taught, and did not name him." },
    home: "Back to the Mediterranean view",
  },
  initials: {
    maximus: "Μά", "sophronius-jerusalem": "Σω", "anastasius-monk": "Ἀν", "anastasius-apocrisiarius": "Ἀν", thalassius: "Θα", "marinus-cyprus": "Μα", "john-cyzicus": "Ἰω", "john-cubicularius": "Ἰω",
    "peter-illustris": "Πέ", "george-prefect": "Γε", "gregory-exarch": "Γρ", "pope-theodore": "Θε", "pope-martin": "Μα", "stephen-dora": "Στ", "theodore-spoudaios": "Θε", "sergius-constantinople": "Σέ",
    pyrrhus: "Πύ", "cyrus-alexandria": "Κῦ", "paul-constantinople-ii": "Πα", "peter-constantinople": "Πέ", heraclius: "Ἡρ", "constans-ii": "Κω", "theodosius-caesarea": "Θε", troilus: "Τρ",
  },
  short: {
    "sophronius-jerusalem": "St. Sophronius", "anastasius-monk": "St. Anastasius", "anastasius-apocrisiarius": "St. Anastasius the envoy", thalassius: "St. Thalassius", "marinus-cyprus": "Marinus", "john-cyzicus": "John of Cyzicus", "john-cubicularius": "John the Chamberlain",
    "peter-illustris": "Peter the general", "george-prefect": "George", "gregory-exarch": "Gregory", "pope-theodore": "Pope St. Theodore", "pope-martin": "Pope St. Martin", "stephen-dora": "Stephen of Dora", "theodore-spoudaios": "Theodore Spoudaios",
    "sergius-constantinople": "Sergius", pyrrhus: "Pyrrhus", "cyrus-alexandria": "Cyrus", "paul-constantinople-ii": "Paul II", "peter-constantinople": "Peter", heraclius: "Heraclius", "constans-ii": "Constans II", "theodosius-caesarea": "Theodosius", troilus: "Troilus",
  },
  years: {
    first: 576, last: 683, ticks: [580, 600, 610, 620, 630, 640, 650, 660, 670, 680],
    beginnings: [{ id: "birth", label: "His birth", from: 576, at: 580.1 }, { id: "wills", label: "The dispute", from: 628, at: 632.5 }],
  },
  pace: 5 / 12,
  home: [3, 28.5, 46, 47.5],
  homeZoom: 6,
  follow: true,
  mapNames: [
    { text: "Mediterranean Sea", at: [18.2, 34.6], sea: true }, { text: "Black Sea", at: [34, 43.3], sea: true }, { text: "Italy", at: [13.4, 42.9] }, { text: "Africa", at: [8.5, 34.4] }, { text: "Libya", at: [22.6, 30.6] },
    { text: "Egypt", at: [29.2, 28.9] }, { text: "Syria", at: [38.2, 34.7] }, { text: "Asia Minor", at: [32.2, 38.7] }, { text: "Thrace", at: [26, 42.4] }, { text: "Alans", at: [43, 43.7] }, { text: "Persia", at: [44.6, 34] },
  ],
  route: routeIds,
  works: workRows, councils: councilRows, acts: actRows, institutions: [], ideas: [], life: lifeRows, exiles: exileRows,
  claims: { stays: stayClaims, links: linkClaims, ties: [], councils: councilClaims, acts: actClaims, works: workClaims, topics: [], life: lifeClaims, person: personClaims },
  signers: (card) => (card.signatures ? LISTS[card.signatures]!() : []),
});
