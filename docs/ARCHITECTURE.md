# Architecture

## Implemented now

- `client/`: browser UI and real-time rendering. `GameViewport` owns the Canvas and Rapier world; `Mansion` owns scene geometry; `PlayerController` owns local keyboard input and the local physics body; `gameStore` holds transient menu/session presentation state.
- `shared/`: serializable domain interfaces and canonical definitions for the three organizations. `organizations.ts` is imported by the archive UI and is intended to be consumed by future services.
- `docs/`: status, test instructions and forward-looking deployment notes.

There is no server process, persistent store or external API in this version. The browser session is local and transient. The hard-coded opening incident is presentation text, not AI output.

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
