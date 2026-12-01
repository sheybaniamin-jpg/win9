"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CountryData, MapMode, ProvinceData, ProvinceState, WorldState } from "../state/types";
import { GameEngine } from "../engine/engine";
import { buildWorld } from "../simulation/world";
import { declareWar, makePeace, proposeAlliance, getRelation, setRelation } from "../simulation/diplomacy";
import { raiseUnit } from "../simulation/military";
import { startResearch } from "../simulation/research";
import { replaceMinister } from "../simulation/politics";
import { rebuildModifiers } from "../simulation/research";
import { queueBuild } from "../simulation/construction";
import { validateCabinet } from "../simulation/politics";
import { UNIT_BY_ID } from "../data/military";
import { BUILDING_BY_ID } from "../data/buildings";
import { useUI } from "../state/store";
import { useT, dateLabel, num } from "../i18n";
import { compressToUTF16, decompressFromUTF16 } from "lz-string";
import { MapView } from "./MapView";
import { TopBar } from "./TopBar";
import { EconomyPanel } from "./panels/EconomyPanel";
import { MarketPanel } from "./panels/MarketPanel";
import { PoliticsPanel } from "./panels/PoliticsPanel";
import { ResearchPanel } from "./panels/ResearchPanel";
import { DiplomacyPanel } from "./panels/DiplomacyPanel";
import { MilitaryPanel } from "./panels/MilitaryPanel";
import { EventPanel } from "./panels/EventPanel";
import { InspectorPanel, CountryCard } from "./panels/InspectorPanel";
import { Modal } from "./Widgets";

export interface EngineHandle {
  setSpeed: (s: number) => void;
  advanceDays: (n: number) => void;
  save: () => void;
  load: (slot: string) => boolean;
}

const MAP_MODES: MapMode[] = ["political", "terrain", "economic", "population", "military", "diplomatic", "resource", "supply", "culture", "quality"];

export function GameShell({ world, provinces, countries, onExit, onLoad }: {
  world: WorldState;
  provinces: ProvinceData[];
  countries: CountryData[];
  onExit: () => void;
  onLoad: (world: WorldState) => void;
}) {
  const { t, lang } = useT();
  const ui = useUI();
  const [, force] = useState(0);
  const [ready, setReady] = useState(false);
  const worldRef = useRef(world);
  worldRef.current = world;
  const engineRef = useRef<GameEngine | null>(null);
  const [, setTick] = useState(0);

  const provinceStates = useMemo(() => {
    const m = new Map<number, ProvinceState>();
    for (const p of world.provinces) m.set(p.id, p);
    return m;
  }, [world]);

  const refresh = () => force((x) => x + 1);

  // the engine
  useEffect(() => {
    const engine = new GameEngine(world, {
      onTick: () => setTick((x) => x + 1),
    });
    engineRef.current = engine;
    engine.start();
    setReady(true);
    return () => engine.stop();
  }, [world]);

  // paused while a modal is open
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (ui.modal !== "none") engine.world.speed = 0;
  }, [ui.modal]);

  const handle: EngineHandle = {
    setSpeed: (s: number) => {
      world.speed = s;
      setTick((x) => x + 1);
    },
    advanceDays: (n: number) => {
      engineRef.current?.advance(n);
      setTick((x) => x + 1);
    },
    save: () => saveGame(world, "slot1"),
    load: (slot: string) => {
      const loaded = loadGame(slot);
      if (!loaded) return false;
      return true;
    },
  };

  const player = world.countries[world.player];
  if (!player) {
    return <div className="flex h-full items-center justify-center text-muted">{t("noData")}</div>;
  }

  const selectedProvince = ui.selection.province != null ? provinceStates.get(ui.selection.province) ?? null : null;
  const selectedProvinceData = ui.selection.province != null ? provinces.find((p) => p.id === ui.selection.province) ?? null : null;
  const selectedCountry = ui.selection.country;

  const panelTitle: Record<string, string> = {
    economy: t("economy"),
    market: t("market"),
    politics: t("politics"),
    research: t("research"),
    diplomacy: t("diplomacy"),
    military: t("military"),
    events: t("events"),
    none: "",
    help: t("help"),
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapView world={world} provinces={provinces} countries={countries} provinceStates={provinceStates} version={world.day} />

      <TopBar
        world={world}
        player={player}
        engine={handle}
        onOpen={(p) => ui.setPanel(p)}
        onSave={() => { saveGame(world, "slot1"); ui.showToast(t("saved"), "good"); }}
        onMenu={onExit}
      />

      {/* left rail: map modes + panels */}
      <div className="pointer-events-auto absolute left-2 top-14 z-20 flex flex-col gap-1">
        <div className="panel p-1">
          {MAP_MODES.map((m) => (
            <button
              key={m}
              className={`block w-full rounded px-2 py-1 text-right text-[11px] ${ui.mapMode === m ? "bg-gold/15 text-gold" : "text-muted hover:text-parchment"}`}
              onClick={() => ui.setMapMode(m)}
            >
              {t(("mode_" + m) as never)}
            </button>
          ))}
        </div>
      </div>

      {/* right: panel buttons */}
      <div className="pointer-events-auto absolute right-2 top-14 z-20 flex flex-col gap-1">
        {(["economy", "market", "politics", "research", "diplomacy", "military", "events"] as const).map((p) => (
          <button
            key={p}
            className={`panel px-2 py-1 text-[11px] ${ui.panel === p ? "text-gold" : "text-parchment/80"}`}
            style={ui.panel === p ? { borderColor: "#8a7343" } : undefined}
            onClick={() => ui.setPanel(ui.panel === p ? "none" : p)}
          >
            {t(p)}
            {p === "events" && world.events.filter((e) => e.country === player.iso3).length > 0 && (
              <span className="ms-1 rounded-full bg-red-600 px-1 text-[9px] text-white">
                {world.events.filter((e) => e.country === player.iso3).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* the open side panel */}
      {ui.panel !== "none" && (
        <div className="pointer-events-auto absolute bottom-3 right-2 top-14 z-20 w-[400px] max-w-[calc(100vw-16px)] overflow-y-auto rounded-lg border border-line bg-[#0d161fee] p-2 shadow-2xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between border-b border-line pb-1">
            <span className="text-[13px] text-gold">{panelTitle[ui.panel]}</span>
            <button className="btn !px-1.5 !py-0.5 !text-[10px]" onClick={() => ui.setPanel("none")}>✕</button>
          </div>
          {ui.panel === "economy" && (
            <EconomyPanel
              world={world}
              player={player}
              selectedProvince={selectedProvince}
              onBuild={(id, prov) => {
                const pd = provinceStates.get(prov);
                if (!pd) return;
                const res = queueBuild(player, id, pd);
                ui.showToast(res.ok ? t("buildQueued") : res.reasonFa ?? t("notImplemented"), res.ok ? "good" : "warn");
                refresh();
              }}
              onAdjust={(patch) => {
                if (patch.taxRate != null) player.economy.taxRate = patch.taxRate;
                if (patch.tariff != null) player.economy.tariff = patch.tariff;
                refresh();
              }}
              refresh={refresh}
            />
          )}
          {ui.panel === "market" && <MarketPanel world={world} player={player} />}
          {ui.panel === "politics" && (
            <PoliticsPanel
              world={world}
              player={player}
              onChange={refresh}
              onLaw={(law) => {
                const p = player.politics;
                p.laws = p.laws.includes(law) ? p.laws.filter((l) => l !== law) : [...p.laws, law];
                refresh();
              }}
              refresh={refresh}
            />
          )}
          {ui.panel === "research" && <ResearchPanel player={player} onChange={refresh} />}
          {ui.panel === "diplomacy" && (
            <DiplomacyPanel
              world={world}
              player={player}
              onAction={(action, target) => {
                if (action === "war") {
                  declareWar(world, player.iso3, target);
                  ui.showToast(`${t("declareWar")}: ${lang === "fa" ? world.countries[target].nameFa : world.countries[target].name}`, "warn");
                } else if (action === "peace") {
                  const war = Object.values(world.diplomacy.wars).find(
                    (w) => (w.attacker === player.iso3 && w.defender === target) || (w.defender === player.iso3 && w.attacker === target),
                  );
                  if (war) makePeace(world, war.id, true);
                } else if (action === "alliance") {
                  proposeAlliance(world, player.iso3, target);
                } else if (action === "gift") {
                  const cost = Math.max(1e6, player.economy.gdp * 0.002);
                  if (player.economy.treasury > cost) {
                    player.economy.treasury -= cost;
                    setRelation(world.diplomacy, player.iso3, target, getRelation(world.diplomacy, player.iso3, target).value + 8, world.day);
                    ui.showToast(t("giftSent"), "good");
                  } else {
                    ui.showToast(t("notEnoughMoney"), "warn");
                  }
                } else if (action === "trade") {
                  const pair: [string, string] = [player.iso3, target];
                  if (!world.diplomacy.tradeAgreements.some(([a, b]) => (a === pair[0] && b === pair[1]) || (a === pair[1] && b === pair[0]))) {
                    world.diplomacy.tradeAgreements.push(pair);
                    setRelation(world.diplomacy, player.iso3, target, getRelation(world.diplomacy, player.iso3, target).value + 5, world.day);
                    ui.showToast(t("tradeSigned"), "good");
                  }
                }
                refresh();
              }}
              refresh={refresh}
            />
          )}
          {ui.panel === "military" && (
            <MilitaryPanel world={world} player={player} selectedProvince={ui.selection.province} onChange={refresh} />
          )}
          {ui.panel === "events" && <EventPanel world={world} player={player} refresh={refresh} />}
        </div>
      )}

      {/* bottom-left: province inspector / country card */}
      <div className="pointer-events-auto absolute bottom-3 left-2 z-20 w-[300px] max-w-[calc(100vw-16px)]">
        {selectedProvince && selectedProvince.owner !== player.iso3 && !ui.selection.unit ? (
          <CountryCard world={world} iso={selectedProvince.owner} onClose={() => ui.select({ province: null, country: null })} />
        ) : (
          <InspectorPanel
            world={world}
            player={player}
            province={selectedProvince}
            provinceData={selectedProvinceData}
            onClose={() => ui.select({ province: null, country: null })}
          />
        )}
      </div>

      {/* bottom-right: log */}
      {ui.showLog && (
        <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 w-[520px] max-w-[calc(100vw-640px)] -translate-x-1/2">
          <div className="panel max-h-32 overflow-y-auto p-1.5">
            {world.log.slice(0, 14).map((l) => (
              <div key={`${l.id}-${l.day}`} className="flex gap-1.5 text-[10px] leading-4">
                <span className="num shrink-0 text-muted">{dateLabel(dayToDate(world, l.day), lang)}</span>
                <span className={logColor(l.kind)}>{l.textFa}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* hover tooltip */}
      {ui.hoveredProvince != null && (
        <div className="pointer-events-none absolute bottom-40 left-1/2 z-10 -translate-x-1/2 rounded border border-line bg-black/80 px-2 py-0.5 text-[10px]">
          {(() => {
            const p = provinceStates.get(ui.hoveredProvince);
            const owner = p ? world.countries[p.owner] : null;
            return <>{owner ? (lang === "fa" ? owner.nameFa : owner.name) : "—"} · {p ? num(p.pop, lang) : ""} {t("people")}</>;
          })()}
        </div>
      )}

      {/* dialogs */}
      {ui.modal === "save" && (
        <Modal title={t("save")} onClose={() => ui.setModal("none")}>
          <div className="space-y-2">
            {["slot1", "slot2", "slot3"].map((slot) => (
              <div key={slot} className="flex items-center justify-between gap-2 rounded border border-line p-2">
                <span className="text-[12px]">{t("slot")} {slot.replace("slot", "")}</span>
                <div className="flex gap-1">
                  <button className="btn !py-0.5 !text-[11px]" onClick={() => { saveGame(world, slot); ui.showToast(t("saved"), "good"); }}>{t("save")}</button>
                  <button
                    className="btn !py-0.5 !text-[11px]"
                    onClick={() => {
                      const loaded = loadGame(slot);
                      if (!loaded) { ui.showToast(t("noSave"), "warn"); return; }
                      ui.setModal("none");
                      onLoad(loaded);
                    }}
                  >
                    {t("load")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}

      {ui.toast && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-[900] -translate-x-1/2 rounded-lg border border-line bg-[#0b141d] px-3 py-1.5 text-[12px] shadow-lg fade-in">
          <span style={{ color: ui.toast.kind === "warn" ? "#e0c14a" : ui.toast.kind === "good" ? "#8fd18f" : "#c9d5e0" }}>{ui.toast.text}</span>
        </div>
      )}

      {ui.panel === "none" && !selectedProvince && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-10 -translate-x-1/2 text-center text-[11px] text-muted">
          {t("mapHint")}
          <div className="mt-0.5 text-[10px] text-muted/70">{t("marchHint")}</div>
        </div>
      )}
    </div>
  );
}

function dayToDate(world: WorldState, day: number): string {
  const start = new Date(world.mode === "historical" ? "1936-01-01T00:00:00Z" : "2026-01-01T00:00:00Z");
  const d = new Date(start.getTime() + day * 86400000);
  return d.toISOString().slice(0, 10);
}

function logColor(kind: string): string {
  switch (kind) {
    case "war": return "text-red-300";
    case "economy": return "text-green-300";
    case "diplomacy": return "text-blue-300";
    case "politics": return "text-yellow-300";
    case "event": return "text-purple-300";
    default: return "text-parchment/80";
  }
}

/* ---------------------------------------------------------------- saving */

export const SAVE_PREFIX = "kingdoms.save.";

export function saveGame(world: WorldState, slot: string) {
  try {
    // A full world is ~15 MB of JSON — far beyond the usual 5 MB localStorage
    // quota. It is stored LZ-compressed (UTF-16, so any JSON survives intact)
    // which brings a save down to roughly a tenth of its raw size.
    const payload = compressToUTF16(JSON.stringify(world));
    localStorage.setItem(SAVE_PREFIX + slot, payload);
    localStorage.setItem(
      SAVE_PREFIX + slot + ".meta",
      JSON.stringify({ date: world.date, player: world.player, day: world.day, savedAt: Date.now() }),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadGame(slot: string): WorldState | null {
  try {
    const raw = localStorage.getItem(SAVE_PREFIX + slot);
    if (!raw) return null;
    // saves written by older builds were plain JSON
    const json = raw.startsWith("{") ? raw : decompressFromUTF16(raw);
    if (!json) return null;
    const world = JSON.parse(json) as WorldState;
    // repair derived state so old saves keep working (bug #5 guard)
    for (const c of Object.values(world.countries)) {
      rebuildModifiers(c);
      validateCabinet(c);
    }
    (globalThis as unknown as { __kingdomsLoaded?: WorldState }).__kingdomsLoaded = world;
    return world;
  } catch {
    return null;
  }
}

export function hasSave(slot: string): boolean {
  try {
    return !!localStorage.getItem(SAVE_PREFIX + slot);
  } catch {
    return false;
  }
}
