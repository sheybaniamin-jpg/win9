"use client";

import { useEffect, useRef, useState } from "react";
import { MapRenderer } from "../rendering/renderer";
import { buildProvinceGraph, orderUnitToProvince, type ProvinceGraph } from "../simulation/orders";
import type { CountryData, ProvinceData, ProvinceState, WorldState } from "../state/types";
import { useUI } from "../state/store";
import { useT } from "../i18n";
import { project } from "../rendering/projection";

interface MapViewProps {
  world: WorldState;
  provinces: ProvinceData[];
  countries: CountryData[];
  provinceStates: Map<number, ProvinceState>;
  version: number;
}

export function MapView({ world, provinces, countries, provinceStates, version }: MapViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MapRenderer | null>(null);
  const [loaded, setLoaded] = useState(false);
  const graphRef = useRef<ProvinceGraph | null>(null);
  const ui = useUI();
  const { lang, t } = useT();
  const dragRef = useRef<{ x: number; y: number; button: number } | null>(null);
  const rafRef = useRef<number>(0);
  const hoverRef = useRef<number | null>(null);
  const wheelAcc = useRef(0);

  // init
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new MapRenderer(canvas);
    rendererRef.current = renderer;
    renderer.setData(provinces, countries);
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      renderer.resize(parent.clientWidth, parent.clientHeight, Math.min(2, window.devicePixelRatio || 1));
    };
    resize();
    setLoaded(true);
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
      rendererRef.current = null;
    };
  }, [provinces, countries]);

  // render loop — 30fps is plenty for a strategy map and saves battery
  useEffect(() => {
    if (!loaded) return;
    let last = 0;
    const loop = (t: number) => {
      rafRef.current = requestAnimationFrame(loop);
      if (t - last < 32) return;
      last = t;
      const r = rendererRef.current;
      if (!r) return;
      r.render({
        lang,
        mapMode: ui.mapMode,
        world,
        provinces,
        countries,
        hovered: hoverRef.current,
        selectedProvince: ui.selection.province,
        selectedCountry: ui.selection.country,
        selectedUnit: ui.selectedUnit,
        provinceStates,
        unitPositions: new Map(),
        showLabels: true,
        showUnits: true,
        showBorders: true,
        dirty: false,
      });
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [loaded, lang, ui.mapMode, ui.selection.province, ui.selection.country, ui.selectedUnit, world, provinces, countries, provinceStates, version]);

  const toLocal = (e: React.MouseEvent | React.WheelEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top] as [number, number];
  };

  const player = world.countries[world.player];
  const playerUnits = player ? Object.values(player.military.units) : [];

  // province graph for march orders, rebuilt when the map data changes and
  // whenever ownership shifts (a graph built at game start would not know
  // about conquered provinces)
  useEffect(() => {
    graphRef.current = buildProvinceGraph(world.provinces);
  }, [world, version]);

  const orderHere = (targetId: number) => {
    const graph = graphRef.current;
    if (!graph || !player) return;
    let unitId = ui.selectedUnit;
    if (!unitId) {
      // nearest unit to the clicked province: a single click always works
      const target = graph.byId.get(targetId);
      if (!target) return;
      let best: string | null = null;
      let bestD = Infinity;
      for (const u of Object.values(player.military.units)) {
        const pd = graph.byId.get(u.province);
        if (!pd) continue;
        const d = (pd.lon - target.lon) ** 2 + (pd.lat - target.lat) ** 2;
        if (d < bestD) { bestD = d; best = u.id; }
      }
      unitId = best;
      if (!unitId) return;
      ui.selectUnit(unitId);
    }
    const ok = orderUnitToProvince(player, graph, unitId, targetId);
    ui.showToast(ok ? t("orderIssued") : t("noRoute"), ok ? "good" : "warn");
  };

  const onPointerDown = (e: React.MouseEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, button: e.button };
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const r = rendererRef.current;
    if (!r) return;
    const [x, y] = toLocal(e);
    const id = r.pick(x, y);
    if (id != null) orderHere(id);
  };

  /** Clicking a unit marker selects it instead of the province. */
  const unitAt = (x: number, y: number): string | null => {
    const r = rendererRef.current;
    if (!r || !player) return null;
    for (const u of playerUnits) {
      const pd = graphRef.current?.byId.get(u.province);
      if (!pd) continue;
      const pt = project(pd.lon, pd.lat, r.cam);
      if (!pt) continue;
      if (Math.hypot(pt[0] - x, pt[1] - y) < 11) return u.id;
    }
    return null;
  };

  const onPointerMove = (e: React.MouseEvent) => {
    const r = rendererRef.current;
    if (!r) return;
    const [x, y] = toLocal(e);
    if (dragRef.current && (Math.abs(e.clientX - dragRef.current.x) > 3 || Math.abs(e.clientY - dragRef.current.y) > 3)) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      r.pan(dx, dy);
      dragRef.current = { x: e.clientX, y: e.clientY, button: dragRef.current.button };
      return;
    }
    const id = r.pick(x, y);
    if (id !== hoverRef.current) {
      hoverRef.current = id;
      ui.hover(id);
    }
  };

  const onPointerUp = (e: React.MouseEvent) => {
    const r = rendererRef.current;
    const drag = dragRef.current;
    dragRef.current = null;
    if (!r) return;
    const [x, y] = toLocal(e);
    // a click (not a drag) selects
    if (drag && Math.abs(e.clientX - drag.x) > 4) return;
    const unit = unitAt(x, y);
    if (unit) {
      const u = player?.military.units[unit];
      ui.selectUnit(unit);
      if (u) ui.select({ province: u.province, country: player?.iso3 ?? null });
      return;
    }
    const id = r.pick(x, y);
    if (id != null) {
      const st = provinceStates.get(id);
      const mine = st?.owner === player?.iso3;
      // shift-click your own province to march the selected unit there
      if (e.shiftKey && mine) { orderHere(id); return; }
      ui.select({ province: id, country: st?.owner ?? null, unit: null });
      ui.selectUnit(null);
    } else {
      ui.select({ province: null, country: null });
      ui.selectUnit(null);
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    const r = rendererRef.current;
    if (!r) return;
    e.preventDefault();
    const [x, y] = toLocal(e);
    wheelAcc.current += e.deltaY;
    if (Math.abs(wheelAcc.current) < 12) return;
    const factor = wheelAcc.current < 0 ? 1.18 : 1 / 1.18;
    wheelAcc.current = 0;
    r.zoom(x, y, factor);
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    const r = rendererRef.current;
    if (!r) return;
    const [x, y] = toLocal(e);
    r.zoom(x, y, 1.6);
  };

  return (
    <div className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab active:cursor-grabbing"
        onMouseDown={onPointerDown}
        onMouseMove={onPointerMove}
        onMouseUp={onPointerUp}
        onMouseLeave={() => {
          dragRef.current = null;
          hoverRef.current = null;
          ui.hover(null);
        }}
        onWheel={onWheel}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      />
    </div>
  );
}
