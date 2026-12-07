import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChartSpline, Sigma, Target } from "lucide-react";
import { BANNERS, type BannerId } from "@/lib/gacha";

const GAMES: {
  href: string;
  theme: string;
  icon: string;
  name: string;
  en: string;
  tagline: string;
  banners: BannerId[];
}[] = [
  {
    href: "/genshin",
    theme: "theme-genshin",
    icon: "/game1.jpeg",
    name: "原神",
    en: "Genshin Impact",
    tagline: "限定角色 · 定軌武器 · 命定值",
    banners: ["genshin-character", "genshin-weapon"],
  },
  {
    href: "/hsr",
    theme: "theme-hsr",
    icon: "/game2.jpeg",
    name: "崩壞：星穹鐵道",
    en: "Honkai: Star Rail",
    tagline: "限定角色 · 限定光錐 · 大保底",
    banners: ["hsr-character", "hsr-lightcone"],
  },
];

const FEATURES = [
  { icon: Sigma, title: "期望抽數", desc: "動態規劃精確計算，不是模擬估計" },
  { icon: ChartSpline, title: "達成率曲線", desc: "任意抽數的累積達成機率" },
  { icon: Target, title: "里程碑", desc: "每一命、每一精需要準備多少" },
];

function GuideCorner({ className }: { className: string }) {
  return (
    <span
      className={`absolute z-10 h-4 w-4 rounded-[5px] border border-[#c9d2e3] bg-white/80 backdrop-blur-md ${className}`}
    />
  );
}

export default function Home() {
  return (
    <div className="relative min-h-full overflow-hidden text-[#25304a]">
      <Image src="/bg.jpg" alt="星空背景" fill priority sizes="100vw" className="fixed! -z-20 object-cover" />
      <div className="fixed inset-0 -z-10 bg-[linear-gradient(160deg,rgb(232_247_242/0.82)_0%,rgb(248_248_255/0.88)_50%,rgb(238_235_252/0.84)_100%)]" />

      {/* 虛線參考線 */}
      <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-[920px] -translate-x-1/2 border-x border-dashed border-[#c9d2e3] md:block" />

      <main className="relative mx-auto flex min-h-full max-w-[920px] flex-col px-5 py-14 md:px-10">
        {/* Hero */}
        <header className="text-center">
          <p className="text-xs font-bold tracking-[0.35em] text-[#8a94ab]">GACHA PROBABILITY ANALYSIS</p>
          <h1 className="font-serif-tc mt-4 text-4xl font-bold sm:text-5xl">
            <span className="text-[#d3a645]">✦</span> 遊戲抽卡機率分析 <span className="text-[#9d80e3]">✦</span>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[#5f6b82]">
            輸入想抽的目標、目前的墊抽數與保底狀態，算出需要準備多少抽，以及手上的資源有多少機率達成。
          </p>
        </header>

        {/* Game cards */}
        <div className="relative mt-12 border-y border-dashed border-[#c9d2e3] py-8">
          <GuideCorner className="-left-2 -top-2" />
          <GuideCorner className="-right-2 -top-2" />
          <GuideCorner className="-bottom-2 -left-2" />
          <GuideCorner className="-bottom-2 -right-2" />

          <p className="mb-5 text-center text-sm font-bold text-[#7a849b]">請選擇您要計算的遊戲</p>

          <div className="grid gap-6 md:grid-cols-2">
            {GAMES.map((game) => (
              <Link
                key={game.href}
                href={game.href}
                className={`${game.theme} group relative flex flex-col overflow-hidden rounded-[var(--radius)] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] shadow-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:ring-2 hover:ring-[var(--gold)] active:scale-[0.98]`}
              >
                {/* Banner strip */}
                <div className="hero-card relative flex items-center gap-4 px-5 py-5 text-white">
                  <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-white/70 shadow-md">
                    <Image src={game.icon} alt={game.name} fill sizes="56px" className="object-cover" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-serif-tc text-xl font-bold">{game.name}</p>
                    <p className="text-sm font-bold text-white/70">{game.en}</p>
                  </div>
                  <span className="absolute right-4 top-3 text-[10px] tracking-[0.3em] text-white/50">★★★★★</span>
                </div>

                <div className="flex flex-1 flex-col gap-4 p-5">
                  <p className="text-sm text-[var(--muted)]">{game.tagline}</p>

                  <div className="grid grid-cols-2 gap-3">
                    {game.banners.map((id) => {
                      const b = BANNERS[id];
                      return (
                        <div key={id} className="rounded-[calc(var(--radius)*0.7)] bg-[var(--paper-2)] p-3">
                          <p className="text-sm font-bold">
                            <span className="mr-1 text-xs text-[var(--accent)]">◆</span>
                            {b.kind}池
                          </p>
                          <dl className="mt-2 space-y-1 font-mono text-xs text-[var(--muted)]">
                            <div className="flex justify-between">
                              <dt>基礎</dt>
                              <dd className="font-bold text-[var(--ink)]">{(b.baseRate * 100).toFixed(1)}%</dd>
                            </div>
                            <div className="flex justify-between">
                              <dt>保底</dt>
                              <dd className="font-bold text-[var(--ink)]">{b.hardPity} 抽</dd>
                            </div>
                            <div className="flex justify-between">
                              <dt>UP</dt>
                              <dd className="font-bold text-[var(--ink)]">{b.upRate * 100}%</dd>
                            </div>
                          </dl>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-dashed border-[var(--line)] pt-4">
                    <span className="text-sm font-bold text-[var(--accent)]">開始計算</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--slate)] text-[var(--on-slate)] transition-transform group-hover:translate-x-1">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Features */}
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="flex items-start gap-3 rounded-xl border border-[#dfe4ee] bg-white/80 p-4 shadow-sm backdrop-blur-md"
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#1fa08a]" />
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="mt-0.5 text-xs text-[#7a849b]">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        <footer className="mt-auto pt-12 text-center text-xs text-[#8a94ab]">
          <p>2026 計概期末專案 · 遊戲抽卡機率分析</p>
          <p>機率模型依照遊戲公告整理，結果僅供參考。</p>
        </footer>
      </main>
    </div>
  );
}
