"use client";

import type { CountryState, WorldState } from "../state/types";
import { useT, num, money, pct, dateLabel } from "../i18n";
import { Flag, N, Money, P } from "./Widgets";
import type { EngineHandle } from "./GameShell";

export function TopBar({ world, player, engine, onOpen, onSave, onMenu }: {
  world: WorldState;
  player: CountryState;
  engine: EngineHandle;
  onOpen: (panel: "economy" | "market" | "politics" | "research" | "diplomacy" | "military" | "events") => void;
  onSave: () => void;
  onMenu: () => void;
}) {
  const { t, lang } = useT();
  const e = player.economy;
  const speed = world.speed;

  return (
    <div className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex items-center gap-2 border-b border-line bg-[#0b141dee] px-2 py-1.5 backdrop-blur">
      <button className="btn flex items-center gap-1.5 !px-2 !py-1" onClick={onMenu} title={t("backToMenu")}>
        <Flag iso2={playerFlagIso(player)} size={20} />
        <span className="max-w-[130px] truncate text-[12px]">{lang === "fa" ? player.nameFa : player.name}</span>
      </button>

      <div className="flex items-center gap-0.5 rounded-lg border border-line bg-panel px-1 py-0.5">
        <button className={`tab !px-2 !py-0.5 ${speed === 0 ? "active" : ""}`} onClick={() => engine.setSpeed(0)} title={t("pause")}>⏸</button>
        {[1, 2, 3, 4, 5].map((s) => (
          <button key={s} className={`tab !px-1.5 !py-0.5 ${speed === s ? "active" : ""}`} onClick={() => engine.setSpeed(s)}>
            {s}×
          </button>
        ))}
      </div>

      <div className="num rounded-lg border border-line bg-panel px-2 py-1 text-[12px] text-gold">{dateLabel(world.date, lang)}</div>

      <button className="rounded-lg border border-line bg-panel px-2 py-1 text-right hover:border-gold-dim" onClick={() => onOpen("economy")} title={t("treasury")}>
        <div className="text-[9px] text-muted">{t("treasury")}</div>
        <div className="num text-[12px]"><Money usd={e.treasury} symbol={currencySymbol(player)} /></div>
      </button>

      <button className="rounded-lg border border-line bg-panel px-2 py-1 text-right hover:border-gold-dim" onClick={() => onOpen("economy")}>
        <div className="text-[9px] text-muted">{t("gdp")}</div>
        <div className="num text-[12px]"><Money usd={e.gdp} /></div>
      </button>

      <button className="rounded-lg border border-line bg-panel px-2 py-1 text-right hover:border-gold-dim" onClick={() => onOpen("military")}>
        <div className="text-[9px] text-muted">{t("manpower")}</div>
        <div className="num text-[12px]"><N v={player.military.manpower} /></div>
      </button>

      <button className="rounded-lg border border-line bg-panel px-2 py-1 text-right hover:border-gold-dim" onClick={() => onOpen("politics")}>
        <div className="text-[9px] text-muted">{t("stability")}</div>
        <div className="num text-[12px]" style={{ color: player.politics.stability > 60 ? "#8fd18f" : player.politics.stability > 35 ? "#e0c14a" : "#e07070" }}>
          <N v={player.politics.stability} />%
        </div>
      </button>

      <button className="rounded-lg border border-line bg-panel px-2 py-1 text-right hover:border-gold-dim" onClick={() => onOpen("economy")}>
        <div className="text-[9px] text-muted">{t("inflation")}</div>
        <div className="num text-[12px]" style={{ color: e.inflation > 0.1 ? "#e07070" : "#e0c14a" }}><P v={e.inflation} /></div>
      </button>

      <div className="flex-1" />

      {world.events.filter((ev) => ev.country === player.iso3).length > 0 && (
        <button className="btn btn-primary animate-pulse !py-1" onClick={() => onOpen("events")}>
          ⚠ <N v={world.events.filter((ev) => ev.country === player.iso3).length} />
        </button>
      )}

      <button className="btn flex items-center gap-1 !py-1" onClick={onSave}>💾 {t("save")}</button>
    </div>
  );
}

export function playerFlagIso(player: CountryState): string {
  const iso2 = (player.iso3 === "GBR" ? "gb" : player.iso3.slice(0, 2)).toLowerCase();
  return iso2;
}

export function currencySymbol(player: CountryState): string {
  return player.currency.code === "USD" ? "$" : player.currency.code === "EUR" ? "€" : player.currency.code;
}
