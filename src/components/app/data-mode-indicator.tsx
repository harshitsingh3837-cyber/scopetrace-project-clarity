import { FlaskConical, Server } from "lucide-react";

import { useAppConfig } from "@/lib/config/app-config-context";
import { describeDataMode } from "@/lib/config/env";
import { cn } from "@/lib/utils";

/** Always-visible statement of where the data on screen comes from. */
export function DataModeIndicator({ className }: { className?: string }) {
  const config = useAppConfig();
  const isMock = config.dataMode === "mock";
  const Icon = isMock ? FlaskConical : Server;

  return (
    <span
      data-testid="data-mode-indicator"
      data-mode={config.dataMode}
      title={isMock ? "Data comes from in-memory fixtures" : config.apiBaseUrl}
      className={cn(
        "inline-flex min-w-0 items-center gap-1.5 border px-2 py-1 font-mono text-label",
        isMock
          ? "border-dashed border-status-unclear bg-status-unclear-surface text-status-unclear"
          : "border-rule-strong bg-surface-raised text-ink",
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{describeDataMode(config)}</span>
    </span>
  );
}
