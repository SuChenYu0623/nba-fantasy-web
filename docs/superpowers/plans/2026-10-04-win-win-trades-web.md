# 雙贏交易（網頁）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交易建議頁（`/moves`）的交易區改為「雙贏」與「接近等值（≤ +$5）」兩個分頁，兩張表在「ΔE」後新增「對方 ΔE」欄。

**Architecture:**
- 型別：由 API repo `main` 的 FastAPI app 物件直接匯出 OpenAPI（不啟動 API、不連資料庫），再用 `openapi-typescript` 重新產生 `src/api/schema.d.ts`（同前一份 plan 的作法）。
- 只改 `src/features/moves/TradesSection.tsx`（分頁、欄位、空狀態）與測試資料／測試／文件，不新增檔案。`formatDelta` 原樣重用來格式化對方 ΔE，`format.ts` 不動。
- 重新產生型別後，`Moves["trades"]` 沒有 `main`、`TradeMove` 多了必有的 `opp_delta`，`TradesSection.tsx` 與 `fixtures.ts` 立即編譯失敗，所以全部放在同一個 task，`pnpm build` 才會通過。
- 網頁不判斷哪筆交易算雙贏，也不去重：兩張表照 API 順序顯示，同一筆交易可同時在兩邊（spec §3.2）。

**Tech Stack:** pnpm、Vite 8、React 19、TypeScript、TanStack Query 5、shadcn/ui（Tabs）＋ Tailwind 4、openapi-fetch、openapi-typescript、Vitest 5、React Testing Library、user-event、MSW 3（全部已安裝，不新增套件）

**Spec:**
- 主要依據（binding）：`/Users/admin/Desktop/workRepo2/nba-fantasy-analysis/docs/superpowers/specs/2026-10-04-win-win-trades-design.md`，只實作 §5（網頁）與 §6 的「網頁」列。它修訂本 repo `docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` §5.2 的交易表。
- API 回應形狀以 API plan 為準：`/Users/admin/Desktop/workRepo2/nba-fantasy-api/docs/superpowers/plans/2026-10-04-win-win-trades-api.md`。
- 前一份計畫（風格與型別產生方式）：本 repo `docs/superpowers/plans/2026-10-04-matchup-win-probability-web.md`。

API 回應形狀（與前一版相比）：
- `Moves.trades`：`{main, near_even}` 改為 `{win_win: TradeMove[], near_even: TradeMove[]}`。
- `TradeMove` 新增 `opp_delta: number | null`（對方的 ΔE，必有鍵，值可為 null）；其餘欄位不變。schema 名稱（`Moves`、`Trades`、`TradeMove`）不變。
- 只有舊 `main` 資料的 run（分析端 migration `0009` 之前）：`win_win` 為 `[]`，`near_even` 的 `opp_delta` 為 `null`；舊 `main` 列 API 不輸出。
- `opp_delta` 原值輸出，`0.0` 就是 `0.0`（不是 null）；`near_even` 的 `opp_delta` 可為負。

### 跨 repo 依賴（必讀）

- 執行順序 analysis → API → web。**本 plan 開始前，API repo 的 `feat/win-win-trades` 必須已 merge 進 `main`**；Task 1 Step 1 檢查 API repo `main` 的 `schemas.py` 已有 `win_win` 與 `opp_delta`，找不到就停下回報 BLOCKED，不可手寫型別。
- 網頁測試全部用 MSW，不需要 API 或資料庫在執行。

### 已決定的模糊點

1. **預設分頁 ＝ 雙贏**（原本預設「全部」，即第一個分頁）。
2. **「對方 ΔE」格式** ＝ `formatDelta`（兩位小數、正數帶 `+`）：`0.15` → `+0.15`、`-0.08` → `-0.08`、`0` → `0.00`、`null` → `—`。`0` 與 null 必須分開（不可用 `opp_delta ? … : "—"`）。
3. **表格標籤（`aria-label`）**：`交易建議（雙贏）`、`交易建議（接近等值）`（取代 `交易建議（全部）`）。
4. **空狀態**：`win_win` 為空顯示「沒有雙贏的交易」；`near_even` 為空維持「沒有建議」。兩者都用同一個 `TradeTable`，由新增的 `empty` 屬性（字串）傳入文案，不另做元件。
5. **舊資料**：只有舊 `main` 的 run，雙贏分頁顯示「沒有雙贏的交易」，接近等值分頁照常顯示（`opp_delta` 全是「—」）。網頁不區分「舊資料」與「真的沒有雙贏」（見「待使用者確認」1）。
6. **死碼**：`trades.main`、分頁值 `"main"`、文字「全部」整段刪。

## Global Constraints

- **環境**
  - repo：`/Users/admin/Desktop/workRepo2/nba-fantasy-web`；所有工作在分支 `feat/win-win-trades`（Task 1 Step 1 由 `main` 建立）。
  - Node 24；套件管理只用 pnpm。
- **前置條件**：API repo `main` 已含 API plan：`schemas.py` 有 `win_win: list[TradeMove]` 與 `opp_delta: float | None`，且 `class Trades` 沒有 `main`。不需要 API 在執行。找不到時停止並回報 BLOCKED。
- **產生的檔案**：`src/api/schema.d.ts` 只能由 `openapi-typescript` 產生，不可手改。
- **依賴**：不新增任何套件（`package.json`、`pnpm-lock.yaml` 不動）。
- **API 位址**：只來自 `import.meta.env.VITE_API_BASE_URL`；程式碼不得寫死任何 URL。
- **介面文字（雙贏 spec §5 原文）**
  - 分頁：「雙贏」與「接近等值（≤ +$5）」，取代「全部」與「接近等值」。
  - 兩張表都在「ΔE」後面新增一欄「對方 ΔE」，格式同 ΔE，例如 `+0.15`；null 顯示「—」。
  - 雙贏分頁沒有資料時，顯示「沒有雙贏的交易」。
  - 其餘不變：欄位順序（對象、給出、收到、補入、丟掉、ΔE、**對方 ΔE**、改善最多、變差最多、金額差）、點球員名字開面板、表格依 API 順序、不提供排序、`接近等值` 空時「沒有建議」。
- **QueryClient**：`retry: false`，既有決策，不改；`useMoves` 不改。
- **品質**
  - 不留死碼；不過度設計：不加抽象層、不新增元件檔。
  - 重用 `formatDelta`、`SimpleTable`／`Td`。
  - `pnpm test` 不可有 React act warning 或 console error。
- **驗證**：task 結束前，`pnpm test`、`pnpm build`、`pnpm lint` 都要通過。
- **Commit 與文件**
  - 改 code 的同一個 commit 內，同步更新因此失真的文件（`README.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` §5.2）。
  - commit message 結尾加執行者 harness 指定的 `Co-Authored-By:` trailer。本 plan 範例寫 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`；subagent 換成自己環境給的那一行。

## Review Focus

1. **舊 run（只有 `main` 列）**：`win_win: []`、`near_even` 的 `opp_delta` 全是 null
   - 預期：雙贏分頁「沒有雙贏的交易」；切到接近等值，表格照常、「對方 ΔE」全是「—」；不可 crash。
   - 測試：`legacy run without win-win trades still shows the near-even table`。
2. **`opp_delta` 剛好為 0**（falsy）
   - 預期：顯示 `0.00`，不是「—」；負值顯示 `-0.08`。
   - 測試：`shows win-win trades with the opponent delta column`（fixture 有 `0` 與負值）。
3. **兩張表都空**（例如全新賽季無合適交易）
   - 預期：雙贏「沒有雙贏的交易」、切到接近等值「沒有建議」；頁面上不出現任何交易表格。
   - 測試：`empty run shows no-suggestion messages`、`empty near-even keeps the original text`。
4. **接近等值有資料、雙贏為空，反之亦然**
   - 預期：預設停在雙贏分頁；空的那一邊只影響自己的分頁內容，另一個分頁可正常切換。
   - 測試：`legacy run without win-win trades still shows the near-even table`；`switches to the near-even tab`。
5. **ΔE 極小的負值**（`-0.004`）
   - 預期：沿用 `formatDelta`，顯示 `0.00`，不是 `-0.00`。
   - 測試：既有 `format.test.ts` 的 `formats signed deltas and dollar differences` 已涵蓋（`formatDelta` 不改），本 plan 不重複。

---

## 檔案結構

| 檔案 | 職責 |
|---|---|
| `src/api/schema.d.ts` | 產生的型別 |
| `src/features/moves/TradesSection.tsx` | 分頁「雙贏」「接近等值（≤ +$5）」、「對方 ΔE」欄、空狀態文案 |
| `src/test/fixtures.ts` | `MOVES.trades` 改 `win_win`／`near_even`，加 `opp_delta` |
| `src/features/moves/MovesPage.test.tsx` | 分頁、欄位、空狀態、舊資料 |
| `README.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` | 同 commit 更新 |

`src/test/server.ts`（handler 回 `MOVES`，形狀由 fixtures 決定）、`queries.ts`、`format.ts`、`format.test.ts`、`MovesPage.tsx`、`WaiverTable.tsx` 不動。

---

### Task 1: 重新產生型別；雙贏與接近等值兩個分頁、「對方 ΔE」欄

**Files:**
- Modify: `src/api/schema.d.ts`（產生）
- Modify: `src/test/fixtures.ts`（`MOVES.trades`）
- Modify: `src/features/moves/TradesSection.tsx`
- Modify: `src/features/moves/MovesPage.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`

**Interfaces:**
- Consumes: API repo `main` 的 `nba_fantasy_api.main.app`；既有 `formatDelta`（`./format`）、`SimpleTable`／`Td`、`PlayerList`／`PlayerName`、`categoryLabel`、`formatDollarDiff`。
- Produces:
  - `components["schemas"]["Trades"]`：`{win_win: TradeMove[], near_even: TradeMove[]}`；`TradeMove.opp_delta: number | null`。
  - `TradesSection({ trades: Moves["trades"], onSelect? })`：簽名不變。
  - fixtures `MOVES.trades`：`win_win` 兩列（rank 1：Rival，`delta: 0.42`、`opp_delta: 0.15`、`dollar_diff: 7.5`，內容同原 `main` 第一列；rank 2：Bench Mob，`delta: 0.2`、`opp_delta: 0`、`dollar_diff: 1.2`）；`near_even` 兩列（rank 1：Bench Mob，`opp_delta: -0.08`，內容同原第一列；rank 2：Rival，`opp_delta: null`）。
  - `MovesPage.test.tsx`：輔助函式 `withTrades(trades: Partial<Moves["trades"]>)`。

- [ ] **Step 1: 建立分支並確認 API 實作已 merge**

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
git switch main
git switch -c feat/win-win-trades
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
git -C "$API_REPO" branch --show-current
git -C "$API_REPO" status --porcelain | wc -l
grep -c -E 'win_win: list\[TradeMove\]|opp_delta: float \| None' "$API_REPO/nba_fantasy_api/schemas.py"
grep -c -E '^    main: list\[TradeMove\]' "$API_REPO/nba_fantasy_api/schemas.py"
```

Expected：第一行 `main`；第二行 `0`；第三行 `2`；第四行 `0`。

任一不符：停止，回報 BLOCKED（「API 雙贏交易 plan 尚未 merge 進 main」或「API repo 不在乾淨的 main」），不要手寫型別。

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

（`.env` 只提供 `load_settings()` 需要的變數；連線池 `open=False`，不會連資料庫；`PYTHONPATH` 讓 repo 內的程式碼優先於 venv 內安裝的版本。產出與 `pnpm gen:api` 對執行中 API 的結果相同。）

驗證：

```bash
grep -c -E 'win_win|opp_delta' src/api/schema.d.ts
git diff --stat
pnpm build
```

Expected：第一行大於等於 2；`git diff --stat` 只有 `src/api/schema.d.ts`（`Trades.main` → `win_win`、`TradeMove` 加 `opp_delta`，若 API 有其他無關變動也會出現，屬正常）；`pnpm build` **FAIL**，型別錯誤只出現在 `src/test/fixtures.ts`（`MOVES.trades` 缺 `win_win`、有多餘的 `main`、列缺 `opp_delta`）與 `src/features/moves/TradesSection.tsx`（`trades.main` 不存在）。若有其他檔案出錯，停下回報（代表 API 改了本 plan 未預期的欄位）。

- [ ] **Step 3: fixtures**

`src/test/fixtures.ts` 的 `MOVES.trades` 整段，

```ts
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
```

替換為：

```ts
  // opp_delta 為對方的 ΔE：正值、剛好 0（不可顯示成 null）、負值（只會出現在接近等值）、null（0009 之前的舊資料）各一列。
  trades: {
    win_win: [
      { rank: 1, team: "Rival", give: [ref("guard", "Guard Guy", "BOS")],
        get: [ref("jok", "Nikola Jokić", "DEN"), ref("999", null, null)],
        fill: null, drop: ref("fa", "Free Agent", null),
        delta: 0.42, opp_delta: 0.15, gain_cat: "ast", loss_cat: "tov", dollar_diff: 7.5 },
      { rank: 2, team: "Bench Mob", give: [ref("fa", "Free Agent", null)], get: [ref("guard", "Guard Guy", "BOS")],
        fill: null, drop: null,
        delta: 0.2, opp_delta: 0, gain_cat: "blk", loss_cat: null, dollar_diff: 1.2 },
    ],
    near_even: [
      { rank: 1, team: "Bench Mob", give: [ref("fa", "Free Agent", null)], get: [ref("guard", "Guard Guy", "BOS")],
        fill: ref("jok", "Nikola Jokić", "DEN"), drop: null,
        delta: 0.05, opp_delta: -0.08, gain_cat: null, loss_cat: null, dollar_diff: 3.2 },
      { rank: 2, team: "Rival", give: [ref("guard", "Guard Guy", "BOS")], get: [ref("fa", "Free Agent", null)],
        fill: null, drop: null,
        delta: 0.03, opp_delta: null, gain_cat: null, loss_cat: null, dollar_diff: -1.4 },
    ],
  },
```

- [ ] **Step 4: 改寫頁面測試（先寫失敗的測試）**

`src/features/moves/MovesPage.test.tsx`：

import 區，`import { MOVES, VALUATIONS } from "@/test/fixtures";` 之前加一行：

```ts
import type { Moves } from "./queries";
```

`withRun` 之後（`const rowTexts` 之前）加入：

```ts
const withTrades = (trades: Partial<Moves["trades"]>) =>
  server.use(http.get(`${API}/api/moves`, () =>
    HttpResponse.json({ ...MOVES, trades: { ...MOVES.trades, ...trades } })));
```

`it("shows trades with player names and unknown ids", …)` 與 `it("switches to the near-even tab", …)` 兩段整段替換為：

```ts
  it("shows win-win trades with the opponent delta column", async () => {
    renderAt("/moves");
    expect(await screen.findByRole("tab", { name: "雙贏" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "接近等值（≤ +$5）" })).toHaveAttribute("aria-selected", "false");
    expect(screen.queryByRole("tab", { name: "全部" })).not.toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "交易建議（雙贏）" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對象", "給出", "收到", "補入", "丟掉", "ΔE", "對方 ΔE", "改善最多", "變差最多", "金額差"]);
    expect(rowTexts(table, 1))
      .toEqual(["Rival", "Guard GuyBOS", "Nikola JokićDEN999", "—", "Free Agent", "+0.42", "+0.15", "AST", "TO", "+$8"]);
    // opp_delta 為 0 顯示 0.00，不是「—」
    expect(rowTexts(table, 2))
      .toEqual(["Bench Mob", "Free Agent", "Guard GuyBOS", "—", "—", "+0.20", "0.00", "BLK", "—", "+$1"]);
    expect(within(table).queryByRole("button", { name: "999" })).not.toBeInTheDocument();
    expect(await within(table).findByRole("button", { name: "Nikola Jokić" })).toBeInTheDocument();
  });

  it("switches to the near-even tab", async () => {
    const user = userEvent.setup();
    renderAt("/moves");
    await screen.findByRole("table", { name: "交易建議（雙贏）" });
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    const table = await screen.findByRole("table", { name: "交易建議（接近等值）" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對象", "給出", "收到", "補入", "丟掉", "ΔE", "對方 ΔE", "改善最多", "變差最多", "金額差"]);
    // 負值照常顯示；null 顯示「—」
    expect(rowTexts(table, 1))
      .toEqual(["Bench Mob", "Free Agent", "Guard GuyBOS", "Nikola JokićDEN", "—", "+0.05", "-0.08", "—", "—", "+$3"]);
    expect(rowTexts(table, 2))
      .toEqual(["Rival", "Guard GuyBOS", "Free Agent", "—", "—", "+0.03", "—", "—", "—", "-$1"]);
    expect(screen.queryByRole("table", { name: "交易建議（雙贏）" })).not.toBeInTheDocument();
  });

  it("legacy run without win-win trades still shows the near-even table", async () => {
    withTrades({
      win_win: [],
      near_even: MOVES.trades.near_even.map((t) => ({ ...t, opp_delta: null })),
    });
    const user = userEvent.setup();
    renderAt("/moves");
    expect(await screen.findByText("沒有雙贏的交易")).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "交易建議（雙贏）" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    const table = await screen.findByRole("table", { name: "交易建議（接近等值）" });
    expect(rowTexts(table, 1).slice(5, 7)).toEqual(["+0.05", "—"]);
    expect(rowTexts(table, 2).slice(5, 7)).toEqual(["+0.03", "—"]);
    expect(screen.queryByText("沒有雙贏的交易")).not.toBeInTheDocument();
  });
```

`it("empty run shows no-suggestion messages", …)` 整段替換為：

```ts
  it("empty run shows no-suggestion messages", async () => {
    server.use(http.get(`${API}/api/moves`, () =>
      HttpResponse.json({ ...MOVES, waiver: [], trades: { win_win: [], near_even: [] }, missing: [] })));
    renderAt("/moves");
    expect(await screen.findByText("沒有雙贏的交易")).toBeInTheDocument();
    expect(screen.getAllByText("沒有建議")).toHaveLength(1); // waiver
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("找不到預測的球員")).not.toBeInTheDocument();
  });

  it("empty near-even keeps the original text", async () => {
    withTrades({ near_even: [] });
    const user = userEvent.setup();
    renderAt("/moves");
    await screen.findByRole("table", { name: "交易建議（雙贏）" });
    await user.click(screen.getByRole("tab", { name: "接近等值（≤ +$5）" }));
    expect(await screen.findByText("沒有建議", { selector: "p" })).toBeInTheDocument();
    expect(screen.queryByText("沒有雙贏的交易")).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "交易建議（接近等值）" })).not.toBeInTheDocument();
  });
```

（`empty near-even` 測試裡 waiver 有資料，所以頁面上唯一的「沒有建議」來自接近等值分頁。）

- [ ] **Step 5: 執行，確認失敗**

Run: `pnpm test src/features/moves/MovesPage.test.tsx`

Expected: FAIL（找不到「雙贏」分頁、表格名稱與欄位不符；`pnpm build` 此時也仍 FAIL）。

- [ ] **Step 6: 實作**

`src/features/moves/TradesSection.tsx` 整檔替換為：

```tsx
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categoryLabel, formatDelta, formatDollarDiff } from "./format";
import { PlayerList, PlayerName } from "./PlayerName";
import type { Moves, TradeMove } from "./queries";
import { SimpleTable, Td } from "./SimpleTable";

const HEADERS = ["對象", "給出", "收到", "補入", "丟掉", "ΔE", "對方 ΔE", "改善最多", "變差最多", "金額差"];

type TradeTableProps = { label: string; rows: TradeMove[]; empty: string; onSelect?: (playerId: string) => void };

function TradeTable({ label, rows, empty, onSelect }: TradeTableProps) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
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
          <Td>{t.opp_delta === null ? "—" : formatDelta(t.opp_delta)}</Td>
          <Td>{categoryLabel(t.gain_cat)}</Td>
          <Td>{categoryLabel(t.loss_cat)}</Td>
          <Td>{formatDollarDiff(t.dollar_diff)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}

export function TradesSection({ trades, onSelect }: { trades: Moves["trades"]; onSelect?: (playerId: string) => void }) {
  return (
    <Tabs defaultValue="win_win">
      <TabsList>
        <TabsTrigger value="win_win">雙贏</TabsTrigger>
        <TabsTrigger value="near_even">接近等值（≤ +$5）</TabsTrigger>
      </TabsList>
      <TabsContent value="win_win">
        <TradeTable label="交易建議（雙贏）" rows={trades.win_win} empty="沒有雙贏的交易" onSelect={onSelect} />
      </TabsContent>
      <TabsContent value="near_even">
        <TradeTable label="交易建議（接近等值）" rows={trades.near_even} empty="沒有建議" onSelect={onSelect} />
      </TabsContent>
    </Tabs>
  );
}
```

- [ ] **Step 7: 執行，確認通過**

Run: `pnpm test src/features/moves`

Expected: PASS。

Run: `grep -rn "trades.main\|交易建議（全部）\|\"main\"" src`

Expected: 沒有輸出。

- [ ] **Step 8: 文件**

`README.md` 頁面表「交易建議」列，

```markdown
| 交易建議 | `/moves` | 最新一次 `nba-analysis moves` 的結果：任一隊（`?team=`，預設我的隊）的戰力、waiver 與交易建議 |
```

替換為：

```markdown
| 交易建議 | `/moves` | 最新一次 `nba-analysis moves` 的結果：任一隊（`?team=`，預設我的隊）的戰力、waiver、雙贏交易與接近等值交易（金額差 ≤ +$5；兩張表都附對方 ΔE） |
```

`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` §5.2：

1. 第 4 點兩行

```markdown
   - 分頁「全部」與「接近等值（≤ +$5）」。
   - 欄位：對象、給出、收到、補入、丟掉、ΔE、改善最多、變差最多、金額差。
```

替換為：

```markdown
   - 分頁「雙贏」與「接近等值（≤ +$5）」（2026-10-04 起取代「全部」與「接近等值」，見 `2026-10-04-win-win-trades-design.md` §5）。
   - 欄位：對象、給出、收到、補入、丟掉、ΔE、對方 ΔE、改善最多、變差最多、金額差。對方 ΔE 格式同 ΔE，null 顯示「—」。
```

2. 「Waiver 或交易分頁沒有資料時顯示「沒有建議」。」替換為：

```markdown
- Waiver 或接近等值分頁沒有資料時顯示「沒有建議」；雙贏分頁沒有資料時顯示「沒有雙贏的交易」。
```

3. §6 測試表「網頁」列的「交易頁分頁」改為「交易頁分頁（雙贏、接近等值）與對方 ΔE 欄」。

Run: `grep -n "全部" docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`

Expected: 沒有輸出（若出現與交易分頁無關的「全部」，保留）。

- [ ] **Step 9: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

Run: `git status --porcelain`

Expected: 只有 `src/api/schema.d.ts`、`src/test/fixtures.ts`、`src/features/moves/TradesSection.tsx`、`src/features/moves/MovesPage.test.tsx`、`README.md`、`docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md`。

- [ ] **Step 10: Commit**

```bash
git add src/api/schema.d.ts src/test/fixtures.ts src/features/moves README.md docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md
git commit -F- <<'EOF'
feat: show win-win and near-even trades with the opponent's delta

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
EOF
```

---

## Self-Review

1. **Spec coverage**：§5 分頁名稱、「對方 ΔE」欄（格式、null）、雙贏空狀態 → Task 1 Step 3–6；§6 網頁列（分頁名稱、對方 ΔE 欄、空狀態）→ `shows win-win trades with the opponent delta column`、`switches to the near-even tab`、`empty run shows no-suggestion messages`、`legacy run…`；inseason-moves-web spec §5.2 與 README → Step 8。其餘（抽屜、不排序）不動，既有測試涵蓋。
2. **Placeholder scan**：無 TBD；每個程式步驟都有完整程式碼。
3. **Type consistency**：`Moves["trades"].win_win`／`near_even`、`TradeMove.opp_delta: number | null`、`TradeTable` 的 `empty`、分頁值 `win_win`／`near_even`、表格標籤 `交易建議（雙贏）`／`交易建議（接近等值）`、fixtures 與測試預期值（`+0.15`、`0.00`、`-0.08`、`—`）一致。
4. **Review Focus**：1–4 各有測試；第 5 項由既有 `formatDelta` 測試涵蓋。

## 待使用者確認

1. **舊資料與「真的沒有雙贏」無法區分**：`0009` 之前的 run 只有 `main` 列，API 回 `win_win: []`，網頁顯示「沒有雙贏的交易」，與重跑後真的沒有雙贏的結果相同。本計畫不另加「請重跑分析」類的提示（網頁看不出 run 是舊是新）。若需要，可用 `near_even` 的 `opp_delta` 全為 null 推斷，但那是猜測，建議不做。
2. **預設分頁為雙贏**：spec 只說兩個分頁取代原有兩個，沒說預設。本計畫預設雙贏（第一個分頁，同原本預設第一個）。另一種做法是雙贏為空時自動停在接近等值。
3. **表格 `aria-label` 改名**：`交易建議（全部）` 改為 `交易建議（雙贏）`（螢幕閱讀器與測試用，畫面上看不到）。
4. **對方 ΔE 負值不上色、不加提示**：接近等值表中對方 ΔE 為負（我方賺、對方虧）只顯示 `-0.08`，與 ΔE 同樣是純文字，符合 spec「格式同 ΔE」。若想讓負值醒目（例如紅字），需另外決定。
5. **API 的 `kind` 值與欄名**：本計畫依 API plan 與 spec（`win_win`、`opp_delta`）寫；Step 1 以 API `main` 的 `schemas.py` 為準，與 API plan 不同時以實際型別為準並回報差異。
