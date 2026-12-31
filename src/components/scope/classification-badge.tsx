import { AlertCircle, Ban, CheckCircle2, HelpCircle } from "lucide-react";

import type { RequirementClassification } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const CLASSIFICATION_META: Record<
  RequirementClassification,
  {
    label: string;
    Icon: typeof CheckCircle2;
    className: string;
  }
> = {
  confirmed: {
    label: "Confirmed",
    Icon: CheckCircle2,
    className:
      "border-status-confirmed/35 bg-status-confirmed-surface text-status-confirmed",
  },
  unclear: {
    label: "Unclear",
    Icon: HelpCircle,
    className:
      "border-status-unclear/35 bg-status-unclear-surface text-status-unclear",
  },
  "out-of-scope": {
    label: "Out of scope",
    Icon: Ban,
    className:
      "border-status-out-of-scope/35 bg-status-out-of-scope-surface text-status-out-of-scope",
  },
};

export function ClassificationBadge({
  classification,
  className,
}: {
  classification: RequirementClassification;
  className?: string;
}) {
  const { label, Icon, className: tone } = CLASSIFICATION_META[classification];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tone,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function MissingDecisionBadge({
  resolved,
  className,
}: {
  resolved?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        resolved
          ? "border-rule bg-surface-sunken text-ink-muted"
          : "border-status-missing/35 bg-status-missing-surface text-status-missing",
        className,
      )}
    >
      {resolved ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{resolved ? "Resolved decision" : "Missing decision"}</span>
    </span>
  );
}
