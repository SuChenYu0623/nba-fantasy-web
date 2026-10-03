# 季中估值與交易建議網頁 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 估值頁加「季前｜季中」切換（網址參數 `?view=`）、季中欄位與詳細面板的估值走勢圖；新增 leftNav「交易建議」頁（`/moves`），顯示最新一次 C 的我隊戰力、waiver 與交易建議。

**Architecture:**
- 型別：先由 API repo 的 FastAPI app 物件直接匯出 OpenAPI 文件（不需啟動 API、不需資料庫），再用 `openapi-typescript` 產生 `src/api/schema.d.ts`。內容與 `pnpm gen:api` 對執行中 API 產生的結果相同。
- 估值頁：
  - `?view=` 由 `useSearchParams` 讀寫，傳給 `GET /api/valuations`。
  - 實際檢視以回應的 `meta.view` 為準；`meta.has_inseason` 決定「季中」按鈕是否停用。
- 詳細面板 `PlayerDrawer` 加 `view` prop：
  - 詳細資料依 `view` 取季前或季中。
  - 季中時加 `ValueTrend`，用 `GET /api/valuations/{id}/history` 與 shadcn Chart（Recharts）畫走勢。
  - 交易建議頁直接重用同一個元件。
- 交易建議頁 `src/features/moves/`：
  - `useMoves()` 讀 `GET /api/moves`。
  - 表格依 API 順序輸出純 HTML table，不用 TanStack Table（沒有排序與篩選）。
  - 詳細面板的 `view` 取自 `GET /api/valuations/meta` 的預設檢視：有快照為季中，否則季前。
- API 呼叫的錯誤轉換 `unwrap`／`ApiError` 移到 `src/api/client.ts`，兩個 feature 共用。

**Tech Stack:** pnpm、Vite 8、React 19、TypeScript、React Router 8、TanStack Query 5、TanStack Table 9、shadcn/ui（radix-nova）＋ Tailwind 4、Recharts（經 shadcn Chart）、openapi-fetch、openapi-typescript、Vitest 5、React Testing Library、MSW 3

**Spec:** `docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`（本 repo），只實作 §5（網頁）與 §6 的網頁列。

API 回應形狀以 API plan 為準：`/Users/admin/Desktop/workRepo2/nba-fantasy-api/docs/superpowers/plans/2026-10-03-inseason-moves-api.md`（§4.2–4.7 的範例 JSON）。

## Global Constraints

- **環境**
  - repo：`/Users/admin/Desktop/workRepo2/nba-fantasy-web`，分支 `main`（或執行者建立的 feature branch）。
  - Node 24；套件管理只用 pnpm。
- **Port**
  - 開發伺服器 `127.0.0.1:55173`（`strictPort`）。
  - API 在 `58000`。
- **API 位址**
  - 只來自 `import.meta.env.VITE_API_BASE_URL`，值放 `.env`。
  - 只 commit `.env.example`；程式碼不得寫死任何 URL。
- **前置條件**
  - API repo 必須已實作 API plan 的三個 task（route 中有 `/valuations/{player_id}/history` 與 `/moves`）。
  - 不需要已 merge、也不需要 API 在執行。
  - 找不到時停止並回報 BLOCKED，不可手寫型別。
- **產生的檔案**
  - `src/api/schema.d.ts` 只能由 `openapi-typescript` 產生，不可手改。
  - `src/components/ui/chart.tsx`、`src/components/ui/tabs.tsx` 由 shadcn CLI 產生，照原樣 commit。
- **依賴**
  - spec 已核准加入 shadcn Chart 元件與它帶入的 `recharts`。
  - shadcn Tabs 只用已安裝的 `radix-ui`。
  - 若 CLI 要安裝 `recharts` 以外的新套件，停下來詢問。
- **介面文字**
  - 繁體中文。
  - 11 類標籤用 `FG% FT% 3PTM 3P% PTS REB AST ST BLK TO DD`（重用 `CATEGORY_LABELS`）。
  - NULL 一律顯示「—」。
- **新版套件寫法**
  - TanStack Table 9 以 `node_modules/@tanstack/react-table/skills/*/SKILL.md` 為準。
  - MSW 3 匯入 `msw/http`、`msw/node`。
  - shadcn Chart 以 CLI 產生的 `chart.tsx` 匯出為準。
  - 實際 API 與本 plan 不符時，以套件說明調整，並在報告中寫明。
- **QueryClient**
  - `retry: false`，這是既有決策，不改。
- **品質**
  - 不留死碼。
  - 不過度設計：不加抽象層，不為未來加參數。
  - `pnpm test` 不可有 React act warning 或 console error。
  - Recharts 在 jsdom 量不到尺寸時印出的 `console.warn` 不算失敗。
- **驗證**
  - 每個 task 結束前，`pnpm test`、`pnpm build`、`pnpm lint` 都要通過。
- **Commit 與文件**
  - 改 code 的同一個 commit 內，同步更新因此失真的文件（`README.md`、`docs/superpowers/specs/*.md`）。
  - commit message 結尾加執行者 harness 指定的 `Co-Authored-By:` trailer。本 plan 範例寫 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`；subagent 換成自己環境給的那一行。

## Review Focus

1. **舊連結 `?view=inseason`，但該季還沒有快照（開季前分享的連結）**
   - 預期：顯示 API 的 `detail`（`season 2027 has no in-season snapshot yet`）。
   - 「季前」按鈕仍可按，按下後恢復表格。
   - 測試：Task 2 `inseason link without snapshot shows detail and 季前 recovers`。
2. **網址參數不合法（`?view=foo`）**
   - 預期：視同省略。請求不帶 `view`，由 API 決定預設，頁面正常。
   - 測試：Task 2 `ignores an invalid view param`。
3. **交易建議中的球員在 `dim_player` 查不到（`name: null`）**
   - 預期：顯示 `player_id`，仍可點擊。
   - 測試：Task 6 `shows trades with player names and unknown ids`、`lists players without projections`。
4. **最新一次 run 沒有任何 waiver／交易／缺預測列**
   - 預期：waiver 與交易各顯示「沒有建議」；「找不到預測的球員」區塊不顯示。不可出現只有表頭的空表格。
   - 測試：Task 6 `empty run shows no-suggestion messages`。
5. **從交易建議頁開詳細面板**
   - 預期：開季前（沒有快照）為季前面板、沒有走勢區塊；有快照時為季中面板並顯示走勢圖。
   - 測試：Task 6 `clicking a player name opens the preseason drawer without a trend`、`drawer from the moves page is in-season when a snapshot exists`。

---

## File Structure

| 檔案 | 職責 | Task |
|---|---|---|
| `src/api/schema.d.ts` | 產生的型別（`Meta.view/as_of/has_inseason`、`PlayerValuation.games_played/games_remaining`、`HistoryPoint`、`Moves` 等） | 1 |
| `src/api/client.ts` | openapi-fetch client、`API_BASE_URL`、`ApiError`、`unwrap` | 1 |
| `src/features/valuation/queries.ts` | `useValuations(view?)`、`usePlayerDetail(id, season, view?)`、`usePlayerHistory`、`useValuationMeta`；型別 `View`、`HistoryPoint` | 1、2、3、6 |
| `src/features/valuation/ViewToggle.tsx`（新） | 「季前｜季中」按鈕組，停用時 tooltip | 2 |
| `src/features/valuation/ValuationPage.tsx` | 讀寫 `?view=`，傳 `view` 給表格與面板 | 2、3 |
| `src/features/valuation/ValuationTable.tsx` | 季前／季中兩組欄位 | 2 |
| `src/features/valuation/MetaBar.tsx` | 顯示快照日期 | 2 |
| `src/features/valuation/PlayerDrawer.tsx` | 加 `view` prop；季中顯示「剩餘 N 場」與走勢 | 3 |
| `src/features/valuation/ValueTrend.tsx`（新） | 走勢圖／「資料累積中」 | 3 |
| `src/components/ui/chart.tsx`（CLI 產生） | shadcn Chart | 3 |
| `src/components/ui/tabs.tsx`（CLI 產生） | shadcn Tabs | 6 |
| `src/features/moves/format.ts`（新） | `rateBackground`、`categoryLabel`、`formatDelta`、`formatDollarDiff`、`isStale` | 4 |
| `src/features/moves/queries.ts`（新） | `useMoves()`；型別 `Moves`、`PlayerRef`、`TradeMove` | 4 |
| `src/features/moves/MovesPage.tsx`（新） | 頁面組裝、狀態、詳細面板 | 5、6 |
| `src/features/moves/MovesHeader.tsx`（新） | 來源、計算時間、k、未 commit 與過時提示 | 5 |
| `src/features/moves/MyTeamCard.tsx`（新） | 預期勝類數與 11 類勝率 | 5 |
| `src/features/moves/SimpleTable.tsx`（新） | 共用的純表格外框與儲存格 | 6 |
| `src/features/moves/PlayerName.tsx`（新） | 可點的球員名字（開面板） | 6 |
| `src/features/moves/WaiverTable.tsx`（新） | Waiver 表 | 6 |
| `src/features/moves/TradesSection.tsx`（新） | 「全部／接近等值」分頁與交易表 | 6 |
| `src/features/moves/MissingList.tsx`（新） | 找不到預測的球員 | 6 |
| `src/app/navItems.ts`、`src/app/routes.tsx` | leftNav「交易建議」、`/moves` | 5 |
| `src/test/fixtures.ts`、`src/test/server.ts`、`src/test/render.tsx`、`src/test/setup.ts` | 新 fixture、MSW handler、`withInseason()`、`renderAt` 回傳 router、ResizeObserver stub | 1–6 |
| `README.md`、`docs/superpowers/specs/*.md` | 同 commit 更新 | 1、2、3、5、6 |

---

### Task 1: 重新產生 API 型別，`unwrap` 移到 client

**Files:**
- Modify: `src/api/schema.d.ts`（產生）
- Modify: `src/api/client.ts`
- Modify: `src/features/valuation/queries.ts`
- Modify: `src/test/fixtures.ts`
- Modify: `docs/superpowers/specs/2026-10-03-valuation-page-design.md`（§5）

**Interfaces:**
- Consumes: API repo 的 `nba_fantasy_api.main.app`（FastAPI 物件；`app.openapi()` 回傳 OpenAPI dict）。
- Produces:
  - `src/api/client.ts`：`API_BASE_URL: string | undefined`、`api`、`class ApiError extends Error`、`unwrap<T>(request: () => Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T>`
  - `components["schemas"]`：`Meta`（含 `view: "preseason" | "inseason"`、`as_of: string | null`、`has_inseason: boolean`）、`PlayerValuation`（含 `games_played: number | null`、`games_remaining: number | null`）、`HistoryPoint`、`PlayerRef`、`MovesRun`、`WaiverMove`、`TradeMove`、`Trades`、`MissingPlayer`、`Moves`
  - paths：`/api/valuations/{player_id}/history`、`/api/moves`；`/api/valuations*` 的 query 多 `view?: "preseason" | "inseason" | null`

- [ ] **Step 1: 確認 API 實作存在**

```bash
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
API_DIR=$API_REPO   # API plan 實作所在的 checkout；若在另一個 worktree，改成該 worktree 路徑
grep -c -E '"/moves"|"/valuations/\{player_id\}/history"' "$API_DIR/nba_fantasy_api/routes.py"
```

Expected: `2`。

若不是 2：停止，回報 BLOCKED（「API plan 尚未實作」），不要手寫型別。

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
grep -c -E 'has_inseason|games_remaining|HistoryPoint|MovesRun|near_even' src/api/schema.d.ts
```

Expected: 大於等於 5。

- [ ] **Step 3: 型別檢查，確認失敗**

Run: `pnpm build`

Expected: FAIL。`src/test/fixtures.ts` 回報：
- `Property 'view' is missing`（或 `as_of`、`has_inseason`）
- `Property 'games_played' is missing`

- [ ] **Step 4: 更新 fixtures**

`src/test/fixtures.ts` 的 `VALUATIONS` 改為（其餘不變）：

```ts
export const VALUATIONS: ValuationList = {
  meta: {
    season: 2027, view: "preseason", as_of: null, has_inseason: false,
    method: "g", params_hash: "c9f533b1e8bf8c28", generated_at: "2026-10-03T07:17:56Z",
    player_count: 3, paid_count: 2, available_seasons: [2027],
  },
  players: [
    { rank: 3, player_id: "fa", name: "Free Agent", team: null, position: null, dollars: 0, total: -1.0,
      categories: zero, minutes: 10.0, games: 20.0, adjusted: false, games_played: null, games_remaining: null },
    { rank: 1, player_id: "jok", name: "Nikola Jokić", team: "DEN", position: "C", dollars: 83.8, total: 10.7,
      categories: { ...zero, reb: 2.1, dd: 3.3, tov: -1.4 }, minutes: 34.6, games: 70.1, adjusted: false,
      games_played: null, games_remaining: null },
    { rank: 2, player_id: "guard", name: "Guard Guy", team: "BOS", position: "G", dollars: 20.4, total: 3.0,
      categories: { ...zero, tpm: 1.5 }, minutes: 30.0, games: 75.0, adjusted: true,
      games_played: null, games_remaining: null },
  ],
};
```

- [ ] **Step 5: `unwrap`、`ApiError` 移到 client**

`src/api/client.ts` 整檔替換為：

```ts
import createClient from "openapi-fetch";
import type { paths } from "./schema";

export const API_BASE_URL: string | undefined = import.meta.env.VITE_API_BASE_URL;
export const api = createClient<paths>({ baseUrl: API_BASE_URL });

export class ApiError extends Error {}

export async function unwrap<T>(request: () => Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  if (!API_BASE_URL) throw new ApiError("VITE_API_BASE_URL 未設定，請 cp .env.example .env");
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await request();
  } catch {
    throw new ApiError(`無法連線到 API（${API_BASE_URL}）`);
  }
  if (result.data === undefined) {
    const detail = (result.error as { detail?: unknown } | undefined)?.detail;
    throw new ApiError(typeof detail === "string" ? detail : `API 錯誤（HTTP ${result.response.status}）`);
  }
  return result.data;
}
```

`src/features/valuation/queries.ts` 整檔替換為：

```ts
import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type ValuationList = components["schemas"]["ValuationList"];
export type Valuation = components["schemas"]["PlayerValuation"];
export type PlayerDetail = components["schemas"]["PlayerDetail"];

export function useValuations() {
  return useQuery<ValuationList, ApiError>({
    queryKey: ["valuations"],
    queryFn: () => unwrap(() => api.GET("/api/valuations")),
  });
}

export function usePlayerDetail(playerId: string | null, season: number | undefined) {
  return useQuery<PlayerDetail, ApiError>({
    queryKey: ["valuation", season, playerId],
    queryFn: () =>
      unwrap(() => api.GET("/api/valuations/{player_id}", { params: { path: { player_id: playerId! }, query: { season } } })),
    enabled: playerId !== null && season !== undefined,
  });
}
```

- [ ] **Step 6: 執行，確認通過**

Run: `pnpm build && pnpm test && pnpm lint`

Expected: 全部 PASS。

既有的 `queries.test.tsx` 中 `asks for .env when VITE_API_BASE_URL is unset` 仍通過：`vi.resetModules()` 後重新載入的 `client.ts` 會讀到空字串。

- [ ] **Step 7: 文件**

`docs/superpowers/specs/2026-10-03-valuation-page-design.md` §5 的

```
│   ├── api/                   # schema.d.ts（產生）、client.ts（openapi-fetch）
```

改為

```
│   ├── api/                   # schema.d.ts（產生）、client.ts（openapi-fetch、錯誤訊息轉換 unwrap）
```

- [ ] **Step 8: Commit**

```bash
git add src/api/schema.d.ts src/api/client.ts src/features/valuation/queries.ts src/test/fixtures.ts \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
chore: regenerate API types for in-season views and moves

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: 估值頁「季前｜季中」切換與季中欄位

**Files:**
- Create: `src/features/valuation/ViewToggle.tsx`
- Modify: `src/features/valuation/queries.ts`（`useValuations(view?)`、`View`）
- Modify: `src/features/valuation/ValuationPage.tsx`
- Modify: `src/features/valuation/ValuationTable.tsx`
- Modify: `src/features/valuation/MetaBar.tsx`
- Modify: `src/test/fixtures.ts`、`src/test/server.ts`、`src/test/render.tsx`
- Test: `src/features/valuation/ValuationPage.test.tsx`、`src/features/valuation/queries.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`（§5.1 一行）

**Interfaces:**
- Consumes: Task 1 的 `api`、`unwrap`、`ApiError`、`ValuationList`。
- Produces:
  - `type View = ValuationList["meta"]["view"]`（`"preseason" | "inseason"`）
  - `useValuations(view?: View)`，queryKey `["valuations", view ?? null]`
  - `ViewToggle({ view: View | undefined; hasInseason: boolean | undefined; onChange: (v: View) => void })`
  - `ValuationTable` 新增 prop `inseason: boolean`
  - `renderAt(path)` 回傳值多一個 `router`（`createMemoryRouter` 的結果）
  - `src/test/fixtures.ts`：`INSEASON: ValuationList`、`PRESEASON_WITH_SNAPSHOT: ValuationList`
  - `src/test/server.ts`：`viewOf(request: Request): string | null`、`withInseason(): void`。預設 handler 對 `view=inseason` 回 404 `season 2027 has no in-season snapshot yet`

- [ ] **Step 1: 測試支援：fixtures、server、renderAt**

`src/test/fixtures.ts` 在 `const player = ...` 之前加：

```ts
export const INSEASON: ValuationList = {
  meta: { ...VALUATIONS.meta, view: "inseason", as_of: "2026-11-03", has_inseason: true, generated_at: "2026-11-03T07:17:56Z" },
  players: VALUATIONS.players.map((p) => ({ ...p, dollars: p.dollars / 2, games: 58.3, games_played: 12, games_remaining: 58.3 })),
};

export const PRESEASON_WITH_SNAPSHOT: ValuationList = { ...VALUATIONS, meta: { ...VALUATIONS.meta, has_inseason: true } };
```

`src/test/server.ts` 整檔替換為：

```ts
import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { DETAILS, INSEASON, PRESEASON_WITH_SNAPSHOT, VALUATIONS } from "./fixtures";

export const API = "http://api.test";

export const viewOf = (request: Request) => new URL(request.url).searchParams.get("view");

// 預設：開季前，該季沒有季中快照。
export const server = setupServer(
  http.get(`${API}/api/valuations`, ({ request }) =>
    viewOf(request) === "inseason"
      ? HttpResponse.json({ detail: "season 2027 has no in-season snapshot yet" }, { status: 404 })
      : HttpResponse.json(VALUATIONS)),
  http.get(`${API}/api/valuations/:playerId`, ({ params }) => {
    const detail = DETAILS[params.playerId as string];
    return detail
      ? HttpResponse.json(detail)
      : HttpResponse.json({ detail: `player ${params.playerId} has no valuation for season 2027` }, { status: 404 });
  }),
);

/** 該季已有季中快照：省略 view 時回季中。 */
export function withInseason() {
  server.use(
    http.get(`${API}/api/valuations`, ({ request }) =>
      HttpResponse.json(viewOf(request) === "preseason" ? PRESEASON_WITH_SNAPSHOT : INSEASON)),
  );
}
```

`src/test/render.tsx` 的 `renderAt` 改為回傳 router：

```tsx
export function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router };
}
```

- [ ] **Step 2: 寫失敗的測試**

`src/features/valuation/ValuationPage.test.tsx`：

import 改為：

```ts
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { VALUATIONS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, viewOf, withInseason } from "@/test/server";
```

在 `describe("ValuationPage", ...)` 內最後加：

```ts
  it("defaults to in-season with snapshot date and in-season columns", async () => {
    withInseason();
    renderAt("/valuations");
    expect(await screen.findByText("$42")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "季中" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/快照 2026-11-03/)).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /剩餘金額/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /已出賽/ })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /剩餘場數/ })).toBeInTheDocument();
    const cells = within(screen.getByText("Nikola Jokić").closest("tr")!).getAllByRole("cell");
    expect(cells[cells.length - 2]).toHaveTextContent("12");
    expect(cells[cells.length - 1]).toHaveTextContent("58");
  });

  it("switching to 季前 writes ?view=preseason and shows preseason columns", async () => {
    withInseason();
    const user = userEvent.setup();
    const { router } = renderAt("/valuations");
    await screen.findByText("$42");
    await user.click(screen.getByRole("button", { name: "季前" }));
    expect(await screen.findByText("$84")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?view=preseason");
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("columnheader", { name: /剩餘金額/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /已出賽/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/快照/)).not.toBeInTheDocument();
  });

  it("keeps the view from the URL", async () => {
    withInseason();
    renderAt("/valuations?view=preseason");
    expect(await screen.findByText("$84")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
  });

  it("disables 季中 with a tooltip before the season starts", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const inseason = screen.getByRole("button", { name: "季中" });
    expect(inseason).toBeDisabled();
    expect(screen.getByRole("button", { name: "季前" })).toHaveAttribute("aria-pressed", "true");
    await user.hover(inseason.parentElement!);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("開季後才有季中估值");
  });

  it("inseason link without snapshot shows detail and 季前 recovers", async () => {
    const user = userEvent.setup();
    renderAt("/valuations?view=inseason");
    expect(await screen.findByRole("alert")).toHaveTextContent("season 2027 has no in-season snapshot yet");
    await user.click(screen.getByRole("button", { name: "季前" }));
    expect(await screen.findByText("Nikola Jokić")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ignores an invalid view param", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json(VALUATIONS);
    }));
    renderAt("/valuations?view=foo");
    expect(await screen.findByText("Nikola Jokić")).toBeInTheDocument();
    expect(seen).toEqual([null]);
  });
```

`src/features/valuation/queries.test.tsx`：import 加 `viewOf`（`import { API, server, viewOf } from "@/test/server";`），並在 `describe` 內加：

```ts
  it("passes the view to the API", async () => {
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json({ detail: "x" }, { status: 404 });
    }));
    const { result } = renderHook(() => useValuations("preseason"), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(seen).toEqual(["preseason"]);
  });
```

- [ ] **Step 3: 執行，確認失敗**

Run: `pnpm test src/features/valuation`

Expected: FAIL。
- 找不到「季中」按鈕、`剩餘金額` 表頭。
- `useValuations("preseason")` 型別或請求參數不符（`seen` 為 `[null]`）。

- [ ] **Step 4: queries**

`src/features/valuation/queries.ts`：

在型別區加：

```ts
export type View = ValuationList["meta"]["view"];
```

`useValuations` 改為：

```ts
export function useValuations(view?: View) {
  return useQuery<ValuationList, ApiError>({
    queryKey: ["valuations", view ?? null],
    queryFn: () => unwrap(() => api.GET("/api/valuations", { params: { query: { view } } })),
  });
}
```

（`view` 為 `undefined` 時 openapi-fetch 不會帶這個參數，由 API 決定預設。）

- [ ] **Step 5: ViewToggle**

建立 `src/features/valuation/ViewToggle.tsx`：

```tsx
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { View } from "./queries";

export function ViewToggle({ view, hasInseason, onChange }: {
  view: View | undefined;
  hasInseason: boolean | undefined;
  onChange: (view: View) => void;
}) {
  const button = (value: View, label: string, disabled = false) => (
    <Button
      size="sm"
      variant={view === value ? "default" : "outline"}
      aria-pressed={view === value}
      disabled={disabled}
      onClick={() => onChange(value)}
    >
      {label}
    </Button>
  );

  return (
    <div className="flex gap-1" role="group" aria-label="檢視">
      {button("preseason", "季前")}
      {hasInseason === false ? (
        <TooltipProvider>
          <Tooltip>
            {/* 停用的 button 不觸發滑鼠事件，tooltip 掛在外層 span。 */}
            <TooltipTrigger asChild>
              <span tabIndex={0}>{button("inseason", "季中", true)}</span>
            </TooltipTrigger>
            <TooltipContent>開季後才有季中估值</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        button("inseason", "季中")
      )}
    </div>
  );
}
```

（`hasInseason` 在載入中或錯誤時為 `undefined`，此時兩個按鈕都可按，讓舊連結能切回季前。）

- [ ] **Step 6: MetaBar 顯示快照日期**

`src/features/valuation/MetaBar.tsx` 的季別那行之後加一段：

```tsx
      <span className="font-semibold text-foreground">{seasonLabel(meta.season)} 季</span>
      {meta.as_of && <>{" · "}快照 {meta.as_of}</>}
```

- [ ] **Step 7: ValuationTable 季前／季中欄位**

`src/features/valuation/ValuationTable.tsx`，把 `const columns = helper.columns([...]);` 整段替換為：

```tsx
const roundOrDash = (v: number | null) => (v === null ? "—" : Math.round(v));

function leadingColumns(dollarsHeader: string) {
  return helper.columns([
    helper.accessor("rank", { header: "排名" }),
    helper.accessor((r) => r.name ?? r.player_id, { id: "name", header: "球員", sortFn: textSort }),
    helper.accessor((r) => r.team ?? "", { id: "team", header: "隊", sortFn: textSort, cell: (c) => c.getValue() || "—" }),
    helper.accessor((r) => r.position ?? "", { id: "position", header: "位置", sortFn: textSort, cell: (c) => c.getValue() || "—" }),
    helper.accessor("dollars", { header: dollarsHeader, cell: (c) => formatDollars(c.getValue()) }),
    helper.accessor("total", { header: "總分", cell: (c) => formatScore(c.getValue()) }),
    ...CATEGORY_LABELS.map(([key, label]) =>
      helper.accessor((r) => r.categories[key], { id: key, header: label, cell: (c) => scoreCell(c.getValue()) }),
    ),
    helper.accessor((r) => r.minutes, {
      id: "minutes",
      header: "分鐘",
      cell: (c) =>
        c.getValue() === null ? "—" : (
          <span title={c.row.original.adjusted ? "已人工調整" : undefined}>
            {formatStat(c.getValue()!)}
            {c.row.original.adjusted ? " ✎" : ""}
          </span>
        ),
    }),
  ]);
}

const PRESEASON_COLUMNS = helper.columns([
  ...leadingColumns("金額"),
  helper.accessor((r) => r.games, { id: "games", header: "場數", cell: (c) => roundOrDash(c.getValue()) }),
]);

// 季中 API 的 games 即剩餘場數，因此以「已出賽」「剩餘場數」取代「場數」；沿用 id "games" 讓排序狀態在切換後仍有效。
const INSEASON_COLUMNS = helper.columns([
  ...leadingColumns("剩餘金額"),
  helper.accessor((r) => r.games_played, { id: "games_played", header: "已出賽", cell: (c) => roundOrDash(c.getValue()) }),
  helper.accessor((r) => r.games_remaining, { id: "games", header: "剩餘場數", cell: (c) => roundOrDash(c.getValue()) }),
]);
```

元件簽章與 `useTable` 改為：

```tsx
export function ValuationTable({ rows, inseason, sorting, onSortingChange, selectedId, onSelect }: {
  rows: Valuation[];
  inseason: boolean;
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  selectedId: string | null;
  onSelect: (playerId: string) => void;
}) {
  const table = useTable({
    features,
    columns: inseason ? INSEASON_COLUMNS : PRESEASON_COLUMNS,
    data: rows,
    state: { sorting },
    onSortingChange,
    enableSortingRemoval: false,
  });
```

（其餘 JSX 不變。若 TanStack Table 9 不接受巢狀的 `helper.columns` 展開，依 `node_modules/@tanstack/react-table/skills/*/SKILL.md` 調整寫法，並在報告中寫明。）

- [ ] **Step 8: ValuationPage 讀寫網址參數**

`src/features/valuation/ValuationPage.tsx` 整檔替換為：

```tsx
import type { SortingState } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterBar } from "./FilterBar";
import { applyFilters, DEFAULT_FILTERS } from "./filters";
import { MetaBar } from "./MetaBar";
import { PlayerDrawer } from "./PlayerDrawer";
import { type Valuation, type View, useValuations } from "./queries";
import { ValuationTable } from "./ValuationTable";
import { ViewToggle } from "./ViewToggle";

const EMPTY: Valuation[] = [];
const DEFAULT_SORTING: SortingState = [{ id: "dollars", desc: true }];

const parseView = (v: string | null): View | undefined => (v === "preseason" || v === "inseason" ? v : undefined);

export function ValuationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlView = parseView(searchParams.get("view"));
  const { data, error, isPending } = useValuations(urlView);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sorting, setSorting] = useState(DEFAULT_SORTING);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rows = useMemo(() => (data ? applyFilters(data.players, filters) : EMPTY), [data, filters]);

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold">球員估值</h1>
        <ViewToggle
          view={data?.meta.view ?? urlView}
          hasInseason={data?.meta.has_inseason}
          onChange={(view) => setSearchParams({ view })}
        />
      </div>
      {error ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          {error.message}
        </div>
      ) : (
        <>
          {data ? <MetaBar meta={data.meta} /> : <Skeleton className="h-5 w-96" />}
          <FilterBar value={filters} onChange={setFilters} />
          <div className="min-h-0 flex-1 overflow-auto rounded-md border">
            {isPending ? (
              <div className="space-y-2 p-3" role="status" aria-label="載入中">
                {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
              </div>
            ) : rows.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">沒有符合的球員</p>
            ) : (
              <ValuationTable
                rows={rows}
                inseason={data.meta.view === "inseason"}
                sorting={sorting}
                onSortingChange={setSorting}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            )}
          </div>
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={data?.meta.season} onClose={() => setSelectedId(null)} />
    </div>
  );
}
```

（若 `data` 在 `rows.length > 0` 分支無法被 TS 收窄，改成 `data!.meta.view`。這個分支只有在 `data` 存在時才會到達。）

- [ ] **Step 9: 執行，確認通過**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS。既有測試不受影響：預設 handler 為季前、「季中」按鈕停用。

- [ ] **Step 10: 文件**

`README.md` 的

```
設計文件：`docs/superpowers/specs/2026-10-03-valuation-page-design.md`
```

改為

```
設計文件：

- `docs/superpowers/specs/2026-10-03-valuation-page-design.md`
- `docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`（季中估值、交易建議）
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md`：

1. §4.1 最後加一行：

```
「季前｜季中」切換（網址參數 `?view=`）見 `2026-10-03-inseason-moves-web-design.md` §5.1；季中模式在頁首加「快照 2026-11-03」。
```

2. §4.2 表格之後的條列最前面加：

```
- 季中模式：「金額」標為「剩餘金額」；「場數」換成「已出賽」「剩餘場數」兩欄（季中的 `games` 即剩餘場數）。
```

3. §5 的 `│       ├── MetaBar.tsx` 之後加一行：

```
│       ├── ViewToggle.tsx
```

`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` §5.1 的

```
  - 表格加「已出賽」「剩餘場數」兩欄。
```

改為

```
  - 表格加「已出賽」「剩餘場數」兩欄，取代「場數」（季中的 `games` 即剩餘場數）。
```

- [ ] **Step 11: Commit**

```bash
git add src/features/valuation src/test README.md docs/superpowers/specs
git commit -F- <<'EOF'
feat: add preseason/inseason toggle to the valuation page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 3: 詳細面板的季中模式與估值走勢圖

**Files:**
- Create（CLI）: `src/components/ui/chart.tsx`；`package.json`、`pnpm-lock.yaml`（加入 `recharts`）
- Create: `src/features/valuation/ValueTrend.tsx`
- Modify: `src/features/valuation/PlayerDrawer.tsx`
- Modify: `src/features/valuation/queries.ts`（`usePlayerDetail` 加 `view`、`usePlayerHistory`、`HistoryPoint`）
- Modify: `src/features/valuation/ValuationPage.tsx`（傳 `view`）
- Modify: `src/test/setup.ts`（ResizeObserver stub）、`src/test/fixtures.ts`（`HISTORY`）、`src/test/server.ts`（`withInseason` 加 history）
- Test: `src/features/valuation/PlayerDrawer.test.tsx`、`src/features/valuation/queries.test.tsx`
- Modify: `docs/superpowers/specs/2026-10-03-valuation-page-design.md`

**Interfaces:**
- Consumes: Task 2 的 `View`、`withInseason()`、`viewOf()`、`INSEASON`。
- Produces:
  - `type HistoryPoint = components["schemas"]["HistoryPoint"]`（`{ as_of: string; dollars: number; rank: number; total: number }`）
  - `usePlayerDetail(playerId: string | null, season: number | undefined, view?: View)`，queryKey `["valuation", season, view ?? null, playerId]`
  - `usePlayerHistory(playerId: string, season: number | undefined)`，queryKey `["history", season, playerId]`
  - `PlayerDrawer({ playerId, season, view, onClose })`，其中 `view: View | undefined`
  - `ValueTrend({ playerId: string; season: number | undefined })`
  - `src/test/fixtures.ts`：`HISTORY: Record<string, HistoryPoint[]>`（`jok` 2 筆、`guard` 1 筆）

- [ ] **Step 1: 加入 shadcn Chart**

```bash
pnpm exec shadcn add chart
git status --short
```

Expected：
- 新增 `src/components/ui/chart.tsx`。
- `package.json` 的 dependencies 多出 `recharts`；`pnpm-lock.yaml` 有變動。
- 若 CLI 還想安裝其他套件或改其他檔案，停下來詢問。

- [ ] **Step 2: 測試支援**

`src/test/setup.ts` 在 `server.listen(...)` 之前加：

```ts
// jsdom 沒有 ResizeObserver；Recharts 的 ResponsiveContainer 需要它。
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
```

`src/test/fixtures.ts`：

第一行 import 改為：

```ts
import type { HistoryPoint, PlayerDetail, ValuationList } from "@/features/valuation/queries";
```

檔案末尾加：

```ts
export const HISTORY: Record<string, HistoryPoint[]> = {
  jok: [
    { as_of: "2026-11-02", dollars: 40.0, rank: 1, total: 9.0 },
    { as_of: "2026-11-03", dollars: 41.9, rank: 1, total: 9.5 },
  ],
  guard: [{ as_of: "2026-11-03", dollars: 10.2, rank: 2, total: 3.0 }],
};
```

`src/test/server.ts`：

fixture import 改為：

```ts
import { DETAILS, HISTORY, INSEASON, PRESEASON_WITH_SNAPSHOT, VALUATIONS } from "./fixtures";
```

`withInseason` 改為：

```ts
/** 該季已有季中快照：省略 view 時回季中。 */
export function withInseason() {
  server.use(
    http.get(`${API}/api/valuations`, ({ request }) =>
      HttpResponse.json(viewOf(request) === "preseason" ? PRESEASON_WITH_SNAPSHOT : INSEASON)),
    http.get(`${API}/api/valuations/:playerId/history`, ({ params }) =>
      HttpResponse.json(HISTORY[params.playerId as string] ?? [])),
  );
}
```

- [ ] **Step 3: 寫失敗的測試**

`src/features/valuation/PlayerDrawer.test.tsx`：

import 改為：

```ts
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { DETAILS } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, viewOf, withInseason } from "@/test/server";
```

在 `describe("PlayerDrawer", ...)` 內最後加：

```ts
  it("in-season mode shows remaining games and the value trend chart", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(await within(dialog).findByRole("figure", { name: "估值走勢圖" })).toBeInTheDocument();
    expect(within(dialog).getByText(/剩餘 70 場/)).toBeInTheDocument();
    expect(within(dialog).queryByText("資料累積中")).not.toBeInTheDocument();
  });

  it("fewer than two snapshots shows the accumulating message", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Guard Guy");
    expect(await within(dialog).findByText("資料累積中")).toBeInTheDocument();
    expect(within(dialog).queryByRole("figure", { name: "估值走勢圖" })).not.toBeInTheDocument();
  });

  it("preseason mode has no trend section", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).queryByText("估值走勢")).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/剩餘/)).not.toBeInTheDocument();
  });

  it("requests the detail in the current view", async () => {
    withInseason();
    const seen: (string | null)[] = [];
    server.use(http.get(`${API}/api/valuations/:playerId`, ({ request }) => {
      seen.push(viewOf(request));
      return HttpResponse.json(DETAILS.jok);
    }));
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(seen).toEqual(["inseason"]);
  });
```

`src/features/valuation/queries.test.tsx`：

import 改為：

```ts
import { usePlayerDetail, usePlayerHistory, useValuations } from "./queries";
```

在 `describe` 內加：

```ts
  it("loads a player's value history", async () => {
    server.use(http.get(`${API}/api/valuations/:playerId/history`, () =>
      HttpResponse.json([{ as_of: "2026-11-03", dollars: 41.9, rank: 1, total: 9.5 }])));
    const { result } = renderHook(() => usePlayerHistory("jok", 2027), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([{ as_of: "2026-11-03", dollars: 41.9, rank: 1, total: 9.5 }]);
  });
```

- [ ] **Step 4: 執行，確認失敗**

Run: `pnpm test src/features/valuation`

Expected: FAIL。
- `usePlayerHistory` 不存在。
- 找不到 `估值走勢圖` figure、「資料累積中」。
- `seen` 為 `[null]`。

- [ ] **Step 5: queries**

`src/features/valuation/queries.ts`：

型別區加：

```ts
export type HistoryPoint = components["schemas"]["HistoryPoint"];
```

`usePlayerDetail` 改為，並在其後加 `usePlayerHistory`：

```ts
export function usePlayerDetail(playerId: string | null, season: number | undefined, view?: View) {
  return useQuery<PlayerDetail, ApiError>({
    queryKey: ["valuation", season, view ?? null, playerId],
    queryFn: () =>
      unwrap(() =>
        api.GET("/api/valuations/{player_id}", { params: { path: { player_id: playerId! }, query: { season, view } } })),
    enabled: playerId !== null && season !== undefined,
  });
}

export function usePlayerHistory(playerId: string, season: number | undefined) {
  return useQuery<HistoryPoint[], ApiError>({
    queryKey: ["history", season, playerId],
    queryFn: () =>
      unwrap(() =>
        api.GET("/api/valuations/{player_id}/history", { params: { path: { player_id: playerId }, query: { season } } })),
    enabled: season !== undefined,
  });
}
```

- [ ] **Step 6: ValueTrend**

建立 `src/features/valuation/ValueTrend.tsx`：

```tsx
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDollars } from "./format";
import { usePlayerHistory } from "./queries";

const chartConfig = { dollars: { label: "金額", color: "var(--chart-2)" } } satisfies ChartConfig;

export function ValueTrend({ playerId, season }: { playerId: string; season: number | undefined }) {
  const { data, error } = usePlayerHistory(playerId, season);

  return (
    <section>
      <h3 className="mb-1 font-medium">估值走勢</h3>
      {error ? (
        <p role="alert" className="text-destructive">{error.message}</p>
      ) : !data ? (
        <Skeleton className="h-40 w-full" />
      ) : data.length < 2 ? (
        <p className="text-muted-foreground">資料累積中</p>
      ) : (
        <figure aria-label="估值走勢圖">
          <ChartContainer config={chartConfig} className="h-40 w-full">
            <LineChart data={data} margin={{ left: 0, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="as_of" tickLine={false} axisLine={false} tickFormatter={(d: string) => d.slice(5)} />
              <YAxis width={40} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatDollars(v)} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line dataKey="dollars" type="monotone" stroke="var(--color-dollars)" strokeWidth={2} />
            </LineChart>
          </ChartContainer>
        </figure>
      )}
    </section>
  );
}
```

- [ ] **Step 7: PlayerDrawer 加 `view`**

`src/features/valuation/PlayerDrawer.tsx`：

import 區改為：

```tsx
import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_LABELS, formatDollars, formatPct, formatScore, formatStat, scoreBackground } from "./format";
import { type PlayerDetail, usePlayerDetail, type View } from "./queries";
import { ValueTrend } from "./ValueTrend";
```

`PlayerDrawer` 的簽章與 query 改為：

```tsx
export function PlayerDrawer({ playerId, season, view, onClose }: {
  playerId: string | null;
  season: number | undefined;
  view: View | undefined;
  onClose: () => void;
}) {
  // 關閉動畫期間 playerId 已是 null；保留最後一位，避免骨架畫面閃現。
  const [shownId, setShownId] = useState(playerId);
  if (playerId !== null && playerId !== shownId) setShownId(playerId);
  const { data, error, isPending } = usePlayerDetail(shownId, season, view);
```

成功分支的 `<Detail detail={data} />` 改為：

```tsx
          <Detail detail={data} season={season} view={view} />
```

`Detail` 的簽章改為：

```tsx
function Detail({ detail, season, view }: { detail: PlayerDetail; season: number | undefined; view: View | undefined }) {
```

`預測` 區塊與其後改為（其餘區塊不變）：

```tsx
      <section>
        <h3 className="mb-1 font-medium">預測</h3>
        <p>
          每場 {formatStat(p.minutes)} 分鐘 · {view === "inseason" ? "剩餘 " : ""}{Math.round(p.games)} 場
          {p.adjusted ? "（已人工調整）" : ""}
        </p>
      </section>

      {view === "inseason" && <ValueTrend playerId={v.player_id} season={season} />}
```

`src/features/valuation/ValuationPage.tsx` 的 `PlayerDrawer` 改為：

```tsx
      <PlayerDrawer
        playerId={selectedId}
        season={data?.meta.season}
        view={data?.meta.view}
        onClose={() => setSelectedId(null)}
      />
```

- [ ] **Step 8: 執行，確認通過**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS；沒有 console error。Recharts 尺寸相關的 `console.warn` 可接受。

- [ ] **Step 9: 文件**

`docs/superpowers/specs/2026-10-03-valuation-page-design.md`：

1. §4.4 最後一個條列之後加：

```
- 季中模式：「預測」顯示「剩餘 N 場」，並加估值走勢圖（`GET /api/valuations/{player_id}/history`）；快照少於 2 天時顯示「資料累積中」。見 `2026-10-03-inseason-moves-web-design.md` §5.1。
```

2. §5 的 `│   ├── components/ui/         # shadcn/ui 元件` 改為：

```
│   ├── components/ui/         # shadcn/ui 元件（chart 使用 Recharts）
```

並在 `│       ├── PlayerDrawer.tsx` 之後加一行：

```
│       ├── ValueTrend.tsx
```

- [ ] **Step 10: Commit**

```bash
git add package.json pnpm-lock.yaml src/components/ui/chart.tsx src/features/valuation src/test \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: show in-season value trend in the player drawer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 4: 交易建議的資料 hook 與格式化函式

**Files:**
- Create: `src/features/moves/format.ts`
- Create: `src/features/moves/queries.ts`
- Modify: `src/test/fixtures.ts`（`MOVES`）、`src/test/server.ts`（`/api/moves`）
- Test: `src/features/moves/format.test.ts`、`src/features/moves/queries.test.tsx`

**Interfaces:**
- Consumes:
  - Task 1 的 `api`、`unwrap`、`ApiError`。
  - `@/features/valuation/format` 的 `CATEGORY_LABELS`、`scoreBackground(s: number): string`。
- Produces:
  - `rateBackground(rate: number): string`：0.5 透明；高於 0.5 綠、低於 0.5 紅；0.5±0.3 以上取最深（等於 `scoreBackground(±3)`）
  - `categoryLabel(key: string | null): string`：`null` → `"—"`，`"tov"` → `"TO"`
  - `formatDelta(d: number): string`：`0.31` → `"+0.31"`
  - `formatDollarDiff(d: number): string`：`7.5` → `"+$8"`，`-3.4` → `"-$3"`，`0.2` → `"$0"`
  - `isStale(runAt: string, now: number): boolean`：`now - runAt` 超過 48 小時為 true
  - `useMoves()`，queryKey `["moves"]`
  - 型別 `Moves`、`PlayerRef`、`TradeMove`
  - `src/test/fixtures.ts`：`MOVES: Moves`
    - `run_at` 為一小時前
    - waiver 1 筆
    - main 1 筆（對象 `Rival`，`get` 含查不到的 `999`）
    - near_even 1 筆（對象 `Bench Mob`）
    - missing 1 筆（`999`／`Rival`）

- [ ] **Step 1: 寫失敗的測試**

建立 `src/features/moves/format.test.ts`：

```ts
import { describe, expect, it } from "vitest";
import { scoreBackground } from "@/features/valuation/format";
import { categoryLabel, formatDelta, formatDollarDiff, isStale, rateBackground } from "./format";

describe("moves format", () => {
  it("colors win rates around 0.5 and caps at ±0.3", () => {
    expect(rateBackground(0.5)).toBe("transparent");
    expect(rateBackground(0.65)).toBe("rgba(22, 163, 74, 0.3)");
    expect(rateBackground(0.35)).toBe("rgba(220, 38, 38, 0.3)");
    expect(rateBackground(0.8)).toBe(scoreBackground(3));
    expect(rateBackground(0.95)).toBe(scoreBackground(3));
    expect(rateBackground(0.1)).toBe(scoreBackground(-3));
  });

  it("labels categories and shows dash for null", () => {
    expect(categoryLabel("tov")).toBe("TO");
    expect(categoryLabel("fg_pct")).toBe("FG%");
    expect(categoryLabel(null)).toBe("—");
  });

  it("formats signed deltas and dollar differences", () => {
    expect(formatDelta(0.31)).toBe("+0.31");
    expect(formatDelta(-0.05)).toBe("-0.05");
    expect(formatDelta(0)).toBe("0.00");
    expect(formatDollarDiff(7.5)).toBe("+$8");
    expect(formatDollarDiff(-3.4)).toBe("-$3");
    expect(formatDollarDiff(0.2)).toBe("$0");
  });

  it("is stale only when older than two days", () => {
    const now = Date.parse("2026-11-05T01:05:01Z");
    expect(isStale("2026-11-03T01:05:00Z", now)).toBe(true);
    expect(isStale("2026-11-03T01:05:01Z", now)).toBe(false);
    expect(isStale("2026-11-04T23:00:00Z", now)).toBe(false);
  });
});
```

`src/test/fixtures.ts`：

在現有 import 之後加一行：

```ts
import type { Moves, PlayerRef } from "@/features/moves/queries";
```

檔案末尾加：

```ts
const ref = (player_id: string, name: string | null, nba_team: string | null): PlayerRef => ({ player_id, name, nba_team });

export const MOVES: Moves = {
  run: {
    season: 2027,
    run_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    source: "B 季中快照 2026-11-03",
    as_of: "2026-11-03",
    my_team: "Chris",
    variance_scale: 1.5,
    expected_wins: 6.25,
    category_rates: { fg_pct: 0.61, ft_pct: 0.44, tpm: 0.52, tp_pct: 0.5, pts: 0.58, reb: 0.85,
                      ast: 0.66, stl: 0.47, blk: 0.39, tov: 0.15, dd: 0.69 },
    rosters_dirty: false,
  },
  waiver: [
    { rank: 1, add: ref("guard", "Guard Guy", "BOS"), drop: ref("fa", "Free Agent", null),
      delta: 0.31, gain_cat: "blk", loss_cat: null },
  ],
  trades: {
    main: [
      { rank: 1, team: "Rival", give: [ref("guard", "Guard Guy", "BOS")],
        get: [ref("jok", "Nikola Jokić", "DEN"), ref("999", null, null)],
        fill: null, drop: ref("fa", "Free Agent", null),
        delta: 0.42, gain_cat: "ast", loss_cat: "tov", dollar_diff: 7.5 },
    ],
    near_even: [
      { rank: 1, team: "Bench Mob", give: [ref("fa", "Free Agent", null)], get: [ref("guard", "Guard Guy", "BOS")],
        fill: ref("jok", "Nikola Jokić", "DEN"), drop: null,
        delta: 0.05, gain_cat: null, loss_cat: null, dollar_diff: 3.2 },
    ],
  },
  missing: [{ player: ref("999", null, null), team: "Rival" }],
};
```

`src/test/server.ts`：

fixture import 改為：

```ts
import { DETAILS, HISTORY, INSEASON, MOVES, PRESEASON_WITH_SNAPSHOT, VALUATIONS } from "./fixtures";
```

`setupServer(...)` 的最後一個 handler 之後加：

```ts
  http.get(`${API}/api/moves`, () => HttpResponse.json(MOVES)),
```

建立 `src/features/moves/queries.test.tsx`：

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { API, server } from "@/test/server";
import { useMoves } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("moves queries", () => {
  it("loads the latest moves", async () => {
    const { result } = renderHook(() => useMoves(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.trades.main[0].team).toBe("Rival");
  });

  it("surfaces the API detail message on 404", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ detail: "no moves for season 2027; run nba-analysis moves --season 2027" }, { status: 404 })));
    const { result } = renderHook(() => useMoves(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("no moves for season 2027; run nba-analysis moves --season 2027");
  });
});
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/moves`

Expected: FAIL，無法解析 `./format`、`./queries`。

- [ ] **Step 3: 實作**

建立 `src/features/moves/format.ts`：

```ts
import { CATEGORY_LABELS, scoreBackground } from "@/features/valuation/format";

// 勝率以 0.5 為中心；0.5 ± 0.3 對應分數配色的 ±3 上限。
const RATE_TO_SCORE = 10;
const STALE_MS = 2 * 24 * 60 * 60 * 1000;

export const rateBackground = (rate: number) => scoreBackground((rate - 0.5) * RATE_TO_SCORE);

export const categoryLabel = (key: string | null) =>
  key === null ? "—" : (CATEGORY_LABELS.find(([k]) => k === key)?.[1] ?? key);

export const formatDelta = (d: number) => `${d > 0 ? "+" : ""}${d.toFixed(2)}`;

export function formatDollarDiff(d: number): string {
  const r = Math.round(d);
  return r > 0 ? `+$${r}` : r < 0 ? `-$${-r}` : "$0";
}

export const isStale = (runAt: string, now: number) => now - Date.parse(runAt) > STALE_MS;
```

建立 `src/features/moves/queries.ts`：

```ts
import { useQuery } from "@tanstack/react-query";
import { type ApiError, api, unwrap } from "@/api/client";
import type { components } from "@/api/schema";

export type Moves = components["schemas"]["Moves"];
export type PlayerRef = components["schemas"]["PlayerRef"];
export type TradeMove = components["schemas"]["TradeMove"];

export function useMoves() {
  return useQuery<Moves, ApiError>({
    queryKey: ["moves"],
    queryFn: () => unwrap(() => api.GET("/api/moves")),
  });
}
```

- [ ] **Step 4: 執行，確認通過**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS。

- [ ] **Step 5: Commit**

（這個 task 只新增 hook 與純函式，沒有改變任何文件描述的行為。）

```bash
git add src/features/moves src/test
git commit -F- <<'EOF'
feat: add moves query and formatting helpers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 5: 交易建議頁：路由、leftNav、頁首與我隊戰力

**Files:**
- Create: `src/features/moves/MovesPage.tsx`、`src/features/moves/MovesHeader.tsx`、`src/features/moves/MyTeamCard.tsx`
- Modify: `src/app/navItems.ts`、`src/app/routes.tsx`
- Test: `src/features/moves/MovesPage.test.tsx`（新）、`src/app/Layout.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`

**Interfaces:**
- Consumes:
  - Task 4 的 `useMoves()`、`Moves`、`rateBackground`、`isStale`、`MOVES`。
  - `@/features/valuation/format` 的 `CATEGORY_LABELS`、`formatPct`、`seasonLabel`。
- Produces:
  - `MovesPage()`：路由 `/moves`
  - `MovesHeader({ run: Moves["run"] })`
  - `MyTeamCard({ run: Moves["run"] })`：`<section aria-label="我隊戰力">`
  - `NAV_ITEMS` 第二筆 `{ path: "/moves", label: "交易建議", icon: ArrowLeftRight }`

- [ ] **Step 1: 寫失敗的測試**

建立 `src/features/moves/MovesPage.test.tsx`：

```tsx
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MOVES } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const withRun = (run: Partial<typeof MOVES.run>) =>
  server.use(http.get(`${API}/api/moves`, () => HttpResponse.json({ ...MOVES, run: { ...MOVES.run, ...run } })));

describe("MovesPage", () => {
  it("shows a skeleton, then the source, k and expected wins", async () => {
    renderAt("/moves");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    expect(await screen.findByText(/B 季中快照 2026-11-03/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "交易建議" })).toBeInTheDocument();
    expect(screen.getByText(/k = 1\.5/)).toBeInTheDocument();
    const team = screen.getByRole("region", { name: "我隊戰力" });
    expect(within(team).getByText("6.25")).toBeInTheDocument();
    expect(within(team).getByText(/\/ 11/)).toBeInTheDocument();
    expect(within(team).getByText("85.0%")).toBeInTheDocument();
  });

  it("colors category win rates around 0.5", async () => {
    renderAt("/moves");
    const team = await screen.findByRole("region", { name: "我隊戰力" });
    const tile = (label: string) => within(team).getByText(label).closest("div")!;
    expect(tile("REB")).toHaveStyle({ backgroundColor: "rgba(22, 163, 74, 0.6)" });
    expect(tile("TO")).toHaveStyle({ backgroundColor: "rgba(220, 38, 38, 0.6)" });
    expect(tile("3P%")).toHaveStyle({ backgroundColor: "transparent" });
  });

  it("shows no warnings for a fresh, clean run", async () => {
    renderAt("/moves");
    await screen.findByText(/B 季中快照 2026-11-03/);
    expect(screen.queryByText("建議可能過時")).not.toBeInTheDocument();
    expect(screen.queryByText("名單檔有未 commit 的修改")).not.toBeInTheDocument();
  });

  it("warns when the run is older than two days", async () => {
    withRun({ run_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() });
    renderAt("/moves");
    expect(await screen.findByText("建議可能過時")).toBeInTheDocument();
  });

  it("warns when rosters have uncommitted changes", async () => {
    withRun({ rosters_dirty: true });
    renderAt("/moves");
    expect(await screen.findByText("名單檔有未 commit 的修改")).toBeInTheDocument();
  });

  it("shows API detail on 404", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ detail: "no moves found; run nba-analysis moves --season <season>" }, { status: 404 })));
    renderAt("/moves");
    expect(await screen.findByRole("alert")).toHaveTextContent("no moves found; run nba-analysis moves --season <season>");
  });

  it("shows connection message when API is down", async () => {
    server.use(http.get(`${API}/api/moves`, () => HttpResponse.error()));
    renderAt("/moves");
    expect(await screen.findByRole("alert")).toHaveTextContent(`無法連線到 API（${API}）`);
  });
});
```

`src/app/Layout.test.tsx` 的 `describe` 內加：

```tsx
  it("clicking 交易建議 shows the moves page", async () => {
    const user = userEvent.setup();
    renderAt("/");
    await user.click(await screen.findByRole("link", { name: /交易建議/ }));
    expect(screen.getByRole("heading", { level: 1, name: "交易建議" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /交易建議/ })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByText(/B 季中快照 2026-11-03/)).toBeInTheDocument();
  });
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/moves/MovesPage.test.tsx src/app`

Expected: FAIL，找不到「交易建議」連結與標題。

- [ ] **Step 3: 頁首**

建立 `src/features/moves/MovesHeader.tsx`：

```tsx
import type { ReactNode } from "react";
import { seasonLabel } from "@/features/valuation/format";
import { isStale } from "./format";
import type { Moves } from "./queries";

function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-yellow-500/50 bg-yellow-500/10 px-3 py-2 text-sm">{children}</p>;
}

export function MovesHeader({ run }: { run: Moves["run"] }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{seasonLabel(run.season)} 季</span>
        {" · "}來源 {run.source}
        {" · "}計算 {new Date(run.run_at).toLocaleString()}
        {" · "}k = {run.variance_scale}
      </p>
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
      {isStale(run.run_at, Date.now()) && <Notice>建議可能過時</Notice>}
    </div>
  );
}
```

- [ ] **Step 4: 我隊戰力**

建立 `src/features/moves/MyTeamCard.tsx`：

```tsx
import { CATEGORY_LABELS, formatPct } from "@/features/valuation/format";
import { rateBackground } from "./format";
import type { Moves } from "./queries";

export function MyTeamCard({ run }: { run: Moves["run"] }) {
  return (
    <section aria-label="我隊戰力" className="space-y-2">
      <h2 className="font-semibold">我隊戰力（{run.my_team}）</h2>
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

- [ ] **Step 5: 頁面、路由與 leftNav**

建立 `src/features/moves/MovesPage.tsx`：

```tsx
import { Skeleton } from "@/components/ui/skeleton";
import { MovesHeader } from "./MovesHeader";
import { MyTeamCard } from "./MyTeamCard";
import { useMoves } from "./queries";

export function MovesPage() {
  const { data, error } = useMoves();

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <h1 className="text-lg font-semibold">交易建議</h1>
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
          <MyTeamCard run={data.run} />
        </>
      )}
    </div>
  );
}
```

`src/app/navItems.ts` 整檔替換為：

```ts
import { ArrowLeftRight, type LucideIcon, Table2 } from "lucide-react";

export const NAV_ITEMS: readonly { path: string; label: string; icon: LucideIcon }[] = [
  { path: "/valuations", label: "球員估值", icon: Table2 },
  { path: "/moves", label: "交易建議", icon: ArrowLeftRight },
];
```

`src/app/routes.tsx` 整檔替換為：

```tsx
import { Navigate, type RouteObject } from "react-router";
import { MovesPage } from "@/features/moves/MovesPage";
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
    ],
  },
];
```

- [ ] **Step 6: 執行，確認通過**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS。

- [ ] **Step 7: 文件**

`README.md` 在 `## 指令` 之前加：

```
## 頁面

| leftNav | 路徑 | 內容 |
|---|---|---|
| 球員估值 | `/valuations` | 季前／季中估值表（`?view=preseason` 或 `?view=inseason`）、球員詳細面板與估值走勢 |
| 交易建議 | `/moves` | 最新一次 `nba-analysis moves` 的結果：我隊戰力、waiver 與交易建議 |
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md`：

1. §3 條列「leftNav 的項目由一份設定陣列……」之後加：

```
- 目前項目：「球員估值」（`/valuations`）、「交易建議」（`/moves`，見 `2026-10-03-inseason-moves-web-design.md` §5.2）。
```

2. §5 的程式碼區塊之後、`pnpm gen:api` 那一條列之前加：

```
- `src/features/moves/`：交易建議頁（`/moves`）。
```

- [ ] **Step 8: Commit**

```bash
git add src/features/moves src/app README.md docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: add moves page with run header and team strength

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 6: Waiver、交易、缺預測表格與詳細面板

**Files:**
- Create（CLI）: `src/components/ui/tabs.tsx`
- Create: `src/features/moves/SimpleTable.tsx`、`src/features/moves/PlayerName.tsx`、`src/features/moves/WaiverTable.tsx`、`src/features/moves/TradesSection.tsx`、`src/features/moves/MissingList.tsx`
- Modify: `src/features/moves/MovesPage.tsx`
- Modify: `src/features/valuation/queries.ts`（`useValuationMeta`）
- Modify: `src/test/server.ts`（meta handler）
- Test: `src/features/moves/MovesPage.test.tsx`、`src/features/valuation/queries.test.tsx`
- Modify: `docs/superpowers/specs/2026-10-03-valuation-page-design.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`

**Interfaces:**
- Consumes:
  - Task 3 的 `PlayerDrawer({ playerId, season, view, onClose })`、`View`。
  - Task 4 的 `Moves`、`PlayerRef`、`TradeMove`、`categoryLabel`、`formatDelta`、`formatDollarDiff`、`MOVES`。
  - Task 2／3 的 `withInseason()`。
- Produces:
  - `useValuationMeta(season: number | undefined)`，queryKey `["valuations-meta", season]`；省略 `view`，由 API 給預設檢視
  - `SimpleTable({ label: string; headers: string[]; children: ReactNode })`、`Td({ children: ReactNode })`
  - `PlayerName({ player: PlayerRef; onSelect: (id: string) => void })`、`PlayerList({ players: PlayerRef[]; onSelect })`
  - `WaiverTable({ rows: Moves["waiver"]; onSelect })`
  - `TradesSection({ trades: Moves["trades"]; onSelect })`
  - `MissingList({ rows: Moves["missing"]; onSelect })`

- [ ] **Step 1: 加入 shadcn Tabs**

```bash
pnpm exec shadcn add tabs
git status --short
```

Expected：
- 只新增 `src/components/ui/tabs.tsx`，使用已安裝的 `radix-ui`。
- `package.json` 不應出現新套件；若 CLI 要安裝套件，停下來詢問。

- [ ] **Step 2: 測試支援：meta handler**

`src/test/server.ts`：

1. `setupServer(` 的**第一個** handler 加上下面這段（必須排在 `/api/valuations/:playerId` 之前，否則 `meta` 會被當成 player id）：

```ts
  http.get(`${API}/api/valuations/meta`, () => HttpResponse.json(VALUATIONS.meta)),
```

2. `withInseason()` 的 `server.use(` 第一個 handler 加：

```ts
    http.get(`${API}/api/valuations/meta`, ({ request }) =>
      HttpResponse.json(viewOf(request) === "preseason" ? PRESEASON_WITH_SNAPSHOT.meta : INSEASON.meta)),
```

- [ ] **Step 3: 寫失敗的測試**

`src/features/moves/MovesPage.test.tsx`：

import 改為：

```tsx
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { MOVES } from "@/test/fixtures";
import { renderAt } from "@/test/render";
import { API, server, withInseason } from "@/test/server";
```

在 `withRun` 之後加：

```tsx
const rowTexts = (table: HTMLElement, index: number) =>
  within(within(table).getAllByRole("row")[index]).getAllByRole("cell").map((c) => c.textContent);
```

在 `describe("MovesPage", ...)` 內最後加：

```tsx
  it("lists waiver suggestions in API order with dash for null categories", async () => {
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "Waiver 建議" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["撿", "丟", "ΔE", "改善最多", "變差最多"]);
    expect(rowTexts(table, 1)).toEqual(["Guard GuyBOS", "Free Agent", "+0.31", "BLK", "—"]);
  });

  it("shows trades with player names and unknown ids", async () => {
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "交易建議（全部）" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對象", "給出", "收到", "補入", "丟掉", "ΔE", "改善最多", "變差最多", "金額差"]);
    expect(rowTexts(table, 1))
      .toEqual(["Rival", "Guard GuyBOS", "Nikola JokićDEN999", "—", "Free Agent", "+0.42", "AST", "TO", "+$8"]);
    expect(within(table).getByRole("button", { name: "999" })).toBeInTheDocument();
  });

  it("switches to the near-even tab", async () => {
    const user = userEvent.setup();
    renderAt("/moves");
    await screen.findByRole("table", { name: "交易建議（全部）" });
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    const table = await screen.findByRole("table", { name: "交易建議（接近等值）" });
    expect(rowTexts(table, 1))
      .toEqual(["Bench Mob", "Free Agent", "Guard GuyBOS", "Nikola JokićDEN", "—", "+0.05", "—", "—", "+$3"]);
    expect(screen.queryByRole("table", { name: "交易建議（全部）" })).not.toBeInTheDocument();
  });

  it("lists players without projections", async () => {
    renderAt("/moves");
    const table = await screen.findByRole("table", { name: "找不到預測的球員" });
    expect(rowTexts(table, 1)).toEqual(["999", "Rival"]);
  });

  it("empty run shows no-suggestion messages", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ ...MOVES, waiver: [], trades: { main: [], near_even: [] }, missing: [] })));
    renderAt("/moves");
    expect(await screen.findAllByText("沒有建議")).toHaveLength(2);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("找不到預測的球員")).not.toBeInTheDocument();
  });

  it("clicking a player name opens the preseason drawer without a trend", async () => {
    const user = userEvent.setup();
    renderAt("/moves");
    await user.click((await screen.findAllByRole("button", { name: "Nikola Jokić" }))[0]);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: /Nikola Jokić/ })).toBeInTheDocument();
    expect(within(dialog).queryByText("估值走勢")).not.toBeInTheDocument();
  });

  it("drawer from the moves page is in-season when a snapshot exists", async () => {
    withInseason();
    const user = userEvent.setup();
    renderAt("/moves");
    await user.click((await screen.findAllByRole("button", { name: "Nikola Jokić" }))[0]);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("figure", { name: "估值走勢圖" })).toBeInTheDocument();
  });
```

`src/features/valuation/queries.test.tsx`：

import 改為：

```ts
import { usePlayerDetail, usePlayerHistory, useValuationMeta, useValuations } from "./queries";
```

在 `describe` 內加：

```ts
  it("loads the default-view meta for a season", async () => {
    const { result } = renderHook(() => useValuationMeta(2027), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.view).toBe("preseason");
  });

  it("does not fetch meta without a season", () => {
    const { result } = renderHook(() => useValuationMeta(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });
```

- [ ] **Step 4: 執行，確認失敗**

Run: `pnpm test src/features/moves src/features/valuation/queries.test.tsx`

Expected: FAIL。
- 找不到 `Waiver 建議` 等表格與分頁。
- `useValuationMeta` 不存在。

- [ ] **Step 5: `useValuationMeta`**

`src/features/valuation/queries.ts` 末尾加：

```ts
/** 省略 view：API 回該季的預設檢視（有季中快照為 inseason）。交易建議頁用它決定詳細面板的檢視。 */
export function useValuationMeta(season: number | undefined) {
  return useQuery<ValuationList["meta"], ApiError>({
    queryKey: ["valuations-meta", season],
    queryFn: () => unwrap(() => api.GET("/api/valuations/meta", { params: { query: { season } } })),
    enabled: season !== undefined,
  });
}
```

- [ ] **Step 6: 共用的表格與球員名字**

建立 `src/features/moves/SimpleTable.tsx`：

```tsx
import type { ReactNode } from "react";

export function SimpleTable({ label, headers, children }: { label: string; headers: string[]; children: ReactNode }) {
  return (
    <table aria-label={label} className="w-full border-collapse text-sm">
      <thead>
        <tr>
          {headers.map((h) => (
            <th key={h} scope="col" className="whitespace-nowrap border-b px-2 py-2 text-left font-medium">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export function Td({ children }: { children: ReactNode }) {
  return <td className="px-2 py-1 align-top tabular-nums">{children}</td>;
}
```

建立 `src/features/moves/PlayerName.tsx`：

```tsx
import type { PlayerRef } from "./queries";

export function PlayerName({ player, onSelect }: { player: PlayerRef; onSelect: (playerId: string) => void }) {
  return (
    <span className="whitespace-nowrap">
      <button type="button" className="hover:underline" onClick={() => onSelect(player.player_id)}>
        {player.name ?? player.player_id}
      </button>
      {player.nba_team && <span className="ml-1 text-xs text-muted-foreground">{player.nba_team}</span>}
    </span>
  );
}

export function PlayerList({ players, onSelect }: { players: PlayerRef[]; onSelect: (playerId: string) => void }) {
  return (
    <span className="flex flex-wrap gap-x-2">
      {players.map((p) => <PlayerName key={p.player_id} player={p} onSelect={onSelect} />)}
    </span>
  );
}
```

- [ ] **Step 7: 三個區塊**

建立 `src/features/moves/WaiverTable.tsx`：

```tsx
import { categoryLabel, formatDelta } from "./format";
import { PlayerName } from "./PlayerName";
import type { Moves } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

export function WaiverTable({ rows, onSelect }: { rows: Moves["waiver"]; onSelect: (playerId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label="Waiver 建議" headers={["撿", "丟", "ΔE", "改善最多", "變差最多"]}>
      {rows.map((w) => (
        <tr key={w.rank} className="border-b">
          <Td><PlayerName player={w.add} onSelect={onSelect} /></Td>
          <Td><PlayerName player={w.drop} onSelect={onSelect} /></Td>
          <Td>{formatDelta(w.delta)}</Td>
          <Td>{categoryLabel(w.gain_cat)}</Td>
          <Td>{categoryLabel(w.loss_cat)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
```

建立 `src/features/moves/TradesSection.tsx`：

```tsx
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categoryLabel, formatDelta, formatDollarDiff } from "./format";
import { PlayerList, PlayerName } from "./PlayerName";
import type { Moves, TradeMove } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

const HEADERS = ["對象", "給出", "收到", "補入", "丟掉", "ΔE", "改善最多", "變差最多", "金額差"];

function TradeTable({ label, rows, onSelect }: { label: string; rows: TradeMove[]; onSelect: (playerId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label={label} headers={HEADERS}>
      {rows.map((t) => (
        <tr key={t.rank} className="border-b">
          <Td>{t.team}</Td>
          <Td><PlayerList players={t.give} onSelect={onSelect} /></Td>
          <Td><PlayerList players={t.get} onSelect={onSelect} /></Td>
          <Td>{t.fill ? <PlayerName player={t.fill} onSelect={onSelect} /> : "—"}</Td>
          <Td>{t.drop ? <PlayerName player={t.drop} onSelect={onSelect} /> : "—"}</Td>
          <Td>{formatDelta(t.delta)}</Td>
          <Td>{categoryLabel(t.gain_cat)}</Td>
          <Td>{categoryLabel(t.loss_cat)}</Td>
          <Td>{formatDollarDiff(t.dollar_diff)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}

export function TradesSection({ trades, onSelect }: { trades: Moves["trades"]; onSelect: (playerId: string) => void }) {
  return (
    <Tabs defaultValue="main">
      <TabsList>
        <TabsTrigger value="main">全部</TabsTrigger>
        <TabsTrigger value="near_even">接近等值（≤ +$5）</TabsTrigger>
      </TabsList>
      <TabsContent value="main">
        <TradeTable label="交易建議（全部）" rows={trades.main} onSelect={onSelect} />
      </TabsContent>
      <TabsContent value="near_even">
        <TradeTable label="交易建議（接近等值）" rows={trades.near_even} onSelect={onSelect} />
      </TabsContent>
    </Tabs>
  );
}
```

建立 `src/features/moves/MissingList.tsx`：

```tsx
import { PlayerName } from "./PlayerName";
import type { Moves } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

export function MissingList({ rows, onSelect }: { rows: Moves["missing"]; onSelect: (playerId: string) => void }) {
  return (
    <SimpleTable label="找不到預測的球員" headers={["球員", "所屬隊"]}>
      {rows.map((m) => (
        <tr key={m.player.player_id} className="border-b">
          <Td><PlayerName player={m.player} onSelect={onSelect} /></Td>
          <Td>{m.team}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
```

- [ ] **Step 8: 組裝頁面與詳細面板**

`src/features/moves/MovesPage.tsx` 整檔替換為：

```tsx
import { type ReactNode, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PlayerDrawer } from "@/features/valuation/PlayerDrawer";
import { useValuationMeta } from "@/features/valuation/queries";
import { MissingList } from "./MissingList";
import { MovesHeader } from "./MovesHeader";
import { MyTeamCard } from "./MyTeamCard";
import { useMoves } from "./queries";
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
  const { data, error } = useMoves();
  const season = data?.run.season;
  // 詳細面板預設季中、沒有快照則季前：取 API 對該季的預設檢視。
  const { data: meta } = useValuationMeta(season);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  return (
    <div className="h-full space-y-6 overflow-y-auto p-4">
      <h1 className="text-lg font-semibold">交易建議</h1>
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
          <MyTeamCard run={data.run} />
          <Section title="Waiver 建議">
            <WaiverTable rows={data.waiver} onSelect={setSelectedId} />
          </Section>
          <Section title="交易建議">
            <TradesSection trades={data.trades} onSelect={setSelectedId} />
          </Section>
          {data.missing.length > 0 && (
            <Section title="找不到預測的球員">
              <MissingList rows={data.missing} onSelect={setSelectedId} />
            </Section>
          )}
        </>
      )}
      <PlayerDrawer playerId={selectedId} season={season} view={meta?.view} onClose={() => setSelectedId(null)} />
    </div>
  );
}
```

（`view` 在 meta 載入前或失敗時為 `undefined`：此時詳細資料不帶 `view`，由 API 給相同的預設；走勢區塊不顯示。）

- [ ] **Step 9: 執行，確認通過**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS；沒有 act warning 或 console error。

- [ ] **Step 10: 文件**

`docs/superpowers/specs/2026-10-03-valuation-page-design.md`：

1. §4.4 最後加：

```
- 交易建議頁點球員名字也開同一個面板（`PlayerDrawer` 重用），檢視取該季的預設（有快照為季中）。
```

2. §5 的 `- \`src/features/moves/\`：交易建議頁（\`/moves\`）。` 改為：

```
- `src/features/moves/`：交易建議頁（`/moves`）；詳細面板重用 `features/valuation/PlayerDrawer.tsx`。
```

`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`：

1. 開頭的

```
- 狀態：待審閱
```

改為

```
- 狀態：已實作
```

2. §5.2 第 5 項

```
5. **找不到預測的球員**：名字與所屬隊。
```

改為

```
5. **找不到預測的球員**：名字與所屬隊；沒有時不顯示這個區塊。
```

3. §5.2 狀態清單之前加一行：

```
- Waiver 或交易分頁沒有資料時顯示「沒有建議」。
```

- [ ] **Step 11: Commit**

```bash
git add src/components/ui/tabs.tsx src/features src/test docs/superpowers/specs
git commit -F- <<'EOF'
feat: add waiver, trade and missing-player tables to the moves page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

## 完成後

- 執行 `pnpm test && pnpm build && pnpm lint`，應全部通過。
- API merge 並啟動後執行 `pnpm gen:api`，`git diff src/api/schema.d.ts` 應為空。不為空代表 API 實作與 Task 1 產生時的版本不同，要重新跑測試並 commit。
- 手動檢查（`pnpm dev`，API 在 58000）：
  - 估值頁切換季前／季中，重新整理後保持。
  - 季中詳細面板顯示走勢。
  - 交易建議頁顯示最新一次結果，點名字開面板。
