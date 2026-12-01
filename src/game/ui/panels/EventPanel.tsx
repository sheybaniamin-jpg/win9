"use client";

import type { CountryState, WorldState } from "../../state/types";
import { useT, num } from "../../i18n";
import { EVENTS } from "../../data/events";
import { chooseEventOption } from "../../simulation/events";
import { Empty } from "../Widgets";

export function EventPanel({ world, player, refresh }: { world: WorldState; player: CountryState; refresh: () => void }) {
  const { t, lang } = useT();
  const active = world.events.filter((e) => e.country === player.iso3 || e.country === null);

  return (
    <div className="space-y-2">
      {active.length === 0 && <Empty text={t("noEvents")} />}
      {active.map((ec) => {
        const def = EVENTS.find((e) => e.id === ec.eventId);
        if (!def) return null;
        return (
          <div key={ec.id} className="rounded-lg border border-line bg-panel2/60 p-2.5">
            <div className="mb-1 text-[13px] text-gold">{def.titleFa}</div>
            <div className="mb-2 text-[11px] leading-relaxed text-muted">{def.bodyFa}</div>
            <div className="space-y-1">
              {def.options.map((opt) => (
                <button
                  key={opt.id}
                  className="w-full rounded border border-line bg-panel px-2 py-1 text-right text-[11px] hover:border-gold-dim disabled:opacity-40"
                  onClick={() => { chooseEventOption(world, ec.eventId, opt.id); refresh(); }}
                >
                  <div className="flex justify-between gap-2">
                    <span>{opt.labelFa}</span>
                    {opt.cost != null && opt.cost > 0 && <span className="num shrink-0 text-gold">{num(opt.cost / 1e6, lang, 1)}M$</span>}
                  </div>
                  <div className="text-[10px] text-muted">{opt.descFa}</div>
                </button>
              ))}
            </div>
          </div>
        );
      })}

      <div className="mt-3">
        <div className="mb-1 text-[11px] text-muted">{t("eventHistory")}</div>
        <div className="max-h-40 space-y-0.5 overflow-y-auto">
          {world.eventHistory.length === 0 ? <Empty text={t("noData")} /> : world.eventHistory.map((h, i) => (
            <div key={i} className="flex justify-between rounded bg-panel2/40 px-1.5 py-0.5 text-[10px]">
              <span className="truncate">{h.titleFa}</span>
              <span className="shrink-0 text-muted">{h.choiceFa}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
