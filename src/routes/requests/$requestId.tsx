import {
  createFileRoute,
  Link,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { ChannelLabel } from "@/components/scope/channel-label";
import {
  ClassificationBadge,
  MissingDecisionBadge,
} from "@/components/scope/classification-badge";
import { RequestNav } from "@/components/scope/request-nav";
import {
  EmptyState,
  ErrorState,
  formatShortDate,
  LoadingState,
} from "@/components/scope/state-feedback";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/requests/$requestId")({
  component: RequestDetailsPage,
});

function RequestDetailsPage() {
  const { requestId } = Route.useParams();
  const service = useScopeTraceService();

  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const {
    data,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["request", requestId],
    queryFn: () => service.getRequest(requestId),
  });

  const isOverview =
    pathname === `/requests/${requestId}` ||
    pathname === `/requests/${requestId}/`;

  if (!isOverview) {
    return <Outlet />;
  }

  if (isPending) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <LoadingState message="Loading project details..." />
      </main>
    );
  }

  if (isError) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ErrorState
          title="Could not load project"
          error={error}
          onRetry={() => void refetch()}
          backTo="/"
        />
      </main>
    );
  }

  if (!data) return null;

  const { request, messages, requirements, missingDecisions } = data;

  const confirmedCount = requirements.filter(
    (item) => item.classification === "confirmed",
  ).length;
  const unclearCount = requirements.filter(
    (item) => item.classification === "unclear",
  ).length;
  const outOfScopeCount = requirements.filter(
    (item) => item.classification === "out-of-scope",
  ).length;
  const unresolvedCount = missingDecisions.filter(
    (item) => !item.resolved,
  ).length;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to requests
      </Link>

      <header className="mb-6">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          Project details
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {request.title}
        </h1>
        <p className="mt-2 text-sm text-ink-muted sm:text-base">
          Client: <span className="font-medium text-ink">{request.clientName}</span>{" "}
          · Updated {formatShortDate(request.updatedAt)}
        </p>
      </header>

      <RequestNav
        requestId={requestId}
        counts={{
          messages: messages.length,
          requirements: requirements.length,
          missingDecisions: missingDecisions.length,
        }}
      />

      <section
        aria-label="Project summary metrics"
        className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Confirmed
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-confirmed">
            {confirmedCount}
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Unclear
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-unclear">
            {unclearCount}
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Out of scope
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-out-of-scope">
            {outOfScopeCount}
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-status-missing/40 bg-status-missing-surface/60 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-status-missing">
            Open decisions
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-missing">
            {unresolvedCount}
          </p>
        </div>
      </section>

      <section className="mb-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            Source messages ({messages.length})
          </h2>
          <Link
            to="/requests/$requestId/source"
            params={{ requestId }}
            className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline"
          >
            Manage messages
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {messages.length === 0 ? (
          <EmptyState
            title="No source messages"
            description="No client messages have been added to this request yet."
          />
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <article
                key={message.id}
                className="rounded-xl border border-rule bg-surface-raised p-5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                  <span className="text-sm font-semibold text-ink">
                    {message.sender}
                  </span>
                  <span className="inline-flex items-center gap-2 text-xs text-ink-muted">
                    <ChannelLabel channel={message.channel} />
                    <span>·</span>
                    <time dateTime={message.sentAt}>
                      {formatShortDate(message.sentAt)}
                    </time>
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words font-mono text-sm leading-7 text-ink">
                  {message.text}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mb-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            Requirements ({requirements.length})
          </h2>
          <Link
            to="/requests/$requestId/review"
            params={{ requestId }}
            className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline"
          >
            Review requirements
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {requirements.length === 0 ? (
          <p className="rounded-xl border border-dashed border-rule bg-surface-raised p-5 text-sm text-ink-muted">
            No requirements available yet. Open Requirement Review to extract or
            add evidence-backed requirements.
          </p>
        ) : (
          <div className="space-y-3">
            {requirements.map((requirement) => (
              <article
                key={requirement.id}
                className="rounded-xl border border-rule bg-surface-raised p-5"
              >
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <ClassificationBadge
                    classification={requirement.classification}
                  />
                  {requirement.reviewed && (
                    <span className="text-xs text-ink-muted">Reviewed</span>
                  )}
                </div>
                <p className="font-medium text-ink">
                  {requirement.description}
                </p>
                <blockquote className="mt-3 rounded-r-md border-l-2 border-quote-rule bg-quote px-3.5 py-2 font-mono text-sm text-quote-foreground whitespace-pre-wrap break-words">
                  {requirement.quotation}
                </blockquote>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            Missing decisions ({missingDecisions.length})
          </h2>
          <Link
            to="/requests/$requestId/review"
            params={{ requestId }}
            className="inline-flex items-center gap-1 text-sm font-medium text-link hover:underline"
          >
            Manage decisions
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {missingDecisions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-rule bg-surface-raised p-5 text-sm text-ink-muted">
            No missing decisions identified.
          </p>
        ) : (
          <div className="space-y-3">
            {missingDecisions.map((decision) => (
              <article
                key={decision.id}
                className="rounded-xl border border-dashed border-status-missing/40 bg-surface-raised p-5"
              >
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <MissingDecisionBadge resolved={decision.resolved} />
                  <span className="text-xs text-ink-muted">
                    No client statement
                  </span>
                </div>
                <h3 className="font-medium text-ink">
                  {decision.description}
                </h3>
                <p className="mt-1.5 text-sm text-ink-muted">
                  {decision.reason}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
