// ============================================================
// MAIN — boot, menus, game-state machine, fixed-step loop,
// system wiring, grenades, interactables, debrief.
// ============================================================
import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { PhysicsWorld } from './engine/physics.js';
import { AudioEngine } from './engine/audio.js';
import { InputManager } from './engine/input.js';
import { EventBus, Timer, clamp, rand, choice, lerp, damp, Spring } from './core/utils.js';
import { buildLevel } from './world/level.js';
import { NavGrid } from './ai/navgrid.js';
import { Enemy } from './ai/enemy.js';
import { PlayerController } from './gameplay/player.js';
import { BallisticSystem } from './gameplay/ballistics.js';
import { EffectsSystem } from './gameplay/effects.js';
import { WeaponSystem } from './weapons/weaponSystem.js';
import { WEAPONS, ATTACHMENTS, computeStats, weaponScore } from './weapons/data.js';
import { MissionController } from './gameplay/mission.js';
import { HUD } from './gameplay/hud.js';

// ---------- global game context ----------
const ctx = {
  renderer: null, physics: null, audio: null, input: null,
  player: null, weapon: null, ballistics: null, effects: null,
  mission: null, hud: null, level: null, navGrid: null,
  enemies: [], enemiesById: new Map(),
  events: new EventBus(),
  time: 0,
  settings: {
    sensitivity: 1, fov: 90, shadow: 2048, scale: 1, volume: 0.8, profiler: false,
  },
  state: 'MENU', // MENU | BRIEFING | PLAYING | PAUSED | DEBRIEF | LOADOUT | SETTINGS | HELP
};
window.__game = ctx;

const GRENAD = { count: 2, max: 4 };
const MEDKITS = { count: 1, max: 3 };
const grenades = [];

// ============================================================
// BOOT
// ============================================================
function boot() {
  const canvas = document.getElementById('game');
  ctx.renderer = new Renderer(canvas);
  ctx.physics = new PhysicsWorld();
  ctx.audio = new AudioEngine();
  ctx.input = new InputManager(canvas);
  ctx.hud = new HUD();
  ctx.player = new PlayerController(ctx);
  ctx.ballistics = new BallisticSystem(ctx);
  ctx.effects = new EffectsSystem(ctx);
  ctx.weapon = new WeaponSystem(ctx);

  // occlusion test for audio
  ctx.audio.occlusionTest = (from, to) => !ctx.physics.lineOfSight(from, to);

  // load saved settings
  try {
    const saved = JSON.parse(localStorage.getItem('ironfall_settings') || '{}');
    Object.assign(ctx.settings, saved);
  } catch (_) {}
  applySettings();

  // default loadout
  ctx.weapon.setLoadout([
    { id: 'm4a1', attachments: ['reddot', 'comp'] },
    { id: 'mp5', attachments: ['suppressor'] },
    { id: 'm110', attachments: ['acog'] },
    { id: 'beretta', attachments: [] },
  ]);

  wireMenus();
  wireEvents();

  document.getElementById('loading').style.display = 'none';
  showMenu();

  // main loop
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000;
    last = now;
    dt = Math.min(dt, 0.05); // clamp tab-switch spikes
    ctx.time += dt;

    if (ctx.state === 'PLAYING') {
      tick(dt);
    } else if (ctx.state === 'PAUSED') {
      // render frozen scene
    } else if (ctx.state === 'MENU' || ctx.state === 'DEBRIEF') {
      // slow cinematic orbit of the level
      if (ctx.level) {
        const t = ctx.time * 0.08;
        ctx.renderer.camera.position.set(Math.cos(t) * 62, 26 + Math.sin(t * 0.5) * 6, Math.sin(t) * 62);
        ctx.renderer.camera.lookAt(0, 4, 0);
      }
    }
    if (ctx.level && (ctx.state === 'PLAYING' || ctx.state === 'PAUSED' || ctx.state === 'MENU' || ctx.state === 'DEBRIEF')) {
      ctx.renderer.render();
    }
    ctx.input.endFrame();
  };
  requestAnimationFrame(loop);
}

// ============================================================
// GAME TICK
// ============================================================
function tick(dt) {
  const input = ctx.input;

  // pause
  if (input.pressed('Escape')) { pauseGame(); return; }
  if (input.pressed('Tab')) {
    const tm = document.getElementById('tacmap');
    tm.classList.toggle('hidden');
    if (!tm.classList.contains('hidden')) ctx.hud.drawTacmap(ctx);
  }

  // weapon slots & handling
  if (input.pressed('Digit1')) ctx.weapon.switchWeapon(0);
  if (input.pressed('Digit2')) ctx.weapon.switchWeapon(1);
  if (input.pressed('Digit3')) ctx.weapon.switchWeapon(2);
  if (input.pressed('Digit4')) ctx.weapon.switchWeapon(3);
  if (input.pressed('KeyR')) ctx.weapon.startReload();
  if (input.pressed('KeyF')) ctx.weapon.toggleFireMode();
  if (input.pressed('KeyG')) throwGrenade();
  if (input.pressed('KeyH')) useMedkit();
  if (input.mouse.wheel !== 0) ctx.weapon.cycleWeapon(input.mouse.wheel);

  // subsystems
  ctx.player.update(dt, input, ctx.physics);
  ctx.weapon.update(dt, input, ctx.player);
  ctx.ballistics.update(dt);
  ctx.effects.update(dt);

  // refresh dynamic broadphase (player + enemies move every frame)
  const pa = ctx.player.aabb;
  ctx.physics.updateDynamic('player', pa.min, pa.max);
  for (const e of ctx.enemies) if (e.alive) e.updateDynamicCollider();
  ctx.physics.rebuildDynamicHash();

  // enemies
  for (const e of ctx.enemies) e.update(dt);

  // grenades
  updateGrenades(dt);

  // interactables (intel / ammo / med)
  updateInteractables(dt);

  // mission
  ctx.mission.update(dt);

  // audio
  ctx.audio.updateListener(ctx.renderer.camera);
  ctx.audio.setMusicIntensity(clamp(
    (ctx.enemies.filter((e) => e.alive && e.alertness > 0.5).length * 0.22) +
    (ctx.player.suppression * 0.4) + (ctx.mission.phase === 3 ? 0.35 : 0), 0, 1));

  // shadow frustum follows player
  const fwd = new THREE.Vector3(-Math.sin(ctx.player.yaw), 0, -Math.cos(ctx.player.yaw));
  ctx.renderer.followShadow(ctx.player.position, fwd);

  // HUD
  ctx.hud.update(dt, ctx);
}

// ============================================================
// GRENADES (kinematic bounce + fuse)
// ============================================================
function throwGrenade() {
  if (GRENAD.count <= 0 || !ctx.player.alive) return;
  GRENAD.count--;
  ctx.audio.playPinPull(ctx.player.getEyePosition());
  const cam = ctx.renderer.camera;
  const dir = new THREE.Vector3();
  cam.getWorldDirection(dir);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2e3a26, roughness: 0.7, metalness: 0.3 }));
  const start = ctx.player.getEyePosition().addScaledVector(dir, 0.5);
  mesh.position.copy(start);
  ctx.renderer.scene.add(mesh);
  grenades.push({
    mesh,
    velocity: dir.multiplyScalar(19).add(new THREE.Vector3(0, 3.2, 0)),
    fuse: 2.4,
    bounces: 0,
  });
  ctx.hud.refreshGrenades();
}

function updateGrenades(dt) {
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    g.velocity.y += ctx.physics.gravity * dt;
    const delta = g.velocity.clone().multiplyScalar(dt);
    const pos = g.mesh.position;
    // simple sphere sweep via short raycast
    const speed = g.velocity.length();
    if (speed > 0.01) {
      const dir = g.velocity.clone().normalize();
      const hit = ctx.physics.raycast(pos, dir, speed * dt + 0.09, {});
      if (hit) {
        pos.copy(hit.point).addScaledVector(hit.normal, 0.1);
        // bounce: reflect + damp
        const v = g.velocity;
        const dot = v.dot(hit.normal);
        v.addScaledVector(hit.normal, -2 * dot).multiplyScalar(0.42);
        g.bounces++;
        ctx.audio.playImpact({ pos: hit.point, material: hit.material, gain: 0.8 });
        if (g.bounces > 4) v.multiplyScalar(0.3);
      } else {
        pos.add(delta);
      }
    }
    if (g.fuse <= 0) {
      ctx.effects.explosion(pos.clone(), 7.5, 115);
      ctx.renderer.scene.remove(g.mesh);
      grenades.splice(i, 1);
    }
  }
}

// ============================================================
// INTERACTABLES
// ============================================================
function updateInteractables(dt) {
  const p = ctx.player;
  let nearest = null;
  for (const it of ctx.level.interactables) {
    if (it.used || it.type === 'objective') continue;
    const d = p.position.distanceTo(it.position);
    if (d < it.radius) nearest = it;
  }
  if (ctx.mission.phase === 2) return; // mission handles relay prompt
  if (nearest && ctx.input.pressed('KeyE')) {
    if (nearest.type === 'intel') {
      nearest.used = true;
      ctx.mission.intelCollected++;
      ctx.hud.showIntel(`INTEL RECOVERED (${ctx.mission.intelCollected}/2) — Enemy positions now visible on the tactical map. TAB to view.`);
      ctx.audio.playRadio();
      ctx.hud.setObjectives(ctx.mission.objectives);
    } else if (nearest.type === 'medkit') {
      nearest.used = true;
      MEDKITS.count = Math.min(MEDKITS.max, MEDKITS.count + 1);
      ctx.hud.showIntel('MEDKIT ACQUIRED — press H to heal.');
    } else if (nearest.type === 'ammo') {
      nearest.used = true;
      ctx.weapon.refillAmmo(1);
      ctx.hud.showIntel('AMMUNITION RESUPPLIED — all weapons replenished.');
    }
    ctx.hud.refreshGrenades();
  }
  ctx.hud.setInteract(nearest ? `[E] ${nearest.label}` : null);
}

function useMedkit() {
  if (MEDKITS.count <= 0 || ctx.player.health >= 95) return;
  MEDKITS.count--;
  ctx.player.health = Math.min(100, ctx.player.health + 55);
  ctx.player.armor = Math.min(100, ctx.player.armor + 25);
  ctx.hud.refreshGrenades();
  ctx.audio.playWeaponMech([{ t: 0, freq: 420, gain: 0.12, dur: 0.12 }, { t: 0.25, freq: 620, gain: 0.1, dur: 0.1 }], ctx.player.getEyePosition());
  ctx.hud.showSubtitle('Trauma kit applied.', 2);
}

// ============================================================
// EVENTS
// ============================================================
function wireEvents() {
  ctx.events.on('noise', (noise) => {
    for (const e of ctx.enemies) if (e.alive) e.hearNoise(noise);
    // enemy shots also pin the player when close
    if (noise.source !== 'player' && ctx.player.alive) {
      const d = ctx.player.position.distanceTo(noise.position);
      if (d < noise.radius * 0.5) ctx.player.addSuppression(0.12);
    }
  });

  ctx.events.on('enemy:alerted', (enemy) => {
    if (Math.random() < 0.4) ctx.hud.killfeed(`⚠ ${enemy.rankName} spotted you`);
  });

  ctx.events.on('mission:complete', () => endMission(true));
  ctx.events.on('mission:failed', () => endMission(false));
}

// ============================================================
// MISSION FLOW
// ============================================================
function startMission() {
  // reset world
  if (ctx.level) {
    ctx.renderer.scene.remove(ctx.level.group);
  }
  ctx.physics.statics.length = 0;
  ctx.physics.dynamics.clear();
  ctx.physics.hash.clear();
  ctx.physics.rebuildDynamicHash();
  for (const e of ctx.enemies) if (e.mesh) ctx.renderer.scene.remove(e.mesh);
  ctx.enemies.length = 0;
  ctx.enemiesById.clear();
  ctx.ballistics.clear();
  grenades.splice(0).forEach((g) => ctx.renderer.scene.remove(g.mesh));

  ctx.level = buildLevel(ctx);
  ctx.navGrid = new NavGrid(ctx.level.bounds, 1.1);
  ctx.navGrid.bake(ctx.physics);

  // spawn enemies (Enemy constructor registers its physics body)
  for (const spawn of ctx.level.enemySpawns) {
    const enemy = new Enemy(ctx, spawn);
    ctx.enemies.push(enemy);
    ctx.enemiesById.set(enemy.id, enemy);
  }

  // player physics body (bullets can hit the player)
  const pAABB = ctx.player.aabb;
  ctx.physics.addDynamic('player', pAABB.min, pAABB.max, { entity: 'player', material: 'flesh' });
  ctx.physics.rebuildDynamicHash();

  // reset player
  const p = ctx.player;
  p.position.set(48, 0, 62);
  p.velocity.set(0, 0, 0);
  p.health = 100; p.armor = 50; p.stamina = 100;
  p.alive = true; p.canAct = true;
  p.yaw = Math.atan2(48, 62);
  p.pitch = 0;
  p.suppression = 0;
  p.stats = { shots: 0, hits: 0, kills: 0, headshots: 0, damageTaken: 0, startTime: performance.now() };

  GRENAD.count = 2; MEDKITS.count = 1;
  ctx.weapon.setLoadout(ctx.weapon.loadout.map((w) => ({ id: w.id, attachments: w.attachments })));

  ctx.mission = new MissionController(ctx);
  ctx.hud.setObjectives(ctx.mission.objectives);
  ctx.hud.refreshGrenades();

  ctx.audio.init();
  ctx.audio.resume();

  // hide menus, lock pointer
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  document.getElementById('tacmap').classList.add('hidden');
  ctx.hud.show();
  ctx.weapon.viewmodel.visible = true;
  ctx.state = 'PLAYING';
  ctx.input.requestLock();

  ctx.hud.showSubtitle('TOC: Ironfall-6, you are go for infiltration. Clear the outpost.', 6);
  ctx.audio.playRadio();
}

function pauseGame() {
  if (ctx.state !== 'PLAYING') return;
  ctx.state = 'PAUSED';
  ctx.input.exitLock();
  document.getElementById('pause').classList.remove('hidden');
}

function resumeGame() {
  document.getElementById('pause').classList.add('hidden');
  ctx.state = 'PLAYING';
  ctx.input.requestLock();
}

function endMission(success) {
  if (ctx.state === 'DEBRIEF') return;
  ctx.state = 'DEBRIEF';
  ctx.input.exitLock();
  ctx.hud.hide();
  ctx.weapon.viewmodel.visible = false;
  document.getElementById('tacmap').classList.add('hidden');
  const stats = ctx.player.stats;
  const timeSec = (performance.now() - stats.startTime) / 1000;
  const acc = stats.shots > 0 ? Math.round((stats.hits / stats.shots) * 100) : 0;
  document.getElementById('debrief-title').textContent = success ? 'MISSION COMPLETE' : 'MISSION FAILED';
  document.getElementById('debrief-title').style.color = success ? '#c8d86a' : '#d06050';
  document.getElementById('debrief-stats').innerHTML = success
    ? `<div class="brief-objectives">
        <div>▸ Hostiles eliminated: ${ctx.mission.eliminated || stats.kills} / ${ctx.mission.totalEnemies}</div>
        <div>▸ Intel recovered: ${ctx.mission.intelCollected} / 2</div>
        <div>▸ Accuracy: ${acc}% · Headshots: ${stats.headshots}</div>
        <div>▸ Damage taken: ${Math.round(stats.damageTaken)}</div>
        <div>▸ Mission time: ${Math.floor(timeSec / 60)}m ${Math.round(timeSec % 60)}s</div>
       </div>`
    : `<div class="brief-objectives">
        <div>▸ Operator down in the field.</div>
        <div>▸ Hostiles eliminated: ${stats.kills}</div>
        <div>▸ Mission time: ${Math.floor(timeSec / 60)}m ${Math.round(timeSec % 60)}s</div>
        <div class="brief-intel">Tip: use cover, lean around corners (Q/E), and let suppression pin enemies before advancing.</div>
       </div>`;
  document.getElementById('debrief').classList.remove('hidden');
  try {
    const best = JSON.parse(localStorage.getItem('ironfall_best') || '{}');
    if (success) {
      best.missions = (best.missions || 0) + 1;
      best.bestTime = best.bestTime ? Math.min(best.bestTime, timeSec) : timeSec;
      localStorage.setItem('ironfall_best', JSON.stringify(best));
    }
  } catch (_) {}
}

// ============================================================
// MENUS
// ============================================================
function showMenu() {
  ctx.state = 'MENU';
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  document.getElementById('menu').classList.remove('hidden');
  ctx.hud.hide();
  if (ctx.weapon) ctx.weapon.viewmodel.visible = false;
  try {
    const best = JSON.parse(localStorage.getItem('ironfall_best') || '{}');
    document.getElementById('menu-stats').textContent = best.missions
      ? `Deployments: ${best.missions} · Best time: ${Math.floor(best.bestTime / 60)}m ${Math.round(best.bestTime % 60)}s`
      : '';
  } catch (_) {}
  // build level backdrop once for menu orbit
  if (!ctx.level) {
    ctx.level = buildLevel(ctx);
    ctx.navGrid = new NavGrid(ctx.level.bounds, 1.1);
    ctx.navGrid.bake(ctx.physics);
  }
}

function wireMenus() {
  const $ = (id) => document.getElementById(id);

  $('btn-deploy').onclick = () => {
    ctx.audio.init(); ctx.audio.resume();
    $('menu').classList.add('hidden');
    $('briefing').classList.remove('hidden');
    ctx.state = 'BRIEFING';
  };
  $('btn-start-mission').onclick = () => startMission();

  $('btn-loadout').onclick = () => {
    $('menu').classList.add('hidden');
    $('loadout').classList.remove('hidden');
    ctx.state = 'LOADOUT';
    renderLoadout();
  };
  $('btn-loadout-back').onclick = () => { $('loadout').classList.add('hidden'); showMenu(); };

  $('btn-settings').onclick = () => {
    $('menu').classList.add('hidden');
    $('settings').classList.remove('hidden');
    ctx.state = 'SETTINGS';
  };
  $('btn-settings-back').onclick = () => {
    applySettings();
    try { localStorage.setItem('ironfall_settings', JSON.stringify(ctx.settings)); } catch (_) {}
    $('settings').classList.add('hidden');
    showMenu();
  };

  $('btn-help').onclick = () => {
    $('menu').classList.add('hidden');
    $('help').classList.remove('hidden');
    ctx.state = 'HELP';
  };
  $('btn-help-back').onclick = () => { $('help').classList.add('hidden'); showMenu(); };

  $('btn-resume').onclick = () => resumeGame();
  $('btn-restart').onclick = () => { $('pause').classList.add('hidden'); startMission(); };
  $('btn-quit').onclick = () => {
    $('pause').classList.add('hidden');
    // abort: remove enemies but keep level for backdrop
    for (const e of ctx.enemies) if (e.mesh) ctx.renderer.scene.remove(e.mesh);
    ctx.enemies.length = 0;
    ctx.enemiesById.clear();
    ctx.ballistics.clear();
    showMenu();
  };
  $('btn-debrief-menu').onclick = () => {
    $('debrief').classList.add('hidden');
    showMenu();
  };

  // settings inputs
  $('set-sens').oninput = (e) => { ctx.settings.sensitivity = parseFloat(e.target.value); };
  $('set-fov').oninput = (e) => {
    ctx.settings.fov = parseInt(e.target.value);
    ctx.player.baseFov = ctx.settings.fov;
  };
  $('set-shadow').onchange = (e) => {
    ctx.settings.shadow = parseInt(e.target.value);
    ctx.renderer.setShadowQuality(ctx.settings.shadow);
  };
  $('set-scale').oninput = (e) => {
    ctx.settings.scale = parseFloat(e.target.value);
    ctx.renderer.setRenderScale(ctx.settings.scale);
  };
  $('set-vol').oninput = (e) => {
    ctx.settings.volume = parseFloat(e.target.value);
    ctx.audio.setVolume(ctx.settings.volume);
  };
  $('set-profiler').onchange = (e) => {
    ctx.settings.profiler = e.target.checked;
    ctx.hud.showFps = e.target.checked;
  };

  // resume pointer lock when clicking canvas during play
  $('game').addEventListener('click', () => {
    if (ctx.state === 'PLAYING' && !ctx.input.locked) ctx.input.requestLock();
  });
  ctx.input.onLockChange = (locked) => {
    if (!locked && ctx.state === 'PLAYING') pauseGame();
  };
}

function applySettings() {
  const $ = (id) => document.getElementById(id);
  ctx.player.baseFov = ctx.settings.fov;
  ctx.renderer.setShadowQuality(ctx.settings.shadow);
  ctx.renderer.setRenderScale(ctx.settings.scale);
  ctx.audio.setVolume(ctx.settings.volume);
  ctx.hud.showFps = ctx.settings.profiler;
  if ($('set-sens')) {
    $('set-sens').value = ctx.settings.sensitivity;
    $('set-fov').value = ctx.settings.fov;
    $('set-shadow').value = String(ctx.settings.shadow);
    $('set-scale').value = ctx.settings.scale;
    $('set-vol').value = ctx.settings.volume;
    $('set-profiler').checked = ctx.settings.profiler;
  }
}

// ---------- loadout screen ----------
function renderLoadout() {
  const listEl = document.getElementById('loadout-weapons');
  const detailEl = document.getElementById('loadout-detail');
  const attachEl = document.getElementById('loadout-attachments');
  const playerWeapons = ['m4a1', 'ak74', 'mp5', 'm110', 'beretta'];

  let selected = ctx.weapon.loadout[0]?.id || 'm4a1';
  let selectedAttach = [...(ctx.weapon.loadout[0]?.attachments || [])];

  const render = () => {
    listEl.innerHTML = playerWeapons.map((id) => {
      const w = WEAPONS[id];
      const sel = id === selected ? 'sel' : '';
      return `<div class="wslot ${sel}" data-id="${id}">${w.name} <span style="color:#8a9a7a">· ${w.class}</span></div>`;
    }).join('');
    listEl.querySelectorAll('.wslot').forEach((el) => {
      el.onclick = () => {
        selected = el.dataset.id;
        selectedAttach = [...(ctx.weapon.loadout.find((w) => w.id === selected)?.attachments || [])];
        render();
      };
    });

    const stats = computeStats(selected, selectedAttach);
    const score = weaponScore(stats);
    detailEl.innerHTML = `
      <b style="color:#c8d86a">${stats.name}</b><br>
      Damage: ${score.damage} · RPM: ${score.rate} · DPS: ${score.dps}<br>
      Control: ${score.control} · Handling: ${score.handling}<br>
      Magazine: ${stats.magSize} rounds (${stats.ammo})<br>
      Modes: ${stats.modes.join(', ').toUpperCase()}<br>
      Recoil: ↑${stats.recoilUp.toFixed(2)} ↔${stats.recoilSide.toFixed(2)}<br>
      <span style="color:#8a9a7a">${stats.attachments.length ? 'Attachments: ' + stats.attachments.map((a) => ATTACHMENTS[a].name).join(', ') : 'No attachments fitted.'}</span>`;

    const slots = ['muzzle', 'optic', 'under', 'ammo', 'mag'];
    attachEl.innerHTML = '<b style="color:#c8d86a">ATTACHMENTS</b><br><br>' + Object.values(ATTACHMENTS).map((a) => {
      const checked = selectedAttach.includes(a.id) ? 'checked' : '';
      return `<label title="${a.desc}"><input type="checkbox" data-att="${a.id}" ${checked}> ${a.name}</label>`;
    }).join('');
    attachEl.querySelectorAll('input').forEach((inp) => {
      inp.onchange = () => {
        const id = inp.dataset.att;
        if (inp.checked) {
          // enforce one per slot
          const slot = ATTACHMENTS[id].slot;
          selectedAttach = selectedAttach.filter((a) => ATTACHMENTS[a].slot !== slot);
          selectedAttach.push(id);
        } else {
          selectedAttach = selectedAttach.filter((a) => a !== id);
        }
        render();
      };
    });
  };
  render();

  // save on back
  const backBtn = document.getElementById('btn-loadout-back');
  backBtn.onclick = () => {
    ctx.weapon.setLoadout([
      { id: selected, attachments: selectedAttach },
      { id: 'mp5', attachments: ['suppressor'] },
      { id: 'm110', attachments: ['acog'] },
      { id: 'beretta', attachments: [] },
    ]);
    document.getElementById('loadout').classList.add('hidden');
    showMenu();
  };
}

// HUD grenade/medkit display refresh
HUD.prototype.refreshGrenades = function () {
  this.el.grenade.innerHTML = `FRAG ×${GRENAD.count} <span class="key">[G]</span>`;
  this.el.medkit.innerHTML = `MEDKIT ×${MEDKITS.count} <span class="key">[H]</span>`;
};

// patch mission kill counter
const _origUpdate = MissionController.prototype.update;
MissionController.prototype.update = function (dt) {
  this.eliminated = (this.ctx.enemies || []).filter((e) => !e.alive).length;
  _origUpdate.call(this, dt);
};

boot();
