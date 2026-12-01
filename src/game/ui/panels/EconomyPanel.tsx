"use client";

import type { CountryState, ProvinceState, WorldState } from "../../state/types";
import { useT, num, pct } from "../../i18n";
import { Bar, Money, N, P, Row, SectionTitle, Spark, Stat, Empty } from "../Widgets";
import { BUILDING_BY_ID, BUILDINGS } from "../../data/buildings";
import { GOODS } from "../../data/goods";
import { TERRAIN_FA } from "../../data/terrain";
import { buildableHere, canBuild } from "../../simulation/construction";

export function EconomyPanel({ world, player, selectedProvince, onBuild, onAdjust, refresh }: {
  world: WorldState;
  player: CountryState;
  selectedProvince: ProvinceState | null;
  onBuild: (buildingId: string, province: number) => void;
  onAdjust: (patch: { taxRate?: number; tariff?: number }) => void;
  refresh: () => void;
}) {
  const { t, lang } = useT();
  const e = player.economy;
  const q = e.qolParts;

  return (
    <div className="space-y-3">
      {/* ---- quality of life, with the breakdown that explains it ---- */}
      <div className="rounded-lg border border-line bg-panel2/60 p-2.5">
        <div className="mb-1 flex items-baseline justify-between">
          <span className="text-[12px] text-gold">{t("qualityOfLife")}</span>
          <span className="num text-[20px] font-medium" style={{ color: qolColor(e.qualityOfLife) }}>
            <N v={e.qualityOfLife * 100} d={1} />
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {([
            ["qolIncome", q.income, e.gdpPerCapita],
            ["qolLiteracy", q.literacy, player.social.literacy],
            ["qolHealth", q.health, player.social.health],
            ["qolEmployment", q.employment, 1 - e.unemploymentRate],
            ["qolFood", q.food, 0],
            ["qolSecurity", q.security, 0],
          ] as [string, number, number][]).map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-[10px] text-muted"><span>{t(k as never)}</span></div>
              <Bar value={v} max={0.34} color="#6fa8d0" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stat label={t("gdpPerCapita")} value={<Money usd={e.gdpPerCapita} />} />
        <Stat label={t("unemploymentRate")} value={<P v={e.unemploymentRate} />} />
        <Stat label={t("literacy")} value={<P v={player.social.literacy} />} />
        <Stat label={t("lifeExpectancy")} value={<N v={player.social.lifeExpectancy} />} />
      </div>

      {/* ---- budget ---- */}
      <SectionTitle>{t("budget")}</SectionTitle>
      <div className="space-y-1">
        <Row label={t("revenue")}><Money usd={e.taxRevenue} /><span className="text-muted"> / </span>{t("weekly")}</Row>
        <Row label={t("spending")}><Money usd={Object.values(e.spending).reduce((a, b) => a + b, 0)} /></Row>
        <Row label={t("deficit")} hint={t("stabilityHint")}>
          <span style={{ color: e.lastBudgetDeficit < 0 ? "#e07070" : "#8fd18f" }}><Money usd={e.lastBudgetDeficit} /></span>
        </Row>
        <Row label={t("debt")}><Money usd={e.debt} /></Row>
        <Row label={t("interestRate")}><P v={player.currency.policyRate} /></Row>
      </div>

      <div className="mt-2 space-y-2">
        <Slider label={t("taxRate")} value={e.taxRate} min={0.05} max={0.6} onChange={(v) => onAdjust({ taxRate: v })} />
        <Slider label={t("tariff")} value={e.tariff} min={0} max={0.6} onChange={(v) => onAdjust({ tariff: v })} />
      </div>

      {/* ---- currency ---- */}
      <SectionTitle>{t("currency")}</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <Stat label={t("exchangeRate")} value={<><N v={player.currency.rate} d={2} /> / $</>} hint={t("devalueHint")} />
        <Stat label={t("reserves")} value={<Money usd={player.currency.reserves} />} />
      </div>

      {/* ---- production chains ---- */}
      <SectionTitle>{t("production")}</SectionTitle>
      <div className="max-h-56 overflow-y-auto rounded border border-line">
        <table className="data">
          <thead>
            <tr>
              <th>{lang === "fa" ? "کالا" : "Good"}</th>
              <th>{t("production")}</th>
              <th>{t("consumption")}</th>
              <th>{t("stockpile")}</th>
              <th>{t("localPrice")}</th>
              <th>{t("worldPrice")}</th>
            </tr>
          </thead>
          <tbody>
            {GOODS.filter((g) => {
              const gs = e.goods[g.id];
              return gs && (gs.produced > 0.001 || gs.consumed > 0.001 || gs.stock > 0.001);
            }).map((g) => {
              const gs = e.goods[g.id];
              const diff = gs.priceUsd / Math.max(g.worldPrice, 1e-9) - 1;
              return (
                <tr key={g.id}>
                  <td>
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: g.color }} />{" "}
                    {lang === "fa" ? g.nameFa : g.name}
                  </td>
                  <td className="num">{num(gs.produced, lang, 1)}</td>
                  <td className="num">{num(gs.consumed, lang, 1)}</td>
                  <td className="num">{num(gs.stock, lang, 0)}</td>
                  <td className="num">{num(gs.price, lang, gs.price > 100 ? 0 : 2)}</td>
                  <td className="num" style={{ color: Math.abs(diff) > 0.2 ? "#e0c14a" : undefined }}>
                    {num(world.worldMarket[g.id]?.price ?? g.worldPrice, lang, g.worldPrice > 100 ? 0 : 2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ---- construction queue + build menu ---- */}
      <SectionTitle>{t("construction")}</SectionTitle>
      {player.construction.length === 0 ? (
        <Empty text={t("noOrders")} />
      ) : (
        <div className="space-y-1">
          {player.construction.map((c) => (
            <div key={c.id} className="rounded border border-line bg-panel2/50 p-1.5">
              <div className="flex justify-between text-[11px]">
                <span>{lang === "fa" ? BUILDING_BY_ID[c.building]?.nameFa : BUILDING_BY_ID[c.building]?.name}</span>
                <span className="num text-muted">{Math.round(c.progress * 100)}٪ · {Math.max(0, Math.round(c.daysLeft))} {t("days")}</span>
              </div>
              <Bar value={c.progress} color="#d9b166" />
            </div>
          ))}
        </div>
      )}

      <SectionTitle>{t("buildNew")}</SectionTitle>
      {selectedProvince == null ? (
        <Empty text={t("selectProvinceFirst")} />
      ) : (
        <>
          <div className="mb-1 flex items-center justify-between text-[10px] text-muted">
            <span>{lang === "fa" ? `استان ${num(selectedProvince.id, lang)}` : `Province ${selectedProvince.id}`} · {lang === "fa" ? TERRAIN_FA[selectedProvince.terrain] : selectedProvince.terrain}</span>
            <span className="num">{t("treasury")}: <Money usd={e.treasury} symbol={player.currency.code} /></span>
          </div>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {buildableHere(player, selectedProvince)
              .filter((b) => b.category !== "infrastructure" || b.outputs.length >= 0)
              .slice(0, 26)
              .map((b) => {
                const check = canBuild(player, b.id, selectedProvince);
                return (
                  <button
                    key={b.id}
                    disabled={!check.ok}
                    title={check.reasonFa ?? b.descFa}
                    onClick={() => { onBuild(b.id, selectedProvince.id); refresh(); }}
                    className="flex w-full items-start justify-between gap-2 rounded border border-line bg-panel2/40 px-2 py-1 text-right hover:border-gold-dim disabled:opacity-40"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11px]">{lang === "fa" ? b.nameFa : b.name}</div>
                      <div className="truncate text-[10px] text-muted">{check.ok ? b.descFa : check.reasonFa}</div>
                    </div>
                    <div className="shrink-0 text-left">
                      <div className="num text-[10px] text-gold"><Money usd={b.cost} symbol="" /></div>
                      <div className="num text-[9px] text-muted">{b.buildDays} {t("days")}</div>
                    </div>
                  </button>
                );
              })}
          </div>
        </>
      )}
    </div>
  );
}

function qolColor(v: number) {
  if (v > 0.7) return "#8fd18f";
  if (v > 0.5) return "#e0c14a";
  if (v > 0.3) return "#e09a4a";
  return "#e07070";
}

export function Slider({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const { lang } = useT();
  return (
    <label className="block">
      <div className="flex justify-between text-[11px]">
        <span className="text-muted">{label}</span>
        <span className="num">{pct(value, lang)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={0.005}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#d9b166]"
      />
    </label>
  );
}
