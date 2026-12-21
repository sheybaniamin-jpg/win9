// ============================================================
// EFFECTS — pooled VFX: tracers, impacts, blood, muzzle
// decals, explosions (radial damage + shockwave), smoke.
// ============================================================
import * as THREE from 'three';
import { Pool, rand, clamp } from '../core/utils.js';

const V3 = THREE.Vector3;

export class EffectsSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.scene = ctx.renderer.scene;

    // ---- tracers (stretched additive lines) ----
    this.tracerPool = new Pool(() => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);
      return { line, life: 0, maxLife: 0.06 };
    }, (t) => { t.line.visible = false; }, 48);

    // ---- impact sparks / debris points ----
    this.sparkPool = new Pool(() => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 10), 3));
      const mat = new THREE.PointsMaterial({ color: 0xffcf90, size: 0.055, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.visible = false;
      pts.frustumCulled = false;
      this.scene.add(pts);
      return { pts, vels: new Float32Array(30), life: 0, maxLife: 0.32 };
    }, (s) => { s.pts.visible = false; }, 32);

    // ---- impact dust puffs (billboard sprites) ----
    const puffTex = this._makePuffTexture();
    this.puffPool = new Pool(() => {
      const mat = new THREE.SpriteMaterial({ map: puffTex, color: 0x9a938a, transparent: true, opacity: 0.55, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      return { sp, life: 0, maxLife: 0.5, vel: new V3() };
    }, (p) => { p.sp.visible = false; }, 32);

    // ---- blood puffs ----
    this.bloodPool = new Pool(() => {
      const mat = new THREE.SpriteMaterial({ map: puffTex, color: 0x7a1410, transparent: true, opacity: 0.8, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      return { sp, life: 0, maxLife: 0.4, vel: new V3() };
    }, (p) => { p.sp.visible = false; }, 24);

    // ---- explosion flashes ----
    this.flashPool = new Pool(() => {
      const mat = new THREE.SpriteMaterial({ map: puffTex, color: 0xffa040, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      return { sp, life: 0, maxLife: 0.35 };
    }, (p) => { p.sp.visible = false; }, 8);

    // ---- shockwave rings ----
    this.ringPool = new Pool(() => {
      const geo = new THREE.RingGeometry(0.4, 0.62, 26);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffc080, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      m.rotation.x = -Math.PI / 2;
      this.scene.add(m);
      return { m, life: 0, maxLife: 0.5 };
    }, (r) => { r.m.visible = false; }, 6);

    // ---- smoke columns ----
    this.smokePool = new Pool(() => {
      const mat = new THREE.SpriteMaterial({ map: puffTex, color: 0x2a2a2a, transparent: true, opacity: 0.5, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.scene.add(sp);
      return { sp, life: 0, maxLife: 6, vel: new V3() };
    }, (p) => { p.sp.visible = false; }, 12);

    this.time = 0;
    this.pendingTracers = new Map(); // b -> {from,to} batched per frame
  }

  _makePuffTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  // ---- public API ----
  tracer(from, to, color = 0xffd27a, isPlayer = true) {
    if (!isPlayer && from.distanceToSquared(this.ctx.player.position) > 2500) return; // cull far enemy tracers
    const t = this.tracerPool.acquire();
    t.line.visible = true;
    t.life = t.maxLife;
    const pos = t.line.geometry.attributes.position;
    pos.setXYZ(0, from.x, from.y, from.z);
    pos.setXYZ(1, to.x, to.y, to.z);
    pos.needsUpdate = true;
    t.line.material.color.setHex(color);
    t.line.material.opacity = isPlayer ? 0.85 : 0.55;
  }

  impact(point, normal, material = 'concrete', exit = false) {
    // sparks for hard materials
    if (material === 'metal' || material === 'concrete' || material === 'glass') {
      const s = this.sparkPool.acquire();
      s.pts.visible = true;
      s.life = s.maxLife;
      const pos = s.pts.geometry.attributes.position;
      for (let i = 0; i < 10; i++) {
        pos.setXYZ(i, point.x, point.y, point.z);
        const v = new V3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(1.5, 5.5));
        v.addScaledVector(normal, 2.2);
        s.vels[i * 3] = v.x; s.vels[i * 3 + 1] = v.y; s.vels[i * 3 + 2] = v.z;
      }
      pos.needsUpdate = true;
      s.pts.material.color.setHex(material === 'glass' ? 0xbfe8ff : 0xffcf90);
    }
    // dust puff
    const p = this.puffPool.acquire();
    p.sp.visible = true;
    p.life = p.maxLife * (exit ? 0.7 : 1);
    p.sp.position.copy(point).addScaledVector(normal, 0.04);
    const size = rand(0.12, 0.26) * (material === 'sandbag' ? 1.5 : 1);
    p.sp.scale.setScalar(size);
    p.vel.copy(normal).multiplyScalar(rand(0.3, 0.8));
    p.sp.material.opacity = 0.5;
    p.sp.material.color.setHex(material === 'wood' ? 0x8a6a40 : material === 'sandbag' ? 0xa09070 : 0x9a938a);
  }

  blood(point, dir) {
    const p = this.bloodPool.acquire();
    p.sp.visible = true;
    p.life = p.maxLife;
    p.sp.position.copy(point);
    p.sp.scale.setScalar(rand(0.16, 0.3));
    p.vel.copy(dir).multiplyScalar(rand(0.6, 1.6));
  }

  explosion(position, radius = 6, damage = 90) {
    // flash
    const f = this.flashPool.acquire();
    f.sp.visible = true;
    f.life = f.maxLife;
    f.sp.position.copy(position);
    f.sp.scale.setScalar(radius * 1.4);
    // ring
    const r = this.ringPool.acquire();
    r.m.visible = true;
    r.life = r.maxLife;
    r.m.position.copy(position).setY(position.y + 0.1);
    r.m.scale.setScalar(1);
    r.m.userData.radius = radius;
    // smoke
    for (let i = 0; i < 5; i++) {
      const s = this.smokePool.acquire();
      s.sp.visible = true;
      s.life = s.maxLife * rand(0.6, 1);
      s.sp.position.copy(position).add(new V3(rand(-1, 1), rand(0, 1.4), rand(-1, 1)));
      s.sp.scale.setScalar(rand(1.2, 2.4));
      s.vel.set(rand(-0.4, 0.4), rand(0.5, 1.1), rand(-0.4, 0.4));
      s.sp.material.opacity = 0.55;
    }
    // sparks blast
    const s = this.sparkPool.acquire();
    s.pts.visible = true;
    s.life = s.maxLife * 1.4;
    const pos = s.pts.geometry.attributes.position;
    for (let i = 0; i < 10; i++) {
      pos.setXYZ(i, position.x, position.y, position.z);
      const v = new V3(rand(-1, 1), rand(0.1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(6, 16));
      s.vels[i * 3] = v.x; s.vels[i * 3 + 1] = v.y; s.vels[i * 3 + 2] = v.z;
    }
    pos.needsUpdate = true;

    this.ctx.audio.playExplosion(position);

    // radial damage
    const player = this.ctx.player;
    const dPlayer = player.position.distanceTo(position);
    if (dPlayer < radius) {
      player.applyDamage(damage * (1 - dPlayer / radius) * 0.9, position.clone().sub(player.position).normalize(), 'body');
      player.addSuppression(0.7);
    }
    for (const enemy of this.ctx.enemies || []) {
      if (!enemy.alive) continue;
      const d = enemy.position.distanceTo(position);
      if (d < radius) {
        enemy.takeDamage(damage * (1 - d / radius), 'chest', position.clone().sub(enemy.position).normalize().negate(), 'explosion');
      }
    }
  }

  update(dt) {
    this.time += dt;
    const pools = [this.tracerPool, this.sparkPool, this.puffPool, this.bloodPool, this.flashPool, this.ringPool, this.smokePool];
    for (const pool of pools) {
      for (let i = pool.active.length - 1; i >= 0; i--) {
        const o = pool.active[i];
        o.life -= dt;
        const k = clamp(o.life / o.maxLife, 0, 1);
        if (o.line) {
          o.line.material.opacity = k * 0.85;
          if (o.life <= 0) pool.release(o);
        } else if (o.pts) {
          const pos = o.pts.geometry.attributes.position;
          for (let j = 0; j < 10; j++) {
            pos.array[j * 3] += o.vels[j * 3] * dt;
            pos.array[j * 3 + 1] += (o.vels[j * 3 + 1] - 9.81 * dt * 0.5) * dt;
            pos.array[j * 3 + 2] += o.vels[j * 3 + 2] * dt;
            o.vels[j * 3 + 1] -= 9.81 * dt;
          }
          pos.needsUpdate = true;
          o.pts.material.opacity = k;
          if (o.life <= 0) pool.release(o);
        } else if (o.sp) {
          o.sp.position.addScaledVector(o.vel, dt);
          o.sp.material.opacity = k * (o.sp.material.color.getHex() === 0x2a2a2a ? 0.55 : 0.75);
          if (o.sp.material.color.getHex() === 0x2a2a2a) o.sp.scale.multiplyScalar(1 + dt * 0.24); // smoke expands
          if (o.life <= 0) pool.release(o);
        } else if (o.m) {
          const rad = o.m.userData.radius || 6;
          const s = 1 + (1 - k) * rad * 1.7;
          o.m.scale.setScalar(s);
          o.m.material.opacity = k * 0.6;
          if (o.life <= 0) pool.release(o);
        }
      }
    }
  }
}
