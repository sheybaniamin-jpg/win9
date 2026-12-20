# Testing and quality checks

## Automated checks available now

```bash
npm run check
npm test
npm run build
```

The current 12 tests cover menu/modal button flows, cutscene-to-game transitions, evidence-board access, store-level trace/accusation behavior, the pure case gate, organization canon and room-name lookup. TypeScript checks client and shared source. The production build verifies the static browser bundle and copies the Persian MP3 into `dist/audio/`.

## Manual M1 acceptance checklist

- [ ] Main-menu archive, case, controls and settings buttons open their panels; close buttons dismiss them.
- [ ] English/Persian toggle changes copy direction; reduced motion suppresses title-screen movement and interface animation.
- [ ] Enter starts the camera/door cinematic; verify Persian narration, matching captions, mute, blocked-autoplay prompt and Esc/Space skip.
- [ ] WASD/arrow keys move; diagonal speed is normalized; Shift runs; E or clicking a nearby trace opens its detail panel.
- [ ] Find at least three different traces; B opens the board; early accusation is disabled; a wrong accusation costs a mark; correct and failed endings work.
- [ ] Solid boundaries prevent leaving the mansion; room transitions, M floor plan, scroll zoom and Esc pause/resume work.
- [ ] Returning to menu and restarting resets case evidence and position.
- [ ] Check desktop and narrow viewport widths, WebGL/physics errors, loaded MP3, keyboard focus and map/panel overlap.

## Future acceptance tests (not available yet)

- Rules: role-count balance, role secrecy, evidence reliability, mission prerequisite ordering, accusation costs, elimination and server-owned win conditions.
- Rooms: 5–10 human players, concurrent-room isolation, host controls, reconnect, timeout cleanup and malformed/rate-limited messages.
- Narrative: schema rejection, allowed objective keys, lore constraints, match lifetime storage, provider timeout/fallback and proof that generated text cannot change game rules.
- Bots: observations only from valid perception, no hidden-role omniscience, deterministic policy tests, difficulty and personality behavior.
- Voice: permissions, mute, push-to-talk, distance attenuation, spectating denial, reconnect and real NAT/TURN networks.
- Persistence/security: auth/session tests, authorization, migration/restore, rate limits, secret scanning and account data deletion.
