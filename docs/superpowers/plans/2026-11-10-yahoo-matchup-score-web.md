# 當週真實比分與坐板凳建議（web）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 對戰頁的每日先發表標出「建議坐板凳 +x%」；抓不到 Yahoo 比分的日子顯示「今日無建議」與原因，並收起所有建議區塊。

**Architecture:** 只改顯示。`LineupTable` 讀 `bench_gain`；`MatchupHeader` 與 `MatchupPage` 依 `unavailable_reason` 切換。型別由 `gen:api` 從新版 API 產生。

**Tech Stack:** React、TypeScript、Vite、Tailwind、TanStack Query、openapi-fetch、vitest、Testing Library、msw

**Spec:** `../nba-fantasy-analysis/docs/superpowers/specs/2026-11-09-yahoo-matchup-score-design.md` §5.5（含「2026-11-10 定案」）

## Global Constraints

- 前置條件：API plan（`../nba-fantasy-api/docs/superpowers/plans/2026-11-10-yahoo-matchup-score-api.md`）已完成。使用者的 58000 可能還在跑舊版：由 controller 在別的 port（例如 58001）臨時啟動新版 API，執行 `pnpm exec openapi-typescript http://127.0.0.1:58001/openapi.json -o src/api/schema.d.ts`，用完關掉。
- 分支：先問使用者，再從 `nba-fantasy-web` 的 main 開 `feat/yahoo-matchup-score`。
- commit message、code comment 用繁體中文（台灣用語），技術術語保持原文。commit 結尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。
- 不新增依賴套件。
- API 介面（`GET /api/matchup`）：`run.open_from: string | null`、`unavailable_reason: string | null`（非 null 時 `groups` 為 null）、`lineup.players[].bench_gain: Record<日期, number>`（0–1）。
- 文字（照抄）：
  - 坐板凳格子第二行：`建議坐板凳 ${formatWinChange(gain)}`，例如 `建議坐板凳 +1.4%`，class `text-green-600 text-xs`，獨立一行（`block`）。
  - 今日無建議：勝率位置顯示 `今日無建議`（沿用原本 `text-4xl font-semibold` 的樣式，不上色），下一行是 `unavailable_reason` 原文。
- 今日無建議時不顯示的區塊：`類別`、`每日先發`、`Streaming 建議`、`換人試算`；`本週對戰總覽` 照常。
- 測試指令：`pnpm test`、`pnpm lint`、`pnpm build`

## Review Focus

1. `bench_gain` 有值但當天 slot 不是 BN（資料不一致）→ 仍照 slot 顯示，並在下一行顯示建議。不特別處理，也不能壞掉。`LineupTable` 只看 `bench_gain[day]` 是否存在。
2. 今日無建議時頁面不能呼叫 `/api/matchup/swaps`（換人試算區塊沒有渲染）。`no advice today hides the advice sections` 以 msw 記錄請求並斷言沒有呼叫。
3. 對手未定（`opponent` 為 null）的既有畫面不受影響：`unavailable_reason` 為 null 時走原本的分支。既有測試 `playoff opponent undecided ...` 維持通過。
4. 切換到其他隊（沒有 `unavailable_reason`）時，各區塊恢復顯示。`switching from a no-advice team to another team shows the sections again`
5. 0.0149 這種值的顯示和 Streaming 的 ΔW 一致：一律用 `formatWinChange`，不要自己寫格式。

---

### Task 1: 型別與坐板凳格子

**Files:**
- Modify: `src/api/schema.d.ts`（`gen:api` 產生，不手改）
- Modify: `src/test/fixtures.ts`：`MATCHUP.run.open_from = "2026-11-05"`、`MATCHUP.unavailable_reason = null`、每位球員 `bench_gain: {}`；新增 `MATCHUP_UNAVAILABLE`（見 Task 2）
- Modify: `src/features/matchup/LineupTable.tsx`
- Test: `src/features/matchup/MatchupPage.test.tsx`

- [ ] **Step 1: 產生型別、補 fixture**

照 Global Constraints 產生 `schema.d.ts`，補齊 fixture 的新欄位；`pnpm build` 通過（型別檢查）。

- [ ] **Step 2: 寫失敗的測試**

```tsx
it("a bench suggestion shows 建議坐板凳 with the win change under 板凳", async () => {
  const [guard, ...rest] = MATCHUP.lineup.players;
  withMatchup({ ...MATCHUP, lineup: { ...MATCHUP.lineup,
    players: [{ ...guard, bench_gain: { "2026-11-07": 0.014 } }, ...rest] } });
  renderAt("/matchup");
  const table = await screen.findByRole("table", { name: "每日先發" });
  expect(rowTexts(table, 1)[7]).toBe("板凳建議坐板凳 +1.4%");
  expect(within(table).getByText("建議坐板凳 +1.4%")).toHaveClass("text-green-600");
});
```

既有的 `lists each day's slot with 板凳 for bench and blanks for no game` 不改：沒有 `bench_gain` 的板凳仍只顯示「板凳」。

- [ ] **Step 3: 跑測試確認失敗**

Run: `pnpm test -- src/features/matchup/MatchupPage.test.tsx`
Expected: 新測試 FAIL

- [ ] **Step 4: 實作 `LineupTable`**

格子內容為 `slotLabel(...)`，`p.bench_gain[day] !== undefined` 時在後面加一個 `<span className="block text-xs text-green-600">`。

- [ ] **Step 5: 跑測試、lint、build**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: 全部通過

- [ ] **Step 6: Commit**

```bash
git add src/api/schema.d.ts src/test/fixtures.ts src/features/matchup
git commit -m "feat: 每日先發表標出建議坐板凳與本週勝率增量"
```

### Task 2: 今日無建議

**Files:**
- Modify: `src/test/fixtures.ts`（新增 `MATCHUP_UNAVAILABLE`）
- Modify: `src/features/matchup/MatchupHeader.tsx`、`src/features/matchup/MatchupPage.tsx`
- Test: `src/features/matchup/MatchupPage.test.tsx`
- Docs: `README.md` 頁面表「對戰」那列補上「建議坐板凳（附本週勝率增量）」與「抓不到 Yahoo 比分時顯示今日無建議與原因」。

**Interfaces:**
- Produces（fixture）：

```ts
// 抓不到 Yahoo 比分（yahoo score spec §5.5）：我和對手兩隊不出建議，勝率、分組、各類數量與勝率為 null；
// 總覽只剩其他組。
export const MATCHUP_UNAVAILABLE: Matchup = {
  ...MATCHUP,
  run: { ...MATCHUP.run, open_from: "2026-11-04" },
  win_prob: null,
  opponent_win_prob: null,
  groups: null,
  unavailable_reason: "Yahoo 對戰比分抓取失敗：需要人工登入",
  categories: MATCHUP.categories.map((c) => ({ ...c, mine: { actual: null, projected: null },
    opponent: { actual: null, projected: null }, win_prob: null, label: null })),
  lineup: { ...MATCHUP.lineup, recommended_from: null },
  streams: [],
  pairs: [MATCHUP.pairs[1]],
};
```

- [ ] **Step 1: 寫失敗的測試**

```tsx
it("no advice today shows the reason instead of the win probability", async () => {
  withMatchup(MATCHUP_UNAVAILABLE);
  renderAt("/matchup");
  const s = await summary();
  expect(within(s).getByText("對手 Rival")).toBeInTheDocument();
  expect(within(s).getByText("今日無建議")).toBeInTheDocument();
  expect(within(s).getByText("Yahoo 對戰比分抓取失敗：需要人工登入")).toBeInTheDocument();
  expect(within(s).queryByText(/本週勝率/)).toBeNull();
  expect(within(s).queryByText(/^領先/)).toBeNull();
});

it("no advice today hides the advice sections", async () => {
  const swaps: string[] = [];
  server.use(http.get(`${API}/api/matchup/swaps`, ({ request }) => {
    swaps.push(request.url);
    return HttpResponse.json({ detail: "unexpected" }, { status: 500 });
  }));
  withMatchup(MATCHUP_UNAVAILABLE);
  renderAt("/matchup");
  expect(await screen.findByRole("heading", { name: "本週對戰總覽" })).toBeInTheDocument();
  for (const title of ["類別", "每日先發", "Streaming 建議", "換人試算"]) {
    expect(screen.queryByRole("heading", { name: title })).toBeNull();
  }
  expect(swaps).toEqual([]);
});

it("switching from a no-advice team to another team shows the sections again", async () => {
  // 「IU 信徒」是隊伍選單 fixture 中、不在這組對戰的隊。
  const other = { ...MATCHUP, run: { ...MATCHUP.run, team: "IU 信徒" }, opponent: "Bench Mob" };
  server.use(http.get(`${API}/api/matchup`, ({ request }) =>
    HttpResponse.json(teamParam(request) === "IU 信徒" ? other : MATCHUP_UNAVAILABLE)));
  const user = userEvent.setup();
  renderAt("/matchup");
  await screen.findByText("今日無建議");
  await user.selectOptions(await screen.findByRole("combobox", { name: "隊伍" }), "IU 信徒");
  expect(await screen.findByRole("heading", { name: "每日先發" })).toBeInTheDocument();
  expect(screen.queryByText("今日無建議")).toBeNull();
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `pnpm test -- src/features/matchup/MatchupPage.test.tsx`
Expected: 新測試 FAIL

- [ ] **Step 3: 實作**

- `MatchupHeader`：有對手時，`m.unavailable_reason !== null` 就把本週勝率那個 span 換成「今日無建議」，下一行顯示原因，不顯示 `Groups`；否則照舊。
- `MatchupPage`：`const noAdvice = data.unavailable_reason !== null`；四個區塊在 `noAdvice` 時不渲染，`本週對戰總覽` 照常。

- [ ] **Step 4: 跑測試、lint、build**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: 全部通過

- [ ] **Step 5: 更新 README 並 commit**

```bash
git add src README.md
git commit -m "feat: 抓不到 Yahoo 比分時對戰頁顯示今日無建議並收起建議區塊"
```
