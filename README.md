# OPERATION IRONFALL

A mid-scale, single-player, 3D first-person tactical military shooter built on a
custom-engine architecture over Three.js/WebGL2. No game engine, no external
assets — every mesh, texture, sound and animation is generated procedurally at
runtime.

**Run it**

```bash
npm run serve        # static server on :8080  (or: python3 -m http.server 8080)
```

Open `http://localhost:8080`, click **DEPLOY**, then **BEGIN INFILTRATION** (the
game uses pointer lock).

**Test the core simulation headlessly**

```bash
npm install && npm test   # 50 assertions: physics, A*, behavior trees, ballistics, weapon stats
```

---

## Feature Overview

| Domain | Implementation |
| --- | --- |
| Rendering | WebGL2, ACES filmic tonemapping (HDR pipeline), PMREM IBL generated from a procedural dusk sky, PCF-soft sun shadows with a player-following frustum, FogExp2, emissive lighting rigs |
| Weapons | Modular platform/attachment stat pipeline (5 player platforms, 7 attachments), fire-control FSM (semi/auto/burst), per-shot spread accumulation & recovery, spring-damper recoil (position + rotation + camera kick) |
| Viewmodel | Fully procedural weapon meshes, two-bone IK arms solved to grip anchors, sway/bob/lean/sprint/ADS blend trees, scripted reload timelines |
| Ballistics | Point-mass projectiles: quadratic drag, gravity drop, substep swept-ray integration (no tunneling), material penetration model (energy vs. resistance), damage falloff, hit-zone multipliers (head ×2.5) |
| Enemy AI | Perception (FOV cone + LOS raycasts + hearing events), high-level FSM (PATROL → INVESTIGATE → COMBAT → DEAD), behavior-tree engagement layer (reload gating, cover fighting, suppression retreat, flanking, advancing, searching), rank-based accuracy/reaction/aggression, suppression system |
| Navigation | Uniform-grid navmesh baked from static colliders, A\* (octile heuristic, binary heap, no corner cutting), string-pulled path smoothing, separation steering |
| Player | Capsule movement with auto-step, stance FSM (stand/crouch), sprint & stamina, lean, ADS FOV pipeline, camera kick springs, breathing/suppression tremor, delayed health regen, fall damage |
| Audio | 100 % synthesized WebAudio: layered gunshots, material-aware impacts & ricochets, footsteps, weapon mechanics, explosions, wind/rumble/drone ambience, radio stingers. HRTF panning + raycast occlusion filtering + adaptive music intensity |
| Level | Modular outpost (barracks, watchtower, comms relay, containers, sandbag emplacements, perimeter walls, extraction pad) with auto-generated cover points, patrol routes, interactables |
| Mission | Three-phase scripted operation (clear → demolish relay → hold extraction), radio chatter, intel pickups that reveal enemies on the tactical map, timed reinforcement waves, debrief with stats |
| UI | HUD (dynamic crosshair, hitmarkers, suppression overlay, compass, killfeed, objectives), tactical map canvas, loadout screen with attachment slots & stat preview, settings (sensitivity, FOV, shadow quality, render scale, volume, profiler overlay) |

## Controls

| Input | Action | Input | Action |
| --- | --- | --- | --- |
| WASD | Move | LMB | Fire |
| Mouse | Look | RMB | Aim (ADS) |
| Shift | Sprint | R | Reload |
| C | Crouch | F | Fire mode |
| Q / E | Lean | 1–4 / wheel | Switch weapon |
| Space | Jump | G | Frag grenade |
| H | Medkit | E | Interact / plant |
| TAB | Tactical map | ESC | Pause |

## Architecture

```
js/
├── core/utils.js          springs, timers, pools, RNG, event bus
├── engine/
│   ├── renderer.js        WebGL2 pipeline, sky shader, PMREM IBL, shadow focus
│   ├── physics.js         spatial-hash broadphase, swept-AABB, slab raycasts
│   ├── input.js           pointer-lock mouse, key edges, wheel
│   └── audio.js           procedural synthesis + HRTF + occlusion
├── world/
│   ├── materials.js       PBR material library (procedural canvas textures)
│   └── level.js           Outpost Ironfall geometry + tactical data
├── weapons/
│   ├── data.js            platforms, ammo types, attachments, stat pipeline
│   └── weaponSystem.js    fire control FSM, viewmodel, two-bone IK arms
├── gameplay/
│   ├── player.js          FPS controller, stances, damage model
│   ├── ballistics.js      projectile simulation + penetration + hit resolution
│   ├── effects.js         pooled tracers, impacts, blood, explosions, smoke
│   ├── mission.js         objective chain, waves, radio chatter
│   └── hud.js             DOM HUD + tactical map
├── ai/
│   ├── navgrid.js         grid bake + A* + string pulling
│   ├── behaviorTree.js    Sequence/Selector/Condition/Action/decorators
│   └── enemy.js           perception, FSM+BT hybrid, combat actions, soldier rig
└── main.js                boot, state machine, game loop, grenades, menus
```

### Design notes

- **FSM + BT hybrid** — the FSM owns long-horizon tactical state (patrol/alert/
  combat); the behavior tree owns moment-to-moment combat decisions and is reset
  on every FSM transition, avoiding stale `running` branches.
- **Deterministic ownership in ballistics** — every projectile carries
  `ownerEntity`; raycasts ignore the shooter, so friendly/self hits are
  impossible while pass-through penetration is governed by material energy.
- **Auto-step collision** — low curbs (≤ 0.42 m) don't block horizontal sweeps;
  the vertical pass seats actors on top. Higher geometry blocks normally, which
  prevents wall-climbing.
- **Nav bake excludes elevated geometry** (roofs, platforms, upper containers)
  so enemies path *under* structures.
- **Everything is data-driven** — adding a weapon is one entry in `WEAPONS`,
  an attachment one entry in `ATTACHMENTS`; the stat pipeline composes them.

## Performance

- Spatial hash broadphase for both statics and dynamics
- Object pools for bullets, tracers, sparks, sprites, decals
- Single directional shadow cascade with a tight, player-following frustum
- Distant tracer/sound culling, per-frame dynamic-hash rebuild is O(n) over <64 bodies
- `npm test` exercises the simulation headlessly (physics, nav, AI trees, ballistics)
