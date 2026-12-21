// ============================================================
// MISSION — scripted objective chain with phases:
// clear outpost → plant charge on comms relay → hold extraction.
// Radio chatter, intel pickups, extraction defense waves.
// ============================================================
import * as THREE from 'three';
import { Timer, rand, choice, clamp } from '../core/utils.js';
import { Enemy } from '../ai/enemy.js';

const V3 = THREE.Vector3;

const CHATTER = [
  'TOC: Ironfall-6, be advised — hostile patrol near the motor pool.',
  'Overwatch: movement on the tower, two tangos by the containers.',
  'TOC: storm front moving in, you have a narrow window. Move fast.',
  'Overwatch: radio silence broken, expect reinforcements.',
  'TOC: charge placement needs cover. Do not rush it.',
  'Overwatch: bird is fuelled. Get to the pad on my mark.',
];

export class MissionController {
  constructor(ctx) {
    this.ctx = ctx;
    this.objectives = [
      { id: 'clear', label: 'Eliminate all hostile forces', state: 'active', hidden: false },
      { id: 'intel', label: 'Recover intel documents (optional)', state: 'optional', hidden: false },
      { id: 'relay', label: 'Plant demolition charge on the comms relay', state: 'locked', hidden: false },
      { id: 'defend', label: 'Reach the extraction zone and hold', state: 'locked', hidden: false },
    ];
    this.phase = 1;
    this.phaseTimer = new Timer(0);
    this.chatterTimer = new Timer(8);
    this.chatterIndex = 0;
    this.waveTimer = new Timer(0);
    this.waveIndex = 0;
    this.defendDuration = 55;
    this.defendProgress = 0;
    this.extracted = false;
    this.failed = false;
    this.intelCollected = 0;
    this.eliminated = 0;
    this.totalEnemies = (ctx.level?.enemySpawns?.length ?? 0);
    this.plantTimer = new Timer(0);
    this.planting = false;
  }

  setObjectiveState(id, state) {
    const o = this.objectives.find((x) => x.id === id);
    if (o) { o.state = state; this.ctx.hud?.setObjectives(this.objectives); }
  }

  update(dt) {
    const ctx = this.ctx;
    if (this.failed || this.extracted) return;

    // radio chatter
    if (this.chatterTimer.tick(dt)) {
      this.chatterTimer.start(rand(22, 42));
      const msg = CHATTER[this.chatterIndex % CHATTER.length];
      this.chatterIndex++;
      ctx.hud?.showSubtitle(msg, 5.5);
      ctx.audio.playRadio();
    }

    // beacon blink
    if (ctx.level.beacon) {
      const blink = (Math.sin(ctx.time * 3.4) > 0.4) ? 2.8 : 0.25;
      ctx.level.beacon.material.emissiveIntensity = blink;
      if (ctx.level.beaconLight) ctx.level.beaconLight.intensity = blink * 1.6;
    }

    // ---------- PHASE 1: clear ----------
    if (this.phase === 1) {
      const alive = (ctx.enemies || []).filter((e) => e.alive).length;
      if (alive === 0) {
        this.phase = 2;
        this.setObjectiveState('clear', 'done');
        this.setObjectiveState('relay', 'active');
        ctx.hud?.showSubtitle('TOC: outpost secure. Plant the charge on the comms relay.', 6);
        ctx.audio.playRadio();
        ctx.hud?.showIntel('OBJECTIVE UPDATED — Plant the demolition charge at the comms mast (marked on your compass).');
      } else if (alive <= 3 && !this._lastStandCalled) {
        this._lastStandCalled = true;
        ctx.hud?.showSubtitle('Overwatch: only a few tangos left. Sweep and clear!', 5);
      }
    }

    // ---------- PHASE 2: plant charge ----------
    if (this.phase === 2) {
      const relay = ctx.level.interactables.find((i) => i.id === 'relay_bomb');
      const near = ctx.player.position.distanceTo(relay.position) < relay.radius;
      ctx.hud?.setInteract(near ? (this.planting ? `PLANTING… ${Math.round(this.plantTimer.progress * 100)}%` : 'HOLD [E] Plant demolition charge') : null);

      if (near && ctx.input.isDown('KeyE')) {
        this.planting = true;
        if (this.plantTimer.t <= 0) this.plantTimer.start(relay.holdTime || 3);
        if (this.plantTimer.tick(dt)) {
          relay.used = true;
          this.planting = false;
          this._detonateRelay();
        }
      } else if (this.planting) {
        this.planting = false;
        this.plantTimer.start(0);
        this.plantTimer.t = 0;
      }
    }

    // ---------- PHASE 3: defend extraction ----------
    if (this.phase === 3) {
      const inZone = ctx.player.position.distanceTo(ctx.level.extraction.center) < ctx.level.extraction.radius;
      if (inZone) {
        this.defendProgress += dt;
        // defense waves
        if (this.waveTimer.tick(dt) && this.waveIndex < 4) {
          this.waveTimer.start(this.defendDuration / 4 + rand(-2, 2));
          this._spawnWave(this.waveIndex++);
        }
        const remain = Math.max(0, this.defendDuration - this.defendProgress);
        ctx.hud?.setObjectiveText('defend', `Hold the extraction zone (${Math.ceil(remain)}s) — ${inZone ? 'IN ZONE' : 'RETURN TO ZONE'}`);
        if (this.defendProgress >= this.defendDuration) {
          this.extracted = true;
          this.setObjectiveState('defend', 'done');
          ctx.events.emit('mission:complete');
        }
      } else {
        ctx.hud?.setObjectiveText('defend', 'Reach the extraction zone');
        if (this.defendProgress > 0) {
          this.defendProgress = Math.max(0, this.defendProgress - dt * 0.5);
          if (Math.random() < dt * 0.6) ctx.hud?.showSubtitle('Overwatch: get back to the pad! The bird will not wait!', 3);
        }
      }
    }

    // player death → fail
    if (!ctx.player.alive && !this.failed) {
      this.failed = true;
      this.phaseTimer.start(3.2);
    }
    if (this.failed) {
      if (this.phaseTimer.tick(dt)) ctx.events.emit('mission:failed');
    }
  }

  _detonateRelay() {
    const ctx = this.ctx;
    this.phase = 3;
    this.setObjectiveState('relay', 'done');
    this.setObjectiveState('defend', 'active');
    const pos = ctx.level.commsRelay.position.clone().setY(3);
    // delay then boom
    setTimeout(() => {
      ctx.effects.explosion(pos, 9, 110);
      // knock out the mast visually
      if (ctx.level.beacon) ctx.level.beacon.visible = false;
      if (ctx.level.beaconLight) ctx.level.beaconLight.intensity = 0;
    }, 900);
    ctx.hud?.showSubtitle('TOC: solid detonation. Relay is down. Get to extraction — grid 4-4-2!', 6);
    ctx.audio.playRadio();
    ctx.hud?.showIntel('OBJECTIVE UPDATED — Reach the green extraction zone and hold until evac.');
    // spawn initial pressure
    this.waveTimer.start(6);
    // objective markers: reveal extraction on tacmap (HUD reads level directly)
  }

  _spawnWave(index) {
    const ctx = this.ctx;
    const count = 2 + index;
    const ranks = ['conscript', 'regular', 'regular', 'veteran'];
    const weapons = ['ak74', 'ak74', 'mp5', 'rpk', 'm110'];
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const dist = rand(34, 48);
      const pos = ctx.level.extraction.center.clone().add(new V3(Math.cos(angle) * dist, 0, Math.sin(angle) * dist));
      const enemy = new Enemy(ctx, {
        position: pos,
        route: null,
        rank: choice(ranks),
        weapon: choice(weapons),
      });
      ctx.enemies.push(enemy);
      ctx.enemiesById.set(enemy.id, enemy);
      // reinforcement alert: they know where you are
      enemy.alertness = 1;
      enemy.memoryTimer.start(18);
      enemy.lastKnownPlayerPos.copy(ctx.level.extraction.center);
      enemy._setPath(ctx.level.extraction.center.clone());
    }
    ctx.hud?.showSubtitle('Overwatch: reinforcements inbound on your position!', 4);
    ctx.hud?.killfeed(`Enemy reinforcement wave ${index + 1} inbound`);
    ctx.audio.playRadio();
    this.totalEnemies += count;
  }

  getProgressText() {
    return `${this.eliminated}/${this.totalEnemies} hostiles · intel ${this.intelCollected}/2`;
  }
}
