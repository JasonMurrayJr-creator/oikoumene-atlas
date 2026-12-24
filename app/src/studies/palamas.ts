import linkClaims from "../../data/palamas/relationship-claims.json";
import stayClaims from "../../data/palamas/stays.json";
import councilRows from "../../data/palamas/councils.json";
import councilClaims from "../../data/palamas/council-claims.json";
import actRows from "../../data/palamas/council-acts.json";
import actClaims from "../../data/palamas/council-act-claims.json";
import workRows from "../../data/palamas/works.json";
import workClaims from "../../data/palamas/work-claims.json";
import institutionRows from "../../data/palamas/institutions.json";
import ideaRows from "../../data/palamas/ideas.json";
import topicClaims from "../../data/palamas/topic-claims.json";
import tieClaims from "../../data/palamas/tie-claims.json";
import lifeRows from "../../data/palamas/life.json";
import lifeClaims from "../../data/palamas/life-claims.json";
import routeIds from "../../data/palamas/route.json";
import feb1347 from "../../data/attestations/palamite/constantinople-1347-february.json";
import late1347 from "../../data/attestations/palamite/constantinople-1347-after-may.json";
import spr1347 from "../../data/attestations/palamite/constantinople-1347-spring.json";
import jul1347 from "../../data/attestations/palamite/constantinople-1347-july.json";
import apr1368 from "../../data/attestations/palamite/constantinople-1368.json";
import { createStudy, placeOf, sources, type Signer } from "../atlas-data";
import config from "../../data/councils/constantinople-1351.json";
import file1351 from "../../data/attestations/councils/constantinople_1341_1351.json";
import corrections from "../../data/attestations/corrections.json";
import { applyCorrections } from "../corrections";
import { isPlaced, type CouncilRecord } from "../council-model";
import type { Signature } from "../schema";

const palamite = [...feb1347, ...late1347, ...spr1347, ...jul1347, ...apr1368] as Signature[];

const records = applyCorrections(file1351.records, corrections) as unknown as CouncilRecord[];

/* The 45 records of the 1351 page serve two councils. */
function fromLiveAtlas(year: string): Signer[] {
  return records
    .filter((r) => (r.stance!.party === "signed1341") === (year === "1341"))
    .map((r) => ({
      id: r.id, name: /name/.test(r.person.name) ? "Name not given" : r.person.name.replace(/[[\]]/g, ""), see: r.see.name, rank: r.rank, note: r.notes, tier: r.location.tier,
      at: isPlaced(r) ? { lon: r.location.lon, lat: r.location.lat } : null, locator: year === "1341" ? "PG 151, 691; Meyendorff 1964, p. 60" : "PG 151, 761-763",
      sign: r.stance!.party === "opponent" ? "opposed" : r.stance!.party === "vote" ? "voted" : r.stance!.party === "present" ? "present" : "signed",
    }));
}

export const palamas = createStudy({
  id: "palamas",
  self: "person:gregory-palamas",
  words: {
    name: "St. Gregory Palamas", title: "St. Gregory Palamas", medallion: "St. Gregory Palamas",
    heading: "St. Gregory Palamas and the Palamite councils, on one map",
    intro: "Nine councils between 1341 and 1368 argued over the teaching of St. Gregory Palamas. This map holds the councils, the people around him and the road he travelled.",
    sides: { for: "Upheld St. Gregory Palamas", against: "Went against St. Gregory Palamas" }, key: { for: "upheld him", against: "went against him" }, opposed: "Opposed to St. Gregory Palamas",
    after: { when: "1357 to 1368", text: "The argument went on without him. In April 1368 a synod in Constantinople proclaimed him a saint." },
    home: "Back to the Aegean view",
  },
  initials: {
  barlaam: "Βα", akindynos: "Ακ", kalekas: "Ιω", gregoras: "Γρ", "matthew-ephesus": "Μα", "joseph-ganos": "Ιωσ", dexios: "Δε", choumnaina: "Ευ", prochoros: "Πρ",
  "demetrios-kydones": "Δη", isidore: "Ισ", philotheos: "Φι", kallistos: "Κα", kantakouzenos: "Ιω", "andronikos-iii": "Αν", anna: "Αννα", "john-v": "Ιω", dusan: "Στ",
  metochites: "Θε", theoleptos: "Θε", nikodemos: "Νι", dorotheos: "Δω", makarios: "Μα", dishypatos: "Δα", kalothetos: "Ιωσ", "gregory-sinai": "Γρ", "neilos-kabasilas": "Νε", taronites: "Τα", "konstantinos-palamas": "Κων", kale: "Κα", "andronikos-ii": "Αν",
  apokaukos: "Αλ", "nicholas-kabasilas": "Νι", "theodosios-palamas": "Θεο", epicharis: "Επ", theodote: "Θεδ", hyakinthos: "Υα", lazaros: "Λα", "arsenios-tyre": "Αρ", lapithes: "Λα", ismail: "Ισμ", "gregory-drimys": "Γρ",
},
  /* A short name for under the medallion. */
  short: {
  kalekas: "John Kalekas", kantakouzenos: "Kantakouzenos", barlaam: "Barlaam", akindynos: "Akindynos",
  gregoras: "Gregoras", dexios: "Dexios", choumnaina: "Choumnaina", isidore: "St. Isidore", philotheos: "St. Philotheos", metochites: "Metochites",
  theoleptos: "St. Theoleptos", nikodemos: "St. Nikodemos", dorotheos: "Dorotheos", makarios: "St. Makarios", dishypatos: "David Dishypatos",
  kalothetos: "Joseph Kalothetos", anna: "Empress Anna", "john-v": "John V", prochoros: "Prochoros", "konstantinos-palamas": "St. Konstantinos", kale: "St. Kale", "demetrios-kydones": "Demetrios Kydones",
  apokaukos: "Apokaukos", "theodosios-palamas": "St. Theodosios", hyakinthos: "Hyakinthos", lazaros: "Lazaros", lapithes: "Lapithes",
},
  years: {
    first: 1295, last: 1369, ticks: [1300, 1310, 1320, 1330, 1340, 1350, 1360],
    beginnings: [{ id: "birth", label: "His birth", from: 1295, at: 1295.68 }, { id: "controversy", label: "The controversy", from: 1330, at: 1335 }],
  },
  pace: 1 / 12,
  home: [22, 38.8, 32.4, 42.2],
  homeZoom: 7.6,
  mapNames: [...config.mapNames, { text: "Sea of Marmara", at: [28.1, 40.72], sea: true }],
  route: routeIds,
  works: workRows, councils: councilRows, acts: actRows, institutions: institutionRows, ideas: ideaRows, life: lifeRows, exiles: [],
  claims: { stays: stayClaims, links: linkClaims, ties: tieClaims, councils: councilClaims, acts: actClaims, works: workClaims, topics: topicClaims, life: lifeClaims, person: [] },
  signers: (card) => (card.signatures?.startsWith("PAL:")
    ? fromLiveAtlas(card.signatures.includes("1341") ? "1341" : "1351")
    : palamite.filter((s) => s.event === card.event).map((s): Signer => {
        const p = placeOf(s.place);
        return { id: s.id, name: s.name, see: s.see, rank: s.rank, note: s.note, tier: p.tier, at: p.lat === null ? null : { lon: p.lon!, lat: p.lat }, locator: `${sources.get(s.source)!.short}, ${s.locator}`, sign: card.side === "against" ? "opposed" : s.later ? "later" : "signed" };
      })),
});
