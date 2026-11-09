# nba-fantasy-web

本機 fantasy 分析網站。資料來自 `nba-fantasy-api`。
設計文件：

- `docs/superpowers/specs/2026-10-03-valuation-page-design.md`
- `docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`（季中估值、交易建議）
- `docs/superpowers/specs/2026-10-03-teams-perspective-design.md`（隊伍視角、隊伍頁、每場排名）
- `nba-fantasy-analysis` repo 的 `docs/superpowers/specs/2026-10-04-weekly-matchup-design.md`（每週對戰與先發；本 repo 實作 §6.2、§6.3）
- `nba-fantasy-analysis` repo 的 `docs/superpowers/specs/2026-10-04-matchup-win-probability-design.md`（對戰頁改以本週勝率呈現；本 repo 實作 §5）
- `nba-fantasy-analysis` repo 的 `docs/superpowers/specs/2026-10-26-swap-simulator-design.md`（對戰頁的換人試算；本 repo 實作 §7）
- `nba-fantasy-analysis` repo 的 `docs/superpowers/specs/2026-11-09-yahoo-matchup-score-design.md`（當週真實比分、坐板凳建議與今日無建議；本 repo 實作 §5.5 的網頁部分）

## 安裝與啟動

```bash
pnpm install
cp .env.example .env     # VITE_API_BASE_URL 指向 nba-fantasy-api（`.env.example` 的值為 http://127.0.0.1:58000）
pnpm dev                 # http://127.0.0.1:55173
```

需要先啟動 `nba-fantasy-api`（見該 repo 的 README）。

## 頁面

| leftNav | 路徑 | 內容 |
|---|---|---|
| 球員估值 | `/valuations` | 季前／季中估值表（`?view=preseason` 或 `?view=inseason`）、整季與每場排名、球員詳細面板與估值走勢、可隱藏或標示已被選走的球員（`?hideRostered=1`、`?markRostered=1`） |
| 交易建議 | `/moves` | 最新一次 `nba-analysis moves` 的結果：任一隊（`?team=`，預設我的隊）的戰力、waiver、雙贏交易（金額差 ≤ +$10）與接近等值交易（金額差 ≤ +$5）；兩張表都附對方 ΔE |
| 隊伍 | `/teams/<隊名>` | 一隊每位球員的預測或本季實際數據（`?mode=projection` 或 `?mode=actual`）、整隊加總與勝率、球員詳細面板；`/teams` 導向我的隊 |
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手、本週勝率與領先／拉鋸／落後的類別數、11 類目前與預估數量、勝率與標籤（領先／拉鋸／落後）、每日先發（已鎖定的日子淡化；建議坐板凳的格子附本週勝率增量）、streaming 建議（依本週勝率變化）、換人試算（選丟掉與簽入的球員，比較換人前後的各類別與本週勝率；Streaming 每列可一鍵帶入）、本週各組對戰（左方隊伍的三組類別數與雙方本週勝率）、球員詳細面板；抓不到 Yahoo 比分的日子只顯示「今日無建議」與原因，收起類別、每日先發、streaming 與換人試算 |

## 指令

| 指令 | 作用 |
|---|---|
| `pnpm dev` | 開發伺服器（port 55173） |
| `pnpm test` | Vitest |
| `pnpm lint` | oxlint |
| `pnpm build` | 型別檢查 ＋ 打包 |
| `pnpm gen:api` | 由執行中的 API（`/openapi.json`）重新產生 `src/api/schema.d.ts` |

## 新增功能

在 `src/app/navItems.ts` 加一筆，並在 `src/app/routes.tsx` 加對應路由。
