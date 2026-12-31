import { Link, useRouterState } from "@tanstack/react-router";
import {
  ClipboardCheck,
  Eye,
  FileText,
  LayoutDashboard,
  MessageSquareText,
} from "lucide-react";

import { cn } from "@/lib/utils";

export function RequestNav({
  requestId,
  counts,
}: {
  requestId: string;
  counts?: {
    messages?: number;
    requirements?: number;
    missingDecisions?: number;
  };
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const base = `/requests/${requestId}`;

  const tabs = [
    {
      label: "Overview",
      to: "/requests/$requestId" as const,
      active: pathname === base || pathname === `${base}/`,
      Icon: LayoutDashboard,
    },
    {
      label: "Source messages",
      to: "/requests/$requestId/source" as const,
      active: pathname.startsWith(`${base}/source`),
      Icon: MessageSquareText,
      count: counts?.messages,
    },
    {
      label: "Requirement review",
      to: "/requests/$requestId/review" as const,
      active: pathname.startsWith(`${base}/review`),
      Icon: ClipboardCheck,
      count: counts?.requirements,
    },
    {
      label: "Project brief",
      to: "/requests/$requestId/brief" as const,
      active:
        pathname === `${base}/brief` || pathname === `${base}/brief/`,
      Icon: FileText,
    },
    {
      label: "Preview",
      to: "/requests/$requestId/brief/preview" as const,
      active: pathname.startsWith(`${base}/brief/preview`),
      Icon: Eye,
    },
  ];

  return (
    <nav
      aria-label="Project sections"
      className="mb-8 flex flex-wrap gap-x-1 gap-y-1 border-b border-rule pb-px print:hidden"
    >
      {tabs.map(({ label, to, active, Icon, count }) => (
        <Link
          key={to}
          to={to}
          params={{ requestId }}
          aria-current={active ? "page" : undefined}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap lg:px-3 lg:py-2.5",
            active
              ? "border-ink text-ink"
              : "border-transparent text-ink-muted hover:border-rule-strong hover:text-ink",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{label}</span>
          {typeof count === "number" && (
            <span className="ml-0.5 rounded-full bg-surface-sunken px-1.5 py-0.5 text-xs text-ink-muted">
              {count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
