# 球員估值頁 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立本機 fantasy 分析網站。左側 leftNav 切換功能，第一個功能是唯讀的球員估值頁，包含排序、篩選、搜尋與詳細面板。

**Architecture:**
- 技術棧：Vite ＋ React ＋ TypeScript。
- 路由：React Router。
  - 版面元件 `Layout` 裡放 leftNav 與 `<Outlet>`。
  - leftNav 的項目由 `NAV_ITEMS` 設定陣列產生。
- 資料取得：
  - TanStack Query 透過 `openapi-fetch` 呼叫 `nba-fantasy-api`。
  - 型別由 API 的 `/openapi.json` 產生。
- 篩選與格式化寫成純函式（`filters.ts`、`format.ts`）。
- 表格用 TanStack Table v9 處理排序；詳細面板用 shadcn/ui 的 Sheet。

**Tech Stack:** pnpm、Vite 8、React 19、TypeScript、React Router 8、TanStack Query 5、TanStack Table 9、shadcn/ui ＋ Tailwind 4、openapi-fetch、openapi-typescript、Vitest 5、React Testing Library、MSW 3

**Spec:** `docs/superpowers/specs/2026-10-03-valuation-page-design.md`（本 repo）。API 契約見 `/Users/admin/Desktop/workRepo2/nba-fantasy-api/docs/superpowers/specs/2026-10-03-valuation-api-design.md` §4。

## Global Constraints

- **環境：** repo 路徑 `/Users/admin/Desktop/workRepo2/nba-fantasy-web`，Node 24，套件管理用 pnpm。
- **開發伺服器：** `127.0.0.1:55173`（`strictPort`）。
- **API 位址：**
  - API 網址只來自 `import.meta.env.VITE_API_BASE_URL`，預設 `http://127.0.0.1:58000`。
  - 只 commit `.env.example`，`.env` 不進 git。
- **前置條件：** 本 plan 依賴 `nba-fantasy-api` 已完成，也就是它的 plan 已執行完畢。Task 2 需要 API 已在 `58000` 執行，才能產生型別。
- **產生的檔案：** `src/api/schema.d.ts` 由 `pnpm gen:api` 產生並 commit，不可手改。
- **介面文字：** 繁體中文。11 類標籤用 `FG% FT% 3PTM 3P% PTS REB AST ST BLK TO DD`；11 類鍵與 API 相同，為 `fg_pct ft_pct tpm tp_pct pts reb ast stl blk tov dd`。
- **資料處理：** 排序、篩選、搜尋都在前端做；API 一次回傳全部球員。
- **新版套件的寫法：**
  - 本 plan 的程式碼依 2026-10 的最新主版本撰寫。
  - TanStack Table 9 的寫法以套件內附的說明為準，位置是 `node_modules/@tanstack/react-table/skills/*/SKILL.md`。
  - MSW 3 的匯入路徑是 `msw/http`、`msw/node`。
  - 若實際安裝的版本 API 與本 plan 不符，以套件說明為準調整，並在報告中寫明。
- **品質：** 不留死碼；`pnpm test` 輸出要乾淨，不能有 React act warning 或 console error。
- **Commit 與文件：**
  - 每個 commit message 結尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`；subagent 用自己 harness 指定的 trailer。
  - 改 code 時，同一個 commit 更新會失真的文件（README、spec）。

## Review Focus

1. **名字帶重音符號**：`Jokić`、`Dončić`、`Valančiūnas` 用不帶重音的輸入也要找得到。對應測試：Task 3 `normalizeName strips diacritics`、Task 4 `search ignores accents`。
2. **三種篩選同時作用、結果為空**：顯示「沒有符合的球員」，不能顯示空白表格。對應測試：Task 4 `combined filters with no match show empty message`。
3. **API 沒啟動或回 404／503**：
   - 頁面要顯示後端回傳的 `detail` 原文，或「無法連線到 API」。
   - 不能白屏，也不能無限轉圈。
   - 對應測試：Task 4 `shows API detail on 404`、`shows connection message when API is down`。
4. **null 欄位**：
   - `team`／`position` 為 null 時顯示「—」。
   - 命中率為 null 時，詳細面板顯示「—」。
   - 對應測試：Task 4 `null team shows dash`、Task 5 `null pct shows dash`。
5. **詳細面板開著時點其他列**：面板內容要切換成那位球員，按 Esc 要能關閉。對應測試：Task 5 `clicking another row switches the drawer`、`escape closes the drawer`。

---

## File Structure

| 檔案 | 職責 |
|---|---|
| `package.json` / `vite.config.ts` / `tsconfig*.json` / `index.html` | 由 create-vite 產生，再加 port、Tailwind、Vitest 設定 |
| `components.json` / `src/components/ui/*` / `src/lib/utils.ts` | shadcn/ui |
| `src/main.tsx` | QueryClientProvider ＋ RouterProvider |
| `src/app/navItems.ts` | leftNav 設定陣列 |
| `src/app/Layout.tsx` | leftNav ＋ `<Outlet>` |
| `src/app/routes.tsx` | 路由定義 |
| `src/api/schema.d.ts` | 產生的型別 |
| `src/api/client.ts` | openapi-fetch client、`API_BASE_URL` |
| `src/features/valuation/queries.ts` | `useValuations`、`usePlayerDetail`、`ApiError` |
| `src/features/valuation/filters.ts` | 篩選與搜尋（純函式） |
| `src/features/valuation/format.ts` | 數字、金額、季別、分數配色（純函式） |
| `src/features/valuation/ValuationPage.tsx` | 頁面組裝與狀態 |
| `src/features/valuation/MetaBar.tsx` / `FilterBar.tsx` / `ValuationTable.tsx` / `PlayerDrawer.tsx` | 頁首、篩選列、表格、詳細面板 |
| `src/test/setup.ts` / `src/test/server.ts` / `src/test/fixtures.ts` / `src/test/render.tsx` | 測試設定、MSW、假資料、render helper |

---

### Task 1: 專案骨架、Tailwind ＋ shadcn、Vitest、Layout 與 leftNav

**Files:**
- 由工具產生：create-vite 的檔案、shadcn 的設定與元件
- Create: `.env.example`, `README.md`, `src/app/navItems.ts`, `src/app/Layout.tsx`, `src/app/routes.tsx`, `src/features/valuation/ValuationPage.tsx`（暫時的佔位頁）, `src/test/setup.ts`, `src/test/render.tsx`, `src/app/Layout.test.tsx`
- Modify: `vite.config.ts`, `src/main.tsx`, `.gitignore`

**Interfaces:**
- Produces：
  - `NAV_ITEMS: readonly { path: string; label: string; icon: LucideIcon }[]`
  - `routes: RouteObject[]`
  - `Layout`
  - `renderAt(path: string)`：test helper，用 `createMemoryRouter(routes)` 加上 QueryClient（`retry: false`）渲染畫面，回傳 RTL 的 render 結果

- [ ] **Step 1: 開 branch，用 create-vite 產生專案**

repo 根目錄已經有 `.git` 和 `docs/`，所以先在暫存目錄產生，再搬進來：

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
git checkout -b feat/valuation-page
pnpm create vite@latest /tmp/nba-web-scaffold --template react-ts
rsync -a --exclude .git /tmp/nba-web-scaffold/ ./ && rm -rf /tmp/nba-web-scaffold
pnpm install
```

- [ ] **Step 2: 安裝依賴**

```bash
pnpm add react-router @tanstack/react-query @tanstack/react-table openapi-fetch lucide-react
pnpm add -D tailwindcss @tailwindcss/vite openapi-typescript vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw @types/node
```

- [ ] **Step 3: Tailwind ＋ shadcn/ui**

1. 在 `vite.config.ts` 加入 `@tailwindcss/vite` plugin，並設定 `@` alias 指向 `./src`。
2. `src/index.css` 的內容換成 `@import "tailwindcss";`。
3. `tsconfig.json` 與 `tsconfig.app.json` 都要加上 `"baseUrl": "."` 與 `"paths": { "@/*": ["./src/*"] }`。
4. 初始化 shadcn 並加入元件：

```bash
pnpm dlx shadcn@latest init
pnpm dlx shadcn@latest add button input checkbox sheet skeleton tooltip
```

- `init` 會詢問設定，選預設值即可（base color 選 neutral）。如果 CLI 提供非互動參數，例如 `--defaults`，可以先用 `pnpm dlx shadcn@latest init --help` 查看再使用。
- 預期會產生 `components.json`、`src/lib/utils.ts`（含 `cn`）、`src/components/ui/*`。

- [ ] **Step 4: Vite 與 Vitest 設定（`vite.config.ts` 完整內容）**

```ts
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: { host: "127.0.0.1", port: 55173, strictPort: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    env: { VITE_API_BASE_URL: "http://api.test" },
  },
});
```

`package.json` 的 scripts 加上：

```json
"test": "vitest run",
"gen:api": "openapi-typescript http://127.0.0.1:58000/openapi.json -o src/api/schema.d.ts"
```

`.env.example`（同時複製成 `.env`）：

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:58000
```

`.gitignore`：確認有 `.env`。create-vite 產生的 `.gitignore` 已含 `node_modules`、`dist`，`.env` 要自己補一行。

- [ ] **Step 5: 寫失敗的測試**

`src/test/setup.ts`（Task 2 會再加 MSW）：

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup());
```

`src/test/render.tsx`：

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "@/app/routes";

export function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
```

`src/app/Layout.test.tsx`：

```tsx
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderAt } from "@/test/render";

describe("Layout", () => {
  it("redirects / to the valuation page and highlights its nav item", async () => {
    renderAt("/");
    const link = await screen.findByRole("link", { name: /球員估值/ });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "功能" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 6: 執行測試確認失敗**

Run: `pnpm test`
Expected: FAIL，找不到 `@/app/routes`。

- [ ] **Step 7: 實作**

`src/app/navItems.ts`（圖示可用任何 lucide 中存在的元件；`Table2` 若不存在，改用其他圖示，例如 `Sheet` 或 `ChartBar`）：

```ts
import { type LucideIcon, Table2 } from "lucide-react";

export const NAV_ITEMS: readonly { path: string; label: string; icon: LucideIcon }[] = [
  { path: "/valuations", label: "球員估值", icon: Table2 },
];
```

`src/app/Layout.tsx`：

```tsx
import { NavLink, Outlet } from "react-router";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./navItems";

export function Layout() {
  return (
    <div className="flex h-screen bg-background text-foreground">
      <nav aria-label="功能" className="w-48 shrink-0 border-r bg-muted/40 p-3">
        <div className="mb-4 px-2 text-sm font-semibold">NBA Fantasy</div>
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                    isActive ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                  )
                }
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="min-w-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
```

`src/features/valuation/ValuationPage.tsx`（這是佔位頁，Task 4 會取代）：

```tsx
export function ValuationPage() {
  return <h1 className="p-4 text-lg font-semibold">球員估值</h1>;
}
```

`src/app/routes.tsx`：

```tsx
import { Navigate, type RouteObject } from "react-router";
import { ValuationPage } from "@/features/valuation/ValuationPage";
import { Layout } from "./Layout";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/valuations" replace /> },
      { path: "valuations", element: <ValuationPage /> },
    ],
  },
];
```

`src/main.tsx`（完整內容；刪掉 create-vite 產生的 `App.tsx`、`App.css` 與 `assets/` 範例檔，不留死碼）：

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { routes } from "@/app/routes";
import "./index.css";

const queryClient = new QueryClient();
const router = createBrowserRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
```

`index.html` 的 `<title>` 改成 `NBA Fantasy`。

- [ ] **Step 8: 執行測試與 build**

Run: `pnpm test`，然後跑 `pnpm build`
Expected: 1 passed；build 成功，沒有 TypeScript 錯誤。

- [ ] **Step 9: README**

````markdown
# nba-fantasy-web

本機 fantasy 分析網站。資料來自 `nba-fantasy-api`。
設計文件：`docs/superpowers/specs/2026-10-03-valuation-page-design.md`

## 安裝與啟動

```bash
pnpm install
cp .env.example .env     # VITE_API_BASE_URL 指向 nba-fantasy-api（預設 http://127.0.0.1:58000）
pnpm dev                 # http://127.0.0.1:55173
```

需要先啟動 `nba-fantasy-api`（見該 repo 的 README）。

## 指令

| 指令 | 作用 |
|---|---|
| `pnpm dev` | 開發伺服器（port 55173） |
| `pnpm test` | Vitest |
| `pnpm build` | 型別檢查 ＋ 打包 |
| `pnpm gen:api` | 由執行中的 API（`/openapi.json`）重新產生 `src/api/schema.d.ts` |

## 新增功能

在 `src/app/navItems.ts` 加一筆，並在 `src/app/routes.tsx` 加對應路由。
````

- [ ] **Step 10: Commit**

```bash
git add -A -- . ':!.env'
git status --short   # 確認沒有 .env、node_modules、dist
git commit -m "feat: scaffold Vite React app with Tailwind, shadcn/ui, Vitest and left nav layout

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: API 型別、client、query hooks、MSW 測試基礎

**Files:**
- Create: `src/api/schema.d.ts`（由指令產生）, `src/api/client.ts`, `src/features/valuation/queries.ts`, `src/test/server.ts`, `src/test/fixtures.ts`, `src/features/valuation/queries.test.tsx`
- Modify: `src/test/setup.ts`

**Interfaces:**
- Produces：
  - **`src/api/client.ts`**
    - `API_BASE_URL: string`
    - `api`：用 `createClient<paths>` 建立
  - **`src/features/valuation/queries.ts`**
    - `ApiError`（繼承 Error）
    - `Valuation = components["schemas"]["PlayerValuation"]`
    - `ValuationList`
    - `PlayerDetail`
    - `useValuations()`：回傳 TanStack Query 的 `ValuationList`
    - `usePlayerDetail(playerId: string | null, season: number | undefined)`：只有 `playerId` 與 `season` 都有值時才會發出請求
  - **`src/test/fixtures.ts`**：`VALUATIONS: ValuationList`（3 位球員）、`DETAILS: Record<string, PlayerDetail>`
  - **`src/test/server.ts`**
    - `server`：MSW `setupServer`，預設 handlers 回傳 fixtures
    - `API = "http://api.test"`

- [ ] **Step 1: 產生型別**

先在另一個 shell 啟動 API：

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-api && venv/bin/uvicorn nba_fantasy_api.main:app --host 127.0.0.1 --port 58000
```

再產生型別：

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web && pnpm gen:api
grep -n "PlayerValuation\|ValuationList\|PlayerDetail\|\"/api/valuations/{player_id}\"" src/api/schema.d.ts | head
```

Expected：`schema.d.ts` 含上述 schema 名稱與四個路徑。完成後停掉 API。

- [ ] **Step 2: 測試基礎設施**

`src/test/fixtures.ts`：

```ts
import type { PlayerDetail, ValuationList } from "@/features/valuation/queries";

const zero = { fg_pct: 0, ft_pct: 0, tpm: 0, tp_pct: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, dd: 0 };

export const VALUATIONS: ValuationList = {
  meta: {
    season: 2027, method: "g", params_hash: "c9f533b1e8bf8c28", generated_at: "2026-10-03T07:17:56Z",
    player_count: 3, paid_count: 2, available_seasons: [2027],
  },
  players: [
    { rank: 1, player_id: "jok", name: "Nikola Jokić", team: "DEN", position: "C", dollars: 83.8, total: 10.7,
      categories: { ...zero, reb: 2.1, dd: 3.3, tov: -1.4 }, minutes: 34.6, games: 70.1, adjusted: false },
    { rank: 2, player_id: "guard", name: "Guard Guy", team: "BOS", position: "G", dollars: 20.4, total: 3.0,
      categories: { ...zero, tpm: 1.5 }, minutes: 30.0, games: 75.0, adjusted: true },
    { rank: 3, player_id: "fa", name: "Free Agent", team: null, position: null, dollars: 0, total: -1.0,
      categories: zero, minutes: 10.0, games: 20.0, adjusted: false },
  ],
};

export const DETAILS: Record<string, PlayerDetail> = {
  jok: {
    valuation: VALUATIONS.players[0],
    projection: { minutes: 34.6, games: 70.1, adjusted: false, per_game: {
      pts: 27.1, reb: 12.4, ast: 9.8, stl: 1.4, blk: 0.8, tov: 3.1, tpm: 1.2,
      fgm: 10.6, fga: 18.2, fg_pct: 10.6 / 18.2, ftm: 4.7, fta: 5.6, ft_pct: 4.7 / 5.6,
      tpa: 3.3, tp_pct: 1.2 / 3.3, dd_rate: 0.81 } },
  },
  guard: {
    valuation: VALUATIONS.players[1],
    projection: { minutes: 30.0, games: 75.0, adjusted: true, per_game: {
      pts: 18.0, reb: 3.0, ast: 6.0, stl: 1.0, blk: 0.2, tov: 2.0, tpm: 2.5,
      fgm: 6.0, fga: 14.0, fg_pct: 6 / 14, ftm: 0, fta: 0, ft_pct: null,
      tpa: 6.5, tp_pct: 2.5 / 6.5, dd_rate: 0.05 } },
  },
};
```

`src/test/server.ts`：

```ts
import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { DETAILS, VALUATIONS } from "./fixtures";

export const API = "http://api.test";

export const server = setupServer(
  http.get(`${API}/api/valuations`, () => HttpResponse.json(VALUATIONS)),
  http.get(`${API}/api/valuations/:playerId`, ({ params }) => {
    const detail = DETAILS[params.playerId as string];
    return detail
      ? HttpResponse.json(detail)
      : HttpResponse.json({ detail: `player ${params.playerId} has no valuation for season 2027` }, { status: 404 });
  }),
);
```

`src/test/setup.ts`（完整內容）：

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
```

- [ ] **Step 3: 寫失敗的測試 `src/features/valuation/queries.test.tsx`**

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw/http";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { API, server } from "@/test/server";
import { usePlayerDetail, useValuations } from "./queries";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("queries", () => {
  it("loads valuations", async () => {
    const { result } = renderHook(() => useValuations(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.players).toHaveLength(3);
  });

  it("surfaces the API detail message on 404", async () => {
    server.use(http.get(`${API}/api/valuations`, () =>
      HttpResponse.json({ detail: "season 2028 has no valuations; run nba-analysis value --season 2028" }, { status: 404 })));
    const { result } = renderHook(() => useValuations(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("season 2028 has no valuations; run nba-analysis value --season 2028");
  });

  it("reports a connection message when the API is unreachable", async () => {
    server.use(http.get(`${API}/api/valuations`, () => HttpResponse.error()));
    const { result } = renderHook(() => useValuations(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(`無法連線到 API（${API}）`);
  });

  it("does not fetch a detail without a player", () => {
    const { result } = renderHook(() => usePlayerDetail(null, 2027), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("loads a player detail", async () => {
    const { result } = renderHook(() => usePlayerDetail("jok", 2027), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.projection.per_game.pts).toBe(27.1);
  });
});
```

- [ ] **Step 4: 執行測試確認失敗**

Run: `pnpm test`
Expected: FAIL，找不到 `./queries`。

- [ ] **Step 5: 實作**

`src/api/client.ts`：

```ts
import createClient from "openapi-fetch";
import type { paths } from "./schema";

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL;
export const api = createClient<paths>({ baseUrl: API_BASE_URL });
```

`src/features/valuation/queries.ts`：

```ts
import { useQuery } from "@tanstack/react-query";
import { API_BASE_URL, api } from "@/api/client";
import type { components } from "@/api/schema";

export type ValuationList = components["schemas"]["ValuationList"];
export type Valuation = components["schemas"]["PlayerValuation"];
export type PlayerDetail = components["schemas"]["PlayerDetail"];

export class ApiError extends Error {}

async function unwrap<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await request;
  } catch {
    throw new ApiError(`無法連線到 API（${API_BASE_URL}）`);
  }
  if (result.data === undefined) {
    const detail = (result.error as { detail?: unknown } | undefined)?.detail;
    throw new ApiError(typeof detail === "string" ? detail : `API 錯誤（HTTP ${result.response.status}）`);
  }
  return result.data;
}

export function useValuations() {
  return useQuery<ValuationList, ApiError>({
    queryKey: ["valuations"],
    queryFn: () => unwrap(api.GET("/api/valuations")),
  });
}

export function usePlayerDetail(playerId: string | null, season: number | undefined) {
  return useQuery<PlayerDetail, ApiError>({
    queryKey: ["valuation", season, playerId],
    queryFn: () =>
      unwrap(api.GET("/api/valuations/{player_id}", { params: { path: { player_id: playerId! }, query: { season } } })),
    enabled: playerId !== null && season !== undefined,
  });
}
```

- [ ] **Step 6: 執行測試與 build**

Run: `pnpm test`，然後跑 `pnpm build`
Expected: 6 passed（1 ＋ 5）；build 成功。

- [ ] **Step 7: Commit**

```bash
git add src/api src/features/valuation/queries.ts src/features/valuation/queries.test.tsx src/test
git commit -m "feat: add generated API types, client and valuation query hooks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: 篩選與格式化（純函式）

**Files:**
- Create: `src/features/valuation/filters.ts`, `src/features/valuation/format.ts`, `src/features/valuation/filters.test.ts`, `src/features/valuation/format.test.ts`

**Interfaces:**
- Produces：
  - **`src/features/valuation/filters.ts`**
    - `type PositionFilter = "ALL" | "G" | "F" | "C"`
    - `interface Filters { position: PositionFilter; query: string; paidOnly: boolean }`
    - `DEFAULT_FILTERS`
    - `normalizeName(s: string): string`
    - `applyFilters<T extends { name?: string | null; position?: string | null; dollars: number }>(rows: T[], f: Filters): T[]`
  - **`src/features/valuation/format.ts`**
    - `seasonLabel(season: number): string`：2027 → `"2026-27"`
    - `methodLabel(method: "g" | "z"): string`
    - `formatDollars(d: number): string`
    - `formatScore(s: number): string`
    - `formatPct(p: number | null): string`
    - `formatStat(v: number): string`
    - `scoreBackground(s: number): string`
    - `CATEGORY_LABELS: readonly [key, label][]`：11 類，依 spec 的順序

- [ ] **Step 1: 寫失敗的測試**

`src/features/valuation/filters.test.ts`：

```ts
import { describe, expect, it } from "vitest";
import { applyFilters, DEFAULT_FILTERS, normalizeName } from "./filters";

const rows = [
  { name: "Nikola Jokić", position: "C", dollars: 83 },
  { name: "Luka Dončić", position: "G", dollars: 44 },
  { name: "Bench Forward", position: "F", dollars: 0 },
  { name: null, position: null, dollars: 0 },
];

describe("filters", () => {
  it("normalizeName strips diacritics and lowercases", () => {
    expect(normalizeName("Jokić")).toBe("jokic");
    expect(normalizeName("Valančiūnas")).toBe("valanciunas");
  });

  it("default filters keep everything", () => {
    expect(applyFilters(rows, DEFAULT_FILTERS)).toHaveLength(4);
  });

  it("filters by position group", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, position: "C" }).map((r) => r.name)).toEqual(["Nikola Jokić"]);
  });

  it("searches names without accents", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, query: " doncic " }).map((r) => r.name)).toEqual(["Luka Dončić"]);
  });

  it("paidOnly keeps players worth at least $1", () => {
    expect(applyFilters(rows, { ...DEFAULT_FILTERS, paidOnly: true })).toHaveLength(2);
  });

  it("combines all filters", () => {
    expect(applyFilters(rows, { position: "F", query: "bench", paidOnly: true })).toEqual([]);
  });
});
```

`src/features/valuation/format.test.ts`：

```ts
import { describe, expect, it } from "vitest";
import {
  CATEGORY_LABELS, formatDollars, formatPct, formatScore, formatStat, methodLabel, scoreBackground, seasonLabel,
} from "./format";

describe("format", () => {
  it("labels seasons and methods", () => {
    expect(seasonLabel(2027)).toBe("2026-27");
    expect(seasonLabel(2030)).toBe("2029-30");
    expect(methodLabel("g")).toBe("G-score");
    expect(methodLabel("z")).toBe("Z-score");
  });

  it("formats numbers", () => {
    expect(formatDollars(83.6)).toBe("$84");
    expect(formatDollars(0)).toBe("$0");
    expect(formatScore(-1.444)).toBe("-1.44");
    expect(formatStat(27.06)).toBe("27.1");
    expect(formatPct(0.5823)).toBe("58.2%");
    expect(formatPct(null)).toBe("—");
  });

  it("colors scores by sign and caps intensity at ±3", () => {
    expect(scoreBackground(3)).toBe(scoreBackground(7));
    expect(scoreBackground(-3)).toBe(scoreBackground(-9));
    expect(scoreBackground(1.5)).toBe("rgba(22, 163, 74, 0.3)");
    expect(scoreBackground(-1.5)).toBe("rgba(220, 38, 38, 0.3)");
    expect(scoreBackground(0)).toBe("transparent");
  });

  it("lists the 11 categories in spec order", () => {
    expect(CATEGORY_LABELS.map(([, label]) => label)).toEqual(
      ["FG%", "FT%", "3PTM", "3P%", "PTS", "REB", "AST", "ST", "BLK", "TO", "DD"]);
  });
});
```

- [ ] **Step 2: 執行測試確認失敗**

Run: `pnpm test`
Expected: FAIL，找不到 `./filters` 和 `./format`。

- [ ] **Step 3: 實作**

`src/features/valuation/filters.ts`：

```ts
export type PositionFilter = "ALL" | "G" | "F" | "C";

export interface Filters {
  position: PositionFilter;
  query: string;
  paidOnly: boolean;
}

export const DEFAULT_FILTERS: Filters = { position: "ALL", query: "", paidOnly: false };

export function normalizeName(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function applyFilters<T extends { name?: string | null; position?: string | null; dollars: number }>(
  rows: T[],
  f: Filters,
): T[] {
  const query = normalizeName(f.query.trim());
  return rows.filter(
    (r) =>
      (f.position === "ALL" || (r.position ?? "").startsWith(f.position)) &&
      (!f.paidOnly || r.dollars >= 1) &&
      (query === "" || normalizeName(r.name ?? "").includes(query)),
  );
}
```

`src/features/valuation/format.ts`：

```ts
export const CATEGORY_LABELS = [
  ["fg_pct", "FG%"], ["ft_pct", "FT%"], ["tpm", "3PTM"], ["tp_pct", "3P%"], ["pts", "PTS"], ["reb", "REB"],
  ["ast", "AST"], ["stl", "ST"], ["blk", "BLK"], ["tov", "TO"], ["dd", "DD"],
] as const;

export type CategoryKey = (typeof CATEGORY_LABELS)[number][0];

export function seasonLabel(season: number): string {
  return `${season - 1}-${String(season).slice(-2)}`;
}

export function methodLabel(method: "g" | "z"): string {
  return method === "g" ? "G-score" : "Z-score";
}

export const formatDollars = (d: number) => `$${Math.round(d)}`;
export const formatScore = (s: number) => s.toFixed(2);
export const formatStat = (v: number) => v.toFixed(1);
export const formatPct = (p: number | null) => (p === null ? "—" : `${(p * 100).toFixed(1)}%`);

const SCORE_CAP = 3;
const MAX_ALPHA = 0.6;

export function scoreBackground(s: number): string {
  if (s === 0) return "transparent";
  const alpha = Math.round((Math.min(Math.abs(s), SCORE_CAP) / SCORE_CAP) * MAX_ALPHA * 100) / 100;
  return s > 0 ? `rgba(22, 163, 74, ${alpha})` : `rgba(220, 38, 38, ${alpha})`;
}
```

- [ ] **Step 4: 執行測試確認通過**

Run: `pnpm test`
Expected: 16 passed（6 ＋ 6 ＋ 4）。

- [ ] **Step 5: Commit**

```bash
git add src/features/valuation/filters.ts src/features/valuation/format.ts src/features/valuation/filters.test.ts src/features/valuation/format.test.ts
git commit -m "feat: add valuation filters and formatting helpers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: 估值頁（頁首、篩選列、表格、狀態）

**Files:**
- Create: `src/features/valuation/MetaBar.tsx`, `src/features/valuation/FilterBar.tsx`, `src/features/valuation/ValuationTable.tsx`, `src/features/valuation/ValuationPage.test.tsx`
- Modify: `src/features/valuation/ValuationPage.tsx`（取代 Task 1 的佔位頁）

**Interfaces:**
- Consumes：Task 2 的 `useValuations`、`Valuation`；Task 3 的 filters 與 format
- Produces：
  - `MetaBar({ meta })`
  - `FilterBar({ value, onChange })`
  - `ValuationTable({ rows, selectedId, onSelect })`
  - `ValuationPage`：其中 `selectedId` 與 `PlayerDrawer` 的接線由 Task 5 完成，本 Task 先保留 `selectedId` 狀態

- [ ] **Step 1: 寫失敗的測試 `src/features/valuation/ValuationPage.test.tsx`**

```tsx
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import { renderAt } from "@/test/render";
import { API, server } from "@/test/server";

const bodyNames = () =>
  within(screen.getByTestId("valuation-body")).getAllByRole("row").map((r) => within(r).getAllByRole("cell")[1].textContent);

describe("ValuationPage", () => {
  it("shows the meta bar and rows sorted by dollars", async () => {
    renderAt("/valuations");
    expect(await screen.findByText(/2026-27/)).toBeInTheDocument();
    expect(screen.getByText(/G-score/)).toBeInTheDocument();
    expect(screen.getByText(/2 人 ≥ \$1 · 共 3 人/)).toBeInTheDocument();
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy", "Free Agent"]);
    expect(screen.getByRole("columnheader", { name: /金額/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("null team shows dash", async () => {
    renderAt("/valuations");
    const row = (await screen.findByText("Free Agent")).closest("tr")!;
    expect(within(row).getAllByText("—").length).toBeGreaterThanOrEqual(2);
  });

  it("sorts by a clicked column", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    const header = screen.getByRole("columnheader", { name: /總分/ });
    await user.click(within(header).getByRole("button"));
    if (header.getAttribute("aria-sort") !== "ascending") await user.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(bodyNames()[0]).toBe("Free Agent");
  });

  it("filters by position", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("button", { name: "C" }));
    expect(bodyNames()).toEqual(["Nikola Jokić"]);
  });

  it("search ignores accents", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.type(screen.getByRole("searchbox", { name: "搜尋球員" }), "jokic");
    expect(bodyNames()).toEqual(["Nikola Jokić"]);
  });

  it("paid-only hides $0 players", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("checkbox", { name: "只顯示 ≥ $1" }));
    expect(bodyNames()).toEqual(["Nikola Jokić", "Guard Guy"]);
  });

  it("combined filters with no match show empty message", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await screen.findByText("Nikola Jokić");
    await user.click(screen.getByRole("button", { name: "F" }));
    expect(screen.getByText("沒有符合的球員")).toBeInTheDocument();
    expect(screen.queryByTestId("valuation-body")).not.toBeInTheDocument();
  });

  it("shows API detail on 404", async () => {
    server.use(http.get(`${API}/api/valuations`, () =>
      HttpResponse.json({ detail: "no valuations found; run nba-analysis value --season <season>" }, { status: 404 })));
    renderAt("/valuations");
    expect(await screen.findByRole("alert")).toHaveTextContent("no valuations found; run nba-analysis value --season <season>");
  });

  it("shows connection message when API is down", async () => {
    server.use(http.get(`${API}/api/valuations`, () => HttpResponse.error()));
    renderAt("/valuations");
    expect(await screen.findByRole("alert")).toHaveTextContent(`無法連線到 API（${API}）`);
  });
});
```

- [ ] **Step 2: 執行測試確認失敗**

Run: `pnpm test`
Expected: FAIL，因為頁面只有佔位標題。

- [ ] **Step 3: 實作元件**

`src/features/valuation/MetaBar.tsx`：

```tsx
import { methodLabel, seasonLabel } from "./format";
import type { ValuationList } from "./queries";

export function MetaBar({ meta }: { meta: ValuationList["meta"] }) {
  return (
    <p className="text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">{seasonLabel(meta.season)} 季</span>
      {" · "}方法 {methodLabel(meta.method)}
      {" · "}產出 {new Date(meta.generated_at).toLocaleString()}
      {" · "}<code>{meta.params_hash}</code>
      {" · "}{meta.paid_count} 人 ≥ $1 · 共 {meta.player_count} 人
    </p>
  );
}
```

`src/features/valuation/FilterBar.tsx`：

```tsx
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { Filters, PositionFilter } from "./filters";

const POSITIONS: { value: PositionFilter; label: string }[] = [
  { value: "ALL", label: "全部" }, { value: "G", label: "G" }, { value: "F", label: "F" }, { value: "C", label: "C" },
];

export function FilterBar({ value, onChange }: { value: Filters; onChange: (f: Filters) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex gap-1" role="group" aria-label="位置">
        {POSITIONS.map((p) => (
          <Button
            key={p.value}
            size="sm"
            variant={value.position === p.value ? "default" : "outline"}
            aria-pressed={value.position === p.value}
            onClick={() => onChange({ ...value, position: p.value })}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <Input
        type="search"
        aria-label="搜尋球員"
        placeholder="搜尋球員"
        className="w-56"
        value={value.query}
        onChange={(e) => onChange({ ...value, query: e.target.value })}
      />
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={value.paidOnly}
          onCheckedChange={(checked) => onChange({ ...value, paidOnly: checked === true })}
          aria-label="只顯示 ≥ $1"
        />
        只顯示 ≥ $1
      </label>
    </div>
  );
}
```

`src/features/valuation/ValuationTable.tsx`。這裡使用 TanStack Table v9 的 `useTable`、`tableFeatures`、`rowSortingFeature`、`createSortedRowModel`。如果實際 API 與下列寫法不同，以 `node_modules/@tanstack/react-table/skills/getting-started/SKILL.md` 與 `table-state/SKILL.md` 為準，例如初始排序狀態的寫法。

```tsx
import {
  createColumnHelper, createSortedRowModel, rowSortingFeature, tableFeatures, useTable,
} from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { CATEGORY_LABELS, formatDollars, formatScore, formatStat, scoreBackground } from "./format";
import type { Valuation } from "./queries";

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() });
const helper = createColumnHelper<typeof features, Valuation>();

const scoreCell = (value: number) => (
  <span className="block px-2 py-1 tabular-nums" style={{ backgroundColor: scoreBackground(value) }}>
    {formatScore(value)}
  </span>
);

const columns = helper.columns([
  helper.accessor("rank", { header: "排名" }),
  helper.accessor((r) => r.name ?? r.player_id, { id: "name", header: "球員" }),
  helper.accessor((r) => r.team ?? "", { id: "team", header: "隊", cell: (c) => c.getValue() || "—" }),
  helper.accessor((r) => r.position ?? "", { id: "position", header: "位置", cell: (c) => c.getValue() || "—" }),
  helper.accessor("dollars", { header: "金額", cell: (c) => formatDollars(c.getValue()) }),
  helper.accessor("total", { header: "總分", cell: (c) => formatScore(c.getValue()) }),
  ...CATEGORY_LABELS.map(([key, label]) =>
    helper.accessor((r) => r.categories[key], { id: key, header: label, cell: (c) => scoreCell(c.getValue()) }),
  ),
  helper.accessor((r) => r.minutes ?? 0, {
    id: "minutes",
    header: "分鐘",
    cell: (c) => (
      <span title={c.row.original.adjusted ? "已人工調整" : undefined}>
        {formatStat(c.getValue())}
        {c.row.original.adjusted ? " ✎" : ""}
      </span>
    ),
  }),
  helper.accessor((r) => r.games ?? 0, { id: "games", header: "場數", cell: (c) => Math.round(c.getValue()) }),
]);

const ARIA_SORT = { asc: "ascending", desc: "descending" } as const;

export function ValuationTable({ rows, selectedId, onSelect }: {
  rows: Valuation[];
  selectedId: string | null;
  onSelect: (playerId: string) => void;
}) {
  const table = useTable({
    features,
    columns,
    data: rows,
    initialState: { sorting: [{ id: "dollars", desc: true }] },
  });

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              return (
                <th
                  key={header.id}
                  aria-sort={sorted ? ARIA_SORT[sorted] : "none"}
                  className="sticky top-0 z-10 whitespace-nowrap border-b bg-background px-2 py-2 text-left font-medium"
                >
                  <button type="button" className="flex items-center gap-1" onClick={header.column.getToggleSortingHandler()}>
                    <table.FlexRender header={header} />
                    <span aria-hidden>{sorted === "asc" ? "▲" : sorted === "desc" ? "▼" : ""}</span>
                  </button>
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody data-testid="valuation-body">
        {table.getRowModel().rows.map((row) => (
          <tr
            key={row.id}
            onClick={() => onSelect(row.original.player_id)}
            className={cn(
              "cursor-pointer border-b hover:bg-muted/60",
              row.original.dollars < 1 && "opacity-50",
              row.original.player_id === selectedId && "bg-muted",
            )}
          >
            {row.getAllCells().map((cell) => (
              <td key={cell.id} className="whitespace-nowrap px-2 py-1 tabular-nums">
                <table.FlexRender cell={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

`src/features/valuation/ValuationPage.tsx`（完整內容）：

```tsx
import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterBar } from "./FilterBar";
import { applyFilters, DEFAULT_FILTERS } from "./filters";
import { MetaBar } from "./MetaBar";
import { type Valuation, useValuations } from "./queries";
import { ValuationTable } from "./ValuationTable";

const EMPTY: Valuation[] = [];

export function ValuationPage() {
  const { data, error, isPending } = useValuations();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const rows = useMemo(() => (data ? applyFilters(data.players, filters) : EMPTY), [data, filters]);

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <h1 className="text-lg font-semibold">球員估值</h1>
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
              <div className="space-y-2 p-3" aria-label="載入中">
                {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-6 w-full" />)}
              </div>
            ) : rows.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">沒有符合的球員</p>
            ) : (
              <ValuationTable rows={rows} selectedId={selectedId} onSelect={setSelectedId} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 4: 執行測試與 build**

Run: `pnpm test`，然後跑 `pnpm build`
Expected: 全部通過（16 ＋ 9 = 25）；build 成功；測試輸出沒有 act warning。

如果 TanStack Table v9 對 `initialState` 或排序 handler 的寫法不同，依套件內附的 SKILL.md 調整，但測試的斷言不能改。

- [ ] **Step 5: Commit**

```bash
git add src/features/valuation
git commit -m "feat: add valuation page with meta bar, filters and sortable table

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: 詳細面板

**Files:**
- Create: `src/features/valuation/PlayerDrawer.tsx`, `src/features/valuation/PlayerDrawer.test.tsx`
- Modify: `src/features/valuation/ValuationPage.tsx`

**Interfaces:**
- Consumes：`usePlayerDetail`、format helpers、shadcn `Sheet`
- Produces：`PlayerDrawer({ playerId, season, onClose })`，掛在 `ValuationPage` 上

- [ ] **Step 1: 寫失敗的測試 `src/features/valuation/PlayerDrawer.test.tsx`**

```tsx
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderAt } from "@/test/render";

async function openPlayer(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByText(name));
  return screen.findByRole("dialog");
}

describe("PlayerDrawer", () => {
  it("shows the projected per-game stats", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Nikola Jokić");
    expect(within(dialog).getByRole("heading", { name: /Nikola Jokić/ })).toBeInTheDocument();
    expect(await within(dialog).findByText("27.1")).toBeInTheDocument();
    expect(within(dialog).getByText("10.6 / 18.2")).toBeInTheDocument();
    expect(within(dialog).getByText("58.2%")).toBeInTheDocument();
    expect(within(dialog).getByText("81.0%")).toBeInTheDocument();
  });

  it("null pct shows dash", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Guard Guy");
    const ftRow = (await within(dialog).findByText("FT")).closest("tr")!;
    expect(within(ftRow).getByText("—")).toBeInTheDocument();
    expect(within(dialog).getByText(/已人工調整/)).toBeInTheDocument();
  });

  it("clicking another row switches the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await openPlayer(user, "Nikola Jokić");
    await user.click(screen.getAllByText("Guard Guy")[0]);
    await waitFor(() =>
      expect(within(screen.getByRole("dialog")).getByRole("heading", { name: /Guard Guy/ })).toBeInTheDocument());
  });

  it("escape closes the drawer", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    await openPlayer(user, "Nikola Jokić");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("shows the API message when the player has no valuation", async () => {
    const user = userEvent.setup();
    renderAt("/valuations");
    const dialog = await openPlayer(user, "Free Agent");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("player fa has no valuation for season 2027");
  });
});
```

- [ ] **Step 2: 執行測試確認失敗**

Run: `pnpm test`
Expected: FAIL，找不到 dialog。

- [ ] **Step 3: 實作**

`src/features/valuation/PlayerDrawer.tsx`：

```tsx
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_LABELS, formatDollars, formatPct, formatScore, formatStat, scoreBackground } from "./format";
import { usePlayerDetail } from "./queries";

export function PlayerDrawer({ playerId, season, onClose }: {
  playerId: string | null;
  season: number | undefined;
  onClose: () => void;
}) {
  const { data, error, isPending } = usePlayerDetail(playerId, season);

  return (
    <Sheet open={playerId !== null} onOpenChange={(open) => !open && onClose()} modal={false}>
      <SheetContent className="w-[420px] overflow-y-auto sm:max-w-[420px]" onInteractOutside={(e) => e.preventDefault()}>
        {error ? (
          <>
            <SheetHeader><SheetTitle>球員詳細</SheetTitle></SheetHeader>
            <div role="alert" className="m-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
              {error.message}
            </div>
          </>
        ) : isPending || !data ? (
          <div className="space-y-3 p-4" aria-label="載入中">
            <SheetHeader><SheetTitle>載入中</SheetTitle></SheetHeader>
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}
          </div>
        ) : (
          <Detail detail={data} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Detail({ detail }: { detail: NonNullable<ReturnType<typeof usePlayerDetail>["data"]> }) {
  const { valuation: v, projection: p } = detail;
  const g = p.per_game;
  const counting: [string, number][] = [
    ["PTS", g.pts], ["REB", g.reb], ["AST", g.ast], ["ST", g.stl], ["BLK", g.blk], ["TO", g.tov], ["3PTM", g.tpm],
  ];
  const shooting: [string, number, number, number | null][] = [
    ["FG", g.fgm, g.fga, g.fg_pct], ["FT", g.ftm, g.fta, g.ft_pct], ["3P", g.tpm, g.tpa, g.tp_pct],
  ];

  return (
    <div className="space-y-5 p-4 text-sm">
      <SheetHeader className="p-0">
        <SheetTitle>{v.name ?? v.player_id}</SheetTitle>
        <SheetDescription>
          {v.team ?? "—"} · {v.position ?? "—"} · 排名 {v.rank} · {formatDollars(v.dollars)}
        </SheetDescription>
      </SheetHeader>

      <section>
        <h3 className="mb-1 font-medium">預測</h3>
        <p>
          每場 {formatStat(p.minutes)} 分鐘 · {Math.round(p.games)} 場
          {p.adjusted ? "（已人工調整）" : ""}
        </p>
      </section>

      <section>
        <h3 className="mb-1 font-medium">每場數據</h3>
        <dl className="grid grid-cols-4 gap-x-3 gap-y-1">
          {counting.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{formatStat(value)}</dd>
            </div>
          ))}
          <div>
            <dt className="text-muted-foreground">DD 機率</dt>
            <dd className="tabular-nums">{formatPct(g.dd_rate)}</dd>
          </div>
        </dl>
        <table className="mt-3 w-full">
          <thead>
            <tr className="text-muted-foreground"><th className="text-left font-normal">命中</th><th className="text-left font-normal">投進 / 出手</th><th className="text-left font-normal">命中率</th></tr>
          </thead>
          <tbody>
            {shooting.map(([label, made, attempts, pct]) => (
              <tr key={label}>
                <td>{label}</td>
                <td className="tabular-nums">{`${formatStat(made)} / ${formatStat(attempts)}`}</td>
                <td className="tabular-nums">{formatPct(pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h3 className="mb-1 font-medium">11 類分數（總分 {formatScore(v.total)}）</h3>
        <dl className="grid grid-cols-4 gap-1">
          {CATEGORY_LABELS.map(([key, label]) => (
            <div key={key} className="rounded px-2 py-1" style={{ backgroundColor: scoreBackground(v.categories[key]) }}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{formatScore(v.categories[key])}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
```

`ValuationPage.tsx`：
- 加入 `import { PlayerDrawer } from "./PlayerDrawer";`
- 在最外層 `<div>` 的結尾（`</div>` 之前）加入：

```tsx
      <PlayerDrawer playerId={selectedId} season={data?.meta.season} onClose={() => setSelectedId(null)} />
```

- [ ] **Step 4: 執行測試與 build**

Run: `pnpm test`，然後跑 `pnpm build`
Expected: 全部通過（25 ＋ 5 = 30）；build 成功；沒有 act warning，也沒有 Radix 的 `DialogContent requires a DialogTitle` 等 console error。

注意 shadcn Sheet 是 Radix Dialog：
- `modal={false}` 加上 `onInteractOutside` 的 `preventDefault`，讓面板開著時仍能點表格切換球員。
- 如果測試裡 Radix 的 portal 或動畫導致 `queryByRole("dialog")` 時機不穩，用 `waitFor` 處理，不要拿掉斷言。

- [ ] **Step 5: Commit**

```bash
git add src/features/valuation
git commit -m "feat: add player detail drawer with projected per-game stats

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: 實際串接驗收

**Files:**
- 一般情況不改 code；若驗收時發現問題，修正後一併 commit

- [ ] **Step 1: 啟動兩個服務**

在背景啟動：

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-api && venv/bin/uvicorn nba_fantasy_api.main:app --host 127.0.0.1 --port 58000
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web && pnpm dev
```

- [ ] **Step 2: 檢查**

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:55173/
curl -s -H 'Origin: http://127.0.0.1:55173' -I http://127.0.0.1:58000/api/valuations | grep -i access-control-allow-origin
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web && pnpm gen:api && git diff --stat src/api/schema.d.ts
```

Expected：
- 前端回 `200`。
- CORS 標頭為 `http://127.0.0.1:55173`。
- `schema.d.ts` 沒有差異，代表型別與目前的 API 一致。

如果有 Chrome 瀏覽器工具可用，打開 `http://127.0.0.1:55173/` 截圖，確認以下五點，並把截圖附進報告：
1. 表格第一列是 Jokić、DEN。
2. 共 496 列。
3. 點欄位可以排序。
4. 篩選 C 之後只剩中鋒。
5. 點擊列會出現詳細面板。

沒有瀏覽器工具的話，在報告中寫明「未做視覺檢查」。

- [ ] **Step 3: 最終測試**

Run: `pnpm test && pnpm build`
Expected: 30 passed；build 成功。

驗收完要停掉兩個服務。
