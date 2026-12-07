"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Info } from "lucide-react";
import { BANNERS, type BannerId, type GameId } from "@/lib/gacha";
import { RULES } from "@/lib/rules";
import type { CalculateResponse } from "@/app/api/calculate/route";
import CdfChart from "./CdfChart";

const GAMES: Record<
  GameId,
  {
    title: string;
    short: string;
    icon: string;
    banners: BannerId[];
    currency: string;
    ticket: string;
  }
> = {
  genshin: {
    title: "原神期望抽數計算",
    short: "原神",
    icon: "/game1.jpeg",
    banners: ["genshin-character", "genshin-weapon"],
    currency: "原石",
    ticket: "糾纏之緣",
  },
  hsr: {
    title: "星穹鐵道期望抽數計算",
    short: "星穹鐵道",
    icon: "/game2.jpeg",
    banners: ["hsr-character", "hsr-lightcone"],
    currency: "星瓊",
    ticket: "星軌專票",
  },
};

const PULL_COST = 160;

// ==========================================
// 小元件
// ==========================================

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`paper relative rounded-[var(--radius)] border border-[var(--line)] p-5 sm:p-6 ${className}`}>
      <span className="absolute left-6 top-0 h-[3px] w-10 rounded-b bg-[var(--gold)]" />
      {children}
    </section>
  );
}

function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-serif-tc flex items-center gap-2 text-lg font-bold text-[var(--ink)]">
        <span className="text-sm text-[var(--gold)]">✦</span>
        {children}
      </h2>
      {aside}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-xs font-bold tracking-wide text-[var(--muted)]">{label}</p>
      {children}
    </div>
  );
}

const inputClass =
  "h-10 w-full rounded-[calc(var(--radius)*0.6)] border border-[var(--line)] bg-[var(--paper-2)] px-3 text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold)]/30";

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex h-10 overflow-hidden rounded-[calc(var(--radius)*0.6)] border border-[var(--line)] bg-[var(--paper-2)]">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 cursor-pointer px-2 font-mono text-sm transition-colors ${
            o.value === value
              ? "bg-[var(--slate)] font-bold text-[var(--on-slate)]"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  min = 0,
  max,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={value}
      onChange={(e) => {
        const v = e.target.value === "" ? 0 : Math.floor(Number(e.target.value));
        if (Number.isNaN(v)) return;
        onChange(Math.max(min, max === undefined ? v : Math.min(max, v)));
      }}
      className={`${inputClass} font-mono`}
    />
  );
}

function Gauge({ value }: { value: number | null }) {
  const r = 58;
  const c = 2 * Math.PI * r;
  const v = value ?? 0;
  return (
    <svg viewBox="0 0 140 140" className="h-40 w-40">
      <circle cx={70} cy={70} r={r} fill="none" stroke="var(--line)" strokeWidth={10} />
      <circle
        cx={70}
        cy={70}
        r={r}
        fill="none"
        stroke={rateColor(v)}
        strokeWidth={10}
        strokeLinecap="round"
        strokeDasharray={`${c * v} ${c}`}
        transform="rotate(-90 70 70)"
        className="transition-[stroke-dasharray] duration-500"
      />
      <text x={70} y={74} textAnchor="middle" className="font-mono text-[26px] font-bold" fill={rateColor(v)}>
        {pct(value)}
      </text>
      <text x={70} y={96} textAnchor="middle" className="fill-[var(--muted)] text-[11px]">
        達成率
      </text>
    </svg>
  );
}

function pct(x: number | null | undefined, digits = 1) {
  if (x === null || x === undefined) return "-";
  const v = x * 100;
  if (v >= 99.95 && v < 100) return "99.9%";
  return `${v.toFixed(digits)}%`;
}

function rateColor(x: number) {
  if (x >= 0.9) return "var(--good)";
  if (x >= 0.5) return "var(--mid)";
  return "var(--bad)";
}

// ==========================================
// 主元件
// ==========================================

export default function Calculator({ game }: { game: GameId }) {
  const g = GAMES[game];
  const [tab, setTab] = useState<"calc" | "rules">("calc");
  const [bannerId, setBannerId] = useState<BannerId>(g.banners[0]);
  const [targetCount, setTargetCount] = useState(1);
  const [pity, setPity] = useState(0);
  const [fate, setFate] = useState(0);
  const [gems, setGems] = useState(16000);
  const [tickets, setTickets] = useState(30);

  const banner = BANNERS[bannerId];
  const budget = Math.floor(gems / PULL_COST) + tickets;

  const [data, setData] = useState<CalculateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ banner: bannerId, targetCount, pity, guaranteed: fate, budget }),
          signal: ctrl.signal,
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "計算失敗");
        setData(json);
        setError(null);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError((e as Error).message);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [bannerId, targetCount, pity, fate, budget]);

  function switchBanner(id: BannerId) {
    setBannerId(id);
    const b = BANNERS[id];
    setTargetCount((c) => Math.min(c, b.maxTarget));
    setPity((p) => Math.min(p, b.hardPity - 1));
    setFate((f) => Math.min(f, b.fateMax));
  }

  const p = (q: number) => data?.percentiles.find((x) => x.p === q)?.pulls ?? 0;
  const stale = !!data && data.banner.id !== bannerId;
  const worst = data?.worstCase ?? 1;

  return (
    <div className={`calc-theme theme-${game} relative min-h-full pb-16 text-[var(--ink)]`}>
      <Image src="/bg.jpg" alt="" fill priority sizes="100vw" className="fixed! -z-10 object-cover" />
      <div className="page-overlay fixed inset-0 -z-10" />

      {/* ===== 頂部：品牌 + 遊戲切換分頁 ===== */}
      <div className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--tab-bg)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 px-4 pt-3 sm:px-6">
          <Link
            href="/"
            className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">遊戲抽卡機率分析</span>
            <span className="sm:hidden">首頁</span>
          </Link>
          <nav className="flex gap-1" role="tablist" aria-label="切換遊戲">
            {(Object.keys(GAMES) as GameId[]).map((id) => {
              const item = GAMES[id];
              const active = id === game;
              return (
                <Link
                  key={id}
                  href={`/${id}`}
                  role="tab"
                  aria-selected={active}
                  className={`relative flex items-center gap-2 rounded-t-[calc(var(--radius)*0.7)] px-3 py-2.5 text-sm font-bold transition-colors sm:px-4 ${
                    active
                      ? "bg-[var(--paper)] text-[var(--ink)] shadow-[0_-4px_12px_-6px_rgb(30_50_80/0.25)]"
                      : "text-[var(--muted)] hover:bg-[var(--paper)]/60 hover:text-[var(--ink)]"
                  }`}
                >
                  <span className="relative block h-6 w-6 overflow-hidden rounded-md">
                    <Image src={item.icon} alt="" fill sizes="24px" className="object-cover" />
                  </span>
                  {item.short}
                  {active && <span className="hero-card absolute inset-x-2 bottom-0 h-[3px] rounded-t" />}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-7 sm:px-6">
        {/* ===== 標題 + 計算/規則 ===== */}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--gold)] shadow-md">
              <Image src={g.icon} alt="" fill sizes="56px" className="object-cover" />
            </span>
            <div>
              <h1 className="font-serif-tc text-2xl font-bold text-[var(--ink)] sm:text-3xl">{g.title}</h1>
              <p className="mt-0.5 text-sm text-[var(--muted)]">輸入想抽的目標和手上的資源，算出抽到的機率。</p>
            </div>
          </div>
          <nav className="flex rounded-full border border-[var(--line)] bg-[var(--paper)] p-1 shadow-sm">
            {(
              [
                ["calc", "計算"],
                ["rules", "抽卡規則"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`cursor-pointer rounded-full px-5 py-1.5 text-sm font-bold transition-colors ${
                  tab === k
                    ? "bg-[var(--slate)] text-[var(--on-slate)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        {tab === "rules" ? (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {g.banners.map((id) => {
              const b = BANNERS[id];
              return (
                <Panel key={id}>
                  <SectionTitle>{RULES[id].title}</SectionTitle>
                  <ul className="mt-4 space-y-3 leading-relaxed">
                    {RULES[id].lines.map((l) => (
                      <li key={l} className="flex gap-2">
                        <span className="text-[var(--accent)]">◆</span>
                        {l}
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-5 grid grid-cols-2 gap-2 text-sm">
                    {[
                      ["五星基礎機率", `${(b.baseRate * 100).toFixed(1)}%`],
                      ["軟保底開始", `第 ${b.softPity} 抽`],
                      ["軟保底每抽增加", `${Math.round(b.softPityStep * 100)}%`],
                      ["硬保底", `第 ${b.hardPity} 抽`],
                      ["未保底時取得目標", `${b.upRate * 100}%`],
                      ["保底機制", b.fateMax > 1 ? `命定值滿 ${b.fateMax} 點必定` : "歪一次後必定"],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-[calc(var(--radius)*0.6)] bg-[var(--paper-2)] px-3 py-2">
                        <dt className="text-xs text-[var(--muted)]">{k}</dt>
                        <dd className="font-mono font-bold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </Panel>
              );
            })}
          </div>
        ) : (
          <>
            {/* ===== 設定列 ===== */}
            <Panel className="mt-6">
              <SectionTitle>{banner.name}</SectionTitle>
              <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="col-span-2">
                  <Field label="卡池">
                    <select
                      value={bannerId}
                      onChange={(e) => switchBanner(e.target.value as BannerId)}
                      className={`${inputClass} cursor-pointer font-bold`}
                    >
                      {g.banners.map((id) => {
                        const b = BANNERS[id];
                        return (
                          <option key={id} value={id}>
                            {b.kind}活動祈願 ({(b.baseRate * 100).toFixed(1)}% · {b.hardPity} 抽保底 · UP {b.upRate * 100}%)
                          </option>
                        );
                      })}
                    </select>
                  </Field>
                </div>
                <div className="col-span-2">
                  <Field label={`想抽到幾${banner.unit} UP ${banner.kind}`}>
                    <select
                      value={targetCount}
                      onChange={(e) => setTargetCount(Number(e.target.value))}
                      className={`${inputClass} cursor-pointer`}
                    >
                      {Array.from({ length: banner.maxTarget }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {i + 1} {banner.unit} ({banner.rankLabel(i)})
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="已墊抽數">
                  <NumberInput value={pity} onChange={setPity} max={banner.hardPity - 1} />
                </Field>
                <Field label={banner.fateMax > 1 ? banner.guaranteeLabel : "大保底"}>
                  {banner.fateMax > 1 ? (
                    <Segmented
                      options={Array.from({ length: banner.fateMax + 1 }, (_, i) => ({ value: i, label: String(i) }))}
                      value={fate}
                      onChange={setFate}
                    />
                  ) : (
                    <Segmented
                      options={[
                        { value: 0, label: "否" },
                        { value: 1, label: "是" },
                      ]}
                      value={fate}
                      onChange={setFate}
                    />
                  )}
                </Field>
                <Field label={g.currency}>
                  <NumberInput value={gems} onChange={setGems} />
                </Field>
                <Field label={g.ticket}>
                  <NumberInput value={tickets} onChange={setTickets} />
                </Field>
              </div>

              <div className="mt-5 grid gap-4 border-t border-dashed border-[var(--line)] pt-5 md:grid-cols-[1fr_auto]">
                <div className="flex gap-3 text-[13px] leading-relaxed text-[var(--muted)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gold)]" />
                  <div>
                    <p className="font-bold text-[var(--ink)]">{RULES[bannerId].title}</p>
                    {RULES[bannerId].lines.map((l) => (
                      <p key={l}>{l}</p>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3 self-center rounded-[calc(var(--radius)*0.6)] bg-[var(--paper-2)] px-5 py-3">
                  <span className="text-sm text-[var(--muted)]">手上可抽</span>
                  <span className="font-mono text-2xl font-bold text-[var(--gold)]">{budget}</span>
                  <span className="text-sm text-[var(--muted)]">抽</span>
                </div>
              </div>
            </Panel>

            {error && (
              <div className="mt-6 rounded-[var(--radius)] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* ===== 結果：達成率 + 曲線 ===== */}
            <div
              className={`mt-6 grid gap-6 transition-opacity lg:grid-cols-[300px_1fr] ${loading || stale ? "opacity-70" : ""}`}
            >
              <Panel className="flex flex-col items-center">
                <p className="self-start text-sm font-bold text-[var(--muted)]">預算 {budget} 抽</p>
                <Gauge value={data?.budgetSuccessRate ?? null} />
                <p className="text-xs text-[var(--muted)]">
                  {data
                    ? budget >= data.averagePulls
                      ? `比期望多 ${Math.floor(budget - data.averagePulls)} 抽`
                      : `距離期望還差 ${Math.ceil(data.averagePulls - budget)} 抽`
                    : "計算中…"}
                </p>
                <div className="hero-card mt-5 w-full rounded-[calc(var(--radius)*0.7)] px-4 py-3 text-white">
                  <p className="text-xs text-white/80">期望需準備</p>
                  <p>
                    <span className="font-mono text-3xl font-bold">{data ? data.averagePulls.toFixed(1) : "-"}</span>
                    <span className="ml-1 text-sm">抽</span>
                  </p>
                  <p className="text-xs text-white/75">
                    約 {data ? Math.ceil(data.averagePulls * PULL_COST).toLocaleString() : "-"} {g.currency}
                  </p>
                </div>
                <dl className="mt-3 w-full divide-y divide-[var(--line)] text-sm">
                  {[
                    ["一半機率在", data ? `${p(0.5)} 抽內` : "-"],
                    ["九成機率在", data ? `${p(0.9)} 抽內` : "-"],
                    ["最壞情況", data ? `${data.worstCase} 抽` : "-"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between py-2">
                      <dt className="text-[var(--muted)]">{k}</dt>
                      <dd className="font-mono font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>

              <Panel className="min-w-0">
                <SectionTitle
                  aside={
                    <div className="flex items-center gap-4 text-xs text-[var(--muted)]">
                      <span className="flex items-center gap-1.5">
                        <span className="h-0.5 w-4 bg-[var(--accent)]" />
                        累積達成機率
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-0.5 w-4 bg-[var(--budget)]" />
                        你的預算
                      </span>
                    </div>
                  }
                >
                  準備幾抽能達成目標
                </SectionTitle>
                <div className="mt-3">
                  {data ? (
                    <CdfChart cdf={data.cdf} budget={budget} p50={p(0.5)} p90={p(0.9)} />
                  ) : (
                    <div className="flex h-64 items-center justify-center text-sm text-[var(--muted)]">計算中…</div>
                  )}
                </div>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  把滑鼠移到曲線上 (手機用手指拖曳) 可以看任意抽數的達成機率。
                </p>
              </Panel>
            </div>

            {/* ===== 里程碑 + 百分位數 ===== */}
            <div className={`mt-6 grid gap-6 transition-opacity lg:grid-cols-[1fr_300px] lg:items-start ${stale ? "opacity-70" : ""}`}>
              <Panel className="min-w-0">
                <SectionTitle aside={<span className="text-xs text-[var(--muted)]">抽數為從現在開始累計</span>}>
                  每個里程碑
                </SectionTitle>
                <div className="mt-4 flex flex-col gap-2">
                  {!stale &&
                    data?.milestones.map((m) => {
                      const r = m.budgetSuccessRate ?? 0;
                      return (
                        <div
                          key={m.index}
                          className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-[calc(var(--radius)*0.6)] bg-[var(--paper-2)] px-4 py-3 sm:grid-cols-[110px_1fr_1fr_1fr_150px]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-md border border-[var(--accent)]/50 px-1.5 py-0.5 font-mono text-xs text-[var(--accent)]">
                              {banner.rankLabel(m.index)}
                            </span>
                          </div>
                          <p className="text-sm sm:hidden">
                            第 {m.index + 1} {banner.unit}
                          </p>
                          {[
                            ["平均", m.average.toFixed(1)],
                            ["九成", m.p90],
                            ["最多", m.worst],
                          ].map(([k, v]) => (
                            <p key={k} className="text-sm">
                              <span className="mr-1.5 text-xs text-[var(--muted)]">{k}</span>
                              <span className="font-mono font-bold">{v}</span>
                            </p>
                          ))}
                          <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                              <div
                                className="h-full rounded-full transition-[width] duration-500"
                                style={{ width: `${r * 100}%`, background: rateColor(r) }}
                              />
                            </div>
                            <span className="w-14 text-right font-mono text-sm" style={{ color: rateColor(r) }}>
                              {pct(r)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </Panel>

              <Panel>
                <SectionTitle>百分位數</SectionTitle>
                <div className="mt-4 flex flex-col gap-2.5">
                  {data?.percentiles.map((x) => (
                    <div key={x.p} className="grid grid-cols-[40px_1fr_44px] items-center gap-3">
                      <span className="font-mono text-xs text-[var(--muted)]">{Math.round(x.p * 100)}%</span>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--paper-2)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500"
                          style={{ width: `${(x.pulls / worst) * 100}%` }}
                        />
                      </div>
                      <span className="text-right font-mono text-sm font-bold">{x.pulls}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[var(--muted)]">在多少抽內有該機率達成目標</p>
              </Panel>
            </div>
          </>
        )}

        <footer className="mt-10 text-center text-xs text-[var(--muted)]">
          <p>2026 計概期末專案 · 遊戲抽卡機率分析</p>
          <p>機率模型依照遊戲公告整理，結果僅供參考。</p>
        </footer>
      </div>
    </div>
  );
}
