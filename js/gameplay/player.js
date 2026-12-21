// ============================================================
// PLAYER — FPS controller: capsule movement, stance FSM,
// stamina, lean, ADS FOV, camera kick springs, damage model.
// ============================================================
import * as THREE from 'three';
import { clamp, lerp, damp, Spring, dampAngle, degToRad, Timer } from '../core/utils.js';

const V3 = THREE.Vector3;

export class PlayerController {
  constructor(ctx) {
    this.ctx = ctx;
    this.position = new V3(48, 0, 62);      // feet
    this.velocity = new V3();
    this.yaw = Math.atan2(48, 62);           // face the outpost from spawn
    this.pitch = 0;
    this.radius = 0.34;
    this.height = 1.82;
    this.crouchHeight = 1.15;
    this.eyeHeight = 1.66;
    this.crouchEye = 0.98;

    this.health = 100; this.maxHealth = 100;
    this.armor = 50; this.maxArmor = 100;
    this.stamina = 100;

    this.stance = 'stand';       // stand | crouch | prone-limited
    this.grounded = true;
    this.sprinting = false;
    this.leaning = 0;            // -1..1
    this.lean = 0;
    this.adsT = 0;
    this.speed01 = 0;
    this.canAct = true;
    this.alive = true;

    this.kickPitch = new Spring(90, 12);
    this.kickYaw = new Spring(80, 11);
    this.stepTimer = 0;
    this.landTimer = 0;
    this.lastFallSpeed = 0;
    this.regenDelay = new Timer(0);
    this.hitFlash = 0;
    this.suppression = 0;        // 0..1, decays; shakes aim
    this.invulnTimer = new Timer(0);

    this.baseFov = 90;
    this.fov = 90;

    this.stats = { shots: 0, hits: 0, kills: 0, headshots: 0, damageTaken: 0, startTime: performance.now() };
    this.headBobT = 0;
  }

  get aabb() {
    const h = this.stance === 'crouch' ? this.crouchHeight : this.height;
    return {
      min: new V3(this.position.x - this.radius, this.position.y, this.position.z - this.radius),
      max: new V3(this.position.x + this.radius, this.position.y + h, this.position.z + this.radius),
    };
  }

  addCameraKick(pitch, yaw) {
    this.kickPitch.impulse(pitch * 0.02);
    this.kickYaw.impulse(yaw * 0.02);
  }

  addSuppression(amount) {
    this.suppression = Math.min(1, this.suppression + amount);
    this.ctx.hud?.setSuppression(this.suppression);
  }

  applyDamage(amount, direction = null, hitZone = 'body') {
    if (!this.alive || !this.invulnTimer.done) return;
    const zoneMult = hitZone === 'head' ? 1.8 : 1;
    let dmg = amount * zoneMult;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, dmg * 0.55);
      this.armor -= absorbed;
      dmg -= absorbed;
    }
    this.health -= dmg;
    this.stats.damageTaken += dmg;
    this.regenDelay.start(6);
    this.hitFlash = 1;
    this.invulnTimer.start(0.06);
    this.addSuppression(0.35);
    this.ctx.hud?.damageFlash();
    this.ctx.events.emit('player:hit', { amount: dmg, direction, position: this.position.clone() });
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
      this.canAct = false;
      this.ctx.events.emit('player:died');
    }
  }

  update(dt, input, physics) {
    if (!this.alive) {
      // death camera sink
      this.pitch = damp(this.pitch, -0.55, 3, dt);
      this._applyCamera(dt);
      return;
    }

    const sens = 0.0021 * (this.ctx.settings?.sensitivity ?? 1) * lerp(1, this.currentAdsSens ?? 0.62, this.adsT);
    this.yaw -= input.mouse.dx * sens;
    this.pitch -= input.mouse.dy * sens;
    this.pitch = clamp(this.pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);

    // stance
    const wantCrouch = input.isDown('KeyC') || input.isDown('ControlLeft');
    const wantSprint = input.isDown('ShiftLeft') && !wantCrouch && this.stamina > 2 && input.isDown('KeyW');
    this.sprinting = wantSprint && this.adsT < 0.25;
    if (wantCrouch && this.stance !== 'crouch') {
      // check clearance above when uncrouching later
      this.stance = 'crouch';
    } else if (!wantCrouch && this.stance === 'crouch') {
      const testAABB = {
        min: new V3(this.position.x - this.radius, this.position.y, this.position.z - this.radius),
        max: new V3(this.position.x + this.radius, this.position.y + this.height, this.position.z + this.radius),
      };
      const q = physics.overlapBox(testAABB.min, testAABB.max);
      const blocked = q.some((c) => !c.entity);
      if (!blocked) this.stance = 'stand';
    }

    // lean (Q/E hold)
    const leanTarget = input.isDown('KeyQ') ? -1 : input.isDown('KeyE') ? 1 : 0;
    this.lean = damp(this.lean, leanTarget, 9, dt);
    this.leaning = this.lean;

    // movement input (camera-relative, flattened)
    const fwd = new V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new V3(-fwd.z, 0, fwd.x);
    const wish = new V3();
    if (input.isDown('KeyW')) wish.add(fwd);
    if (input.isDown('KeyS')) wish.sub(fwd);
    if (input.isDown('KeyD')) wish.add(right);
    if (input.isDown('KeyA')) wish.sub(right);
    const moving = wish.lengthSq() > 0.01;
    if (moving) wish.normalize();

    // speeds
    let maxSpeed = 4.4;
    if (this.stance === 'crouch') maxSpeed = 2.1;
    else if (this.sprinting && this.stamina > 0) maxSpeed = 7.1;
    else if (this.adsT > 0.5) maxSpeed = 2.6;
    if (this.suppression > 0.6) maxSpeed *= 0.88;

    // stamina
    if (this.sprinting && moving) {
      this.stamina = Math.max(0, this.stamina - 16 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 12 * dt);
    }

    // acceleration with friction
    const accel = this.grounded ? 42 : 9;
    const targetVel = wish.multiplyScalar(maxSpeed);
    this.velocity.x = damp(this.velocity.x, targetVel.x, accel / 6, dt);
    this.velocity.z = damp(this.velocity.z, targetVel.z, accel / 6, dt);

    // jump / gravity
    if (this.grounded && input.pressed('Space') && this.stamina > 8 && this.stance !== 'crouch') {
      this.velocity.y = 5.1;
      this.grounded = false;
      this.stamina -= 8;
    }
    this.velocity.y += physics.gravity * dt;
    this.velocity.y = Math.max(this.velocity.y, -55);

    // integrate via physics sweep
    const delta = this.velocity.clone().multiplyScalar(dt);
    const aabb = this.aabb;
    const res = physics.moveAABB(aabb, delta, { stepHeight: 0.42 });
    // write back (feet position)
    this.position.x = (aabb.min.x + aabb.max.x) / 2;
    this.position.z = (aabb.min.z + aabb.max.z) / 2;
    this.position.y = aabb.min.y;

    const wasGrounded = this.grounded;
    this.grounded = res.grounded;
    if (this.grounded) {
      if (!wasGrounded && this.lastFallSpeed < -8) {
        const fallDmg = (-this.lastFallSpeed - 8) * 3.2;
        if (fallDmg > 0) this.applyDamage(fallDmg, null, 'legs');
        this.landTimer = 0.22;
      }
      if (this.velocity.y < 0) this.velocity.y = -2;
      this.lastFallSpeed = 0;
    } else {
      this.lastFallSpeed = this.velocity.y;
    }
    if (res.hitCeiling && this.velocity.y > 0) this.velocity.y = 0;

    // footsteps
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speed01 = clamp(speed / 7.1, 0, 1);
    if (this.grounded && speed > 0.6) {
      const interval = this.sprinting ? 0.32 : this.stance === 'crouch' ? 0.55 : 0.42;
      this.stepTimer -= dt * (speed / 4.4);
      if (this.stepTimer <= 0) {
        this.stepTimer = interval;
        this.ctx.audio.playStep({
          pos: this.position.clone().add(new V3(0, 0.1, 0)),
          surface: this._surfaceUnder(physics),
          run: this.sprinting,
          gain: this.stance === 'crouch' ? 0.45 : 1,
        });
        // movement noise for AI (crouch nearly silent)
        this.ctx.events.emit('noise', {
          position: this.position.clone(),
          radius: this.sprinting ? 16 : this.stance === 'crouch' ? 1.5 : 7,
          source: 'player',
        });
      }
    }

    // health regen (delayed, partial — tactical pacing)
    if (this.regenDelay.tick(dt) && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + 4.5 * dt);
    }

    // suppression decay
    if (this.suppression > 0) {
      this.suppression = Math.max(0, this.suppression - 0.16 * dt);
      this.ctx.hud?.setSuppression(this.suppression);
    }
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.2);

    this.landTimer = Math.max(0, this.landTimer - dt);
    this._applyCamera(dt);
  }

  _surfaceUnder(physics) {
    const hit = physics.raycast(this.position.clone().add(new V3(0, 0.4, 0)), new V3(0, -1, 0), 1.2, { hitEntities: false });
    return hit?.material === 'metal' ? 'metal' : hit?.material === 'wood' ? 'wood' : 'dirt';
  }

  _applyCamera(dt) {
    const cam = this.ctx.renderer.camera;
    this.kickPitch.target = 0; this.kickYaw.target = 0;
    this.kickPitch.update(dt); this.kickYaw.update(dt);

    // weapon-advertised ADS sensitivity
    this.currentAdsSens = this.ctx.weapon?.currentStats?.adsSensitivity ?? 0.62;

    // subtle breathing + suppression tremor
    const breathe = Math.sin(this.ctx.time * 1.4) * 0.0013 * (1 - this.speed01);
    const tremor = this.suppression * 0.013;
    const t = this.ctx.time;
    const shakeX = (Math.sin(t * 21.7) + Math.sin(t * 13.3)) * tremor * 0.5;
    const shakeY = (Math.sin(t * 17.9) + Math.sin(t * 26.1)) * tremor * 0.5;

    const eyeH = lerp(this.eyeHeight, this.crouchEye, this.stance === 'crouch' ? 1 : 0);
    cam.position.set(this.position.x, this.position.y + eyeH + (this.landTimer > 0 ? -this.landTimer * 0.25 : 0), this.position.z);

    cam.rotation.set(
      this.pitch + this.kickPitch.value + breathe + shakeY,
      this.yaw + this.kickYaw.value + shakeX,
      this.lean * -0.075 + (this.landTimer > 0 ? Math.sin(this.landTimer * 30) * 0.012 : 0),
    );

    // FOV: base → ads → sprint
    const weaponFovMult = this.ctx.weapon?.currentStats?.adsFov ?? 0.78;
    const sprintFov = this.sprinting ? 7 : 0;
    const targetFov = lerp(this.baseFov, this.baseFov * weaponFovMult, this.adsT) + sprintFov;
    this.fov = damp(this.fov, targetFov, 11, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
  }

  getEyePosition() {
    return new V3(this.position.x, this.position.y + (this.stance === 'crouch' ? this.crouchEye : this.eyeHeight), this.position.z);
  }
}
