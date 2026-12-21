// ============================================================
// WEAPON SYSTEM — modular firearms, procedural viewmodel,
// two-bone IK arm handling, spring recoil, fire-control FSM,
// reload timelines, attachment-driven stat pipeline.
// ============================================================
import * as THREE from 'three';
import { computeStats, WEAPONS, AMMO_TYPES } from './data.js';
import { Spring, clamp, lerp, damp, rand, Timer, dampAngle } from '../core/utils.js';
import { getMaterial } from '../world/materials.js';

const V3 = THREE.Vector3;

// ---------- Procedural weapon mesh factory ----------
export function buildWeaponMesh(stats) {
  const g = new THREE.Group();
  const vm = stats.viewmodel;
  const metal = getMaterial('weapon_metal');
  const poly = getMaterial('weapon_poly');

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.085, 0.42), poly);
  receiver.position.set(0, 0, -0.02);
  g.add(receiver);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.3), metal);
  upper.position.set(0, 0.06, -0.05);
  g.add(upper);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, vm.barrel + 0.1, 10), metal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.035, -0.24 - vm.barrel / 2);
  g.add(barrel);

  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.055, vm.handguard), poly);
  handguard.position.set(0, 0.028, -0.26 - vm.handguard / 2 + 0.06);
  g.add(handguard);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 10), metal);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.035, -0.28 - vm.barrel);
  g.add(muzzle);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.075), metal);
  mag.position.set(0, -0.1, -0.04);
  mag.rotation.x = -0.14;
  g.add(mag);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.055), poly);
  grip.position.set(0, -0.1, 0.1);
  grip.rotation.x = 0.32;
  g.add(grip);

  const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 6, 12, Math.PI), metal);
  triggerGuard.position.set(0, -0.045, 0.055);
  triggerGuard.rotation.y = Math.PI / 2;
  g.add(triggerGuard);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.075, vm.stock), poly);
  stock.position.set(0, 0.005, 0.22 + vm.stock / 2);
  g.add(stock);

  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.035, 0.12), poly);
  cheek.position.set(0, 0.062, 0.26);
  g.add(cheek);

  // optics
  if (vm.optic === 'reddot') {
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.028, 0.1), metal);
    riser.position.set(0, 0.1, -0.02);
    g.add(riser);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.042, 0.07), metal);
    body.position.set(0, 0.135, -0.02);
    g.add(body);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.017, 12), new THREE.MeshStandardMaterial({ color: 0xff4433, emissive: 0xff2211, emissiveIntensity: 1.8, roughness: 0.2 }));
    lens.position.set(0, 0.135, -0.056);
    g.add(lens);
  } else if (vm.optic === 'scope') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.26, 12), metal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.125, -0.02);
    g.add(tube);
    const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.023, 14), new THREE.MeshStandardMaterial({ color: 0x6688cc, emissive: 0x224466, emissiveIntensity: 0.8, roughness: 0.1, metalness: 0.4 }));
    lensF.position.set(0, 0.125, -0.151);
    g.add(lensF);
  } else {
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.045, 0.012), metal);
    front.position.set(0, 0.098, -0.26);
    g.add(front);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.03, 0.012), metal);
    rear.position.set(0, 0.095, 0.08);
    g.add(rear);
  }

  // attachments
  const suppressor = stats.attachments.includes('suppressor');
  const comp = stats.attachments.includes('comp');
  const foregrip = stats.attachments.includes('foregrip');
  const extMag = stats.attachments.includes('ext_mag');

  if (suppressor) {
    const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.19, 12), metal);
    sup.rotation.x = Math.PI / 2;
    sup.position.set(0, 0.035, -0.34 - vm.barrel);
    sup.name = 'suppressor';
    g.add(sup);
    muzzle.visible = false;
  } else if (comp) {
    const cm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.055, 10), metal);
    cm.rotation.x = Math.PI / 2;
    cm.position.set(0, 0.035, -0.31 - vm.barrel);
    g.add(cm);
    muzzle.visible = false;
  }
  if (foregrip) {
    const fg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.11, 8), poly);
    fg.position.set(0, -0.055, -0.3);
    g.add(fg);
  }
  if (extMag) mag.scale.set(1, 1.55, 1);

  // named anchors
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.035, -0.28 - vm.barrel - (suppressor ? 0.19 : 0));
  g.add(muzzleAnchor);
  const gripAnchor = new THREE.Object3D();
  gripAnchor.position.set(0, -0.085, 0.09);
  g.add(gripAnchor);
  const foreAnchor = new THREE.Object3D();
  foreAnchor.position.set(0, -0.03, -0.28);
  g.add(foreAnchor);

  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group: g, muzzleAnchor, gripAnchor, foreAnchor, mag, suppressor };
}

// ---------- Two-bone IK arm ----------
class IKArm {
  constructor(parent, side, skinMat, sleeveMat) {
    this.side = side; // -1 left, +1 right
    this.root = new THREE.Group();
    parent.add(this.root);
    this.upperLen = 0.26; this.lowerLen = 0.25;

    this.upper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, this.upperLen, 8), sleeveMat);
    this.upper.geometry.translate(0, -this.upperLen / 2, 0);
    this.root.add(this.upper);

    this.elbow = new THREE.Group();
    this.root.add(this.elbow);
    this.lower = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, this.lowerLen, 8), sleeveMat);
    this.lower.geometry.translate(0, -this.lowerLen / 2, 0);
    this.elbow.add(this.lower);

    this.hand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.09), skinMat);
    this.hand.position.set(0, -this.lowerLen - 0.02, 0.01);
    this.elbow.add(this.hand);

    this.shoulderLocal = new V3(side * 0.14, -0.12, 0.18);
  }

  // Solve arm to reach target (in viewmodel space). Pole biases elbow down/out.
  solve(targetLocal) {
    this.root.position.copy(this.shoulderLocal);
    const toTarget = targetLocal.clone().sub(this.shoulderLocal);
    let d = toTarget.length();
    const maxD = (this.upperLen + this.lowerLen) * 0.985;
    if (d > maxD) { toTarget.multiplyScalar(maxD / d); d = maxD; }
    if (d < 1e-4) return;
    const dir = toTarget.clone().normalize();

    // law of cosines: angle between upper bone and shoulder→target
    const a = this.upperLen, b = this.lowerLen;
    const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const A = Math.acos(cosA);

    // pole vector: elbow points down and outward
    const pole = new V3(this.side * 0.75, -1, -0.15).normalize();
    // build orthonormal basis around dir
    const axis = new V3().crossVectors(dir, pole).normalize();
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
    const perp = new V3().crossVectors(axis, dir).normalize();

    const upperDir = dir.clone().multiplyScalar(Math.cos(A)).addScaledVector(perp, Math.sin(A));
    const elbowPos = this.shoulderLocal.clone().addScaledVector(upperDir, a);

    // orient root so its -Y axis points along upperDir
    const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, -1, 0), upperDir);
    this.root.quaternion.copy(q);
    this.root.position.copy(this.shoulderLocal);
    // elbow local position in root space
    this.elbow.position.set(0, -a, 0);
    // orient lower bone toward target
    const lowerDirWorld = targetLocal.clone().sub(elbowPos).normalize();
    const qLower = new THREE.Quaternion().setFromUnitVectors(new V3(0, -1, 0), lowerDirWorld);
    // convert to elbow's local space (parent has quaternion q)
    this.elbow.quaternion.copy(q.clone().invert().multiply(qLower));
    this.hand.position.set(0, -this.lowerLen - 0.015, 0.012);
  }
}

// ============================================================
export class WeaponSystem {
  constructor(ctx) {
    this.ctx = ctx;
    this.viewmodel = new THREE.Group();
    this.viewmodel.position.set(0.16, -0.16, -0.34);
    ctx.renderer.camera.add(this.viewmodel);
    ctx.renderer.scene.add(ctx.renderer.camera);

    this.weaponRoot = new THREE.Group();
    this.viewmodel.add(this.weaponRoot);

    // arms
    const sleeve = getMaterial('cloth');
    const skin = getMaterial('skin');
    this.armL = new IKArm(this.viewmodel, -1, skin, sleeve);
    this.armR = new IKArm(this.viewmodel, 1, skin, sleeve);

    // springs
    this.swayX = new Spring(60, 12);
    this.swayY = new Spring(60, 12);
    this.recoilPitch = new Spring(140, 13);
    this.recoilYaw = new Spring(120, 12);
    this.recoilRoll = new Spring(110, 12);
    this.recoilZ = new Spring(160, 14);
    this.bobT = 0;
    this.adsBlend = 0;
    this.sprintBlend = 0;
    this.leanBlend = 0;
    this.time = 0;

    this.loadout = [];      // [{ id, attachments }]
    this.slots = [];
    this.current = null;    // active slot
    this.currentStats = null;
    this.meshRefs = null;

    // fire control FSM: 'idle' | 'firing' | 'reloading' | 'swapping'
    this.state = 'idle';
    this.fireModeIndex = 0;
    this.triggerHeld = false;
    this.triggerDebounced = false;
    this.shotTimer = new Timer(0);
    this.burstCount = 3;
    this.spread = 0;
    this.reloadTimer = new Timer(0);
    this.reloadIsEmpty = false;
    this.swapTimer = new Timer(0);
    this.magOffsetY = 0;
    this.boltOffset = 0;
    this.dryFireCooldown = 0;

    // muzzle flash rig
    this.flashLight = new THREE.PointLight(0xffc060, 0, 9, 2);
    this.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({
      color: 0xffd890, transparent: true, opacity: 0.95, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.flash.visible = false;
    this.flashTimer = 0;
    this.weaponRoot.add(this.flash);
    this.weaponRoot.add(this.flashLight);
  }

  // ---------- Loadout ----------
  setLoadout(loadout) {
    // loadout: [{id, attachments}] length ≤ 4
    this.loadout = loadout;
    this.slots = loadout.map((w) => ({
      def: computeStats(w.id, w.attachments),
      ammo: computeStats(w.id, w.attachments).magSize,
      reserve: computeStats(w.id, w.attachments).magSize * 5,
    }));
    this.current = null;
    this._equip(0, true);
  }

  _equip(index, instant = false) {
    if (index < 0 || index >= this.slots.length) return;
    const doEquip = () => {
      this.current = this.slots[index];
      this.currentStats = this.current.def;
      this.fireModeIndex = 0;
      this.spread = 0;
      // rebuild mesh (keep flash rig)
      for (const c of [...this.weaponRoot.children]) {
        if (c !== this.flash && c !== this.flashLight) this.weaponRoot.remove(c);
      }
      const built = buildWeaponMesh(this.currentStats);
      this.meshRefs = built;
      this.weaponRoot.add(built.group);
      this.ctx.audio.playSwap(this._muzzleWorldPos());
    };
    if (instant) { doEquip(); this.state = 'idle'; return; }
    this.state = 'swapping';
    this.swapTimer.start(0.42);
    this._pendingEquip = doEquip;
  }

  switchWeapon(index) {
    if (this.state === 'reloading') return;
    if (this.slots[index] && this.slots[index] !== this.current) this._equip(index);
  }

  cycleWeapon(dir) {
    const idx = this.slots.indexOf(this.current);
    this.switchWeapon((idx + dir + this.slots.length) % this.slots.length);
  }

  toggleFireMode() {
    const modes = this.currentStats.modes;
    this.fireModeIndex = (this.fireModeIndex + 1) % modes.length;
    this.ctx.audio.playWeaponMech([{ t: 0, freq: 900, gain: 0.12, dur: 0.05 }], this._muzzleWorldPos());
    this.ctx.hud?.refreshWeapon();
  }

  get fireMode() { return this.currentStats.modes[this.fireModeIndex]; }

  // ---------- Firing ----------
  _muzzleWorldPos() {
    const p = new V3();
    (this.meshRefs?.muzzleAnchor || this.weaponRoot).getWorldPosition(p);
    return p;
  }
  _muzzleWorldDir() {
    const d = new V3();
    (this.meshRefs?.muzzleAnchor || this.weaponRoot).getWorldDirection(d);
    return d.negate().normalize(); // anchor faces -Z
  }

  tryFire(dt, wantFire) {
    if (!wantFire) {
      this.triggerDebounced = false;
      if (this.fireMode === 'burst') this.burstCount = 3;
    }
    if (this.state === 'reloading' || this.state === 'swapping') return;
    this.triggerHeld = wantFire;

    if (this.dryFireCooldown > 0) this.dryFireCooldown -= dt;
    if (!this.shotTimer.tick(dt) && this.shotTimer.t > 0) return;

    const mode = this.fireMode;
    const canSemi = mode === 'semi' && wantFire && !this.triggerDebounced;
    const canAuto = mode === 'auto' && wantFire;
    const canBurst = mode === 'burst' && wantFire && this.burstCount > 0;

    if (canAuto || canSemi || canBurst) {
      if (this.current.ammo <= 0) {
        if (this.dryFireCooldown <= 0) {
          this.ctx.audio.playDryFire(this._muzzleWorldPos());
          this.dryFireCooldown = 0.35;
        }
        return;
      }
      this._fireOnce();
      if (mode === 'burst') {
        this.burstCount--;
        if (this.burstCount <= 0) this.triggerDebounced = true;
      } else if (mode === 'semi') {
        this.triggerDebounced = true;
      }
      this.shotTimer.start(this.currentStats.shotInterval);
    }
  }

  _fireOnce() {
    const s = this.currentStats;
    this.current.ammo--;
    if (this.ctx.player?.stats) this.ctx.player.stats.shots++;

    const muzzlePos = this._muzzleWorldPos();
    const baseDir = this._muzzleWorldDir();

    // spread in radians
    const ads = this.adsBlend > 0.6;
    const moveMult = 1 + this.ctx.player.speed01 * (ads ? 0.6 : 1.6);
    const spreadDeg = (ads ? s.adsSpread : s.hipSpread) + this.spread;
    const spreadRad = THREE.MathUtils.degToRad(spreadDeg * moveMult);
    const dir = baseDir.clone();
    const right = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize();
    const up = new V3().crossVectors(right, dir).normalize();
    dir.addScaledVector(right, rand(-1, 1) * spreadRad)
       .addScaledVector(up, rand(-1, 1) * spreadRad)
       .normalize();

    const ammo = AMMO_TYPES[s.ammo];
    this.ctx.ballistics.fire({
      origin: muzzlePos.clone().addScaledVector(dir, 0.25),
      direction: dir,
      speed: ammo.speed * (s.attachments.includes('ap_rounds') ? 0.97 : 1),
      drag: ammo.drag,
      damage: s.damage,
      penetration: s.penetration,
      owner: 'player',
      weaponId: s.id,
      tracerColor: ammo.tracer,
      maxDistance: 400,
    });

    // spread accumulation
    this.spread = Math.min(s.maxSpread, this.spread + s.spreadPerShot);

    // recoil impulse
    const kick = s.recoilUp * (ads ? 0.72 : 1);
    this.recoilPitch.impulse(kick * rand(0.8, 1.25));
    this.recoilYaw.impulse(s.recoilSide * rand(-1, 1));
    this.recoilRoll.impulse(s.recoilSide * 0.6 * rand(-1, 1));
    this.recoilZ.impulse(0.9 * s.cameraKick);
    this.ctx.player.addCameraKick(kick * 0.55 * s.cameraKick, s.recoilSide * rand(-0.5, 0.5) * s.cameraKick);

    // muzzle flash + light + sound
    this.flashTimer = 0.045;
    this.flash.visible = true;
    this.flash.position.copy(this.meshRefs.muzzleAnchor.position);
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flash.material.opacity = 0.7 + Math.random() * 0.3;
    this.flashLight.intensity = 9 + Math.random() * 5;
    this.flashLight.position.copy(this.meshRefs.muzzleAnchor.position);

    const suppressed = s.attachments.includes('suppressor');
    this.ctx.audio.playShot({ pos: muzzlePos, suppressed, kind: s.class === 'pistol' ? 'pistol' : s.class === 'smg' ? 'smg' : 'rifle' });

    // noise event for AI hearing
    this.ctx.events.emit('noise', {
      position: muzzlePos.clone(),
      radius: s.noiseRadius * (suppressed ? 0.4 : 1),
      source: 'player',
    });
  }

  startReload() {
    if (this.state !== 'idle') return;
    const s = this.currentStats;
    if (this.current.ammo >= s.magSize || this.current.reserve <= 0) return;
    this.reloadIsEmpty = this.current.ammo === 0;
    this.state = 'reloading';
    this.reloadTimer.start(this.reloadIsEmpty ? s.reloadEmpty : s.reloadTactical);
    this.ctx.audio.playMagOut(this._muzzleWorldPos());
  }

  // Called after damage/ammo pickups
  refillAmmo(frac = 1) {
    for (const slot of this.slots) {
      slot.reserve = Math.min(slot.def.magSize * 5, slot.reserve + Math.round(slot.def.magSize * 2 * frac));
    }
    this.ctx.hud?.refreshWeapon();
  }
  healRefill() { /* weapon-side placeholder for consistency */ }

  // ---------- Per-frame ----------
  update(dt, input, player) {
    this.time += dt;
    const s = this.currentStats;

    // state machines
    if (this.state === 'reloading') {
      const done = this.reloadTimer.tick(dt);
      const t = this.reloadTimer.progress;
      // timeline: mag drops ~35%, bolt back on empty at ~78%
      if (t > 0.28 && t < 0.42 && this.magOffsetY < 0.22) this.magOffsetY += dt * 1.4;
      if (t > 0.5 && t < 0.62 && !this._magInPlayed) { this._magInPlayed = true; this.ctx.audio.playMagIn(this._muzzleWorldPos()); }
      if (t > 0.5) this.magOffsetY = Math.max(0, this.magOffsetY - dt * 1.8);
      if (this.reloadIsEmpty && t > 0.74 && !this._boltPlayed) { this._boltPlayed = true; this.ctx.audio.playBolt(this._muzzleWorldPos()); this.boltOffset = 0.05; }
      this.boltOffset = Math.max(0, this.boltOffset - dt * 0.3);
      if (done) {
        const need = s.magSize - this.current.ammo;
        const take = Math.min(need, this.current.reserve);
        this.current.ammo += take;
        this.current.reserve -= take;
        this.state = 'idle';
        this._magInPlayed = false; this._boltPlayed = false;
        this.magOffsetY = 0;
        this.ctx.hud?.refreshWeapon();
      }
    } else if (this.state === 'swapping') {
      if (this.swapTimer.tick(dt) && this._pendingEquip) {
        this._pendingEquip();
        this._pendingEquip = null;
        this.state = 'idle';
      }
    }

    // firing
    this.tryFire(dt, input.mouseDown(0) && player.canAct);

    // spread recovery
    if (!this.triggerHeld) this.spread = Math.max(0, this.spread - s.spreadRecovery * dt);
    else this.spread = Math.max(0, this.spread - s.spreadRecovery * 0.35 * dt);

    // auto reload on empty (after trigger release)
    if (this.current.ammo === 0 && !this.triggerHeld && this.state === 'idle' && this.current.reserve > 0) {
      this.startReload();
    }

    // springs
    this.recoilPitch.target = 0; this.recoilYaw.target = 0;
    this.recoilRoll.target = 0; this.recoilZ.target = 0;
    this.recoilPitch.update(dt); this.recoilYaw.update(dt);
    this.recoilRoll.update(dt); this.recoilZ.update(dt);

    // sway driven by look deltas
    const sens = 0.00022;
    this.swayX.target = clamp(-input.mouse.dx * sens, -0.028, 0.028);
    this.swayY.target = clamp(input.mouse.dy * sens, -0.028, 0.028);
    this.swayX.update(dt); this.swayY.update(dt);

    // blends
    this.adsBlend = damp(this.adsBlend, player.adsT, 12, dt);
    this.sprintBlend = damp(this.sprintBlend, player.sprinting && player.speed01 > 0.3 ? 1 : 0, 10, dt);
    this.leanBlend = damp(this.leanBlend, player.lean, 10, dt);

    // viewmodel transform
    const ads = this.adsBlend;
    const sprint = this.sprintBlend;
    const bobAmp = player.speed01 * (player.grounded ? 1 : 0.15) * (1 - ads * 0.8);
    this.bobT += dt * (player.sprinting ? 11.5 : 7.2) * (0.3 + player.speed01);
    const bobX = Math.sin(this.bobT) * 0.011 * bobAmp;
    const bobY = Math.abs(Math.cos(this.bobT)) * 0.012 * bobAmp;

    const baseX = lerp(lerp(0.16, 0.0, ads), 0.1, sprint);
    const baseY = lerp(lerp(-0.16, -0.083, ads), -0.2, sprint);
    const baseZ = lerp(-0.34 + this.recoilZ.value * -0.012, -0.3, ads);
    const sprintPitch = sprint * 0.5;
    const swapDip = this.state === 'swapping' ? Math.sin(this.swapTimer.progress * Math.PI) * 0.22 : 0;

    this.viewmodel.position.set(
      baseX + this.swayX.value + bobX + this.leanBlend * -0.03,
      baseY + this.swayY.value + bobY - swapDip,
      baseZ,
    );
    this.viewmodel.rotation.set(
      -this.recoilPitch.value * 0.012 + this.swayY.value * 1.4 + sprintPitch + swapDip * 1.6,
      -this.swayX.value * 1.6 + this.recoilYaw.value * 0.012,
      -this.recoilRoll.value * 0.012 + this.leanBlend * 0.12 - sprint * 0.32,
    );

    // iron-sight alignment fine-tune at full ADS
    if (this.meshRefs) {
      const mag = this.meshRefs.mag;
      mag.position.y = -0.1 - this.magOffsetY;
      mag.rotation.x = -0.14 + this.magOffsetY * 2.2;
    }

    // IK arms to grip anchors
    if (this.meshRefs) {
      const gripT = this.meshRefs.gripAnchor.position.clone().add(new V3(0, -0.02, 0.02));
      const foreT = this.meshRefs.foreAnchor.position.clone().add(new V3(0, -0.015, 0.02));
      this.armR.solve(gripT);
      this.armL.solve(foreT);
    }

    // muzzle flash decay
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 320);
      if (this.flashTimer <= 0) { this.flash.visible = false; this.flashLight.intensity = 0; }
    }

    // camera FOV handled by player; feed adsT
    player.adsT = damp(player.adsT, (input.mouseDown(2) && this.state !== 'reloading' && this.state !== 'swapping' && player.canAct) ? 1 : 0, 1 / Math.max(0.01, s.adsTime), dt);
  }

  getAmmoInfo() {
    return {
      name: this.currentStats.name,
      mag: this.current.ammo,
      magSize: this.currentStats.magSize,
      reserve: this.current.reserve,
      mode: this.fireMode.toUpperCase(),
      reloading: this.state === 'reloading',
    };
  }
}
