import { Link } from "@tanstack/react-router";

import { DataModeIndicator } from "./data-mode-indicator";
import { ThemeToggle } from "./theme-toggle";

export function TopBar() {
  return (
    <header className="border-b border-rule bg-surface-raised">
      <div className="mx-auto grid h-14 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="min-w-0 truncate font-display text-heading font-semibold tracking-tight text-ink"
        >
          ScopeTrace
        </Link>
        <div className="flex min-w-0 items-center gap-2">
          <DataModeIndicator />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
