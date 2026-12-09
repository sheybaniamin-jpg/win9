# Changes

## 0.2.0 — 9 December 2026

### A genuine beginning
- Added a title screen, Continue/Load/Import, explicit manager setup and real-club/founder modes.
- No automatic career/save creation on first launch. No seeded scrims, match history, player kills/rounds or pre-played wins/losses.
- Added first-day tasks and clear career start/date/record. Existing saves remain loadable and are preserved in Recovery before replacement.

### Researched roster identities
- Added 160 sourced professional identities / 32 real five-player clubs, defaulting to real-club setup.
- Added source dates, roster links, optional verified names/nationalities, factual/modeled separation, REAL PRO / GENERATED labels and database filters.
- Preserved the source compilation's CC BY-SA 4.0 license/attribution separately from MIT code; added full source/limitations/discrepancy record.
- No invented real-world salaries, ages, performance history or free-agent status. Unverified ages are hidden as facts; internal development ages remain game estimates.

### Actual 3D match presentation
- Added six local original PBR material sets (18 maps) on architecture, paving, crates, roofs and tactical equipment.
- Rebuilt the original operator as a 55-part UV-mapped GLB with rounded limbs/head/helmet, equipment, named pivots and cloth/metal maps.
- Added facade details and physically lit environment/reflections, UV density control, geometry batching and on-demand paused rendering.
- Added a close, event-driven Broadcast director by default; collision-aware follow camera and six camera choices. New series play at 1×.

### Gameplay fixes
- Initialized defensive hold timers: CT operators can actually move out of spawn rather than being blocked by an undefined timer.
- Recorded living-operator spacing in the authoritative simulation to reduce model stacking.
- Kept compact/full match equivalence, recorded events, deterministic seeking, economy, objective and career persistence invariants.
- Fixed input/change re-entrant rendering when filtering the database.
- Requested a redraw after resize/fullscreen while paused, instead of leaving a cleared WebGL buffer.

### Running and verification
- Added a dependency-free built-game local server and Windows launcher (Node required).
- Extended automated tests for every researched club, empty initial history, generated/factual provenance, shipped textures/UVs, camera placement, batching, defensive movement and spacing.
- See README.md for verified commands, exact paths, launch instructions and remaining limits. This is an original browser management/spectator game, not an official CS2 client or photorealistic FPS.
