# 球員估值頁 — 設計文件

- 日期：2026-10-03
- 狀態：已實作
- Repo：`nba-fantasy-web`（新專案）
- API 契約：`nba-fantasy-api` 的 `docs/superpowers/specs/2026-10-03-valuation-api-design.md` §4

## 1. 目標

本機使用的 fantasy 分析網站。左側 leftNav 切換功能；第一個功能是**球員估值頁**：唯讀呈現 `nba-analysis` 算出的季前估值排名，用於 2026-10-20 前的拍賣準備。

### 1.1 成功標準

1. `pnpm dev` 啟動於 `http://127.0.0.1:55173`，leftNav 有「球員估值」，點擊進入估值頁。
2. 估值頁載入 API 回傳的所有球員（開發資料庫 496 位），預設依金額由高到低。
3. 排序、位置篩選、名字搜尋、「只顯示 ≥ $1」都能運作，且可同時組合。
4. 點擊任一列開啟右側詳細面板，顯示該球員的預測每場數據。
5. API 錯誤時顯示後端訊息；`pnpm test` 全數通過。

## 2. 已確認的決策

| 決策 | 結論 |
|---|---|
| 範圍 | 唯讀估值排名表（拍賣追蹤、調整檔編輯之後另做） |
| 技術 | React ＋ Vite ＋ TypeScript、pnpm、React Router、TanStack Query、TanStack Table、shadcn/ui ＋ Tailwind、`openapi-fetch` ＋ `openapi-typescript` |
| 資料處理 | API 一次回傳該季所有球員；排序、篩選、搜尋都在前端 |
| 型別 | 由 API 的 `/openapi.json` 產生 `src/api/schema.d.ts`，commit 進 git |
| Port | 開發伺服器 `55173`；API 網址放 `.env` 的 `VITE_API_BASE_URL`，只 commit `.env.example`（其值為 `http://127.0.0.1:58000`）；程式碼不設預設值，未設定時頁面提示「`VITE_API_BASE_URL` 未設定，請 `cp .env.example .env`」 |
| 部署、登入 | 不在本期 |

## 3. 版面

```
┌────────────┬──────────────────────────────────────────────┐
│ leftNav    │ 頁首：2026-27 季 · 方法 G-score · 產出時間 · hash │
│            ├──────────────────────────────────────────────┤
│ ● 球員估值 │ 篩選列：[位置 全部/G/F/C] [搜尋名字] [□ 只顯示 ≥ $1] [□ 隱藏已被選走的球員] [□ 標示已被選走的球員] │
│            ├──────────────────────────────────────────────┤
│            │ 估值表格                                       │
│            │                                     ┌─────────┤
│            │                                     │ 詳細面板 │
└────────────┴─────────────────────────────────────┴─────────┘
```

- leftNav 的項目由一份設定陣列（名稱、路徑、圖示）產生；新增功能只需加一筆並加一個路由。
- 目前項目：「球員估值」（`/valuations`）、「交易建議」（`/moves`，見 `2026-10-03-inseason-moves-web-design.md` §5.2）、「隊伍」（`/teams`）、「對戰」（`/matchup`，見 `nba-fantasy-analysis` 的 `2026-10-04-weekly-matchup-design.md` §6.3，本週勝率版面依 `2026-10-04-matchup-win-probability-design.md` §5，換人試算依 `2026-10-26-swap-simulator-design.md` §7，坐板凳建議與今日無建議依 `2026-11-09-yahoo-matchup-score-design.md` §5.5）。
- 路由：`/` 導向 `/valuations`。

## 4. 估值頁

### 4.1 頁首

顯示 `meta`：季別（`2027` 顯示為「2026-27」）、方法（`g` → 「G-score」、`z` → 「Z-score」）、產出時間（本地時間）、`params_hash`、「156 人 ≥ $1 · 共 496 人」。

「季前｜季中」切換（網址參數 `?view=`）見 `2026-10-03-inseason-moves-web-design.md` §5.1；季中模式在頁首加「快照 2026-11-03」。

### 4.2 表格欄位

| 欄位 | 來源 | 顯示 |
|---|---|---|
| 整季排名 | `rank` | 整數 |
| 每場排名 | `per_game_rank` | 整數（所有球員出賽場數視為相同的排名）；`null`（舊資料）顯示「—」，排序時不論升降冪都排最後 |
| 球員 | `name` | 文字 |
| 隊 | `team` | 縮寫；`null` 顯示「—」 |
| 位置 | `position` | G／F／C；`null` 顯示「—」 |
| 金額 | `dollars` | `$` ＋ 四捨五入整數；0 顯示「$0」並淡化整列 |
| 總分 | `total` | 小數 2 位 |
| FG% FT% 3PTM 3P% PTS REB AST ST BLK TO DD | `categories.*` | 小數 2 位；背景色依分數：正值綠、負值紅，深淺與絕對值成正比，±3 以上取最深 |
| 分鐘 | `minutes` | 小數 1 位；`adjusted` 為 true 時旁加標記（tooltip「已人工調整」）；`null` 顯示「—」 |
| 場數 | `games` | 整數；`null` 顯示「—」 |

- 季中模式：「金額」標為「剩餘金額」；「場數」換成「已出賽」「剩餘場數」兩欄（季中的 `games` 即剩餘場數）。
- 預設排序：金額由高到低；每一欄可點擊切換升冪、降冪（不提供取消排序）；文字欄位以 `localeCompare` 排序。篩選結果為空時排序狀態保留。
- 表格欄位標頭固定在頂端，捲動時不消失。

### 4.3 篩選列

- 位置：全部、G、F、C（比對 `position` 字串的第一個字母）。
- 搜尋：名字包含輸入文字，不分大小寫，忽略重音符號（例如輸入 `jokic` 可找到 `Jokić`）。
- 「只顯示 ≥ $1」：預設關閉。
- 「隱藏已被選走的球員」：預設關閉；勾選後只留下 `fantasy_team` 為 null（free agent）的球員。
- 「標示已被選走的球員」：預設關閉；勾選後，其他隊的球員整列灰底（`bg-muted`）、我的隊的球員整列淺藍底（`bg-sky-50`，深色模式 `bg-sky-950`），球員名字旁以小字灰色顯示所屬隊名。與「≥ $1」淡化並存時背景與淡化疊加。與「隱藏」同時勾選時沒有可見效果。
- 這兩個選項存在網址（`?hideRostered=1`、`?markRostered=1`），關閉時不出現在網址；切換季前／季中時保留。
- 以上同時作用；結果為空時顯示「沒有符合的球員」。

### 4.4 詳細面板

點擊表格列從右側滑出，呼叫 `GET /api/valuations/{player_id}`：

- 標頭：名字、隊、位置、整季排名、金額。
- 預測：上場時間、出賽場數（含人工調整標記）。
- 每場數據：PTS、REB、AST、ST、BLK、TO、3PTM；FG（投進／出手／命中率）、FT（同）、3P（同）；DD 機率（百分比）。命中率為 `null` 時顯示「—」。
- 11 類分數（同表格配色）。
- 可用關閉按鈕或 Esc 關閉；面板開啟時表格仍可捲動、點擊其他列會切換內容。
- 季中模式：「預測」顯示「剩餘 N 場」，並加估值走勢圖（`GET /api/valuations/{player_id}/history`）；快照少於 2 天時顯示「資料累積中」。見 `2026-10-03-inseason-moves-web-design.md` §5.1。
- 交易建議頁、隊伍頁、對戰頁點球員名字也開同一個面板（`PlayerDrawer` 重用）。交易建議頁與對戰頁的檢視取該季的預設（有快照為季中）；隊伍頁取隊伍頁回應的 `view`，季別取 `GET /api/valuations/meta`（最新季）。

### 4.5 狀態

| 狀態 | 顯示 |
|---|---|
| 載入中 | 表格骨架 |
| API 回 404／503 | 錯誤區塊顯示 `detail` 原文 |
| `VITE_API_BASE_URL` 未設定 | 「`VITE_API_BASE_URL` 未設定，請 `cp .env.example .env`」 |
| 網路錯誤（API 未啟動） | 「無法連線到 API（`VITE_API_BASE_URL`）」 |

## 5. 架構

```
nba-fantasy-web/
├── .env.example
├── index.html
├── package.json               # scripts: dev（port 55173）、build、test、gen:api
├── vite.config.ts
├── src/
│   ├── main.tsx
│   ├── app/                   # Layout（leftNav ＋ Outlet）、navItems、routes
│   ├── api/                   # schema.d.ts（產生）、client.ts（openapi-fetch、錯誤訊息轉換 unwrap）
│   ├── components/ui/         # shadcn/ui 元件（chart 使用 Recharts）
│   └── features/valuation/
│       ├── ValuationPage.tsx
│       ├── ValuationTable.tsx
│       ├── FilterBar.tsx
│       ├── MetaBar.tsx
│       ├── ViewToggle.tsx
│       ├── PlayerDrawer.tsx
│       ├── ValueTrend.tsx
│       ├── queries.ts         # TanStack Query hooks
│       ├── filters.ts         # 篩選與搜尋（純函式）
│       └── format.ts          # 數字、金額、分數配色（純函式）
└── src/**/*.test.ts(x)
```

- `src/features/moves/`：交易建議頁（`/moves`）；詳細面板重用 `features/valuation/PlayerDrawer.tsx`。
- `src/features/teams/`：隊伍頁（`/teams/:team`，`/teams` 導向我的隊）與隊伍下拉選單 `TeamSelect`（`GET /api/teams`，交易建議頁、對戰頁共用）。
- `src/features/matchup/`：對戰頁（`/matchup?team=`，`GET /api/matchup`），依 `nba-fantasy-analysis` 的 `docs/superpowers/specs/2026-10-04-weekly-matchup-design.md` §6.3 、`docs/superpowers/specs/2026-10-04-matchup-win-probability-design.md` §5、`docs/superpowers/specs/2026-10-26-swap-simulator-design.md` §7 與 `docs/superpowers/specs/2026-11-09-yahoo-matchup-score-design.md` §5.5；隊伍下拉選單共用 `TeamSelect`。
- `pnpm gen:api`：`openapi-typescript http://127.0.0.1:58000/openapi.json -o src/api/schema.d.ts`（API 需先啟動）。

## 6. 測試

| 對象 | 方式 |
|---|---|
| `filters.ts`、`format.ts` | Vitest 單元測試（位置篩選、重音不敏感搜尋、≥ $1、分數配色邊界、金額格式） |
| 估值頁 | Vitest ＋ React Testing Library ＋ MSW：載入後依金額排序、點欄位切換排序、篩選組合、空結果訊息、點列開啟面板並顯示每場數據、404 顯示 `detail` |
| leftNav | 點擊導向 `/valuations`、目前頁面高亮 |

## 7. 不在本期範圍

- 拍賣即時追蹤、調整檔編輯（之後作為 leftNav 新項目）
- 部署、登入、E2E 測試
- 行動裝置版面（以桌面寬度為準）
