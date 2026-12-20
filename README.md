# THE HOLLOW

An original, atmospheric mansion mystery game. This repository currently contains **Milestone 1: a playable 3D mansion-exploration slice**—not the complete online game described in the long-term design brief.

## Play locally

Requirements: Node.js 22.12+ and npm.

```bash
npm ci
npm run dev
```

Open the local Vite URL printed in the terminal. Use **WASD** or the arrow keys to walk, **hold Shift** to run, **scroll** to zoom, **M** to open the floor plan, and **Esc** to pause. The main menu has a handcrafted case file, organization archive, field guide, English/Persian interface toggle, and reduced-motion setting.

```bash
npm test       # shared-canon and map-navigation unit tests
npm run check  # TypeScript
npm run build  # production frontend build
```

## What is implemented

- Full-screen React + TypeScript interface with an original horror-game visual identity and English/Persian UI foundations.
- A real Three.js / React Three Fiber scene with Rapier physics, a collision-bounded walkable mansion wing, smooth third-person overhead camera, scroll zoom, and a custom, articulated investigator model (face, hair, clothing, accessories, and walk/idle motion).
- Five connected, procedurally assembled mansion spaces: Grand Hall, Library, East Foyer, North Gallery, and Entrance Vestibule. The level uses hand-authored geometry, instanced wood flooring, furniture, portraits, windows, sconces, and chandelier lighting; there are no downloaded or copyrighted art assets.
- A local exploration HUD, live room tracking, pause flow, and an in-game floor plan.
- Canonical definitions for The Veil, The Archive, and The Covenant in `shared/`.

## Deliberately not represented as complete

This build has no online rooms or authoritative server, role assignment, evidence board, accusation rules, mission simulation, elimination/spectating, AI bots, generated match narrative, dynamic TTS, voice chat, authentication, PostgreSQL, profiles, or persistent progression. Online play is labelled as unconfigured in the UI. The incident shown is authored static text; no model or speech API is called. See [the roadmap](docs/ROADMAP.md) for the milestone sequence and [the architecture notes](docs/ARCHITECTURE.md) for the intended server boundary.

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
