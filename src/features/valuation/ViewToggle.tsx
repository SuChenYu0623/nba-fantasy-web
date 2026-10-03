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
