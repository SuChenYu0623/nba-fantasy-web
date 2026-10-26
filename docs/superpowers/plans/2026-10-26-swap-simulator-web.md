# 換人試算（web）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 對戰頁在「Streaming 建議」之下新增「換人試算」區塊：選丟誰之後呼叫 API，簽入選單依勝率變化排序，選定 FA 後顯示 11 類與本週勝率的換前換後對照。

**Architecture:**
- 新增 `useSwaps(team, drop)` 查詢，`drop` 有值才啟用。
- 新元件 `SwapPanel` 負責選單和對照表，選了哪個 FA 用元件內 state 記錄，改選 FA 不重新呼叫 API。
- `MatchupPage` 持有 `drop`、`add` 兩個 state：Streaming 表的「試算」按鈕會設定它們，切換隊伍時清空。

**Tech Stack:** React、TypeScript、Vite、Tailwind、TanStack Query、openapi-fetch、vitest、Testing Library、msw

**Spec:** `../nba-fantasy-analysis/docs/superpowers/specs/2026-10-26-swap-simulator-design.md` §7

## Global Constraints

- 前置條件：API plan 已完成，並在 port 58000 執行，`gen:api` 才拿得到新型別。若使用者的 58000 還在跑舊版，由 controller 在別的 port 臨時啟動新版 API 來產生型別。
- 分支：先問使用者，再從 `nba-fantasy-web` 的 main 開 `feat/swap-simulator`。
- commit message、code comment 用繁體中文（台灣用語），技術術語保持原文。commit 結尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。
- 不新增依賴套件。選單用原生 `<select>`（`aria-label` 分別為「丟掉」、「簽入」）。
- API 介面：
  - `GET /api/matchup/swaps?drop=&team=`，回應型別為 `components["schemas"]["Swaps"]`。
  - `/api/matchup` 的 `lineup.players[].on_il`。
- 文字（照抄）：
  - 區塊標題：`換人試算`
  - 對照表欄位：`類別`、`原本勝率`、`換後勝率`、`變化`；最後一列的類別欄為 `本週勝率`
  - 說明：`變化為跟不換人相比；Streaming 建議的 ΔW 只計簽入球員的貢獻（已扣除只丟人就有的改善），兩者數字可能不同。`
  - 清除按鈕：`清除`
  - Streaming 表每列的按鈕：`試算`
  - 選單的預設選項：`選擇要丟掉的球員`、`選擇要簽入的球員`
- 格式沿用既有函式：
  - 勝率用 `formatWinProb`。
  - 變化用 `formatWinChange`。
  - 類別名稱用 `categoryLabel`。
  - 簽入選項的文字為 `<名字>（<NBA 隊>）<傷況標籤> <formatWinChange(delta)>`，傷況標籤用 `injuryLabel`，沒有傷況就不顯示。
- 錯誤沿用 `unwrap` 的 `ApiError`，在區塊內以 `role="alert"` 顯示訊息，不影響頁面其他區塊。
- 測試指令：`npm test`、`npm run lint`、`npm run build`

## Review Focus

1. 改選 FA 不能重新呼叫 API，只有改選「丟掉」才會。`changing the add does not refetch`
2. 切換隊伍時清空丟掉、簽入和對照表，不能用舊隊的試算結果。`switching team clears the swap`
3. 「試算」按鈕帶入的 add 不在 options 裡（API 結果跟每日的 streaming 不同時可能發生）→ 簽入選單維持未選，不顯示對照表，也不報錯。`try button with add missing from options leaves add unselected`
4. API 回 400 或 404 → 區塊內顯示 `detail`，頁面其他區塊照常顯示。`shows swap error inside the panel`
5. 「丟掉」選單不列出 `on_il` 為 true 的球員。`drop select excludes IL players`

---

### Task 1: 換人試算區塊

**Files:**
- Modify: `src/api/schema.d.ts`（`npm run gen:api` 產生）
- Create: `src/features/matchup/SwapPanel.tsx`
- Modify: `src/features/matchup/queries.ts`（新增 `useSwaps` 與 `Swaps` 型別）、`src/features/matchup/StreamTable.tsx`（新增「試算」欄）、`src/features/matchup/MatchupPage.tsx`
- Modify: `src/test/fixtures.ts`（`MATCHUP.lineup.players[]` 補 `on_il`，新增 `SWAPS` fixture）
- Test: `src/features/matchup/MatchupPage.test.tsx`
- Docs: web repo 的 README 若有描述對戰頁區塊，就同步更新。

**Interfaces:**
- Consumes：API 的 `Swaps` 型別、`LineupPlayer.on_il`。
- Produces：
  - `useSwaps(team: string | undefined, drop: string | null)`：
    - `queryKey: ["swaps", team ?? null, drop]`
    - `enabled: drop !== null`
  - `SwapPanel({ team, players, drop, add, onDropChange, onAddChange })`：
    - `players` 為 `Matchup["lineup"]["players"]`。
    - `drop`、`add` 為 `string | null`。
    - 兩個 callback 都收 `string | null`。
  - `StreamTable({ rows, onSelect, onTry })`：
    - `onTry?: (drop: string, add: string) => void`。
    - 有傳 `onTry` 時才顯示「試算」欄。

- [ ] **Step 1: 產生型別**

  Run: `npm run gen:api`

  Expected: `schema.d.ts` 出現 `Swaps`、`SwapOption`，`LineupPlayer` 出現 `on_il`。既有 fixture 會因為缺 `on_il` 而無法編譯，補上 `on_il: false`。

- [ ] **Step 2: 寫失敗的測試**

  在 `MatchupPage.test.tsx` 新增 `describe("swap panel")`，用 msw 的 `http.get(\`${API}/api/matchup/swaps\`)` 回傳 `SWAPS`，並記錄呼叫次數與 query：
  - `lists non-IL players and fetches only after choosing a drop`：
    - 剛打開時沒有呼叫 swaps，簽入選單為 disabled。
    - 選「丟掉」後呼叫一次，query 的 `drop` 為所選球員、`team` 為頁面上的隊伍。
  - `drop select excludes IL players`：fixture 中 `on_il: true` 的球員不在「丟掉」選單的選項裡。
  - `orders add options as returned and shows the delta`：簽入選單的選項文字依 `SWAPS.options` 順序，含 `formatWinChange(delta)`，有傷況的含傷況標籤。
  - `shows the comparison table after choosing an add`：
    - 表格有 11 列類別，最後一列是 `本週勝率`。
    - 數值為 `formatWinProb(baseline)`、`formatWinProb(option)`、`formatWinChange(delta)`。
    - 說明文字存在。
  - `changing the add does not refetch`：改選另一位 FA，swaps 的呼叫次數仍為 1，表格的數值跟著換。
  - `clear resets the panel`：按「清除」→ 兩個選單回到預設選項，表格消失。
  - `try button fills both selects`：點 Streaming 表第一列的「試算」→「丟掉」為該列的 drop，「簽入」為該列的 add，表格出現。
  - `try button with add missing from options leaves add unselected`：`SWAPS.options` 不含該列的 add → 「丟掉」已選、「簽入」為預設選項，沒有表格，也沒有 alert。
  - `switching team clears the swap`：選好後切換隊伍 → 兩個選單回到預設選項。
  - `shows swap error inside the panel`：swaps 回 400 `{detail: "x is not an active (non-IL) player of team Chris"}` → 區塊內有含該訊息的 alert，且「類別」表仍在。

- [ ] **Step 3: 跑測試確認失敗**

  Run: `npm test`

  Expected: 新測試 FAIL

- [ ] **Step 4: 實作**
  - 版面照 spec §7：
    - 一列放「丟掉」選單、`→`、「簽入」選單、「清除」按鈕。
    - 下面是對照表，最後是說明文字。
  - 載入中時簽入選單 disabled，並顯示 `Skeleton`。
  - `MatchupPage` 新增 `<Section title="換人試算">`，放在「Streaming 建議」之後、「本週對戰總覽」之前。
  - 「試算」按鈕設定 `drop`、`add` 後，用 `scrollIntoView` 捲動到該 section。
  - 隊伍切換的 handler 中把 `drop`、`add` 設回 null，跟既有的 `setSelectedId(null)` 放在一起。
  - 對手未定時（`data.opponent === null`）不顯示這個 section，因為 API 一定會回 404。

- [ ] **Step 5: 驗證**

  Run: `npm test && npm run lint && npm run build`

  Expected: 全部通過

- [ ] **Step 6: Commit**

  `feat: 對戰頁新增換人試算區塊`
