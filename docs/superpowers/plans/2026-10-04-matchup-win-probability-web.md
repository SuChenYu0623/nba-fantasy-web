# 對戰頁本週勝率（網頁）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 對戰頁（`/matchup`）改以「本週勝率」呈現：頁首大字本週勝率與「領先／拉鋸／落後」三組類別數，類別表標籤改為三分法，Streaming 改顯示本週勝率變化（百分點），本週對戰總覽改為三組類別數與雙方本週勝率。

**Architecture:**
- 型別：同前一份 plan，由 API repo `main` 的 FastAPI app 物件直接匯出 OpenAPI（不啟動 API、不連資料庫），再用 `openapi-typescript` 重新產生 `src/api/schema.d.ts`。
- 只改 `src/features/matchup/` 既有檔案，不新增元件檔：
  - `format.ts`：刪 `formatWins`；新增 `percent`、`formatWinProb`、`winTone`（Task 1）、`formatWinChange`（Task 3）。
  - `MatchupHeader.tsx`：本週勝率（Task 1）、三組計數一行（Task 2，檔內小元件 `Groups`）。
  - `PairsTable.tsx`：本週勝率欄（Task 1）、三組計數欄（Task 2）。
  - `CategoryTable.tsx`：程式不變（標籤由 API 給），只改註解（Task 1）。
  - `StreamTable.tsx`：「ΔE」欄改為「本週勝率」（Task 3）。
- 重新產生型別後，`MatchupHeader`、`PairsTable`、`fixtures.ts` 立即編譯失敗（`expected_wins` 等欄位消失、`label` 舊值不合型別），所以這三處與類別表測試的預期值必須在 Task 1 一起改完，`pnpm build` 才會通過。三組計數與 Streaming 不影響編譯，分到 Task 2、Task 3。
- 網頁不自行計算標籤與分組：`categories[].label`、`groups`、`pairs[].groups_a` 都照 API 顯示。

**Tech Stack:** pnpm、Vite 8、React 19、TypeScript、React Router 8、TanStack Query 5、shadcn/ui ＋ Tailwind 4、openapi-fetch、openapi-typescript、Vitest 5、React Testing Library、user-event、MSW 3（全部已安裝，不新增套件）

**Spec:**
- 主要依據（binding）：`/Users/admin/Desktop/workRepo2/nba-fantasy-analysis/docs/superpowers/specs/2026-10-04-matchup-win-probability-design.md`，只實作 §5（網頁）與 §6 的「網頁」列。它修訂 `2026-10-04-weekly-matchup-design.md` §6.3。
- API 回應形狀以 API plan 為準：`/Users/admin/Desktop/workRepo2/nba-fantasy-api/docs/superpowers/plans/2026-10-04-matchup-win-probability-api.md`（檔尾「完成後的回應形狀」）。
- 前一份計畫（風格與現行行為）：本 repo `docs/superpowers/plans/2026-10-04-weekly-matchup-web.md`。

API 回應形狀（與前一版相比）：
- `Matchup`：`{run, opponent, win_prob: number | null, opponent_win_prob: number | null, groups: MatchupGroups | null, categories, lineup, streams, pairs}`；刪除 `expected_wins`、`opponent_expected_wins`。
  - `win_prob`：0–1；對手未定、或分析端尚未以新版重跑（有對手但 `win_prob_week` 為 NULL）時為 null。`opponent_win_prob` ＝ 1 − `win_prob`。
  - `groups`：對手未定時為 null；有對手時一定是物件（與 `win_prob` 是否為 null 無關）。勝率為 null 的類別不計，三者相加可能小於 11。
- `MatchupGroups`：`{leading: integer, tossup: integer, trailing: integer}`。
- `MatchupCategory.label`：`"領先" | "拉鋸" | "落後" | null`（`win_prob` 為 null 時為 null）。
- `MatchupStream.delta`：ΔW，0–1 的機率差（例如 `0.032`）；其餘欄位不變。
- `MatchupPair`：`{team_a, team_b, win_prob_a: number, win_prob_b: number, groups_a: MatchupGroups}`；`win_prob_b` ＝ 1 − `win_prob_a`；對手未定或 `team_a` 的本週勝率為 null 的組不列。
- `run`、`lineup`、錯誤格式不變。

### 跨 repo 依賴（必讀）

- 執行順序 analysis → API → web（勝率 spec 範圍：三個 repo）。**本 plan 開始前，API repo 的 `feat/matchup-win-probability` 必須已 merge 進 `main`**；Task 1 Step 1 檢查 API repo `main` 上有 `MatchupGroups` 等 schema，找不到就停下回報 BLOCKED，不可手寫型別。
- 網頁測試全部用 MSW，不需要 API 或資料庫在執行。

### 已決定的模糊點

1. **整數百分比**：`Math.round(p * 100)`（`percent`），例如 `0.57` → `57%`。頁首配色與總覽粗體都以**畫面上的整數**判斷：`0.504` 顯示 `50%`、不上色；`0.506` 顯示 `51%`、綠色（見「待使用者確認」1）。
2. **總覽右邊的數字** ＝ 100 − 左邊的整數，不另外四捨五入 `win_prob_b`，避免 `0.125`／`0.875` 顯示成 `13% : 88%`（相加 101）。`win_prob_b` 由 API 定義為 1 − `win_prob_a`，所以兩者等價（見「待使用者確認」2）。
3. **頁首配色**：整段「本週勝率 57%」上色（不只數字）；綠 `text-green-600`、紅 `text-red-600`（與類別勝率背景 `rateBackground` 同色系），＝ 50% 或 null 不上色。三組計數的數字：領先 `text-green-600`、拉鋸 `text-muted-foreground`（主題的灰）、落後 `text-red-600`，數字加粗。
4. **頁首版面**：第一行週次與計算時間（不變）；第二行「對手 X」與大字「本週勝率 57%」同一行（沿用現有 flex 排法）；第三行「領先 5 類 · 拉鋸 4 類 · 落後 2 類」。對手未定時第二、三行都改成一行「季後賽對手未定」。
5. **有對手但 `win_prob` 為 null**（分析端以新版重跑前的 run）：顯示「本週勝率 —」、不上色；三組計數照常顯示（API 有對手時一定給 `groups`）。
6. **類別表標籤**：照 API 顯示；`label` 為 null（只在 `win_prob` 為 null 時發生）時沿用前一份 plan 的決定，留空。勝率欄背景色不變。
7. **Streaming**：欄名「本週勝率」，值為 ΔW 的百分點、一位小數、帶正負號，重用 `formatPct`：`0.032` → `+3.2%`；極小的正值 `0.00004` → `+0.0%`（見「待使用者確認」4）。
8. **總覽欄位**：「對戰」（`A vs B`）、「領先 / 拉鋸 / 落後」（`groups_a`，例如 `5 / 4 / 2`）、「本週勝率」（`57% : 43%`，較高一邊 `font-semibold`；同為 50% 時都不粗體）。依 API 順序；空時仍顯示「沒有已確定的對戰」。
9. **死碼**：`formatWins` 刪除（只有頁首與總覽使用）。`formatDelta`（`features/moves`）仍被交易建議頁使用，保留；`StreamTable` 改用 `formatWinChange` 後不再 import 它。

## Global Constraints

- **環境**
  - repo：`/Users/admin/Desktop/workRepo2/nba-fantasy-web`；所有工作在分支 `feat/matchup-win-probability`（Task 1 Step 1 由 `main` 建立）。
  - Node 24；套件管理只用 pnpm。
- **前置條件**：API repo `main` 已含 API plan 的兩個 task（`schemas.py` 有 `class MatchupGroups`、`win_prob_a: float`、`groups_a: MatchupGroups`、`groups: MatchupGroups | None`、`MatchupLabel = Literal["領先", "拉鋸", "落後"]`）。不需要 API 在執行。找不到時停止並回報 BLOCKED。
- **產生的檔案**：`src/api/schema.d.ts` 只能由 `openapi-typescript` 產生，不可手改。
- **依賴**：不新增任何套件（`package.json`、`pnpm-lock.yaml` 不動）。
- **API 位址**：只來自 `import.meta.env.VITE_API_BASE_URL`；程式碼不得寫死任何 URL。本 plan 不需要啟動任何伺服器。
- **介面文字（勝率 spec §5 原文）**
  - 頁首：「對手 X」；大字「本週勝率 57%」：> 50% 綠、< 50% 紅、＝ 50% 不上色；下一行「領先 5 類 · 拉鋸 4 類 · 落後 2 類」，三個數字分別為綠、灰、紅；對手未定時兩行都改成「季後賽對手未定」。
  - 類別表：欄位不變，標籤欄改顯示「領先／拉鋸／落後」。勝率欄的背景色不變。
  - 每日先發：不變。
  - Streaming：「ΔE」欄改為「本週勝率」，以百分點顯示，例如「+3.2%」。
  - 本週對戰總覽：欄位為「對戰」、「領先 / 拉鋸 / 落後」（例如 `5 / 4 / 2`）、「本週勝率」（例如 `57% : 43%`，較高的一邊粗體）；數字一律以左邊那隊的角度算。
  - 所有百分比都取整數，例如 57%；Streaming 的變化保留一位小數。（類別表勝率欄沿用既有 `formatPct` 一位小數，屬「欄位不變」；見「待使用者確認」5。）
  - 「—」用於 null；其他既有固定文案（「季後賽對手未定」「沒有建議」「每週簽約上限 5 次」「沒有已確定的對戰」「名單檔有未 commit 的修改」）不變。
- **QueryClient**：`retry: false`，既有決策，不改；`useMatchup` 不改。
- **品質**
  - 不留死碼（`formatWins`、預期勝類數相關文字與註解整段刪）；不過度設計：不加抽象層，不新增元件檔。
  - 重用既有 format 函式（`formatPct`）與元件（`SimpleTable`／`Td`、`cn`）。
  - `pnpm test` 不可有 React act warning 或 console error（Recharts 在 jsdom 量不到尺寸的 `console.warn` 不算）。
- **驗證**：每個 task 結束前，`pnpm test`、`pnpm build`、`pnpm lint` 都要通過。
- **Commit 與文件**
  - 改 code 的同一個 commit 內，同步更新因此失真的文件（`README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`）。
  - commit message 結尾加執行者 harness 指定的 `Co-Authored-By:` trailer。本 plan 範例寫 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`；subagent 換成自己環境給的那一行。

## Review Focus

1. **有對手但 `win_prob` 為 null**（分析端 migration `0008` 已執行、尚未重跑；API 此時 `pairs` 全空）
   - 預期：頁首「對手 Rival」與「本週勝率 —」（不上色），三組計數照常；總覽「沒有已確定的對戰」；不可 crash（例如 `Math.round(null * 100)` 顯示成 `0%`）。
   - 測試：Task 1 `an opponent without a win probability shows 本週勝率 —`（Task 2 補三組計數斷言）。
2. **四捨五入後剛好 50%**（`0.5`、`0.504`、`0.496`）
   - 預期：顯示 `50%`，頁首不上色、總覽兩邊都不粗體；`0.506` 顯示 `51%` 且為綠。
   - 測試：Task 1 `format.test.ts` 的 `colors win probabilities by the shown percent`；`MatchupPage.test.tsx` 的 `a win probability shown as 50 percent is uncolored`、`pairs round from team_a's side and bold neither side at 50 percent`。
3. **總覽兩數相加不是 100**（`0.125`／`0.875` 各自四捨五入成 `13%`／`88%`）
   - 預期：`13% : 87%`，`87%` 粗體。
   - 測試：Task 1 `pairs round from team_a's side and bold neither side at 50 percent`。
4. **季後賽對手未定**（`win_prob`、`opponent_win_prob`、`groups` 皆為 null，`label` 皆為 null）
   - 預期：只有「季後賽對手未定」，沒有「本週勝率」、沒有三組計數；類別表標籤留空；不可因 `groups` 為 null 而 crash。
   - 測試：Task 1 `playoff opponent undecided shows 季後賽對手未定 instead of the opponent`（Task 2 補三組計數斷言）、既有 `undecided opponent shows dashes without colors`。
5. **Streaming 的刻度**（ΔW 是 0–1 的機率差）
   - 預期：`0.032` → `+3.2%`，不是 `+0.03`（舊的 `formatDelta`）或 `+320.0%`；極小正值 `+0.0%`。
   - 測試：Task 3 `format.test.ts` 的 `formats win probability changes as signed percentage points`、`MatchupPage.test.tsx` 的 `lists streaming suggestions with the weekly add limit`。

---

## 檔案結構

| 檔案 | 職責 | Task |
|---|---|---|
| `src/api/schema.d.ts` | 產生的型別 | 1 |
| `src/test/fixtures.ts` | `MATCHUP`、`MATCHUP_UNDECIDED` 改新形狀 | 1、3 |
| `src/features/matchup/format.ts`、`format.test.ts` | 刪 `formatWins`；`percent`、`formatWinProb`、`winTone`、`formatWinChange` | 1、3 |
| `src/features/matchup/MatchupHeader.tsx` | 頁首本週勝率、三組計數 | 1、2 |
| `src/features/matchup/PairsTable.tsx` | 總覽本週勝率、三組計數 | 1、2 |
| `src/features/matchup/CategoryTable.tsx` | 只改註解 | 1 |
| `src/features/matchup/StreamTable.tsx` | 「本週勝率」欄 | 3 |
| `src/features/matchup/MatchupPage.test.tsx` | 頁面行為測試 | 1–3 |
| `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md` | 同 commit 更新 | 1–3 |

`src/test/server.ts`、`src/features/matchup/queries.ts`、`queries.test.tsx`、`MatchupPage.tsx`、`LineupTable.tsx` 不動（handler 回 `MATCHUP`，形狀由 fixtures 決定）。

---

### Task 1: 重新產生型別；本週勝率取代預期勝類數；新標籤

**Files:**
- Modify: `src/api/schema.d.ts`（產生）
- Modify: `src/test/fixtures.ts`（`type Side` 起到檔尾）
- Modify: `src/features/matchup/format.ts`、`src/features/matchup/format.test.ts`
- Modify: `src/features/matchup/MatchupHeader.tsx`
- Modify: `src/features/matchup/PairsTable.tsx`
- Modify: `src/features/matchup/CategoryTable.tsx`（註解）
- Modify: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `README.md`、`docs/superpowers/specs/2026-10-03-valuation-page-design.md`

**Interfaces:**
- Consumes: API repo `main` 的 `nba_fantasy_api.main.app`；既有 `formatPct`（`@/features/valuation/format`）、`SimpleTable`／`Td`（`@/features/moves/SimpleTable`）、`Notice`（`@/features/moves/MovesHeader`）、`cn`（`@/lib/utils`）、fixtures 的 `ref`。
- Produces:
  - `components["schemas"]`：`Matchup`（`win_prob`、`opponent_win_prob`、`groups`）、`MatchupGroups`、`MatchupPair`（`win_prob_a`、`win_prob_b`、`groups_a`）。
  - `src/features/matchup/format.ts`：
    - `percent(p: number): number`（`Math.round(p * 100)`）
    - `formatWinProb(p: number | null): string`（`"57%"`／`"—"`）
    - `winTone(p: number | null): "text-green-600" | "text-red-600" | ""`
  - fixtures：`MATCHUP`（`win_prob: 0.57`、`opponent_win_prob: 0.43`、`groups: {leading: 5, tossup: 4, trailing: 2}`；類別勝率與標籤見 Step 6；`streams` 仍為 `delta: 0.42`，Task 3 才改）；`pairs`：`Chris`–`Rival`（`0.57`／`0.43`，`groups_a` 5／4／2）、`IU 信徒`–`Bench Mob`（`0.38`／`0.62`，`groups_a` 3／3／5）。`MATCHUP_UNDECIDED`：`win_prob`、`opponent_win_prob`、`groups` 為 null，`pairs` 只有 `MATCHUP.pairs[1]`。
  - `MatchupPage.test.tsx`：常數 `RIVAL`（`win_prob: 0.43`、`opponent_win_prob: 0.57`、`groups: {leading: 2, tossup: 4, trailing: 5}`）。

- [ ] **Step 1: 建立分支並確認 API 實作已 merge**

```bash
cd /Users/admin/Desktop/workRepo2/nba-fantasy-web
git switch main
git switch -c feat/matchup-win-probability
API_REPO=/Users/admin/Desktop/workRepo2/nba-fantasy-api
git -C "$API_REPO" branch --show-current
git -C "$API_REPO" status --porcelain | wc -l
grep -c -E 'class MatchupGroups|win_prob_a: float|groups_a: MatchupGroups|groups: MatchupGroups \| None|MatchupLabel = Literal\["領先", "拉鋸", "落後"\]' "$API_REPO/nba_fantasy_api/schemas.py"
grep -c -E 'expected_wins_a|opponent_expected_wins' "$API_REPO/nba_fantasy_api/schemas.py"
```

Expected：第一行 `main`；第二行 `0`；第三行 `5`；第四行 `0`。

任一不符：停止，回報 BLOCKED（「API 本週勝率 plan 尚未 merge 進 main」或「API repo 不在乾淨的 main」），不要手寫型別。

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
grep -c -E 'MatchupGroups|win_prob_a|opponent_win_prob|groups_a' src/api/schema.d.ts
grep -c -E 'expected_wins_a|opponent_expected_wins|穩贏' src/api/schema.d.ts
pnpm build
```

Expected：第一行大於等於 4；第二行 `0`（`expected_wins` 本身仍屬 `/api/moves`、`/api/teams`，不 grep）；`pnpm build` **FAIL**，型別錯誤只出現在 `src/test/fixtures.ts`（`expected_wins` 不存在、`"關鍵"` 等不合 `label` 型別、`pairs` 缺 `win_prob_a`）、`src/features/matchup/MatchupHeader.tsx` 與 `src/features/matchup/PairsTable.tsx`（`expected_wins*` 不存在）。若有其他檔案出錯，停下回報（代表 API 改了本 plan 未預期的欄位）。

- [ ] **Step 3: 改寫 format 測試**

`src/features/matchup/format.test.ts` 的 import 行替換為：

```ts
import { dayLabel, formatAmount, formatWinProb, slotLabel, winTone } from "./format";
```

`it("formats expected wins with one decimal and dash for null", …)` 整段替換為：

```ts
  it("formats win probabilities as whole percents and dash for null", () => {
    expect(formatWinProb(0.57)).toBe("57%");
    expect(formatWinProb(0.574)).toBe("57%");
    expect(formatWinProb(0.576)).toBe("58%");
    expect(formatWinProb(1)).toBe("100%");
    expect(formatWinProb(0)).toBe("0%");
    expect(formatWinProb(null)).toBe("—");
  });

  it("colors win probabilities by the shown percent", () => {
    expect(winTone(0.57)).toBe("text-green-600");
    expect(winTone(0.506)).toBe("text-green-600"); // 顯示 51%
    expect(winTone(0.5)).toBe("");
    expect(winTone(0.504)).toBe(""); // 顯示 50%
    expect(winTone(0.496)).toBe(""); // 顯示 50%
    expect(winTone(0.43)).toBe("text-red-600");
    expect(winTone(null)).toBe("");
  });
```

- [ ] **Step 4: 執行，確認失敗**

Run: `pnpm test src/features/matchup/format.test.ts`

Expected: FAIL（`formatWinProb`、`winTone` 不是 `./format` 的 export）。

- [ ] **Step 5: 實作 format**

`src/features/matchup/format.ts` 中，

```ts
/** 預期勝類數（spec 範例 6.4 : 4.6）；對手未定為 null。 */
export const formatWins = (w: number | null) => (w === null ? "—" : w.toFixed(1));
```

整段替換為：

```ts
/** 0–1 的機率換成整數百分比（0.57 → 57）。顯示、配色、粗體都以這個值判斷，畫面上同為 50% 的不會一邊上色。 */
export const percent = (p: number) => Math.round(p * 100);

/** 本週勝率取整數（勝率 spec §5：0.57 → "57%"）；null（對手未定、或分析端尚未算出）為「—」。 */
export const formatWinProb = (p: number | null) => (p === null ? "—" : `${percent(p)}%`);

/** 本週勝率的文字顏色：顯示值 > 50% 綠、< 50% 紅、＝ 50% 或 null 不上色（與 rateBackground 同色系）。 */
export function winTone(p: number | null): "text-green-600" | "text-red-600" | "" {
  if (p === null || percent(p) === 50) return "";
  return percent(p) > 50 ? "text-green-600" : "text-red-600";
}
```

Run: `pnpm test src/features/matchup/format.test.ts`

Expected: PASS（`pnpm build` 仍 FAIL，Step 6–9 處理）。

- [ ] **Step 6: fixtures**

`src/test/fixtures.ts` 從 `type Side = [number | null, number | null];` 那一行起到檔尾整段替換為：

```ts
type Side = [number | null, number | null];
type Label = Matchup["categories"][number]["label"];

const side = ([actual, projected]: Side) => ({ actual, projected });
const cat = (category: string, mine: Side, opponent: Side, win_prob: number, label: Label) =>
  ({ category, mine: side(mine), opponent: side(opponent), win_prob, label });

// 第 3 週（7 天），as_of 11-04，我方建議從 11-05 起。
// 命中率類的 actual／projected 是 0–1 的比例（0.478 表示 47.8%）；FT% 我方目前沒有出手（null）。
// 標籤與 groups 由 API 依本週勝率 spec §2 計算（> 0.55 領先、0.45–0.55 含兩端拉鋸、< 0.45 落後）；這裡照同一規則填，
// 合計 5／4／2（同 spec 範例）。win_prob 0.57，opponent_win_prob ＝ 1 − win_prob。
export const MATCHUP: Matchup = {
  run: {
    season: 2027, week: 3, week_start: "2026-11-02", week_end: "2026-11-08",
    run_at: "2026-11-04T01:05:00Z", as_of: "2026-11-04", source: "B 季中快照 2026-11-04",
    my_team: "Chris", team: "Chris", variance_scale: 1.2, rosters_dirty: false,
  },
  opponent: "Rival",
  win_prob: 0.57,
  opponent_win_prob: 0.43,
  groups: { leading: 5, tossup: 4, trailing: 2 },
  categories: [
    cat("fg_pct", [0.478, 0.481], [0.452, 0.46], 0.71, "領先"),
    cat("ft_pct", [null, 0.8], [0.75, 0.775], 0.52, "拉鋸"),
    cat("tpm", [20, 51.5], [18, 44.0], 0.48, "拉鋸"),
    cat("tp_pct", [0.361, 0.37], [0.35, 0.362], 0.55, "拉鋸"),
    cat("pts", [312, 801.5], [280, 690.2], 0.93, "領先"),
    cat("reb", [120, 300.2], [150, 350.0], 0.05, "落後"),
    cat("ast", [70, 180.3], [60, 170.1], 0.45, "拉鋸"),
    cat("stl", [15, 40.2], [14, 38.0], 0.6, "領先"),
    cat("blk", [8, 20.1], [12, 28.0], 0.2, "落後"),
    cat("tov", [30, 75.2], [35, 80.1], 0.75, "領先"),
    cat("dd", [3, 7.5], [2, 5.0], 0.65, "領先"),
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
  // 以 team_a 的角度：win_prob_b ＝ 1 − win_prob_a，groups_a 為 team_a 的分組。第二組右方較高。
  pairs: [
    { team_a: "Chris", team_b: "Rival", win_prob_a: 0.57, win_prob_b: 0.43,
      groups_a: { leading: 5, tossup: 4, trailing: 2 } },
    { team_a: "IU 信徒", team_b: "Bench Mob", win_prob_a: 0.38, win_prob_b: 0.62,
      groups_a: { leading: 3, tossup: 3, trailing: 5 } },
  ],
};

// 季後賽對手未定（每週對戰 spec §4.6）：只排陣容（沒有建議日），沒有勝率、分組與 streaming；pairs 只列已確定的組。
export const MATCHUP_UNDECIDED: Matchup = {
  ...MATCHUP,
  opponent: null,
  win_prob: null,
  opponent_win_prob: null,
  groups: null,
  categories: MATCHUP.categories.map((c) => ({ ...c, opponent: null, win_prob: null, label: null })),
  lineup: { ...MATCHUP.lineup, recommended_from: null },
  streams: [],
  pairs: [MATCHUP.pairs[1]],
};
```

- [ ] **Step 7: 改寫頁面測試**

`src/features/matchup/MatchupPage.test.tsx`：

`RIVAL` 與其上一行註解整段替換為：

```ts
// Rival 視角：對手與雙方本週勝率對調；分組取 Rival 自己的類別（API 計算），不是 Chris 的反面。
const RIVAL = {
  ...MATCHUP, run: { ...MATCHUP.run, team: "Rival" }, opponent: "Chris", win_prob: 0.43, opponent_win_prob: 0.57,
  groups: { leading: 2, tossup: 4, trailing: 5 },
};
```

`it("shows a skeleton, then the week, opponent, expected wins and run time", …)` 整段替換為：

```ts
  it("shows a skeleton, then the week, opponent, win probability and run time", async () => {
    renderAt("/matchup");
    expect(await screen.findByRole("status", { name: "載入中" })).toBeInTheDocument();
    const s = await summary();
    expect(screen.getByRole("heading", { level: 1, name: "對戰" })).toBeInTheDocument();
    expect(within(s).getByText("第 3 週（2026-11-02 – 2026-11-08）")).toBeInTheDocument();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    expect(within(s).getByText("本週勝率 57%")).toHaveClass("text-green-600");
    expect(within(s).queryByText(/預期勝類數/)).not.toBeInTheDocument();
    expect(within(s).getByText(`計算 ${new Date(MATCHUP.run.run_at).toLocaleString()}`)).toBeInTheDocument();
    expect(within(s).queryByText("名單檔有未 commit 的修改")).not.toBeInTheDocument();
  });
```

在 `it("warns when rosters have uncommitted changes", …)` 之後新增：

```ts
  it("a win probability below 50 percent is red", async () => {
    withMatchup({ ...MATCHUP, win_prob: 0.43, opponent_win_prob: 0.57 });
    renderAt("/matchup");
    expect(within(await summary()).getByText("本週勝率 43%")).toHaveClass("text-red-600");
  });

  it.each([0.5, 0.504, 0.496])("a win probability shown as 50 percent is uncolored (%s)", async (p) => {
    withMatchup({ ...MATCHUP, win_prob: p, opponent_win_prob: 1 - p });
    renderAt("/matchup");
    const el = within(await summary()).getByText("本週勝率 50%");
    expect(el).not.toHaveClass("text-green-600");
    expect(el).not.toHaveClass("text-red-600");
  });

  it("an opponent without a win probability shows 本週勝率 —", async () => {
    // 分析端以新版重跑前的 run：有對手但 win_prob 為 null；API 此時 pairs 全空。
    withMatchup({ ...MATCHUP, win_prob: null, opponent_win_prob: null, pairs: [] });
    renderAt("/matchup");
    const s = await summary();
    expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
    const el = within(s).getByText("本週勝率 —");
    expect(el).not.toHaveClass("text-green-600");
    expect(el).not.toHaveClass("text-red-600");
    expect(screen.getByText("沒有已確定的對戰")).toBeInTheDocument();
  });
```

`it("playoff opponent undecided shows 季後賽對手未定 instead of the opponent", …)` 中

```ts
    expect(within(s).queryByText(/ : /)).not.toBeInTheDocument();
```

替換為：

```ts
    expect(within(s).queryByText(/本週勝率/)).not.toBeInTheDocument();
```

`it("switching team writes ?team= …", …)` 中

```ts
    expect(within(s).getByText("4.6 : 6.4")).toBeInTheDocument();
```

替換為：

```ts
    expect(within(s).getByText("本週勝率 43%")).toHaveClass("text-red-600");
```

`it("lists 11 categories with amounts, win rates and labels", …)` 中五行 `rowTexts(table, …)` 斷言整段替換為：

```ts
    expect(rowTexts(table, 1)).toEqual(["FG%", "47.8%", "48.1%", "45.2%", "46.0%", "71.0%", "領先"]);
    expect(rowTexts(table, 2)).toEqual(["FT%", "—", "80.0%", "75.0%", "77.5%", "52.0%", "拉鋸"]);
    expect(rowTexts(table, 5)).toEqual(["PTS", "312.0", "801.5", "280.0", "690.2", "93.0%", "領先"]);
    expect(rowTexts(table, 6)).toEqual(["REB", "120.0", "300.2", "150.0", "350.0", "5.0%", "落後"]);
    expect(rowTexts(table, 10)).toEqual(["TO", "30.0", "75.2", "35.0", "80.1", "75.0%", "領先"]);
    expect(within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[6].textContent))
      .toEqual(["領先", "拉鋸", "拉鋸", "拉鋸", "領先", "落後", "拉鋸", "領先", "落後", "領先", "領先"]);
```

（`colors win rates like the moves page`、`undecided opponent shows dashes without colors` 不變：PTS 0.93、REB 0.05 未改，背景色規則不變。）

`it("lists this week's pairs with both expected wins", …)` 整段替換為：

```ts
  it("lists this week's pairs with both win probabilities and the higher side bold", async () => {
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "本週對戰總覽" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["對戰", "本週勝率"]);
    expect(rowTexts(table, 1)).toEqual(["Chris vs Rival", "57% : 43%"]);
    expect(rowTexts(table, 2)).toEqual(["IU 信徒 vs Bench Mob", "38% : 62%"]);
    const rows = within(table).getAllByRole("row");
    expect(within(rows[1]).getByText("57%")).toHaveClass("font-semibold");
    expect(within(rows[1]).getByText("43%")).not.toHaveClass("font-semibold");
    expect(within(rows[2]).getByText("62%")).toHaveClass("font-semibold");
    expect(within(rows[2]).getByText("38%")).not.toHaveClass("font-semibold");
  });

  it("pairs round from team_a's side and bold neither side at 50 percent", async () => {
    withMatchup({
      ...MATCHUP,
      pairs: [
        { ...MATCHUP.pairs[0], win_prob_a: 0.5, win_prob_b: 0.5 },
        { ...MATCHUP.pairs[1], win_prob_a: 0.504, win_prob_b: 0.496 },
        { team_a: "Zeta", team_b: "Alpha", win_prob_a: 0.125, win_prob_b: 0.875,
          groups_a: { leading: 1, tossup: 2, trailing: 8 } },
      ],
    });
    renderAt("/matchup");
    const table = await screen.findByRole("table", { name: "本週對戰總覽" });
    const last = (index: number) => rowTexts(table, index).at(-1);
    expect([last(1), last(2), last(3)]).toEqual(["50% : 50%", "50% : 50%", "13% : 87%"]);
    for (const el of within(table).getAllByText("50%")) expect(el).not.toHaveClass("font-semibold");
    expect(within(table).getByText("87%")).toHaveClass("font-semibold");
  });
```

`it("playoff opponent undecided still shows the lineup and the pairs as returned", …)` 中

```ts
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "5.9 : 5.1"]);
```

替換為：

```ts
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "38% : 62%"]);
```

- [ ] **Step 8: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。`MatchupHeader`、`PairsTable` 仍 import Step 5 已刪除的 `formatWins` 並讀 `expected_wins*`，所以頁首、總覽相關測試失敗（找不到「本週勝率 57%」、表頭仍為「預期勝類數」，或 render 時 `formatWins is not a function`）；`format.test.ts` PASS。

- [ ] **Step 9: 實作頁首、總覽與類別表註解**

`src/features/matchup/MatchupHeader.tsx` 整檔替換為：

```tsx
import { Notice } from "@/features/moves/MovesHeader";
import { cn } from "@/lib/utils";
import { formatWinProb, winTone } from "./format";
import type { Matchup } from "./queries";

// 季後賽對手未定（opponent 為 null）時以一句話取代對手與本週勝率。
// 有對手但 win_prob 為 null（分析端以新版重跑前的 run）時顯示「本週勝率 —」、不上色。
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
          <span className={cn("text-4xl font-semibold tabular-nums", winTone(m.win_prob))}>
            {`本週勝率 ${formatWinProb(m.win_prob)}`}
          </span>
        </p>
      )}
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
    </section>
  );
}
```

`src/features/matchup/PairsTable.tsx` 整檔替換為：

```tsx
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { cn } from "@/lib/utils";
import { percent } from "./format";
import type { Matchup } from "./queries";

// 依 API 順序；對手未定、或分析端尚未算出本週勝率的組 API 不列，全部不列時為空。
// 一律以 team_a 的角度：右邊 ＝ 100 − 左邊的整數（API 的 win_prob_b 即 1 − win_prob_a），避免各自四捨五入後相加 ≠ 100。
// 顯示值較高的一邊粗體；同為 50% 時都不粗體。
export function PairsTable({ pairs }: { pairs: Matchup["pairs"] }) {
  if (pairs.length === 0) return <p className="text-sm text-muted-foreground">沒有已確定的對戰</p>;
  return (
    <SimpleTable label="本週對戰總覽" headers={["對戰", "本週勝率"]}>
      {pairs.map((p) => {
        const a = percent(p.win_prob_a);
        const b = 100 - a;
        return (
          <tr key={p.team_a} className="border-b">
            <Td>{`${p.team_a} vs ${p.team_b}`}</Td>
            <Td>
              <span className={cn(a > b && "font-semibold")}>{`${a}%`}</span>
              {" : "}
              <span className={cn(b > a && "font-semibold")}>{`${b}%`}</span>
            </Td>
          </tr>
        );
      })}
    </SimpleTable>
  );
}
```

`src/features/matchup/CategoryTable.tsx` 中

```tsx
// 對手未定時 opponent 與 win_prob 為 null：對手兩欄與勝率顯示「—」、不上色。label 為 null（無標籤）時留空。
```

替換為：

```tsx
// 對手未定時 opponent 與 win_prob 為 null：對手兩欄與勝率顯示「—」、不上色。
// 標籤（領先／拉鋸／落後）由 API 依勝率給；勝率為 null 時 label 也是 null，留空。
```

- [ ] **Step 10: 執行，確認通過**

Run: `pnpm test src/features/matchup`

Expected: PASS。

Run: `grep -rn "formatWins\|expected_wins\|穩贏\|必輸\|關鍵\|預期勝類數" src/features/matchup`
Expected: 只有 `MatchupPage.test.tsx` 的 `queryByText(/預期勝類數/)` 一行。

Run: `grep -n "穩贏\|必輸\|關鍵\|expected_wins_a\|opponent_expected_wins" src/test/fixtures.ts`
Expected: 沒有輸出（fixtures 其他 `expected_wins` 屬於 `/api/moves`、`/api/teams`，不動）。

- [ ] **Step 11: 文件**

`README.md`：

第 9 行（`- \`nba-fantasy-analysis\` repo 的 …weekly-matchup-design.md…`）之後加一行：

```markdown
- `nba-fantasy-analysis` repo 的 `docs/superpowers/specs/2026-10-04-matchup-win-probability-design.md`（對戰頁改以本週勝率呈現；本 repo 實作 §5）
```

頁面表「對戰」列整列替換為：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手與本週勝率、11 類目前與預估數量、勝率與標籤（領先／拉鋸／落後）、每日先發（已鎖定的日子淡化）、streaming 建議、本週各組對戰與雙方本週勝率、球員詳細面板 |
```

`docs/superpowers/specs/2026-10-03-valuation-page-design.md`：

- 第 46 行中的 `「對戰」（\`/matchup\`，見 \`nba-fantasy-analysis\` 的 \`2026-10-04-weekly-matchup-design.md\` §6.3）。` 替換為：
  ```markdown
  「對戰」（`/matchup`，見 `nba-fantasy-analysis` 的 `2026-10-04-weekly-matchup-design.md` §6.3，本週勝率版面依 `2026-10-04-matchup-win-probability-design.md` §5）。
  ```
- 第 133 行整行替換為：
  ```markdown
  - `src/features/matchup/`：對戰頁（`/matchup?team=`，`GET /api/matchup`），依 `nba-fantasy-analysis` 的 `docs/superpowers/specs/2026-10-04-weekly-matchup-design.md` §6.3 與 `docs/superpowers/specs/2026-10-04-matchup-win-probability-design.md` §5；隊伍下拉選單共用 `TeamSelect`。
  ```

Run: `grep -n "預期勝類數\|穩贏" README.md`
Expected: 沒有輸出。

- [ ] **Step 12: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 13: Commit**

```bash
git add src/api/schema.d.ts src/test/fixtures.ts src/features/matchup README.md \
        docs/superpowers/specs/2026-10-03-valuation-page-design.md
git commit -F- <<'EOF'
feat: show weekly win probability on the matchup page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: 領先／拉鋸／落後的類別數（頁首與總覽）

**Files:**
- Modify: `src/features/matchup/MatchupHeader.tsx`
- Modify: `src/features/matchup/PairsTable.tsx`
- Modify: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: Task 1 的 `Matchup`（`groups: MatchupGroups | null`）、`MatchupPair.groups_a`、`formatWinProb`、`winTone`、`percent`；fixtures 的 `MATCHUP.groups` 5／4／2、`pairs[0].groups_a` 5／4／2、`pairs[1].groups_a` 3／3／5；測試常數 `RIVAL.groups` 2／4／5。
- Produces: `MatchupHeader` 內部元件 `Groups({ groups }: { groups: NonNullable<Matchup["groups"]> })`（不 export）；總覽表頭 `["對戰", "領先 / 拉鋸 / 落後", "本週勝率"]`。

- [ ] **Step 1: 寫失敗的測試**

`src/features/matchup/MatchupPage.test.tsx`：

在 `const summary = …` 之後加：

```ts
// 三組計數那一行：數字在各自的 span，以開頭文字找到 <p>，再比對整行文字。
const groupsLine = (s: HTMLElement) => within(s).getByText(/^領先/);
```

`it("shows a skeleton, then the week, opponent, win probability and run time", …)` 中，`本週勝率 57%` 那行之後加：

```ts
    const g = groupsLine(s);
    expect(g).toHaveTextContent(/^領先 5 類 · 拉鋸 4 類 · 落後 2 類$/);
    expect(within(g).getByText("5")).toHaveClass("text-green-600");
    expect(within(g).getByText("4")).toHaveClass("text-muted-foreground");
    expect(within(g).getByText("2")).toHaveClass("text-red-600");
```

`it("an opponent without a win probability shows 本週勝率 —", …)` 中，`expect(el).not.toHaveClass("text-red-600");` 之後加：

```ts
    expect(groupsLine(s)).toHaveTextContent(/^領先 5 類 · 拉鋸 4 類 · 落後 2 類$/); // groups 與 win_prob 無關，照常顯示
```

`it("playoff opponent undecided shows 季後賽對手未定 instead of the opponent", …)` 最後加：

```ts
    expect(within(s).queryByText(/^領先/)).not.toBeInTheDocument();
```

`it("switching team writes ?team= …", …)` 中，`本週勝率 43%` 那行之後加：

```ts
    expect(groupsLine(s)).toHaveTextContent(/^領先 2 類 · 拉鋸 4 類 · 落後 5 類$/);
```

`it("lists this week's pairs with both win probabilities and the higher side bold", …)` 中三行

```ts
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["對戰", "本週勝率"]);
    expect(rowTexts(table, 1)).toEqual(["Chris vs Rival", "57% : 43%"]);
    expect(rowTexts(table, 2)).toEqual(["IU 信徒 vs Bench Mob", "38% : 62%"]);
```

替換為：

```ts
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent))
      .toEqual(["對戰", "領先 / 拉鋸 / 落後", "本週勝率"]);
    expect(rowTexts(table, 1)).toEqual(["Chris vs Rival", "5 / 4 / 2", "57% : 43%"]);
    expect(rowTexts(table, 2)).toEqual(["IU 信徒 vs Bench Mob", "3 / 3 / 5", "38% : 62%"]);
```

`it("playoff opponent undecided still shows the lineup and the pairs as returned", …)` 中

```ts
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "38% : 62%"]);
```

替換為：

```ts
    expect(rowTexts(pairs, 1)).toEqual(["IU 信徒 vs Bench Mob", "3 / 3 / 5", "38% : 62%"]);
```

（`pairs round from team_a's side …` 只比對最後一欄，不需改。）

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。`groupsLine` 找不到 `/^領先/`；總覽表頭仍為兩欄。

- [ ] **Step 3: 實作**

`src/features/matchup/MatchupHeader.tsx` 整檔替換為：

```tsx
import { Notice } from "@/features/moves/MovesHeader";
import { cn } from "@/lib/utils";
import { formatWinProb, winTone } from "./format";
import type { Matchup } from "./queries";

// 三組類別數（API 依各類勝率分組；勝率為 null 的類別不計，相加可能小於 11）：數字綠、灰、紅。
function Groups({ groups: g }: { groups: NonNullable<Matchup["groups"]> }) {
  return (
    <p className="text-sm">
      {"領先 "}<span className="font-semibold text-green-600">{g.leading}</span>
      {" 類 · 拉鋸 "}<span className="font-semibold text-muted-foreground">{g.tossup}</span>
      {" 類 · 落後 "}<span className="font-semibold text-red-600">{g.trailing}</span>
      {" 類"}
    </p>
  );
}

// 季後賽對手未定（opponent 為 null）時以一句話取代對手、本週勝率與三組類別數。
// 有對手但 win_prob 為 null（分析端以新版重跑前的 run）時顯示「本週勝率 —」、不上色；三組類別數照常（有對手時 API 一定給 groups）。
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
        <>
          <p className="flex items-baseline gap-3">
            <span className="font-semibold">{`對手 ${m.opponent}`}</span>
            <span className={cn("text-4xl font-semibold tabular-nums", winTone(m.win_prob))}>
              {`本週勝率 ${formatWinProb(m.win_prob)}`}
            </span>
          </p>
          {m.groups && <Groups groups={m.groups} />}
        </>
      )}
      {run.rosters_dirty && <Notice>名單檔有未 commit 的修改</Notice>}
    </section>
  );
}
```

`src/features/matchup/PairsTable.tsx` 中

```tsx
    <SimpleTable label="本週對戰總覽" headers={["對戰", "本週勝率"]}>
```

替換為：

```tsx
    <SimpleTable label="本週對戰總覽" headers={["對戰", "領先 / 拉鋸 / 落後", "本週勝率"]}>
```

並把

```tsx
            <Td>{`${p.team_a} vs ${p.team_b}`}</Td>
```

替換為：

```tsx
            <Td>{`${p.team_a} vs ${p.team_b}`}</Td>
            <Td>{`${p.groups_a.leading} / ${p.groups_a.tossup} / ${p.groups_a.trailing}`}</Td>
```

檔頭註解第一行之後（`// 依 API 順序；…` 之後）加一行：

```tsx
// 領先 / 拉鋸 / 落後為 team_a 的類別數（API 的 groups_a）。
```

- [ ] **Step 4: 執行，確認通過**

Run: `pnpm test src/features/matchup`

Expected: PASS。

- [ ] **Step 5: 文件**

`README.md` 頁面表「對戰」列整列替換為：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手、本週勝率與領先／拉鋸／落後的類別數、11 類目前與預估數量、勝率與標籤（領先／拉鋸／落後）、每日先發（已鎖定的日子淡化）、streaming 建議、本週各組對戰（左方隊伍的三組類別數與雙方本週勝率）、球員詳細面板 |
```

- [ ] **Step 6: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

- [ ] **Step 7: Commit**

```bash
git add src/features/matchup README.md
git commit -F- <<'EOF'
feat: show leading, tossup and trailing category counts on the matchup page

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 3: Streaming 改顯示本週勝率變化

**Files:**
- Modify: `src/features/matchup/format.ts`、`src/features/matchup/format.test.ts`
- Modify: `src/features/matchup/StreamTable.tsx`
- Modify: `src/test/fixtures.ts`（`MATCHUP.streams[0].delta`）
- Modify: `src/features/matchup/MatchupPage.test.tsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: Task 1 的 `format.ts`；既有 `formatPct`（`@/features/valuation/format`，`p * 100` 一位小數加 `%`，null 為「—」）。
- Produces: `formatWinChange(d: number): string`（`0.032` → `"+3.2%"`）；Streaming 表頭 `["簽", "丟", "剩餘場數", "本週勝率", "改善最多", "變差最多"]`。

- [ ] **Step 1: 寫失敗的測試**

`src/features/matchup/format.test.ts` 的 import 行替換為：

```ts
import { dayLabel, formatAmount, formatWinChange, formatWinProb, slotLabel, winTone } from "./format";
```

在 `it("colors win probabilities by the shown percent", …)` 之後加：

```ts
  it("formats win probability changes as signed percentage points", () => {
    expect(formatWinChange(0.032)).toBe("+3.2%");
    expect(formatWinChange(0.1)).toBe("+10.0%");
    expect(formatWinChange(0.00004)).toBe("+0.0%"); // 分析端只寫 ΔW > 0；極小值照四捨五入顯示
  });
```

`src/test/fixtures.ts` 的 `MATCHUP.streams` 中 `delta: 0.42,` 改為 `delta: 0.032,`，並在 `streams: [` 上一行加註解：

```ts
  // delta 為本週勝率變化 ΔW（0–1 的機率差；0.032 ＝ 3.2 個百分點）。
```

`src/features/matchup/MatchupPage.test.tsx` 的 `it("lists streaming suggestions with the weekly add limit", …)` 中

```ts
      .toEqual(["簽", "丟", "剩餘場數", "ΔE", "改善最多", "變差最多"]);
    expect(rowTexts(table, 1)).toEqual(["Free Agent", "999", "3", "+0.42", "BLK", "TO"]);
```

替換為：

```ts
      .toEqual(["簽", "丟", "剩餘場數", "本週勝率", "改善最多", "變差最多"]);
    expect(rowTexts(table, 1)).toEqual(["Free Agent", "999", "3", "+3.2%", "BLK", "TO"]);
```

- [ ] **Step 2: 執行，確認失敗**

Run: `pnpm test src/features/matchup`

Expected: FAIL。`formatWinChange` 不是 export；Streaming 表頭仍為「ΔE」、值為 `+0.03`。

- [ ] **Step 3: 實作**

`src/features/matchup/format.ts` 中 `winTone` 之後加：

```ts
/** Streaming 的本週勝率變化 ΔW（0–1）：百分點、一位小數、帶正負號（勝率 spec §5：0.032 → "+3.2%"）。 */
export const formatWinChange = (d: number) => `${d > 0 ? "+" : ""}${formatPct(d)}`;
```

`src/features/matchup/StreamTable.tsx` 整檔替換為：

```tsx
import { categoryLabel } from "@/features/moves/format";
import { PlayerName } from "@/features/moves/PlayerName";
import { SimpleTable, Td } from "@/features/moves/SimpleTable";
import { formatWinChange } from "./format";
import type { Matchup } from "./queries";

const HEADERS = ["簽", "丟", "剩餘場數", "本週勝率", "改善最多", "變差最多"];

// 「本週勝率」欄為簽人後本週勝率的變化 ΔW（API 的 delta），以百分點顯示。
export function StreamTable({ rows, onSelect }: { rows: Matchup["streams"]; onSelect?: (playerId: string) => void }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">沒有建議</p>;
  return (
    <SimpleTable label="Streaming 建議" headers={HEADERS}>
      {rows.map((s) => (
        <tr key={s.rank} className="border-b">
          <Td><PlayerName player={s.add} onSelect={onSelect} /></Td>
          <Td><PlayerName player={s.drop} onSelect={onSelect} /></Td>
          <Td>{s.add_games}</Td>
          <Td>{formatWinChange(s.delta)}</Td>
          <Td>{categoryLabel(s.gain_cat)}</Td>
          <Td>{categoryLabel(s.loss_cat)}</Td>
        </tr>
      ))}
    </SimpleTable>
  );
}
```

- [ ] **Step 4: 執行，確認通過**

Run: `pnpm test src/features/matchup`

Expected: PASS。

Run: `grep -rn "ΔE\|formatDelta" src/features/matchup`
Expected: 沒有輸出（`formatDelta` 仍在 `features/moves`，交易建議頁使用，保留）。

- [ ] **Step 5: 文件**

`README.md` 頁面表「對戰」列整列替換為：

```markdown
| 對戰 | `/matchup` | 最新一次 `nba-analysis matchup` 的本週對戰：任一隊（`?team=`，預設我的隊）的週次、對手、本週勝率與領先／拉鋸／落後的類別數、11 類目前與預估數量、勝率與標籤（領先／拉鋸／落後）、每日先發（已鎖定的日子淡化）、streaming 建議（依本週勝率變化）、本週各組對戰（左方隊伍的三組類別數與雙方本週勝率）、球員詳細面板 |
```

- [ ] **Step 6: 全部驗證**

Run: `pnpm test && pnpm build && pnpm lint`

Expected: 全部 PASS，無 act warning。

Run: `git status --porcelain`
Expected: 只有本 task 改的檔案。

- [ ] **Step 7: Commit**

```bash
git add src/features/matchup src/test/fixtures.ts README.md
git commit -F- <<'EOF'
feat: rank streaming suggestions by weekly win probability change

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

## 待使用者確認

1. **配色與粗體以「畫面上的整數」判斷**：本計畫讓 `0.504` 顯示 `50%` 且不上色、總覽兩邊都不粗體；`0.506` 顯示 `51%` 為綠。另一種做法是以原始值判斷（`0.504` 顯示 `50%` 卻是綠色）。spec「＝ 50% 不上色」兩種讀法都可，本計畫選前者，避免「50% 卻是綠」。
2. **總覽右邊的數字 ＝ 100 − 左邊**：`win_prob_a` ＝ `0.125` 時顯示 `13% : 87%`，而不是把 `0.875` 各自四捨五入成 `88%`（相加 101）。代價是右邊不直接取 API 的 `win_prob_b`（兩者數學上等價）。
3. **分析端以新版重跑前的過渡期**：有對手但 `win_prob` 為 null 時，API 不列任何 `pairs`，總覽會顯示「沒有已確定的對戰」，字面上不精確（對戰其實已確定，只是還沒有勝率）。本計畫不另加文案；重跑 `nba-analysis matchup` 後即恢復。若要改成例如「尚未計算本週勝率」，需判斷「`opponent` 有值且 `win_prob` 為 null」。
4. **Streaming 的極小變化與舊資料**：ΔW 極小（< 0.05 個百分點）時顯示 `+0.0%`；過渡期舊 run 的 `delta` 仍是 ΔE（例如 `0.42`），網頁會顯示成 `+42.0%`（API plan 待確認第 4 點，API 無法分辨）。本計畫兩者都不處理。
5. **類別表勝率欄的小數**：spec 說「所有百分比都取整數」，但同時說類別表「欄位不變」。本計畫維持類別表勝率欄一位小數（例如 `71.0%`，沿用 `formatPct`，與交易建議頁一致），只有頁首、總覽的本週勝率取整數。若類別表也要改整數，`CategoryTable` 改用 `formatWinProb`，並更新測試預期值。
