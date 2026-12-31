import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Printer } from "lucide-react";

import { RequestNav } from "@/components/scope/request-nav";
import {
  EmptyState,
  ErrorState,
  formatDateTime,
  LoadingState,
} from "@/components/scope/state-feedback";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/requests/$requestId/brief/preview")({
  component: BriefPreviewPage,
});

function BriefPreviewPage() {
  const { requestId } = Route.useParams();
  const service = useScopeTraceService();

  const {
    data: requestData,
    isPending: requestPending,
    isError: requestIsError,
    error: requestError,
    refetch: refetchRequest,
  } = useQuery({
    queryKey: ["request", requestId],
    queryFn: () => service.getRequest(requestId),
  });

  const {
    data: brief,
    isPending: briefPending,
    isError: briefIsError,
    error: briefError,
    refetch: refetchBrief,
  } = useQuery({
    queryKey: ["brief", requestId],
    queryFn: () => service.getBrief(requestId),
  });

  if (requestPending || briefPending) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
        <LoadingState message="Loading brief preview..." />
      </main>
    );
  }

  if (requestIsError || briefIsError) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
        <ErrorState
          title="Could not load brief preview"
          error={requestIsError ? requestError : briefError}
          onRetry={() => {
            void refetchRequest();
            void refetchBrief();
          }}
          backTo="/"
        />
      </main>
    );
  }

  if (!requestData) return null;

  const { request, messages, requirements, missingDecisions } = requestData;

  if (!brief) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="print:hidden">
          <Link
            to="/requests/$requestId/brief"
            params={{ requestId }}
            className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Project Brief
          </Link>

          <RequestNav
            requestId={requestId}
            counts={{
              messages: messages.length,
              requirements: requirements.length,
              missingDecisions: missingDecisions.length,
            }}
          />
        </div>

        <EmptyState
          title="No project brief available"
          description="Generate a project brief before opening the read-only preview."
          action={
            <Link
              to="/requests/$requestId/brief"
              params={{ requestId }}
              className="inline-flex rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised"
            >
              Go to Project Brief
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12 print:max-w-none print:p-0">
      <div className="print:hidden">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/requests/$requestId/brief"
            params={{ requestId }}
            className="inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Project Brief
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print / Save as PDF
          </button>
        </div>

        <RequestNav
          requestId={requestId}
          counts={{
            messages: messages.length,
            requirements: requirements.length,
            missingDecisions: missingDecisions.length,
          }}
        />
      </div>

      <article className="space-y-9 rounded-xl border border-rule bg-surface-raised p-6 text-ink shadow-xs sm:p-10 print:space-y-7 print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none">
        <header className="break-inside-avoid border-b border-rule pb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            ScopeTrace · Project Brief
          </p>

          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {request.title}
          </h1>

          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="inline text-ink-muted">Client: </dt>
              <dd className="inline font-medium text-ink">
                {request.clientName}
              </dd>
            </div>
            <div>
              <dt className="inline text-ink-muted">Generated: </dt>
              <dd className="inline font-medium text-ink">
                <time dateTime={brief.generatedAt}>
                  {formatDateTime(brief.generatedAt)}
                </time>
              </dd>
            </div>
          </dl>

          {brief.stale && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-status-unclear/40 bg-status-unclear-surface px-4 py-3 text-sm text-ink print:border-rule">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-status-unclear"
                aria-hidden="true"
              />
              <p>
                This brief may be outdated. Review the latest project
                information before sharing it with the client.
              </p>
            </div>
          )}
        </header>

        <section className="break-inside-avoid">
          <h2 className="mb-3 break-after-avoid text-xl font-semibold text-ink">
            1. Project Summary
          </h2>
          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-ink-muted sm:text-base">
            {brief.summary}
          </p>
        </section>

        <section>
          <h2 className="mb-4 break-after-avoid text-xl font-semibold text-ink">
            2. Deliverables ({brief.deliverables.length})
          </h2>

          {brief.deliverables.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No deliverables identified.
            </p>
          ) : (
            <div className="space-y-4">
              {brief.deliverables.map((item, index) => (
                <div
                  key={item.id}
                  className="break-inside-avoid border-b border-rule pb-4 last:border-b-0"
                >
                  <h3 className="font-semibold text-ink">
                    {index + 1}. {item.title}
                  </h3>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-ink-muted">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="break-inside-avoid">
          <h2 className="mb-4 break-after-avoid text-xl font-semibold text-ink">
            3. Clarification Questions ({brief.questions.length})
          </h2>

          {brief.questions.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No clarification questions.
            </p>
          ) : (
            <ol className="list-decimal space-y-2.5 pl-6">
              {brief.questions.map((item) => (
                <li
                  key={item.id}
                  className="break-inside-avoid text-sm leading-6 text-ink"
                >
                  <span>{item.question}</span>
                  {item.answered && (
                    <span className="ml-2 text-xs text-ink-muted">
                      (Answered)
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="break-inside-avoid">
          <h2 className="mb-4 break-after-avoid text-xl font-semibold text-ink">
            4. Out of Scope ({brief.exclusions.length})
          </h2>

          {brief.exclusions.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No exclusions identified.
            </p>
          ) : (
            <ul className="list-disc space-y-2 pl-6">
              {brief.exclusions.map((item) => (
                <li
                  key={item.id}
                  className="break-inside-avoid text-sm leading-6 text-ink"
                >
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="break-inside-avoid">
          <h2 className="mb-4 break-after-avoid text-xl font-semibold text-ink">
            5. Completion Checklist ({brief.checklist.length})
          </h2>

          {brief.checklist.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No checklist items generated.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {brief.checklist.map((item) => (
                <li
                  key={item.id}
                  className="flex break-inside-avoid items-start gap-2.5 text-sm leading-6 text-ink"
                >
                  <span aria-hidden="true" className="mt-0.5 text-base leading-none">
                    {item.done ? "☑" : "☐"}
                  </span>
                  <span className={item.done ? "line-through text-ink-muted" : ""}>
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="break-inside-avoid border-t border-rule pt-6 text-xs leading-relaxed text-ink-muted">
          Prepared with ScopeTrace. Every deliverable and exclusion is traced to
          an original client quotation. Review all clarification questions with
          the client before confirming project scope.
        </footer>
      </article>
    </main>
  );
}
