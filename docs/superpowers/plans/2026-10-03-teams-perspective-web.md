# 隊伍視角、隊伍頁與每場排名（網頁）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 估值頁加「每場排名」欄（原「排名」改名「整季排名」）；交易建議頁可用隊伍下拉選單切換 12 隊（`?team=`）；新增 leftNav「隊伍」頁（`/teams/:team`），顯示一隊每位球員的預測或本季實際數據與整隊加總。

**Architecture:**
- 型別：同上一份 plan，由 API repo 的 FastAPI app 物件直接匯出 OpenAPI（不啟動 API、不連資料庫），再用 `openapi-typescript` 產生 `src/api/schema.d.ts`。
- 新 feature 目錄 `src/features/teams/`：
  - `queries.ts`：`useTeams()`（`GET /api/teams`）、`useTeamDetail(team)`（`GET /api/teams/{team}`；openapi-fetch 會對 path 參數做 `encodeURIComponent`）。
  - `TeamSelect.tsx`：原生 `<select>`，選項來自 `useTeams()`，我的隊標「（我）」；只回呼 `onChange`，由頁面寫網址（交易建議頁寫 `?team=`、隊伍頁換路徑）。
  - 隊伍頁：`TeamsRedirect`（`/teams` → `/teams/<我的隊>`）、`TeamPage`（頁首、`?mode=`）、`ModeToggle`、`TeamTotalsCard`（整隊）、`TeamPlayersTable`（球員表與兩列加總）。
  - `format.ts`：`teamPath`、數據欄順序 `STAT_FIELDS`、`formatField`。
- 交易建議頁：`useMoves(team?)` 帶 `team` 查詢；頁首加 `TeamSelect`；`MyTeamCard` 改名 `TeamStrengthCard`，標題「〈隊名〉戰力」。
- 估值頁：`ValuationTable` 加 `per_game_rank` 欄（null 轉 `undefined`，以 TanStack Table 的 `sortUndefined: "last"` 固定排最後）。
- 隊伍頁的詳細面板重用 `PlayerDrawer`：檢視取隊伍頁回應的 `view`；`TeamDetail` 沒有季別，季別取 `GET /api/valuations/meta`（省略 season，API 取最新季，與隊伍頁省略 season 時同一季）。
- 表格沿用交易建議頁的 `SimpleTable`／`Td`（純 HTML table，不排序）；勝率配色沿用 `rateBackground`；數字格式沿用 `formatStat`、`formatPct`、`formatDollars`、`categoryLabel`。

**Tech Stack:** pnpm、Vite 8、React 19、TypeScript、React Router 8、TanStack Query 5、TanStack Table 9、shadcn/ui ＋ Tailwind 4、openapi-fetch、openapi-typescript、Vitest 5、React Testing Library、user-event、MSW 3（全部已安裝，不新增套件）

**Spec:** `docs/superpowers/specs/2026-10-03-teams-perspective-design.md`（本 repo），只實作 §5（網頁）與 §6 的網頁列。

API 回應形狀以 API plan 為準：`/Users/admin/Desktop/workRepo2/nba-fantasy-api/docs/superpowers/plans/2026-10-03-teams-perspective-api.md`（檔尾「完成後的回應形狀」）：
- `PlayerValuation` 加 `per_game_total: number | null`、`per_game_rank: integer | null`。
- `MovesRun` 加 `team: string`；`Moves` 加 `teams: string[]`；`GET /api/moves` 加 query `team`。
- `GET /api/teams` → `TeamSummary[]`：`{team, is_mine, expected_wins: number | null}`。
- `GET /api/teams/{team}?season=&view=` → `TeamDetail`：`{team, is_mine, view, expected_wins | null, category_rates: Categories | null, players: TeamPlayer[], totals: TeamTotals}`；`TeamPlayer`：`{player: PlayerRef, slot, yahoo_positions, projection: TeamPlayerProjection | null, actual: ActualStats}`；`TeamPlayerProjection`：`{per_game: PerGame, weekly_games, categories, rank, per_game_rank | null, dollars}`；`ActualStats`：`{games, per_game: PerGame | null}`；`TeamTotals`：`{projection: {per_game, weekly}, actual: {per_game, weekly, weeks} | null}`。
- 加總列的 `PerGame.dd_rate` 是「每場（每週）預期雙十人次」，不是機率。

### 已決定的模糊點

1. 隊伍下拉選單用原生 `<select>`（專案沒有 shadcn Select，不為此加元件）。
2. `TeamSelect` 在隊伍清單載入前或 `/api/teams` 失敗時不顯示（交易建議頁照常運作，例如分析端 migration `0006` 前）。
3. 網址上的隊名不在清單中：選單顯示停用的「選擇隊伍」，頁面顯示 API 的 `detail`（`team <名稱> not found`），選任一隊可恢復。
4. 交易建議頁 `?team=` 為空字串視同省略（API 預設 `my_team`）。
5. 隊伍頁換隊時保留 `?mode=`；`?mode=` 不合法視同 `projection`。
6. `/teams` 重新導向：清單中沒有 `is_mine` 時導向第一隊；`/api/teams` 失敗時顯示 `detail`。
7. 「開季後才有」的判定：該模式的 `totals.actual` 為 null（API 在非 IL 球員都沒出賽或尚無已開始的週時回 null），整個實際模式（整隊與球員表）只顯示這句。
8. 整隊與球員表的數據欄順序同 spec §5.3 球員表：PTS REB AST ST BLK TO 3PTM FG% FT% 3P% DD；整隊區三列依序為「每週總量」「場均加總」「勝率」；`category_rates` 為 null（沒有 moves run）或實際模式時勝率格顯示「—」且不上色。
9. 加總列的 DD 以數字（小數 1 位）顯示人次；球員列的「DD機率」以百分比顯示。
10. 「每週場數」放在「DD機率」之後、「整季排名」之前；球員表加總列在非數據欄留空白。
11. 實際模式在整隊表下方加一行「每週總量為開季以來 N 週的平均」（`weeks`）。
12. 隊伍頁球員名字：有預測且季別已載入才可點；NBA 隊為 null 顯示「—」。
13. 隊伍頁不提供「季前｜季中」切換，用 API 預設檢視（spec 未要求）。
14. 詳細面板的標頭「排名 N」不改（spec §5.4 只要求估值表改名）。
15. 交易建議頁換隊時不保留舊資料（顯示骨架），與隊伍頁一致。

## Global Constraints

- **環境**
  - repo：`/Users/admin/Desktop/workRepo2/nba-fantasy-web`；所有工作在分支 `feat/teams-perspective`（Task 1 Step 1 由 `main` 建立）。
  - Node 24；套件管理只用 pnpm。
- **Port**：開發伺服器 `127.0.0.1:55173`；API 在 `58000`。本 plan 不需要啟動任何伺服器。
- **API 位址**：只來自 `import.meta.env.VITE_API_BASE_URL`，值放 `.env`；只 commit `.env.example`；程式碼不得寫死任何 URL。
- **前置條件**
  - API repo 必須已實作 API plan 的五個 task（route 中有 `/teams` 與 `/teams/{team}`，schemas 有 `TeamDetail`、`ActualTotals`）。
  - 不需要已 merge、也不需要 API 在執行。
  - 找不到時停止並回報 BLOCKED，不可手寫型別。
- **產生的檔案**：`src/api/schema.d.ts` 只能由 `openapi-typescript` 產生，不可手改。
- **依賴**：不新增任何套件（`package.json`、`pnpm-lock.yaml` 不動）。
- **介面文字**
  - 繁體中文。
  - 11 類標籤重用 `CATEGORY_LABELS`／`categoryLabel`（`FG% FT% 3PTM 3P% PTS REB AST ST BLK TO DD`）。
  - NULL 一律顯示「—」。
  - 我的隊在選單標「（我）」；交易建議頁戰力卡片標題「〈隊名〉戰力」；leftNav「隊伍」；模式按鈕「預測」「本季實際」；開季前「開季後才有」。
- **新版套件寫法**
  - TanStack Table 9 以 `node_modules/@tanstack/react-table/skills/*/SKILL.md` 為準。
  - MSW 3 匯入 `msw/http`、`msw/node`。
  - 實際 API 與本 plan 不符時，以套件說明調整，並在報告中寫明。
- **QueryClient**：`retry: false`，既有決策，不改。
- **品質**
  - 不留死碼；不過度設計：不加抽象層，不為未來加參數。
  - 重用既有 format 函式，不重寫同功能的函式。
  - `pnpm test` 不可有 React act warning 或 console error（Recharts 在 jsdom 量不到尺寸的 `console.warn` 不算）。
- **驗證**：每個 task 結束前，`pnpm test`、`pnpm build`、`pnpm lint` 都要通過。
- **Commit 與文件**
  - 改 code 的同一個 commit 內，同步更新因此失真的文件（`README.md`、`docs/superpowers/specs/*.md`）。
  - commit message 結尾加執行者 harness 指定的 `Co-Authored-By:` trailer。本 plan 範例寫 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`；subagent 換成自己環境給的那一行。

## Review Focus

1. **隊名含空白與中文（例如 `IU 信徒`）出現在網址與 API 路徑**
   - 預期：`/teams/IU%20%E4%BF%A1%E5%BE%92` 正確解碼成 `IU 信徒`；送到 API 的路徑是編碼後的 `/api/teams/IU%20%E4%BF%A1%E5%BE%92`；交易建議頁 `?team=IU%20信徒` 同樣正確。
   - 測試：Task 4 `format.test.ts` 的 `encodes team names in the path`、`queries.test.tsx` 的 `requests the team detail with the name encoded in the path`、`TeamPage.test.tsx` 的 `switching team keeps the mode and encodes the team name`；Task 3 `keeps the team from the URL`。
2. **網址上的隊名不存在（打錯、隊名改過的舊連結）**
   - 預期：顯示 API 的 `detail`（`team Nobody not found`）；選單顯示「選擇隊伍」，選任一隊可恢復。
   - 測試：Task 3 `unknown team shows the API detail and the select recovers`；Task 4 `unknown team shows the API detail and the select recovers`。
3. **開季前切到「本季實際」**
   - 預期：只顯示「開季後才有」，不顯示空表或全「—」的表，也不報錯。
   - 測試：Task 4 `actual mode before the season shows 開季後才有`；Task 5 `actual mode before the season hides the player table`。
4. **舊資料：沒有 moves run（`expected_wins`、`category_rates` 為 null）、估值沒有每場價值（`per_game_rank` 為 null）**
   - 預期：顯示「—」，勝率格不上色；估值頁每場排名排序時 null 一律在最後。
   - 測試：Task 2 `sorts by per-game rank with nulls last in both directions`、`shows per-game rank next to the season rank with dash for null`；Task 4 `shows dashes without a moves run`；Task 5 `lists players with projection columns`（IL 球員 `per_game_rank` null）。
5. **`/api/teams` 失敗（分析端尚未跑 migration `0006`，沒有名單）**
   - 預期：交易建議頁照常顯示（沒有隊伍選單、沒有錯誤區塊）；`/teams` 顯示 API 的 `detail`。
   - 測試：Task 3 `hides the team select when the team list fails`；Task 4 `/teams shows the API detail when there are no rosters`。

---

## 檔案結構

| 檔案 | 職責 | Task |
|---|---|---|
| `src/api/schema.d.ts` | 產生的型別 | 1 |
| `src/test/fixtures.ts` | `VALUATIONS` 每場價值欄、`MOVES.run.team`、`MOVES.teams`、`TEAMS`、`TEAM`、`TEAM_INSEASON` | 1、3、4 |
| `src/test/server.ts` | `/api/moves` 依 `team` 回應、`/api/teams`、`/api/teams/:team`、`withInseason()` 加隊伍頁 | 3、4 |
| `src/features/valuation/ValuationTable.tsx` | 「整季排名」「每場排名」欄 | 2 |
| `src/features/valuation/queries.ts` | `useValuationMeta(season, enabled?)` | 5 |
| `src/features/teams/queries.ts`（新） | `useTeams()`、`useTeamDetail(team)`；型別 `TeamSummary`、`TeamDetail`、`TeamPlayer`、`PerGame` | 3、4、5 |
| `src/features/teams/TeamSelect.tsx`（新） | 隊伍下拉選單 | 3 |
| `src/features/teams/format.ts`（新） | `teamPath`、`STAT_FIELDS`、`formatField` | 4 |
| `src/features/teams/TeamsRedirect.tsx`（新） | `/teams` → 我的隊 | 4 |
| `src/features/teams/ModeToggle.tsx`（新） | 「預測｜本季實際」與型別 `Mode` | 4 |
| `src/features/teams/TeamTotalsCard.tsx`（新） | 整隊：每週總量、場均加總、勝率 | 4 |
| `src/features/teams/TeamPage.tsx`（新） | 頁面組裝、`?mode=`、換隊、詳細面板 | 4、5 |
| `src/features/teams/TeamPlayersTable.tsx`（新） | 球員表與兩列加總、IL 淡化 | 5 |
| `src/features/moves/queries.ts` | `useMoves(team?)` | 3 |
| `src/features/moves/MyTeamCard.tsx` → `TeamStrengthCard.tsx` | 「〈隊名〉戰力」 | 3 |
| `src/features/moves/MovesPage.tsx` | `?team=`、`TeamSelect` | 3 |
| `src/app/navItems.ts`、`src/app/routes.tsx` | leftNav「隊伍」、`/teams`、`/teams/:team` | 4 |
| `README.md`、`docs/superpowers/specs/*.md` | 同 commit 更新 | 2、3、4、5 |

---

### Task 1: 重新產生 API 型別

**Files:**
- Modify: `src/api/schema.d.ts`（產生）
- Modify: `src/test/fixtures.ts`

**Interfaces:**
- Consumes: API repo 的 `nba_fantasy_api.main.app`（FastAPI 物件；`app.openapi()` 回傳 OpenAPI dict）。
- Produces:
  - `components["schemas"]`：`PlayerValuation`（加 `per_game_total: number | null`、`per_game_rank: number | null`）、`MovesRun`（加 `team: string`）、`Moves`（加 `teams: string[]`）、`TeamSummary`、`TeamPlayerProjection`、`ActualStats`、`TeamPlayer`、`ProjectionTotals`、`ActualTotals`、`TeamTotals`、`TeamDetail`、`PerGame`、`Categories`。
  - paths：`/api/teams`、`/api/teams/{team}`（path `team: string`；query `season?`、`view?`）；`/api/moves` 的 query 多 `team?: string | null`。
  - fixtures：`MOVES.run.team === "Chris"`、`MOVES.teams === ["Chris", "Rival", "IU 信徒"]`；`VALUATIONS` 的 `per_game_rank`：`fa` null、`jok` 2、`guard` 1。

- [ ] **Step 1: 建立分支並確認 API 實作存在**

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
git switch -c feat/teams-perspective
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
API_DIR=$API_REPO   # API plan 實作所在的 checkout；若在另一個 worktree，改成該 worktree 路徑
grep -c -E '"/teams"|"/teams/\{team\}"' "$API_DIR/nba_fantasy_api/routes.py"
grep -c -E 'per_game_rank: int \| None|class TeamSummary|class TeamDetail|class ActualTotals' "$API_DIR/nba_fantasy_api/schemas.py"
```

Expected：第一行 `2`；第二行大於等於 `4`。

任一不符：停止，回報 BLOCKED（「API plan 尚未實作」），不要手寫型別。

- [ ] **Step 2: 由 app 物件產生 OpenAPI 與型別（不啟動伺服器）**

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
API_DIR=$API_REPO   # 同 Step 1
OPENAPI="$(mktemp -d)/openapi.json"
( set -a; . "$API_REPO/.env"; set +a
  cd "$API_DIR" && PYTHONPATH="$API_DIR" "$API_REPO/venv/bin/python" -c \
    'import json; from nba_fantasy_api.main import app; print(json.dumps(app.openapi()))' ) > "$OPENAPI"
pnpm exec openapi-typescript "$OPENAPI" -o src/api/schema.d.ts
```

這段指令的運作：
- `.env` 只提供 `load_settings()` 需要的變數。
- 連線池是 `open=False`，所以不會連資料庫。
- `PYTHONPATH` 讓 `$API_DIR` 的程式碼優先於 venv 內安裝的版本。
- 產出與 `pnpm gen:api` 對執行中 API 的結果相同。

驗證：

```bash
grep -c -E 'per_game_rank|TeamSummary|TeamDetail|ActualTotals|weekly_games|"/api/teams/\{team\}"' src/api/schema.d.ts
```

Expected: 大於等於 6。

- [ ] **Step 3: 型別檢查，確認失敗**

Run: `pnpm build`

Expected: FAIL。`src/test/fixtures.ts` 回報：
- `Property 'per_game_total' is missing`（或 `per_game_rank`）
- `Property 'team' is missing`
- `Property 'teams' is missing`

- [ ] **Step 4: 更新 fixtures**

`src/test/fixtures.ts` 的 `VALUATIONS.players` 改為（其餘不變）：

```ts
  players: [
    { rank: 3, player_id: "fa", name: "Free Agent", team: null, position: null, dollars: 0, total: -1.0,
      categories: zero, minutes: 10.0, games: 20.0, adjusted: false, games_played: null, games_remaining: null,
      per_game_total: null, per_game_rank: null },
    { rank: 1, player_id: "jok", name: "Nikola Jokić", team: "DEN", position: "C", dollars: 83.8, total: 10.7,
      categories: { ...zero, reb: 2.1, dd: 3.3, tov: -1.4 }, minutes: 34.6, games: 70.1, adjusted: false,
      games_played: null, games_remaining: null, per_game_total: 9.8, per_game_rank: 2 },
    { rank: 2, player_id: "guard", name: "Guard Guy", team: "BOS", position: "G", dollars: 20.4, total: 3.0,
      categories: { ...zero, tpm: 1.5 }, minutes: 30.0, games: 75.0, adjusted: true,
      games_played: null, games_remaining: null, per_game_total: 4.1, per_game_rank: 1 },
  ],
```

`MOVES` 的 `run` 在 `my_team: "Chris",` 之後加一行，並在 `run` 物件之後（`waiver` 之前）加 `teams`：

```ts
    my_team: "Chris",
    team: "Chris",
```

```ts
  teams: ["Chris", "Rival", "IU 信徒"],
```

- [ ] **Step 5: 執行，確認通過**

Run: `pnpm build && pnpm test && pnpm lint`

Expected: 全部 PASS（`/api/moves` 的 `team` 是選填 query，既有呼叫不需修改）。

- [ ] **Step 6: Commit**

本 task 沒有讓任何文件失真（`schema.d.ts` 的產生方式不變）。

```bash
git add src/api/schema.d.ts src/test/fixtures.ts
git commit -F- <<'EOF'
chore: regenerate API types for teams perspective

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: 估值頁「整季排名」與「每場排名」

**Files:**
- Modify: `src/features/valuation/ValuationTable.tsx`（`leadingColumns`）
- Test: `src/features/valuation/ValuationPage.test.tsx`
- Modify: `docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§4.2）
- Modify: `README.md`（頁面表）

**Interfaces:**
- Consumes: Task 1 的 `PlayerValuation.per_game_rank: number | null` 與 fixtures（`fa` null、`jok` 2、`guard` 1）。
- Produces: 估值表欄位順序 `整季排名`（id `rank`）、`每場排名`（id `per_game_rank`）、`球員`、…（球員名字在第 3 欄，index 2）。

- [ ] **Step 1: 寫失敗的測試**

`src/features/valuation/ValuationPage.test.tsx`：

`bodyNames` 改取第 3 欄（多了「每場排名」欄）：

```ts
const bodyNames = () =>
  within(screen.getByTestId("valuation-body")).getAllByRole("row").map((r) => within(r).getAllByRole("cell")[2].textContent);
```

在 `describe("ValuationPage", …)` 內、`"null team shows dash"` 之後加：

```ts
  it("shows per-game rank next to the season rank with dash for null", async () => {
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    expect(screen.getAllByRole("columnheader").slice(0, 3).map((h) => h.textContent))
      .toEqual(["整季排名", "每場排名", "球員"]);
    const cells = (name: string) =>
      within(screen.getByText(name).closest("tr")!).getAllByRole("cell").slice(0, 2).map((c) => c.textContent);
    expect(cells("Free Agent")).toEqual(["3", "—"]);
    expect(cells("Guard Guy")).toEqual(["2", "1"]);
  });

  it("sorts by per-game rank with nulls last in both directions", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const header = screen.getByRole("columnheader", { name: /每場排名/ });
    await user.click(within(header).getByRole("button"));
    if (header.getAttribute("aria-sort") !== "ascending") await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(bodyNames()).toEqual(["Guard Guy", "Nikola Jokić", "Free Agent"]);
    await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "descending");
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy", "Free Agent"]);
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/valuation/ValuationPage.test.tsx`

Expected: FAIL。新測試找不到「整季排名」「每場排名」；其他依 `bodyNames` 的測試因第 3 欄是「隊」而失敗。

- [ ] **Step 3: 實作**

`src/features/valuation/ValuationTable.tsx` 的 `leadingColumns` 中，

```ts
    helper.accessor("rank", { header: "排名" }),
```

改為：

```ts
    helper.accessor("rank", { header: "整季排名" }),
    // null（舊資料沒有每場價值）轉成 undefined，sortUndefined: "last" 讓它在升冪與降冪都排最後。
    helper.accessor((r) => r.per_game_rank ?? undefined, {
      id: "per_game_rank",
      header: "每場排名",
      sortUndefined: "last",
      cell: (c) => c.getValue() ?? "—",
    }),
```

- [ ] **Step 4: 執行，確認通過**

Run: `pnpm test src/features/valuation/ValuationPage.test.tsx`

Expected: PASS（含既有測試：最後兩欄的檢查不受影響；`null team shows dash` 的「—」數量只會變多）。

- [ ] **Step 5: 文件**

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §4.2 表格的

```markdown
| 排名 | `rank` | 整數 |
```

改為：

```markdown
| 整季排名 | `rank` | 整數 |
| 每場排名 | `per_game_rank` | 整數（所有球員出賽場數視為相同的排名）；`null`（舊資料）顯示「—」，排序時不論升降冪都排最後 |
```

`README.md` 頁面表的「球員估值」列改為：

```markdown
| 球員估值 | `/valuations` | 季前／季中估值表（`?view=preseason` 或 `?view=inseason`）、整季與每場排名、球員詳細面板與估值走勢 |
```

- [ ] **Step 6: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS。

- [ ] **Step 7: Commit**

```bash
git add src/features/valuation/ValuationTable.tsx src/features/valuation/ValuationPage.test.tsx \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md README.md
git commit -F- <<'EOF'
feat: add per-game rank column to the valuation page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 3: 隊伍下拉選單與交易建議頁切換隊伍

**Files:**
- Create: `src/features/teams/queries.ts`
- Create: `src/features/teams/queries.test.tsx`
- Create: `src/features/teams/TeamSelect.tsx`
- Modify: `src/features/moves/queries.ts`、`src/features/moves/queries.test.tsx`
- Rename: `src/features/moves/MyTeamCard.tsx` → `src/features/moves/TeamStrengthCard.tsx`
- Modify: `src/features/moves/MovesPage.tsx`、`src/features/moves/MovesPage.test.tsx`
- Modify: `src/test/fixtures.ts`、`src/test/server.ts`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`（§5.2）、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§5）

**Interfaces:**
- Consumes: Task 1 的 `components["schemas"]["TeamSummary"]`、`MovesRun.team`、`/api/moves` 的 `team` query。
- Produces:
  - `src/features/teams/queries.ts`：`type TeamSummary`、`useTeams(): UseQueryResult<TeamSummary[], ApiError>`（queryKey `["teams"]`）。
  - `src/features/teams/TeamSelect.tsx`：`TeamSelect({ value: string | undefined; onChange: (team: string) => void })`；`<select aria-label="隊伍">`，第一個選項為停用的「選擇隊伍」（value `""`）。
  - `src/features/moves/queries.ts`：`useMoves(team?: string)`（queryKey `["moves", team ?? null]`）。
  - `src/features/moves/TeamStrengthCard.tsx`：`TeamStrengthCard({ run: Moves["run"] })`，`<section aria-label="〈隊名〉戰力">`。
  - fixtures：`TEAMS: TeamSummary[]`（`Chris` 我的隊 6.25、`Rival` 5.1、`IU 信徒` null）。
  - server：預設 `/api/moves` 回應的 `run.team` 等於請求的 `team`（省略時 `Chris`）；`/api/teams` 回 `TEAMS`。

- [ ] **Step 1: fixtures 與 MSW handler**

`src/test/fixtures.ts`：檔頭 import 加：

```ts
import type { TeamSummary } from "@/features/teams/queries";
```

檔尾加：

```ts
export const TEAMS: TeamSummary[] = [
  { team: "Chris", is_mine: true, expected_wins: 6.25 },
  { team: "Rival", is_mine: false, expected_wins: 5.1 },
  { team: "IU 信徒", is_mine: false, expected_wins: null },
];
```

`src/test/server.ts`：import 改為

```ts
import { DETAILS, HISTORY, INSEASON, MOVES, PRESEASON_WITH_SNAPSHOT, TEAMS, VALUATIONS } from "./fixtures";
```

`setupServer(...)` 中的

```ts
  http.get(`${API}/api/moves`, () => HttpResponse.json(MOVES)),
```

改為：

```ts
  // 回應的 run.team 跟著請求的 team（省略時為 MOVES 的 Chris），模擬 API 依隊伍回傳。
  http.get(`${API}/api/moves`, ({ request }) => {
    const team = new URL(request.url).searchParams.get("team");
    return HttpResponse.json(team ? { ...MOVES, run: { ...MOVES.run, team } } : MOVES);
  }),
  http.get(`${API}/api/teams`, () => HttpResponse.json(TEAMS)),
```

- [ ] **Step 2: 寫失敗的測試**

新檔 `src/features/teams/queries.test.tsx`：

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { TEAMS } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { useTeams } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("teams queries", () => {
  it("loads the league teams", async () => {
    const { result } = renderHook(() => useTeams(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(TEAMS);
  });

  it("surfaces the API detail message on 404", async () => {
    server.use(http.get(`${API}/api/teams`, () =>
      HttpResponse.json({ detail: "no league rosters; run nba-analysis moves --season <season>" }, { status: 404 })));
    const { result } = renderHook(() => useTeams(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("no league rosters; run nba-analysis moves --season <season>");
  });
});
```

`src/features/moves/queries.test.tsx` 在 `describe` 內最後加：

```tsx
  it("passes the team to the API", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(new URL(request.url).searchParams.get("team"));
      return HttpResponse.json(MOVES);
    }));
    const { result } = renderHook(() => useMoves("Rival"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(seen).toEqual(["Rival"]);
  });
```

並在該檔 import 加 `import { MOVES } from "@/test/fixtures";`。

`src/features/moves/MovesPage.test.tsx`：
- 兩處 `screen.getByRole("region", { name: "我隊戰力" })`／`screen.findByRole("region", { name: "我隊戰力" })` 改為 `name: "Chris戰力"`。
- 在 `const rowTexts = …` 之後加：

```ts
const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");
```

- 在 `describe` 內最後加：

```tsx
  it("defaults to my team and marks it in the team select", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MOVES);
    }));
    renderAt("/moves");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Chris戰力" })).toBeInTheDocument();
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("Chris");
    expect(within(select).getAllByRole("option").map((o) => o.textContent))
      .toEqual(["選擇隊伍", "Chris（我）", "Rival", "IU 信徒"]);
    expect(seen).toEqual([null]);
  });

  it("switching team writes ?team= and shows that team's moves", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/moves");
    await screen.findByRole("region", { name: "Chris戰力" });
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "Rival");
    expect(await screen.findByRole("region", { name: "Rival戰力" })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?team=Rival");
    expect(screen.getByRole("combobox", { name: "隊伍" })).toHaveValue("Rival");
  });

  it("keeps the team from the URL", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json({ ...MOVES, run: { ...MOVES.run, team: teamParam(request)! } });
    }));
    renderAt(`/moves?team=${encodeURIComponent("IU 信徒")}`);
    expect(await screen.findByRole("region", { name: "IU 信徒戰力" })).toBeInTheDocument();
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("IU 信徒");
    expect(seen).toEqual(["IU 信徒"]);
  });

  it("an empty team param falls back to my team", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/moves`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MOVES);
    }));
    renderAt("/moves?team=");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    expect(seen).toEqual([null]);
  });

  it("unknown team shows the API detail and the select recovers", async () => {
    server.use(http.get(`${API}/api/moves`, ({ request }) =>
      teamParam(request) === "Nobody"
        ? HttpResponse.json({ detail: "team Nobody not found" }, { status: 404 })
        : HttpResponse.json(MOVES)));
    const user = userEvent.setup();
    renderAt("/moves?team=Nobody");
    expect(await screen.findByRole("alert")).toHaveTextContent("team Nobody not found");
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Chris");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("hides the team select when the team list fails", async () => {
    let hit: () => void;
    const requested = new Promise<void>((resolve) => { hit = resolve; });
    server.use(http.get(`${API}/api/teams`, () => {
      hit();
      return HttpResponse.json({ detail: "no league rosters; run nba-analysis moves --season <season>" }, { status: 404 });
    }));
    renderAt("/moves");
    expect(await screen.findByRole("region", { name: "Chris戰力" })).toBeInTheDocument();
    await requested;
    await delay(50);
    expect(screen.queryByRole("combobox", { name: "隊伍" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
```

- [ ] **Step 3: 執行，確認失敗**

Run: `pnpm test src/features/teams src/features/moves`

Expected: FAIL。`./queries`（teams）不存在；`useMoves("Rival")` 沒帶 `team`；找不到 region「Chris戰力」與 combobox「隊伍」。

- [ ] **Step 4: 實作 teams queries 與 TeamSelect**

新檔 `src/features/teams/queries.ts`：

```ts
import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type TeamSummary = components["schemas"]["TeamSummary"];

export function useTeams() {
  return useQuery<TeamSummary[], ApiError>({
    queryKey: ["teams"],
    queryFn: () => unwrap(() => api.GET("/api/teams")),
  });
}
```

新檔 `src/features/teams/TeamSelect.tsx`：

```tsx
import { useTeams } from "./queries";

// 清單載入前或失敗時不顯示（頁面其他內容照常）。
// value 不在清單中（網址上的隊名打錯）時停在「選擇隊伍」，選任一隊都會觸發 onChange。
export function TeamSelect({ value, onChange }: { value: string | undefined; onChange: (team: string) => void }) {
  const { data } = useTeams();
  if (!data) return null;
  const known = data.some((t) => t.team === value);
  return (
    <select
      aria-label="隊伍"
      className="h-8 rounded-md border bg-background px-2 text-sm"
      value={known ? value : ""}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="" disabled>選擇隊伍</option>
      {data.map((t) => (
        <option key={t.team} value={t.team}>
          {t.team}{t.is_mine ? "（我）" : ""}
        </option>
      ))}
    </select>
  );
}
```

- [ ] **Step 5: 交易建議頁**

`src/features/moves/queries.ts` 的 `useMoves` 改為：

```ts
/** team 省略時 API 回我的隊（my_team）。 */
export function useMoves(team?: string) {
  return useQuery<Moves, ApiError>({
    queryKey: ["moves", team ?? null],
    queryFn: () => unwrap(() => api.GET("/api/moves", { params: { query: { team } } })),
  });
}
```

改名並改內容：

```bash
git mv src/features/moves/MyTeamCard.tsx src/features/moves/TeamStrengthCard.tsx
```

`src/features/moves/TeamStrengthCard.tsx` 整檔替換為：

```tsx
import { CATEGORY_LABELS, formatPct } from "@/features/valuation/format";
import { rateBackground } from "./format";
import type { Moves } from "./queries";

export function TeamStrengthCard({ run }: { run: Moves["run"] }) {
  const title = `${run.team}戰力`;
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <p>
        <span className="text-4xl font-semibold tabular-nums">{run.expected_wins.toFixed(2)}</span>
        <span className="text-muted-foreground"> / 11 每週預期勝類數</span>
      </p>
      <dl className="grid grid-cols-11 gap-1 text-sm">
        {CATEGORY_LABELS.map(([key, label]) => (
          <div key={key} className="rounded px-2 py-1" style={{ backgroundColor: rateBackground(run.category_rates[key]) }}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{formatPct(run.category_rates[key])}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
```

`src/features/moves/MovesPage.tsx` 整檔替換為：

```tsx
import { type ReactNode, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { MissingList } from "./MissingList";
import { MovesHeader } from "./MovesHeader";
import { useMoves } from "./queries";
import { TeamStrengthCard } from "./TeamStrengthCard";
import { TradesSection } from "./TradesSection";
import { WaiverTable } from "./WaiverTable";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MovesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMoves(urlTeam);
  const season = data?.run.season;
  // 詳細面板預設季中、沒有快照則季前：取 API 對該季的預設檢視。
  const { data: meta } = useValuationMeta(season);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 檢視未知前不開面板，避免先用錯的檢視取資料。
  const onSelect = meta ? setSelectedId : undefined;

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">交易建議</h1>
        <TeamSelect value={urlTeam ?? data?.run.team} onChange={(team) => setSearchParams({ team })} />
      </div>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      ) : !data ? (
        <div className="space-y-2" role="status" aria-label="載入中">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
        </div>
      ) : (
        <>
          <MovesHeader run={data.run} />
          <TeamStrengthCard run={data.run} />
          <Section title="Waiver 建議">
            <WaiverTable rows={data.waiver} onSelect={onSelect} />
          </Section>
          <Section title="交易建議">
            <TradesSection trades={data.trades} onSelect={onSelect} />
          </Section>
          {data.missing.length > 0 && (
            <Section title="找不到預測的球員">
              <MissingList rows={data.missing} />
            </Section>
          )}
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={season} view={meta?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
```

- [ ] **Step 6: 執行，確認通過**

Run: `pnpm test src/features/teams src/features/moves src/app`

Expected: PASS（`Layout.test.tsx` 的交易建議頁測試不受影響）。

- [ ] **Step 7: 文件**

`README.md` 頁面表的「交易建議」列改為：

```markdown
| 交易建議 | `/moves` | 最新一次 `nba-analysis moves` 的結果：任一隊（`?team=`，預設我的隊）的戰力、waiver 與交易建議 |
```

`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` §5.2 第 2 點的

```markdown
2. **我隊戰力**：每週預期勝類數（大字，`/ 11`），以及 11 類平均勝率。
```

改為：

```markdown
2. **我隊戰力**：每週預期勝類數（大字，`/ 11`），以及 11 類平均勝率。之後改為可切換隊伍、標題「〈隊名〉戰力」，見 `2026-10-03-teams-perspective-design.md` §5.2。
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §5 的 `- \`src/features/moves/\`：…` 那一行之後加：

```markdown
- `src/features/teams/`：隊伍下拉選單 `TeamSelect`（`GET /api/teams`），交易建議頁使用。
```

- [ ] **Step 8: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 9: Commit**

```bash
git add src/features/teams src/features/moves src/test/fixtures.ts src/test/server.ts README.md \
        docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: switch teams on the moves page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 4: 隊伍頁：路由、頁首、模式切換與整隊

**Files:**
- Modify: `src/features/teams/queries.ts`
- Modify: `src/features/teams/queries.test.tsx`
- Create: `src/features/teams/format.ts`、`src/features/teams/format.test.ts`
- Create: `src/features/teams/ModeToggle.tsx`
- Create: `src/features/teams/TeamTotalsCard.tsx`
- Create: `src/features/teams/TeamsRedirect.tsx`
- Create: `src/features/teams/TeamPage.tsx`
- Create: `src/features/teams/TeamPage.test.tsx`
- Modify: `src/app/navItems.ts`、`src/app/routes.tsx`、`src/app/Layout.test.tsx`
- Modify: `src/test/fixtures.ts`、`src/test/server.ts`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§5）

**Interfaces:**
- Consumes: Task 3 的 `useTeams`、`TeamSelect`、`TEAMS`；`@/features/moves/format` 的 `categoryLabel`、`rateBackground`；`@/features/moves/SimpleTable` 的 `SimpleTable`、`Td`；`@/features/valuation/format` 的 `formatPct`、`formatStat`、`CategoryKey`。
- Produces:
  - `src/features/teams/queries.ts`：`type TeamDetail`、`type PerGame`、`useTeamDetail(team: string)`（queryKey `["team", team]`）。
  - `src/features/teams/format.ts`：`teamPath(team: string): string`；`type StatField`；`STAT_FIELDS: readonly [StatField, CategoryKey][]`（PTS REB AST ST BLK TO 3PTM FG% FT% 3P% DD）；`formatField(line: PerGame, field: StatField, sum?: boolean): string`。
  - `src/features/teams/ModeToggle.tsx`：`type Mode = "projection" | "actual"`、`ModeToggle({ mode, onChange })`（`role="group" aria-label="模式"`）。
  - `src/features/teams/TeamTotalsCard.tsx`：`TeamTotalsCard({ lines: { per_game: PerGame; weekly: PerGame }; rates: TeamDetail["category_rates"]; weeks?: number })`，表格 `aria-label="整隊"`。
  - `src/features/teams/TeamPage.tsx`：`TeamPage`；內部 `TeamBody({ detail, mode })`（Task 5 擴充）。
  - fixtures：`TEAM`（`Chris`、季前、`totals.actual` null）、`TEAM_INSEASON`（季中、有實際數據、`weeks` 2）。球員依 API 順序：`guard`（PG）、`jok`（C）、`999`（BN，無預測）、`hurt`（IL）。
  - server：`/api/teams/:team` 回 `TEAM`（隊名、`is_mine`、`expected_wins` 依 `TEAMS`；不在 `TEAMS` 回 404 `team <名稱> not found`）；`withInseason()` 改回 `TEAM_INSEASON`。

- [ ] **Step 1: fixtures 與 MSW handler**

`src/test/fixtures.ts`：檔頭 import 改為

```ts
import type { TeamDetail, TeamSummary } from "@/features/teams/queries";
```

（與既有的 valuation、moves import 並列。）檔尾加：

```ts
type Line = TeamDetail["totals"]["projection"]["per_game"];

const line = (o: Partial<Line>): Line => ({
  pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, tpm: 0, fgm: 0, fga: 0, fg_pct: null,
  ftm: 0, fta: 0, ft_pct: null, tpa: 0, tp_pct: null, dd_rate: 0, ...o,
});

const notPlayed = { games: 0, per_game: null };

// 依 API 順序（slot PG、C、BN、IL）；999 沒有預測，hurt 在 IL。加總只計非 IL，數值直接寫死（網頁不計算）。
export const TEAM: TeamDetail = {
  team: "Chris",
  is_mine: true,
  view: "preseason",
  expected_wins: 6.25,
  category_rates: MOVES.run.category_rates,
  players: [
    { player: ref("guard", "Guard Guy", "BOS"), slot: "PG", yahoo_positions: "PG,SG",
      projection: { per_game: DETAILS.guard.projection.per_game, weekly_games: 3.3, categories: player("guard").categories,
                    rank: 2, per_game_rank: 1, dollars: 20.4 },
      actual: notPlayed },
    { player: ref("jok", "Nikola Jokić", "DEN"), slot: "C", yahoo_positions: "C",
      projection: { per_game: DETAILS.jok.projection.per_game, weekly_games: 3.5, categories: player("jok").categories,
                    rank: 1, per_game_rank: 2, dollars: 83.8 },
      actual: notPlayed },
    { player: ref("999", null, null), slot: "BN", yahoo_positions: "SF", projection: null, actual: notPlayed },
    { player: ref("hurt", "Hurt Guy", "LAL"), slot: "IL", yahoo_positions: "SG",
      projection: { per_game: line({ pts: 15.0, fgm: 5, fga: 11, fg_pct: 5 / 11, dd_rate: 0.02 }), weekly_games: 0.5,
                    categories: zero, rank: 40, per_game_rank: null, dollars: 5.0 },
      actual: notPlayed },
  ],
  totals: {
    projection: {
      per_game: line({ pts: 45.1, reb: 15.4, ast: 15.8, stl: 2.4, blk: 1.0, tov: 5.1, tpm: 3.7, fgm: 16.6, fga: 32.2,
                       fg_pct: 16.6 / 32.2, ftm: 4.7, fta: 5.6, ft_pct: 4.7 / 5.6, tpa: 9.8, tp_pct: 3.7 / 9.8, dd_rate: 0.86 }),
      weekly: line({ pts: 154.3, reb: 53.3, ast: 54.1, stl: 8.2, blk: 3.5, tov: 17.5, tpm: 12.5, fgm: 56.9, fga: 109.9,
                     fg_pct: 56.9 / 109.9, ftm: 16.5, fta: 19.6, ft_pct: 16.5 / 19.6, tpa: 33.0, tp_pct: 12.5 / 33, dd_rate: 3.0 }),
    },
    actual: null,
  },
};

const ACTUAL: Record<string, TeamDetail["players"][number]["actual"]> = {
  guard: { games: 12, per_game: line({ pts: 20.5, reb: 3.2, ast: 5.5, stl: 1.1, blk: 0.3, tov: 2.2, tpm: 2.8,
                                        fgm: 7, fga: 15, fg_pct: 7 / 15, tpa: 7, tp_pct: 0.4, dd_rate: 0 }) },
  jok: { games: 10, per_game: line({ pts: 25.0, reb: 13.0, ast: 10.0, stl: 1.5, blk: 0.9, tov: 3.0, tpm: 1.0,
                                      fgm: 10, fga: 18, fg_pct: 10 / 18, ftm: 4, fta: 5, ft_pct: 0.8, tpa: 3, tp_pct: 1 / 3,
                                      dd_rate: 0.9 }) },
  "999": notPlayed,
  hurt: { games: 3, per_game: line({ pts: 12.0, fgm: 4, fga: 10, fg_pct: 0.4 }) },
};

export const TEAM_INSEASON: TeamDetail = {
  ...TEAM,
  view: "inseason",
  players: TEAM.players.map((p) => ({ ...p, actual: ACTUAL[p.player.player_id] })),
  totals: {
    ...TEAM.totals,
    actual: {
      per_game: line({ pts: 45.5, reb: 16.2, ast: 15.5, stl: 2.6, blk: 1.2, tov: 5.2, tpm: 3.8, fgm: 17, fga: 33,
                       fg_pct: 17 / 33, ftm: 4, fta: 5, ft_pct: 0.8, tpa: 10, tp_pct: 0.38, dd_rate: 0.9 }),
      weekly: line({ pts: 160.0, reb: 57.0, ast: 54.0, stl: 9.0, blk: 4.0, tov: 18.0, tpm: 13.0, fgm: 60, fga: 116,
                     fg_pct: 60 / 116, ftm: 14, fta: 17.5, ft_pct: 0.8, tpa: 34, tp_pct: 13 / 34, dd_rate: 3.2 }),
      weeks: 2,
    },
  },
};
```

`src/test/server.ts`：import 改為

```ts
import type { TeamDetail } from "@/features/teams/queries";
import {
  DETAILS, HISTORY, INSEASON, MOVES, PRESEASON_WITH_SNAPSHOT, TEAM, TEAM_INSEASON, TEAMS, VALUATIONS,
} from "./fixtures";
```

在 `export const viewOf = …` 之後加：

```ts
// 隊名由實際送出的（已編碼）路徑還原，確認中文與空白往返正確；不在 TEAMS 的隊名同 API 回 404。
function teamResponse(request: Request, detail: TeamDetail) {
  const team = decodeURIComponent(new URL(request.url).pathname.slice("/api/teams/".length));
  const summary = TEAMS.find((t) => t.team === team);
  return summary
    ? HttpResponse.json({ ...detail, team, is_mine: summary.is_mine, expected_wins: summary.expected_wins })
    : HttpResponse.json({ detail: `team ${team} not found` }, { status: 404 });
}
```

`setupServer(...)` 中 `/api/teams` 那行之後加：

```ts
  http.get(`${API}/api/teams/:team`, ({ request }) => teamResponse(request, TEAM)),
```

`withInseason()` 的 `server.use(...)` 最後加：

```ts
    http.get(`${API}/api/teams/:team`, ({ request }) => teamResponse(request, TEAM_INSEASON)),
```

- [ ] **Step 2: 寫失敗的測試**

`src/features/teams/queries.test.tsx`：import 改為

```tsx
import { TEAM, TEAMS } from "@/test/fixtures";
import { useTeamDetail, useTeams } from "./queries";
```

`describe` 內最後加：

```tsx
  it("requests the team detail with the name encoded in the path", async () => {
    const seen: string[] = [];
    server.use(http.get(`${API}/api/teams/:team`, ({ request }) => {
      seen.push(new URL(request.url).pathname);
      return HttpResponse.json(TEAM);
    }));
    const { result } = renderHook(() => useTeamDetail("IU 信徒"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(seen).toEqual(["/api/teams/IU%20%E4%BF%A1%E5%BE%92"]);
  });
```

新檔 `src/features/teams/format.test.ts`：

```ts
import { describe, expect, it } from "vitest";
import { categoryLabel } from "@/features/moves/format";
import { DETAILS, TEAM } from "@/test/fixtures";
import { formatField, STAT_FIELDS, teamPath } from "./format";

describe("teams format", () => {
  it("encodes team names in the path", () => {
    expect(teamPath("Chris")).toBe("/teams/Chris");
    expect(teamPath("IU 信徒")).toBe("/teams/IU%20%E4%BF%A1%E5%BE%92");
  });

  it("lists stat columns in the team page order", () => {
    expect(STAT_FIELDS.map(([, key]) => categoryLabel(key)))
      .toEqual(["PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%", "DD"]);
  });

  it("formats player lines with DD as a probability", () => {
    const g = DETAILS.guard.projection.per_game;
    expect(formatField(g, "pts")).toBe("18.0");
    expect(formatField(g, "fg_pct")).toBe("42.9%");
    expect(formatField(g, "ft_pct")).toBe("—");
    expect(formatField(g, "dd_rate")).toBe("5.0%");
  });

  it("formats sum lines with DD as a count", () => {
    const sum = TEAM.totals.projection.per_game;
    expect(formatField(sum, "dd_rate", true)).toBe("0.9");
    expect(formatField(sum, "fg_pct", true)).toBe("51.6%");
  });
});
```

新檔 `src/features/teams/TeamPage.test.tsx`：

```tsx
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { TEAM, TEAMS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, withInseason } from "@/test/server";

const rowTexts = (table: string, index: number) =>
  within(within(screen.getByRole("table", { name: table })).getAllByRole("row")[index])
    .getAllByRole("cell").map((c) => c.textContent);

// 數字與「/ 11 每週預期勝類數」在不同 span，取外層 <p> 比對整段文字。
const winsText = () => screen.getByText(/每週預期勝類數/).closest("p");

describe("TeamPage", () => {
  it("/teams redirects to my team", async () => {
    const { router } = renderAt("/teams");
    expect(await screen.findByRole("heading", { level: 1, name: "隊伍" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Chris");
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("Chris");
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
  });

  it("/teams falls back to the first team when none is mine", async () => {
    server.use(http.get(`${API}/api/teams`, () =>
      HttpResponse.json([TEAMS[1], { ...TEAMS[0], is_mine: false }])));
    const { router } = renderAt("/teams");
    expect(await screen.findByRole("heading", { level: 1, name: "隊伍" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Rival");
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
  });

  it("/teams shows the API detail when there are no rosters", async () => {
    server.use(http.get(`${API}/api/teams`, () =>
      HttpResponse.json({ detail: "no league rosters; run nba-analysis moves --season <season>" }, { status: 404 })));
    renderAt("/teams");
    expect(await screen.findByRole("alert"))
      .toHaveTextContent("no league rosters; run nba-analysis moves --season <season>");
  });

  it("shows a skeleton, then expected wins and the projection totals", async () => {
    renderAt("/teams/Chris");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "整隊" });
    expect(winsText()).toHaveTextContent("6.25 / 11 每週預期勝類數");
    expect(screen.getByRole("button", { name: "預測" })).toHaveAttribute("aria-pressed", "true");
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["", "PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%", "DD"]);
    expect(rowTexts("整隊", 1))
      .toEqual(["每週總量", "154.3", "53.3", "54.1", "8.2", "3.5", "17.5", "12.5", "51.8%", "84.2%", "37.9%", "3.0"]);
    expect(rowTexts("整隊", 2))
      .toEqual(["場均加總", "45.1", "15.4", "15.8", "2.4", "1.0", "5.1", "3.7", "51.6%", "83.9%", "37.8%", "0.9"]);
    expect(rowTexts("整隊", 3))
      .toEqual(["勝率", "58.0%", "85.0%", "66.0%", "47.0%", "39.0%", "15.0%", "52.0%", "61.0%", "44.0%", "50.0%", "69.0%"]);
  });

  it("colors win rates like the moves page", async () => {
    renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "整隊" });
    const rates = within(within(screen.getByRole("table", { name: "整隊" })).getAllByRole("row")[3]).getAllByRole("cell");
    expect(rates[2]).toHaveStyle({ backgroundColor: "rgba(22, 163, 74, 0.6)" }); // REB 0.85
    expect(rates[6]).toHaveStyle({ backgroundColor: "rgba(220, 38, 38, 0.6)" }); // TO 0.15
    expect(rates[10].style.backgroundColor).toBe("transparent"); // 3P% 0.5
  });

  it("shows dashes without a moves run", async () => {
    server.use(http.get(`${API}/api/teams/:team`, () =>
      HttpResponse.json({ ...TEAM, expected_wins: null, category_rates: null })));
    renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "整隊" });
    expect(winsText()).toHaveTextContent("— / 11 每週預期勝類數");
    expect(rowTexts("整隊", 3)).toEqual(["勝率", ...Array<string>(11).fill("—")]);
  });

  it("actual mode before the season shows 開季後才有", async () => {
    renderAt("/teams/Chris?mode=actual");
    expect(await screen.findByText("開季後才有")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "本季實際" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("table", { name: "整隊" })).not.toBeInTheDocument();
  });

  it("actual mode shows actual totals with dashes for win rates", async () => {
    withInseason();
    renderAt("/teams/Chris?mode=actual");
    await screen.findByRole("table", { name: "整隊" });
    expect(rowTexts("整隊", 1)[1]).toBe("160.0");
    expect(rowTexts("整隊", 2))
      .toEqual(["場均加總", "45.5", "16.2", "15.5", "2.6", "1.2", "5.2", "3.8", "51.5%", "80.0%", "38.0%", "0.9"]);
    expect(rowTexts("整隊", 3)).toEqual(["勝率", ...Array<string>(11).fill("—")]);
    expect(screen.getByText("每週總量為開季以來 2 週的平均")).toBeInTheDocument();
  });

  it("switching mode writes ?mode=", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "整隊" });
    await user.click(screen.getByRole("button", { name: "本季實際" }));
    expect(router.state.location.search).toBe("?mode=actual");
    expect(await screen.findByText("開季後才有")).toBeInTheDocument();
  });

  it("ignores an invalid mode param", async () => {
    renderAt("/teams/Chris?mode=foo");
    await screen.findByRole("table", { name: "整隊" });
    expect(screen.getByRole("button", { name: "預測" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switching team keeps the mode and encodes the team name", async () => {
    const seen: string[] = [];
    server.use(http.get(`${API}/api/teams/:team`, ({ request }) => {
      seen.push(decodeURIComponent(new URL(request.url).pathname));
      return HttpResponse.json(seen.length === 1 ? TEAM : { ...TEAM, team: "IU 信徒", is_mine: false, expected_wins: null });
    }));
    const user = userEvent.setup();
    const { router } = renderAt("/teams/Chris?mode=actual");
    await screen.findByText("開季後才有");
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "IU 信徒");
    await waitFor(() => expect(winsText()).toHaveTextContent("— / 11 每週預期勝類數"));
    expect(decodeURIComponent(router.state.location.pathname)).toBe("/teams/IU 信徒");
    expect(router.state.location.search).toBe("?mode=actual");
    expect(screen.getByRole("combobox", { name: "隊伍" })).toHaveValue("IU 信徒");
    expect(seen).toEqual(["/api/teams/Chris", "/api/teams/IU 信徒"]);
  });

  it("unknown team shows the API detail and the select recovers", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/teams/Nobody");
    expect(await screen.findByRole("alert")).toHaveTextContent("team Nobody not found");
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Chris");
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Chris");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
```

`src/app/Layout.test.tsx` 的 `describe` 內最後加：

```tsx
  it("clicking 隊伍 shows my team's page", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/");
    await user.click(await screen.findByRole("link", { name: /隊伍/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "隊伍" })).toBeInTheDocument();
    expect(await screen.findByRole("table", { name: "整隊" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/teams/Chris");
    expect(screen.getByRole("link", { name: /隊伍/ })).toHaveAttribute("aria-current", "page");
  });
```

- [ ] **Step 3: 執行，確認失敗**

Run: `pnpm test src/features/teams src/app`

Expected: FAIL。`useTeamDetail`、`./format` 不存在；`/teams` 沒有路由；找不到 leftNav「隊伍」。

- [ ] **Step 4: queries 與 format**

`src/features/teams/queries.ts` 整檔替換為：

```ts
import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type TeamSummary = components["schemas"]["TeamSummary"];
export type TeamDetail = components["schemas"]["TeamDetail"];
export type PerGame = components["schemas"]["PerGame"];

export function useTeams() {
  return useQuery<TeamSummary[], ApiError>({
    queryKey: ["teams"],
    queryFn: () => unwrap(() => api.GET("/api/teams")),
  });
}

/** 省略 season、view：API 取最新季與該季預設檢視（有季中快照為 inseason）。隊名由 openapi-fetch 編碼。 */
export function useTeamDetail(team: string) {
  return useQuery<TeamDetail, ApiError>({
    queryKey: ["team", team],
    queryFn: () => unwrap(() => api.GET("/api/teams/{team}", { params: { path: { team } } })),
  });
}
```

新檔 `src/features/teams/format.ts`：

```ts
import { type CategoryKey, formatPct, formatStat } from "@/features/valuation/format";
import type { PerGame } from "./queries";

/** 隊名可能含中文與空白，路徑一律編碼；React Router 的 useParams 會解碼回原字串。 */
export const teamPath = (team: string) => `/teams/${encodeURIComponent(team)}`;

export type StatField = "pts" | "reb" | "ast" | "stl" | "blk" | "tov" | "tpm" | "fg_pct" | "ft_pct" | "tp_pct" | "dd_rate";

// 隊伍頁數據欄的順序（spec §5.3）；第二個值是對應的 11 類 key，用於標籤與勝率。
export const STAT_FIELDS: readonly [StatField, CategoryKey][] = [
  ["pts", "pts"], ["reb", "reb"], ["ast", "ast"], ["stl", "stl"], ["blk", "blk"], ["tov", "tov"], ["tpm", "tpm"],
  ["fg_pct", "fg_pct"], ["ft_pct", "ft_pct"], ["tp_pct", "tp_pct"], ["dd_rate", "dd"],
];

/** 球員列的 dd_rate 是雙十機率（百分比）；加總列（sum）的 dd_rate 是預期雙十人次（數字）。 */
export function formatField(line: PerGame, field: StatField, sum = false): string {
  if (field === "fg_pct" || field === "ft_pct" || field === "tp_pct") return formatPct(line[field]);
  if (field === "dd_rate" && !sum) return formatPct(line.dd_rate);
  return formatStat(line[field]);
}
```

- [ ] **Step 5: 元件**

新檔 `src/features/teams/ModeToggle.tsx`：

```tsx
import { Button } from "@/components/ui/button";

export type Mode = "projection" | "actual";

const MODES: [Mode, string][] = [["projection", "預測"], ["actual", "本季實際"]];

export function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="模式">
      {MODES.map(([value, label]) => (
        <Button
          key={value}
          size="sm"
          variant={mode === value ? "default" : "outline"}
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
```

新檔 `src/features/teams/TeamTotalsCard.tsx`：

```tsx
import { categoryLabel, rateBackground } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatPct } from "@/features/valuation/format";
import { formatField, STAT_FIELDS } from "./format";
import type { PerGame, TeamDetail } from "./queries";

const HEADERS = ["", ...STAT_FIELDS.map(([, key]) => categoryLabel(key))];

// rates 為 null（沒有 moves run，或實際模式）時勝率格顯示「—」、不上色。weeks 只在實際模式傳入。
export function TeamTotalsCard({ lines, rates, weeks }: {
  lines: { per_game: PerGame; weekly: PerGame };
  rates: TeamDetail["category_rates"];
  weeks?: number;
}) {
  return (
    <section aria-label="整隊" className="space-y-2">
      <h2 className="font-semibold">整隊</h2>
      <SimpleTable label="整隊" headers={HEADERS}>
        <tr className="border-b">
          <Td>每週總量</Td>
          {STAT_FIELDS.map(([field]) => <Td key={field}>{formatField(lines.weekly, field, true)}</Td>)}
        </tr>
        <tr className="border-b">
          <Td>場均加總</Td>
          {STAT_FIELDS.map(([field]) => <Td key={field}>{formatField(lines.per_game, field, true)}</Td>)}
        </tr>
        <tr className="border-b">
          <Td>勝率</Td>
          {STAT_FIELDS.map(([field, key]) => (
            <td
              key={field}
              className="px-2 py-1 tabular-nums"
              style={{ backgroundColor: rates ? rateBackground(rates[key]) : undefined }}
            >
              {rates ? formatPct(rates[key]) : "—"}
            </td>
          ))}
        </tr>
      </SimpleTable>
      {weeks !== undefined && <p className="text-xs text-muted-foreground">每週總量為開季以來 {weeks} 週的平均</p>}
    </section>
  );
}
```

新檔 `src/features/teams/TeamsRedirect.tsx`：

```tsx
import { Navigate } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { teamPath } from "./format";
import { useTeams } from "./queries";

/** /teams：導向我的隊；名單沒有標記我的隊時導向第一隊（API 在名單為空時回 404，清單不會是空的）。 */
export function TeamsRedirect() {
  const { data, error } = useTeams();
  if (error) {
    return (
      <div role="alert" className="m-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
        {error.message}
      </div>
    );
  }
  if (!data) {
    return (
      <div className="p-4" role="status" aria-label="載入中">
        <Skeleton className="h-6 w-full" />
      </div>
    );
  }
  const team = (data.find((t) => t.is_mine) ?? data[0]).team;
  return <Navigate to={teamPath(team)} replace />;
}
```

新檔 `src/features/teams/TeamPage.tsx`：

```tsx
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { teamPath } from "./format";
import { type Mode, ModeToggle } from "./ModeToggle";
import { type TeamDetail, useTeamDetail } from "./queries";
import { TeamSelect } from "./TeamSelect";
import { TeamTotalsCard } from "./TeamTotalsCard";

const parseMode = (m: string | null): Mode => (m === "actual" ? "actual" : "projection");

function TeamBody({ detail, mode }: { detail: TeamDetail; mode: Mode }) {
  const lines = mode === "projection" ? detail.totals.projection : detail.totals.actual;
  // 實際模式：開季前（非 IL 球員都還沒出賽）API 回 null。
  if (lines === null) return <p className="text-sm text-muted-foreground">開季後才有</p>;
  return (
    <TeamTotalsCard
      lines={lines}
      rates={mode === "projection" ? detail.category_rates : null}
      weeks={"weeks" in lines ? lines.weeks : undefined}
    />
  );
}

export function TeamPage() {
  // 路由 /teams/:team 保證有值；React Router 已解碼（中文、空白）。
  const team = useParams().team!;
  const { search } = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = parseMode(searchParams.get("mode"));
  const { data, error } = useTeamDetail(team);

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-lg font-semibold">隊伍</h1>
        {/* 換隊時保留 ?mode= */}
        <TeamSelect value={team} onChange={(t) => navigate({ pathname: teamPath(t), search })} />
        <ModeToggle mode={mode} onChange={(m) => setSearchParams({ mode: m })} />
        {data && (
          <p className="text-sm">
            <span className="text-2xl font-semibold tabular-nums">{data.expected_wins?.toFixed(2) ?? "—"}</span>
            <span className="text-muted-foreground"> / 11 每週預期勝類數</span>
          </p>
        )}
      </div>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      ) : !data ? (
        <div className="space-y-2" role="status" aria-label="載入中">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
        </div>
      ) : (
        <TeamBody detail={data} mode={mode} />
      )}
    </div>
  );
}
```

- [ ] **Step 6: 路由與 leftNav**

`src/app/navItems.ts` 整檔替換為：

```ts
import { ArrowLeftRight, type LucideIcon, Table2, Users } from "lucide-react";

export const NAV_ITEMS: readonly { path: string; label: string; icon: LucideIcon }[] = [
  { path: "/valuations", label: "球員估值", icon: Table2 },
  { path: "/moves", label: "交易建議", icon: ArrowLeftRight },
  { path: "/teams", label: "隊伍", icon: Users },
];
```

`src/app/routes.tsx` 整檔替換為：

```tsx
import { Navigate, type RouteObject } from "react-router";
import { MovesPage } from "@/features/moves/MovesPage";
import { TeamPage } from "@/features/teams/TeamPage";
import { TeamsRedirect } from "@/features/teams/TeamsRedirect";
import { ValuationPage } from "@/features/valuation/ValuationPage";
import { Layout } from "./Layout";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/valuations" replace /> },
      { path: "valuations", element: <ValuationPage /> },
      { path: "moves", element: <MovesPage /> },
      { path: "teams", element: <TeamsRedirect /> },
      { path: "teams/:team", element: <TeamPage /> },
    ],
  },
];
```

（leftNav 的 `NavLink` 預設比對子路徑，在 `/teams/Chris` 時「隊伍」仍為目前頁面。）

- [ ] **Step 7: 執行，確認通過**

Run: `pnpm test src/features/teams src/app`

Expected: PASS。

- [ ] **Step 8: 文件**

`README.md` 頁面表在「交易建議」列之後加：

```markdown
| 隊伍 | `/teams/<隊名>` | 一隊的整隊加總與勝率（`?mode=projection` 預測或 `?mode=actual` 本季實際）；`/teams` 導向我的隊 |
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §5 中 Task 3 加的那一行改為：

```markdown
- `src/features/teams/`：隊伍頁（`/teams/:team`，`/teams` 導向我的隊）與隊伍下拉選單 `TeamSelect`（`GET /api/teams`，交易建議頁共用）。
```

- [ ] **Step 9: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 10: Commit**

```bash
git add src/features/teams src/app src/test/fixtures.ts src/test/server.ts README.md \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: add team page with team totals

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 5: 隊伍頁球員表與詳細面板

**Files:**
- Modify: `src/features/teams/queries.ts`（加型別 `TeamPlayer`）
- Create: `src/features/teams/TeamPlayersTable.tsx`
- Modify: `src/features/teams/TeamPage.tsx`
- Modify: `src/features/teams/TeamPage.test.tsx`
- Modify: `src/features/valuation/queries.ts`（`useValuationMeta`）、`src/features/valuation/queries.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§4.4）、`docs/superpowers/specs/2026-10-03-teams-perspective-design.md`（狀態）

**Interfaces:**
- Consumes: Task 4 的 `STAT_FIELDS`、`formatField`、`Mode`、`TeamDetail`、`PerGame`、`TeamBody`、`TEAM`、`TEAM_INSEASON`；`@/features/valuation/PlayerDrawer` 的 `PlayerDrawer({ playerId, season, view, onClose })`；`@/features/valuation/format` 的 `formatDollars`、`formatStat`。
- Produces:
  - `src/features/teams/queries.ts`：`type TeamPlayer = components["schemas"]["TeamPlayer"]`。
  - `src/features/teams/TeamPlayersTable.tsx`：`TeamPlayersTable({ players: TeamPlayer[]; lines: { per_game: PerGame; weekly: PerGame }; mode: Mode; onSelect?: (playerId: string) => void })`，表格 `aria-label="球員"`。
  - `src/features/valuation/queries.ts`：`useValuationMeta(season: number | undefined, enabled = season !== undefined)`。

- [ ] **Step 1: 寫失敗的測試**

`src/features/valuation/queries.test.tsx` 的 `describe` 內最後加：

```tsx
  it("loads the latest season's meta when enabled without a season", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations/meta`, ({ request }) => {
      seen.push(new URL(request.url).searchParams.get("season"));
      return HttpResponse.json({ ...VALUATIONS.meta });
    }));
    const { result } = renderHook(() => useValuationMeta(undefined, true), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.season).toBe(2027);
    expect(seen).toEqual([null]);
  });
```

並在該檔 import 加 `import { VALUATIONS } from "@/test/fixtures";`。

`src/features/teams/TeamPage.test.tsx`：import 改為

```tsx
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { DETAILS, TEAM, TEAMS, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, viewOf, withInseason } from "@/test/server";
```

在 `describe` 內最後加：

```tsx
  it("lists players with projection columns and two sum rows", async () => {
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "位置", "球員", "NBA 隊", "Yahoo 位置", "PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%",
      "DD機率", "每週場數", "整季排名", "每場排名", "金額",
    ]);
    expect(rowTexts("球員", 1)).toEqual([
      "PG", "Guard Guy", "BOS", "PG,SG", "18.0", "3.0", "6.0", "1.0", "0.2", "2.0", "2.5", "42.9%", "—", "38.5%",
      "5.0%", "3.3", "2", "1", "$20",
    ]);
    expect(rowTexts("球員", 2).slice(0, 2)).toEqual(["C", "Nikola Jokić"]);
    expect(rowTexts("球員", 3)).toEqual(["BN", "999", "—", "SF", ...Array<string>(11).fill("—"), "—", "—", "—", "—"]);
    expect(rowTexts("球員", 4).slice(-4)).toEqual(["0.5", "40", "—", "$5"]);
    expect(rowTexts("球員", 5)).toEqual([
      "場均加總", "45.1", "15.4", "15.8", "2.4", "1.0", "5.1", "3.7", "51.6%", "83.9%", "37.8%", "0.9", "", "", "", "",
    ]);
    expect(rowTexts("球員", 6)).toEqual([
      "每週總量", "154.3", "53.3", "54.1", "8.2", "3.5", "17.5", "12.5", "51.8%", "84.2%", "37.9%", "3.0", "", "", "", "",
    ]);
  });

  it("dims IL rows only", async () => {
    renderAt("/teams/Chris");
    await screen.findByRole("table", { name: "球員" });
    expect(screen.getByText("Hurt Guy").closest("tr")).toHaveClass("opacity-50");
    expect(screen.getByText("Guard Guy").closest("tr")).not.toHaveClass("opacity-50");
  });

  it("actual mode before the season hides the player table", async () => {
    renderAt("/teams/Chris?mode=actual");
    expect(await screen.findByText("開季後才有")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "球員" })).not.toBeInTheDocument();
  });

  it("actual mode lists actual per-game stats and games played", async () => {
    withInseason();
    renderAt("/teams/Chris?mode=actual");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "位置", "球員", "NBA 隊", "Yahoo 位置", "PTS", "REB", "AST", "ST", "BLK", "TO", "3PTM", "FG%", "FT%", "3P%",
      "DD機率", "已出賽",
    ]);
    expect(rowTexts("球員", 1)).toEqual([
      "PG", "Guard Guy", "BOS", "PG,SG", "20.5", "3.2", "5.5", "1.1", "0.3", "2.2", "2.8", "46.7%", "—", "40.0%",
      "0.0%", "12",
    ]);
    expect(rowTexts("球員", 3)).toEqual(["BN", "999", "—", "SF", ...Array<string>(11).fill("—"), "0"]);
    expect(rowTexts("球員", 5)).toEqual([
      "場均加總", "45.5", "16.2", "15.5", "2.6", "1.2", "5.2", "3.8", "51.5%", "80.0%", "38.0%", "0.9", "",
    ]);
    expect(rowTexts("球員", 6).slice(0, 2)).toEqual(["每週總量", "160.0"]);
  });

  it("clicking a player name opens the drawer; players without projection are plain text", async () => {
    const user = userEvent.setup();
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).queryByText("估值走勢")).not.toBeInTheDocument();
  });

  it("drawer uses the team page's view", async () => {
    withInseason();
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations/:playerId`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json(DETAILS.jok);
    }));
    const user = userEvent.setup();
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("figure", { name: "估值走勢圖" })).toBeInTheDocument();
    expect(seen).toEqual(["inseason"]);
  });

  it("names are plain text until the valuation meta has loaded", async () => {
    server.use(http.get(`${API}/api/valuations/meta`, async () => {
      await delay(100);
      return HttpResponse.json(VALUATIONS.meta);
    }));
    renderAt("/teams/Chris");
    const table = await screen.findByRole("table", { name: "球員" });
    expect(within(table).getByText("Guard Guy")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Guard Guy" })).toBeInTheDocument();
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/teams src/features/valuation/queries.test.tsx`

Expected: FAIL。找不到表格「球員」；`useValuationMeta(undefined, true)` 不發請求（`isSuccess` 一直為 false）。

- [ ] **Step 3: `useValuationMeta` 可在沒有季別時查最新季**

`src/features/valuation/queries.ts` 的 `useValuationMeta` 改為：

```ts
/**
 * 省略 view：API 回該季的預設檢視（有季中快照為 inseason）。
 * 交易建議頁等知道季別才查（enabled 預設）；隊伍頁回應沒有季別，傳 enabled 直接查最新季（API 省略 season 時取最新季）。
 */
export function useValuationMeta(season: number | undefined, enabled = season !== undefined) {
  return useQuery<ValuationList["meta"], ApiError>({
    queryKey: ["valuations-meta", season],
    queryFn: () => unwrap(() => api.GET("/api/valuations/meta", { params: { query: { season } } })),
    enabled,
  });
}
```

- [ ] **Step 4: 球員表**

`src/features/teams/queries.ts` 在 `export type PerGame …` 之後加：

```ts
export type TeamPlayer = components["schemas"]["TeamPlayer"];
```

新檔 `src/features/teams/TeamPlayersTable.tsx`：

```tsx
import { categoryLabel } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatDollars, formatStat } from "@/features/valuation/format";
import { cn } from "@/lib/utils";
import { formatField, STAT_FIELDS } from "./format";
import type { Mode } from "./ModeToggle";
import type { PerGame, TeamPlayer } from "./queries";

const STAT_HEADERS = STAT_FIELDS.map(([field, key]) => (field === "dd_rate" ? "DD機率" : categoryLabel(key)));
const LEADING = ["位置", "球員", "NBA 隊", "Yahoo 位置"];
const HEADERS: Record<Mode, string[]> = {
  projection: [...LEADING, ...STAT_HEADERS, "每週場數", "整季排名", "每場排名", "金額"],
  actual: [...LEADING, ...STAT_HEADERS, "已出賽"],
};
// 數據欄之後的欄數；加總列在這些欄留白。
const TRAILING: Record<Mode, number> = { projection: 4, actual: 1 };

function StatCells({ line, sum = false }: { line: PerGame | null; sum?: boolean }) {
  return STAT_FIELDS.map(([field]) => <Td key={field}>{line ? formatField(line, field, sum) : "—"}</Td>);
}

// 沒有預測（不在估值中）或詳細面板尚不可用（onSelect 未給）時，名字不可點。
function PlayerRow({ p, mode, onSelect }: { p: TeamPlayer; mode: Mode; onSelect?: (playerId: string) => void }) {
  const label = p.player.name ?? p.player.player_id;
  const proj = p.projection;
  return (
    <tr className={cn("border-b", p.slot === "IL" && "opacity-50")}>
      <Td>{p.slot}</Td>
      <Td>
        {onSelect && proj ? (
          <button type="button" className="whitespace-nowrap hover:underline" onClick={() => onSelect(p.player.player_id)}>
            {label}
          </button>
        ) : (
          <span className="whitespace-nowrap">{label}</span>
        )}
      </Td>
      <Td>{p.player.nba_team ?? "—"}</Td>
      <Td>{p.yahoo_positions}</Td>
      {mode === "projection" ? (
        <>
          <StatCells line={proj?.per_game ?? null} />
          <Td>{proj ? formatStat(proj.weekly_games) : "—"}</Td>
          <Td>{proj?.rank ?? "—"}</Td>
          <Td>{proj?.per_game_rank ?? "—"}</Td>
          <Td>{proj ? formatDollars(proj.dollars) : "—"}</Td>
        </>
      ) : (
        <>
          <StatCells line={p.actual.per_game} />
          <Td>{p.actual.games}</Td>
        </>
      )}
    </tr>
  );
}

function SumRow({ label, line, trailing }: { label: string; line: PerGame; trailing: number }) {
  return (
    <tr className="border-b font-medium">
      <td colSpan={LEADING.length} className="px-2 py-1">{label}</td>
      <StatCells line={line} sum />
      {Array.from({ length: trailing }, (_, i) => <td key={i} />)}
    </tr>
  );
}

export function TeamPlayersTable({ players, lines, mode, onSelect }: {
  players: TeamPlayer[];
  lines: { per_game: PerGame; weekly: PerGame };
  mode: Mode;
  onSelect?: (playerId: string) => void;
}) {
  return (
    <SimpleTable label="球員" headers={HEADERS[mode]}>
      {players.map((p) => <PlayerRow key={p.player.player_id} p={p} mode={mode} onSelect={onSelect} />)}
      <SumRow label="場均加總" line={lines.per_game} trailing={TRAILING[mode]} />
      <SumRow label="每週總量" line={lines.weekly} trailing={TRAILING[mode]} />
    </SimpleTable>
  );
}
```

- [ ] **Step 5: 隊伍頁接上球員表與詳細面板**

`src/features/teams/TeamPage.tsx` 整檔替換為：

```tsx
import { useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { teamPath } from "./format";
import { type Mode, ModeToggle } from "./ModeToggle";
import { type TeamDetail, useTeamDetail } from "./queries";
import { TeamPlayersTable } from "./TeamPlayersTable";
import { TeamSelect } from "./TeamSelect";
import { TeamTotalsCard } from "./TeamTotalsCard";

const parseMode = (m: string | null): Mode => (m === "actual" ? "actual" : "projection");

function TeamBody({ detail, mode, onSelect }: { detail: TeamDetail; mode: Mode; onSelect?: (playerId: string) => void }) {
  const lines = mode === "projection" ? detail.totals.projection : detail.totals.actual;
  // 實際模式：開季前（非 IL 球員都還沒出賽）API 回 null。
  if (lines === null) return <p className="text-sm text-muted-foreground">開季後才有</p>;
  return (
    <>
      <TeamTotalsCard
        lines={lines}
        rates={mode === "projection" ? detail.category_rates : null}
        weeks={"weeks" in lines ? lines.weeks : undefined}
      />
      <section className="space-y-2">
        <h2 className="font-semibold">球員</h2>
        <TeamPlayersTable players={detail.players} lines={lines} mode={mode} onSelect={onSelect} />
      </section>
    </>
  );
}

export function TeamPage() {
  // 路由 /teams/:team 保證有值；React Router 已解碼（中文、空白）。
  const team = useParams().team!;
  const { search } = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = parseMode(searchParams.get("mode"));
  const { data, error } = useTeamDetail(team);
  // 隊伍頁回應沒有季別：API 省略 season 時兩邊都取最新季，詳細面板的季別取 /api/valuations/meta；檢視用隊伍頁的 view。
  const { data: meta } = useValuationMeta(undefined, data !== undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 季別未知前不開面板。
  const onSelect = meta ? setSelectedId : undefined;

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-lg font-semibold">隊伍</h1>
        {/* 換隊時保留 ?mode= */}
        <TeamSelect value={team} onChange={(t) => navigate({ pathname: teamPath(t), search })} />
        <ModeToggle mode={mode} onChange={(m) => setSearchParams({ mode: m })} />
        {data && (
          <p className="text-sm">
            <span className="text-2xl font-semibold tabular-nums">{data.expected_wins?.toFixed(2) ?? "—"}</span>
            <span className="text-muted-foreground"> / 11 每週預期勝類數</span>
          </p>
        )}
      </div>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      ) : !data ? (
        <div className="space-y-2" role="status" aria-label="載入中">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
        </div>
      ) : (
        <TeamBody detail={data} mode={mode} onSelect={onSelect} />
      )}
      <PlayerDrawer playerId={selectedId} season={meta?.season} view={data?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
```

- [ ] **Step 6: 執行，確認通過**

Run: `pnpm test src/features/teams src/features/valuation src/features/moves src/app`

Expected: PASS（交易建議頁仍以 `useValuationMeta(season)` 的預設 `enabled` 等季別）。

- [ ] **Step 7: 文件**

`README.md` 頁面表「隊伍」列改為：

```markdown
| 隊伍 | `/teams/<隊名>` | 一隊每位球員的預測或本季實際數據（`?mode=projection` 或 `?mode=actual`）、整隊加總與勝率、球員詳細面板；`/teams` 導向我的隊 |
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §4.4 最後一點

```markdown
- 交易建議頁點球員名字也開同一個面板（`PlayerDrawer` 重用），檢視取該季的預設（有快照為季中）。
```

改為：

```markdown
- 交易建議頁、隊伍頁點球員名字也開同一個面板（`PlayerDrawer` 重用）。交易建議頁的檢視取該季的預設（有快照為季中）；隊伍頁取隊伍頁回應的 `view`，季別取 `GET /api/valuations/meta`（最新季）。
```

`docs/superpowers/specs/2026-10-03-teams-perspective-design.md` 開頭的

```markdown
- 狀態：待審閱
```

改為：

```markdown
- 狀態：已實作
```

- [ ] **Step 8: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 9: Commit**

```bash
git add src/features/teams src/features/valuation/queries.ts src/features/valuation/queries.test.tsx README.md \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md \
        docs/superpowers/specs/2026-10-03-teams-perspective-design.md
git commit -F- <<'EOF'
feat: add player table and drawer to the team page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```
