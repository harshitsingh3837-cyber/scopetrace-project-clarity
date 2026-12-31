import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  FileSearch,
  RefreshCw,
  ShieldAlert,
  WifiOff,
} from "lucide-react";
import type { ReactNode } from "react";

import { HttpServiceError } from "@/lib/services/http-service";

export function formatShortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-rule bg-surface-raised p-8"
    >
      <div className="space-y-3">
        <div className="h-4 w-40 animate-pulse rounded bg-surface-sunken" />
        <div className="h-3 w-full max-w-md animate-pulse rounded bg-surface-sunken" />
        <div className="h-3 w-3/4 max-w-sm animate-pulse rounded bg-surface-sunken" />
      </div>
      <p className="mt-5 text-sm text-ink-muted">{message}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-rule-strong bg-surface-raised px-6 py-14 text-center">
      {icon && (
        <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
          {icon}
        </div>
      )}
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

function describeError(error: unknown, fallbackTitle: string) {
  if (error instanceof HttpServiceError) {
    if (error.kind === "unauthorized") {
      return {
        title: "Authentication required",
        badge: "HTTP 401",
        Icon: ShieldAlert,
        message: error.message,
      };
    }
    if (error.kind === "forbidden") {
      return {
        title: "Access denied",
        badge: "HTTP 403",
        Icon: ShieldAlert,
        message: error.message,
      };
    }
    if (error.kind === "not-found") {
      return {
        title: "Not found",
        badge: "Missing record",
        Icon: FileSearch,
        message: error.message,
      };
    }
    if (error.kind === "conflict") {
      return {
        title: "Conflict",
        badge: "HTTP 409",
        Icon: AlertTriangle,
        message: error.message,
      };
    }
    if (error.kind === "rate-limited") {
      return {
        title: "Rate limit reached",
        badge: "HTTP 429",
        Icon: AlertTriangle,
        message: error.message,
      };
    }
    if (error.kind === "integrity") {
      return {
        title: "Data integrity error",
        badge: "Integrity check failed",
        Icon: ShieldAlert,
        message: error.message,
      };
    }
    if (error.kind === "network" || error.kind === "timeout") {
      return {
        title: error.kind === "timeout" ? "Request timed out" : "Connection failed",
        badge: error.kind === "timeout" ? "Timeout" : "Network error",
        Icon: WifiOff,
        message: error.message,
      };
    }
    if (error.kind === "validation") {
      return {
        title: "Validation error",
        badge: "Invalid request",
        Icon: AlertTriangle,
        message: error.message,
      };
    }
    return {
      title: "Server error",
      badge: error.status ? `HTTP ${error.status}` : "Server error",
      Icon: AlertTriangle,
      message: error.message,
    };
  }

  const rawMessage =
    error instanceof Error
      ? error.message
      : "An unexpected error occurred. Please try again.";

  const isIntegrity = /integrity/i.test(rawMessage);
  const isNotFound = /not found/i.test(rawMessage);

  return {
    title: isIntegrity
      ? "Data integrity error"
      : isNotFound
        ? "Not found"
        : fallbackTitle,
    badge: isIntegrity
      ? "Integrity check failed"
      : isNotFound
        ? "Missing record"
        : "Error",
    Icon: isIntegrity ? ShieldAlert : isNotFound ? FileSearch : AlertTriangle,
    message: rawMessage,
  };
}

export function ErrorState({
  title = "Something went wrong",
  error,
  onRetry,
  backTo,
  backLabel = "Back to requests",
}: {
  title?: string;
  error: unknown;
  onRetry?: () => void;
  backTo?: "/";
  backLabel?: string;
}) {
  const details = describeError(error, title);
  const Icon = details.Icon;

  return (
    <div
      role="alert"
      className="rounded-xl border border-status-missing/35 bg-status-missing-surface p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-status-missing">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wider text-status-missing">
            {details.badge}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-ink">
            {details.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted break-words">
            {details.message}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Try again
              </button>
            )}
            {backTo && (
              <Link
                to={backTo}
                className="inline-flex items-center rounded-lg border border-rule-strong bg-surface-raised px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-sunken"
              >
                {backLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
