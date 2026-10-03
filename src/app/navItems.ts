import { ArrowLeftRight, type LucideIcon, Swords, Table2, Users } from "lucide-react";

export const NAV_ITEMS: readonly { path: string; label: string; icon: LucideIcon }[] = [
  { path: "/valuations", label: "球員估值", icon: Table2 },
  { path: "/moves", label: "交易建議", icon: ArrowLeftRight },
  { path: "/teams", label: "隊伍", icon: Users },
  { path: "/matchup", label: "對戰", icon: Swords },
];
