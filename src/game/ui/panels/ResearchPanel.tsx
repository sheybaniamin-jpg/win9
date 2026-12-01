"use client";

import type { CountryState } from "../../state/types";
import { useT, num } from "../../i18n";
import { Bar, Empty, N, SectionTitle, Stat } from "../Widgets";
import { TECHS, TECH_CATEGORY_FA, TECH_CATEGORY_EN, type TechCategory } from "../../data/techs";
import { availableTechs, daysRemaining, startResearch } from "../../simulation/research";

export function ResearchPanel({ player, onChange }: { player: CountryState; onChange: () => void }) {
  const { t, lang } = useT();
  const r = player.research;
  const current = r.current ? TECHS.find((x) => x.id === r.current) : null;
  const avail = availableTechs(player);
  const remaining = daysRemaining(player);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("researchOutput")} value={<><N v={r.output} d={1} /> / {t("days")}</>} />
        <Stat label={t("completed")} value={<N v={r.completed.length} />} />
        <Stat label={t("techEra")} value={<N v={Math.max(1, Math.ceil(r.completed.length / 8))} />} />
      </div>

      <div className="rounded-lg border border-line bg-panel2/60 p-2.5">
        <div className="mb-1 text-[12px] text-gold">{t("currentResearch")}</div>
        {current ? (
          <>
            <div className="flex justify-between text-[12px]">
              <span>{lang === "fa" ? current.nameFa : current.name}</span>
              <span className="num text-muted">{remaining != null ? `${num(remaining, lang)} ${t("days")}` : ""}</span>
            </div>
            <Bar value={r.progress} color="#4f8fc9" />
            <div className="mt-1 text-[11px] text-muted">{current.effectsFa}</div>
          </>
        ) : (
          <Empty text={t("noResearch")} />
        )}
      </div>

      <SectionTitle>{t("availableTechs")}</SectionTitle>
      {(Object.keys(TECH_CATEGORY_FA) as TechCategory[]).map((category) => {
        const list = avail.filter((x) => x.category === category).slice(0, 6);
        if (!list.length) return null;
        return (
          <div key={category}>
            <div className="mb-1 text-[11px] text-muted">{lang === "fa" ? TECH_CATEGORY_FA[category] : TECH_CATEGORY_EN[category]}</div>
            <div className="space-y-1">
              {list.map((tech) => (
                <button
                  key={tech.id}
                  className="flex w-full items-start gap-2 rounded border border-line bg-panel2/40 px-2 py-1 text-right hover:border-gold-dim disabled:opacity-50"
                  disabled={!!r.current}
                  onClick={() => { startResearch(player, tech.id); onChange(); }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="font-medium">{lang === "fa" ? tech.nameFa : tech.name}</span>
                      <span className="chip !px-1 !py-0 !text-[9px]">{num(tech.year, lang)}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-muted">{lang === "fa" ? tech.effectsFa : tech.name}</div>
                  </div>
                  <span className="num shrink-0 text-[10px] text-gold">{num(tech.cost, lang)}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}

      <SectionTitle>{t("completed")}</SectionTitle>
      <div className="flex flex-wrap gap-1">
        {r.completed.length === 0 ? <Empty text={t("noData")} /> : r.completed.map((id) => {
          const tech = TECHS.find((x) => x.id === id);
          return <span key={id} className="chip">{lang === "fa" ? tech?.nameFa ?? id : tech?.name ?? id}</span>;
        })}
      </div>
    </div>
  );
}
