// ============================================================
// BALLISTICS — point-mass projectile simulation:
// drag, gravity drop, substep swept raycasts, material
// penetration, damage falloff, hit-zone resolution.
// ============================================================
import * as THREE from 'three';
import { Pool, clamp, rand } from '../core/utils.js';

const V3 = THREE.Vector3;

const MATERIAL_PEN = {
  sand: 0.08, dirt: 0.1, wood: 0.22, sandbag: 0.16, flesh: 0.3,
  glass: 0.06, metal: 0.95, concrete: 0.85, concrete_dark: 0.9,
};

export class BallisticSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.bullets = [];
    this.pool = new Pool(() => ({
      active: false,
      position: new V3(), velocity: new V3(),
      damage: 0, penetration: 0, drag: 0.0004,
      owner: '', weaponId: '', maxDistance: 300, traveled: 0,
      tracerColor: 0xffd27a, lastPos: new V3(), alive: 0,
    }), (b) => { b.active = false; }, 64);
    this.maxSimultaneous = 220;
    this.debug = false;
  }

  fire(opts) {
    if (this.bullets.length > this.maxSimultaneous) return;
    const b = this.pool.acquire();
    b.active = true;
    b.position.copy(opts.origin);
    b.lastPos.copy(opts.origin);
    b.velocity.copy(opts.direction).multiplyScalar(opts.speed);
    b.damage = opts.damage;
    b.penetration = opts.penetration;
    b.drag = opts.drag ?? 0.0004;
    b.owner = opts.owner;
    b.ownerEntity = opts.owner === 'player' ? 'player' : Number(String(opts.owner).split(':')[1]);
    b.weaponId = opts.weaponId;
    b.maxDistance = opts.maxDistance ?? 300;
    b.traveled = 0;
    b.tracerColor = opts.tracerColor ?? 0xffd27a;
    b.alive = 5;
    this.bullets.push(b);
  }

  update(dt) {
    const physics = this.ctx.physics;
    const gravity = physics.gravity;
    const maxStep = 0.65; // meters per substep — prevents tunneling at 900 m/s

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.alive -= dt;
      if (b.alive <= 0) { this._kill(i); continue; }

      let remaining = dt;
      while (remaining > 0 && b.active) {
        const speed = b.velocity.length();
        if (speed < 12) { b.active = false; break; }
        const stepDt = Math.min(remaining, maxStep / speed);
        remaining -= stepDt;

        // integrate: drag = -k * v * |v|
        const dragAccel = b.velocity.clone().multiplyScalar(-b.drag * speed);
        b.velocity.addScaledVector(dragAccel, stepDt);
        b.velocity.y += gravity * stepDt;

        const stepDisp = b.velocity.clone().multiplyScalar(stepDt);
        const stepLen = stepDisp.length();
        if (stepLen < 1e-6) continue;
        const dir = stepDisp.clone().normalize();

        b.lastPos.copy(b.position);
        const hit = physics.raycast(b.position, dir, stepLen + 0.02, {
          ignore: new Set([b.ownerEntity]),
        });

        if (hit) {
          b.traveled += hit.dist;
          b.position.copy(hit.point);
          const resolved = this._resolveHit(b, hit, dir);
          if (resolved === 'stop') { b.active = false; break; }
          // 'continue' after penetration — advance slightly past surface
          b.position.addScaledVector(dir, 0.12);
        } else {
          b.traveled += stepLen;
          b.position.add(stepDisp);
        }

        if (b.traveled > b.maxDistance) { b.active = false; break; }
      }

      // tracer bookkeeping (rendered by effects system)
      if (b.active && this.ctx.effects) {
        this.ctx.effects.tracer(b.lastPos, b.position, b.tracerColor, b.owner === 'player');
      } else if (!b.active) {
        this._kill(i);
      }
    }
  }

  _kill(i) {
    const b = this.bullets[i];
    b.active = false;
    this.bullets.splice(i, 1);
    this.pool.release(b);
  }

  _resolveHit(b, hit, dir) {
    const ctx = this.ctx;

    // ENTITY HIT
    if (hit.entity != null && hit.entity !== 'player') {
      const enemy = ctx.enemiesById?.get(hit.entity);
      if (enemy && enemy.alive) {
        const hitZone = this._zoneFromPoint(hit.point, enemy);
        let dmg = b.damage * this._falloff(b.traveled);
        if (b.owner !== 'player') dmg *= 0.82; // enemy damage tuned for player survivability
        const killed = enemy.takeDamage(dmg, hitZone, dir, b.weaponId);
        if (b.owner === 'player') {
          ctx.effects?.blood(hit.point, dir);
          ctx.hud?.hitmarker(hitZone === 'head');
          if (hitZone === 'head') ctx.audio.playHeadshot(); else ctx.audio.playHitmarker();
          ctx.player.stats.hits++;
          if (hitZone === 'head') ctx.player.stats.headshots++;
          if (killed) {
            ctx.player.stats.kills++;
            ctx.hud?.killfeed(`You eliminated ${enemy.rankName} with ${b.weaponId.toUpperCase()}${hitZone === 'head' ? ' · HEADSHOT' : ''}`);
            ctx.events.emit('enemy:killed', enemy);
          }
        } else {
          // enemy bullet hit player
          ctx.player.applyDamage(dmg, dir, hitZone === 'head' ? 'head' : 'body');
          ctx.effects?.blood(hit.point, dir.clone().negate());
        }
        // bullets stop in bodies unless very high penetration (pass-through on low-armor)
        return b.penetration > 0.75 && Math.random() < 0.3 ? 'continue' : 'stop';
      }
    }

    if (hit.entity === 'player') {
      if (b.owner === 'player') return 'stop'; // no self-hit from own muzzle
      ctx.player.applyDamage(b.damage * this._falloff(b.traveled) * 0.82, dir, 'body');
      ctx.effects?.blood(hit.point, dir.clone().negate());
      return 'stop';
    }

    // WORLD HIT — material response
    const mat = hit.material || 'concrete';
    ctx.effects?.impact(hit.point, hit.normal, mat);
    ctx.audio.playImpact({ pos: hit.point, material: mat, gain: clamp(1 - b.traveled / 120, 0.25, 1) });

    const resistance = MATERIAL_PEN[mat] ?? 0.7;
    const energy = b.penetration * (b.velocity.length() / 850);
    if (energy > resistance * 1.25 && b.traveled < b.maxDistance) {
      // penetrated: shed damage/velocity
      b.damage *= 0.72;
      b.velocity.multiplyScalar(0.78);
      ctx.effects?.impact(hit.point.clone().addScaledVector(dir, 0.1), dir.clone().negate(), mat, true);
      return 'continue';
    }
    return 'stop';
  }

  _falloff(dist) {
    // distance falloff handled with weapon range params per owner loosely
    return clamp(1 - Math.max(0, dist - 30) / 140, 0.55, 1);
  }

  _zoneFromPoint(point, enemy) {
    const headTop = enemy.position.y + 1.72;
    const headBottom = enemy.position.y + 1.5;
    const pelvis = enemy.position.y + 0.95;
    if (point.y >= headBottom && point.y <= headTop) return 'head';
    if (point.y < pelvis) return 'legs';
    return 'chest';
  }

  clear() {
    while (this.bullets.length) this._kill(0);
  }
}
