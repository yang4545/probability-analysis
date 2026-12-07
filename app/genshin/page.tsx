import type { Metadata } from "next";
import Calculator from "@/components/Calculator";

export const metadata: Metadata = { title: "原神期望抽數計算 · 遊戲抽卡機率分析" };

export default function GenshinPage() {
  return <Calculator game="genshin" />;
}
