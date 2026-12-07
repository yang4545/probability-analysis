import {
  BANNERS,
  MAX_TARGET_COUNT,
  calculate,
  getPercentile,
  getSuccessRate,
  getWorstCase,
  type BannerId,
} from "@/lib/gacha";

const PERCENTILES = [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99];

export interface CalculateRequest {
  banner: BannerId;
  targetCount: number;
  pity: number;
  /** 保底狀態：已累積的點數 (0 ~ fateMax)。角色池 1 代表大保底；也接受 true / false。 */
  guaranteed: number | boolean;
  budget?: number;
}

export interface CalculateResponse {
  banner: {
    id: BannerId;
    name: string;
    softPity: number;
    hardPity: number;
    fateMax: number;
  };
  targetCount: number;
  pity: number;
  guaranteed: number;
  averagePulls: number;
  worstCase: number;
  percentiles: { p: number; pulls: number }[];
  budget: number | null;
  budgetSuccessRate: number | null;
  /** 累積達成機率，cdf[n] 為 n 抽內達成的機率，裁切到最壞情況 */
  cdf: number[];
  milestones: {
    index: number;
    average: number;
    p50: number;
    p90: number;
    worst: number;
    budgetSuccessRate: number | null;
  }[];
}

function bad(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

function isInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v);
}

export async function GET() {
  return Response.json({
    banners: Object.values(BANNERS).map((b) => ({
      id: b.id,
      game: b.game,
      name: b.name,
      baseRate: b.baseRate,
      softPity: b.softPity,
      hardPity: b.hardPity,
      softPityStep: b.softPityStep,
      upRate: b.upRate,
      fateMax: b.fateMax,
    })),
  });
}

export async function POST(request: Request) {
  let body: Partial<CalculateRequest>;
  try {
    body = await request.json();
  } catch {
    return bad("請求格式錯誤，需為 JSON。");
  }

  const config = body.banner ? BANNERS[body.banner] : undefined;
  if (!config) return bad("卡池編號錯誤！");

  const { targetCount, pity, guaranteed, budget } = body;
  if (!isInt(targetCount) || targetCount < 1 || targetCount > MAX_TARGET_COUNT) {
    return bad(`目標數量必須介於 1 到 ${MAX_TARGET_COUNT}！`);
  }
  if (!isInt(pity) || pity < 0 || pity >= config.hardPity) {
    return bad(`墊抽數超出範圍！(0 ~ ${config.hardPity - 1})`);
  }
  const fate =
    typeof guaranteed === "boolean" ? (guaranteed ? config.fateMax : 0) : guaranteed;
  if (!isInt(fate) || fate < 0 || fate > config.fateMax) {
    return bad(`保底狀態輸入錯誤！(0 ~ ${config.fateMax})`);
  }
  if (budget !== undefined && budget !== null && (!isInt(budget) || budget < 0)) {
    return bad("抽數不能小於 0！");
  }

  const result = calculate(config, targetCount, pity, fate);
  const worstCase = getWorstCase(result.cdf);
  const round = (x: number) => Math.round(x * 1e6) / 1e6;
  const hasBudget = isInt(budget);

  const response: CalculateResponse = {
    banner: {
      id: config.id,
      name: config.name,
      softPity: config.softPity,
      hardPity: config.hardPity,
      fateMax: config.fateMax,
    },
    targetCount,
    pity,
    guaranteed: fate,
    averagePulls: result.averagePulls,
    worstCase,
    percentiles: PERCENTILES.map((p) => ({ p, pulls: getPercentile(result.cdf, p) })),
    budget: hasBudget ? budget : null,
    budgetSuccessRate: hasBudget ? getSuccessRate(result.cdf, budget) : null,
    cdf: result.cdf.slice(0, worstCase + 1).map(round),
    milestones: result.milestoneCdfs.map((mcdf, k) => ({
      index: k,
      average: result.milestoneAverages[k],
      p50: getPercentile(mcdf, 0.5),
      p90: getPercentile(mcdf, 0.9),
      worst: getWorstCase(mcdf),
      budgetSuccessRate: hasBudget ? getSuccessRate(mcdf, budget) : null,
    })),
  };

  return Response.json(response);
}
