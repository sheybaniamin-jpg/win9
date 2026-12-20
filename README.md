# THE HOLLOW

An original, atmospheric mansion mystery game. This repository now contains a **playable East Wing investigation chapter**—opening cinematic, Persian narration, physical clues, evidence board and a local case ending. It is still not the complete online game described in the long-term design brief.

## Play locally

Requirements: Node.js 22.12+ and npm.

```bash
npm ci
npm run dev
```

Open the local Vite URL printed in the terminal. The main menu’s **Enter** button plays the opening cinematic and Persian narration; press **Esc** or **Space** to skip. In the wing, use **WASD** or the arrow keys to walk, **hold Shift** to run, **E** (or click) near a clue to examine it, **B** to open the Evidence Board, **M** for the floor plan, **scroll** to zoom, and **Esc** to pause. The menu also has a case file, organization archive, field guide, English/Persian interface toggle, and reduced-motion setting.

```bash
npm test       # shared-canon and map-navigation unit tests
npm run check  # TypeScript
npm run build  # production frontend build
```

## What is implemented

- Full-screen React + TypeScript interface with an original horror-game visual identity and English/Persian UI foundations.
- A real Three.js / React Three Fiber scene with Rapier physics, a collision-bounded walkable mansion wing, smooth third-person overhead camera, scroll zoom, and a custom, articulated investigator model (face, hair, clothing, accessories, and walk/idle motion).
- Five connected, procedurally assembled mansion spaces: Grand Hall, Library, East Foyer, North Gallery, and Entrance Vestibule. The level uses hand-authored geometry, instanced wood flooring, furniture, portraits, windows, sconces, and chandelier lighting; there are no downloaded or copyrighted art assets.
- A 24-second opening cinematic with a moving double entrance, camera travel, a real bundled Persian voice-over, synchronized subtitles, mute, autoplay-block fallback and skip controls. See [audio notes](docs/AUDIO.md).
- A playable authored case: five physical 3D traces with uncertainty/reliability, proximity examination, a board that unlocks after three traces, organization accusations, a two-mistake credibility limit and two endings. Case state is local to the browser and resets when a new run starts.
- A local exploration HUD, live room tracking, pause flow, and an in-game floor plan. Menu and session buttons have regression tests.
- Canonical definitions for The Veil, The Archive, and The Covenant in `shared/`.

## Deliberately not represented as complete

This build still has no online rooms or authoritative server, randomized roles, multi-stage missions, elimination/spectating, bot opponents, generated match narrative, dynamic TTS backend, proximity voice chat, authentication, PostgreSQL, profiles, persistent progression, or gameplay ambient music/SFX. Online play remains labelled as unconfigured. The single case and its solution are authored content; no model or speech API runs at runtime. The opening voice is a pre-generated audio asset, not live/dynamic dubbing. See [the roadmap](docs/ROADMAP.md) and [architecture notes](docs/ARCHITECTURE.md).

## Repository map

```text
client/src/       React application, 3D scene, controls, interface
shared/src/       Canonical types and organization definitions
server/           Reserved for the future authoritative Colyseus service
database/         Reserved for future SQL migrations and persistence
docs/             Architecture, milestone roadmap, testing, deployment notes
```

## Project notes

- No API keys, external AI/TTS requests, microphone access, telemetry, or account data are used in this milestone.
- Runtime art is built from original Three.js geometry. It is intentionally a first visual slice; it is not a finished commercial character or a completed mansion map.
- The deployment guide explains how to preview this static client and what must be built before real online deployment. Do not expose this build as a multiplayer service.
