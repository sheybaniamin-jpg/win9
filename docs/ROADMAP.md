# Milestone plan

The project is built in slices. A feature is called complete only when it runs and is tested. This build now has a playable authored opening case; it is **not** the complete online game.

## Milestone 1 — architecture, menu, first 3D wing, movement — **implemented / verified locally**

- Vite + React + TypeScript, shared canon, English/Persian menu, working modal buttons, field guide, settings and regression tests.
- R3F + Three.js mansion scene, Rapier fixed-world collisions, five connected East Wing spaces, custom procedural investigator, movement, follow/zoom camera, room tracking, pause and floor plan.
- Verification: `npm run check`, `npm test` (12 tests), `npm run build`, `npm audit`.

## Local playable investigation chapter — **implemented as a client-only vertical slice**

- Five 3D physical evidence props, proximity examination/click interaction, evidence reliability, Evidence Board, three-trace accusation gate, two-error cost and solved/failed endings.
- One authored case, local session state only. Pure case validation is tested in `shared/`, but this is not server-authoritative, multiplayer, generated, or persistent.
- Opening cinematic with moving entrance doors, camera travel, a bundled 24-second Persian narrator recording, timed captions, mute/autoplay fallback and skip.

## Milestone 2 — production character and sensory pass — **partial**

- The current investigator is a custom procedural mesh character with face/hair/clothing/accessory geometry and basic idle/walk transform animation.
- Still needed: production-quality rigged characters, expressive facial animation, modular customization, more unique character silhouettes, tested transitions, environmental soundscape, music and full spatial SFX.

## Milestone 3 — shared rules and investigation — **partial local slice only**

- The authored case and pure accusation gate are implemented for solo play.
- Still needed: server-compatible role distribution, faction objectives, complete multi-stage missions, broader evidence/contradiction rules, authoritative win conditions, progression hooks and match balancing.

## Milestone 4 — authoritative online service — **not started**

- Node.js + Colyseus, room codes, lobby/readiness, reconnect handling, 5–10 player validation and concurrent rooms.
- Server-owned roles, movement validation, evidence, mission state and outcomes; private state sent only to the owning player.
- Multi-client integration tests for disconnections, invalid messages and room isolation.

## Milestone 5 — generated match narrative and dynamic voice — **partial: static intro asset only**

- The opening Persian voice-over is a real bundled audio file with captions, documented in `docs/AUDIO.md`.
- Still needed: secure server-side TTS and narrative-provider adapters, structured schemas, lore/rule validation, storage, dynamic captions and a verified recorded fallback pipeline. No live AI/TTS API or key is configured; the opening case is authored text.

## Milestone 6 — solo bots — **not started**

- Server-compatible limited-information bot policies, perceptions, memory, personalities, pathing, difficulty and tests against omniscience.
- Complete one-player matches with 4–9 bots, missions and endings; online bot filling remains host opt-in.

## Milestone 7 — proximity voice and persistence — **not started**

- WebRTC voice, push-to-talk, distance attenuation, mute and spectator restrictions.
- PostgreSQL migrations, authentication, profiles, XP, cosmetics, achievements, reputation, match records and personal spaces.

## Milestone 8 — release readiness — **not started**

- Threat model, performance/load tests, monitoring, backups, TLS, deployment automation and friends-play tests.
- Update the deployment guide with selected providers, real prices and tested production network configuration before release.
