/**
 * CanvasRenderer — draws the world map, units and overlays.
 *
 * Why canvas and not WebGL: the map needs real, accurate coastlines and 1,500+
 * province areas at 60fps, which a 2D canvas handles well with a cached
 * background layer. The province layer is only redrawn when ownership or the
 * map mode changes, so panning and zooming stay smooth.
 */

import type { CountryState, CountryData, MapMode, ProvinceData, ProvinceState, UnitState, WorldState } from "../state/types";
import { Camera, project, unproject, zoomAt, clampCamera, fitWorld } from "./projection";
import type { Lang } from "../i18n/dict";

const TERRAIN_COLORS: Record<string, string> = {
  plains: "#4a7a4a",
  hills: "#6b7a4a",
  forest: "#2f5a37",
  rainforest: "#1f6b45",
  desert: "#c2a86a",
  mountain: "#8a8171",
  tundra: "#b9c7cf",
};

export interface RenderOptions {
  lang: Lang;
  mapMode: MapMode;
  world: WorldState;
  provinces: ProvinceData[];
  countries: CountryData[];
  hovered: number | null;
  selectedProvince: number | null;
  selectedCountry: string | null;
  selectedUnit: string | null;
  provinceStates: Map<number, ProvinceState>;
  unitPositions: Map<string, [number, number]>;
  showLabels: boolean;
  showUnits: boolean;
  showBorders: boolean;
  dirty: boolean;
}

export class MapRenderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cam: Camera;
  private provinceIndex: Map<number, ProvinceData> = new Map();
  private countryBbox: Map<string, { minLon: number; maxLon: number; minLat: number; maxLat: number; cx: number; cy: number; area: number }> = new Map();
  private bg: HTMLCanvasElement | null = null;
  private bgKey = "";
  /** projected rings, cached until the camera moves (path building is the hot loop) */
  private pathCache = new Map<number, Path2D>();
  private pathKey = "";
  private opts: RenderOptions | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas not supported");
    this.ctx = ctx;
    this.cam = fitWorld(canvas.clientWidth || 1200, canvas.clientHeight || 700);
  }

  setData(provinces: ProvinceData[], countries: CountryData[]) {
    this.provinceIndex = new Map(provinces.map((p) => [p.id, p]));
    this.countryBbox.clear();
    for (const c of countries) {
      let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90, sumLon = 0, sumLat = 0, n = 0;
      for (const poly of c.rings) {
        for (const ring of poly) {
          for (const [lon, lat] of ring) {
            if (lon < minLon) minLon = lon;
            if (lon > maxLon) maxLon = lon;
            if (lat < minLat) minLat = lat;
            if (lat > maxLat) maxLat = lat;
            sumLon += lon;
            sumLat += lat;
            n++;
          }
        }
      }
      if (n) this.countryBbox.set(c.iso3, { minLon, maxLon, minLat, maxLat, cx: sumLon / n, cy: sumLat / n, area: (maxLon - minLon) * (maxLat - minLat) });
    }
  }

  resize(width: number, height: number, dpr: number) {
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.cam = { ...this.cam, width, height, dpr };
    this.bgKey = "";
  }

  pan(dx: number, dy: number) {
    const scale = 360 / (2048 * this.cam.zoom);
    this.cam = clampCamera({ ...this.cam, cx: this.cam.cx - dx * scale, cy: this.cam.cy + dy * scale });
    this.bgKey = "";
  }

  zoom(screenX: number, screenY: number, factor: number) {
    this.cam = zoomAt(this.cam, screenX, screenY, factor);
    this.bgKey = "";
  }

  fit(width: number, height: number) {
    this.cam = fitWorld(width, height);
    this.bgKey = "";
  }

  setGlobe(v: number) {
    this.cam = { ...this.cam, globe: v };
    this.bgKey = "";
  }

  flyTo(lon: number, lat: number, zoom?: number) {
    this.cam = clampCamera({ ...this.cam, cx: lon, cy: lat, zoom: zoom ?? Math.max(this.cam.zoom, 2.2) });
    this.bgKey = "";
  }

  /** Screen → province id, using the projected province rings. */
  pick(screenX: number, screenY: number): number | null {
    const [lon, lat] = unproject(screenX, screenY, this.cam);
    let best: number | null = null;
    let bestArea = Infinity;
    for (const p of this.provinceIndex.values()) {
      if (Math.abs(p.lon - lon) > 3 || Math.abs(p.lat - lat) > 3) continue;
      if (pointInRing(lon, lat, p.r)) {
        const area = p.area;
        if (area < bestArea) {
          bestArea = area;
          best = p.id;
        }
      }
    }
    return best;
  }

  countryAt(screenX: number, screenY: number): string | null {
    const id = this.pick(screenX, screenY);
    if (id == null) return null;
    const p = this.opts?.provinces.find((x) => x.id === id);
    return p?.iso3 ?? this.opts?.provinceStates.get(id)?.owner ?? null;
  }

  /* -------------------------------------------------------------- rendering */

  render(opts: RenderOptions) {
    this.opts = opts;
    const ctx = this.ctx;
    const { width, height, dpr } = this.cam;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#06121f";
    ctx.fillRect(0, 0, width, height);

    this.drawBackground();
    this.drawOceanGraticule();
    this.drawProvinces();
    if (opts.showBorders) this.drawBorders();
    if (opts.showUnits) this.drawUnits();
    this.drawMoveArrows();
    if (opts.showLabels) this.drawLabels();
    this.drawHoverAndSelection();
    this.drawScaleBar();
    ctx.restore();
  }

  private key() {
    return `${this.cam.zoom.toFixed(3)}|${this.cam.cx.toFixed(2)}|${this.cam.cy.toFixed(2)}|${this.cam.globe}|${this.cam.width}x${this.cam.height}`;
  }

  private drawBackground() {
    const ctx = this.ctx;
    const k = this.key();
    if (!this.bg || this.bgKey !== k) {
      this.bg = this.bg ?? document.createElement("canvas");
      const { width, height, dpr } = this.cam;
      this.bg.width = Math.floor(width * dpr);
      this.bg.height = Math.floor(height * dpr);
      const bctx = this.bg.getContext("2d")!;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const grad = bctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, "#071a2b");
      grad.addColorStop(0.5, "#0a2740");
      grad.addColorStop(1, "#071a2b");
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, width, height);
      this.bgKey = k;
    }
    ctx.drawImage(this.bg, 0, 0, this.cam.width, this.cam.height);
  }

  private drawOceanGraticule() {
    const ctx = this.ctx;
    ctx.strokeStyle = "rgba(120,180,220,0.07)";
    ctx.lineWidth = 1;
    const step = this.cam.zoom > 3 ? 10 : this.cam.zoom > 1 ? 20 : 30;
    ctx.beginPath();
    for (let lon = -180; lon <= 180; lon += step) {
      for (let lat = -80; lat <= 80; lat += 2) {
        const p = project(lon, lat, this.cam);
        if (!p) continue;
        if (lat === -80) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
    }
    for (let lat = -80; lat <= 80; lat += step) {
      for (let lon = -180; lon <= 180; lon += 2) {
        const p = project(lon, lat, this.cam);
        if (!p) continue;
        if (lon === -180) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
    }
    ctx.stroke();
  }

  /** Fill every province with its colour for the current map mode. */
  private drawProvinces() {
    const o = this.opts;
    if (!o) return;
    const ctx = this.ctx;
    const world = o.world;
    const player = world.countries[world.player];

    for (const p of o.provinces) {
      const st = o.provinceStates.get(p.id);
      const path = this.pathForProvince(p);
      if (!path) continue;
      let color = "#334";
      if (o.mapMode === "terrain") {
        color = TERRAIN_COLORS[p.terrain] ?? "#4a7a4a";
      } else if (o.mapMode === "political" || o.mapMode === "diplomatic") {
        const owner = world.countries[st?.owner ?? p.iso3];
        color = owner ? countryColor(owner) : "#556";
        if (st && st.controller !== st.owner) {
          const ctrl = world.countries[st.controller];
          if (ctrl) color = mix(color, countryColor(ctrl), 0.55);
        }
      } else if (o.mapMode === "economic") {
        const dev = world.countries[st?.owner ?? p.iso3]?.development ?? 30;
        color = `hsl(${Math.round(dev * 1.1)}, 65%, ${Math.round(18 + dev * 0.22)}%)`;
      } else if (o.mapMode === "population") {
        const dens = (p.pop / Math.max(p.area, 1)) * 100;
        const t = Math.min(1, Math.log10(1 + dens) / 2.5);
        color = `hsl(${Math.round(60 - t * 60)}, 70%, ${Math.round(20 + t * 40)}%)`;
      } else if (o.mapMode === "military") {
        const units = o.world.provinces.filter((x) => x.id === p.id);
        const owner = world.countries[st?.owner ?? p.iso3];
        const strength = owner ? Object.values(owner.military.units).length : 0;
        color = `hsl(${Math.round(10 + Math.min(40, strength * 2))}, 70%, ${Math.round(20 + Math.min(30, strength))}%)`;
      } else if (o.mapMode === "resource") {
        const res = st?.resources ?? {};
        const keys = Object.keys(res);
        color = keys.length ? RESOURCE_COLORS[keys[0]] ?? "#777" : "#2b2f35";
      } else if (o.mapMode === "supply") {
        const s = st?.supply ?? 0.5;
        color = `hsl(${Math.round(s * 120)}, 60%, ${Math.round(20 + s * 30)}%)`;
      } else if (o.mapMode === "culture") {
        color = cultureColor(st?.culture ?? "anglo");
      } else if (o.mapMode === "quality") {
        const q = world.countries[st?.owner ?? p.iso3]?.economy.qualityOfLife ?? 0.4;
        color = `hsl(${Math.round(q * 120)}, ${Math.round(55 + q * 30)}%, ${Math.round(16 + q * 38)}%)`;
      }

      ctx.fillStyle = color;
      ctx.fill(path);
    }

    // the player's own country gets a highlight rim
    if (player) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,215,120,0.85)";
      ctx.lineWidth = 2;
      const path = new Path2D();
      for (const id of player.provinces) {
        const pd = this.provinceIndex.get(id);
        if (!pd) continue;
        this.addRingToPath(path, pd.r);
      }
      ctx.stroke(path);
      ctx.restore();
    }
  }

  private pathForProvince(p: ProvinceData): Path2D | null {
    const key = this.key();
    if (this.pathKey !== key) {
      this.pathCache.clear();
      this.pathKey = key;
    }
    const cached = this.pathCache.get(p.id);
    if (cached) return cached;
    const built = this.buildPath(p);
    if (built) this.pathCache.set(p.id, built);
    return built;
  }

  private buildPath(p: ProvinceData): Path2D | null {
    if (this.cam.globe > 0.5) {
      // globe mode: draw a soft circle at the province centroid
      const pt = project(p.lon, p.lat, this.cam);
      if (!pt) return null;
      const r = Math.max(1, Math.min(28, 260 * this.cam.zoom * Math.sqrt(Math.max(p.area, 100)) / 900000));
      const path = new Path2D();
      path.arc(pt[0], pt[1], r, 0, Math.PI * 2);
      return path;
    }
    const path = new Path2D();
    this.addRingToPath(path, p.r);
    return path;
  }

  private addRingToPath(path: Path2D, ring: number[][]) {
    let started = false;
    for (let i = 0; i < ring.length; i++) {
      const pt = project(ring[i][0], ring[i][1], this.cam);
      if (!pt) {
        started = false;
        continue;
      }
      if (!started) {
        path.moveTo(pt[0], pt[1]);
        started = true;
      } else {
        path.lineTo(pt[0], pt[1]);
      }
    }
    path.closePath();
  }

  private drawBorders() {
    const o = this.opts;
    if (!o) return;
    const ctx = this.ctx;
    ctx.lineWidth = this.cam.zoom > 2 ? 1.1 : 0.8;
    ctx.strokeStyle = "rgba(0,0,0,0.5)";
    const path = new Path2D();
    for (const p of o.provinces) {
      const st = o.provinceStates.get(p.id);
      if (!st) continue;
      if (st.controller === st.owner && o.mapMode !== "terrain") continue;
      this.addRingToPath(path, p.r);
    }
    ctx.stroke(path);
  }

  private drawUnits() {
    const o = this.opts;
    if (!o) return;
    const ctx = this.ctx;
    for (const c of Object.values(o.world.countries)) {
      for (const u of Object.values(c.military.units)) {
        const pd = this.provinceIndex.get(u.province);
        if (!pd) continue;
        const pt = project(pd.lon, pd.lat, this.cam);
        if (!pt) continue;
        const isPlayer = c.iso3 === o.world.player;
        const selected = u.id === o.selectedUnit;
        const size = Math.max(4, Math.min(11, 5 * Math.sqrt(this.cam.zoom)));
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], size + (selected ? 3 : 0), 0, Math.PI * 2);
        ctx.fillStyle = isPlayer ? "#ffd166" : "#e05a5a";
        ctx.fill();
        ctx.strokeStyle = selected ? "#fff" : "rgba(0,0,0,0.7)";
        ctx.lineWidth = selected ? 2 : 1;
        ctx.stroke();
        // stack marker when several units share a province
        const stack = Object.values(c.military.units).filter((x) => x.province === u.province && x.id <= u.id).length;
        if (stack > 1) {
          ctx.fillStyle = "#000";
          ctx.font = `bold ${Math.round(size * 1.3)}px system-ui`;
          ctx.textAlign = "center";
          ctx.fillText(String(stack), pt[0], pt[1] - size - 2);
        }
      }
    }
  }

  /** Dashed arrows for orders the player has issued. */
  private drawMoveArrows() {
    const o = this.opts;
    if (!o) return;
    const ctx = this.ctx;
    const player = o.world.countries[o.world.player];
    if (!player) return;
    for (const u of Object.values(player.military.units)) {
      const route = u.route ?? [];
      if (!route.length) continue;
      const pts: [number, number][] = [];
      const start = this.provinceIndex.get(u.province);
      if (!start) continue;
      const sp = project(start.lon, start.lat, this.cam);
      if (sp) pts.push(sp);
      for (const id of route) {
        const pd = this.provinceIndex.get(id);
        if (!pd) continue;
        const pt = project(pd.lon, pd.lat, this.cam);
        if (pt) pts.push(pt);
      }
      if (pts.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = u.id === o.selectedUnit ? "rgba(255,225,150,0.95)" : "rgba(255,215,120,0.5)";
      ctx.lineWidth = u.id === o.selectedUnit ? 2.4 : 1.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.setLineDash([]);
      // arrow head
      const [ax, ay] = pts[pts.length - 1];
      const [bx, by] = pts[pts.length - 2];
      const ang = Math.atan2(ay - by, ax - bx);
      const size = 9;
      ctx.fillStyle = "rgba(255,215,120,0.85)";
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - size * Math.cos(ang - 0.4), ay - size * Math.sin(ang - 0.4));
      ctx.lineTo(ax - size * Math.cos(ang + 0.4), ay - size * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawLabels() {
    const o = this.opts;
    if (!o) return;
    const ctx = this.ctx;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const zoom = this.cam.zoom;
    for (const [iso, box] of this.countryBbox) {
      const c = o.world.countries[iso];
      if (!c) continue;
      const screenArea = box.area * (2048 * zoom / 360) ** 2;
      const minArea = zoom < 1 ? 2600 : zoom < 2.5 ? 900 : 160;
      if (screenArea < minArea) continue;
      const pt = project(box.cx, box.cy, this.cam);
      if (!pt) continue;
      const fontSize = Math.max(9, Math.min(22, 9 + zoom * 2.2));
      ctx.font = `600 ${fontSize}px "Vazirmatn", system-ui, sans-serif`;
      const label = o.lang === "fa" ? c.nameFa : c.name;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.strokeText(label, pt[0], pt[1]);
      ctx.fillStyle = iso === o.world.player ? "#ffe8a3" : "#eef4fb";
      ctx.fillText(label, pt[0], pt[1]);
    }
  }

  private drawHoverAndSelection() {
    const o = this.opts;
    if (!o) return;
    const ctx = this.ctx;
    for (const [id, style, width] of [
      [o.hovered, "rgba(255,255,255,0.55)", 1.6],
      [o.selectedProvince, "#ffd166", 2.4],
    ] as [number | null, string, number][]) {
      if (id == null) continue;
      const pd = this.provinceIndex.get(id);
      if (!pd) continue;
      const path = new Path2D();
      this.addRingToPath(path, pd.r);
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
  }

  private drawScaleBar() {
    const ctx = this.ctx;
    // 1000 km at the equator in pixels
    const pxPerDeg = (2048 * this.cam.zoom) / 360;
    const kmPerDeg = 111;
    const barKm = this.cam.zoom > 4 ? 200 : this.cam.zoom > 2 ? 500 : 2000;
    const barPx = (barKm / kmPerDeg) * pxPerDeg;
    const x = 18;
    const y = this.cam.height - 26;
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + barPx, y);
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 4);
    ctx.moveTo(x + barPx, y - 4);
    ctx.lineTo(x + barPx, y + 4);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "11px system-ui";
    ctx.textAlign = "left";
    ctx.fillText(`${barKm} km`, x, y - 8);
  }
}

/* ---------------------------------------------------------------- colours */

export function countryColor(c: CountryState): string {
  const palette = ["#c95b5b", "#c98f4f", "#b8b34a", "#6fa84f", "#4fa88b", "#4f8fc9", "#6f6fc9", "#a86fbb", "#c95b96", "#8c7a6b"];
  const idx = hashStr(c.iso3) % palette.length;
  const base = palette[idx];
  // lighten/darken slightly per country so neighbours differ
  const shift = (hashStr(c.iso3 + "x") % 24) - 12;
  return shiftHex(base, shift);
}

const RESOURCE_COLORS: Record<string, string> = {
  oil: "#2f3a44",
  gas: "#4d7fa8",
  coal: "#4b4b52",
  iron: "#8a6a5c",
  copper: "#b87333",
  bauxite: "#c98d76",
  gold: "#e3c04b",
  hydro: "#3f8fd0",
  fertile: "#7fb04f",
  fish: "#4fa8c9",
  forest: "#3f7a47",
};

const CULTURE_COLORS: Record<string, string> = {
  persian: "#2fb6a6", arab: "#4fae63", turkic: "#3f95cf", kurdish: "#c9a227",
  slavicEast: "#8a6fb0", slavicWest: "#9d6ba8", balkan: "#a05f6b", nordic: "#5aa9d6",
  germanic: "#7f9bb8", anglo: "#c0705a", romance: "#d08a62", iberian: "#cf7f4e",
  latinAmerican: "#d9a441", chinese: "#c8483f", japanese: "#c55b6a", korean: "#7a86c9",
  indian: "#e08a3c", southeastAsian: "#57b98a", indonesian: "#3fae93", pacifica: "#4fb0b8",
  centralAsian: "#62a9a0", caucasian: "#8b9d5f", maghreb: "#5fa85c", subSaharanWest: "#a87f3f",
  subSaharanEast: "#b08a4a", hornOfAfrica: "#b39444", southernAfrican: "#9a9a4a",
  malagasy: "#a58a53", caribbean: "#d8a06a", pacificIslander: "#59aec4", inuit: "#8fb8c9",
  jewish: "#5f7fc0",
};

export function cultureColor(c: string): string {
  return CULTURE_COLORS[c] ?? "#666";
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function shiftHex(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseColor(a);
  const pb = parseColor(b);
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function parseColor(c: string): [number, number, number] {
  if (c.startsWith("#")) {
    const n = parseInt(c.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(",").map(Number);
    return [r, g, b];
  }
  return [100, 100, 100];
}

function pointInRing(x: number, y: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
