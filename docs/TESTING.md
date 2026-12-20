# Testing and quality checks

## Automated checks available now

```bash
npm run check
npm test
npm run build
```

The current unit tests cover the canonical three-organization dataset and room-name lookup boundaries. TypeScript checks both client and shared source. The production build verifies the static browser bundle.

## Manual M1 acceptance checklist

- [ ] Main menu loads with the local incident, archive, case file, field guide and settings actions.
- [ ] English/Persian toggle changes copy direction; reduced motion suppresses title-screen movement and interface animation.
- [ ] Entering the wing shows the investigator and a responsive HUD.
- [ ] WASD and arrow keys move; diagonal movement is normalized; Shift runs.
- [ ] Solid exterior and inner walls prevent leaving the mansion; door openings connect all five map areas.
- [ ] Camera tracks smoothly, scroll changes zoom, M toggles the floor plan, and Esc opens/resumes the pause screen.
- [ ] Returning to the menu and starting again resets the local exploration position.
- [ ] Build in a desktop browser and watch for WebGL/physics errors, then repeat at narrow/mobile viewport widths for UI overflow.

## Future acceptance tests (not available yet)

- Rules: role-count balance, role secrecy, evidence reliability, mission prerequisite ordering, accusation costs, elimination and server-owned win conditions.
- Rooms: 5–10 human players, concurrent-room isolation, host controls, reconnect, timeout cleanup and malformed/rate-limited messages.
- Narrative: schema rejection, allowed objective keys, lore constraints, match lifetime storage, provider timeout/fallback and proof that generated text cannot change game rules.
- Bots: observations only from valid perception, no hidden-role omniscience, deterministic policy tests, difficulty and personality behavior.
- Voice: permissions, mute, push-to-talk, distance attenuation, spectating denial, reconnect and real NAT/TURN networks.
- Persistence/security: auth/session tests, authorization, migration/restore, rate limits, secret scanning and account data deletion.
