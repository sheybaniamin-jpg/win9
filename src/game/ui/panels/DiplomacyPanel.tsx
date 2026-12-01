"use client";

import { useState } from "react";
import type { CountryState, WorldState } from "../../state/types";
import { useT, num } from "../../i18n";
import { Chip, Empty, Flag, N, SectionTitle } from "../Widgets";
import { getRelation } from "../../simulation/diplomacy";

const LEVEL_FA: Record<string, string> = {
  war: "جنگ",
  hostile: "خصمانه",
  neutral: "بی‌طرف",
  warm: "گرم",
  friendly: "دوستانه",
  allied: "هم‌پیمان",
};

const LEVEL_COLOR: Record<string, string> = {
  war: "#c94f4f",
  hostile: "#c98f4f",
  neutral: "#5b7a92",
  warm: "#5fa89a",
  friendly: "#6fa84f",
  allied: "#d9b166",
};

export function DiplomacyPanel({ world, player, onAction, refresh }: {
  world: WorldState;
  player: CountryState;
  onAction: (action: "alliance" | "war" | "peace" | "trade" | "gift", target: string) => void;
  refresh: () => void;
}) {
  const { t, lang } = useT();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const countries = Object.values(world.countries)
    .filter((c) => c.iso3 !== player.iso3)
    .filter((c) => !filter || c.name.toLowerCase().includes(filter.toLowerCase()) || c.nameFa.includes(filter))
    .sort((a, b) => (b.economy.gdp > a.economy.gdp ? 1 : -1));

  const rel = selected ? getRelation(world.diplomacy, player.iso3, selected) : null;
  const sel = selected ? world.countries[selected] : null;
  const war = Object.values(world.diplomacy.wars).find(
    (w) => (w.attacker === player.iso3 && w.defender === selected) || (w.defender === player.iso3 && w.attacker === selected),
  );
  const allied = selected ? world.diplomacy.alliances.some(([a, b]) => (a === player.iso3 && b === selected) || (b === player.iso3 && a === selected)) : false;

  return (
    <div className="space-y-2">
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder={t("searchCountry")}
        className="w-full rounded border border-line bg-panel2 px-2 py-1 text-[12px] outline-none focus:border-gold-dim"
      />

      {sel && rel && (
        <div className="rounded-lg border border-line bg-panel2/70 p-2">
          <div className="flex items-center gap-2">
            <Flag iso2={sel.iso3.slice(0, 2)} size={26} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px]">{lang === "fa" ? sel.nameFa : sel.name}</div>
              <div className="text-[10px] text-muted">
                {t("population")}: <N v={sel.population / 1e6} d={1} />M · {t("gdp")}: <N v={sel.economy.gdp / 1e9} d={0} />B$
              </div>
            </div>
            <Chip color={LEVEL_COLOR[rel.level]} text={LEVEL_COLOR[rel.level]}>
              {lang === "fa" ? LEVEL_FA[rel.level] : rel.level}
            </Chip>
          </div>
          <div className="mt-1.5 flex items-center gap-1 text-[10px] text-muted">
            <span>{t("relation")}</span>
            <div className="bar flex-1">
              <span style={{ width: `${(rel.value + 100) / 2}%`, background: LEVEL_COLOR[rel.level] }} />
            </div>
            <span className="num">{num(rel.value, lang)}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {!allied && !war && (
              <button className="btn !py-0.5 !text-[11px]" onClick={() => { onAction("alliance", sel.iso3); refresh(); }}>
                {t("proposeAlliance")}
              </button>
            )}
            <button className="btn !py-0.5 !text-[11px]" onClick={() => { onAction("trade", sel.iso3); refresh(); }}>
              {t("tradeAgreement")}
            </button>
            <button className="btn !py-0.5 !text-[11px]" onClick={() => { onAction("gift", sel.iso3); refresh(); }}>
              {t("sendGift")}
            </button>
            {war ? (
              <button className="btn btn-gold !py-0.5 !text-[11px]" onClick={() => { onAction("peace", sel.iso3); refresh(); }}>
                {t("proposePeace")}
              </button>
            ) : (
              <button className="btn btn-danger !py-0.5 !text-[11px]" onClick={() => { onAction("war", sel.iso3); refresh(); }}>
                {t("declareWar")}
              </button>
            )}
            {war && (
              <span className="chip">
                {t("warScore")}: <N v={war.warScore} />
              </span>
            )}
          </div>
        </div>
      )}

      <SectionTitle>{t("countries")}</SectionTitle>
      <div className="max-h-[46vh] overflow-y-auto rounded border border-line">
        <table className="data">
          <thead>
            <tr>
              <th>{t("country")}</th>
              <th>{t("relation")}</th>
              <th>{t("gdp")}</th>
              <th>{t("army")}</th>
            </tr>
          </thead>
          <tbody>
            {countries.slice(0, 120).map((c) => {
              const r = getRelation(world.diplomacy, player.iso3, c.iso3);
              const units = Object.values(c.military.units).length;
              return (
                <tr key={c.iso3} onClick={() => setSelected(c.iso3)} style={{ cursor: "pointer", background: selected === c.iso3 ? "rgba(217,177,102,0.12)" : undefined }}>
                  <td>
                    <span className="flex items-center gap-1.5">
                      <Flag iso2={c.iso3.slice(0, 2)} size={14} />
                      <span className="truncate">{lang === "fa" ? c.nameFa : c.name}</span>
                    </span>
                  </td>
                  <td style={{ color: LEVEL_COLOR[r.level] }}>{lang === "fa" ? LEVEL_FA[r.level] : r.level}</td>
                  <td className="num">{num(c.economy.gdp / 1e9, lang, 0)}B</td>
                  <td className="num">{num(units, lang)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {world.diplomacy.proposals.length > 0 && (
        <>
          <SectionTitle>{t("proposals")}</SectionTitle>
          <div className="space-y-1">
            {world.diplomacy.proposals.map((p) => (
              <div key={p.id} className="rounded border border-line bg-panel2/50 px-2 py-1 text-[11px]">
                {t("proposalFrom")} {lang === "fa" ? world.countries[p.from]?.nameFa : world.countries[p.from]?.name} — {p.type}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
