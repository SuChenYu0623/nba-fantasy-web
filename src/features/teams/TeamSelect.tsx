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
