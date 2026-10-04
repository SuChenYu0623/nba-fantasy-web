# 季中估值與交易建議上網頁 — 設計文件

- 日期：2026-10-03
- 狀態：已實作
- 範圍：三個 repo
  - `nba-fantasy-analysis`：C 的結果寫入資料庫，`nba update` 自動重算。
  - `nba-fantasy-api`：新增與擴充只讀 endpoint。
  - `nba-fantasy-web`：估值頁加季中切換與走勢圖，新增「交易建議」頁。
- 依據：
  - B 的 spec `nba-fantasy-analysis/docs/superpowers/specs/2026-10-03-inseason-update-design.md`
  - C 的 spec `nba-fantasy-analysis/docs/superpowers/specs/2026-10-03-waiver-trade-design.md`
  - 現有估值頁 `docs/superpowers/specs/2026-10-03-valuation-page-design.md`
  - 現有 API `nba-fantasy-api/docs/superpowers/specs/2026-10-03-valuation-api-design.md`

## 1. 目標

在網頁上查看：

- B 的剩餘賽季估值與個別球員的估值走勢。
- C 的我隊戰力、waiver 建議與交易建議。

所有資料由分析端寫入資料庫，API 只讀。

### 1.1 成功標準

1. 開季前：
   - 估值頁停在「季前」，「季中」按鈕停用。
   - 交易建議頁顯示以 A 季前預測算出的最新建議。
2. 有季中快照時：
   - 估值頁預設「季中」，顯示快照日期、已出賽與剩餘場數。
   - 詳細面板顯示估值走勢。
3. `nba update` 每天在季中快照後重算 C；網頁顯示當天結果。
4. 三個 repo 的測試全數通過。

## 2. 已確認的決策

| 決策 | 結論 |
|---|---|
| 範圍 | 季中估值＋交易建議，同一份 spec |
| C 結果交付 | C 寫進資料庫，API 只讀 |
| C 重算時機 | 每日 `nba update` 自動（季中快照之後）＋可手動 `nba-analysis moves` |
| 估值頁 | 現有頁加「季前｜季中」切換；詳細面板加估值走勢圖；leftNav 另加「交易建議」 |

## 3. 分析端（`nba-fantasy-analysis`）

### 3.1 資料表（Alembic migration `0005`）

| 表 | 主鍵 | 欄位 |
|---|---|---|
| `projection.moves_run` | `id`（bigserial） | `season`、`run_at`（timestamptz）、`source`（text，例如「B 季中快照 2026-11-03」）、`as_of`（date，可 NULL；A 來源時為 NULL）、`my_team`、`variance_scale`、`expected_wins`、`category_rates`（jsonb，11 類→勝率）、`rosters_dirty`（boolean） |
| `projection.moves_waiver` | `(run_id, rank)` | `add_id`、`drop_id`、`delta`、`gain_cat`（可 NULL）、`loss_cat`（可 NULL） |
| `projection.moves_trade` | `(run_id, kind, rank)` | `kind`（`main`／`near_even`）、`team`、`give_ids`（text[]）、`get_ids`（text[]）、`fill_id`、`drop_id`（皆可 NULL）、`delta`、`gain_cat`、`loss_cat`、`dollar_diff` |
| `projection.moves_missing` | `(run_id, player_id)` | `team` |

- `run_id` 參照 `moves_run(id)`，`ON DELETE CASCADE`。
- 每次執行在單一 transaction 內新增一組；不刪除舊資料。
- `gain_cat`／`loss_cat` 為 NULL 對應報告中的「—」。

### 3.2 執行

- `nba-analysis moves`：照舊產出 markdown 報告，並把同一份結果寫入資料庫。
- `nba update`：在季中快照（B）之後呼叫同一個函式 `analysis.moves.run(conn, season, ...)`。
  - **略過**：`league/rosters.csv`、`league/league.json` 或 `params.json` 的 `moves` 區塊不存在。原因寫入 `raw.ingest_run.args.moves`，不算錯誤。
  - **失敗**：寫入 `raw.ingest_run.errors`，狀態 `partial`，不擋備份。
  - **成功**：`args.moves` 記錄訊息；`counts.moves_run` ＝ 1。
- 預測來源同 C：該季有 B 快照用最新快照，否則用 A 季前預測（開季前每天也會重算）。

## 4. API（`nba-fantasy-api`）

全部只讀；錯誤格式同現有 API（`ErrorDetail`，404／503）。

| Endpoint | 回應 |
|---|---|
| `GET /api/valuations/meta?season=&view=` | 現有欄位，加 `view`（`preseason`／`inseason`）、`as_of`（季中快照日期，季前為 null）、`has_inseason`（該季是否有快照） |
| `GET /api/valuations?season=&view=` | `meta` ＋ `players`。`inseason` 讀最新快照的 `inseason_value`／`inseason_projection`；每位球員加 `games_played`、`games_remaining`（季前為 null）。`games` 在季中為剩餘場數，與 B 一致 |
| `GET /api/valuations/{player_id}?season=&view=` | 詳細面板；`projection` 依 `view` 取季前或季中快照 |
| `GET /api/valuations/{player_id}/history?season=` | 該季每個快照日的 `{as_of, dollars, rank, total}`，依日期升冪；沒有快照時回空陣列 |
| `GET /api/moves?season=` | 最新一次 `moves_run` 的完整結果（見下） |

- `view` 省略時：該季有季中快照 → `inseason`，否則 `preseason`。
- `view=inseason` 但該季沒有快照：404，`detail`：`season 2027 has no in-season snapshot yet`。
- `GET /api/moves` 回應：
  - `run`：`season`、`run_at`、`source`、`as_of`、`my_team`、`variance_scale`、`expected_wins`、`category_rates`、`rosters_dirty`
  - `waiver`：`[{rank, add, drop, delta, gain_cat, loss_cat}]`
  - `trades`：`{main: [...], near_even: [...]}`，每筆 `{rank, team, give: [...], get: [...], fill, drop, delta, gain_cat, loss_cat, dollar_diff}`
  - `missing`：`[{player, team}]`
  - 所有球員欄位展開為 `{player_id, name, nba_team}`（`name` 取 `mart.dim_player.display_name`，`nba_team` 取 `mart.dim_team.abbreviation`，查不到為 null）。
  - 該季沒有任何 `moves_run`：404，`detail`：`no moves for season 2027; run nba-analysis moves --season 2027`。

## 5. 網頁（`nba-fantasy-web`）

### 5.1 估值頁

- 頁首加「季前｜季中」切換。
  - 有快照時預設季中，並顯示快照日期。
  - 沒有快照時，季中按鈕停用，tooltip「開季後才有季中估值」。
- 切換寫入網址參數 `?view=preseason|inseason`；重新整理或分享連結時保持。
- 切換檢視時保留舊表直到新資料到達（不閃骨架），按鈕立即反映所選檢視；資料換檢視時排序回預設（金額由高到低）。
- 季中模式：
  - 表格加「已出賽」「剩餘場數」兩欄，取代「場數」（季中的 `games` 即剩餘場數）。
  - 金額欄標為「剩餘金額」。
- 詳細面板：
  - 季中模式時加估值走勢圖（橫軸快照日期、縱軸金額）。
  - 快照少於 2 天時顯示「資料累積中」。
- 圖表：shadcn/ui 的 Chart 元件（Recharts）。

### 5.2 交易建議頁（leftNav「交易建議」，`/moves`）

1. **頁首**：資料來源、計算時間（本地時間）、k。
   - `rosters_dirty` 時黃色提示「名單檔有未 commit 的修改」。
   - `run_at` 早於 2 天前時提示「建議可能過時」。
2. **我隊戰力**：每週預期勝類數（大字，`/ 11`），以及 11 類平均勝率。之後改為可切換隊伍、標題「〈隊名〉戰力」，見 `2026-10-03-teams-perspective-design.md` §5.2。
   - 背景色以 0.5 為中心：高於 0.5 綠、低於 0.5 紅，深淺與距離成正比，0.5±0.3 以上取最深。
3. **Waiver 建議**表：撿、丟、ΔE、改善最多、變差最多（NULL 顯示「—」）。
4. **交易建議**：
   - 分頁「雙贏」（分析端上限金額差 ≤ +$10）與「接近等值（≤ +$5）」（2026-10-04 起取代「全部」與「接近等值」，見 `2026-10-04-win-win-trades-design.md` §5）。
   - 欄位：對象、給出、收到、補入、丟掉、ΔE、對方 ΔE、改善最多、變差最多、金額差。對方 ΔE 格式同 ΔE，null 顯示「—」。
5. **找不到預測的球員**：名字與所屬隊；沒有時不顯示這個區塊。

- 點表格中的球員名字，開啟估值頁同一個詳細面板（元件重用），預設季中（沒有快照則季前）。檢視尚未載入，或該球員沒有預測（缺球員清單、名字為 null）時，名字是純文字不可點。
- 表格依 API 回傳的名次排列，不提供排序或篩選。
- Waiver 或接近等值分頁沒有資料時顯示「沒有建議」；雙贏分頁沒有資料時顯示「沒有雙贏的交易」。
- 狀態：
  - 載入中：骨架。
  - 404：顯示 `detail`。
  - 網路錯誤：同估值頁。

## 6. 測試

| 對象 | 方式 |
|---|---|
| 分析端 | `moves_*` 寫入一組、多次執行並存；`nba update` 的成功、略過、失敗與 `ingest_run` 紀錄 |
| API | 測試資料庫：`view` 預設與切換、季中欄位、無快照 404、history 排序與空陣列、`/api/moves` 名字對應與 404 |
| 網頁 | MSW：切換與網址參數、季中欄位、停用狀態、走勢圖與「資料累積中」、交易頁分頁（雙贏、接近等值）與對方 ΔE 欄、過時與未 commit 提示、點名字開面板 |

三個 repo 各開一條 branch，依序實作：analysis → API → web。API 契約變動後執行 `pnpm gen:api` 更新型別。

## 7. 不在本期範圍

- 網頁上編輯名單、觸發重算
- 歷次 C 結果比較
- 交易表互動篩選與排序
