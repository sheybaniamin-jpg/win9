"use client";

import { useCallback, useEffect, useState } from "react";
import type { CountryData, ProvinceData, WorldState } from "../game/state/types";
import { loadWorldData } from "../game/data/loader";
import { buildWorld } from "../game/simulation/world";
import { GameShell, SAVE_PREFIX } from "../game/ui/GameShell";
import { useT, num } from "../game/i18n";
import { Flag } from "../game/ui/Widgets";

type Screen = "menu" | "newgame" | "loading" | "game";

export default function Page() {
  const { t, lang } = useT();
  const [screen, setScreen] = useState<Screen>("menu");
  const [world, setWorldState] = useState<WorldState | null>(null);
  const [dataset, setDataset] = useState<{ countries: CountryData[]; provinces: ProvinceData[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState("");

  // preload the dataset while the player reads the menu
  useEffect(() => {
    loadWorldData()
      .then((d) => setDataset(d))
      .catch((e) => setError(String(e)));
  }, []);

  const startGame = useCallback(
    async (iso3: string, mode: "historical" | "sandbox") => {
      setScreen("loading");
      setProgress(t("generating"));
      try {
        const data = dataset ?? (await loadWorldData());
        setDataset(data);
        // let the browser paint the loading screen before the heavy build
        await new Promise((r) => setTimeout(r, 30));
        const w = buildWorld(data, mode === "historical" ? 1936 : 2026, mode, iso3);
        w.speed = 1;
        setWorldState(w);
        setScreen("game");
      } catch (e) {
        setError(String(e));
        setScreen("menu");
      }
    },
    [dataset, t],
  );

  const loadSave = useCallback(() => {
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + "slot1");
      if (!raw) return;
      const w = JSON.parse(raw) as WorldState;
      setWorldState(w);
      setScreen("game");
    } catch {
      setError(t("loadFailed"));
    }
  }, [t]);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="text-red-400">{t("errorOccurred")}</div>
        <pre className="max-w-xl overflow-auto rounded bg-black/50 p-3 text-[11px] text-muted">{error}</pre>
        <button className="btn" onClick={() => location.reload()}>{t("retry")}</button>
      </div>
    );
  }

  if (screen === "loading") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold border-t-transparent" />
        <div className="text-[13px] text-muted">{progress}</div>
      </div>
    );
  }

  if (screen === "game" && world) {
    return (
      <GameShell
        world={world}
        provinces={dataset?.provinces ?? []}
        countries={dataset?.countries ?? []}
        onExit={() => setScreen("menu")}
        onLoad={(w) => setWorldState(w)}
      />
    );
  }

  if (screen === "newgame") {
    return <NewGame countries={dataset?.countries ?? []} onPick={startGame} onBack={() => setScreen("menu")} />;
  }

  return (
    <div className="relative flex h-full flex-col items-center justify-center overflow-hidden">
      <Backdrop />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center gap-5 px-6">
        <div className="text-center">
          <h1 className="text-[30px] font-bold leading-tight text-gold" style={{ textShadow: "0 2px 18px rgba(217,177,102,0.35)" }}>
            {t("gameTitle")}
          </h1>
          <p className="mt-1 text-[12px] text-muted">{t("gameSubtitle")}</p>
        </div>

        <div className="flex w-full flex-col gap-2">
          <button className="btn btn-primary !py-2.5 !text-[14px]" onClick={() => setScreen("newgame")} disabled={!dataset}>
            {t("newGame")}
          </button>
          <button className="btn !py-2.5 !text-[14px]" onClick={loadSave}>
            {t("continue")}
          </button>
          <button className="btn !py-2 !text-[13px]" onClick={() => document.getElementById("help-box")?.classList.toggle("hidden")}>
            {t("help")}
          </button>
        </div>

        <div id="help-box" className="panel hidden w-full p-3 text-[11px] leading-5 text-muted">
          <div className="mb-1 text-[12px] text-gold">{t("howToPlay")}</div>
          <ul className="list-inside list-disc space-y-0.5">
            <li>{t("helpZoom")}</li>
            <li>{t("helpSelect")}</li>
            <li>{t("helpPanels")}</li>
            <li>{t("helpSpeed")}</li>
          </ul>
        </div>

        {!dataset && <div className="text-[11px] text-muted">{t("loadingData")}</div>}
        <div className="text-[10px] text-muted/60">{t("credit")}</div>
      </div>
    </div>
  );
}

function Backdrop() {
  return (
    <div
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(1200px 600px at 50% 0%, #12314a 0%, #0a1622 45%, #060b12 100%)",
      }}
    >
      <svg viewBox="0 0 1200 600" className="h-full w-full opacity-[0.16]" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="#d9b166" strokeWidth="1">
          {Array.from({ length: 22 }).map((_, i) => (
            <ellipse key={i} cx={600} cy={420} rx={90 + i * 26} ry={26 + i * 9} />
          ))}
        </g>
        <circle cx="600" cy="420" r="26" fill="#d9b166" opacity="0.35" />
      </svg>
    </div>
  );
}

function NewGame({ countries, onPick, onBack }: {
  countries: CountryData[];
  onPick: (iso3: string, mode: "historical" | "sandbox") => void;
  onBack: () => void;
}) {
  const { t, lang } = useT();
  const [mode, setMode] = useState<"historical" | "sandbox">("sandbox");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string>("IRN");

  const list = countries
    .filter((c) => c.unMember || c.iso3 === "TWN")
    .filter((c) => !query || c.name.toLowerCase().includes(query.toLowerCase()) || c.nameFa.includes(query) || c.iso3.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.pop - a.pop);

  const sel = countries.find((c) => c.iso3 === selected);

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] text-gold">{t("newGame")}</h2>
        <button className="btn" onClick={onBack}>{t("back")}</button>
      </div>

      <div className="flex gap-2">
        <button className={`tab ${mode === "historical" ? "active" : ""}`} onClick={() => setMode("historical")}>
          {t("modeHistorical")}
        </button>
        <button className={`tab ${mode === "sandbox" ? "active" : ""}`} onClick={() => setMode("sandbox")}>
          {t("modeSandbox")}
        </button>
        <span className="self-center text-[11px] text-muted">
          {mode === "historical" ? t("modeHistoricalHint") : t("modeSandboxHint")}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="panel flex min-w-0 flex-1 flex-col p-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchCountry")}
            className="mb-2 w-full rounded border border-line bg-panel2 px-2 py-1 text-[12px] outline-none focus:border-gold-dim"
          />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {list.map((c) => (
              <button
                key={c.iso3}
                onClick={() => setSelected(c.iso3)}
                className={`flex w-full items-center gap-2 rounded px-2 py-1 text-right text-[12px] hover:bg-white/5 ${selected === c.iso3 ? "bg-gold/10 text-gold" : ""}`}
              >
                <Flag iso2={c.iso2} size={18} />
                <span className="flex-1 truncate">{lang === "fa" ? c.nameFa : c.name}</span>
                <span className="num text-[10px] text-muted">{num(c.pop / 1e6, lang, 1)}M</span>
              </button>
            ))}
          </div>
        </div>

        <div className="panel w-72 p-3">
          {sel ? (
            <>
              <div className="flex items-center gap-2">
                <Flag iso2={sel.iso2} size={32} />
                <div>
                  <div className="text-[14px] text-gold">{lang === "fa" ? sel.nameFa : sel.name}</div>
                  <div className="text-[10px] text-muted">{sel.official}</div>
                </div>
              </div>
              <div className="mt-3 space-y-1 text-[11px]">
                <Row label={t("population")} value={`${num(sel.pop, lang)}`} />
                <Row label={t("capital")} value={sel.capital} />
                <Row label={t("region")} value={sel.subregion} />
                <Row label={t("currency")} value={sel.currency} />
                <Row label={t("area")} value={`${num(sel.area, lang)} km²`} />
              </div>
              <button className="btn btn-primary mt-4 w-full !py-2" onClick={() => onPick(sel.iso3, mode)}>
                {t("startGame")}
              </button>
            </>
          ) : (
            <div className="text-[12px] text-muted">{t("pickCountry")}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-line/60 py-0.5">
      <span className="text-muted">{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}
