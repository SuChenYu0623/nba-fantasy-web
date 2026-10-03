# 隊伍視角、隊伍頁與每場價值 — 設計文件

- 日期：2026-10-03
- 狀態：已實作
- 範圍：三個 repo
  - `nba-fantasy-analysis`：名單寫進資料庫、12 隊交易建議、每場價值
  - `nba-fantasy-api`：隊伍相關 endpoint、`/api/moves` 加 `team`、估值加每場價值
  - `nba-fantasy-web`：交易頁隊伍切換、隊伍頁、估值頁每場排名
- 依據：`2026-10-03-inseason-moves-web-design.md`（季中估值與交易建議上網頁）、C 的 spec `nba-fantasy-analysis/docs/superpowers/specs/2026-10-03-waiver-trade-design.md`

## 1. 目標

1. 交易建議可以從聯盟任一隊的視角查看。
2. 新增隊伍頁：一隊每位球員的預測與本季實際數據，以及整隊加總與戰力。
3. 估值頁加「每場價值」排名，與整季價值並列，避免場數不確定的球星（例如上季受傷）只看整季排名被誤判。

### 1.1 成功標準

1. 交易頁可切換 12 隊，各隊的戰力、waiver、交易建議都正確顯示。
2. 隊伍頁可切換 12 隊與「預測／本季實際」，球員表與整隊加總正確；開季前「本季實際」顯示「開季後才有」。
3. 估值頁有「整季排名」與「每場排名」，兩者都可排序。
4. 三個 repo 的測試全數通過。

## 2. 已確認的決策

| 決策 | 結論 |
|---|---|
| 隊伍頁數據 | 預測＋本季實際都要，可切換 |
| 名單交付 | 分析端每次跑 C 時把 `rosters.csv` 現況寫進資料庫；API 只讀 |
| 12 隊建議 | 每次跑 C 時 12 隊各算一次，全部存下 |
| 每場價值 | 同一套 G-score，所有球員出賽場數視為相同；只算總分與排名，不算金額 |
| 本季實際數據 | API 直接由 `mart.fct_player_game` 彙總 |

## 3. 分析端（`nba-fantasy-analysis`）

### 3.1 資料表（Alembic migration `0006`）

- 新 schema `league`，表 `league.roster`：`team`、`player_id`、`name`、`yahoo_positions`、`slot`、`is_mine`（boolean）、`roster_order`（int，名單檔的列序，從 1 起算）、`updated_at`（timestamptz）。主鍵 `(player_id)`；API 依 `roster_order` 排序。
  - 每次 `moves.run` 在同一個 transaction 內整表刪除後重寫成 `rosters.csv` 現況。
- `projection.moves_run` 加欄 `team`（text，NOT NULL）：這組建議的視角隊伍。既有資料以 `my_team` 回填。
  - `my_team` 維持原意（使用者的隊伍）。
- `projection.player_value` 與 `projection.inseason_value` 加欄 `per_game_total`（double precision）、`per_game_rank`（int），可為 NULL（舊資料）；`value` 與季中快照寫入時一律填值（§3.3）。

### 3.2 12 隊建議

- `moves.run` 對 `league.roster` 中 12 隊各算一次 §C 的 `current`、`waiver`、`trades`（`LeagueState.me` 換成該隊），每隊寫入一組 `moves_run`（`team` ＝ 該隊）與子表。
- 12 組在同一個 transaction 內寫入，共用相同 `run_at`。
- 自由球員、k、資料來源、`rosters_dirty` 對 12 隊相同，每組照存。
- `nba-analysis moves` 的 markdown 報告維持只寫使用者的隊伍。
- `RunResult` 的訊息改為「wrote moves for 12 teams …」；`counts.moves_run` ＝ 12。

### 3.3 每場價值

- 在 `value_players` 之後，以同一份預測但把每位球員的 `games` 設為該次估值使用的週數（每週 1 場），再跑一次 `value_players`（同方法、同 τ²），取其 `total` 為 `per_game_total`、`rank` 為 `per_game_rank`。
- `nba-analysis value`（A）與季中快照（B）都寫入這兩欄。
- migration 加欄時允許 NULL；`value`、季中快照寫入時一律填值。API 讀到 NULL 時回傳 null（舊資料）。

## 4. API（`nba-fantasy-api`）

| Endpoint | 內容 |
|---|---|
| `GET /api/moves?season=&team=` | 加 `team`；省略時為 `my_team`。回應的 `run` 加 `team`；新增 `teams`：12 隊隊名（依 `league.roster` 首次出現順序）。`team` 不存在：404 `team <名稱> not found` |
| `GET /api/teams?season=` | `[{team, is_mine, expected_wins}]`；`expected_wins` 取該隊最新 `moves_run`，沒有則 null |
| `GET /api/teams/{team}?season=&view=` | 隊伍頁（§4.1） |
| `GET /api/valuations`、`/{player_id}` | 每位球員加 `per_game_total`、`per_game_rank`（可 null） |

- `league.roster` 不存在或為空：`/api/teams*` 回 404 `no league rosters; run nba-analysis moves --season <season>`。
- `view` 規則同估值頁（有季中快照預設 `inseason`）。

### 4.1 `GET /api/teams/{team}`

```json
{
  "team": "IU 信徒",
  "is_mine": true,
  "view": "preseason",
  "expected_wins": 6.40,
  "category_rates": { "fg_pct": 0.52, "...": 0 },
  "players": [
    {
      "player": {"player_id": "3975", "name": "Stephen Curry", "nba_team": "GS"},
      "slot": "PG", "yahoo_positions": "PG",
      "projection": {"per_game": {...PerGame...}, "weekly_games": 3.3, "categories": {...11 類...}, "rank": 13, "per_game_rank": 9, "dollars": 34.0},
      "actual": {"games": 0, "per_game": null}
    }
  ],
  "totals": {
    "projection": {"per_game": {...}, "weekly": {...}},
    "actual": {"per_game": {...}, "weekly": {...}, "weeks": 3} | null
  }
}
```

- `players` 依 `slot` 順序 PG、SG、G、SF、PF、F、C、Util、BN、IL，同 slot 依名單檔順序。
- `projection`：依 `view` 取季前或最新季中快照；球員沒有預測時為 null。
- `actual`：該季 `mart.fct_player_game` 的出賽場數與場均（`PerGame` 同詳細面板格式；命中率由總投進 ÷ 總出手，出手 0 為 null）；沒有出賽為 `{games: 0, per_game: null}`。
- `weekly_games`（每週預期出賽場數）：季中為剩餘場數 ÷ 剩餘週數（`end_date >= as_of` 的 fantasy 週），季前為預測場數 ÷ 該季週數；與 C 的週量口徑相同。
- `totals` 只計非 IL 球員，各有兩種口徑：
  - `per_game`（場均加總）：計數類為各球員場均相加；命中率為「場均投進」相加 ÷「場均出手」相加；DD 為各球員 DD 機率相加（每場預期雙十人數）。
  - `weekly`（每週總量）：預測為各球員「場均 × `weekly_games`」相加（命中率同樣以投進總和 ÷ 出手總和）；實際為開季以來總量 ÷ `weeks`，`weeks` ＝ 該季已開始的 fantasy 週數（`start_date <= 今天`，美東）。
  - `actual` 在全隊都沒有出賽時為 null。
- `category_rates`、`expected_wins` 取該隊最新 `moves_run`；沒有則 null。

## 5. 網頁（`nba-fantasy-web`）

### 5.1 共用：隊伍下拉選單

- 元件 `TeamSelect`：選項來自 `GET /api/teams`，你的隊標示「（我）」。選擇寫入網址參數。

### 5.2 交易建議頁

- 頁首加 `TeamSelect`（`?team=`，預設 `my_team`）。
- 戰力卡片標題改為「〈隊名〉戰力」；其餘內容改為該隊的建議。

### 5.3 隊伍頁（leftNav「隊伍」，`/teams` → 重新導向 `/teams/<我的隊>`，`/teams/:team`）

1. 頁首：`TeamSelect`、每週預期勝類數、「預測｜本季實際」切換（`?mode=`）。
2. 整隊：11 類，兩列——「每週總量」與「場均加總」。預測模式另顯示對 11 隊平均勝率（顏色同交易頁，與每週總量同口徑）；實際模式顯示實際平均每週與實際場均加總，勝率格顯示「—」。
3. 球員表：位置（slot）、球員、NBA 隊、Yahoo 位置，以及
   - 預測模式：PTS、REB、AST、ST、BLK、TO、3PTM、FG%、FT%、3P%、DD 機率、整季排名、每場排名、金額。
   - 實際模式：同樣的數據欄改為實際場均，另加「已出賽」。開季前整個實際模式顯示「開季後才有」。
   - 預測模式多一欄「每週場數」（`weekly_games`）。
   - 最後兩列為整隊「場均加總」與「每週總量」（`totals`）。
   - IL 球員整列淡化，不計入加總。
4. 點球員名字開共用詳細面板；沒有預測的球員不可點（同交易頁規則）。

### 5.4 估值頁

- 加「每場排名」欄（可排序）；原「排名」改名「整季排名」。值為 null 時顯示「—」。

## 6. 測試

| 對象 | 方式 |
|---|---|
| 分析端 | 12 組 `moves_run` 同一 transaction、`team` 正確；`league.roster` 整表覆寫；每場價值：兩位球員每場數據相同但場數不同時 `per_game_rank` 相同順位相鄰、`rank` 不同 |
| API | `/api/moves?team=` 預設與 404；`/api/teams` 清單與 `expected_wins`；隊伍頁 slot 排序、IL 不計加總、命中率加總算法、無預測與無出賽球員；估值新欄位 |
| 網頁 | `TeamSelect` 與網址參數；交易頁切換隊伍；隊伍頁兩模式、加總列、IL 淡化、開季前提示；估值頁每場排名排序與 null |

三個 repo 各開 branch，依序 analysis → API → web；API 變更後重新產生 `schema.d.ts`。

## 7. 不在範圍

- 每週對戰與先發安排（D）
- 歷史週次的實際數據
- 自訂交易試算
