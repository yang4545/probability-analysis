import Image from "next/image";
import { ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <div className="w-full h-full bg-zinc-50 flex items-center justify-center">
      <Image src={'/bg.jpg'} width={1000} height={500} className="h-full w-full fixed z-0 top-0 left-0" alt="星空背景"></Image>
      <div className="absolute w-[500px] h-full border-l border-r border-dashed border-zinc-200/50"></div>
      <div className="absolute w-full h-[500px] border-t border-b border-dashed border-zinc-200/50">
        <div className="flex justify-center items-center">
          <div className="relative w-[500px] h-[500px]">
            <span className="bg-white/50 backdrop-blur-md border border-zinc-300 rounded-[6px] absolute -top-2 -left-2 p-2 z-10"></span>
            <span className="bg-white/50 backdrop-blur-md border border-zinc-300 rounded-[6px] absolute -top-2 -right-2 p-2 z-10"></span>
            <span className="bg-white/50 backdrop-blur-md border border-zinc-300 rounded-[6px] absolute -bottom-2 -left-2 p-2 z-10"></span>
            <span className="bg-white/50 backdrop-blur-md border border-zinc-300 rounded-[6px] absolute -bottom-2 -right-2 p-2 z-10"></span>
            <div className="flex flex-col bg-zinc-100/20 backdrop-blur-lg p-6 border-l border-r border-b border-dashed border-zinc-200/50 h-[500px]">
              <div className="text-center">
                <p className="opacity-50 text-[14px] text-white font-bold">遊戲抽卡機率分析</p>
                <h1 className="text-xl font-bold text-white">歡迎，請在下方選擇您要模擬的遊戲。</h1>
              </div>
              <div className="flex flex-col gap-5 py-5 ">
                <button className="group flex space-x-4 items-center bg-white/30 backdrop-blur-2xl p-4 px-5 hover:from-background hover:border-dashed border-zinc-100 hover:border-pink-400 hover:border-2 transition-all cursor-pointer hover:scale-105 hover:bg-pink-100">
                  <Image src={'/game1.jpeg'} width={40} height={40} alt="原神" className="rounded-xl"></Image>
                  <div className="flex flex-col items-start justify-center">
                    <p className="font-bold">原神</p>
                    <p className="font-sans font-bold opacity-50">Genshin Impact</p>
                  </div>
                  <div className="ml-auto mr-5 opacity-0 group-hover:opacity-50 group-hover:mr-0 transition-all">
                    <ArrowRight></ArrowRight>
                  </div>
                </button>
                <button className="group flex space-x-4 items-center bg-white/30 backdrop-blur-2xl p-4 px-5 hover:from-background hover:border-dashed border-zinc-100 hover:border-purple-400 hover:border-2 transition-all cursor-pointer hover:scale-105 hover:bg-purple-100">
                  <Image src={'/game2.jpeg'} width={40} height={40} alt="崩壞：星穹鐵道" className="rounded-xl"></Image>
                  <div className="flex flex-col items-start justify-center">
                    <p className="font-bold">崩壞：星穹鐵道</p>
                    <p className="font-sans font-bold opacity-50">Honkai: Star Rail</p>
                  </div>
                  <div className="ml-auto mr-5 opacity-0 group-hover:opacity-80 group-hover:mr-0 transition-all text-purple-500">
                    <ArrowRight></ArrowRight>
                  </div>
                </button>
              </div>
              <div className="mt-auto opacity-50 text-xs text-white">
                <p>2026 計概期末專案</p>
                <p>遊戲抽卡機率分析</p>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
