import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { useAuth } from "@/lib/auth/auth-context";
import { useAppConfig } from "@/lib/config/app-config-context";
import { DataModeIndicator } from "./data-mode-indicator";
import { ThemeToggle } from "./theme-toggle";

export function TopBar() {
  const config = useAppConfig();
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="border-b border-rule bg-surface-raised print:hidden">
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6">
        <Link
          to="/"
          className="min-w-0 truncate font-display text-heading font-semibold tracking-tight text-ink"
        >
          ScopeTrace
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <DataModeIndicator />
          {config.dataMode === "api" && isAuthenticated && user && (
            <div className="hidden items-center gap-2 sm:flex">
              <span
                className="max-w-[160px] truncate text-xs text-ink-muted"
                title={user.email}
              >
                {user.email}
              </span>
              <button
                type="button"
                onClick={() => {
                  logout();
                  void navigate({ to: "/login" });
                }}
                className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-surface-sunken"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          )}
          {config.dataMode === "api" && !isAuthenticated && (
            <Link
              to="/login"
              className="rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-surface-sunken whitespace-nowrap"
            >
              Sign in
            </Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
