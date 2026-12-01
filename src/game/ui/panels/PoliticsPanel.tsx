"use client";

import type { CountryState, WorldState } from "../../state/types";
import { useT, num, pct } from "../../i18n";
import { Bar, Empty, N, P, Row, SectionTitle, Stat } from "../Widgets";
import { GOVERNMENT_BY_ID, IDEOLOGY_BY_ID, LAWS_BY_CATEGORY } from "../../data/governments";
import { PORTFOLIOS, type PortfolioId } from "../../data/names";
import { cultureLabel, replaceMinister } from "../../simulation/politics";

export function PoliticsPanel({ world, player, onChange, onLaw, refresh }: {
  world: WorldState;
  player: CountryState;
  onChange: () => void;
  onLaw: (law: string) => void;
  refresh: () => void;
}) {
  const { t, lang } = useT();
  const p = player.politics;
  const gov = GOVERNMENT_BY_ID[p.government];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("stability")} value={<><N v={p.stability} />%</>} accent={p.stability > 55 ? "text-green-400" : "text-yellow-400"} />
        <Stat label={t("legitimacy")} value={<><N v={p.legitimacy} />%</>} />
        <Stat label={t("approval")} value={<><N v={p.approval * 100} />%</>} />
      </div>
      <div className="space-y-1.5">
        <Bar label={t("unrest")} value={p.unrest} color="#e07070" />
        <Bar label={t("warExhaustion")} value={p.warExhaustion} color="#c98f4f" />
      </div>

      <div className="rounded-lg border border-line bg-panel2/60 p-2 text-[12px]">
        <div className="flex items-center justify-between">
          <span className="text-gold">{lang === "fa" ? gov?.nameFa : gov?.name}</span>
          <span className="chip">{lang === "fa" ? gov?.nameFa : gov?.name}</span>
        </div>
        <div className="mt-1 text-[11px] text-muted">{lang === "fa" ? gov?.descFa : ""}</div>
      </div>

      {p.electionIn > 0 && (
        <Row label={t("nextElection")}><N v={p.electionIn} /> {t("days")}</Row>
      )}

      <SectionTitle>{t("parties")}</SectionTitle>
      <div className="space-y-1">
        {[...p.parties].sort((a, b) => b.support - a.support).map((party) => {
          const ide = IDEOLOGY_BY_ID[party.ideology];
          return (
            <div key={party.ideology} className="flex items-center gap-2 text-[11px]">
              <span className="w-24 truncate" style={{ color: ide?.color }}>{lang === "fa" ? ide?.nameFa : ide?.name}</span>
              <div className="flex-1"><Bar value={party.support} color={ide?.color} /></div>
              <span className="num w-10 text-left">{num(party.support * 100, lang, 1)}%</span>
              <span className="num w-8 text-left text-muted">{num(party.seats, lang)}</span>
            </div>
          );
        })}
      </div>

      <SectionTitle>
        {t("cabinet")}
        <span className="ms-2 text-[10px] text-muted">({t("nativeOnly")})</span>
      </SectionTitle>
      <div className="space-y-1">
        {p.ministers.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded border border-line bg-panel2/40 px-2 py-1 text-[11px]">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-medium">{m.name}</span>
                <span className="chip !px-1 !py-0 !text-[10px]">{portfolioLabel(m.portfolio, lang)}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted">
                <span>{cultureLabel(m.culture, lang)}</span>
                <span>·</span>
                <span>{t("age")} {num(m.age, lang)}</span>
                <span>·</span>
                <span>{t("competence")} {num(m.competence * 100, lang)}%</span>
                <span>·</span>
                <span>{t("corruption")} {num(m.corruption * 100, lang)}%</span>
              </div>
            </div>
            <button className="btn !px-1.5 !py-0.5 !text-[10px]" onClick={() => { replaceMinister(player, m.id); refresh(); }}>
              {t("replace")}
            </button>
          </div>
        ))}
      </div>

      <SectionTitle>{t("laws")}</SectionTitle>
      <div className="space-y-1">
        {(Object.keys(LAWS_BY_CATEGORY) as string[]).map((cat) => {
          const laws = LAWS_BY_CATEGORY[cat];
          const current = laws.find((l) => p.laws.includes(l.id)) ?? laws[0];
          return (
            <div key={cat} className="rounded border border-line bg-panel2/40 px-2 py-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted">{t(("lawCategory_" + cat) as never)}</span>
                <div className="flex flex-wrap justify-end gap-1">
                  {laws.map((l) => (
                    <button
                      key={l.id}
                      className={`tab !px-1.5 !py-0 !text-[10px] ${current.id === l.id ? "active" : ""}`}
                      onClick={() => onLaw(l.id)}
                      title={l.effectsFa}
                    >
                      {lang === "fa" ? l.nameFa : l.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded border border-line bg-panel2/40 p-2">
        <div className="mb-1 text-[11px] text-muted">{t("cultures")}</div>
        <div className="space-y-0.5">
          {player.cultures
            .slice()
            .sort((a, b) => b.share - a.share)
            .slice(0, 8)
            .map((c) => (
              <div key={c.culture} className="flex items-center gap-2 text-[11px]">
                <span className="w-24 truncate">{cultureLabel(c.culture, lang)}</span>
                <div className="flex-1"><Bar value={c.share} color="#4fa88b" /></div>
                <span className="num w-10 text-left">{num(c.share * 100, lang, 1)}%</span>
                <span className="num w-12 text-left" style={{ color: c.integration < 0.5 ? "#e07070" : "#8fd18f" }} title={t("integration")}>
                  {num(c.integration * 100, lang)}
                </span>
              </div>
            ))}
        </div>
      </div>

      {p.crises.length > 0 && (
        <>
          <SectionTitle>{t("crises")}</SectionTitle>
          <div className="space-y-1">
            {p.crises.map((c) => (
              <div key={c.id} className="rounded border border-red-900/60 bg-red-950/30 px-2 py-1 text-[11px]">
                {c.titleFa} <span className="text-muted">({num(c.days, lang)} {t("days")})</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function portfolioLabel(id: PortfolioId, lang: "fa" | "en"): string {
  const p = PORTFOLIOS.find((x) => x.id === id);
  return (lang === "fa" ? p?.nameFa : p?.name) ?? id;
}

function ideologyLabel(id: string, lang: "fa" | "en"): string {
  const i = IDEOLOGY_BY_ID[id as keyof typeof IDEOLOGY_BY_ID];
  return (lang === "fa" ? i?.nameFa : i?.name) ?? id;
}
