// ============================================================
// SMOKE TEST — exercises the headless-safe core systems:
// physics (raycast, swept movement, auto-step), navgrid A*,
// behavior trees, weapon stat pipeline, ballistic simulation.
// Run: npm test
// ============================================================
import * as THREE from 'three';
import { PhysicsWorld, rayAABB } from '../js/engine/physics.js';
import { NavGrid } from '../js/ai/navgrid.js';
import { Sequence, Selector, Condition, Action, Inverter, Cooldown } from '../js/ai/behaviorTree.js';
import { computeStats, weaponScore, WEAPONS, ATTACHMENTS } from '../js/weapons/data.js';
import { BallisticSystem } from '../js/gameplay/ballistics.js';
import { Spring, Timer, Pool, clamp, wrapAngle, dampAngle, RNG } from '../js/core/utils.js';

let passed = 0, failed = 0;
function ok(cond, name) {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.error(`  ✗ FAIL: ${name}`); }
}
const V3 = THREE.Vector3;

console.log('— physics —');
{
  const world = new PhysicsWorld();
  // floor 20×20 at y=0, wall box at x=3
  world.addStatic(new V3(-10, -1, -10), new V3(10, 0, 10), 'dirt', { ground: true });
  const wall = world.addStatic(new V3(2.5, 0, -5), new V3(3.5, 3, 5), 'concrete', {});
  world.addStatic(new V3(6, 0, -1), new V3(7, 0.3, 1), 'concrete', {}); // curb (0.3 high)

  // raycast hits wall front face with normal -x
  const hit = world.raycast(new V3(0, 1.5, 0), new V3(1, 0, 0), 20);
  ok(hit && Math.abs(hit.dist - 2.5) < 0.01, `raycast distance to wall (got ${hit?.dist})`);
  ok(hit && hit.normal.x === -1, 'raycast normal faces ray');

  // raycast miss
  const miss = world.raycast(new V3(0, 1.5, 0), new V3(-1, 0, 0), 20);
  ok(miss === null, 'raycast misses open space');

  // line of sight blocked by wall
  ok(!world.lineOfSight(new V3(0, 1.5, 0), new V3(5, 1.5, 0)), 'LOS blocked by wall');
  ok(world.lineOfSight(new V3(0, 1.5, 0), new V3(1, 1.5, 3)), 'LOS clear in open');

  // swept AABB: drop onto floor, land grounded
  const aabb = { min: new V3(-0.3, 2, -0.3), max: new V3(0.3, 3.8, 0.3) };
  let res = null;
  for (let i = 0; i < 120; i++) res = world.moveAABB(aabb, new V3(0, -0.05, 0), {});
  ok(res.grounded, 'actor lands and is grounded');
  ok(Math.abs(aabb.min.y) < 0.02, `feet rest on floor (y=${aabb.min.y.toFixed(3)})`);

  // horizontal push-out from wall
  const walker = { min: new V3(0.7, 0.02, -0.3), max: new V3(1.3, 1.8, 0.3) };
  res = world.moveAABB(walker, new V3(1.5, 0, 0), {});
  ok(res.hitWall, 'wall blocks horizontal movement');
  ok(walker.max.x <= 2.5 + 0.02, `pushed out of wall (max.x=${walker.max.x.toFixed(2)})`);

  // auto-step over 0.3 curb: should mount and end up standing on top
  const stepper = { min: new V3(5.0, 0.02, -0.3), max: new V3(5.6, 1.82, 0.3) };
  for (let i = 0; i < 25; i++) {
    res = world.moveAABB(stepper, new V3(0.06, -0.02, 0), { stepHeight: 0.42 });
  }
  ok(stepper.min.x > 6.0, `auto-step crosses 0.3m curb (min.x=${stepper.min.x.toFixed(2)})`);
  ok(stepper.min.y > 0.2, `actor seated on curb top (y=${stepper.min.y.toFixed(2)})`);

  // rayAABB unit
  const r = rayAABB(new V3(0, 0, 0), new V3(1, 0, 0), new V3(5, -1, -1), new V3(6, 1, 1));
  ok(r && Math.abs(r.t - 5) < 1e-6, 'rayAABB slab distance');
}

console.log('— navgrid / A* —');
{
  const bounds = { min: new V3(-20, 0, -20), max: new V3(20, 0, 20) };
  const nav = new NavGrid(bounds, 1);
  const world = new PhysicsWorld();
  // obstacle wall with a gap at z in [-2,2]
  world.addStatic(new V3(-1, 0, -10), new V3(1, 3, -2), 'concrete', {});
  world.addStatic(new V3(-1, 0, 2), new V3(1, 3, 10), 'concrete', {});
  nav.bake(world);

  const wallCell = nav.worldToCell(0, -5);
  ok(nav.isBlocked(wallCell.x, wallCell.z), 'wall cells blocked');
  const gapCell = nav.worldToCell(0, 0);
  ok(!nav.isBlocked(gapCell.x, gapCell.z), 'gap cell open');
  const path = nav.findPath(new V3(-8, 0, 0), new V3(8, 0, 0));
  ok(Array.isArray(path) && path.length >= 2, `A* finds path around wall (${path?.length} waypoints)`);
  if (path) {
    // all segments clear
    let clear = true;
    for (let i = 0; i < path.length - 1; i++) if (!nav.segmentClear(path[i], path[i + 1])) clear = false;
    ok(clear, 'path is fully smoothed/clear');
    ok(path[0].distanceTo(new V3(-8, 0, 0)) < 1.5 && path[path.length - 1].distanceTo(new V3(8, 0, 0)) < 1.5, 'path endpoints match');
  }
  // unreachable (fully enclosed cell) returns best-effort array or null without throwing
  const trapped = nav.findPath(new V3(-8, 0, 0), new V3(1000, 0, 1000));
  ok(trapped === null || Array.isArray(trapped), 'out-of-bounds goal degrades gracefully');
}

console.log('— behavior tree —');
{
  const agent = { hp: 50, ammo: 10 };
  let fired = 0;
  const tree = new Selector(
    new Sequence(new Condition((a) => a.ammo <= 0), new Action(() => 'success')),
    new Sequence(new Condition((a) => a.hp < 80), new Action(() => { fired++; return fired < 3 ? 'running' : 'success'; })),
  );
  ok(tree.tick(agent, 0.016) === 'running', 'BT returns running mid-action');
  ok(tree.tick(agent, 0.016) === 'running', 'BT resumes running');
  ok(tree.tick(agent, 0.016) === 'success', 'BT completes action');
  agent.ammo = 0;
  ok(tree.tick(agent, 0.016) === 'success', 'BT selector falls through to empty-ammo branch');

  const inv = new Inverter(new Condition(() => true));
  ok(inv.tick(agent, 0.016) === 'failure', 'Inverter flips success→failure');
  const cd = new Cooldown(1, new Action(() => 'success'));
  ok(cd.tick(agent, 0.016) === 'success', 'Cooldown allows first pass');
  ok(cd.tick(agent, 0.016) === 'failure', 'Cooldown blocks repeat');
}

console.log('— weapon stat pipeline —');
{
  const base = computeStats('m4a1', []);
  const modded = computeStats('m4a1', ['suppressor', 'foregrip', 'ap_rounds', 'ext_mag']);
  ok(base.magSize === 30, 'base mag size 30');
  ok(modded.magSize === 45, `ext mag → 45 rounds (got ${modded.magSize})`);
  ok(modded.noiseRadius < base.noiseRadius * 0.5, 'suppressor cuts noise radius');
  ok(modded.recoilSide < base.recoilSide, 'foregrip reduces horizontal recoil');
  ok(modded.penetration > base.penetration, 'AP rounds raise penetration');
  ok(Math.abs(modded.shotInterval - 60 / modded.rpm) < 1e-6, 'shot interval derived from RPM');
  for (const id of Object.keys(WEAPONS)) {
    const s = computeStats(id, Object.keys(ATTACHMENTS));
    const sc = weaponScore(s);
    ok(s.magSize > 0 && sc.dps > 0, `${id} computes valid stats (dps ${sc.dps})`);
  }
}

console.log('— ballistics —');
{
  // stub context
  const world = new PhysicsWorld();
  world.addStatic(new V3(-50, -1, -50), new V3(50, 0, 50), 'dirt', { ground: true });
  world.addStatic(new V3(20, 0, -5), new V3(21, 4, 5), 'concrete', {});
  world.rebuildDynamicHash();

  const hits = [];
  const ctx = {
    physics: world,
    effects: { tracer() {}, impact(p, n, m) { hits.push({ type: 'impact', m }); }, blood() {}, explosion() {} },
    audio: { playImpact() {}, playExplosion() {}, playHitmarker() {}, playHeadshot() {}, playShot() {} },
    enemiesById: new Map(),
    enemies: [],
    player: { position: new V3(0, 1, 0), velocity: new V3(), stats: { hits: 0, headshots: 0, kills: 0 }, applyDamage() {}, addSuppression() {} },
    hud: { hitmarker() {}, killfeed() {} },
    events: { emit() {} },
  };
  // target dummy enemy
  const dummy = {
    id: 7, alive: true, position: new V3(10, 0, 0), rank: 'regular', rankName: 'Regular',
    takeDamage(dmg, zone) { hits.push({ type: 'hit', dmg, zone }); this.alive = false; return true; },
  };
  ctx.enemiesById.set(7, dummy);
  world.addDynamic('enemy:7', new V3(9.7, 0, -0.36), new V3(10.3, 1.78, 0.36), { entity: 7, material: 'flesh' });
  world.rebuildDynamicHash();

  const ball = new BallisticSystem(ctx);
  // shot 1: straight at dummy's chest
  ball.fire({ origin: new V3(0, 1.2, 0), direction: new V3(1, 0, 0), speed: 850, drag: 0.0004, damage: 30, penetration: 0.5, owner: 'player', weaponId: 'test', tracerColor: 0xffffff, maxDistance: 100 });
  for (let i = 0; i < 30; i++) ball.update(1 / 60);
  ok(hits.some((h) => h.type === 'hit'), 'bullet damages dummy');
  const hit = hits.find((h) => h.type === 'hit');
  ok(hit && Math.abs(hit.dmg - 30) < 3, `damage value delivered (${hit?.dmg?.toFixed(1)})`);

  // shot 2: drop test — bullet aimed flat at distant ground should fall short of straight line
  hits.length = 0;
  dummy.alive = true;
  ball.fire({ origin: new V3(0, 1.6, -20), direction: new V3(0, -0.0001, -1).normalize(), speed: 850, drag: 0.0004, damage: 30, penetration: 0.5, owner: 'player', weaponId: 'test', maxDistance: 400 });
  let steps = 0;
  while (ball.bullets.length && steps < 600) { ball.update(1 / 60); steps++; }
  ok(steps < 600, 'bullet resolves within time budget');

  // shot 3: wall stop (remove dummy body first)
  hits.length = 0;
  world.removeDynamic('enemy:7');
  world.rebuildDynamicHash();
  ball.fire({ origin: new V3(0, 1.5, 0), direction: new V3(1, 0, 0), speed: 850, drag: 0.0004, damage: 30, penetration: 0.1, owner: 'player', weaponId: 'test', maxDistance: 100 });
  for (let i = 0; i < 60; i++) ball.update(1 / 60);
  ok(hits.some((h) => h.type === 'impact' && h.m === 'concrete'), 'bullet impacts concrete wall');
  ok(!hits.some((h) => h.type === 'hit'), 'low-pen bullet stops at wall');
}

console.log('— core utils —');
{
  const s = new Spring(120, 14, 0);
  s.target = 1;
  for (let i = 0; i < 200; i++) s.update(1 / 60);
  ok(Math.abs(s.value - 1) < 0.01, 'spring converges to target');
  const s2 = new Spring(140, 13, 0);
  s2.impulse(5);
  let peak = 0;
  for (let i = 0; i < 120; i++) { s2.update(1 / 60); peak = Math.max(peak, s2.value); }
  ok(peak > 0.1 && s2.value < 0.05, 'spring impulse decays (recoil recovery)');

  const t = new Timer(1);
  ok(!t.tick(0.5), 'timer not done at half');
  ok(t.tick(0.6), 'timer completes');
  ok(Math.abs(wrapAngle(Math.PI * 3) - Math.PI) < 1e-6 || Math.abs(wrapAngle(Math.PI * 3) + Math.PI) < 1e-6, 'angle wrap');
  const pool = new Pool(() => ({ v: 0 }), (o) => { o.v = 0; }, 2);
  const a = pool.acquire(); a.v = 5;
  pool.release(a);
  const b = pool.acquire();
  ok(b.v === 0, 'pool resets on release');
  const rng = new RNG(42);
  ok(rng.next() !== rng.next(), 'RNG produces sequence');
  ok(clamp(5, 0, 1) === 1 && clamp(-5, 0, 1) === 0, 'clamp');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
