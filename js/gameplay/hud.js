// ============================================================
// HUD — DOM updates, compass, killfeed, hitmarkers, subtitles,
// intel toasts, objective tracker, canvas tactical map.
// ============================================================
import { clamp, lerp, radToDeg } from '../core/utils.js';

export class HUD {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      crosshair: document.getElementById('crosshair'),
      hitmarker: document.getElementById('hitmarker'),
      damageVignette: document.getElementById('damage-vignette'),
      suppression: document.getElementById('suppression-overlay'),
      healthFill: document.getElementById('health-fill'),
      healthNum: document.getElementById('health-num'),
      armorFill: document.getElementById('armor-fill'),
      staminaFill: document.getElementById('stamina-fill'),
      stance: document.getElementById('stance-indicator'),
      weaponName: document.getElementById('weapon-name'),
      fireMode: document.getElementById('fire-mode'),
      ammoMag: document.getElementById('ammo-mag'),
      ammoReserve: document.getElementById('ammo-reserve'),
      weaponSlots: document.getElementById('weapon-slots'),
      grenade: document.getElementById('grenade-display'),
      medkit: document.getElementById('medkit-display'),
      interact: document.getElementById('interact-prompt'),
      killfeed: document.getElementById('killfeed'),
      subtitle: document.getElementById('subtitle'),
      intel: document.getElementById('intel-toast'),
      compassStrip: document.getElementById('compass-strip'),
      objectiveList: document.getElementById('objective-list'),
      squad: document.getElementById('squad-status'),
      fps: document.getElementById('fps-counter'),
    };
    this.hitTimer = 0;
    this.subtitleTimer = 0;
    this.intelTimer = 0;
    this.killfeedItems = [];
    this.showFps = false;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
  }

  show() { this.el.hud.classList.remove('hidden'); }
  hide() { this.el.hud.classList.add('hidden'); }

  // ---------- live values ----------
  update(dt, ctx) {
    const p = ctx.player;
    this.el.healthFill.style.width = `${clamp(p.health, 0, 100)}%`;
    this.el.healthNum.textContent = Math.ceil(p.health);
    this.el.healthFill.style.background = p.health < 30 ? 'linear-gradient(90deg,#a03030,#d05040)' : 'linear-gradient(90deg,#7aa03a,#a8c85a)';
    this.el.armorFill.style.width = `${clamp(p.armor, 0, 100)}%`;
    this.el.staminaFill.style.width = `${clamp(p.stamina, 0, 100)}%`;
    this.el.stance.textContent = p.stance === 'crouch' ? 'CROUCHED' : p.sprinting ? 'SPRINTING' : 'STANDING';

    // crosshair spread
    const spread = (ctx.weapon?.spread ?? 0) + (p.speed01 * 6) + (p.sprinting ? 8 : 0);
    const gap = 6 + spread * 1.6 + (1 - (ctx.weapon?.adsBlend ?? 0)) * 4;
    const ch = this.el.crosshair;
    ch.querySelector('.t').style.top = `${-gap}px`;
    ch.querySelector('.b').style.bottom = `${-gap}px`;
    ch.querySelector('.l').style.left = `${-gap}px`;
    ch.querySelector('.r').style.right = `${-gap}px`;
    ch.classList.toggle('ads', (ctx.weapon?.adsBlend ?? 0) > 0.6);

    // timers
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) this.el.hitmarker.style.opacity = 0;
    }
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.el.subtitle.textContent = '';
    }
    if (this.intelTimer > 0) {
      this.intelTimer -= dt;
      if (this.intelTimer <= 0) this.el.intel.classList.add('hidden');
    }

    // damage vignette follows hit flash
    this.el.damageVignette.style.opacity = clamp(p.hitFlash, 0, 1) * 0.85;

    // compass
    const yawDeg = ((radToDeg(p.yaw) % 360) + 360) % 360;
    const dirNames = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const heading = dirNames[Math.round(yawDeg / 45) % 8];
    this.el.compassStrip.textContent = `${heading}  ${Math.round(yawDeg)}°`;

    // squad status → mission progress
    if (ctx.mission) {
      this.el.squad.textContent = ctx.mission.getProgressText();
    }

    // fps
    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum > 0.5) {
      const fps = this.fpsFrames / this.fpsAccum;
      this.fpsFrames = 0; this.fpsAccum = 0;
      if (this.showFps) {
        const info = ctx.renderer.renderer.info;
        this.el.fps.textContent = `${fps.toFixed(0)} FPS · ${info.render.triangles.toLocaleString()} tris · calls ${info.render.calls}`;
      } else {
        this.el.fps.textContent = '';
      }
    }

    this.refreshWeapon();
  }

  refreshWeapon() {
    const ctx = window.__game;
    if (!ctx?.weapon?.currentStats) return;
    const info = ctx.weapon.getAmmoInfo();
    this.el.weaponName.textContent = info.name;
    this.el.fireMode.textContent = info.mode + (info.reloading ? ' · RELOADING' : '');
    this.el.ammoMag.textContent = info.mag;
    this.el.ammoReserve.textContent = `/ ${info.reserve}`;
    const slots = ctx.weapon.slots.map((s, i) => {
      const cur = s === ctx.weapon.current;
      return `${cur ? '▸' : ''}${i + 1}:${s.def.name}`;
    });
    this.el.weaponSlots.textContent = slots.join('  ');
  }

  // ---------- events ----------
  hitmarker(headshot = false) {
    this.el.hitmarker.style.opacity = 1;
    this.el.hitmarker.style.color = headshot ? '#ffd24a' : '#ff5544';
    this.el.hitmarker.textContent = headshot ? '✕!' : '✕';
    this.hitTimer = headshot ? 0.22 : 0.14;
  }

  damageFlash() { /* player.hitFlash drives the vignette */ }

  setSuppression(x) {
    this.el.suppression.style.opacity = clamp(x, 0, 1) * 0.62;
  }

  killfeed(text) {
    const div = document.createElement('div');
    div.textContent = text;
    this.el.killfeed.prepend(div);
    setTimeout(() => div.remove(), 6500);
    while (this.el.killfeed.children.length > 6) this.el.killfeed.lastChild.remove();
  }

  showSubtitle(text, duration = 4) {
    this.el.subtitle.textContent = text;
    this.subtitleTimer = duration;
  }

  showIntel(text) {
    this.el.intel.textContent = text;
    this.el.intel.classList.remove('hidden');
    this.intelTimer = 5.5;
  }

  setInteract(text) {
    if (text) {
      this.el.interact.textContent = text;
      this.el.interact.classList.remove('hidden');
    } else this.el.interact.classList.add('hidden');
  }

  setObjectives(objectives) {
    this.el.objectiveList.innerHTML = objectives
      .filter((o) => !o.hidden)
      .map((o) => {
        const cls = o.state === 'done' ? 'done' : o.state === 'locked' ? '' : 'active';
        const icon = o.state === 'done' ? '☑' : o.state === 'optional' ? '◈' : o.state === 'locked' ? '🔒' : '☐';
        return `<div class="${cls}">${icon} ${o.label}</div>`;
      })
      .join('');
  }

  setObjectiveText(id, text) {
    // light-weight dynamic label for defend timer
    const list = this.el.objectiveList;
    const nodes = [...list.children];
    // defend is 4th visible objective
    const idx = [...list.children].findIndex((n) => n.textContent.toLowerCase().includes('extraction') || n.textContent.toLowerCase().includes('hold') || n.textContent.toLowerCase().includes('reach'));
    if (idx >= 0) nodes[idx].textContent = `☐ ${text}`;
    else if (nodes.length) nodes[nodes.length - 1].textContent = `☐ ${text}`;
  }

  // ---------- tactical map ----------
  drawTacmap(ctx) {
    const canvas = document.getElementById('tacmap-canvas');
    const g = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const bounds = ctx.level.bounds;
    const scale = W / (bounds.max.x - bounds.min.x);
    const toMap = (x, z) => [
      (x - bounds.min.x) * scale,
      (z - bounds.min.z) * scale,
    ];

    g.fillStyle = '#0d130c';
    g.fillRect(0, 0, W, H);

    // grid
    g.strokeStyle = 'rgba(120,150,90,0.14)';
    for (let i = 0; i <= 8; i++) {
      g.beginPath(); g.moveTo((W / 8) * i, 0); g.lineTo((W / 8) * i, H); g.stroke();
      g.beginPath(); g.moveTo(0, (H / 8) * i); g.lineTo(W, (H / 8) * i); g.stroke();
    }

    // colliders (buildings)
    g.fillStyle = 'rgba(160,180,120,0.32)';
    for (const c of ctx.level.colliders) {
      if (c.meta.ground) continue;
      const [x0, y0] = toMap(c.min.x, c.min.z);
      const [x1, y1] = toMap(c.max.x, c.max.z);
      g.fillRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
    }

    // extraction
    const [ex, ey] = toMap(ctx.level.extraction.center.x, ctx.level.extraction.center.z);
    const er = ctx.level.extraction.radius * scale;
    g.strokeStyle = '#88ff66'; g.lineWidth = 2;
    g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.stroke();

    // comms relay
    const [rx, ry] = toMap(ctx.level.commsRelay.position.x, ctx.level.commsRelay.position.z);
    g.fillStyle = ctx.mission?.phase >= 2 ? '#ff5533' : '#aa6644';
    g.fillRect(rx - 4, ry - 4, 8, 8);
    g.fillStyle = '#e8c090';
    g.font = '10px monospace';
    g.fillText('RELAY', rx + 7, ry + 3);

    // enemies (only if intel collected or alive-sensed: show direction blips)
    for (const e of ctx.enemies) {
      if (!e.alive) continue;
      const known = ctx.mission?.intelCollected >= 1 && e.alertness > 0.1;
      if (!known) continue;
      const [x, y] = toMap(e.position.x, e.position.z);
      g.fillStyle = e.hasTarget ? '#ff4433' : '#dd8833';
      g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill();
    }

    // player arrow
    const [px, py] = toMap(ctx.player.position.x, ctx.player.position.z);
    g.save();
    g.translate(px, py);
    g.rotate(-ctx.player.yaw);
    g.fillStyle = '#c8f06a';
    g.beginPath();
    g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6);
    g.closePath(); g.fill();
    g.restore();

    // legend
    g.fillStyle = 'rgba(200,230,160,0.8)';
    g.font = '11px monospace';
    g.fillText('▲ YOU   ■ RELAY   ● ENEMY   ◎ EXTRACTION', 12, H - 12);
  }
}
