"use client";

import { useState } from "react";
import type { CountryState, WorldState } from "../../state/types";
import { useT, num } from "../../i18n";
import { Bar, Empty, N, SectionTitle, Stat, Money } from "../Widgets";
import { UNIT_TYPES, UNIT_BY_ID } from "../../data/military";
import { canRaise, raiseUnit, manpowerReport } from "../../simulation/military";

export function MilitaryPanel({ world, player, selectedProvince, onChange }: {
  world: WorldState;
  player: CountryState;
  selectedProvince: number | null;
  onChange: () => void;
}) {
  const { t, lang } = useT();
  const [tab, setTab] = useState<"army" | "recruit" | "battles">("army");
  const report = manpowerReport(player);
  const units = Object.values(player.military.units);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("manpower")} value={<N v={player.military.manpower} />} hint={t("manpowerHint")} />
        <Stat label={t("maxManpower")} value={<N v={player.military.maxManpower} />} />
        <Stat label={t("divisions")} value={<N v={units.filter((u) => UNIT_BY_ID[u.type]?.holdsGround).length} />} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("equipment")} value={<><N v={player.military.equipment} />%</>} />
        <Stat label={t("mobilisation")} value={<><N v={player.military.mobilization * 100} />%</>} />
        <Stat label={t("supplyEfficiency")} value={<><N v={player.military.supplyEfficiency * 100} />%</>} />
      </div>
      <div className="flex gap-1">
        <button className={`tab ${tab === "army" ? "active" : ""}`} onClick={() => setTab("army")}>{t("army")}</button>
        <button className={`tab ${tab === "recruit" ? "active" : ""}`} onClick={() => setTab("recruit")}>{t("recruit")}</button>
        <button className={`tab ${tab === "battles" ? "active" : ""}`} onClick={() => setTab("battles")}>{t("battles")}</button>
      </div>

      {tab === "army" && (
        <div className="max-h-[52vh] space-y-1 overflow-y-auto">
          {units.length === 0 ? <Empty text={t("noUnits")} /> : units.map((u) => {
            const def = UNIT_BY_ID[u.type];
            const prov = world.provinces[u.province];
            return (
              <div key={u.id} className="rounded border border-line bg-panel2/50 px-2 py-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="truncate font-medium">{u.name}</span>
                  <span className="chip !px-1 !py-0 !text-[9px]">{lang === "fa" ? def?.nameFa : def?.name}</span>
                </div>
                <div className="mt-0.5 grid grid-cols-2 gap-x-2 text-[10px] text-muted">
                  <span>{t("men")}: <span className="num text-parchment">{num(u.men, lang)}</span></span>
                  <span>{t("province")}: <span className="num text-parchment">{num(u.province, lang)}</span></span>
                  <span>{t("organisation")}: <span className="num text-parchment">{num(u.organisation * 100, lang)}%</span></span>
                  <span>{t("morale")}: <span className="num text-parchment">{num(u.morale * 100, lang)}%</span></span>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <Bar value={u.organisation} color="#4f8fc9" />
                  <Bar value={u.supplies} color="#d9b166" />
                </div>
                {u.path.length > 0 && <div className="mt-0.5 text-[10px] text-blue-300">{t("moving")} → {num(u.path[u.path.length - 1], lang)}</div>}
              </div>
            );
          })}
        </div>
      )}

      {tab === "recruit" && (
        <div className="max-h-[52vh] space-y-1 overflow-y-auto">
          {selectedProvince == null && <div className="rounded border border-yellow-900/50 bg-yellow-950/20 px-2 py-1 text-[11px] text-yellow-300">{t("selectProvinceFirst")}</div>}
          {UNIT_TYPES.map((ut) => {
            const check = canRaise(player, ut);
            return (
              <div key={ut.id} className="rounded border border-line bg-panel2/50 px-2 py-1">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium">{lang === "fa" ? ut.nameFa : ut.name}</div>
                    <div className="text-[10px] text-muted">
                      {num(ut.manpower, lang)} {t("men")} · <Money usd={ut.cost} /> · {num(ut.trainDays, lang)} {t("days")}
                    </div>
                  </div>
                  <button
                    className="btn btn-primary !px-2 !py-0.5 !text-[11px]"
                    disabled={!check.ok || selectedProvince == null}
                    title={check.reasonFa}
                    onClick={() => { if (selectedProvince != null) { raiseUnit(player, ut, selectedProvince); onChange(); } }}
                  >
                    {t("raise")}
                  </button>
                </div>
                <div className="mt-0.5 text-[10px] text-muted">{lang === "fa" ? ut.descFa : ""}</div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "battles" && (
        <div className="max-h-[52vh] space-y-1 overflow-y-auto">
          {player.military.battles.length === 0 ? <Empty text={t("noBattles")} /> : player.military.battles.slice(0, 30).map((b) => (
            <div key={b.id} className="rounded border border-line bg-panel2/50 px-2 py-1 text-[11px]">
              <div className="flex justify-between">
                <span>{b.summaryFa}</span>
                <span className={b.result === "attacker" ? "text-red-300" : b.result === "defender" ? "text-blue-300" : "text-muted"}>
                  {b.result === "attacker" ? t("attackerWon") : b.result === "defender" ? t("defenderWon") : t("ongoing")}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-muted">
                {t("losses")}: <span className="num">{num(b.lossesA, lang)}</span> / <span className="num">{num(b.lossesD, lang)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <SectionTitle>{t("casualties")}</SectionTitle>
      <div className="flex justify-between text-[11px]">
        <span className="text-muted">{t("totalCasualties")}</span>
        <span className="num"><N v={player.military.casualties} /></span>
      </div>
    </div>
  );
}
