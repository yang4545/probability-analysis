// 抽卡機率計算核心：以 public/draw.cpp 的動態規劃架構移植為 TypeScript。
// 機率規則依照 lib/rules.ts 的說明文字：
//   - 軟保底後每抽固定增加 softPityStep（例如角色池 6%），到硬保底為 100%。
//   - 保底狀態一般化為「累積點數」：未取得目標時 +1 點，滿 fateMax 點後下一個五星必定為目標。
//     角色池、光錐池 fateMax = 1（大保底），原神武器池也是 fateMax = 1（命定值 1 點）。
// 另外在同一次 DP 中額外記錄「第 k 個目標」的達成分佈，供里程碑表使用。

export type GameId = "genshin" | "hsr";
export type BannerId =
  | "genshin-character"
  | "genshin-weapon"
  | "hsr-character"
  | "hsr-lightcone";

// ==========================================
// 1. 卡池設定
// ==========================================

export interface BannerConfig {
  id: BannerId;
  game: GameId;
  name: string;
  /** 卡池類型的短名，例如「角色」「武器」「光錐」 */
  kind: string;
  baseRate: number; // 五星基礎機率
  softPity: number; // 軟保底開始抽數
  hardPity: number; // 硬保底抽數
  softPityStep: number; // 軟保底開始後每抽增加的機率
  upRate: number; // 尚未保底時，五星取得目標的機率
  /** 需要累積幾點（未取得目標的次數）後，下一個五星必定為目標 */
  fateMax: number;
  /** 保底狀態的稱呼（原神武器池為命定值） */
  guaranteeLabel: string;
  /** 目標數量的稱呼，例如「0 命」「精 1」「疊影 1」 */
  rankLabel: (index: number) => string;
  unit: string;
  maxTarget: number;
}

export const BANNERS: Record<BannerId, BannerConfig> = {
  "genshin-character": {
    id: "genshin-character",
    game: "genshin",
    name: "原神限定角色池",
    kind: "角色",
    baseRate: 0.006,
    softPity: 74,
    hardPity: 90,
    softPityStep: 0.06,
    upRate: 0.5,
    fateMax: 1,
    guaranteeLabel: "大保底 (上次五星角色是常駐)",
    rankLabel: (i) => (i >= 6 ? "滿命" : `${i} 命`),
    unit: "隻",
    maxTarget: 7,
  },
  "genshin-weapon": {
    id: "genshin-weapon",
    game: "genshin",
    name: "原神限定武器池",
    kind: "武器",
    baseRate: 0.007,
    softPity: 63,
    hardPity: 80,
    softPityStep: 0.07,
    upRate: 0.375,
    fateMax: 1,
    guaranteeLabel: "命定值",
    rankLabel: (i) => `精 ${i + 1}`,
    unit: "把",
    maxTarget: 5,
  },
  "hsr-character": {
    id: "hsr-character",
    game: "hsr",
    name: "星穹鐵道限定角色池",
    kind: "角色",
    baseRate: 0.006,
    softPity: 74,
    hardPity: 90,
    softPityStep: 0.06,
    upRate: 0.5,
    fateMax: 1,
    guaranteeLabel: "大保底 (上次五星角色是常駐)",
    rankLabel: (i) => (i >= 6 ? "滿星魂" : `${i} 魂`),
    unit: "隻",
    maxTarget: 7,
  },
  "hsr-lightcone": {
    id: "hsr-lightcone",
    game: "hsr",
    name: "星穹鐵道限定光錐池",
    kind: "光錐",
    baseRate: 0.008,
    softPity: 66,
    hardPity: 80,
    softPityStep: 0.07,
    upRate: 0.75,
    fateMax: 1,
    guaranteeLabel: "大保底 (上次五星光錐是常駐)",
    rankLabel: (i) => `疊影 ${i + 1}`,
    unit: "張",
    maxTarget: 5,
  },
};

export const MAX_TARGET_COUNT = 100;

// ==========================================
// 2. 計算下一抽的五星機率
// ==========================================

// pity 為目前已累積的墊抽數，例如 pity = 73 代表下一抽是第 74 抽。
export function getFiveStarRate(config: BannerConfig, pity: number): number {
  const nextPull = pity + 1;

  // 硬保底
  if (nextPull >= config.hardPity) return 1.0;

  // 軟保底開始前
  if (nextPull < config.softPity) return config.baseRate;

  // 軟保底：從 softPity 抽開始，每抽固定增加 softPityStep
  const rate =
    config.baseRate + config.softPityStep * (nextPull - config.softPity + 1);
  return Math.min(1.0, rate);
}

// ==========================================
// 3. 動態規劃計算分佈
// ==========================================

export interface CalcResult {
  /** cdf[n] = n 抽內達成目標的機率，cdf[0] = 0 */
  cdf: number[];
  averagePulls: number;
  maxPulls: number;
  /** milestones[k-1].cdf = n 抽內取得第 k 個目標的機率 */
  milestoneCdfs: number[][];
  milestoneAverages: number[];
}

// 狀態索引：obtained = 已取得的目標數、pity = 墊抽數、
// fate = 已累積的點數（0 ~ fateMax，等於 fateMax 時下一個五星必定為目標）
function getIndex(
  obtained: number,
  pity: number,
  fate: number,
  hardPity: number,
  fateStates: number,
): number {
  return (obtained * hardPity + pity) * fateStates + fate;
}

const DONE_EPS = 1e-12;

export function calculate(
  config: BannerConfig,
  targetCount: number,
  initialPity: number,
  initialFate: number,
): CalcResult {
  const hard = config.hardPity;
  const fateMax = config.fateMax;
  const fateStates = fateMax + 1;
  const idx = (o: number, p: number, f: number) => getIndex(o, p, f, hard, fateStates);

  // 最壞情況：每取得一個目標最多需要 fateMax + 1 次五星，每次五星最多相隔 hard 抽
  const maxSteps = targetCount * hard * fateStates;
  const stateCount = targetCount * hard * fateStates;

  let dp = new Float64Array(stateCount);
  let nextDP = new Float64Array(stateCount);

  dp[idx(0, initialPity, Math.max(0, Math.min(fateMax, initialFate)))] = 1.0;

  const cdf: number[] = [0];

  // 每個里程碑（第 k 個目標）的累積達成機率與期望值
  const reached = new Float64Array(targetCount);
  const milestoneCdfs: number[][] = Array.from({ length: targetCount }, () => [0]);
  const milestoneAverages = new Array<number>(targetCount).fill(0);

  // 預先算好每個墊抽數的五星機率
  const rates = new Float64Array(hard);
  for (let p = 0; p < hard; p++) rates[p] = getFiveStarRate(config, p);

  let completedProbability = 0.0;
  let expectedPulls = 0.0;

  for (let draw = 1; draw <= maxSteps; draw++) {
    nextDP.fill(0);
    let completedThisDraw = 0.0;
    const reachedThisDraw = new Float64Array(targetCount);

    for (let obtained = 0; obtained < targetCount; obtained++) {
      for (let pity = 0; pity < hard; pity++) {
        for (let fate = 0; fate <= fateMax; fate++) {
          const index = idx(obtained, pity, fate);
          const current = dp[index];
          if (current <= 0.0) continue;

          const fiveRate = rates[pity];

          // A. 沒有抽到五星
          const noFive = current * (1.0 - fiveRate);
          if (noFive > 0.0) {
            nextDP[idx(obtained, pity + 1, fate)] += noFive;
          }

          // B. 抽到五星
          const five = current * fiveRate;
          if (five <= 0.0) continue;

          const targetRate = fate >= fateMax ? 1.0 : config.upRate;

          // B1. 取得目標五星
          const success = five * targetRate;
          reachedThisDraw[obtained] += success;
          if (obtained + 1 === targetCount) {
            completedThisDraw += success;
          } else {
            // 取得目標後點數歸零
            nextDP[idx(obtained + 1, 0, 0)] += success;
          }

          // B2. 沒有取得目標五星，累積 1 點（滿點後下一個五星必定為目標）
          const fail = five * (1.0 - targetRate);
          if (fail > 0.0) {
            nextDP[idx(obtained, 0, Math.min(fateMax, fate + 1))] += fail;
          }
        }
      }
    }

    // E[T] = Σ P(T > n)：第 draw 抽之前尚未達成的機率
    expectedPulls += 1.0 - completedProbability;
    completedProbability = Math.min(1.0, completedProbability + completedThisDraw);
    cdf[draw] = completedProbability;

    for (let k = 0; k < targetCount; k++) {
      milestoneAverages[k] += 1.0 - reached[k];
      reached[k] = Math.min(1.0, reached[k] + reachedThisDraw[k]);
      milestoneCdfs[k][draw] = reached[k];
    }

    const tmp = dp;
    dp = nextDP;
    nextDP = tmp;

    // 所有機率都已完成，可以提前結束
    if (completedProbability >= 1.0 - DONE_EPS) break;
  }

  return {
    cdf,
    averagePulls: expectedPulls,
    maxPulls: maxSteps,
    milestoneCdfs,
    milestoneAverages,
  };
}

// ==========================================
// 4. 百分位數
// ==========================================

export function getPercentile(cdf: ArrayLike<number>, percentile: number): number {
  for (let i = 1; i < cdf.length; i++) {
    if (cdf[i] >= percentile) return i;
  }
  return -1;
}

/** 最壞情況：累積機率到達 100% 的抽數 */
export function getWorstCase(cdf: ArrayLike<number>): number {
  const p = getPercentile(cdf, 1.0 - 1e-9);
  return p === -1 ? cdf.length - 1 : p;
}

// ==========================================
// 5. 指定抽數成功率
// ==========================================

export function getSuccessRate(cdf: ArrayLike<number>, pulls: number): number {
  if (pulls < 0) return 0.0;
  if (pulls >= cdf.length) return 1.0;
  return cdf[pulls];
}
