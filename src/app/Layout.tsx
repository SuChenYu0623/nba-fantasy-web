import { NavLink, Outlet } from "react-router";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./navItems";

export function Layout() {
  return (
    <div className="flex h-screen bg-background text-foreground">
      <nav aria-label="功能" className="w-48 shrink-0 border-r bg-muted/40 p-3">
        <div className="mb-4 px-2 text-sm font-semibold">NBA Fantasy</div>
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
                    isActive ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                  )
                }
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="min-w-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
