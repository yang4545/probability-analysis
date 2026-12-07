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
    icon: string;
    banners: BannerId[];
    currency: string;
    ticket: string;
  }
> = {
  genshin: {
    title: "原神期望抽數計算",
    icon: "/game1.jpeg",
    banners: ["genshin-character", "genshin-weapon"],
    currency: "原石",
    ticket: "糾纏之緣",
  },
  hsr: {
    title: "星穹鐵道期望抽數計算",
    icon: "/game2.jpeg",
    banners: ["hsr-character", "hsr-lightcone"],
    currency: "星瓊",
    ticket: "星軌專票",
  },
};

const PULL_COST = 160;

function Corners() {
  const base = "pointer-events-none absolute h-4 w-4 border-[var(--gold)]";
  return (
    <>
      <span className={`${base} left-1.5 top-1.5 border-l-2 border-t-2`} />
      <span className={`${base} right-1.5 top-1.5 border-r-2 border-t-2`} />
      <span className={`${base} bottom-1.5 left-1.5 border-b-2 border-l-2`} />
      <span className={`${base} bottom-1.5 right-1.5 border-b-2 border-r-2`} />
    </>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`paper relative rounded-[var(--radius)] border border-[var(--line)] p-6 ${className}`}>
      <Corners />
      {children}
    </section>
  );
}

function SectionTitle({ children, mark = "◆" }: { children: React.ReactNode; mark?: string }) {
  return (
    <h2 className="font-serif-tc flex items-center gap-2 text-lg font-bold text-[var(--ink)]">
      <span className="text-sm text-[var(--accent)]">{mark}</span>
      {children}
    </h2>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-sm text-[var(--muted)]">{children}</p>;
}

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
    <div className="flex overflow-hidden rounded-md border border-[var(--line)] bg-[var(--paper-2)]">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 cursor-pointer px-3 py-2 font-mono text-sm transition-colors ${
            o.value === value
              ? "bg-[var(--slate)] font-bold text-white"
              : "text-[var(--muted)] hover:bg-[var(--line)]/50"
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
      value={Number.isNaN(value) ? "" : value}
      onChange={(e) => {
        const v = e.target.value === "" ? 0 : Math.floor(Number(e.target.value));
        if (Number.isNaN(v)) return;
        onChange(Math.max(min, max === undefined ? v : Math.min(max, v)));
      }}
      className="w-full rounded-md border border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 font-mono text-[var(--ink)] outline-none focus:border-[var(--gold)] focus:ring-2 focus:ring-[var(--gold)]/30"
    />
  );
}

function RuleCard({ id }: { id: BannerId }) {
  const rule = RULES[id];
  return (
    <div className="rounded-md border border-dashed border-[var(--line)] bg-[var(--paper-2)]/60 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
        <Info className="h-4 w-4 text-[var(--gold)]" />
        {rule.title}
      </p>
      <ul className="space-y-1.5 text-[13px] leading-relaxed text-[var(--muted)]">
        {rule.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function pct(x: number | null | undefined, digits = 1) {
  if (x === null || x === undefined) return "-";
  const v = x * 100;
  if (v >= 99.95 && v < 100) return "99.9%";
  return `${v.toFixed(digits)}%`;
}

function rateColor(x: number) {
  if (x >= 0.9) return "#3f7d4a";
  if (x >= 0.5) return "#b07a1f";
  return "#b8443a";
}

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
  const stale = data && data.banner.id !== bannerId;

  return (
    <div className={`calc-theme theme-${game} relative min-h-full pb-16 text-[var(--ink)]`}>
      <Image src="/bg.jpg" alt="" fill priority sizes="100vw" className="fixed! -z-10 object-cover" />
      <div className="page-overlay fixed inset-0 -z-10" />

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        {/* Header */}
        <header className="flex items-center gap-4">
          <Link
            href="/"
            className="group flex flex-col items-center gap-1 text-xs text-white/80 hover:text-white"
          >
            <span className="relative block h-14 w-14 overflow-hidden rounded-full border-2 border-[var(--gold)] shadow-lg">
              <Image src={g.icon} alt="" fill sizes="56px" className="object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                <ArrowLeft className="h-5 w-5" />
              </span>
            </span>
            返回
          </Link>
          <div>
            <h1 className="font-serif-tc flex items-center gap-2 text-3xl font-bold text-white drop-shadow sm:text-4xl">
              <span className="text-[var(--gold)]">✦</span>
              {g.title}
            </h1>
            <p className="mt-1 text-sm text-white/80">輸入想抽的目標和手上的資源，算出抽到的機率。</p>
          </div>
        </header>

        {/* Tabs */}
        <nav className="mt-6 flex gap-2">
          {(
            [
              ["calc", "計算"],
              ["rules", "抽卡規則"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`cursor-pointer rounded-full border px-5 py-2 text-sm font-bold shadow-sm transition-all active:scale-95 ${
                tab === k
                  ? "border-[var(--slate)] bg-[var(--slate)] text-white"
                  : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--gold)]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "rules" ? (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {g.banners.map((id) => {
              const b = BANNERS[id];
              return (
                <Panel key={id}>
                  <SectionTitle>{RULES[id].title}</SectionTitle>
                  <ul className="mt-4 space-y-3 leading-relaxed text-[var(--ink)]">
                    {RULES[id].lines.map((l) => (
                      <li key={l} className="flex gap-2">
                        <span className="text-[var(--gold)]">✦</span>
                        {l}
                      </li>
                    ))}
                  </ul>
                  <table className="mt-5 w-full text-sm">
                    <tbody className="font-mono">
                      {[
                        ["五星基礎機率", `${(b.baseRate * 100).toFixed(1)}%`],
                        ["軟保底開始", `第 ${b.softPity} 抽`],
                        ["軟保底每抽增加", `${Math.round(b.softPityStep * 100)}%`],
                        ["硬保底", `第 ${b.hardPity} 抽`],
                        ["未保底時取得目標", `${b.upRate * 100}%`],
                        [
                          "保底機制",
                          b.fateMax > 1 ? `命定值滿 ${b.fateMax} 點必定` : "歪一次後必定",
                        ],
                      ].map(([k, v]) => (
                        <tr key={k} className="border-t border-[var(--line)]">
                          <td className="py-2 font-sans text-[var(--muted)]">{k}</td>
                          <td className="py-2 text-right font-bold">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Panel>
              );
            })}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
            {/* Left: inputs */}
            <Panel className="flex flex-col gap-5 self-start">
              <div>
                <SectionTitle>選擇卡池</SectionTitle>
                <div className="mt-3">
                  <Segmented
                    options={g.banners.map((id) => ({ value: id, label: `${BANNERS[id].kind}活動祈願` }))}
                    value={bannerId}
                    onChange={switchBanner}
                  />
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-[var(--line)] to-transparent" />

              <div className="flex flex-col gap-4">
                <SectionTitle mark="◆">{banner.name}</SectionTitle>
                <div>
                  <Label>想抽到幾{banner.unit} UP {banner.kind}</Label>
                  <select
                    value={targetCount}
                    onChange={(e) => setTargetCount(Number(e.target.value))}
                    className="w-full cursor-pointer rounded-md border border-[var(--line)] bg-[var(--paper-2)] px-3 py-2 text-[var(--ink)] outline-none focus:border-[var(--gold)]"
                  >
                    {Array.from({ length: banner.maxTarget }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1} {banner.unit} ({banner.rankLabel(i)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>已墊抽數</Label>
                    <NumberInput value={pity} onChange={setPity} max={banner.hardPity - 1} />
                  </div>
                  {bannerId === "genshin-weapon" && (
                    <div>
                      <Label>{banner.guaranteeLabel}</Label>
                      <Segmented
                        options={Array.from({ length: banner.fateMax + 1 }, (_, i) => ({
                          value: i,
                          label: String(i),
                        }))}
                        value={fate}
                        onChange={setFate}
                      />
                    </div>
                  )}
                </div>
                {bannerId !== "genshin-weapon" && (
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={fate >= banner.fateMax}
                      onChange={(e) => setFate(e.target.checked ? banner.fateMax : 0)}
                      className="h-4 w-4 cursor-pointer accent-[var(--slate)]"
                    />
                    {banner.guaranteeLabel}
                  </label>
                )}
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-[var(--line)] to-transparent" />

              <div className="flex flex-col gap-3">
                <SectionTitle mark="◆">手上的資源</SectionTitle>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>{g.currency}</Label>
                    <NumberInput value={gems} onChange={setGems} />
                  </div>
                  <div>
                    <Label>{g.ticket}</Label>
                    <NumberInput value={tickets} onChange={setTickets} />
                  </div>
                </div>
                <div className="flex items-baseline gap-2 rounded-md bg-[var(--paper-2)] px-4 py-3">
                  <span className="text-sm text-[var(--muted)]">可抽</span>
                  <span className="font-mono text-xl font-bold">{budget}</span>
                  <span className="text-sm text-[var(--muted)]">抽</span>
                  <span className="ml-auto font-mono text-xs text-[var(--muted)]">
                    (約 {(budget * PULL_COST).toLocaleString()} {g.currency})
                  </span>
                </div>
              </div>

              <RuleCard id={bannerId} />
            </Panel>

            {/* Right: results */}
            <div className={`flex min-w-0 flex-col gap-6 transition-opacity ${loading || stale ? "opacity-70" : ""}`}>
              {error && (
                <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
              )}

              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <div className="hero-card relative overflow-hidden rounded-[var(--radius)] p-4 text-white shadow-md">
                  <span className="absolute right-3 top-2 text-xs tracking-widest text-white/50">★★★★★</span>
                  <p className="text-sm text-white/85">期望需準備抽數</p>
                  <p className="mt-1">
                    <span className="font-mono text-3xl font-bold">{data ? data.averagePulls.toFixed(1) : "-"}</span>
                    <span className="ml-1 text-sm">抽</span>
                  </p>
                  <p className="mt-1 text-xs text-white/80">
                    約 {data ? Math.ceil(data.averagePulls * PULL_COST).toLocaleString() : "-"} {g.currency}
                  </p>
                </div>
                <div className="paper rounded-[var(--radius)] border border-[var(--line)] p-4">
                  <p className="text-sm text-[var(--muted)]">一半機率在</p>
                  <p className="mt-1">
                    <span className="font-mono text-3xl font-bold">{data ? p(0.5) : "-"}</span>
                    <span className="ml-1 text-sm">抽內</span>
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">一成機率在 {data ? p(0.1) : "-"} 抽內</p>
                </div>
                <div className="paper rounded-[var(--radius)] border border-[var(--line)] p-4">
                  <p className="text-sm text-[var(--muted)]">九成機率在</p>
                  <p className="mt-1">
                    <span className="font-mono text-3xl font-bold">{data ? p(0.9) : "-"}</span>
                    <span className="ml-1 text-sm">抽內</span>
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">最壞情況 {data?.worstCase ?? "-"} 抽</p>
                </div>
                <div className="paper rounded-[var(--radius)] border-[3px] border-[var(--gold)] p-4">
                  <p className="text-sm text-[var(--muted)]">預算 {budget} 抽的達成率</p>
                  <p
                    className="mt-1 font-mono text-3xl font-bold"
                    style={{ color: data?.budgetSuccessRate != null ? rateColor(data.budgetSuccessRate) : undefined }}
                  >
                    {pct(data?.budgetSuccessRate)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {data
                      ? budget >= data.averagePulls
                        ? `比期望多 ${Math.floor(budget - data.averagePulls)} 抽`
                        : `距離期望還差 ${Math.ceil(data.averagePulls - budget)} 抽`
                      : "-"}
                  </p>
                </div>
              </div>

              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionTitle mark="✦">準備幾抽能達成目標</SectionTitle>
                  <div className="flex items-center gap-4 text-xs text-[var(--muted)]">
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-4 bg-[var(--accent)]" />
                      累積達成機率
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-4 bg-[var(--slate)]" />
                      你的預算
                    </span>
                  </div>
                </div>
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

              <Panel>
                <SectionTitle mark="✦">百分位數</SectionTitle>
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-7">
                  {data?.percentiles.map((x) => (
                    <div key={x.p} className="rounded-md bg-[var(--paper-2)] px-2 py-3 text-center">
                      <p className="font-mono text-xs text-[var(--muted)]">{Math.round(x.p * 100)}%</p>
                      <p className="mt-0.5 font-mono text-lg font-bold">{x.pulls}</p>
                      <p className="text-[10px] text-[var(--muted)]">抽內</p>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionTitle mark="✦">每個里程碑</SectionTitle>
                  <span className="text-xs text-[var(--muted)]">抽數為從現在開始累計</span>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[520px] border border-[var(--line)] text-sm">
                    <thead className="bg-[var(--line)]/70 text-[var(--ink)]">
                      <tr>
                        <th className="px-3 py-2.5 text-left">目標</th>
                        <th className="px-3 py-2.5">需準備 (平均)</th>
                        <th className="px-3 py-2.5">九成機率</th>
                        <th className="px-3 py-2.5">最多</th>
                        <th className="px-3 py-2.5">{budget} 抽內達成率</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!stale &&
                        data?.milestones.map((m) => {
                          const r = m.budgetSuccessRate ?? 0;
                          return (
                            <tr key={m.index} className="border-t border-[var(--line)] text-center">
                              <td className="px-3 py-3 text-left">
                                <span
                                  className="mr-2 rounded px-1.5 py-0.5 font-mono text-xs"
                                  style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)", color: "var(--accent)" }}
                                >
                                  {banner.rankLabel(m.index)}
                                </span>
                                第 {m.index + 1} {banner.unit}
                                {banner.kind}
                              </td>
                              <td className="px-3 py-3 font-mono">{m.average.toFixed(1)}</td>
                              <td className="px-3 py-3 font-mono">{m.p90}</td>
                              <td className="px-3 py-3 font-mono">{m.worst}</td>
                              <td className="px-3 py-3">
                                <div className="flex items-center justify-center gap-3">
                                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--line)]">
                                    <div
                                      className="h-full rounded-full"
                                      style={{ width: `${r * 100}%`, background: rateColor(r) }}
                                    />
                                  </div>
                                  <span className="w-14 text-right font-mono" style={{ color: rateColor(r) }}>
                                    {pct(r)}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          </div>
        )}

        <footer className="mt-10 text-center text-xs text-white/60">
          <p>2026 計概期末專案 · 遊戲抽卡機率分析</p>
          <p>機率模型依照官方公告與社群統計整理，結果僅供參考。</p>
        </footer>
      </div>
    </div>
  );
}
