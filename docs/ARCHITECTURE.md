# Architecture

## Implemented now

- `client/`: browser UI and rendering. `GameViewport` owns the Canvas and camera; `PlayWorld` mounts Rapier only after play begins; `Mansion` owns render geometry and `MansionCollisions` its physics colliders; `PlayerController` handles local input/nearby traces; `ClueObjects` renders the five authored props; `gameStore` holds transient session/case state.
- `shared/`: canonical organizations and serializable types plus a pure accusation gate for the one authored case. The browser currently calls it locally; this does not make the case server-authoritative.
- `public/audio/`: the static Persian opening narrator file. Captions and playback fallback are in `client/src/ui/OpeningCinematic.tsx`.
- `docs/`: status, tests, audio notes and forward-looking deployment notes.

There is no server process, persistent store, external AI API or dynamic TTS API in this version. The case and ending are authored; only the opening voice-over is a bundled generated audio asset. The browser session is local and transient.

## Target online boundary (planned, not shipped)

```text
Browser client (React / R3F / Rapier presentation)
         │ WebSocket: intent + authorized snapshots only
         ▼
Node.js / Colyseus authoritative rooms ── PostgreSQL (profiles, match records, lore)
         ├── narrative provider adapter (server-side, structured/validated output)
         ├── TTS provider adapter + object storage (server-side audio references)
         └── LiveKit/WebRTC voice (media plane separate from game-state WebSocket)
```

The browser should send intents, not trusted facts. The server must validate movement bounds, room membership, rate limits, clue reachability, mission prerequisites, organization/role visibility, accusation costs, elimination and win conditions. Private role/objective data should be delivered only to the owning client. A room snapshot must not include hidden state merely because the UI hides it.

## Proposed source boundaries

- `shared/`: schema-safe messages, organization/role/story template types, pure rules and validation shared by server/tests.
- `server/rooms/`: Colyseus room lifecycle, lobby, ready state, reconnection, authoritative simulation, anti-cheat/rate limits.
- `server/services/`: authentication, narrative/TTS adapters, profile/progression, storage and logging.
- `database/migrations/`: versioned SQL; migrations run from the server/deploy process, never from a browser.
- `client/src/game/`: rendering, input, HUD, local prediction and authorized snapshot interpolation.

Create these boundaries as the corresponding milestones are reached. Empty folders or interfaces must not be described as finished multiplayer, AI, security or persistence.

## Lore integrity and generated stories

Narrative output should use a versioned JSON schema and one of the authored incident/mission templates. Validate types, lengths, allowed organization IDs, objective keys and clue references. Reject or fall back to curated copy on invalid output. Store the validated story with the room for its lifetime. The rules engine must never consume generated prose as executable rules; server-owned templates decide what can happen.
