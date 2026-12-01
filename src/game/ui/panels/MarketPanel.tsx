"use client";

/**
 * The World Market panel — the first of the requested features:
 * every good shown with its **average world price**, its weekly change, world
 * supply and demand, and next to it the player's own domestic price and the
 * gap ("+18% above the world ⇒ export it").
 */

import { useState } from "react";
import type { CountryState, WorldState } from "../../state/types";
import { useT, num, pct } from "../../i18n";
import { GOODS, GOOD_CATEGORY_FA, GOOD_CATEGORY_EN, type GoodCategory } from "../../data/goods";
import { Spark, Empty } from "../Widgets";
import { tradeOpportunities } from "../../simulation/market";

export function MarketPanel({ world, player }: { world: WorldState; player: CountryState }) {
  const { t, lang } = useT();
  const [selected, setSelected] = useState<string>("grain");
  const [category, setCategory] = useState<GoodCategory | "all">("all");
  const { exportable, importable } = tradeOpportunities(player, world);
  const good = GOODS.find((g) => g.id === selected) ?? GOODS[0];
  const entry = world.worldMarket[good.id];
  const local = player.economy.goods[good.id];
  const gap = local && entry ? local.priceUsd / Math.max(entry.price, 1e-9) - 1 : 0;
  const change = entry ? entry.price / Math.max(entry.priceYesterday, 1e-9) - 1 : 0;

  const list = GOODS.filter((g) => category === "all" || g.category === category);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        <button className={`tab !px-2 !py-0.5 ${category === "all" ? "active" : ""}`} onClick={() => setCategory("all")}>
          {t("all")}
        </button>
        {(Object.keys(GOOD_CATEGORY_FA) as GoodCategory[]).map((c) => (
          <button key={c} className={`tab !px-2 !py-0.5 ${category === c ? "active" : ""}`} onClick={() => setCategory(c)}>
            {lang === "fa" ? GOOD_CATEGORY_FA[c] : GOOD_CATEGORY_EN[c]}
          </button>
        ))}
      </div>

      <div className="max-h-64 overflow-y-auto rounded border border-line">
        <table className="data">
          <thead>
            <tr>
              <th>{lang === "fa" ? "کالا" : "Good"}</th>
              <th>{t("worldPrice")}</th>
              <th>{t("weeklyChange")}</th>
              <th>{t("localPrice")}</th>
              <th>{t("domesticVsWorld")}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((g) => {
              const we = world.worldMarket[g.id];
              const lg = player.economy.goods[g.id];
              const ch = we ? we.price / Math.max(we.priceYesterday, 1e-9) - 1 : 0;
              const gp = lg && we ? lg.priceUsd / Math.max(we.price, 1e-9) - 1 : 0;
              return (
                <tr
                  key={g.id}
                  onClick={() => setSelected(g.id)}
                  style={{ cursor: "pointer", background: selected === g.id ? "rgba(217,177,102,0.12)" : undefined }}
                >
                  <td>
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: g.color }} />{" "}
                    {lang === "fa" ? g.nameFa : g.name}
                    <span className="text-muted"> / {lang === "fa" ? g.unitFa : g.unit}</span>
                  </td>
                  <td className="num">{num(we?.price ?? g.worldPrice, lang, (we?.price ?? 0) > 100 ? 0 : 2)} $</td>
                  <td className="num" style={{ color: ch > 0.01 ? "#e07070" : ch < -0.01 ? "#8fd18f" : undefined }}>
                    {pct(ch, lang, 1)}
                  </td>
                  <td className="num">{num(lg?.price ?? 0, lang, (lg?.price ?? 0) > 100 ? 0 : 2)} {player.currency.code}</td>
                  <td className="num" style={{ color: Math.abs(gp) > 0.15 ? "#e0c14a" : "#8b9aa8" }}>
                    {pct(gp, lang, 1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ---- detail of the selected good ---- */}
      <div className="rounded-lg border border-line bg-panel2/60 p-2.5">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[12px] text-gold">{lang === "fa" ? good.nameFa : good.name}</span>
          <span className="num text-[12px]">{num(entry?.price ?? 0, lang, 2)} $ / {lang === "fa" ? good.unitFa : good.unit}</span>
        </div>
        <Spark data={entry?.history ?? []} color="#d9b166" height={46} />
        <div className="mt-1 grid grid-cols-3 gap-2 text-[11px]">
          <div>
            <div className="text-muted">{t("supply")}</div>
            <div className="num">{num(entry?.supply ?? 0, lang, 0)}</div>
          </div>
          <div>
            <div className="text-muted">{t("demand")}</div>
            <div className="num">{num(entry?.demand ?? 0, lang, 0)}</div>
          </div>
          <div>
            <div className="text-muted">{t("deviation")}</div>
            <div className="num" style={{ color: Math.abs(entry?.deviation ?? 0) > 0.15 ? "#e0c14a" : undefined }}>
              {pct(entry?.deviation ?? 0, lang, 1)}
            </div>
          </div>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-2 text-[10px] text-muted">
          <div>کشش تقاضا: <span className="num">{num(good.demandElasticity, lang, 2)}</span></div>
          <div>کشش عرضه: <span className="num">{num(good.supplyElasticity, lang, 2)}</span></div>
        </div>
        {gap > 0.12 && (
          <div className="mt-1.5 rounded border border-gold-dim/40 bg-gold/10 px-2 py-1 text-[11px] text-gold">
            {t("tradeOpportunity")}: قیمت داخلی {pct(gap, lang, 0)} بالاتر از جهان — صادرات سودآور است.
          </div>
        )}
        {gap < -0.12 && (
          <div className="mt-1.5 rounded border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-[11px] text-blue-300">
            {t("tradeOpportunity")}: قیمت داخلی {pct(-gap, lang, 0)} پایین‌تر از جهان — واردات صرفه دارد.
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="mb-1 text-[11px] text-muted">{t("exportable")}</div>
          {exportable.length === 0 ? <Empty text={t("noData")} /> : (
            <div className="space-y-0.5">
              {exportable.slice(0, 6).map((x) => (
                <div key={x.good} className="flex justify-between rounded bg-panel2/50 px-1.5 py-0.5 text-[11px]">
                  <span>{lang === "fa" ? GOODS.find((g) => g.id === x.good)?.nameFa : x.good}</span>
                  <span className="num text-green-400">{num(x.qty, lang, 1)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="mb-1 text-[11px] text-muted">{t("importable")}</div>
          {importable.length === 0 ? <Empty text={t("noData")} /> : (
            <div className="space-y-0.5">
              {importable.slice(0, 6).map((x) => (
                <div key={x.good} className="flex justify-between rounded bg-panel2/50 px-1.5 py-0.5 text-[11px]">
                  <span>{lang === "fa" ? GOODS.find((g) => g.id === x.good)?.nameFa : x.good}</span>
                  <span className="num text-red-300">{num(x.qty, lang, 1)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
