# Milestone plan

The project is being built in slices. A feature is considered done only when its implementation can be run and tested; a roadmap entry is not evidence that it exists.

## Milestone 1 — architecture, menu, first 3D wing, movement — **implemented / verified locally**

- Vite + React + TypeScript shell, shared canon module, test/build scripts.
- Original main menu, case/archive/controls/settings panels, English/Persian UI toggle, reduced-motion setting.
- R3F + Three.js scene, Rapier fixed-world collisions, authored East Wing, custom investigator, keyboard movement, camera follow/zoom, room tracking, pause and floor plan.
- Verification: `npm run check`, `npm test`, `npm run build`.

**Known M1 gaps:** no interactive clue/missions yet; some furniture is visual-only; the character uses procedural meshes and transform animation rather than a skinned production model; no audio assets or composed soundscape; only one authored floor wing; no save/profile data.

## Milestone 2 — character and sensory pass — **not started**

- Replace/extend the procedural investigator with production-quality modular meshes, rigged facial controls, more expressions and animation transitions.
- Add custom character palette/outfit configuration and accessibility-aware camera options.
- Create original licensed audio or procedural sound design, spatial ambience, interaction feedback and an opening cinematic.
- Add a true interactive-object layer with authored interaction feedback; never claim unconfigured TTS is dynamic.

## Milestone 3 — shared rules and investigation loop — **not started**

- Add the three organization-specific rule templates, balanced role assignment, mission stages, evidence reliability, an investigation board, accusations and deterministic win-condition validation in server-compatible shared modules.
- Add gameplay rules as pure TypeScript with tests before connecting them to a network.
- Author the first multi-stage case so clues, objectives and an ending are playable rather than just menu copy.

## Milestone 4 — authoritative online service — **not started**

- Node.js + Colyseus service, room codes, lobby/readiness, reconnect handling, 5–10 player validation and multiple isolated rooms.
- Server owns roles, movement validation, evidence, mission state and match outcomes. Clients receive only information their player is allowed to know.
- Add integration tests that exercise two clients and malicious/invalid messages. Do not expose a client-only mock as multiplayer.

## Milestone 5 — match narrative and voice generation — **not started**

- Structured story-generation adapter on the backend, schema validation, lore-safe templates, bounded outputs and persistence for a match lifetime.
- Rules and faction distribution remain server-controlled; generated text cannot alter roles, actions, difficulty or winners.
- Secure TTS provider interface, generated-file storage, synchronized captions and an explicitly recorded fallback. No API key in client bundles.

## Milestone 6 — solo bots — **not started**

- Server-compatible bot policy with limited information, memory of legitimately observed clues, varied personalities, configurable difficulty, pathing, and tests for non-omniscience.
- Complete one-player sessions with 4–9 bots, missions, investigations and endings. Bot fill in online rooms remains host-opt-in.

## Milestone 7 — voice, profiles, persistence — **not started**

- WebRTC voice via a provider such as LiveKit, proximity attenuation, push-to-talk, mute and spectator restrictions.
- PostgreSQL migrations, authentication, profiles, XP, cosmetics, achievements, reputation and match records. Cosmetic progression must not change competitive rules.
- Personal room/customization and localization expansion.

## Milestone 8 — release readiness — **not started**

- Threat model, load/performance tests, monitoring, backups, TLS, deployment automation, WebSocket/WebRTC network validation and friend-play test plan.
- A versioned production setup guide with current provider requirements and real cost references before launch.
