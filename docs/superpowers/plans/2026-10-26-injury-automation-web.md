# 傷病自動化（web）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在推薦清單（waiver 加入的球員、交易收到的球員與補位 FA、streaming 加入的球員）的名字旁邊顯示傷況標籤。

**Architecture:**
- 重新產生 OpenAPI 型別，取得 `PlayerRef.injury`。
- `PlayerName` 和 `PlayerList` 加上可選的 `showInjury` prop，只有在推薦清單的欄位才開啟。
- 標籤文字由 `format.ts` 的純函式產生。

**Tech Stack:** React、TypeScript、Vite、Tailwind、vitest、Testing Library

**Spec:** `../nba-fantasy-analysis/docs/superpowers/specs/2026-10-26-injury-automation-design.md` §7

## Global Constraints

- 前置條件：API plan 已完成，並在 port 58000 執行（`gen:api` 需要）。
- 分支：先問使用者，再從 `nba-fantasy-web` 的 main 開 `feat/injury-annotation`。
- commit message、code comment 用繁體中文（台灣用語），技術術語保持原文。commit 結尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。
- 不新增依賴套件。
- 標籤文字：
  - OUT、GTD 有復出日時為 `<STATUS>・<M>/<D>`，月日不補零，例如 `OUT・11/9`、`GTD・11/2`。
  - OFS 或沒有復出日時只顯示狀態，例如 `OFS`、`OUT`。
- 顏色：
  - OUT、OFS 用 `destructive` token，例如 `text-destructive`。
  - GTD 用較淡的提醒色，例如 `text-muted-foreground`。
- 只在以下欄位開啟標籤：
  - `WaiverTable` 的 add
  - `TradesSection` 的 get、fill
  - `StreamTable` 的 add
- give、drop、`MissingList`、`LineupTable` 都不顯示。
- 測試指令：`npm test`、`npm run lint`、`npm run build`

## Review Focus

1. `return_date` 是 `"2026-11-09"` 字串。用 `new Date()` 解析，在 UTC 負時區會差一天。必須用字串切割，`injuryLabel` 測試要涵蓋這點。
2. `injury` 為 null → 不顯示任何標籤，也不留多餘的空白。
3. `showInjury` 未開啟但 `injury` 有值（例如 drop 欄位）→ 不顯示。
4. OFS 帶有復出日（例如 `2027-10-01`）→ 只顯示 `OFS`。
5. `PlayerList` 的 get 欄位中只有一人受傷 → 只有那人有標籤。

---

### Task 1: 傷況標籤

**Files:**
- Modify: `src/api/schema.d.ts`（`npm run gen:api` 產生）
- Modify: `src/features/moves/format.ts`、`src/features/moves/PlayerName.tsx`、`src/features/moves/WaiverTable.tsx`、`src/features/moves/TradesSection.tsx`、`src/features/matchup/StreamTable.tsx`
- Test: `src/features/moves/format.test.ts`、`src/features/moves/MovesPage.test.tsx`、`src/features/matchup/MatchupPage.test.tsx`
- Docs: `docs/superpowers/specs/2026-10-03-inseason-moves-web-design.md` 不改內文。若 web repo 的 README 有描述推薦表欄位，就同步更新。

**Interfaces:**
- Consumes: API 的 `PlayerRef.injury: { status: string; return_date: string | null } | null`
- Produces:
  - `format.ts`：`export function injuryLabel(injury: NonNullable<PlayerRef["injury"]>): string`
  - `PlayerName({ player, onSelect, showInjury }: { player: PlayerRef; onSelect?: Select; showInjury?: boolean })`
  - `PlayerList({ players, onSelect, showInjury })`：把 `showInjury` 傳給每個 `PlayerName`。

- [ ] **Step 1: 產生型別**

  Run: `npm run gen:api`

  Expected: `src/api/schema.d.ts` 的 `PlayerRef` 出現 `injury`。既有測試的 fixture 物件會因為型別缺少 `injury` 而無法編譯，在各測試 fixture 補上 `injury: null`。

- [ ] **Step 2: 寫失敗的測試**

  `format.test.ts`：

  ```ts
  expect(injuryLabel({ status: "OUT", return_date: "2026-11-09" })).toBe("OUT・11/9");
  expect(injuryLabel({ status: "GTD", return_date: "2026-11-02" })).toBe("GTD・11/2");
  expect(injuryLabel({ status: "OFS", return_date: "2027-10-01" })).toBe("OFS");
  expect(injuryLabel({ status: "OUT", return_date: null })).toBe("OUT");
  ```

  `MovesPage.test.tsx`：
  - waiver 的 add 球員帶 `injury: { status: "OUT", return_date: "2026-11-09" }` → 頁面出現 `OUT・11/9`。
  - 同一位球員出現在 drop 欄位時，該列的 drop 欄位不顯示標籤（用 `within(row)` 檢查 drop 的儲存格）。
  - trade 的 get 中，一人 GTD、一人 null → 只出現一個 `GTD・…`。

  `MatchupPage.test.tsx`：stream 的 add 球員帶傷況時顯示標籤；lineup 中同一位球員不顯示。

- [ ] **Step 3: 跑測試確認失敗**

  Run: `npm test`

  Expected: 新測試 FAIL

- [ ] **Step 4: 實作**
  - `injuryLabel`：用 `return_date.split("-")` 取月日，再 `Number()` 去掉補零。
  - `PlayerName`：當 `showInjury && player.injury` 時，在球隊縮寫後加 `<span className="ml-1 text-xs …">{injuryLabel(player.injury)}</span>`，顏色依 Global Constraints。
  - 在四個指定欄位傳入 `showInjury`。

- [ ] **Step 5: 驗證**

  Run: `npm test && npm run lint && npm run build`

  Expected: 全部通過

- [ ] **Step 6: Commit**

  `feat: 推薦清單顯示 ESPN 傷況標籤`
