# Real Counter-Strike roster database — ANGEL 0.2

## Snapshot, not a live feed

- **Observed:** 9 December 2026 (UTC).
- **Game start date:** 9 December 2026, with zero played career matches.
- **Coverage:** 160 researched professional handles on 32 real, complete five-player rosters. This is a curated subset, **not** a complete global database or a claim to cover the top 32 without omissions.
- **Roster compilation:** [Skinory — Professional CS2 teams](https://skinory.io/en/pro-teams-cs2).
- **Data/adaptation file:** `src/data/real-rosters.js`.
- **License:** [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). A complete local license copy is in `public/licenses/CC-BY-SA-4.0.txt`.

Skinory explicitly licenses its compiled rankings and rosters under CC BY-SA 4.0, with linked attribution to Skinory. Verified in the roster-list footer on 9 December 2026 (not inferred from a search snippet): “Rankings and rosters compiled by Skinory are licensed under CC BY-SA 4.0: credit Skinory with a link when you reuse them. Logos, photos, match data and skins belong to their sources.” This project retains that attribution in the data file, new-career setup, player database, source dialog, player profiles and credits. **The roster-data file and adaptations of that data retain CC BY-SA 4.0; they are not relicensed under the project's MIT code license.** Adaptation by ANGEL CS2 MANAGER contributors, 2026.

Adaptations: a 32-club subset, stable game identifiers, normalized club names/region groupings, selected source-listed biographies, in-game role assignments and game metadata. No team-page prose, match data, logos, photographs, stickers or skins were imported. Skinory identifies Valve standings as an input and links Liquipedia for profiles; the links remain available on each source page. No rights to the third parties' trademarks or likenesses are granted.

## Research record

The team list's first two roster sections were read on 9 December 2026. Every included club has a source URL in the data file. Full team-profile roster sections were additionally read for Vitality, Falcons, Natus Vincere, Spirit, FURIA, MOUZ, Aurora, G2, BetBoom, The MongolZ and Imperial. Only the first ten of those have expanded biographies in this version; other records use handles without inventing full names or nationalities.

The compilation displayed points/rankings dated **7 December 2026**. Those are retained as `sourceRank` / `sourcePoints` reference metadata, while the game's ELO/reputation are explicitly modeled. Source pages are mutable: the observation date is not a promise that rosters will still be current when a user downloads the game.

| Included club | Source roster page |
| --- | --- |
| MOUZ | https://skinory.io/en/pro-teams-cs2/mouz |
| FURIA | https://skinory.io/en/pro-teams-cs2/furia |
| Team Vitality | https://skinory.io/en/pro-teams-cs2/vitality |
| BetBoom Team | https://skinory.io/en/pro-teams-cs2/betboom |
| Team Spirit | https://skinory.io/en/pro-teams-cs2/spirit |
| Aurora Gaming | https://skinory.io/en/pro-teams-cs2/aurora |
| Natus Vincere | https://skinory.io/en/pro-teams-cs2/natus-vincere |
| Team Falcons | https://skinory.io/en/pro-teams-cs2/falcons |
| The MongolZ | https://skinory.io/en/pro-teams-cs2/the-mongolz |
| FUT Esports | https://skinory.io/en/pro-teams-cs2/fut |
| G2 Esports | https://skinory.io/en/pro-teams-cs2/g2 |
| Nemiga Gaming | https://skinory.io/en/pro-teams-cs2/nemiga |
| 1w Team | https://skinory.io/en/pro-teams-cs2/1win |
| Ninjas in Pyjamas | https://skinory.io/en/pro-teams-cs2/ninjas-in-pyjamas |
| PARIVISION | https://skinory.io/en/pro-teams-cs2/parivision |
| Legacy | https://skinory.io/en/pro-teams-cs2/legacy |
| 100 Thieves | https://skinory.io/en/pro-teams-cs2/100-thieves |
| Team Liquid | https://skinory.io/en/pro-teams-cs2/liquid |
| BIG | https://skinory.io/en/pro-teams-cs2/big |
| MIBR | https://skinory.io/en/pro-teams-cs2/mibr |
| Fnatic | https://skinory.io/en/pro-teams-cs2/fnatic |
| B8 | https://skinory.io/en/pro-teams-cs2/b8 |
| HEROIC | https://skinory.io/en/pro-teams-cs2/heroic |
| FlyQuest | https://skinory.io/en/pro-teams-cs2/flyquest |
| Eternal Fire | https://skinory.io/en/pro-teams-cs2/eternal-fire |
| HOTU | https://skinory.io/en/pro-teams-cs2/hotu |
| M80 | https://skinory.io/en/pro-teams-cs2/m80 |
| SINNERS Esports | https://skinory.io/en/pro-teams-cs2/sinners |
| Luminosity Gaming | https://skinory.io/en/pro-teams-cs2/luminosity |
| FaZe Clan | https://skinory.io/en/pro-teams-cs2/faze |
| Virtus.pro | https://skinory.io/en/pro-teams-cs2/virtus-pro |
| Imperial Esports | https://skinory.io/en/pro-teams-cs2/imperial |

**Vitality cross-check:** an official Team Vitality article, “Legacy becomes legendary: Team Vitality extends ZywOo and apEX … until 2028,” dated 19 August 2026, names Dan “apEX” Madesclaire, Mathieu “ZywOo” Herbaut, Shahar “flameZ” Shushan, William “mezii” Merriman and Robin “ropz” Kool:

https://vitality.gg/en-world/blogs/presse/legacy-becomes-legendary-team-vitality-prolonge-zywoo-et-apex-duo-francais-de-classe-mondiale-jusqu-en-2028

**Source discrepancy, not silently merged:** Valve's `live/2026/standings_global_2026_12_07.md` listed jL in Vitality's ranking roster, while the observed Skinory organization profile and official Vitality article listed apEX. Ranking/eligible cores can differ from organization profiles and historical contract announcements. This build explicitly uses **the Skinory organization roster snapshot**, not a blended or allegedly live official roster. The official article cross-checks identities; it is not proof of every affiliation on 9 December. Users can inspect the source link; a later researched snapshot would be a new version.

Official standings research link (not redistributed wholesale): https://github.com/ValveSoftware/counter-strike_regional_standings/blob/main/live/2026/standings_global_2026_12_07.md

Astralis had only four active names in the observed compilation and is not made playable by inventing a fifth. Other nonselected clubs are outside this subset. No missing slots are filled with falsely attributed real people.

## What is and is not factual

**Sourced:** professional handles, the chosen source's starting organization affiliations, selected full names and nationalities, source ranking metadata and source-listed coach handles where included.

**Modeled:** all skill attributes, potential, overall, assigned tactical roles, ELO, reputation, form, morale, fatigue, development age, salaries, buyouts, contract durations, budgets, facilities, staff ratings, sponsors, tournaments, scouting, results and simulated news. These are game parameters, **not** reported professional statistics, employment terms, finances or medical information. A role field is the manager game's primary role assignment, not a claim that a professional always plays that role.

No birth dates were verified for this release. Real-player cards therefore do not display a guessed age as factual. A numeric **modeled development age** is used internally for career development/aging. Missing full names/nationalities remain the handle / “Not verified,” never a generated biography.

All pro statistics begin at **zero** and accumulate only through this saved career. There is no fabricated historical match record. Starting a researched club provides a **simulated** €1,500,000 operating allocation, not its real bank balance.

**Generated content:** 96 academy intake players and 78 unsigned development prospects in real-club mode; founder mode additionally creates its own five starters and three prospects. Such players have `isReal: false`, `origin: generated`, and a visible **GENERATED** label. No real contracted professional is falsely listed as an initial free agent. Future affiliations and academy promotions are consequences of the game's management simulation, not live transfer reporting.

## Updates and saved careers

Everything needed to play is bundled locally. There is no scraping during play, paid API, account, live updater or runtime external request. Research links open only when clicked. Existing saves retain their original world and player identities, including v0.1 fictional careers; they are not rewritten into different people. Choose **New career → Manage a real club** to use this snapshot. The current career is preserved in Recovery before replacement.

For a future snapshot, update the dated data file and this source record, retain licensing/attribution, run `npm test`, and inspect every changed five-player lineup. Do not relabel the old snapshot as current merely by changing its date.
