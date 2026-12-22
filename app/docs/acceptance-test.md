# The charter's acceptance test

Section 45 of the Master Road Charter lists sixteen steps that a visitor must be able to take. They were walked on 22 December 2026 by `tests/acceptance-check.mjs`, in Chrome, at a desktop size (1440 by 900) and a phone size (390 by 844), in one sitting each. All sixteen passed at both sizes.

A pass means the step works. It does not mean the history has been approved: every record is still `under_review`.

| Step | Result | What to know |
| --- | --- | --- |
| 1. Search for Gregory Palamas | Works | Accents and case do not matter |
| 2. Retrieve his canonical person record | Works | One record, `person:gregory-palamas` |
| 3. Open his dossier | Works | A panel on the map, not a separate page |
| 4. Inspect his biography | Works | A short life in twelve chapters, with a page for every paragraph. It rests mostly on the Life by his friend Philotheos and on Russell 2020, and a last chapter says so |
| 5. Navigate his chronology | Works | From his birth to 1368, or from 1335 |
| 6. View relevant historical locations | Works | Some sites are approximate and say so. Most coordinates have not been checked against a gazetteer |
| 7. Inspect relevant institutions | Works | Fourteen: those that touch his life |
| 8. View documented relationships | Works | Most rest on one book, Russell 2020 |
| 9. Filter relationships by type | Works | By five groups, such as allies or teachers, not by every single type |
| 10. Select an event | Works | Nine councils. Other events are only steps of the journey |
| 11. Inspect its historical information | Works | |
| 12. Inspect the sources supporting a relationship | Works | Pages are shown. Click a source for the full reference |
| 13. Change the historical period | Works | |
| 14. Observe corresponding map and network changes | Works | |
| 15. Navigate to another entity | Works | |
| 16. Return to Palamas without losing the intended research context | Works | The year, the layers and the position of the map come back |

The charter also asks for stable, shareable links. Every person, council, work, see, institution and idea has one, and a link can hold a year, hidden layers and a position on the map.

## Not tested

A real phone, Safari and Firefox. No one outside the project has used it yet, and no specialist has reviewed the content.
