# 每週對戰與先發（網頁）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增 leftNav「對戰」頁（`/matchup?team=`），顯示任一隊本週 H2H 對戰的五個區塊：頁首（週次、對手、雙方預期勝類數、計算時間）、11 類表、每日先發、streaming 建議、本週對戰總覽。

**Architecture:**
- 型別：同前兩份 plan，由 API repo 的 FastAPI app 物件直接匯出 OpenAPI（不啟動 API、不連資料庫），再用 `openapi-typescript` 產生 `src/api/schema.d.ts`。
- 新 feature 目錄 `src/features/matchup/`：
  - `queries.ts`：`useMatchup(team?)`（`GET /api/matchup`；不設 `placeholderData`，換隊顯示骨架）。
  - `format.ts`：`formatWins`、`formatAmount`（命中率類加 `%`）、`dayLabel`、`slotLabel`。
  - 元件：`MatchupHeader`（頁首）、`CategoryTable`（11 類）、`LineupTable`（每日先發）、`StreamTable`（streaming）、`PairsTable`（本週對戰總覽）；`MatchupPage` 組裝。
- 頁面骨架照抄交易建議頁 `MovesPage`：`?team=`（空字串視同省略）、`TeamSelect`（重用）、換隊時關閉詳細面板、`useValuationMeta(run.season)` 取面板檢視、meta 載入前名字不可點。
- 重用：`SimpleTable`／`Td`、`PlayerName`（點名字的規則）、`categoryLabel`、`rateBackground`、`formatDelta`（`features/moves`）；`formatPct`、`formatStat`（`features/valuation`）；`MovesHeader.tsx` 的黃色 `Notice`（改為 export）；`PlayerDrawer`。
- 每日先發的欄需要逐欄淡化，`SimpleTable` 只收字串表頭，所以 `LineupTable` 自己寫 `<table>`（同樣的 class）。

**Tech Stack:** pnpm、Vite 8、React 19、TypeScript、React Router 8、TanStack Query 5、shadcn/ui ＋ Tailwind 4、openapi-fetch、openapi-typescript、lucide-react、Vitest 5、React Testing Library、user-event、MSW 3（全部已安裝，不新增套件）

**Spec:** `/Users/admin/Desktop/workRepo2/nba-fantasy-analysis/docs/superpowers/specs/2026-10-04-weekly-matchup-design.md`（分析端 repo），只實作 §6.2、§6.3 與 §9 的「網頁」列。

API 回應形狀以 API plan 為準：`/Users/admin/Desktop/workRepo2/nba-fantasy-api/docs/superpowers/plans/2026-10-04-weekly-matchup-api.md`（檔尾「完成後的回應形狀」）：
- `GET /api/matchup?season=&team=` → `Matchup`：`{run: MatchupRun, opponent: string | null, expected_wins: number | null, opponent_expected_wins: number | null, categories: MatchupCategory[], lineup: MatchupLineup, streams: MatchupStream[], pairs: MatchupPair[]}`。
- `MatchupRun`：`{season, week, week_start, week_end, run_at, as_of, source, my_team, team, variance_scale, rosters_dirty}`（日期為 ISO 字串）。
- `MatchupCategory`：`{category, mine: MatchupSide, opponent: MatchupSide | null, win_prob: number | null, label: "穩贏" | "必輸" | "關鍵" | null}`；固定 11 筆，順序 fg_pct ft_pct tpm tp_pct pts reb ast stl blk tov dd。`MatchupSide`：`{actual: number | null, projected: number | null}`，**分析端的值原樣**：計數類為總量、命中率類（fg_pct、ft_pct、tp_pct）為 0–1 的比例（例如 `0.478`；API 原樣轉出分析端的值），沒有出手為 null。
- `MatchupLineup`：`{days: string[], players: LineupPlayer[], recommended_from: string | null}`；`LineupPlayer`：`{player: PlayerRef, yahoo_positions, slots: {[date]: slot}}`，slot 為 `PG SG G SF PF F C Util BN`；當天沒比賽（或 IL）的日子不在 `slots`。
- `MatchupStream`：`{rank, add: PlayerRef, drop: PlayerRef, add_games: integer, delta, gain_cat | null, loss_cat | null}`；`MatchupPair`：`{team_a, team_b, expected_wins_a, expected_wins_b}`。
- 錯誤：404／503 為 `ErrorDetail {detail}`；該季沒有 run → `no matchup for season 2027; run nba-analysis matchup --season 2027`；隊名不在該次執行 → `team <名稱> not found`；`team` 空字串同省略。

### 跨 repo 依賴（必讀）

- 執行順序 analysis → API → web（spec §9）。**本 plan 開始前，API repo 的 `feat/weekly-matchup` 必須已 merge 進 `main`**；Task 1 Step 1 檢查 API repo `main` 上有 `/matchup` route 與 `Matchup*` schemas，找不到就停下回報 BLOCKED，不可手寫型別。
- 網頁測試全部用 MSW，不需要 API 或資料庫在執行。

### 已決定的模糊點

1. 命中率類（FG% FT% 3P%）的 `actual`／`projected` 為 0–1 的比例（使用者決定 2026-10-04，API 不換算），用既有的 `formatPct`（`@/features/valuation/format`，乘 100、小數 1 位）顯示，例如 `0.478` → `47.8%`；不另寫 `toFixed` 加 `%` 的邏輯；計數類（含 TO、DD）用 `formatStat`（小數 1 位）；null 顯示「—」。TO 只顯示數字，不反向。
2. 預期勝類數顯示小數 1 位（spec 範例 `6.4 : 4.6`），我方在前、對手在後；本週對戰總覽同格式。數值照 API 回應顯示：API 以 `opponent_expected_wins` ＝ 11 − `expected_wins` 計算（`pairs` 以 `team_a` 視角、`expected_wins_b` ＝ 11 − `expected_wins_a`），所以每組兩數相加為 11，網頁不自行運算。
3. 頁首只放 spec §6.3 列出的項目：「第 N 週（YYYY-MM-DD – YYYY-MM-DD）」、「計算 〈本地時間〉」（`toLocaleString()`，同交易建議頁）、「對手 〈隊名〉」、預期勝類數、`rosters_dirty` 黃色提示。不顯示來源、k、「建議可能過時」。
4. 對手未定（`opponent` 為 null）：頁首以「季後賽對手未定」取代對手與預期勝類數；類別表對手兩欄與勝率顯示「—」、勝率不上色；streaming 依回應（API 回 `[]` → 「沒有建議」）；本週對戰總覽照回應顯示。
5. 類別表的「標籤」欄：`label` 為 null 時留空（不是「—」，避免與「沒有資料」混淆）。
6. 每日先發：表頭日期為 `11/2（一）`（以 UTC 解析 ISO 日期，不受時區影響）；`BN` 顯示「板凳」，其他位置原樣（`Util` 不翻譯）；當天沒比賽留空；IL 或沒有任何比賽的球員整列留空。淡化 = `opacity-50`，表頭與該欄每格都套用。
7. `recommended_from` 為 null（對手未定、或本週已無可建議的日子）時**不淡化任何欄**（使用者決定 2026-10-04）。分析端對每個有對手的隊都標示建議，所以看他隊時 `recommended_from` 也有值、照樣淡化。
8. 點名字開面板沿用 `PlayerName`：`name` 為 null（API 查不到 `dim_player`）或 meta 尚未載入時是純文字；季別取 `run.season`，檢視取 `GET /api/valuations/meta` 對該季的預設（同交易建議頁）。有名字但沒有估值的球員，面板顯示 API 的 404 `detail`（同交易建議頁）。
9. 「每週簽約上限 5 次」一律顯示在 streaming 區塊下方（含「沒有建議」時）。
10. 本週對戰總覽兩欄「對戰」（`A vs B`）與「預期勝類數」（`a : b`），依 API 順序；`pairs` 為空時顯示「沒有已確定的對戰」。不特別標示目前視角那一組。
11. `lineup.players` 為空（API 在名單表不存在時回 `[]`）時仍顯示只有表頭的表格，不另加訊息。
12. 換隊不保留舊資料（骨架），並關閉已開的詳細面板（同交易建議頁）。

## Global Constraints

- **環境**
  - repo：`/Users/admin/Desktop/workRepo2/nba-fantasy-web`；所有工作在分支 `feat/weekly-matchup`（Task 1 Step 1 由 `main` 建立）。
  - Node 24；套件管理只用 pnpm。
- **Port**：開發伺服器 `127.0.0.1:55173`；API 在 `58000`。本 plan 不需要啟動任何伺服器。
- **API 位址**：只來自 `import.meta.env.VITE_API_BASE_URL`，值放 `.env`；只 commit `.env.example`；程式碼不得寫死任何 URL。
- **前置條件**：API repo `main` 已含 API plan 的三個 task（`routes.py` 有 `"/matchup"`；`schemas.py` 有 `Matchup`、`MatchupLineup`、`MatchupStream`、`MatchupPair`）。不需要 API 在執行。找不到時停止並回報 BLOCKED。
- **產生的檔案**：`src/api/schema.d.ts` 只能由 `openapi-typescript` 產生，不可手改。
- **依賴**：不新增任何套件（`package.json`、`pnpm-lock.yaml` 不動）。
- **介面文字**
  - 繁體中文；技術詞（Streaming、Yahoo、Util）保留原文。
  - leftNav「對戰」（`/matchup`）；頁標題 h1「對戰」。
  - 11 類標籤重用 `categoryLabel`（`FG% FT% 3PTM 3P% PTS REB AST ST BLK TO DD`）。
  - 固定文案：「季後賽對手未定」「名單檔有未 commit 的修改」「板凳」「沒有建議」「每週簽約上限 5 次」「沒有已確定的對戰」。
  - NULL 顯示「—」（唯一例外：類別標籤 null 留空、先發沒比賽留空）。
- **QueryClient**：`retry: false`，既有決策，不改；`useMatchup` 不設 `placeholderData`。
- **新版套件寫法**：MSW 3 匯入 `msw/http`、`msw/node`，`delay` 由 `msw` 匯入；實際 API 與本 plan 不符時，以套件說明調整，並在報告中寫明。
- **品質**
  - 不留死碼；不過度設計：不加抽象層，不為未來加參數。
  - 重用既有 format 函式與元件，不重寫同功能的函式。
  - `pnpm test` 不可有 React act warning 或 console error（Recharts 在 jsdom 量不到尺寸的 `console.warn` 不算）。
- **驗證**：每個 task 結束前，`pnpm test`、`pnpm build`、`pnpm lint` 都要通過。
- **Commit 與文件**
  - 改 code 的同一個 commit 內，同步更新因此失真的文件（`README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`）。
  - commit message 結尾加執行者 harness 指定的 `Co-Authored-By:` trailer。本 plan 範例寫 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`；subagent 換成自己環境給的那一行。

## Review Focus

1. **季後賽對手未定**（`opponent`、雙方預期勝類數、每類 `opponent`／`win_prob`／`label` 皆為 null，`streams` 為 `[]`，`recommended_from` 為 null）
   - 預期：頁首「季後賽對手未定」、沒有「對手」與比分；類別表對手欄與勝率「—」且不上色；先發照常顯示；streaming「沒有建議」；本週對戰總覽照回應（只剩已確定的組）；`pairs` 全空時「沒有已確定的對戰」。不可因 null 而 crash（例如 `rateBackground(null)`、`toFixed` on null）。
   - 測試：Task 2 `playoff opponent undecided shows 季後賽對手未定 instead of the opponent`；Task 3 `undecided opponent shows dashes without colors`；Task 5 `playoff opponent undecided still shows the lineup and the pairs as returned`、`empty pairs show 沒有已確定的對戰`。
2. **14 天的聯盟週**（第 7、17 週）
   - 預期：16 欄（球員、Yahoo 位置＋14 天），表頭 `11/30（一）`…`12/13（日）` 不重複；跨到第二週的日子照樣淡化／不淡化；頁首「第 7 週（2026-11-30 – 2026-12-13）」。
   - 測試：Task 4 `shows all 14 days of a two-week period`。
3. **`recommended_from` 為 null**（對手未定、本週最後一天）
   - 預期：不淡化任何欄，也不報錯。
   - 測試：Task 4 `dims nothing without recommended_from`。
4. **隊名含空白與中文、打錯或空字串出現在 `?team=`**
   - 預期：`?team=IU%20信徒` 原樣送到 API 並選中該隊；`?team=` 視同省略；不存在的隊顯示 API `detail`，選任一隊可恢復。
   - 測試：Task 1 `passes the team name to the API`；Task 2 `keeps the team from the URL`、`an empty team param falls back to my team`、`unknown team shows the API detail and the select recovers`。
5. **命中率類沒有出手（`actual` 為 null）與百分比刻度**
   - 預期：該格「—」；有值（0–1 的比例，例如 `0.478`）時顯示 `47.8%`，不是 `0.5%` 或 `4780.0%`。
   - 測試：Task 3 `format.test.ts` 的 `formats percent categories as percentages and counts as totals`、`MatchupPage.test.tsx` 的 `lists 11 categories with amounts, win rates and labels`（FT% 我方目前為「—」）。

---

## 檔案結構

| 檔案 | 職責 | Task |
|---|---|---|
| `src/api/schema.d.ts` | 產生的型別 | 1 |
| `src/features/matchup/queries.ts`（新） | `type Matchup`、`useMatchup(team?)` | 1 |
| `src/test/fixtures.ts` | `MATCHUP`、`MATCHUP_UNDECIDED` | 1 |
| `src/test/server.ts` | `/api/matchup` handler（依 `team` 回應，未知隊 404） | 1 |
| `src/features/matchup/format.ts`（新） | `formatWins`、`formatAmount`、`dayLabel`、`slotLabel` | 2、3、4 |
| `src/features/matchup/MatchupHeader.tsx`（新） | 頁首（`region`「對戰摘要」） | 2 |
| `src/features/moves/MovesHeader.tsx` | `Notice` 改為 export | 2 |
| `src/features/matchup/MatchupPage.tsx`（新） | 頁面組裝、`?team=`、詳細面板 | 2–5 |
| `src/features/matchup/CategoryTable.tsx`（新） | 11 類表 | 3 |
| `src/features/matchup/LineupTable.tsx`（新） | 每日先發與淡化 | 4 |
| `src/features/matchup/StreamTable.tsx`（新） | Streaming 建議 | 5 |
| `src/features/matchup/PairsTable.tsx`（新） | 本週對戰總覽 | 5 |
| `src/app/navItems.ts`、`src/app/routes.tsx`、`src/app/Layout.test.tsx` | leftNav「對戰」、`/matchup` | 2 |
| `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md` | 同 commit 更新 | 2–5 |

---

### Task 1: 重新產生 API 型別、matchup query、fixtures 與 MSW handler

**Files:**
- Modify: `src/api/schema.d.ts`（產生）
- Create: `src/features/matchup/queries.ts`
- Create: `src/features/matchup/queries.test.tsx`
- Modify: `src/test/fixtures.ts`
- Modify: `src/test/server.ts`

**Interfaces:**
- Consumes: API repo `main` 的 `nba_fantasy_api.main.app`（FastAPI 物件；`app.openapi()` 回傳 OpenAPI dict）；既有 fixtures 的 `ref`、`TEAMS`。
- Produces:
  - `components["schemas"]`：`Matchup`、`MatchupRun`、`MatchupCategory`、`MatchupSide`、`MatchupLineup`、`LineupPlayer`、`MatchupStream`、`MatchupPair`；path `/api/matchup`（query `season?`、`team?`）。
  - `src/features/matchup/queries.ts`：`type Matchup`、`useMatchup(team?: string): UseQueryResult<Matchup, ApiError>`（queryKey `["matchup", team ?? null]`）。
  - fixtures：`MATCHUP: Matchup`（Chris 對 Rival、第 3 週 2026-11-02 – 11-08、`recommended_from` `2026-11-05`、先發 `guard`／`jok`／`hurt`、streaming 1 筆、pairs 2 組）；`MATCHUP_UNDECIDED: Matchup`（對手未定）。
  - server：`/api/matchup` 省略 `team` 回 `MATCHUP`；`team` 在 `TEAMS` 中回 `MATCHUP` 且 `run.team` 改為該隊；否則 404 `team <名稱> not found`。

- [ ] **Step 1: 建立分支並確認 API 實作已 merge**

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
git switch -c feat/weekly-matchup
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
git -C "$API_REPO" branch --show-current
grep -c '"/matchup"' "$API_REPO/nba_fantasy_api/routes.py"
grep -c -E 'class Matchup\(|class MatchupLineup|class MatchupStream|class MatchupPair' "$API_REPO/nba_fantasy_api/schemas.py"
```

Expected：第一行 `main`；第二行 `1`；第三行 `4`。

任一不符：停止，回報 BLOCKED（「API plan 尚未 merge 進 main」），不要手寫型別。

- [ ] **Step 2: 由 app 物件產生 OpenAPI 與型別（不啟動伺服器）**

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
OPENAPI="$(mktemp -d)/openapi.json"
( set -a; . "$API_REPO/.env"; set +a
  cd "$API_REPO" && PYTHONPATH="$API_REPO" "$API_REPO/venv/bin/python" -c \
    'import json; from nba_fantasy_api.main import app; print(json.dumps(app.openapi()))' ) > "$OPENAPI"
pnpm exec openapi-typescript "$OPENAPI" -o src/api/schema.d.ts
```

這段指令的運作：
- `.env` 只提供 `load_settings()` 需要的變數。
- 連線池是 `open=False`，所以不會連資料庫。
- `PYTHONPATH` 讓 repo 內的程式碼優先於 venv 內安裝的版本。
- 產出與 `pnpm gen:api` 對執行中 API 的結果相同（spec §6.2）。

驗證：

```bash
grep -c -E 'MatchupRun|MatchupLineup|MatchupStream|MatchupPair|LineupPlayer|"/api/matchup"' src/api/schema.d.ts
pnpm build
```

Expected：第一行大於等於 6；`pnpm build` PASS（新型別尚未被使用，既有程式不受影響）。

- [ ] **Step 3: 寫失敗的測試**

新檔 `src/features/matchup/queries.test.tsx`：

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { MATCHUP } from "@/test/fixtures";
import { API, server } from "@/test/server";
import { useMatchup } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

describe("matchup queries", () => {
  it("loads my team's matchup without a team param", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    const { result } = renderHook(() => useMatchup(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(MATCHUP);
    expect(seen).toEqual([null]);
  });

  it("passes the team name to the API", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    const { result } = renderHook(() => useMatchup("IU 信徒"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(seen).toEqual(["IU 信徒"]);
  });

  it("default handler echoes the team and 404s unknown teams", async () => {
    const { result } = renderHook(() => useMatchup("IU 信徒"), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.run.team).toBe("IU 信徒");
    const { result: unknown } = renderHook(() => useMatchup("Nobody"), { wrapper });
    await waitFor(() => expect(unknown.current.isError).toBe(true));
    expect(unknown.current.error?.message).toBe("team Nobody not found");
  });
});
```

（第三個測試用預設 handler，驗證它把 `run.team` 換成請求的隊名，並對未知隊名回 API 的 404 `detail`。）

- [ ] **Step 4: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。`./queries` 不存在；`@/test/fixtures` 沒有 `MATCHUP`。

- [ ] **Step 5: 實作 query**

新檔 `src/features/matchup/queries.ts`：

```ts
import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type Matchup = components["schemas"]["Matchup"];

/** team 省略時 API 回我的隊（my_team），season 省略時取最新一季。換隊不保留舊資料（顯示骨架）。 */
export function useMatchup(team?: string) {
  return useQuery<Matchup, ApiError>({
    queryKey: ["matchup", team ?? null],
    queryFn: () => unwrap(() => api.GET("/api/matchup", { params: { query: { team } } })),
  });
}
```

- [ ] **Step 6: fixtures 與 MSW handler**

`src/test/fixtures.ts`：檔頭 import 加一行（與既有三行並列）：

```ts
import type { Matchup } from "@/features/matchup/queries";
```

檔尾加：

```ts
type Side = [number | null, number | null];
type Label = Matchup["categories"][number]["label"];

const side = ([actual, projected]: Side) => ({ actual, projected });
const cat = (category: string, mine: Side, opponent: Side, win_prob: number, label: Label) =>
  ({ category, mine: side(mine), opponent: side(opponent), win_prob, label });

// 第 3 週（7 天），as_of 11-04，我方建議從 11-05 起。win_prob 總和 6.4（= expected_wins）。
// 命中率類的 actual／projected 是 0–1 的比例（0.478 表示 47.8%）；FT% 我方目前沒有出手（null）。
// expected_wins 與 opponent_expected_wins 相加為 11（API 以 11 − expected_wins 計算）。
export const MATCHUP: Matchup = {
  run: {
    season: 2027, week: 3, week_start: "2026-11-02", week_end: "2026-11-08",
    run_at: "2026-11-04T01:05:00Z", as_of: "2026-11-04", source: "B 季中快照 2026-11-04",
    my_team: "Chris", team: "Chris", variance_scale: 1.2, rosters_dirty: false,
  },
  opponent: "Rival",
  expected_wins: 6.4,
  opponent_expected_wins: 4.6,
  categories: [
    cat("fg_pct", [0.478, 0.481], [0.452, 0.46], 0.71, null),
    cat("ft_pct", [null, 0.8], [0.75, 0.775], 0.62, "關鍵"),
    cat("tpm", [20, 51.5], [18, 44.0], 0.66, "關鍵"),
    cat("tp_pct", [0.361, 0.37], [0.35, 0.362], 0.55, "關鍵"),
    cat("pts", [312, 801.5], [280, 690.2], 0.93, "穩贏"),
    cat("reb", [120, 300.2], [150, 350.0], 0.05, "必輸"),
    cat("ast", [70, 180.3], [60, 170.1], 0.68, "關鍵"),
    cat("stl", [15, 40.2], [14, 38.0], 0.6, "關鍵"),
    cat("blk", [8, 20.1], [12, 28.0], 0.2, null),
    cat("tov", [30, 75.2], [35, 80.1], 0.75, null),
    cat("dd", [3, 7.5], [2, 5.0], 0.65, "關鍵"),
  ],
  lineup: {
    days: ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07", "2026-11-08"],
    // 依名單順序；hurt 在 IL，本週沒有任何先發列。
    players: [
      { player: ref("guard", "Guard Guy", "BOS"), yahoo_positions: "PG,SG",
        slots: { "2026-11-02": "PG", "2026-11-04": "PG", "2026-11-05": "G", "2026-11-07": "BN" } },
      { player: ref("jok", "Nikola Jokić", "DEN"), yahoo_positions: "C",
        slots: { "2026-11-02": "C", "2026-11-03": "C", "2026-11-05": "C", "2026-11-06": "Util" } },
      { player: ref("hurt", "Hurt Guy", "LAL"), yahoo_positions: "SG", slots: {} },
    ],
    recommended_from: "2026-11-05",
  },
  streams: [
    { rank: 1, add: ref("fa", "Free Agent", null), drop: ref("999", null, null), add_games: 3, delta: 0.42,
      gain_cat: "blk", loss_cat: "tov" },
  ],
  pairs: [
    { team_a: "Chris", team_b: "Rival", expected_wins_a: 6.4, expected_wins_b: 4.6 },
    { team_a: "IU 信徒", team_b: "Bench Mob", expected_wins_a: 5.9, expected_wins_b: 5.1 },
  ],
};

// 季後賽對手未定（spec §4.6）：只排陣容（沒有建議日），沒有勝率與 streaming；pairs 只列已確定的組。
export const MATCHUP_UNDECIDED: Matchup = {
  ...MATCHUP,
  opponent: null,
  expected_wins: null,
  opponent_expected_wins: null,
  categories: MATCHUP.categories.map((c) => ({ ...c, opponent: null, win_prob: null, label: null })),
  lineup: { ...MATCHUP.lineup, recommended_from: null },
  streams: [],
  pairs: [MATCHUP.pairs[1]],
};
```

`src/test/server.ts`：fixtures 的 import 改為

```ts
import {
  DETAILS, HISTORY, INSEASON, MATCHUP, MOVES, PRESEASON_WITH_SNAPSHOT, TEAM, TEAM_INSEASON, TEAMS, VALUATIONS,
} from "./fixtures";
```

`setupServer(...)` 中 `http.get(\`${API}/api/teams/:team\`, …)` 那行之後加：

```ts
  // run.team 跟著請求的 team（省略時為 MATCHUP 的 Chris）；不在 TEAMS 的隊名同 API 回 404。
  http.get(`${API}/api/matchup`, ({ request }) => {
    const team = new URL(request.url).searchParams.get("team");
    if (team === null) return HttpResponse.json(MATCHUP);
    return TEAMS.some((t) => t.team === team)
      ? HttpResponse.json({ ...MATCHUP, run: { ...MATCHUP.run, team } })
      : HttpResponse.json({ detail: `team ${team} not found` }, { status: 404 });
  }),
```

- [ ] **Step 7: 執行，確認通過**

Run: `pnpm test src/features/matchup`

Expected: PASS（3 個測試）。

- [ ] **Step 8: 全部驗證**

Run: `pnpm build && pnpm test && pnpm lint`

Expected: 全部 PASS。

- [ ] **Step 9: Commit**

本 task 沒有讓任何文件失真（`schema.d.ts` 的產生方式不變；頁面尚未加入）。

```bash
git add src/api/schema.d.ts src/features/matchup src/test/fixtures.ts src/test/server.ts
git commit -F- <<'EOF'
chore: regenerate API types and add matchup query

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: 對戰頁：路由、leftNav、頁首與切換隊伍

**Files:**
- Create: `src/features/matchup/format.ts`、`src/features/matchup/format.test.ts`
- Create: `src/features/matchup/MatchupHeader.tsx`
- Create: `src/features/matchup/MatchupPage.tsx`
- Create: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `src/features/moves/MovesHeader.tsx`（`Notice` 改為 export）
- Modify: `src/app/navItems.ts`、`src/app/routes.tsx`、`src/app/Layout.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§5）

**Interfaces:**
- Consumes: Task 1 的 `Matchup`、`useMatchup`、`MATCHUP`、`MATCHUP_UNDECIDED`、`/api/matchup` handler；`@/features/teams/TeamSelect` 的 `TeamSelect({ value, onChange })`。
- Produces:
  - `src/features/matchup/format.ts`：`formatWins(w: number | null): string`。
  - `src/features/moves/MovesHeader.tsx`：`export function Notice({ children }: { children: ReactNode })`。
  - `src/features/matchup/MatchupHeader.tsx`：`MatchupHeader({ matchup: Matchup })`，`<section aria-label="對戰摘要">`。
  - `src/features/matchup/MatchupPage.tsx`：`MatchupPage`（h1「對戰」、`<select aria-label="隊伍">`、骨架 `role="status" aria-label="載入中"`、錯誤 `role="alert"`）。
  - 測試檔 `MatchupPage.test.tsx` 的 helper：`withMatchup(body)`、`teamParam(request)`、`summary()`（後續 task 沿用）。

- [ ] **Step 1: 寫失敗的測試**

新檔 `src/features/matchup/format.test.ts`：

```ts
import { describe, expect, it } from "vitest";
import { formatWins } from "./format";

describe("matchup format", () => {
  it("formats expected wins with one decimal and dash for null", () => {
    expect(formatWins(6.44)).toBe("6.4");
    expect(formatWins(4.56)).toBe("4.6");
    expect(formatWins(null)).toBe("—");
  });
});
```

新檔 `src/features/matchup/MatchupPage.test.tsx`：

```tsx
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MATCHUP, MATCHUP_UNDECIDED } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const withMatchup = (body: object) => server.use(http.get(`${API}/api/matchup`, () => HttpResponse.json(body)));

const teamParam = (request: Request) => new URL(request.url).searchParams.get("team");

const summary = () => screen.findByRole("region", { name: "對戰摘要" });

// Rival 視角：對手與雙方預期勝類數對調。
const RIVAL = {
  ...MATCHUP, run: { ...MATCHUP.run, team: "Rival" }, opponent: "Chris", expected_wins: 4.6, opponent_expected_wins: 6.4,
};

describe("MatchupPage", () => {
  it("shows a skeleton, then the week, opponent, expected wins and run time", async () => {
    renderAt("/matchup");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    const s = await summary();
    expect(screen.getByRole("heading", { level: 1, name: "對戰" })).toBeInTheDocument();
    expect(within(s).getByText("第 3 週（2026-11-02 – 2026-11-08）")).toBeInTheDocument();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    expect(within(s).getByText("6.4 : 4.6")).toBeInTheDocument();
    expect(within(s).getByText(`計算 ${new Date(MATCHUP.run.run_at).toLocaleString()}`)).toBeInTheDocument();
    expect(within(s).queryByText("名單檔有未 commit 的修改")).not.toBeInTheDocument();
  });

  it("warns when rosters have uncommitted changes", async () => {
    withMatchup({ ...MATCHUP, run: { ...MATCHUP.run, rosters_dirty: true } });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("名單檔有未 commit 的修改")).toBeInTheDocument();
  });

  it("playoff opponent undecided shows 季後賽對手未定 instead of the opponent", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("季後賽對手未定")).toBeInTheDocument();
    expect(within(s).queryByText(/對手 /)).not.toBeInTheDocument();
    expect(within(s).queryByText(/ : /)).not.toBeInTheDocument();
  });

  it("shows API detail on 404", async () => {
    server.use(http.get(`${API}/api/matchup`, () =>
      HttpResponse.json({ detail: "no matchup for season 2027; run nba-analysis matchup --season 2027" }, { status: 404 })));
    renderAt("/matchup");
    expect(await screen.findByRole("alert"))
      .toHaveTextContent("no matchup for season 2027; run nba-analysis matchup --season 2027");
  });

  it("shows connection message when API is down", async () => {
    server.use(http.get(`${API}/api/matchup`, () => HttpResponse.error()));
    renderAt("/matchup");
    expect(await screen.findByRole("alert")).toHaveTextContent(`無法連線到 API（${API}）`);
  });

  it("defaults to my team", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    renderAt("/matchup");
    await summary();
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("Chris");
    expect(seen).toEqual([null]);
  });

  it("switching team writes ?team= and shows a skeleton, then that team's matchup", async () => {
    server.use(http.get(`${API}/api/matchup`, async ({ request }) => {
      if (teamParam(request) !== "Rival") return HttpResponse.json(MATCHUP);
      await delay(100);
      return HttpResponse.json(RIVAL);
    }));
    const user = userEvent.setup();
    const { router } = renderAt("/matchup");
    await summary();
    await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "Rival");
    expect(router.state.location.search).toBe("?team=Rival");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "對戰摘要" })).not.toBeInTheDocument();
    const s = await summary();
    expect(within(s).getByText("對手 Chris")).toBeInTheDocument();
    expect(within(s).getByText("4.6 : 6.4")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "隊伍" })).toHaveValue("Rival");
  });

  it("keeps the team from the URL", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json({ ...MATCHUP, run: { ...MATCHUP.run, team: teamParam(request)! } });
    }));
    renderAt(`/matchup?team=${encodeURIComponent("IU 信徒")}`);
    await summary();
    expect(await screen.findByRole("combobox", { name: "隊伍" })).toHaveValue("IU 信徒");
    expect(seen).toEqual(["IU 信徒"]);
  });

  it("an empty team param falls back to my team", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/matchup`, ({ request }) => {
      seen.push(teamParam(request));
      return HttpResponse.json(MATCHUP);
    }));
    renderAt("/matchup?team=");
    await summary();
    expect(seen).toEqual([null]);
  });

  it("unknown team shows the API detail and the select recovers", async () => {
    const user = userEvent.setup();
    renderAt("/matchup?team=Nobody");
    expect(await screen.findByRole("alert")).toHaveTextContent("team Nobody not found");
    const select = await screen.findByRole("combobox", { name: "隊伍" });
    expect(select).toHaveValue("");
    await user.selectOptions(select, "Chris");
    expect(await summary()).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
```

`src/app/Layout.test.tsx` 的 `describe` 內最後加：

```tsx
  it("clicking 對戰 shows the matchup page", async () => {
    const user = userEvent.setup();
    const { router } = renderAt("/");
    await user.click(await screen.findByRole("link", { name: /對戰/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "對戰" })).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "對戰摘要" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/matchup");
    expect(screen.getByRole("link", { name: /對戰/ })).toHaveAttribute("aria-current", "page");
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/matchup src/app`

Expected: FAIL。`./format` 不存在；`/matchup` 沒有路由（找不到 h1「對戰」）；找不到 leftNav「對戰」。

- [ ] **Step 3: format 與頁首**

新檔 `src/features/matchup/format.ts`：

```ts
/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));
```

`src/features/moves/MovesHeader.tsx` 的

```tsx
function Notice({ children }: { children: ReactNode }) {
```

改為（對戰頁共用同樣的黃色提示）：

```tsx
export function Notice({ children }: { children: ReactNode }) {
```

新檔 `src/features/matchup/MatchupHeader.tsx`：

```tsx
import { Notice } from "@/features/moves/MovesHeader";
import { formatWins } from "./format";
import type { Matchup } from "./queries";

// 季後賽對手未定（opponent 為 null）時以一句話取代對手與預期勝類數。
export function MatchupHeader({ matchup: m }: { matchup: Matchup }) {
  const { run } = m;
  return (
    <section aria-label="對戰摘要" className="space-y-2">
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{`第 ${run.week} 週（${run.week_start} – ${run.week_end}）`}</span>
        {" · "}
        <span>{`計算 ${new Date(run.run_at).toLocaleString()}`}</span>
      </p>
      {m.opponent === null ? (
        <p className="font-semibold">季後賽對手未定</p>
      ) : (
        <p className="flex items-baseline gap-3">
          <span className="font-semibold">{`對手 ${m.opponent}`}</span>
          <span className="text-4xl font-semibold tabular-nums">
            {`${formatWins(m.expected_wins)} : ${formatWins(m.opponent_expected_wins)}`}
          </span>
          <span className="text-muted-foreground">預期勝類數</span>
        </p>
      )}
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
    </section>
  );
}
```

- [ ] **Step 4: 頁面**

新檔 `src/features/matchup/MatchupPage.tsx`：

```tsx
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { MatchupHeader } from "./MatchupHeader";
import { useMatchup } from "./queries";

export function MatchupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMatchup(urlTeam);

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">對戰</h1>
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
        <MatchupHeader matchup={data} />
      )}
    </div>
  );
}
```

- [ ] **Step 5: 路由與 leftNav**

`src/app/navItems.ts` 整檔替換為：

```ts
import { ArrowLeftRight, type LucideIcon, Swords, Table2, Users } from "lucide-react";

export const NAV_ITEMS: readonly { path: string; label: string; icon: LucideIcon }[] = [
  { path: "/valuations", label: "球員估值", icon: Table2 },
  { path: "/moves", label: "交易建議", icon: ArrowLeftRight },
  { path: "/teams", label: "隊伍", icon: Users },
  { path: "/matchup", label: "對戰", icon: Swords },
];
```

`src/app/routes.tsx` 整檔替換為：

```tsx
import { Navigate, type RouteObject } from "react-router";
import { MatchupPage } from "@/features/matchup/MatchupPage";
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
      { path: "matchup", element: <MatchupPage /> },
    ],
  },
];
```

- [ ] **Step 6: 執行，確認通過**

Run: `pnpm test src/features/matchup src/features/moves src/app`

Expected: PASS（交易建議頁的提示測試不受 `Notice` export 影響）。

- [ ] **Step 7: 文件**

`README.md`：

設計文件清單最後加一行：

```markdown
- `nba-fantasy-analysis` repo 的 `docs/superpowers/specs/2026-10-04-weekly-matchup-design.md`（每週對戰與先發；本 repo 實作 §6.2、§6.3）
```

頁面表在「隊伍」列之後加：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手與雙方預期勝類數 |
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §5 的 `- \`src/features/teams/\`：…` 那一行之後加：

```markdown
- `src/features/matchup/`：對戰頁（`/matchup?team=`，`GET /api/matchup`），依 `nba-fantasy-analysis` 的 `docs/superpowers/specs/2026-10-04-weekly-matchup-design.md` §6.3；隊伍下拉選單共用 `TeamSelect`。
```

- [ ] **Step 8: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 9: Commit**

```bash
git add src/features/matchup src/features/moves/MovesHeader.tsx src/app README.md \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: add matchup page with header and team switch

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 3: 類別表

**Files:**
- Modify: `src/features/matchup/format.ts`、`src/features/matchup/format.test.ts`
- Create: `src/features/matchup/CategoryTable.tsx`
- Modify: `src/features/matchup/MatchupPage.tsx`
- Modify: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: Task 2 的 `MatchupPage`、`formatWins`、測試 helper `withMatchup`、`summary`；`@/features/moves/format` 的 `categoryLabel`、`rateBackground(rate: number)`；`@/features/moves/SimpleTable` 的 `SimpleTable({ label, headers, children })`、`Td`；`@/features/valuation/format` 的 `formatPct(p: number | null)`、`formatStat(v: number)`。
- Produces:
  - `src/features/matchup/format.ts`：`formatAmount(category: string, v: number | null): string`。
  - `src/features/matchup/CategoryTable.tsx`：`CategoryTable({ rows: Matchup["categories"] })`，表格 `aria-label="類別"`。
  - `MatchupPage.tsx` 內部 `Section({ title, children })`（後續 task 沿用）。
  - 測試 helper `rowTexts(table: HTMLElement, index: number): (string | null)[]`。

- [ ] **Step 1: 寫失敗的測試**

`src/features/matchup/format.test.ts` 整檔替換為：

```ts
import { describe, expect, it } from "vitest";
import { formatAmount, formatWins } from "./format";

describe("matchup format", () => {
  it("formats expected wins with one decimal and dash for null", () => {
    expect(formatWins(6.44)).toBe("6.4");
    expect(formatWins(4.56)).toBe("4.6");
    expect(formatWins(null)).toBe("—");
  });

  it("formats percent categories as percentages and counts as totals", () => {
    expect(formatAmount("fg_pct", 0.478)).toBe("47.8%");
    expect(formatAmount("tp_pct", 0.36)).toBe("36.0%");
    expect(formatAmount("pts", 312)).toBe("312.0");
    expect(formatAmount("tov", 75.24)).toBe("75.2");
    expect(formatAmount("ft_pct", null)).toBe("—");
  });
});
```

`src/features/matchup/MatchupPage.test.tsx`：在 `const summary = …` 之後加：

```ts
const rowTexts = (table: HTMLElement, index: number) =>
  within(within(table).getAllByRole("row")[index]).getAllByRole("cell").map((c) => c.textContent);
```

`describe` 內最後加：

```tsx
  it("lists 11 categories with amounts, win rates and labels", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["類別", "我方目前", "我方預估", "對手目前", "對手預估", "勝率", "標籤"]);
    expect(within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent))
      .toEqual(["FG%", "FT%", "3PTM", "3P%", "PTS", "REB", "AST", "ST", "BLK", "TO", "DD"]);
    expect(rowTexts(table, 1)).toEqual(["FG%", "47.8%", "48.1%", "45.2%", "46.0%", "71.0%", ""]);
    expect(rowTexts(table, 2)).toEqual(["FT%", "—", "80.0%", "75.0%", "77.5%", "62.0%", "關鍵"]);
    expect(rowTexts(table, 5)).toEqual(["PTS", "312.0", "801.5", "280.0", "690.2", "93.0%", "穩贏"]);
    expect(rowTexts(table, 6)).toEqual(["REB", "120.0", "300.2", "150.0", "350.0", "5.0%", "必輸"]);
    expect(rowTexts(table, 10)).toEqual(["TO", "30.0", "75.2", "35.0", "80.1", "75.0%", ""]);
  });

  it("colors win rates like the moves page", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    const rate = (index: number) => within(within(table).getAllByRole("row")[index]).getAllByRole("cell")[5];
    expect(rate(5)).toHaveStyle({ backgroundColor: "rgba(22, 163, 74, 0.6)" }); // PTS 0.93
    expect(rate(6)).toHaveStyle({ backgroundColor: "rgba(220, 38, 38, 0.6)" }); // REB 0.05
  });

  it("undecided opponent shows dashes without colors", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "類別" });
    expect(rowTexts(table, 1)).toEqual(["FG%", "47.8%", "48.1%", "—", "—", "—", ""]);
    expect(within(within(table).getAllByRole("row")[1]).getAllByRole("cell")[5].style.backgroundColor).toBe("");
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。`formatAmount` 不存在；找不到表格「類別」。

- [ ] **Step 3: 實作**

`src/features/matchup/format.ts` 整檔替換為：

```ts
import { formatPct, formatStat } from "@/features/valuation/format";

/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));

const PCT_CATEGORIES = new Set(["fg_pct", "ft_pct", "tp_pct"]);

/** 類別數量：命中率類是 0–1 的比例（0.478 → "47.8%"，用 formatPct），計數類為總量；null（沒有出手）為「—」。 */
export function formatAmount(category: string, v: number | null): string {
  if (v === null) return "—";
  return PCT_CATEGORIES.has(category) ? formatPct(v) : formatStat(v);
}
```

新檔 `src/features/matchup/CategoryTable.tsx`：

```tsx
import { categoryLabel, rateBackground } from "@/features/moves/format";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatPct } from "@/features/valuation/format";
import { formatAmount } from "./format";
import type { Matchup } from "./queries";

const HEADERS = ["類別", "我方目前", "我方預估", "對手目前", "對手預估", "勝率", "標籤"];

// 對手未定時 opponent 與 win_prob 為 null：對手兩欄與勝率顯示「—」、不上色。label 為 null（無標籤）時留空。
export function CategoryTable({ rows }: { rows: Matchup["categories"] }) {
  return (
    <SimpleTable label="類別" headers={HEADERS}>
      {rows.map((c) => (
        <tr key={c.category} className="border-b">
          <Td>{categoryLabel(c.category)}</Td>
          <Td>{formatAmount(c.category, c.mine.actual)}</Td>
          <Td>{formatAmount(c.category, c.mine.projected)}</Td>
          <Td>{c.opponent ? formatAmount(c.category, c.opponent.actual) : "—"}</Td>
          <Td>{c.opponent ? formatAmount(c.category, c.opponent.projected) : "—"}</Td>
          <td
            className="px-2 py-1 align-top tabular-nums"
            style={{ backgroundColor: c.win_prob === null ? undefined : rateBackground(c.win_prob) }}
          >
            {formatPct(c.win_prob)}
          </td>
          <Td>{c.label ?? ""}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
```

`src/features/matchup/MatchupPage.tsx` 整檔替換為：

```tsx
import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { CategoryTable } from "./CategoryTable";
import { MatchupHeader } from "./MatchupHeader";
import { useMatchup } from "./queries";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MatchupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMatchup(urlTeam);

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">對戰</h1>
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
          <MatchupHeader matchup={data} />
          <Section title="類別">
            <CategoryTable rows={data.categories} />
          </Section>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 4: 執行，確認通過**

Run: `pnpm test src/features/matchup`

Expected: PASS。

- [ ] **Step 5: 文件**

`README.md` 頁面表「對戰」列改為：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手與雙方預期勝類數、11 類目前與預估數量、勝率與標籤（穩贏／必輸／關鍵） |
```

- [ ] **Step 6: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 7: Commit**

```bash
git add src/features/matchup README.md
git commit -F- <<'EOF'
feat: add category table to the matchup page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 4: 每日先發與詳細面板

**Files:**
- Modify: `src/features/matchup/format.ts`、`src/features/matchup/format.test.ts`
- Create: `src/features/matchup/LineupTable.tsx`
- Modify: `src/features/matchup/MatchupPage.tsx`
- Modify: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§4.4）

**Interfaces:**
- Consumes: Task 3 的 `MatchupPage`（含 `Section`）、`formatAmount`、`formatWins`、`CategoryTable`、測試 helper `withMatchup`、`summary`、`rowTexts`；`@/features/moves/PlayerName` 的 `PlayerName({ player, onSelect? })`（`name` 為 null 或沒有 `onSelect` 時為純文字）；`@/features/valuation/PlayerDrawer` 的 `PlayerDrawer({ playerId, season, view, onClose })`；`@/features/valuation/queries` 的 `useValuationMeta(season)`；`@/lib/utils` 的 `cn`。
- Produces:
  - `src/features/matchup/format.ts`：`dayLabel(iso: string): string`（`"2026-11-02"` → `"11/2（一）"`）、`slotLabel(slot: string | undefined): string`。
  - `src/features/matchup/LineupTable.tsx`：`LineupTable({ lineup: Matchup["lineup"]; onSelect?: (playerId: string) => void })`，表格 `aria-label="每日先發"`，淡化格加 class `opacity-50`。
  - `MatchupPage.tsx`：`onSelect`（meta 載入後才有）、`PlayerDrawer`；換隊時 `setSelectedId(null)`。

- [ ] **Step 1: 寫失敗的測試**

`src/features/matchup/format.test.ts`：import 改為

```ts
import { dayLabel, formatAmount, formatWins, slotLabel } from "./format";
```

`describe` 內最後加：

```ts
  it("labels days as month/day with the weekday", () => {
    expect(dayLabel("2026-11-02")).toBe("11/2（一）");
    expect(dayLabel("2026-11-08")).toBe("11/8（日）");
    expect(dayLabel("2026-12-13")).toBe("12/13（日）");
  });

  it("shows bench as 板凳 and no game as blank", () => {
    expect(slotLabel("BN")).toBe("板凳");
    expect(slotLabel("Util")).toBe("Util");
    expect(slotLabel(undefined)).toBe("");
  });
```

`src/features/matchup/MatchupPage.test.tsx`：

import 區整段替換為：

```tsx
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay } from "msw";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MATCHUP, MATCHUP_UNDECIDED, VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";
```

在 `const rowTexts = …` 之後加：

```ts
// 每個日期欄（跳過「球員」「Yahoo 位置」）是否淡化。
const dimmed = (cells: HTMLElement[]) => cells.slice(2).map((c) => c.classList.contains("opacity-50"));
```

`describe` 內最後加：

```tsx
  it("lists each day's slot with 板凳 for bench and blanks for no game", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "球員", "Yahoo 位置", "11/2（一）", "11/3（二）", "11/4（三）", "11/5（四）", "11/6（五）", "11/7（六）", "11/8（日）",
    ]);
    expect(rowTexts(table, 1)).toEqual(["Guard GuyBOS", "PG,SG", "PG", "", "PG", "G", "", "板凳", ""]);
    expect(rowTexts(table, 2)).toEqual(["Nikola JokićDEN", "C", "C", "C", "", "C", "Util", "", ""]);
    expect(rowTexts(table, 3)).toEqual(["Hurt GuyLAL", "SG", "", "", "", "", "", "", ""]);
  });

  it("dims the days before recommended_from", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    const expected = [true, true, true, false, false, false, false];
    expect(dimmed(within(table).getAllByRole("columnheader"))).toEqual(expected);
    expect(dimmed(within(within(table).getAllByRole("row")[1]).getAllByRole("cell"))).toEqual(expected);
  });

  it("dims nothing without recommended_from", async () => {
    withMatchup({ ...MATCHUP, lineup: { ...MATCHUP.lineup, recommended_from: null } });
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(dimmed(within(table).getAllByRole("columnheader"))).toEqual(Array<boolean>(7).fill(false));
  });

  it("shows all 14 days of a two-week period", async () => {
    const days = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10));
    withMatchup({
      ...MATCHUP,
      run: { ...MATCHUP.run, week: 7, week_start: days[0], week_end: days[13] },
      lineup: {
        days,
        players: [{ ...MATCHUP.lineup.players[0], slots: { "2026-11-30": "PG", "2026-12-13": "BN" } }],
        recommended_from: "2026-12-08",
      },
    });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("第 7 週（2026-11-30 – 2026-12-13）")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "每日先發" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers).toHaveLength(16);
    expect(headers[2]).toHaveTextContent("11/30（一）");
    expect(headers[15]).toHaveTextContent("12/13（日）");
    expect(dimmed(headers)).toEqual([...Array<boolean>(8).fill(true), ...Array<boolean>(6).fill(false)]);
    expect(rowTexts(table, 1)).toEqual(["Guard GuyBOS", "PG,SG", "PG", ...Array<string>(12).fill(""), "板凳"]);
  });

  it("clicking a player name opens the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
  });

  it("names are plain text until the valuation meta has loaded", async () => {
    server.use(http.get(`${API}/api/valuations/meta`, async () => {
      await delay(100);
      return HttpResponse.json(VALUATIONS.meta);
    }));
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    expect(within(table).getByText("Guard Guy")).toBeInTheDocument();
    expect(within(table).queryByRole("button")).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Guard Guy" })).toBeInTheDocument();
  });

  it("switching team closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "每日先發" });
    await user.click(await within(table).findByRole("button", { name: "Nikola Jokić" }));
    await screen.findByRole("dialog");
    await user.selectOptions(screen.getByRole("combobox", { name: "隊伍" }), "Rival");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。`dayLabel`、`slotLabel` 不存在；找不到表格「每日先發」。

- [ ] **Step 3: format**

`src/features/matchup/format.ts` 整檔替換為：

```ts
import { formatPct, formatStat } from "@/features/valuation/format";

/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));

const PCT_CATEGORIES = new Set(["fg_pct", "ft_pct", "tp_pct"]);

/** 類別數量：命中率類是 0–1 的比例（0.478 → "47.8%"，用 formatPct），計數類為總量；null（沒有出手）為「—」。 */
export function formatAmount(category: string, v: number | null): string {
  if (v === null) return "—";
  return PCT_CATEGORIES.has(category) ? formatPct(v) : formatStat(v);
}

const WEEKDAYS = "日一二三四五六";

/** "2026-11-02" → "11/2（一）"。以 UTC 解析，避免本地時區把日期移一天。 */
export function dayLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEKDAYS[d.getUTCDay()]}）`;
}

/** 當天沒比賽（或 IL）時 slots 沒有該日，留空；BN 顯示「板凳」；其他位置原樣。 */
export const slotLabel = (slot: string | undefined) => (slot === undefined ? "" : slot === "BN" ? "板凳" : slot);
```

- [ ] **Step 4: 每日先發表**

新檔 `src/features/matchup/LineupTable.tsx`：

```tsx
import { PlayerName } from "@/features/moves/PlayerName";
import { cn } from "@/lib/utils";
import { dayLabel, slotLabel } from "./format";
import type { Matchup } from "./queries";

const TH = "whitespace-nowrap border-b px-2 py-2 text-left font-medium";

// recommended_from 之前的日子（已發生與當天鎖定，陣容為推算）淡化；recommended_from 為 null 時不淡化。
// ISO 日期字串可直接比較大小。SimpleTable 只收字串表頭，無法逐欄加 class，所以這裡自己寫 table。
export function LineupTable({ lineup, onSelect }: {
  lineup: Matchup["lineup"];
  onSelect?: (playerId: string) => void;
}) {
  const from = lineup.recommended_from;
  const dim = (day: string) => from !== null && day < from;
  return (
    <table aria-label="每日先發" className="w-full border-collapse text-sm">
      <thead>
        <tr>
          <th scope="col" className={TH}>球員</th>
          <th scope="col" className={TH}>Yahoo 位置</th>
          {lineup.days.map((day) => (
            <th key={day} scope="col" className={cn(TH, dim(day) && "opacity-50")}>{dayLabel(day)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lineup.players.map((p) => (
          <tr key={p.player.player_id} className="border-b">
            <td className="px-2 py-1"><PlayerName player={p.player} onSelect={onSelect} /></td>
            <td className="px-2 py-1">{p.yahoo_positions}</td>
            {lineup.days.map((day) => (
              <td key={day} className={cn("px-2 py-1", dim(day) && "opacity-50")}>{slotLabel(p.slots[day])}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 5: 頁面接上先發表與詳細面板**

`src/features/matchup/MatchupPage.tsx` 整檔替換為：

```tsx
import { type ReactNode, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { CategoryTable } from "./CategoryTable";
import { LineupTable } from "./LineupTable";
import { MatchupHeader } from "./MatchupHeader";
import { useMatchup } from "./queries";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MatchupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMatchup(urlTeam);
  const season = data?.run.season;
  // 詳細面板同交易建議頁：季別取本次對戰的季，檢視取 API 對該季的預設（有快照為季中）。
  const { data: meta } = useValuationMeta(season);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 檢視未知前不開面板，避免先用錯的檢視取資料。
  const onSelect = meta ? setSelectedId : undefined;

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">對戰</h1>
        <TeamSelect value={urlTeam ?? data?.run.team} onChange={(team) => {
            setSelectedId(null);
            setSearchParams({ team });
          }} />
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
          <MatchupHeader matchup={data} />
          <Section title="類別">
            <CategoryTable rows={data.categories} />
          </Section>
          <Section title="每日先發">
            <LineupTable lineup={data.lineup} onSelect={onSelect} />
          </Section>
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={season} view={meta?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
```

- [ ] **Step 6: 執行，確認通過**

Run: `pnpm test src/features/matchup src/app`

Expected: PASS。

- [ ] **Step 7: 文件**

`README.md` 頁面表「對戰」列改為：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手與雙方預期勝類數、11 類目前與預估數量、勝率與標籤（穩贏／必輸／關鍵）、每日先發（已鎖定的日子淡化）、球員詳細面板 |
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §4.4 最後一點

```markdown
- 交易建議頁、隊伍頁點球員名字也開同一個面板（`PlayerDrawer` 重用）。交易建議頁的檢視取該季的預設（有快照為季中）；隊伍頁取隊伍頁回應的 `view`，季別取 `GET /api/valuations/meta`（最新季）。
```

改為：

```markdown
- 交易建議頁、隊伍頁、對戰頁點球員名字也開同一個面板（`PlayerDrawer` 重用）。交易建議頁與對戰頁的檢視取該季的預設（有快照為季中）；隊伍頁取隊伍頁回應的 `view`，季別取 `GET /api/valuations/meta`（最新季）。
```

- [ ] **Step 8: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 9: Commit**

```bash
git add src/features/matchup README.md docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: add daily lineup and player drawer to the matchup page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 5: Streaming 建議與本週對戰總覽

**Files:**
- Create: `src/features/matchup/StreamTable.tsx`
- Create: `src/features/matchup/PairsTable.tsx`
- Modify: `src/features/matchup/MatchupPage.tsx`
- Modify: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: Task 4 的 `MatchupPage`（含 `Section`、`onSelect`、`PlayerDrawer`）、`formatWins`、`LineupTable`、`CategoryTable`、測試 helper `withMatchup`、`summary`、`rowTexts`；`@/features/moves/format` 的 `categoryLabel(key: string | null)`、`formatDelta(d: number)`；`PlayerName`；`SimpleTable`、`Td`。
- Produces:
  - `src/features/matchup/StreamTable.tsx`：`StreamTable({ rows: Matchup["streams"]; onSelect? })`，表格 `aria-label="Streaming 建議"`；空陣列顯示「沒有建議」。
  - `src/features/matchup/PairsTable.tsx`：`PairsTable({ pairs: Matchup["pairs"] })`，表格 `aria-label="本週對戰總覽"`；空陣列顯示「沒有已確定的對戰」。

- [ ] **Step 1: 寫失敗的測試**

`src/features/matchup/MatchupPage.test.tsx` 的 `describe` 內最後加：

```tsx
  it("lists streaming suggestions with the weekly add limit", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "Streaming 建議" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["簽", "丟", "剩餘場數", "ΔE", "改善最多", "變差最多"]);
    expect(rowTexts(table, 1)).toEqual(["Free Agent", "999", "3", "+0.42", "BLK", "TO"]);
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Free Agent" })).toBeInTheDocument();
    expect(screen.getByText("每週簽約上限 5 次")).toBeInTheDocument();
  });

  it("empty streams show 沒有建議 and keep the add limit note", async () => {
    withMatchup({ ...MATCHUP, streams: [] });
    renderAt("/matchup");
    expect(await screen.findByText("沒有建議")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Streaming 建議" })).not.toBeInTheDocument();
    expect(screen.getByText("每週簽約上限 5 次")).toBeInTheDocument();
  });

  it("lists this week's pairs with both expected wins", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "本週對戰總覽" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["對戰", "預期勝類數"]);
    expect(rowTexts(table, 1)).toEqual(["Chris vs Rival", "6.4 : 4.6"]);
    expect(rowTexts(table, 2)).toEqual(["IU 信徒 vs Bench Mob", "5.9 : 5.1"]);
  });

  it("playoff opponent undecided still shows the lineup and the pairs as returned", async () => {
    withMatchup(MATCHUP_UNDECIDED);
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("季後賽對手未定")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "類別" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "每日先發" })).toBeInTheDocument();
    expect(screen.getByText("沒有建議")).toBeInTheDocument();
    const pairs = screen.getByRole("table", { name: "本週對戰總覽" });
    expect(within(pairs).getAllByRole("row")).toHaveLength(2);
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "5.9 : 5.1"]);
  });

  it("empty pairs show 沒有已確定的對戰", async () => {
    withMatchup({ ...MATCHUP_UNDECIDED, pairs: [] });
    renderAt("/matchup");
    expect(await screen.findByText("沒有已確定的對戰")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "本週對戰總覽" })).not.toBeInTheDocument();
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。找不到表格「Streaming 建議」「本週對戰總覽」與「每週簽約上限 5 次」。

- [ ] **Step 3: 實作**

新檔 `src/features/matchup/StreamTable.tsx`：

```tsx
import { categoryLabel, formatDelta } from "@/features/moves/format";
import { PlayerName } from "@/features/moves/PlayerName";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import type { Matchup } from "./queries";

const HEADERS = ["簽", "丟", "剩餘場數", "ΔE", "改善最多", "變差最多"];

export function StreamTable({ rows, onSelect }: { rows: Matchup["streams"]; onSelect?: (playerId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label="Streaming 建議" headers={HEADERS}>
      {rows.map((s) => (
        <tr key={s.rank} className="border-b">
          <Td><PlayerName player={s.add} onSelect={onSelect} /></Td>
          <Td><PlayerName player={s.drop} onSelect={onSelect} /></Td>
          <Td>{s.add_games}</Td>
          <Td>{formatDelta(s.delta)}</Td>
          <Td>{categoryLabel(s.gain_cat)}</Td>
          <Td>{categoryLabel(s.loss_cat)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
```

新檔 `src/features/matchup/PairsTable.tsx`：

```tsx
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatWins } from "./format";
import type { Matchup } from "./queries";

// 依 API 順序；對手未定的隊 API 不列，全部未定時為空。
export function PairsTable({ pairs }: { pairs: Matchup["pairs"] }) {
  if (pairs.length === 0) return <p className="text-sm text-muted-foreground">沒有已確定的對戰</p>;
  return (
    <SimpleTable label="本週對戰總覽" headers={["對戰", "預期勝類數"]}>
      {pairs.map((p) => (
        <tr key={p.team_a} className="border-b">
          <Td>{`${p.team_a} vs ${p.team_b}`}</Td>
          <Td>{`${formatWins(p.expected_wins_a)} : ${formatWins(p.expected_wins_b)}`}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
```

`src/features/matchup/MatchupPage.tsx` 整檔替換為：

```tsx
import { type ReactNode, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamSelect } from "@/features/teams/TeamSelect";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { CategoryTable } from "./CategoryTable";
import { LineupTable } from "./LineupTable";
import { MatchupHeader } from "./MatchupHeader";
import { PairsTable } from "./PairsTable";
import { useMatchup } from "./queries";
import { StreamTable } from "./StreamTable";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MatchupPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // 空字串（?team=）視同省略，由 API 回我的隊。
  const urlTeam = searchParams.get("team") || undefined;
  const { data, error } = useMatchup(urlTeam);
  const season = data?.run.season;
  // 詳細面板同交易建議頁：季別取本次對戰的季，檢視取 API 對該季的預設（有快照為季中）。
  const { data: meta } = useValuationMeta(season);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // 檢視未知前不開面板，避免先用錯的檢視取資料。
  const onSelect = meta ? setSelectedId : undefined;

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">對戰</h1>
        <TeamSelect value={urlTeam ?? data?.run.team} onChange={(team) => {
            setSelectedId(null);
            setSearchParams({ team });
          }} />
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
          <MatchupHeader matchup={data} />
          <Section title="類別">
            <CategoryTable rows={data.categories} />
          </Section>
          <Section title="每日先發">
            <LineupTable lineup={data.lineup} onSelect={onSelect} />
          </Section>
          <Section title="Streaming 建議">
            <StreamTable rows={data.streams} onSelect={onSelect} />
            {/* 本週已用次數無從得知（spec §4.4），只提示上限。 */}
            <p className="text-xs text-muted-foreground">每週簽約上限 5 次</p>
          </Section>
          <Section title="本週對戰總覽">
            <PairsTable pairs={data.pairs} />
          </Section>
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={season} view={meta?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
```

- [ ] **Step 4: 執行，確認通過**

Run: `pnpm test src/features/matchup src/app`

Expected: PASS（Task 2 的頁首測試都限定在 `region`「對戰摘要」內，不受本週對戰總覽也出現 `6.4 : 4.6` 影響）。

- [ ] **Step 5: 文件**

`README.md` 頁面表「對戰」列改為：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手與雙方預期勝類數、11 類目前與預估數量、勝率與標籤（穩贏／必輸／關鍵）、每日先發（已鎖定的日子淡化）、streaming 建議、本週各組對戰、球員詳細面板 |
```

- [ ] **Step 6: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 7: Commit**

```bash
git add src/features/matchup README.md
git commit -F- <<'EOF'
feat: add streaming suggestions and weekly pairs to the matchup page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

## 已確認的決策（2026-10-04）

1. **`recommended_from` 為 null 時不淡化任何欄**（對手未定、或本週已無可建議的日子）。分析端對每個有對手的隊都標示建議，所以看他隊時 `recommended_from` 也有值、照樣淡化。
2. **命中率類數值**：`actual`／`projected` 的 fg_pct、ft_pct、tp_pct 為 0–1 的比例，API 原樣轉出，網頁以既有的 `formatPct`（`@/features/valuation/format`）格式化；不另寫換算邏輯。
3. **預期勝類數**：數值照 API 顯示；API 以 `opponent_expected_wins` ＝ 11 − `expected_wins`、`pairs` 以 `team_a` 視角（`expected_wins_b` ＝ 11 − `expected_wins_a`）計算，網頁不自行運算。
4. **「每週簽約上限 5 次」一律顯示**（含沒有建議、對手未定）。
5. **本週對戰總覽為空時顯示「沒有已確定的對戰」**；不特別標示目前視角那一組。
6. **D spec 狀態**：三個 repo 都 merge 後，在分析端 repo 把 spec 狀態改為「已實作」；本 branch 只更新本 repo 的 README 與 `valuation-page-design.md`。
