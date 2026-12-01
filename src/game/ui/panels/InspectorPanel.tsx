"use client";

import type { CountryData, CountryState, ProvinceData, ProvinceState, WorldState } from "../../state/types";
import { useT, num, pct } from "../../i18n";
import { Bar, Chip, Flag, Money, N, Row, SectionTitle, Stat } from "../Widgets";
import { TERRAIN_FA, TERRAIN_EN } from "../../data/terrain";
import { GOODS } from "../../data/goods";
import { BUILDING_BY_ID } from "../../data/buildings";
import { cultureLabel } from "../../simulation/politics";

export function InspectorPanel({ world, player, province, provinceData, onClose }: {
  world: WorldState;
  player: CountryState;
  province: ProvinceState | null;
  provinceData: ProvinceData | null;
  onClose: () => void;
}) {
  const { t, lang } = useT();

  if (!province || !provinceData) {
    return (
      <div className="panel p-3 text-[12px] text-muted">
        {t("clickProvince")}
      </div>
    );
  }

  const owner = world.countries[province.owner];
  const controller = world.countries[province.controller];
  const isMine = province.owner === player.iso3;
  const density = province.pop / Math.max(provinceData.area, 1);

  return (
    <div className="panel p-2.5">
      <div className="mb-1 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[12px] font-medium text-gold">
            {lang === "fa" ? `استان ${num(province.id, lang)}` : `Province ${province.id}`}
          </div>
          <div className="flex items-center gap-1 text-[11px]">
            <Flag iso2={owner?.iso3.slice(0, 2) ?? "un"} size={14} />
            <span className="truncate">{lang === "fa" ? owner?.nameFa : owner?.name}</span>
          </div>
        </div>
        <button className="btn !px-1.5 !py-0.5 !text-[10px]" onClick={onClose}>✕</button>
      </div>

      <div className="grid grid-cols-2 gap-1">
        <Stat label={t("population")} value={<N v={province.pop} />} />
        <Stat label={t("density")} value={<><N v={density} d={1} /> /km²</>} />
        <Stat label={t("terrain")} value={lang === "fa" ? TERRAIN_FA[provinceData.terrain as never] ?? provinceData.terrain : TERRAIN_EN[provinceData.terrain as never] ?? provinceData.terrain} />
        <Stat label={t("culture")} value={cultureLabel(province.culture, lang)} />
      </div>

      {controller && controller.iso3 !== province.owner && (
        <div className="mt-1 rounded border border-red-900/60 bg-red-950/30 px-2 py-0.5 text-[10px] text-red-300">
          {t("occupiedBy")} {lang === "fa" ? controller.nameFa : controller.name}
        </div>
      )}

      <div className="mt-1.5 space-y-1">
        <Bar label={t("integration")} value={province.integration} color={province.integration < 0.5 ? "#e07070" : "#6fa84f"} />
        <Bar label={t("unrest")} value={province.unrest} color="#e07070" />
        <Bar label={t("supply")} value={province.supply} color="#4f8fc9" />
        {province.damage > 0.01 && <Bar label={t("damage")} value={province.damage} color="#c98f4f" />}
      </div>

      {Object.keys(province.resources).length > 0 && (
        <>
          <SectionTitle>{t("resources")}</SectionTitle>
          <div className="flex flex-wrap gap-1">
            {Object.entries(province.resources).map(([k, v]) => (
              <Chip key={k} color="#3c5a4a" text="#a8d0b8">
                {resourceLabel(k, lang)} <span className="num">{num((v ?? 0) * 100, lang, 0)}</span>
              </Chip>
            ))}
          </div>
        </>
      )}

      {isMine && Object.keys(player.industry[province.id] ?? {}).length > 0 && (
        <>
          <SectionTitle>{t("buildings")}</SectionTitle>
          <div className="space-y-0.5">
            {(player.industry[province.id] ?? []).map((b) => (
              <div key={b.id} className="flex justify-between rounded bg-panel2/50 px-1.5 py-0.5 text-[10px]">
                <span>{lang === "fa" ? BUILDING_BY_ID[b.building]?.nameFa : BUILDING_BY_ID[b.building]?.name}</span>
                <span className="num text-muted">L{b.level} · {num(b.staffing * 100, lang)}%</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const RESOURCE_FA: Record<string, string> = {
  oil: "نفت", gas: "گاز", coal: "زغال‌سنگ", iron: "آهن", copper: "مس", bauxite: "بوکسیت",
  gold: "طلا", hydro: "آب", fertile: "زمین کشاورزی", fish: "ماهی", forest: "جنگل",
};

export function resourceLabel(k: string, lang: "fa" | "en"): string {
  if (lang === "fa") return RESOURCE_FA[k] ?? k;
  return k.charAt(0).toUpperCase() + k.slice(1);
}

/** Broader country card, used when the player clicks a foreign country. */
export function CountryCard({ world, iso, onClose }: { world: WorldState; iso: string; onClose: () => void }) {
  const { t, lang } = useT();
  const c = world.countries[iso];
  if (!c) return null;
  return (
    <div className="panel p-2.5">
      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Flag iso2={c.iso3.slice(0, 2)} size={20} />
          <span className="text-[12px] text-gold">{lang === "fa" ? c.nameFa : c.name}</span>
        </div>
        <button className="btn !px-1.5 !py-0.5 !text-[10px]" onClick={onClose}>✕</button>
      </div>
      <div className="grid grid-cols-2 gap-1">
        <Stat label={t("population")} value={<N v={c.population} />} />
        <Stat label={t("gdp")} value={<Money usd={c.economy.gdp} />} />
        <Stat label={t("gdpPerCapita")} value={<Money usd={c.economy.gdpPerCapita} />} />
        <Stat label={t("qualityOfLife")} value={<N v={c.economy.qualityOfLife * 100} d={1} />} />
      </div>
      <div className="mt-1 space-y-0.5 text-[11px]">
        <Row label={t("culture")}>{cultureLabel(c.culture, lang)}</Row>
        <Row label={t("currency")}>{c.currency.code}</Row>
        <Row label={t("army")}><N v={Object.values(c.military.units).length} /></Row>
      </div>
    </div>
  );
}
