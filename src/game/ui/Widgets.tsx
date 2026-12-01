"use client";

import type { ReactNode } from "react";
import { useT, num, money, pct } from "../i18n";

export function Panel({ title, children, actions, className = "" }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={`panel fade-in ${className}`}>
      {title && (
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <div className="text-[13px] font-medium text-gold">{title}</div>
          {actions}
        </div>
      )}
      <div className="p-3">{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-line bg-panel2/60 px-2.5 py-2" title={hint}>
      <div className="text-[10px] text-muted">{label}</div>
      <div className={`num text-[15px] font-medium ${accent ?? "text-parchment"}`}>{value}</div>
    </div>
  );
}

export function Bar({ value, max = 1, color = "#4f8fc9", label }: { value: number; max?: number; color?: string; label?: string }) {
  const p = Math.max(0, Math.min(1, value / (max || 1)));
  return (
    <div className="w-full">
      {label && <div className="mb-0.5 flex justify-between text-[10px] text-muted"><span>{label}</span><span className="num">{Math.round(p * 100)}%</span></div>}
      <div className="bar">
        <span style={{ width: `${p * 100}%`, background: color }} />
      </div>
    </div>
  );
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5 text-[12px]" title={hint}>
      <span className="text-muted">{label}</span>
      <span className="num font-medium">{children}</span>
    </div>
  );
}

export function Spark({ data, color = "#6fd18f", height = 28 }: { data: number[]; color?: string; height?: number }) {
  if (!data || data.length < 2) return <div style={{ height }} className="rounded bg-panel2" />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 100;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${height - ((v - min) / range) * (height - 4) - 2}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" style={{ width: "100%", height }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Chip({ children, color = "#2a3a49", text }: { children: ReactNode; color?: string; text?: string }) {
  return (
    <span className="chip" style={{ borderColor: color, color: text ?? "#c9d5e0" }}>
      {children}
    </span>
  );
}

export function Flag({ iso2, size = 16 }: { iso2: string; size?: number }) {
  const code = (iso2 || "").toLowerCase();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/flags/${code}.svg`}
      alt=""
      width={size}
      height={Math.round(size * 0.75)}
      style={{ width: size, height: Math.round(size * 0.75), objectFit: "cover", borderRadius: 2, border: "1px solid rgba(255,255,255,0.12)" }}
    />
  );
}

export function Money({ usd, symbol = "$" }: { usd: number; symbol?: string }) {
  const { lang } = useT();
  return <span className="num">{money(usd, lang, symbol)}</span>;
}

export function N({ v, d = 0 }: { v: number; d?: number }) {
  const { lang } = useT();
  return <span className="num">{num(v, lang, d)}</span>;
}

export function P({ v, d = 1 }: { v: number; d?: number }) {
  const { lang } = useT();
  return <span className="num">{pct(v, lang, d)}</span>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <div className="mb-1.5 mt-3 border-b border-line pb-1 text-[11px] uppercase tracking-wide text-muted">{children}</div>;
}

export function Empty({ text }: { text: string }) {
  return <div className="py-6 text-center text-[12px] text-muted">{text}</div>;
}

export function Modal({ title, children, onClose, wide }: { title: ReactNode; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center bg-black/65 p-4" onClick={onClose}>
      <div
        className={`panel fade-in max-h-[86vh] w-full overflow-hidden ${wide ? "max-w-4xl" : "max-w-lg"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <div className="text-[13px] font-medium text-gold">{title}</div>
          <button className="btn" onClick={onClose}>✕</button>
        </div>
        <div className="max-h-[78vh] overflow-y-auto p-3">{children}</div>
      </div>
    </div>
  );
}
