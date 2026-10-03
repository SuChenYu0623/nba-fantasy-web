import { Button } from "@/components/ui/button";

export type Mode = "projection" | "actual";

const MODES: [Mode, string][] = [["projection", "預測"], ["actual", "本季實際"]];

export function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="模式">
      {MODES.map(([value, label]) => (
        <Button
          key={value}
          size="sm"
          variant={mode === value ? "default" : "outline"}
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
