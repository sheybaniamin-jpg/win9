/**
 * build-world.mjs — builds the game's real-geography dataset.
 *
 * Sources (all fetched from node_modules, no network needed):
 *   world-atlas/countries-50m.json   Natural Earth 1:50m admin-0 (TopoJSON)
 *   world-countries                  ISO data: population, area, currency, capital, borders
 *   i18n-iso-countries               country names per locale (en/fa)
 *
 * Output: public/data/world.json
 *   { countries: [{ iso3, iso2, numeric, name, nameFa, pop, area, region, subregion,
 *                   capital, currency, borders[], lonlat, rings: [[ [lon,lat], ... ]] }],
 *     provinces: [{ id, iso3, name, nameFa, lon, lat, area, ring, terrain, pop }] }
 *
 * Provinces are real Voronoi subdivisions clipped against the real country polygon,
 * with a count proportional to the country's area and population — so every border
 * on the map is a real-world border and province shapes never cross a border.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { geoArea, geoBounds } from "d3-geo";
import { Delaunay } from "d3-delaunay";
import pc from "polygon-clipping";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "data");
const SX = path.join(ROOT, "scripts", ".cache");

const topo = require("world-atlas/countries-50m.json");
const wc = require("world-countries");
const iso = require("i18n-iso-countries");
iso.registerLocale(require("i18n-iso-countries/langs/en.json"));
iso.registerLocale(require("i18n-iso-countries/langs/fa.json"));

// ---------------------------------------------------------------- topojson decode
function decodeTopo(t, objName) {
  const obj = t.objects[objName];
  const { scale, translate } = t.transform;
  const arcs = t.arcs.map((arc) => {
    let x = 0,
      y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
  });
  const arc = (i) => (i < 0 ? arcs[~i].slice().reverse() : arcs[i]);
  const ringCoords = (ring) => {
    const out = [];
    for (const i of ring) {
      const a = arc(i);
      for (let k = 0; k < a.length - 1; k++) out.push(a[k]);
    }
    const last = arc(ring[ring.length - 1]);
    return out.concat([last[last.length - 1]]);
  };
  const geom = (g) => {
    if (!g) return [];
    if (g.type === "Polygon") return [g.arcs.map(ringCoords)];
    if (g.type === "MultiPolygon") return g.arcs.map((poly) => poly.map(ringCoords));
    return [];
  };
  return obj.geometries.map((g) => ({
    id: g.id,
    props: g.properties || {},
    polygons: geom(g), // MultiPolygon: [ [ring, hole...], ... ]
  }));
}

// ---------------------------------------------------------------- simplification
function perpDist(p, a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len;
}
function simplify(points, tol) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0,
      idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = perpDist(points[i], points[s], points[e]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
  return out;
}
const q = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;

// ---------------------------------------------------------------- country assembly
const neByNumeric = new Map();
for (const f of decodeTopo(topo, "countries")) {
  if (f.id != null) neByNumeric.set(String(f.id).padStart(3, "0"), f);
}

const wcByIso3 = new Map(wc.map((c) => [c.cca3, c]));
// Real population / GDP figures (Natural Earth POP_EST & GDP_MD_EST).
// `world-countries` dropped the population field, which silently made every
// country 1,200 people. These numbers are the source of truth (bug: fake pop).
const COUNTRY_STATS = JSON.parse(
  fs.readFileSync(path.join(ROOT, "scripts", "data", "country-stats.json"), "utf8"),
);

const countries = [];
for (const [numeric, feat] of neByNumeric) {
  const iso3 = iso.numericToAlpha3(numeric);
  if (!iso3) continue;
  const meta = wcByIso3.get(iso3);
  if (!meta) continue;
  if (meta.cca3 === "ATA") continue; // Antarctica: no gameplay
  const polys = feat.polygons
    .map((poly) => poly.map((ring) => simplify(ring, 0.02)))
    .filter((poly) => poly[0] && poly[0].length >= 4);
  if (!polys.length) continue;
  const [lon, lat] = meta.latlng || [0, 0];
  countries.push({
    iso3,
    iso2: meta.cca2,
    numeric,
    name: meta.name.common,
    nameFa: iso.getName(numeric, "fa") || meta.name.common,
    official: meta.name.official,
    pop: COUNTRY_STATS[iso3]?.pop || 0,
    gdp: COUNTRY_STATS[iso3]?.gdp ? COUNTRY_STATS[iso3].gdp * 1e6 : 0,
    area: meta.area || 0,
    region: meta.region || "",
    subregion: meta.subregion || "",
    capital: (meta.capital && meta.capital[0]) || "",
    currency: Object.keys(meta.currencies || {})[0] || "USD",
    borders: meta.borders || [],
    unMember: !!meta.unMember,
    lonlat: [lon, lat],
    rings: polys,
  });
}
countries.sort((a, b) => a.name.localeCompare(b.name));

// ---------------------------------------------------------------- terrain model
// Coarse but real: latitude band, continentality and named mountain belts.
const MOUNTAINS = [
  // [lon, lat, radiusDeg, strength]
  [85, 32, 14, 1], // Himalaya / Tibet
  [70, 36, 9, 0.9], // Hindu Kush / Pamir
  [50, 34, 9, 0.8], // Zagros / Elburz
  [45, 41, 5, 0.85], // Caucasus
  [10, 46, 6, 0.85], // Alps
  [-5, 40, 5, 0.6], // Pyrenees / Iberia
  [24, 42, 4, 0.6], // Balkans
  [60, 60, 6, 0.5], // Urals
  [100, 55, 14, 0.55], // Siberia south / Altai
  [105, 27, 8, 0.6], // Yunnan / Sichuan
  [-10, 32, 8, 0.55], // Atlas
  [38, 9, 7, 0.6], // Ethiopia
  [30, -2, 6, 0.55], // East African rift
  [-72, -45, 5, 0.85], // Andes south
  [-70, -20, 4, 0.9], // Andes central
  [-75, 5, 4, 0.6], // Andes north
  [-113, 45, 8, 0.6], // Rockies
  [-105, 32, 5, 0.5], // Mexico
  [-122, 55, 6, 0.45], // Cascades / Coast
  [145, -37, 4, 0.5], // Australian alps
  [175, -42, 3, 0.7], // NZ
  [-45, 68, 6, 0.25], // Greenland ice
];
const DESERTS = [
  [10, 24, 22, 0.9], // Sahara
  [46, 22, 12, 0.85], // Arabian
  [60, 40, 14, 0.7], // Karakum / Kyzylkum
  [103, 41, 14, 0.7], // Gobi
  [72, 27, 7, 0.6], // Thar
  [-69, -25, 6, 0.8], // Atacama
  [-110, 27, 6, 0.6], // Sonora
  [133, -25, 15, 0.75], // Outback
  [18, -24, 5, 0.5], // Namib / Kalahari
  [80, 38, 8, 0.5], // Taklamakan
];
const ICE = [[-42, 72, 9, 1], [40, 78, 6, 1]];

function bell(dist, r) {
  return Math.max(0, 1 - (dist / r) ** 2);
}
function distDeg(lon, lat, lon2, lat2) {
  const dl = ((lon2 - lon + 540) % 360) - 180;
  return Math.hypot(dl * Math.cos((lat * Math.PI) / 180), lat2 - lat);
}
function terrainAt(lon, lat, iso3) {
  const m = Math.max(...MOUNTAINS.map(([x, y, r, s]) => bell(distDeg(lon, lat, x, y), r) * s), 0);
  const d = Math.max(...DESERTS.map(([x, y, r, s]) => bell(distDeg(lon, lat, x, y), r) * s), 0);
  const ice = Math.max(...ICE.map(([x, y, r, s]) => bell(distDeg(lon, lat, x, y), r) * s), 0);
  const absLat = Math.abs(lat);
  if (absLat > 66 || ice > 0.55) return "tundra";
  if (m > 0.42) return "mountain";
  if (d > 0.45) return "desert";
  if (absLat < 10) return "rainforest";
  if (iso3 === "GAB" || iso3 === "COG" || iso3 === "COD" || iso3 === "BRA") return "rainforest";
  if (m > 0.2) return "hills";
  return absLat > 55 ? "forest" : "plains";
}
const TERRAIN_YIELD = {
  plains: 1.0,
  hills: 0.8,
  forest: 0.65,
  rainforest: 0.55,
  desert: 0.2,
  mountain: 0.3,
  tundra: 0.1,
};

// ---------------------------------------------------------------- province generation
const R_EARTH = 6371;
function ringAreaKm2(ring) {
  // spherical area of a ring via d3 geoArea on a synthetic polygon
  try {
    const st = geoArea({ type: "Polygon", coordinates: [ring] });
    const sr = st > 2 * Math.PI ? 4 * Math.PI - st : st; // fix winding
    return sr * R_EARTH * R_EARTH;
  } catch {
    return 0;
  }
}

function pointInRing(pt, ring) {
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i],
      [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Sample well-spread interior points of a country using a jittered grid. */
function samplePoints(rings, n, seed) {
  const b = geoBounds({ type: "MultiPolygon", coordinates: rings });
  let x0 = b[0][0],
    x1 = b[1][0],
    y0 = b[0][1],
    y1 = b[1][1];
  if (x1 < x0) x1 += 360; // antimeridian
  let rand = seed;
  const nextRand = () => {
    rand = (rand * 1664525 + 1013904223) % 4294967296;
    return rand / 4294967296;
  };
  const cands = [];
  const steps = Math.ceil(Math.sqrt(n * 7)) + 4;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < steps; j++) {
      const lon = x0 + ((i + 0.5 + (nextRand() - 0.5) * 0.8) / steps) * (x1 - x0);
      const lat = y0 + ((j + 0.5 + (nextRand() - 0.5) * 0.8) / steps) * (y1 - y0);
      const p = [((lon + 540) % 360) - 180, lat];
      if (rings.some((poly) => pointInRing(p, poly[0]))) cands.push(p);
    }
  }
  if (!cands.length) return [[(x0 + x1) / 2, (y0 + y1) / 2]];
  // farthest-point selection for spread
  const picked = [cands[0]];
  while (picked.length < Math.min(n, cands.length)) {
    let best = -1,
      bestD = -1;
    for (let i = 0; i < cands.length; i++) {
      let d = Infinity;
      for (const p of picked) d = Math.min(d, distDeg(cands[i][0], cands[i][1], p[0], p[1]));
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best < 0) break;
    picked.push(cands[best]);
  }
  return picked;
}

function provinceCount(c) {
  if (c.area < 1500) return 1;
  const byArea = Math.pow(Math.max(c.area, 1) / 9000, 0.72);
  const byPop = Math.pow(Math.max(c.pop, 1) / 900_000, 0.55);
  return Math.max(1, Math.min(52, Math.round(byArea * 0.55 + byPop * 0.5)));
}

const provinces = [];
let pid = 0;

for (const c of countries) {
  const n = provinceCount(c);
  const seed = (pid + 7) * 2654435761;
  const points = samplePoints(c.rings, n, seed);
  const totalArea = c.rings.reduce((s, poly) => s + Math.abs(ringAreaKm2(poly[0])), 0) || c.area || 1;

  let cells;
  if (points.length === 1) {
    cells = [{ point: points[0], ring: c.rings[0][0] }];
  } else {
    // shift to a local frame to keep Delaunay numerically sane
    const lon0 = (geoBounds({ type: "MultiPolygon", coordinates: c.rings })[0][0] +
      geoBounds({ type: "MultiPolygon", coordinates: c.rings })[1][0]) / 2;
    const local = points.map(([lon, lat]) => [lon - lon0, lat]);
    const del = Delaunay.from(local);
    const vor = del.voronoi([
      -180, -90, 180, 90,
    ]);
    const countryPoly = c.rings.map((poly) => poly.map((r) => r.map(([lo, la]) => [lo, la])));
    cells = [];
    for (let i = 0; i < points.length; i++) {
      const cell = vor.cellPolygon(i);
      if (!cell) continue;
      const shifted = cell.map(([lo, la]) => [lo + lon0, la]);
      let clipped;
      try {
        clipped = pc.intersection([shifted], countryPoly);
      } catch {
        clipped = null;
      }
      if (!clipped || !clipped.length) continue;
      // keep the largest piece
      let bestPoly = clipped[0],
        bestA = 0;
      for (const p of clipped) {
        const a = Math.abs(ringAreaKm2(p[0]));
        if (a > bestA) {
          bestA = a;
          bestPoly = p;
        }
      }
      cells.push({ point: points[i], ring: bestPoly[0], area: bestA });
    }
  }

  const areaSum = cells.reduce((s, x) => s + (x.area || 0), 0) || totalArea;
  for (const cell of cells) {
    const area = cell.area || areaSum / cells.length;
    const [lon, lat] = cell.point;
    const terrain = terrainAt(lon, lat, c.iso3);
    const share = area / areaSum;
    provinces.push({
      id: pid++,
      iso3: c.iso3,
      lon: q(lon, 3),
      lat: q(lat, 3),
      area: Math.round(area),
      terrain,
      yield: TERRAIN_YIELD[terrain],
      pop: Math.max(1000, Math.round(c.pop * share)),
      ring: simplify(cell.ring, 0.035).map(([lo, la]) => [q(lo, 3), q(la, 3)]),
    });
  }
}

// ---------------------------------------------------------------- write
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SX, { recursive: true });

// 1) countries with full geometry
const countryOut = countries.map((c) => ({
  ...c,
  rings: c.rings.map((poly) =>
    poly.map((ring) => simplify(ring, 0.012).map(([lo, la]) => [q(lo, 2), q(la, 2)])),
  ),
}));
fs.writeFileSync(path.join(OUT_DIR, "countries.json"), JSON.stringify(countryOut));

// 2) provinces, grouped by country for smaller files
const provOut = provinces.map((p) => ({
  id: p.id,
  iso3: p.iso3,
  lon: p.lon,
  lat: p.lat,
  area: p.area,
  terrain: p.terrain,
  y: p.yield,
  pop: p.pop,
  r: p.ring.map(([lo, la]) => [q(lo, 3), q(la, 3)]),
}));
fs.writeFileSync(path.join(OUT_DIR, "provinces.json"), JSON.stringify(provOut));

const stats = {
  countries: countryOut.length,
  provinces: provOut.length,
  countryBytes: fs.statSync(path.join(OUT_DIR, "countries.json")).size,
  provinceBytes: fs.statSync(path.join(OUT_DIR, "provinces.json")).size,
  terrain: Object.entries(
    provinces.reduce((m, p) => ((m[p.terrain] = (m[p.terrain] || 0) + 1), m), {}),
  ),
};
console.log(JSON.stringify(stats, null, 2));
