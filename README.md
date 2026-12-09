# ANGEL CS2 MANAGER
### THE ULTIMATE COUNTER-STRIKE ESPORTS SIMULATOR

An original, browser-based **Counter-Strike esports management game**, with a persistent competitive world and an event-driven Three.js match spectator. No football, no mandatory backend, no paid APIs, no proprietary CS2 assets.

**Release: 0.1 — playable core.** This is an integrated, expandable implementation of the career → management → competition → match → report → save loop, **not a claim that every advanced feature in the full design brief is finished**. The exact scope and limitations are below.

## Run locally

Requirements: **Node.js 20.19+ or 22.12+**, npm, and a current desktop browser. WebGL2 is recommended; actual-event 2D tactical playback is available when WebGL cannot initialize.

```bash
npm ci
npm run dev
```

Open **http://localhost:5173**. Vite binds to `0.0.0.0` and accepts Arena's `.e2b.app` preview hosts. All browser assets, modules, fonts and models come from the same origin. There are **no runtime API keys, third-party CDN requests, accounts or servers to configure**.

Production build:

```bash
npm run build
npm run preview
```

Open the URL printed by Vite (normally http://localhost:4173). Deploy the contents of `dist/` to a static host. Hash-based navigation needs no server-side routing rules. Keep the same URL/origin to keep access to the same local saves.

**Do not double-click `index.html` using `file://`.** ES modules, model loading and browser storage require an HTTP origin.

## Play your first career

1. First launch opens a ready-to-play **Angel Esports** career. Its two pre-season scrims were actually round-simulated; initial form/statistics are not decorative numbers.
2. Open the ANGEL logo or manager profile for the **main menu**. Choose **New career** to set your manager, name, tag, region, color, crest and starting investment. A rolling recovery checkpoint protects the previous career.
3. In **First team**, inspect the starting five and role coverage. Recruit a free agent or a contracted player in **Transfers**. Accepted signings join the **bench**; select a player to replace in the lineup. Starters cannot simply be released and leave a broken five-player match.
4. In **Training**, choose one of ten programs and an intensity. Development, fatigue and recovery happen on **Continue**, not on a fake real-time timer.
5. Set the attacking playbook, defense, aggression and buy policy under **First team → Tactical playbook**.
6. **Prepare for match** advances through the required career days, charging payroll, progressing scouting, developing players and resolving AI fixtures. You cannot accidentally advance past an unplayed user fixture.
7. Enter the server. The series is simulated once, deterministically. The spectator replays those exact positions, shots, grenades, deaths, buys and bomb events. Change cameras, pause, seek, select operators, jump rounds or increase speed.
8. **Finish & view report** commits the result exactly once: ELO, form, morale, statistics, sponsor bonuses, tournament standings and next-round qualification update. You may skip the remaining playback; this does **not** invent another result.
9. Advance the calendar, scout, train, upgrade, secure partners and enter another event. New circuits open every 42 career days; calendar-year changes start a new competitive season without resetting your finances, development, contracts or career totals.

If you have no official fixture, **Match center → Arrange practice match** books a fully simulated BO1 against a selected AI organization for €750. Practice affects form, fatigue, statistics and ELO, but pays no qualification points or tournament prizes.

## Implemented and connected

### Career and competitive world
- 33 fictional organizations, **342 generated players**, five geographic scouting regions, first teams and academy players.
- Player profiles: identity, nationality, age, five CS roles, 12 attributes, overall, hidden/scouted potential, weekly salary, contract duration, market value, form, morale, fatigue, experience, confidence, Observatory knowledge, match statistics and transfer history.
- Daily attribute growth with age, fatigue and potential limits; academy/facility/coaching bonuses; rest and availability issues.
- Independently resolving AI matches using **the same round engine** as user matches, without retaining expensive replay frames.
- Weekly AI free-agent recruitment and releases, academy promotion, coaching investment, financial reserves and player development. AI clubs do not make unsolicited bids for your contracted players in this version.
- ELO rankings, qualification points, seasonal records, player rankings, real-event news and repeated-opponent rivalries.
- Your complete compact career results and completed tournament brackets persist. Global results are a rolling feed, not an infinitely growing replay database.

### Management
- Editable organization identity, six original crests, current first-team and academy rosters, bench selection and player role assignment.
- Contracted-player transfers at the selling club's asking price; salary negotiation with a binding agent minimum; free-agent and renewal bonuses; 1–3-year deals; four-week release severance.
- A selling AI club promotes a real replacement; invalid lineups and unaffordable transactions are rejected before mutating the career.
- Coach, analyst, scout and performance-coach recruitment. Coaching affects development, analysts affect match preparation, scouts affect assignment cost/duration, and performance staff reduce fatigue.
- Four facility types, five levels each, permanent benefits and daily upkeep.
- Five reputation-gated sponsors, up to three active contracts, signing bonuses, weekly payments and match-win bonuses.
- Daily payroll/overhead/merchandise, transfer and investment spending, sponsor/prize income, actual balance chart, category filters and CSV ledger export. Organization finances use **EUR**; server equipment economy uses **USD-style credits**.
- Scouting assignments take actual career days and verify real potential for regional prospects. Search, filters, pagination and player shortlists use the saved database.

### Tournaments
- Six recurring event identities across local, regional, national, international and major-level categories; amateur through Tier 1.
- Binding reputation requirements, capacity, registration fees, start dates and participant lists.
- Single elimination, two-life double elimination, round robin, Swiss into playoffs, groups into playoffs and qualifiers.
- Actual fixtures, dynamically generated later rounds, standings, brackets, champion selection and one-time top-four prize distribution.
- BO1, BO3 and BO5. Tier 1 grand finals use BO5.
- **Double elimination is a record-paired two-life format**, not a reproduction of a specific organizer's fixed upper/lower bracket. Swiss pairs by record and avoids previous opponents where possible; the top four enter playoffs. Qualification points are tracked, but registration is reputation-gated rather than a licensed real-world qualification circuit.

### Match engine
- Real ten-player, T/CT, MR12 round simulation; side switching; first to 13 in regulation; MR3 overtime blocks after 12–12.
- Starting cash, half-time and overtime resets, capped balances, loss bonuses, win/kill/plant/defuse rewards, surviving equipment, pistol/eco/half/full buys, force/conservative policies, armor, kits and utility.
- Pistols, SMGs, rifles, sniper rifles, shotgun and machine-gun definitions with cost, damage, range, accuracy, recoil abstraction and kill reward.
- Navigation-graph movement; shared solid sight blockers; cover; A-site elevation; map knowledge; role-sensitive purchases and routes.
- Structured default, rush A, mid/B split, fake and patient contact; defensive crossfires, aggressive mid, retake setups, information-triggered rotations, IGL calls and save decisions.
- Attribute-weighted initiative, aiming, headshots, range/armor/cover damage, assists, flash assists, smoke obscuration, explosive utility, bomb drop/recovery, planting, defusing, explosions, retakes and clutch accounting.
- K/D/A, ADR, KAST, HS%, first kills/deaths, clutches, multikills, utility damage, flash assists, original impact rating, MVP, economy and side-performance reports.

### Spectator
- Three.js/WebGL2, one complete **original Observatory layout**, and ten instances of the original locally supplied **GLB operator**.
- Procedural walking, weapon class changes, recoil/muzzle flashes, tracers, grenade arcs, smoke, planting/defusing poses, death transitions and bomb indicators from the replay data.
- Tactical/isometric, free orbit/pan/zoom, follow, first-person and cinematic cameras; click a model or roster row to select.
- Play/pause, 0.5×–16× speeds, map/round selection, timeline navigation, restart and event seeking.
- Live score, side labels, timer, HP, armor, weapons, cash, K/D/A scoreboard, kill feed, planting/defusing progress and event history.
- Low/medium/high/ultra settings, resolution scaling, shadows, procedural texture resolution, operator/effects detail, FPS/draw-call display, original opt-in Web Audio effects and reduced-motion preference.
- Shared geometry, instanced environmental details and smoke, pooled tracers/grenades, and explicit WebGL/resource disposal when leaving the viewer.

### Interface and persistence
All navigation destinations have live saved data/actions: Dashboard, Organization, First team, Academy, Player database, Transfers, Scouting, Staff, Training, Facilities, Finances, Sponsors, Competitions, Calendar, Rankings, Match center, 3D spectator, Statistics, Newsroom, History and Settings.

- Transactional **IndexedDB** autosave after career decisions; three manual slots; rolling recovery slot before new/load/import; JSON backup import/export.
- Pending series and playback progress persist (periodic playback checkpoint every 20 seconds and best-effort on page exit). The latest **two completed full-series replays** are retained; compact personal match history and career player totals remain.
- Settings in **LocalStorage**. English gameplay; prepared translation module and an explicitly labeled Persian RTL **navigation preview**, not a claim of a complete Persian translation.
- Keyboard shortcuts, focus-trapped dialogs, Escape to close, focus outlines, usable narrow layouts and reduced-motion support.

## Controls

| Context | Control |
| --- | --- |
| Anywhere | `Ctrl/Cmd K`: player/page search |
| Anywhere | `Ctrl/Cmd S`: save/load dialog |
| Dialog | `Esc`: close; `Tab`/`Shift Tab`: focus navigation |
| Spectator | `Space`: pause/resume |
| Spectator | `←` / `→`: seek 10 seconds |
| Spectator | `Tab`: live scoreboard |
| Spectator | `1`–`5`: tactical, free, follow, POV, cinematic |
| Free camera | Left drag orbit, right drag pan, scroll zoom |
| Spectator | Click an operator or roster row to follow |

## Save safety and data retention

Saves live in IndexedDB database `angel-cs2-manager`, object store `saves`, schema version 1. No game data is uploaded.

- **Export a JSON backup** before changing devices/origins, clearing browser data, or using private browsing. A different preview URL can be a different storage origin.
- Manual slots are independent snapshots. Overwriting is an explicit action. Loading another career or starting a new one first saves the current state into the loadable `recovery` checkpoint.
- A scheduled fixture blocks time advancement. A pending match freezes roster/tactical changes and cannot be committed twice.
- Expiring starting-player contracts receive a seven-day emergency extension at 10% higher wages to avoid an impossible lineup; bench/academy contracts may expire into free agency. Renew in advance to avoid the surcharge.
- The last 1,000 financial transactions, 500 global match summaries and 180 news items are retained. Balances and career player totals are cumulative; your compact personal results and completed brackets are not trimmed.
- This is a single-tab, local-first game. Avoid playing the same career simultaneously in two tabs; there is no cloud conflict resolution.

## Test

No browser required for the deterministic engine, career, tournament and IndexedDB tests:

```bash
npm test
```

Browser integration tests:

```bash
npx playwright install chromium
# On Linux machines without browser system libraries:
# npx playwright install --with-deps chromium
npm run test:e2e
```

The Playwright configuration starts/reuses the Vite server automatically. The tests cover all destinations, real signing/rejection/lineup workflows, renewals, editable identity, tactical instructions, training, sponsors, manual/recovery saves, JSON export/import and invalid-import rejection, settings/RTL, a WebGL match and reload, narrow layout, and a forced non-WebGL fallback.

**Verified on 9 December 2026:** clean `npm ci` (zero audit vulnerabilities), **35/35 Node tests**, `npm run build`, and **8/8 Playwright tests against the production preview**. The sandbox browser used Chromium with software WebGL/SwiftShader; this verifies rendering and interactions, not a GPU FPS guarantee. A separate 45-day career smoke test completed 16 user series, all six initial events and the opening of the next circuit, validating the career after every step.

For an already installed Chromium or a remote local development server:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium npm run test:e2e
BASE_URL=http://127.0.0.1:5173 npm run test:e2e
```

Run `npm run build` as the production-bundle check. Browser-test captures and generated build files are ignored by Git.

## Exact source paths

```text
index.html                       HTML entry point
package.json                     Scripts and dependencies
package-lock.json                Reproducible npm dependency graph
vite.config.js                   Build, chunking and preview-host configuration
playwright.config.js             Browser integration-test configuration
src/
  main.js                        Startup, routing, commands, forms, saves and UI lifecycle
  styles.css                     Responsive interface, dialogs, spectator and RTL styling
  game/
    constants.js                 Roles, attributes, training, tactics, facilities, sponsors, equipment
    random.js                    Seeded PRNG and numeric helpers
    map.js                       Original shared navigation, blockers, cover and elevation
    stats.js                     Career statistics, overall and original player rating
    world.js                     Fictional organizations, players, staff and initial career
    services.js                  Ledger, news, ELO, history and fixture lookup
    tournaments.js               Pairings, fixtures, formats, standings, progression and prizes
    match-engine.js              Actual seeded 5v5 round/economy/tactical/bomb simulator
    actions.js                   Validated management decisions and daily world progression
    persistence.js               IndexedDB, save validation and JSON export
  spectator/
    playback.js                  Pure, seekable event/frame sampling
    map-scene.js                 Original Three.js architecture and procedural textures
    viewer.js                    GLB loading, render lifecycle, cameras and event effects
    audio.js                     Original opt-in Web Audio synthesis
  ui/
    helpers.js                   Escaping, formatting, original crests/portraits and components
    icons.js                     Tree-shaken Lucide SVG registry
    i18n.js                      Local settings, dictionary and RTL switch
    layout.js                    Navigation, top bar, main shell and career time controls
    dashboard.js                 Connected career dashboard
    roster.js                    Roster, contracts, tactics, market, scouting and academy
    organization.js              Identity, training, staff, facilities, sponsors and finances
    competition.js               Events, brackets, rankings, calendar, reports, history and media
    spectator.js                 Live replay HUD and spectator controls
    tactical-map.js              Canvas rendering of shared original map data
    settings.js                  Functional graphics/audio/language/preferences screen
    dialogs.js                   New career, menu, saves, negotiations and contextual dialogs
public/
  angel.svg                      Original app mark
  images/observatory.jpg          Original generated environment concept art
  models/operator.glb            Original 17-part, named-pivot operator model
scripts/create_operator.py       Reproducible GLB generator (Python standard library only)
tests/
  engine.test.js                 Seed, rounds, economy, stats, map and replay invariants
  career.test.js                 Management, payroll, contracts, training, scouting and seasons
  tournaments.test.js            Complete progression for every supported event format
  persistence.test.js            Actual IndexedDB API using fake-indexeddb for Node
  browser/game.spec.js           Playwright end-to-end career and spectator workflows
ASSETS.md                        Asset provenance and model regeneration
THIRD_PARTY_NOTICES.md            Dependency and font licenses
LICENSE                          Original project-code license
```

Complete code is in these files, rather than an unmaintainable single HTML/JavaScript document.

## Simulation/replay architecture

`world.js` creates serializable plain data. Validated `actions.js` operations mutate it; `services.js` records connected financial/news/ranking effects. Tournaments own their fixtures and stage progression. **There is no separate spectator winner generator.**

```text
Seed + two real five-player lineups + attributes + tactics + shared map
                              ↓
                  match-engine.simulateSeries()
                              ↓
       rounds / equipment / timestamped events / position-health frames
                      ↙                     ↘
      playback.sampleMap(time)          finishMatch()
                 ↓                            ↓
       viewer + live HUD             standings, ELO, stats,
                                      news, prizes, autosave
```

World-only fixtures run the identical engine with frame retention disabled. User matches retain one-second simulation snapshots; rendering interpolates **positions**, never future health or independently chosen kills. The simulator's units, accuracy/recoil, utility and visibility are purposeful abstractions, not the Source 2 engine.

To regenerate the original operator (not needed to run):

```bash
npm run assets:model
```

## Deliberate limits / next phases

The playable foundations of phases 1–5 are connected; phase 6 expansion is **not** complete.

- **One original map**, not five recreated proprietary maps. BO3/BO5 repeat Observatory with new seeds, side starts and economies; the UI says so. A real multi-map pool, vetoes and additional original layouts are next.
- Stylized low-poly operators and procedural poses, not motion-captured character animation, ragdolls or copied CS2 models. The dashboard concept image is artwork, not a claim of the live renderer's fidelity.
- Graph movement, abstracted shooting and shared blockers/cover, not per-triangle ballistics, advanced grenade bouncing, weapon pickups, destructible geometry, a learned tactical AI or a complete Source 2 rules recreation.
- Strategies are selected **before** the series. Playback is read-only; no mid-round manager intervention can retroactively change a precomputed result.
- Transfers use fixed club asking prices and negotiable wages; no bidding auctions, loans, player-agent relationship simulation, cross-club AI bidding or contract clauses yet.
- Youth development and aging are implemented, but retirement/replacement cohorts, deep personality models, full medical/mental-health simulation and a fully researched real-player database are not.
- Scouting reports, injuries, financial distress and rivalries are rule-based consequences; not an external media API or generative text service.
- No multiplayer, cloud saves, Steam integration or official live esports data. Audio is original synthesized effects, not licensed music or broadcast commentary.
- Browser tests establish functioning flows, not a claim of exhaustive balancing, accessibility certification or a hardware-wide FPS guarantee.

See [ASSETS.md](ASSETS.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). This is an independent, unofficial project; Counter-Strike/CS2 trademarks belong to their respective owners.
