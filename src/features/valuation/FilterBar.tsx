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
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={value.hideRostered}
          onCheckedChange={(checked) => onChange({ ...value, hideRostered: checked === true })}
          aria-label="隱藏已被選走的球員"
        />
        隱藏已被選走的球員
      </label>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={value.markRostered}
          onCheckedChange={(checked) => onChange({ ...value, markRostered: checked === true })}
          aria-label="標示已被選走的球員"
        />
        標示已被選走的球員
      </label>
    </div>
  );
}
