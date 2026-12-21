// ============================================================
// ENEMY AI — perception (sight cone + hearing), high-level FSM,
// behavior-tree engagement logic, tactical A* pathing,
// cover scoring/peeking, suppression, procedural soldier rig.
// ============================================================
import * as THREE from 'three';
import { BTNode, Selector, Sequence, Condition, Action, Cooldown, RandomSelector } from './behaviorTree.js';
import { clamp, lerp, damp, rand, randInt, Timer, dampAngle, wrapAngle, degToRad } from '../core/utils.js';
import { getMaterial } from '../world/materials.js';
import { computeStats, AMMO_TYPES, WEAPONS } from '../weapons/data.js';

const V3 = THREE.Vector3;

const RANKS = {
  conscript: { hp: 100, accuracy: 0.55, reaction: 0.75, aggression: 0.45, name: 'Conscript' },
  regular: { hp: 125, accuracy: 0.7, reaction: 0.5, aggression: 0.6, name: 'Regular' },
  veteran: { hp: 160, accuracy: 0.85, reaction: 0.32, aggression: 0.75, name: 'Veteran' },
};

let nextEnemyId = 1;

export class Enemy {
  constructor(ctx, spawn) {
    this.ctx = ctx;
    this.id = nextEnemyId++;
    this.rank = spawn.rank || 'conscript';
    this.rankName = RANKS[this.rank].name;
    this.position = spawn.position.clone();
    this.velocity = new V3();
    this.yaw = rand(0, Math.PI * 2);
    this.health = RANKS[this.rank].hp;
    this.maxHealth = this.health;
    this.alive = true;
    this.radius = 0.36;
    this.height = 1.78;
    this.route = spawn.route || null;
    this.routeIndex = 0;
    this.weapon = computeStats(spawn.weapon || 'ak74', []);

    // perception
    this.visionRange = 65;
    this.visionFov = degToRad(110);
    this.eyeHeight = 1.62;
    this.lastKnownPlayerPos = new V3();
    this.hasTarget = false;
    this.targetSeenTime = 0;
    this.alertness = 0;         // 0 calm → 1 fully alerted
    this.memoryTimer = new Timer(0);

    // combat
    this.state = 'PATROL';
    this.stateTimer = new Timer(rand(1, 4));
    this.shootTimer = new Timer(rand(0.2, 1.2));
    this.burstLeft = 0;
    this.repositionTimer = new Timer(rand(3, 7));
    this.path = null;
    this.pathIndex = 0;
    this.repathTimer = new Timer(0);
    this.coverPoint = null;
    this.peekTimer = new Timer(0);
    this.peeking = false;
    this.suppressed = 0;        // 0..1
    this.accuracyPenalty = 0;
    this.ammo = this.weapon.magSize;
    this.reloadTimer = new Timer(0);
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;

    // movement
    this.moveSpeed = 0;
    this.speed01 = 0;
    this.walkCycle = rand(0, 6);
    this.aimBlend = 0;
    this.deathTimer = 0;
    this.deathAxis = new V3(rand(-1, 1), 0, rand(-1, 1)).normalize();
    this.hitReact = 0;

    // BT
    this.bt = this._buildBT();

    // visual rig
    this._buildMesh(ctx.level.group);
    this.updateDynamicCollider();
  }

  // ---------- Behavior tree (engagement layer) ----------
  _buildBT() {
    // reload handled by update(); BT pauses combat while empty/reloading
    const waitReload = new Action((a) => (a.ammo > 0 ? 'success' : 'running'));

    const lowHealth = new Condition((a) => a.health < a.maxHealth * 0.32);
    const hasCover = new Condition((a) => !!a.coverPoint);
    const moveToCover = new Action((a, dt) => a._actionMoveToCover(dt));
    const retreat = new Action((a, dt) => a._actionRetreat(dt));

    const inRange = new Condition((a) => a.hasTarget && a._distToPlayer() < 52);
    const combatMove = new Action((a, dt) => a._actionCombatMove(dt));
    const aimAndFire = new Action((a, dt) => a._actionAimAndFire(dt));
    const suppressFire = new Action((a, dt) => a._actionSuppress(dt));

    const flank = new Action((a, dt) => a._actionFlank(dt));
    const advance = new Action((a, dt) => a._actionAdvance(dt));
    const investigate = new Action((a, dt) => a._actionInvestigate(dt));

    // Priority selector — first success/running branch wins:
    return new Selector(
      // 0. gate: pause combat while out of ammo (update() runs the reload)
      new Sequence(new Condition((a) => a.ammo <= 0), waitReload),
      // 1. wounded: reach cover, then fight from it
      new Sequence(lowHealth, hasCover, moveToCover, aimAndFire),
      new Sequence(lowHealth, new Condition((a) => a.suppressed > 0.65), retreat),
      // 2. engage: fight while tracking, reposition periodically
      new Sequence(inRange, new Selector(
        new Sequence(combatMove, aimAndFire),
        suppressFire,
      )),
      // 3. aggression: flank or advance to last known position
      new Sequence(new Condition((a) => a.hasTarget), new RandomSelector(flank, advance)),
      // 4. search last known position
      new Sequence(new Condition((a) => a.memoryTimer.t > 0), investigate),
      // fallback: patrol handled by FSM
      new Action(() => 'failure'),
    );
  }

  // ---------- BT actions ----------
  _distToPlayer() { return this.position.distanceTo(this.ctx.player.position); }

  _actionMoveToCover(dt) {
    if (!this.coverPoint) return 'failure';
    const d = this.position.distanceTo(this.coverPoint.position);
    if (d < 1.1) {
      this.peekTimer.start(rand(0.8, 2.2));
      return 'success';
    }
    this._moveToward(this.coverPoint.position, dt, 4.6);
    return 'running';
  }

  _actionRetreat(dt) {
    const away = this.position.clone().sub(this.ctx.player.position).setY(0).normalize();
    const dest = this.position.clone().addScaledVector(away, 9);
    this._moveToward(dest, dt, 5.2);
    return this.position.distanceTo(this.ctx.player.position) > 14 ? 'success' : 'running';
  }

  _actionCombatMove(dt) {
    // strafe around cover while keeping LOS; occasionally reposition
    if (this.repathTimer.tick(dt)) {
      this.repathTimer.start(rand(2.4, 4.2));
      this.strafeDir *= Math.random() < 0.35 ? -1 : 1;
    }
    const toPlayer = this.ctx.player.position.clone().sub(this.position).setY(0).normalize();
    const side = new V3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(this.strafeDir);
    const ideal = 12 + (1 - this.weapon.handling) * 10;
    const distError = this._distToPlayer() - ideal;
    const dest = this.position.clone()
      .addScaledVector(side, 3.2)
      .addScaledVector(toPlayer, clamp(distError * 0.35, -4, 4));
    this._moveToward(dest, dt, 3.6);
    return 'success';
  }

  _actionAimAndFire(dt) {
    const player = this.ctx.player;
    if (!this.hasTarget && this.memoryTimer.done) return 'failure';
    const targetPos = this.hasTarget ? player.getEyePosition() : this.lastKnownPlayerPos.clone().setY(1.3);

    // face target
    const dir = targetPos.clone().sub(this.position).setY(0).normalize();
    const targetYaw = Math.atan2(-dir.x, -dir.z);
    this.yaw = dampAngle(this.yaw, targetYaw, 9, dt);
    this.aimBlend = damp(this.aimBlend, 1, 7, dt);

    const facing = Math.abs(wrapAngle(this.yaw - targetYaw));
    if (facing > 0.28) return 'running'; // still turning

    if (!this.peeking) {
      if (!this.peekTimer.tick(dt)) return 'running';
      this.peeking = true;
      this.peekTimer.start(rand(1.4, 3.2));
    } else {
      if (this.peekTimer.tick(dt)) {
        this.peeking = false;
        this.peekTimer.start(rand(1.1, 2.6));
        return 'success';
      }
    }

    // fire bursts
    if (this.reloadTimer.t > 0) return 'running';
    if (this.shootTimer.tick(dt) && this.ammo > 0 && this.hasTarget) {
      this._shootAt(targetPos);
      this.burstLeft--;
      if (this.burstLeft <= 0) {
        this.burstLeft = randInt(2, this.rank === 'veteran' ? 5 : 3);
        this.shootTimer.start(rand(0.35, 1.1) / RANKS[this.rank].aggression);
      } else {
        this.shootTimer.start(this.weapon.shotInterval * rand(1.05, 1.35));
      }
    }
    return 'running';
  }

  _actionSuppress(dt) {
    // keep firing at last known position to pin the player
    const target = this.lastKnownPlayerPos.clone().setY(1.3);
    const dir = target.clone().sub(this.position).setY(0).normalize();
    this.yaw = dampAngle(this.yaw, Math.atan2(-dir.x, -dir.z), 7, dt);
    this.aimBlend = damp(this.aimBlend, 1, 5, dt);
    if (this.shootTimer.tick(dt) && this.ammo > 0) {
      this._shootAt(target, true);
      this.shootTimer.start(this.weapon.shotInterval * rand(1.4, 2.2));
    }
    return this.memoryTimer.done ? 'success' : 'running';
  }

  _actionFlank(dt) {
    if (!this._pathValid() && this.repathTimer.tick(dt)) {
      this.repathTimer.start(3);
      const toPlayer = this.ctx.player.position.clone().sub(this.position).setY(0).normalize();
      const side = new V3(-toPlayer.z, 0, toPlayer.x).multiplyScalar(this.strafeDir * 10);
      const dest = this.ctx.player.position.clone().add(side).addScaledVector(toPlayer, -4);
      this._setPath(dest);
    }
    if (this._followPath(dt, 5.4)) return 'success';
    return this.path ? 'running' : 'failure';
  }

  _actionAdvance(dt) {
    const dest = this.hasTarget ? this.ctx.player.position : this.lastKnownPlayerPos;
    if (!this._pathValid() && this.repathTimer.tick(dt)) {
      this.repathTimer.start(2.2);
      this._setPath(dest.clone().add(new V3(rand(-2, 2), 0, rand(-2, 2))));
    }
    if (this._followPath(dt, 4.2)) {
      this.memoryTimer.start(0);
      return 'success';
    }
    return this.path ? 'running' : 'failure';
  }

  _actionInvestigate(dt) {
    if (!this._pathValid() && this.repathTimer.tick(dt)) {
      this.repathTimer.start(4);
      this._setPath(this.lastKnownPlayerPos.clone().add(new V3(rand(-3, 3), 0, rand(-3, 3))));
    }
    this._followPath(dt, 3);
    this.aimBlend = damp(this.aimBlend, 0.45, 4, dt);
    return this.memoryTimer.done ? 'success' : 'running';
  }

  // ---------- combat helpers ----------
  _shootAt(targetPos, inaccurate = false) {
    this.ammo--;
    const muzzle = this.position.clone().setY(this.eyeHeight - 0.06);
    const dir = targetPos.clone().sub(muzzle).normalize();

    // accuracy model: rank + distance + movement + suppression + target motion
    const dist = muzzle.distanceTo(targetPos);
    let spreadDeg = (1 - RANKS[this.rank].accuracy) * 3.2 + dist * 0.012 + this.speed01 * 1.4;
    spreadDeg += this.suppressed * 2.4 + this.accuracyPenalty;
    if (inaccurate) spreadDeg *= 1.9;
    if (!this.hasTarget) spreadDeg *= 1.6;
    spreadDeg = clamp(spreadDeg, 0.25, 7.5);

    // lead the target slightly (approximate time of flight)
    const lead = this.hasTarget ? this.ctx.player.velocity.clone().multiplyScalar(dist / 850) : new V3();
    const aimPoint = targetPos.clone().add(lead);
    dir.copy(aimPoint).sub(muzzle).normalize();

    const right = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize();
    const up = new V3().crossVectors(right, dir).normalize();
    const sRad = degToRad(spreadDeg);
    dir.addScaledVector(right, rand(-1, 1) * sRad).addScaledVector(up, rand(-1, 1) * sRad).normalize();

    const ammo = AMMO_TYPES[this.weapon.ammo];
    this.ctx.ballistics.fire({
      origin: muzzle.clone().addScaledVector(dir, 0.3),
      direction: dir,
      speed: ammo.speed * 0.96,
      drag: ammo.drag,
      damage: this.weapon.damage,
      penetration: this.weapon.penetration,
      owner: `enemy:${this.id}`,
      weaponId: this.weapon.id,
      tracerColor: 0xff8855,
      maxDistance: 260,
    });

    this.ctx.audio.playShot({ pos: muzzle, suppressed: false, kind: 'rifle', gain: 0.85 });
    this.ctx.events.emit('noise', { position: muzzle.clone(), radius: this.weapon.noiseRadius, source: `enemy:${this.id}` });

    if (this.ammo <= 0) {
      this.reloadTimer.start(this.weapon.reloadEmpty);
      this.ctx.audio.playMagOut(muzzle);
    }
  }

  _pathValid() { return this.path && this.pathIndex < this.path.length; }

  _setPath(dest) {
    this.path = this.ctx.navGrid.findPath(this.position, dest);
    this.pathIndex = 0;
    return this.path;
  }

  _followPath(dt, speed) {
    if (!this._pathValid()) return true;
    const wp = this.path[this.pathIndex];
    const flat = new V3(wp.x - this.position.x, 0, wp.z - this.position.z);
    const d = flat.length();
    if (d < 1.15) {
      this.pathIndex++;
      return this.pathIndex >= this.path.length;
    }
    this._moveToward(wp, dt, speed);
    return false;
  }

  _moveToward(target, dt, speed) {
    const dir = new V3(target.x - this.position.x, 0, target.z - this.position.z);
    const d = dir.length();
    if (d < 0.01) return;
    dir.divideScalar(d);
    const sep = this._separation();
    dir.add(sep).normalize();

    const accel = 26;
    this.velocity.x = damp(this.velocity.x, dir.x * speed, accel / 5, dt);
    this.velocity.z = damp(this.velocity.z, dir.z * speed, accel / 5, dt);
    this.velocity.y += this.ctx.physics.gravity * dt;

    const delta = this.velocity.clone().multiplyScalar(dt);
    const aabb = this.getAABB();
    const res = this.ctx.physics.moveAABB(aabb, delta, { stepHeight: 0.45 });
    this.position.x = (aabb.min.x + aabb.max.x) / 2;
    this.position.z = (aabb.min.z + aabb.max.z) / 2;
    this.position.y = aabb.min.y;
    if (res.grounded && this.velocity.y < 0) this.velocity.y = -1;

    // face movement when not aiming hard
    const targetYaw = Math.atan2(-dir.x, -dir.z);
    const faceBlend = this.aimBlend > 0.5 ? 4 : 10;
    this.yaw = dampAngle(this.yaw, targetYaw, faceBlend, dt);

    this.moveSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speed01 = clamp(this.moveSpeed / 5.2, 0, 1);
    this.updateDynamicCollider();
  }

  // separation steering vs other enemies
  _separation() {
    const out = new V3();
    for (const other of this.ctx.enemies) {
      if (other === this || !other.alive) continue;
      const d = this.position.distanceTo(other.position);
      if (d < 1.3 && d > 0.001) {
        out.add(this.position.clone().sub(other.position).setY(0).normalize().multiplyScalar((1.3 - d) * 0.8));
      }
    }
    return out;
  }

  // ---------- perception ----------
  updatePerception(dt) {
    const player = this.ctx.player;
    if (!player.alive) {
      this.hasTarget = false;
      return;
    }
    const eye = this.position.clone().setY(this.eyeHeight);
    const target = player.getEyePosition();
    const toPlayer = target.clone().sub(eye);
    const dist = toPlayer.length();

    let sees = false;
    if (dist < this.visionRange) {
      const flat = toPlayer.clone().setY(0).normalize();
      const facing = new V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const angle = Math.acos(clamp(flat.dot(facing), -1, 1));
      const fov = this.visionFov * (1 + this.alertness * 0.35);
      if (angle < fov / 2) {
        const clear = this.ctx.physics.lineOfSight(eye, target);
        if (clear) {
          // detection time scales with distance and player speed
          const detectRate = (1.25 - dist / this.visionRange) * (player.sprinting ? 1.7 : player.speed01 > 0.2 ? 1.15 : 0.85) * (player.stance === 'crouch' ? 0.55 : 1);
          this.targetSeenTime += dt * detectRate;
          if (this.targetSeenTime > 0.12 || this.alertness > 0.8) {
            sees = true;
            this.lastKnownPlayerPos.copy(player.position);
            if (this.alertness < 1) {
              this.alertness = Math.min(1, this.alertness + dt * 1.8);
              if (this.alertness > 0.35 && this.state === 'PATROL') {
                this.ctx.events.emit('enemy:alerted', this);
                this.ctx.audio.playRadio();
              }
            }
            this.memoryTimer.start(this.rank === 'veteran' ? 12 : 7);
          }
        }
      }
    }
    if (!sees) {
      this.targetSeenTime = Math.max(0, this.targetSeenTime - dt * 0.4);
      if (this.memoryTimer.done) this.alertness = Math.max(0, this.alertness - dt * 0.12);
    }
    this.hasTarget = sees;
  }

  hearNoise(noise) {
    if (!this.alive) return;
    const d = this.position.distanceTo(noise.position);
    if (d > noise.radius) return;
    const strength = 1 - d / noise.radius;
    this.lastKnownPlayerPos.copy(noise.position).setY(0);
    this.memoryTimer.start(4 + strength * 6);
    this.alertness = Math.min(1, this.alertness + strength * 0.65);
    if (this.state === 'PATROL' && this.alertness > 0.3) {
      this.state = 'INVESTIGATE';
      this.stateTimer.start(12);
      this.ctx.events.emit('enemy:alerted', this);
    }
    if (this.state === 'PATROL' || this.state === 'INVESTIGATE') {
      this._setPath(noise.position.clone());
    }
  }

  // ---------- FSM (high-level tactical state) ----------
  updateFSM(dt) {
    if (!this.alive) return;
    const prevState = this.state;
    switch (this.state) {
      case 'PATROL':
        if (this.alertness > 0.55 || this.hasTarget) this.state = 'COMBAT';
        else if (this.alertness > 0.25) this.state = 'INVESTIGATE';
        else this._patrol(dt);
        break;
      case 'INVESTIGATE':
        if (this.hasTarget || this.alertness > 0.7) this.state = 'COMBAT';
        else if (this.memoryTimer.done && this.alertness < 0.2) this.state = 'PATROL';
        break;
      case 'COMBAT':
        if (!this.hasTarget && this.memoryTimer.done && this.alertness < 0.35) {
          this.state = 'INVESTIGATE';
          this.stateTimer.start(8);
        }
        break;
      case 'DEAD':
        break;
    }
    if (prevState !== this.state) {
      this.bt.reset();
    }
  }

  _patrol(dt) {
    if (!this.route) return;
    if (this._pathValid()) {
      if (this._followPath(dt, 2.1)) {
        this.routeIndex = (this.routeIndex + 1) % this.route.points.length;
        this.stateTimer.start(rand(1.5, 4.5));
      }
      this.aimBlend = damp(this.aimBlend, 0, 5, dt);
    } else if (this.stateTimer.tick(dt)) {
      const wp = this.route.points[this.routeIndex];
      this._setPath(wp);
    } else {
      // idle scan
      this.yaw += dt * 0.22 * Math.sin(this.walkCycle * 0.2);
      this.aimBlend = damp(this.aimBlend, 0, 5, dt);
      this.moveSpeed = damp(this.moveSpeed, 0, 8, dt);
      this.speed01 = damp(this.speed01, 0, 8, dt);
    }
  }

  // ---------- damage ----------
  takeDamage(amount, hitZone = 'chest', direction = null, weaponId = 'unknown') {
    if (!this.alive) return false;
    const mult = hitZone === 'head' ? 2.5 : hitZone === 'legs' ? 0.68 : 1;
    // heavy armor veterans eat some damage to the chest
    const armor = this.rank === 'veteran' && hitZone === 'chest' ? 0.82 : 1;
    this.health -= amount * mult * armor;
    this.hitReact = 1;
    this.alertness = 1;
    this.memoryTimer.start(12);
    this.lastKnownPlayerPos.copy(this.ctx.player.position);
    this.suppressed = Math.min(1, this.suppressed + 0.32);
    if (this.state === 'PATROL' || this.state === 'INVESTIGATE') {
      this.state = 'COMBAT';
      this.ctx.events.emit('enemy:alerted', this);
    }
    if (this.health <= 0) {
      this._die(direction);
      return true;
    }
    return false;
  }

  _die(direction) {
    this.alive = false;
    this.state = 'DEAD';
    this.health = 0;
    this.deathTimer = 0;
    if (direction) this.deathAxis.copy(direction).setY(0).normalize();
    this.ctx.physics.removeDynamic(`enemy:${this.id}`);
    this.ctx.audio.playImpact({ pos: this.position.clone().setY(1), material: 'flesh', gain: 0.7 });
  }

  getAABB() {
    return {
      min: new V3(this.position.x - this.radius, this.position.y, this.position.z - this.radius),
      max: new V3(this.position.x + this.radius, this.position.y + this.height, this.position.z + this.radius),
    };
  }

  updateDynamicCollider() {
    const a = this.getAABB();
    this.ctx.physics.updateDynamic(`enemy:${this.id}`, a.min, a.max);
  }

  // ---------- procedural soldier rig ----------
  _buildMesh(parent) {
    const g = new THREE.Group();
    const camo = getMaterial('camo');
    const cloth = getMaterial('cloth');
    const gear = getMaterial('weapon_poly');
    const skin = getMaterial('skin');
    const dark = getMaterial('weapon_metal');

    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), camo);
    this.torso.position.y = 1.18;
    g.add(this.torso);

    this.vest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.32), gear);
    this.vest.position.y = 1.22;
    g.add(this.vest);

    this.head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), skin);
    this.head.position.y = 1.65;
    g.add(this.head);
    this.helmet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), camo);
    this.helmet.position.y = 1.78;
    g.add(this.helmet);

    this.hips = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.26), cloth);
    this.hips.position.y = 0.86;
    g.add(this.hips);

    // legs (pivot at hip)
    const makeLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.12, 0.82, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.82, 0.18), camo);
      leg.position.y = -0.41;
      pivot.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.26), dark);
      boot.position.set(0, -0.82, 0.04);
      pivot.add(boot);
      g.add(pivot);
      return pivot;
    };
    this.legL = makeLeg(-1);
    this.legR = makeLeg(1);

    // arms
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.3, 1.42, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.56, 0.15), camo);
      arm.position.y = -0.28;
      pivot.add(arm);
      g.add(pivot);
      return pivot;
    };
    this.armL = makeArm(-1);
    this.armR = makeArm(1);

    // rifle in hands
    this.rifle = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.72), dark);
    this.rifle.add(body);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.08), dark);
    mag.position.set(0, -0.12, -0.05);
    mag.rotation.x = -0.2;
    this.rifle.add(mag);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 8), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.48;
    this.rifle.add(barrel);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.2), dark);
    stock.position.z = 0.42;
    this.rifle.add(stock);
    this.rifle.position.set(0.16, 1.32, -0.3);
    this.muzzleRef = new THREE.Object3D();
    this.muzzleRef.position.set(0, 0.02, -0.62);
    this.rifle.add(this.muzzleRef);
    g.add(this.rifle);

    g.position.copy(this.position);
    g.rotation.y = this.yaw;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    parent.add(g);
    this.mesh = g;
    // register physics body (entity id enables ballistics hit resolution)
    this.ctx.physics.addDynamic(`enemy:${this.id}`, this.getAABB().min, this.getAABB().max, { entity: this.id, material: 'flesh' });
    this.ctx.physics.rebuildDynamicHash();
  }

  updateAnimation(dt) {
    const g = this.mesh;
    if (!g) return;
    g.position.copy(this.position);

    if (!this.alive) {
      // collapse animation
      this.deathTimer = Math.min(1, this.deathTimer + dt * 2.6);
      const t = this.deathTimer;
      g.rotation.set(0, this.yaw, 0);
      g.rotateOnWorldAxis(this.deathAxis, t * Math.PI * 0.5);
      g.position.y = this.position.y - t * 0.55;
      // sink slightly and fade remains far away not needed
      return;
    }

    g.rotation.y = this.yaw;

    // walk cycle
    this.walkCycle += dt * (2.4 + this.speed01 * 7.2);
    const swing = Math.sin(this.walkCycle) * 0.62 * this.speed01;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.55;
    this.armR.rotation.x = swing * 0.3;

    // aim pose blends arms + rifle up
    this.aimBlend = clamp(this.aimBlend, 0, 1);
    const aim = this.aimBlend;
    this.rifle.position.set(
      lerp(0.16, 0.02, aim),
      lerp(1.32, 1.42, aim),
      lerp(-0.3, -0.36, aim),
    );
    this.rifle.rotation.set(lerp(0.25, -0.02, aim), lerp(0.22, 0, aim), lerp(0.12, 0, aim) + this.hitReact * 0.1);
    this.armR.rotation.x = lerp(this.armR.rotation.x, -1.32 * aim - 0.15, 0.4);
    this.armR.rotation.z = lerp(0, -0.42, aim);
    this.armL.rotation.x = lerp(this.armL.rotation.x, -1.18 * aim - 0.12, 0.4);
    this.armL.rotation.z = lerp(0, 0.42, aim);

    // torso lean with movement + hit reaction
    this.torso.rotation.x = this.speed01 * 0.12 + this.hitReact * -0.22;
    this.head.rotation.x = -this.speed01 * 0.06 + this.hitReact * -0.12;
    this.hitReact = Math.max(0, this.hitReact - dt * 3.2);

    // suppression cower
    if (this.suppressed > 0.6) {
      this.torso.rotation.x += 0.16;
      this.head.rotation.x -= 0.12;
    }
    this.suppressed = Math.max(0, this.suppressed - dt * 0.18);
  }

  // ---------- main update ----------
  update(dt) {
    if (this.alive) {
      this.updatePerception(dt);
      this.updateFSM(dt);
      this.bt.tick(this, dt);
      if (this.reloadTimer.t > 0) {
        if (this.reloadTimer.tick(dt)) this.ammo = this.weapon.magSize;
      }
    }
    this.updateAnimation(dt);
  }

  get eyePosition() { return this.position.clone().setY(this.eyeHeight); }
}
