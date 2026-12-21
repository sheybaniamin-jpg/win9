// ============================================================
// LEVEL — OUTPOST IRONFALL
// Modular static geometry + physics colliders + tactical data:
// cover points, patrol routes, spawns, interactables, extraction.
// ============================================================
import * as THREE from 'three';
import { getMaterial, emissiveMaterial } from './materials.js';
import { RNG, rand } from '../core/utils.js';

export function buildLevel(ctx) {
  const scene = ctx.renderer.scene;
  const physics = ctx.physics;
  const group = new THREE.Group();
  group.name = 'level';
  scene.add(group);

  const level = {
    group,
    colliders: [],
    coverPoints: [],     // { position, normal, height }
    patrolRoutes: [],    // [{ points: Vector3[] }]
    enemySpawns: [],     // { position, route, rank, weapon }
    interactables: [],   // { id, position, radius, label, type, used }
    extraction: { center: new THREE.Vector3(52, 0, 42), radius: 7 },
    commsRelay: { position: new THREE.Vector3(-26, 0, -18), planted: false },
    bounds: { min: new THREE.Vector3(-80, 0, -80), max: new THREE.Vector3(80, 0, 80) },
    lights: [],
    navBlockers: [],
  };

  const rng = new RNG(20261221);

  // ---------- helpers ----------
  const addBox = (x, y, z, w, h, d, matKind, opts = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.material || getMaterial(matKind, opts.repeat || 1));
    mesh.position.set(x, y + h / 2, z);
    if (opts.ry) mesh.rotation.y = opts.ry;
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = opts.receiveShadow !== false;
    group.add(mesh);
    const halfW = w / 2, halfD = d / 2;
    const c = opts.ry ? rotatedBoxCollider(x, y, z, w, h, d, opts.ry, opts.materialClass || matKind, opts)
      : physics.addStatic(
        new THREE.Vector3(x - halfW, y, z - halfD),
        new THREE.Vector3(x + halfW, y + h, z + halfD),
        opts.materialClass || matKind, { mesh, cover: opts.cover !== false, ...opts.meta });
    level.colliders.push(c);
    return mesh;
  };

  function rotatedBoxCollider(x, y, z, w, h, d, ry, mat, opts) {
    // approximate rotated box with its AABB (safe for collision; slight overfill on diagonals)
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const ex = (w * c + d * s) / 2, ez = (w * s + d * c) / 2;
    const col = physics.addStatic(
      new THREE.Vector3(x - ex, y, z - ez),
      new THREE.Vector3(x + ex, y + h, z + ez),
      mat, { cover: opts.cover !== false, ...opts.meta });
    return col;
  }

  const addCover = (x, z, normal, height = 1.1) => {
    level.coverPoints.push({ position: new THREE.Vector3(x, 0, z), normal: normal.clone().normalize(), height });
  };

  // ---------- Terrain ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220, 1, 1), getMaterial('dirt', 26));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  physics.addStatic(new THREE.Vector3(-110, -2, -110), new THREE.Vector3(110, 0, 110), 'dirt', { ground: true });

  // Roads / hardstand
  const road = new THREE.Mesh(new THREE.PlaneGeometry(12, 200), getMaterial('asphalt', 12));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 0);
  road.receiveShadow = true;
  group.add(road);

  const yard = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), getMaterial('concrete', 14));
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(-20, 0.015, -14);
  yard.receiveShadow = true;
  group.add(yard);

  // ---------- Perimeter wall segments (breached) ----------
  const wallH = 3.2, wallT = 0.6;
  const wallSegs = [
    [-44, -40, 20, 0], [-20, -40, 14, 0], [8, -40, 16, 0], [30, -40, 12, 0],
    [-44, 40, 18, 0], [-18, 40, 12, 0], [16, 40, 20, 0], [38, 40, 8, 0],
    [-46, -22, 0, 18], [-46, 8, 0, 16], [-46, 30, 0, 10],
    [46, -26, 0, 14], [46, 2, 0, 18], [46, 28, 0, 12],
  ];
  for (const [x, z, wx, wz] of wallSegs) {
    const w = wx || wallT, d = wz || wallT;
    addBox(x, 0, z, w, wallH, d, 'concrete_dark', { repeat: 2, cover: true });
    // cover points on inner face of wall
    const n = z < 0 ? new THREE.Vector3(0, 0, 1) : z > 0 ? new THREE.Vector3(0, 0, -1) : x < 0 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(-1, 0, 0);
    if (wx) { addCover(x - w / 4, z + n.z * 1.2, n); addCover(x + w / 4, z + n.z * 1.2, n); }
    else { addCover(x + n.x * 1.2, z - d / 4, n); addCover(x + n.x * 1.2, z + d / 4, n); }
  }

  // ---------- Barracks (enterable building) ----------
  buildBarracks();
  function buildBarracks() {
    const bx = -18, bz = -12, bw = 16, bd = 10, bh = 3.6;
    // walls with door + window openings via segments
    // back wall
    addBox(bx, 0, bz - bd / 2, bw, bh, 0.35, 'concrete', { repeat: 3 });
    // front wall (two segments leave a door at center)
    addBox(bx - 5, 0, bz + bd / 2, 6, bh, 0.35, 'concrete', { repeat: 2 });
    addBox(bx + 5, 0, bz + bd / 2, 6, bh, 0.35, 'concrete', { repeat: 2 });
    // lintel above door
    addBox(bx, 2.3, bz + bd / 2, 4, 1.3, 0.35, 'concrete', { cover: false, castShadow: true });
    // side walls
    addBox(bx - bw / 2, 0, bz, 0.35, bh, bd, 'concrete', { repeat: 2 });
    addBox(bx + bw / 2, 0, bz, 0.35, bh, bd, 'concrete', { repeat: 2 });
    // roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.8, 0.3, bd + 0.8), getMaterial('concrete_dark', 3));
    roof.position.set(bx, bh + 0.15, bz);
    roof.castShadow = true; roof.receiveShadow = true;
    group.add(roof);
    physics.addStatic(new THREE.Vector3(bx - bw / 2 - 0.4, bh, bz - bd / 2 - 0.4), new THREE.Vector3(bx + bw / 2 + 0.4, bh + 0.3, bz + bd / 2 + 0.4), 'concrete', { mesh: roof });
    // interior floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.4, 0.1, bd - 0.4), getMaterial('wood', 4));
    floor.position.set(bx, 0.05, bz);
    floor.receiveShadow = true;
    group.add(floor);
    // interior props: bunks & crates
    addBox(bx - 5.4, 0, bz - 3, 2.2, 0.8, 1.1, 'metal_painted', { cover: true });
    addBox(bx - 5.4, 0, bz + 1.2, 2.2, 0.8, 1.1, 'metal_painted', { cover: true });
    addBox(bx + 5.2, 0, bz - 2.6, 1.4, 1.2, 1.4, 'wood', { cover: true });
    addBox(bx + 5.2, 0, bz - 1.1, 1.4, 1.2, 1.4, 'wood', { cover: true });
    // window slits (glass)
    addBox(bx - bw / 2 + 0.18, 1.6, bz, 0.1, 0.9, 2.2, 'glass', { cover: false, castShadow: false, materialClass: 'glass' });
    addBox(bx + bw / 2 - 0.18, 1.6, bz, 0.1, 0.9, 2.2, 'glass', { cover: false, castShadow: false, materialClass: 'glass' });

    // warm interior light
    const p = new THREE.PointLight(0xffb266, 8, 14, 2);
    p.position.set(bx, 2.8, bz);
    group.add(p);
    level.lights.push(p);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), emissiveMaterial(0xffc890, 2.2));
    lamp.position.copy(p.position);
    group.add(lamp);

    addCover(bx - 4.9, bz + bd / 2 + 1.1, new THREE.Vector3(0, 0, -1), 1.4);
    addCover(bx + 4.9, bz + bd / 2 + 1.1, new THREE.Vector3(0, 0, -1), 1.4);
  }

  // ---------- Watchtower ----------
  buildTower();
  function buildTower() {
    const tx = 30, tz = -22;
    const legH = 6;
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      addBox(tx + lx, 0, tz + lz, 0.35, legH, 0.35, 'metal', { cover: true });
    }
    // platform
    const plat = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 4.4), getMaterial('metal', 2));
    plat.position.set(tx, legH + 0.12, tz);
    plat.castShadow = true; plat.receiveShadow = true;
    group.add(plat);
    physics.addStatic(new THREE.Vector3(tx - 2.2, legH, tz - 2.2), new THREE.Vector3(tx + 2.2, legH + 0.25, tz + 2.2), 'metal', { mesh: plat });
    // railings
    for (const [rx, rz, rw, rd] of [[0, -2.1, 4.4, 0.12], [0, 2.1, 4.4, 0.12], [-2.1, 0, 0.12, 4.4], [2.1, 0, 0.12, 4.4]]) {
      addBox(tx + rx, legH + 0.25, tz + rz, rw, 1.0, rd, 'metal', { cover: true });
    }
    // ladder
    addBox(tx - 2.6, 0, tz, 0.5, legH + 0.2, 0.12, 'metal', { cover: false, meta: { ladder: true } });
    // roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 4), getMaterial('metal_painted', 2));
    roof.position.set(tx, legH + 2.2, tz);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    // tower spotlight
    const spot = new THREE.SpotLight(0xffe6c0, 60, 60, Math.PI / 7, 0.5, 1.6);
    spot.position.set(tx, legH + 1.2, tz);
    spot.castShadow = false;
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(tx + 18, 0, tz + 10);
    group.add(spotTarget);
    spot.target = spotTarget;
    group.add(spot);
    level.lights.push(spot);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), emissiveMaterial(0xffe0b0, 2.5));
    lamp.position.copy(spot.position);
    group.add(lamp);
    level.towerSpot = spot;
    level.towerSpotTarget = spotTarget;
  }

  // ---------- Comms relay (objective) ----------
  buildRelay();
  function buildRelay() {
    const rx = -26, rz = -18;
    // mast
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 12, 10), getMaterial('rust', 2));
    mast.position.set(rx, 6, rz);
    mast.castShadow = true;
    group.add(mast);
    physics.addStatic(new THREE.Vector3(rx - 0.35, 0, rz - 0.35), new THREE.Vector3(rx + 0.35, 12, rz + 0.35), 'metal', { mesh: mast });
    // dish
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), getMaterial('metal', 2));
    dish.position.set(rx + 0.6, 9.4, rz);
    dish.rotation.set(Math.PI / 2.4, 0, -0.7);
    dish.castShadow = true;
    group.add(dish);
    // equipment shed
    addBox(rx - 3.4, 0, rz + 2.4, 3, 2.2, 2.4, 'metal_painted', { cover: true });
    // blinking beacon
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), emissiveMaterial(0xff2211, 2.4));
    beacon.position.set(rx, 12.35, rz);
    group.add(beacon);
    level.beacon = beacon;
    const bl = new THREE.PointLight(0xff2211, 4, 12, 2);
    bl.position.copy(beacon.position);
    group.add(bl);
    level.beaconLight = bl;
    addCover(rx - 4.2, rz + 2.4, new THREE.Vector3(-1, 0, 0));
    addCover(rx - 1.2, rz + 3.9, new THREE.Vector3(0, 0, -1));
  }

  // ---------- Containers ----------
  const containerDefs = [
    [6, -26, 6.1, 2.6, 2.45, 0, 'metal_painted'],
    [6, -22.8, 6.1, 2.6, 2.45, 0, 'rust'],
    [13.4, -24, 2.45, 2.6, 6.1, Math.PI / 2, 'metal_painted'],
    [-32, 12, 6.1, 2.6, 2.45, 0.24, 'rust'],
    [-30.4, 16.2, 6.1, 2.6, 2.45, -0.1, 'metal_painted'],
    [22, 26, 6.1, 2.6, 2.45, -0.35, 'metal_painted'],
    [24.6, 21.6, 2.45, 2.6, 6.1, 0.5, 'rust'],
  ];
  for (const [x, z, w, h, d, ry, mat] of containerDefs) {
    addBox(x, 0, z, w, h, d, mat, { ry, repeat: 2, cover: true });
    const n = new THREE.Vector3(Math.sin(ry + Math.PI / 2), 0, Math.cos(ry + Math.PI / 2));
    addCover(x + n.x * (w / 2 + 0.9), z + n.z * (d / 2 + 0.9), n, 1.3);
    addCover(x - n.x * (w / 2 + 0.9), z - n.z * (d / 2 + 0.9), n.clone().negate(), 1.3);
  }
  // stacked container
  addBox(6, 2.6, -26, 6.1, 2.6, 2.45, 0, 'rust', { repeat: 2, cover: true });

  // ---------- Sandbag emplacements ----------
  function sandbagWall(cx, cz, count, angle) {
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * 0.85;
      const x = cx + Math.cos(angle) * off;
      const z = cz + Math.sin(angle) * off;
      for (let row = 0; row < 2; row++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.55), getMaterial('sandbag', 1));
        m.position.set(x + (row % 2) * 0.18, 0.22 + row * 0.4, z);
        m.rotation.y = angle + (rng.next() - 0.5) * 0.12;
        m.castShadow = true; m.receiveShadow = true;
        group.add(m);
      }
    }
    const half = (count * 0.85) / 2 + 0.3;
    const ex = Math.abs(Math.cos(angle)) * half + 0.35, ez = Math.abs(Math.sin(angle)) * half + 0.35;
    physics.addStatic(new THREE.Vector3(cx - ex, 0, cz - ez), new THREE.Vector3(cx + ex, 0.82, cz + ez), 'sandbag', { cover: true });
    addCover(cx + Math.cos(angle + Math.PI / 2) * 1.1, cz + Math.sin(angle + Math.PI / 2) * 1.1, new THREE.Vector3(Math.cos(angle + Math.PI / 2), 0, Math.sin(angle + Math.PI / 2)), 0.85);
  }
  sandbagWall(-2, -32, 6, 0);
  sandbagWall(14, -6, 5, Math.PI / 2);
  sandbagWall(-34, -2, 5, Math.PI / 2);
  sandbagWall(34, 10, 5, Math.PI / 2);
  sandbagWall(4, 32, 6, 0);

  // ---------- Crates, barrels, scatter ----------
  const scatterDefs = [];
  for (let i = 0; i < 14; i++) {
    scatterDefs.push([rng.range(-38, 38), rng.range(-34, 34), rng.range(0.8, 1.5), rng.range(0, Math.PI)]);
  }
  for (const [x, z, s, ry] of scatterDefs) {
    if (Math.abs(x + 18) < 10 && Math.abs(z + 12) < 7) continue; // keep barracks clear
    addBox(x, 0, z, s, s * 0.85, s, 'wood', { ry, cover: true });
    addCover(x, z + 1.1, new THREE.Vector3(0, 0, -1), 1);
  }
  const barrelDefs = [[-8, -20], [-9.2, -18.6], [18, -14], [36, -6], [-38, 22], [10, 8], [26, -32], [-14, 26]];
  for (const [x, z] of barrelDefs) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.15, 12), getMaterial('rust', 1));
    b.position.set(x, 0.575, z);
    b.castShadow = true; b.receiveShadow = true;
    group.add(b);
    physics.addStatic(new THREE.Vector3(x - 0.5, 0, z - 0.5), new THREE.Vector3(x + 0.5, 1.15, z + 0.5), 'metal', { mesh: b, cover: true });
  }

  // ---------- Street lamps ----------
  for (const [x, z] of [[-6, -8], [6, 12], [-6, 26], [26, -2]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5, 8), getMaterial('metal', 1));
    pole.position.set(x, 2.5, z);
    pole.castShadow = true;
    group.add(pole);
    physics.addStatic(new THREE.Vector3(x - 0.12, 0, z - 0.12), new THREE.Vector3(x + 0.12, 5, z + 0.12), 'metal', { mesh: pole, cover: true });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.3), emissiveMaterial(0xffd9a0, 2.4));
    head.position.set(x, 5.05, z);
    group.add(head);
    const light = new THREE.PointLight(0xffc880, 10, 18, 2);
    light.position.set(x, 4.8, z);
    group.add(light);
    level.lights.push(light);
  }

  // ---------- Trees & rocks (perimeter dressing) ----------
  for (let i = 0; i < 26; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(48, 85);
    const x = Math.cos(angle) * dist, z = Math.sin(angle) * dist;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 4.4, 7), getMaterial('wood', 1));
    trunk.position.set(x, 2.2, z);
    trunk.castShadow = true;
    group.add(trunk);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.2, 8), getMaterial('camo', 1));
    canopy.position.set(x, 6, z);
    canopy.castShadow = true;
    group.add(canopy);
    physics.addStatic(new THREE.Vector3(x - 0.42, 0, z - 0.42), new THREE.Vector3(x + 0.42, 4.4, z + 0.42), 'wood', { cover: true });
  }
  for (let i = 0; i < 18; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(42, 88);
    const x = Math.cos(angle) * dist, z = Math.sin(angle) * dist;
    const s = rng.range(0.6, 2.1);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), getMaterial('concrete_dark', 1));
    rock.position.set(x, s * 0.45, z);
    rock.rotation.set(rng.next(), rng.next() * 6, rng.next());
    rock.castShadow = true; rock.receiveShadow = true;
    group.add(rock);
    physics.addStatic(new THREE.Vector3(x - s * 0.75, 0, z - s * 0.75), new THREE.Vector3(x + s * 0.75, s * 0.95, z + s * 0.75), 'concrete', { cover: true });
  }

  // ---------- Extraction pad ----------
  const pad = new THREE.Mesh(new THREE.CircleGeometry(level.extraction.radius, 28), emissiveMaterial(0x88cc66, 0.35, 0.35));
  pad.rotation.x = -Math.PI / 2;
  pad.position.copy(level.extraction.center).setY(0.03);
  group.add(pad);
  level.extractionPad = pad;
  const ring = new THREE.Mesh(new THREE.RingGeometry(level.extraction.radius - 0.35, level.extraction.radius, 36), emissiveMaterial(0xaaff88, 1.6));
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(level.extraction.center).setY(0.045);
  group.add(ring);

  // ---------- Interactables ----------
  level.interactables.push(
    { id: 'intel1', position: new THREE.Vector3(-14, 1, -14), radius: 1.8, label: 'Collect intel documents', type: 'intel', used: false },
    { id: 'intel2', position: new THREE.Vector3(24, 1, -20), radius: 1.8, label: 'Collect intel laptop', type: 'intel', used: false },
    { id: 'relay_bomb', position: new THREE.Vector3(-26, 1, -15), radius: 2.2, label: 'Plant demolition charge [HOLD E]', type: 'objective', used: false, holdTime: 3 },
    { id: 'medcrate1', position: new THREE.Vector3(4, 0.8, -25), radius: 1.6, label: 'Medical supplies', type: 'medkit', used: false },
    { id: 'ammocrates1', position: new THREE.Vector3(-22, 0.8, -6), radius: 1.6, label: 'Ammunition cache', type: 'ammo', used: false },
    { id: 'ammocrates2', position: new THREE.Vector3(30, 0.8, -18), radius: 1.6, label: 'Ammunition cache', type: 'ammo', used: false },
  );

  // ---------- Patrol routes ----------
  level.patrolRoutes = [
    { points: [new THREE.Vector3(-30, 0, -28), new THREE.Vector3(-10, 0, -30), new THREE.Vector3(4, 0, -20), new THREE.Vector3(-30, 0, -22)] },
    { points: [new THREE.Vector3(28, 0, -26), new THREE.Vector3(36, 0, -8), new THREE.Vector3(30, 0, 6), new THREE.Vector3(22, 0, -12)] },
    { points: [new THREE.Vector3(-38, 0, 10), new THREE.Vector3(-30, 0, 26), new THREE.Vector3(-8, 0, 30), new THREE.Vector3(-16, 0, 12)] },
    { points: [new THREE.Vector3(12, 0, 28), new THREE.Vector3(32, 0, 24), new THREE.Vector3(38, 0, 6), new THREE.Vector3(16, 0, 10)] },
    { points: [new THREE.Vector3(-6, 0, -34), new THREE.Vector3(10, 0, -32), new THREE.Vector3(18, 0, -18), new THREE.Vector3(2, 0, -16)] },
    { points: [new THREE.Vector3(-26, 0, -6), new THREE.Vector3(-20, 0, 2), new THREE.Vector3(-8, 0, 2), new THREE.Vector3(-14, 0, -8)] },
  ];

  // ---------- Enemy spawns ----------
  const weapons = ['ak74', 'rpk', 'mp5', 'ak74', 'm110', 'ak74'];
  for (let i = 0; i < 12; i++) {
    const route = level.patrolRoutes[i % level.patrolRoutes.length];
    const pos = route.points[0].clone().add(new THREE.Vector3(rand(-2, 2), 0, rand(-2, 2)));
    level.enemySpawns.push({
      position: pos,
      route,
      rank: i % 5 === 0 ? 'veteran' : i % 3 === 0 ? 'regular' : 'conscript',
      weapon: weapons[i % weapons.length],
    });
  }
  // guards near objectives
  level.enemySpawns.push({ position: new THREE.Vector3(-28, 0, -14), route: level.patrolRoutes[5], rank: 'veteran', weapon: 'rpk' });
  level.enemySpawns.push({ position: new THREE.Vector3(28, 0, -20), route: level.patrolRoutes[1], rank: 'veteran', weapon: 'm110' });

  // cover points around the extraction approach
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addCover(52 + Math.cos(a) * 9, 42 + Math.sin(a) * 9, new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)), 1.2);
  }

  return level;
}
