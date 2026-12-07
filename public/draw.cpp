
#include <iostream>
#include <vector>
#include <string>
#include <iomanip>
#include <algorithm>
#include <cmath>

using namespace std;

// ==========================================
// 1. 卡池設定
// ==========================================

struct BannerConfig {
    string name;

    double baseRate;   // 五星基礎機率
    int softPity;      // 軟保底開始抽數
    int hardPity;      // 硬保底抽數

    double upRate;     // 尚未大保底時，五星取得目標的機率
};

BannerConfig banners[4] = {
    // 原神限定角色
    {"原神限定角色池", 0.006, 74, 90, 0.50},

    // 原神限定武器
    {"原神限定武器池", 0.007, 63, 80, 0.375},

    // 星穹鐵道限定角色
    {"星穹鐵道限定角色池", 0.006, 74, 90, 0.50},

    // 星穹鐵道限定光錐
    {"星穹鐵道限定光錐池", 0.008, 66, 80, 0.75}
};


// ==========================================
// 2. 計算下一抽的五星機率
// ==========================================

// pity 表示目前已經累積的墊抽數。
// 例如 pity = 73，代表下一抽是第 74 抽。

double getFiveStarRate(
    const BannerConfig& config,
    int pity
) {
    int nextPull = pity + 1;

    // 硬保底
    if (nextPull >= config.hardPity) {
        return 1.0;
    }

    // 軟保底開始前
    if (nextPull < config.softPity) {
        return config.baseRate;
    }

    // 線性增加的軟保底模型
    double increase =
        (1.0 - config.baseRate) /
        (config.hardPity - config.softPity + 1);

    double rate =
        config.baseRate +
        increase * (nextPull - config.softPity + 1);

    return min(1.0, rate);
}


// ==========================================
// 3. 動態規劃計算引擎
// ==========================================

struct Result {
    vector<double> cdf;

    double averagePulls = 0.0;

    int maxPulls = 0;
};


// 狀態索引：
// obtained   = 已取得的目標五星數量
// pity       = 目前墊抽數
// guaranteed = 是否保證下一次五星取得目標
//
// 每個狀態儲存目前處於該狀態的機率。

int getIndex(
    int obtained,
    int pity,
    int guaranteed,
    int hardPity
) {
    return (obtained * hardPity + pity) * 2
           + guaranteed;
}


Result calculate(
    const BannerConfig& config,
    int targetCount,
    int initialPity,
    bool initialGuaranteed
) {
    int hard = config.hardPity;

    // 最壞情況：
    // 每取得一個目標，最多需要兩次五星。
    // 每次五星之間最多間隔 hard 抽。
    int maxSteps = targetCount * hard * 2;

    int stateCount = targetCount * hard * 2;

    vector<double> dp(stateCount, 0.0);
    vector<double> nextDP(stateCount, 0.0);

    // 初始狀態
    int initialIndex = getIndex(
        0,
        initialPity,
        initialGuaranteed ? 1 : 0,
        hard
    );

    dp[initialIndex] = 1.0;

    Result result;
    result.cdf.resize(maxSteps + 1, 0.0);
    result.maxPulls = maxSteps;

    // 已經達成目標的累積機率
    double completedProbability = 0.0;

    // 平均抽數
    double expectedPulls = 0.0;

    // 從第一抽開始逐步計算
    for (int draw = 1; draw <= maxSteps; draw++) {

        fill(nextDP.begin(), nextDP.end(), 0.0);

        double completedThisDraw = 0.0;

        // 尚未達成目標的所有狀態
        for (int obtained = 0;
             obtained < targetCount;
             obtained++) {

            for (int pity = 0; pity < hard; pity++) {

                for (int guaranteed = 0;
                     guaranteed <= 1;
                     guaranteed++) {

                    int index = getIndex(
                        obtained,
                        pity,
                        guaranteed,
                        hard
                    );

                    double currentProbability = dp[index];

                    if (currentProbability <= 0.0) {
                        continue;
                    }

                    // 取得目前狀態的五星機率
                    double fiveRate = getFiveStarRate(
                        config,
                        pity
                    );

                    // --------------------------
                    // A. 沒有抽到五星
                    // --------------------------

                    double noFiveProbability =
                        currentProbability * (1.0 - fiveRate);

                    if (noFiveProbability > 0.0) {

                        int newIndex = getIndex(
                            obtained,
                            pity + 1,
                            guaranteed,
                            hard
                        );

                        nextDP[newIndex] += noFiveProbability;
                    }


                    // --------------------------
                    // B. 抽到五星
                    // --------------------------

                    double fiveProbability =
                        currentProbability * fiveRate;

                    if (fiveProbability <= 0.0) {
                        continue;
                    }

                    // 是否取得目標五星
                    double targetRate;

                    if (guaranteed == 1) {
                        targetRate = 1.0;
                    }
                    else {
                        targetRate = config.upRate;
                    }

                    // B1. 取得目標五星
                    double successProbability =
                        fiveProbability * targetRate;

                    if (obtained + 1 == targetCount) {

                        // 達成目標
                        completedThisDraw += successProbability;
                    }
                    else {

                        // 目標數量 +1
                        int newIndex = getIndex(
                            obtained + 1,
                            0,
                            0,
                            hard
                        );

                        nextDP[newIndex] += successProbability;
                    }


                    // B2. 沒有取得目標五星
                    double failProbability =
                        fiveProbability * (1.0 - targetRate);

                    if (failProbability > 0.0) {

                        // 下一次五星保證取得目標
                        int newIndex = getIndex(
                            obtained,
                            0,
                            1,
                            hard
                        );

                        nextDP[newIndex] += failProbability;
                    }
                }
            }
        }

        // 更新已達成目標的累積機率
        completedProbability += completedThisDraw;

        completedProbability =
            min(1.0, completedProbability);

        result.cdf[draw] = completedProbability;

        // E[T] = sum P(T > n)
        // 在第 draw 抽之前，尚未達成目標的機率
        expectedPulls += 1.0 -
            (completedProbability - completedThisDraw);

        // 更新狀態
        dp.swap(nextDP);

        // 所有機率都已完成，可以提早結束
        if (completedProbability >= 1.0 - 1e-12) {

            for (int remaining = draw + 1;
                 remaining <= maxSteps;
                 remaining++) {

                result.cdf[remaining] = 1.0;
            }

            break;
        }
    }

    result.averagePulls = expectedPulls;

    return result;
}


// ==========================================
// 4. 百分位數計算
// ==========================================

int getPercentile(
    const vector<double>& cdf,
    double percentile
) {
    for (int i = 1; i < (int)cdf.size(); i++) {

        if (cdf[i] >= percentile) {
            return i;
        }
    }

    return -1;
}


// ==========================================
// 5. 指定抽數成功率
// ==========================================

double getSuccessRate(
    const vector<double>& cdf,
    int pulls
) {
    if (pulls < 0) {
        return 0.0;
    }

    if (pulls >= (int)cdf.size()) {
        return 1.0;
    }

    return cdf[pulls];
}


// ==========================================
// 6. 主程式
// ==========================================

int main() {

    cout << fixed << setprecision(4);

    cout << "====================================\n";
    cout << "       米哈遊抽卡機率計算器\n";
    cout << "====================================\n\n";

    cout << "選擇卡池：\n";

    for (int i = 0; i < 4; i++) {
        cout << i + 1 << ". " << banners[i].name << "\n";
    }

    int choice;

    cout << "\n請輸入卡池編號：";
    cin >> choice;

    if (choice < 1 || choice > 4) {
        cout << "卡池編號錯誤！\n";
        return 0;
    }

    BannerConfig config = banners[choice - 1];

    cout << "\n目前選擇：" << config.name << "\n";

    int targetCount;

    cout << "\n請輸入想取得的目標五星數量：";
    cin >> targetCount;

    if (targetCount < 1 || targetCount > 100) {
        cout << "目標數量必須介於 1 到 100！\n";
        return 0;
    }

    int initialPity;

    cout << "\n請輸入目前墊抽數：";
    cin >> initialPity;

    if (initialPity < 0 ||
        initialPity >= config.hardPity) {

        cout << "墊抽數超出範圍！\n";
        return 0;
    }

    bool initialGuaranteed;

    if (choice == 2) {

        cout << "\n目前是否已有 1 點命定值？\n";
        cout << "0. 否\n";
        cout << "1. 是\n";

    }
    else {

        cout << "\n目前是否處於大保底？\n";
        cout << "0. 否\n";
        cout << "1. 是\n";
    }

    int guaranteeInput;

    cout << "請輸入：";
    cin >> guaranteeInput;

    if (guaranteeInput != 0 && guaranteeInput != 1) {
        cout << "輸入錯誤！\n";
        return 0;
    }

    initialGuaranteed = (guaranteeInput == 1);


    // ======================================
    // 開始計算
    // ======================================

    cout << "\n====================================\n";
    cout << "正在計算機率分布...\n";
    cout << "====================================\n";

    Result result = calculate(
        config,
        targetCount,
        initialPity,
        initialGuaranteed
    );


    // ======================================
    // 輸出結果
    // ======================================

    cout << "\n========== 計算結果 ==========\n";

    cout << "卡池：" << config.name << "\n";
    cout << "目標五星數量：" << targetCount << "\n";
    cout << "目前墊抽數：" << initialPity << "\n";

    cout << "目前保底狀態："
         << (initialGuaranteed ? "已保證目標" : "未保證目標")
         << "\n";

    cout << "\n平均所需抽數："
         << result.averagePulls << " 抽\n";

    cout << "\n========== 百分位數 ==========\n";

    double percentiles[] = {
        0.50, 0.75, 0.90, 0.95, 0.99
    };

    for (double p : percentiles) {

        int pulls = getPercentile(result.cdf, p);

        cout << p * 100 << "%：";

        if (pulls == -1) {
            cout << "無法計算\n";
        }
        else {
            cout << pulls << " 抽\n";
        }
    }


    // ======================================
    // 指定抽數成功率
    // ======================================

    cout << "\n========== 指定抽數成功率 ==========\n";

    int queryPulls;

    cout << "請輸入想查詢的抽數：";
    cin >> queryPulls;

    if (queryPulls < 0) {
        cout << "抽數不能小於 0！\n";
    }
    else {

        double rate = getSuccessRate(
            result.cdf,
            queryPulls
        );

        cout << queryPulls << " 抽內取得目標的機率："
             << rate * 100 << "%\n";
    }


    cout << "\n====================================\n";
    cout << "計算完成！\n";
    cout << "====================================\n";

    return 0;
}
