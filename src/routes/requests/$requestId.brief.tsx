import { useEffect, useState } from "react";
import {
  createFileRoute,
  Link,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  RefreshCw,
  Save,
  ShieldCheck,
} from "lucide-react";

import { RequestNav } from "@/components/scope/request-nav";
import {
  ErrorState,
  formatDateTime,
  LoadingState,
} from "@/components/scope/state-feedback";
import { hasManualBriefEdits } from "@/lib/domain/rules";
import type { Brief } from "@/lib/domain/types";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/requests/$requestId/brief")({
  component: ProjectBriefPage,
});

function ProjectBriefPage() {
  const { requestId } = Route.useParams();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const service = useScopeTraceService();
  const queryClient = useQueryClient();

  const [draft, setDraft] = useState<Brief | null>(null);
  const [isDirty, setIsDirty] = useState(false);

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

  // Only sync remote brief into draft when there are no unsaved local edits.
  useEffect(() => {
    if (!isDirty) {
      setDraft(brief ?? null);
    }
  }, [brief, isDirty]);

  const generateMutation = useMutation({
    mutationFn: () => service.generateBrief(requestId),
    onSuccess: (generatedBrief) => {
      queryClient.setQueryData(["brief", requestId], generatedBrief);
      setDraft(generatedBrief);
      setIsDirty(false);
    },
  });

  const saveMutation = useMutation({
    mutationFn: (updatedBrief: Brief) =>
      service.saveBrief(requestId, updatedBrief),
    onSuccess: (savedBrief) => {
      queryClient.setQueryData(["brief", requestId], savedBrief);
      setDraft(savedBrief);
      setIsDirty(false);
    },
  });

  if (pathname.startsWith(`/requests/${requestId}/brief/preview`)) {
    return <Outlet />;
  }

  if (requestPending || briefPending) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <LoadingState message="Loading project brief..." />
      </main>
    );
  }

  if (requestIsError || briefIsError) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ErrorState
          title="Could not load project brief"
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

  const updateDraft = (updater: (current: Brief) => Brief) => {
    setIsDirty(true);
    saveMutation.reset();
    setDraft((current) => (current ? updater(current) : current));
  };

  const hasManualEdits = draft ? hasManualBriefEdits(draft) : false;

  const updateDeliverable = (
    id: string,
    field: "title" | "description",
    value: string,
  ) => {
    updateDraft((current) => ({
      ...current,
      deliverables: current.deliverables.map((item) =>
        item.id === id
          ? { ...item, [field]: value, manuallyEdited: true }
          : item,
      ),
    }));
  };

  const updateQuestion = (
    id: string,
    patch: { question?: string; answered?: boolean },
  ) => {
    updateDraft((current) => ({
      ...current,
      questions: current.questions.map((item) =>
        item.id === id
          ? { ...item, ...patch, manuallyEdited: true }
          : item,
      ),
    }));
  };

  const updateExclusion = (id: string, value: string) => {
    updateDraft((current) => ({
      ...current,
      exclusions: current.exclusions.map((item) =>
        item.id === id
          ? { ...item, text: value, manuallyEdited: true }
          : item,
      ),
    }));
  };

  const updateChecklist = (
    id: string,
    patch: { done?: boolean; text?: string },
  ) => {
    updateDraft((current) => ({
      ...current,
      checklist: current.checklist.map((item) =>
        item.id === id
          ? { ...item, ...patch, manuallyEdited: true }
          : item,
      ),
    }));
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <Link
        to="/requests/$requestId"
        params={{ requestId }}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to project
      </Link>

      <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            Editable document
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Project brief
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {request.title} · {request.clientName}
          </p>
          <p className="mt-1.5 max-w-2xl text-sm text-ink-muted">
            Review and refine the generated project brief. Changes are saved
            when you select Save Changes.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {draft && (
            <button
              type="button"
              onClick={() => saveMutation.mutate(draft)}
              disabled={saveMutation.isPending || !isDirty}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saveMutation.isPending ? "Saving..." : "Save Changes"}
            </button>
          )}

          <Link
            to="/requests/$requestId/brief/preview"
            params={{ requestId }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface-raised px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-sunken whitespace-nowrap"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            Preview
          </Link>
        </div>
      </header>

      <RequestNav
        requestId={requestId}
        counts={{
          messages: messages.length,
          requirements: requirements.length,
          missingDecisions: missingDecisions.length,
        }}
      />

      {!draft && (
        <section className="rounded-xl border border-dashed border-rule-strong bg-surface-raised p-8 text-center sm:p-12">
          <h2 className="text-xl font-semibold text-ink">
            No project brief generated yet
          </h2>

          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-ink-muted">
            Generate a brief from the reviewed project information. Only
            confirmed requirements become deliverables, unclear requirements and
            missing decisions become clarification questions, and out-of-scope
            requirements become exclusions.
          </p>

          <button
            type="button"
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {generateMutation.isPending
              ? "Generating brief..."
              : "Generate project brief"}
          </button>

          {generateMutation.isError && (
            <p
              role="alert"
              className="mx-auto mt-4 max-w-md rounded-lg border border-status-missing/35 bg-status-missing-surface px-4 py-2.5 text-sm text-status-missing"
            >
              {generateMutation.error instanceof Error
                ? generateMutation.error.message
                : "Could not generate the brief. Please try again."}
            </p>
          )}
        </section>
      )}

      {draft && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rule bg-surface-raised px-5 py-3.5">
            <div className="text-xs text-ink-muted">
              <span className="font-medium text-ink">Generated:</span>{" "}
              <time dateTime={draft.generatedAt}>
                {formatDateTime(draft.generatedAt)}
              </time>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDirty && (
                <span className="rounded-full border border-status-unclear/40 bg-status-unclear-surface px-2.5 py-0.5 text-xs font-medium text-status-unclear">
                  Unsaved changes
                </span>
              )}
              {draft.stale ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-status-unclear/40 bg-status-unclear-surface px-2.5 py-0.5 text-xs font-medium text-status-unclear">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Needs review
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-status-confirmed/35 bg-status-confirmed-surface px-2.5 py-0.5 text-xs font-medium text-status-confirmed">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Up to date
                </span>
              )}
            </div>
          </div>

          {draft.stale && (
            <div
              role="alert"
              className="rounded-xl border border-status-unclear/40 bg-status-unclear-surface p-4 text-sm text-ink"
            >
              <p className="font-semibold text-status-unclear">
                Source information has changed
              </p>
              <p className="mt-1 text-ink-muted">
                Requirements, messages, or missing decisions were updated after
                this brief was generated. Affected items are marked below. Your
                manual edits remain protected.
              </p>
            </div>
          )}

          {saveMutation.isSuccess && !isDirty && (
            <p
              role="status"
              className="rounded-lg border border-status-confirmed/35 bg-status-confirmed-surface px-4 py-2.5 text-sm font-medium text-status-confirmed"
            >
              Changes saved successfully.
            </p>
          )}

          {saveMutation.isError && (
            <p
              role="alert"
              className="rounded-lg border border-status-missing/35 bg-status-missing-surface px-4 py-2.5 text-sm text-status-missing"
            >
              {saveMutation.error instanceof Error
                ? saveMutation.error.message
                : "Could not save changes."}
            </p>
          )}

          <section>
            <h2 className="mb-3 text-xl font-semibold text-ink">
              1. Project summary
            </h2>

            <textarea
              aria-label="Project summary"
              value={draft.summary}
              onChange={(event) =>
                updateDraft((current) => ({
                  ...current,
                  summary: event.target.value,
                  summaryManuallyEdited: true,
                }))
              }
              rows={5}
              className="w-full resize-y rounded-xl border border-rule-strong bg-surface-raised p-4 text-sm leading-7 text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
            />
            {draft.summaryManuallyEdited && (
              <p className="mt-2 inline-flex items-center gap-1 text-xs text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Manually edited (protected during regeneration)
              </p>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-ink">
              2. Deliverables ({draft.deliverables.length})
            </h2>

            {draft.deliverables.length === 0 ? (
              <p className="rounded-xl border border-rule bg-surface-raised p-5 text-sm text-ink-muted">
                No deliverables generated. Only confirmed requirements can
                produce deliverables.
              </p>
            ) : (
              <div className="space-y-4">
                {draft.deliverables.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-xl border bg-surface-raised p-5 ${
                      item.affected
                        ? "border-status-unclear/50"
                        : "border-rule"
                    }`}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink-muted">
                        Supported by {item.requirementIds.length}{" "}
                        {item.requirementIds.length === 1
                          ? "confirmed requirement"
                          : "confirmed requirements"}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {item.affected && (
                          <span className="rounded-full border border-status-unclear/40 bg-status-unclear-surface px-2 py-0.5 text-[11px] font-medium text-status-unclear">
                            Affected
                          </span>
                        )}
                        {item.manuallyEdited && (
                          <span className="rounded-full border border-rule bg-surface-sunken px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                            Manually edited
                          </span>
                        )}
                      </div>
                    </div>

                    <label
                      htmlFor={`del-title-${item.id}`}
                      className="text-xs font-medium text-ink-muted"
                    >
                      Deliverable title
                    </label>
                    <input
                      id={`del-title-${item.id}`}
                      value={item.title}
                      onChange={(event) =>
                        updateDeliverable(item.id, "title", event.target.value)
                      }
                      className="mt-1.5 w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 font-semibold text-ink outline-none focus:border-ink"
                    />

                    <label
                      htmlFor={`del-desc-${item.id}`}
                      className="mt-4 block text-xs font-medium text-ink-muted"
                    >
                      Description
                    </label>
                    <textarea
                      id={`del-desc-${item.id}`}
                      value={item.description}
                      onChange={(event) =>
                        updateDeliverable(
                          item.id,
                          "description",
                          event.target.value,
                        )
                      }
                      rows={3}
                      className="mt-1.5 w-full resize-y rounded-lg border border-rule-strong bg-surface p-3 text-sm leading-6 text-ink outline-none focus:border-ink"
                    />
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-ink">
              3. Clarification questions ({draft.questions.length})
            </h2>

            {draft.questions.length === 0 ? (
              <p className="rounded-xl border border-rule bg-surface-raised p-5 text-sm text-ink-muted">
                No clarification questions generated.
              </p>
            ) : (
              <div className="space-y-3">
                {draft.questions.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-xl border bg-surface-raised p-5 ${
                      item.affected
                        ? "border-status-unclear/50"
                        : "border-rule"
                    }`}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink-muted">
                        Source:{" "}
                        {item.source.kind === "unclear-requirement"
                          ? "Unclear requirement"
                          : "Missing decision"}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {item.affected && (
                          <span className="rounded-full border border-status-unclear/40 bg-status-unclear-surface px-2 py-0.5 text-[11px] font-medium text-status-unclear">
                            Affected
                          </span>
                        )}
                        {item.manuallyEdited && (
                          <span className="rounded-full border border-rule bg-surface-sunken px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                            Manually edited
                          </span>
                        )}
                      </div>
                    </div>

                    <label
                      htmlFor={`q-text-${item.id}`}
                      className="text-xs font-medium text-ink-muted"
                    >
                      Question
                    </label>
                    <textarea
                      id={`q-text-${item.id}`}
                      value={item.question}
                      onChange={(event) =>
                        updateQuestion(item.id, {
                          question: event.target.value,
                        })
                      }
                      rows={3}
                      className="mt-1.5 w-full resize-y rounded-lg border border-rule-strong bg-surface p-3 text-sm text-ink outline-none focus:border-ink"
                    />

                    <label className="mt-3 inline-flex items-center gap-2 text-xs text-ink-muted">
                      <input
                        type="checkbox"
                        checked={item.answered}
                        onChange={(event) =>
                          updateQuestion(item.id, {
                            answered: event.target.checked,
                          })
                        }
                      />
                      <span>
                        {item.answered ? "Answered" : "Awaiting answer"}
                      </span>
                    </label>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold text-ink">
              4. Exclusions ({draft.exclusions.length})
            </h2>

            {draft.exclusions.length === 0 ? (
              <p className="rounded-xl border border-rule bg-surface-raised p-5 text-sm text-ink-muted">
                No exclusions generated. Only out-of-scope requirements can
                produce exclusions.
              </p>
            ) : (
              <div className="space-y-3">
                {draft.exclusions.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-xl border bg-surface-raised p-5 ${
                      item.affected
                        ? "border-status-unclear/50"
                        : "border-rule"
                    }`}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor={`ex-text-${item.id}`}
                        className="text-xs font-medium text-ink-muted"
                      >
                        Exclusion
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {item.affected && (
                          <span className="rounded-full border border-status-unclear/40 bg-status-unclear-surface px-2 py-0.5 text-[11px] font-medium text-status-unclear">
                            Affected
                          </span>
                        )}
                        {item.manuallyEdited && (
                          <span className="rounded-full border border-rule bg-surface-sunken px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                            Manually edited
                          </span>
                        )}
                      </div>
                    </div>
                    <textarea
                      id={`ex-text-${item.id}`}
                      value={item.text}
                      onChange={(event) =>
                        updateExclusion(item.id, event.target.value)
                      }
                      rows={2}
                      className="w-full resize-y rounded-lg border border-rule-strong bg-surface p-3 text-sm text-ink outline-none focus:border-ink"
                    />
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold text-ink">
                5. Completion checklist ({draft.checklist.length})
              </h2>
              {draft.checklist.length > 0 && (
                <span className="text-xs font-medium text-ink-muted">
                  {draft.checklist.filter((item) => item.done).length} of{" "}
                  {draft.checklist.length} completed
                </span>
              )}
            </div>

            {draft.checklist.length > 0 && (
              <div
                role="progressbar"
                aria-label="Checklist completion"
                aria-valuemin={0}
                aria-valuemax={draft.checklist.length}
                aria-valuenow={
                  draft.checklist.filter((item) => item.done).length
                }
                className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken"
              >
                <div
                  className="h-full rounded-full bg-status-confirmed transition-all"
                  style={{
                    width: `${Math.round(
                      (draft.checklist.filter((item) => item.done).length /
                        draft.checklist.length) *
                        100,
                    )}%`,
                  }}
                />
              </div>
            )}

            {draft.checklist.length === 0 ? (
              <p className="rounded-xl border border-rule bg-surface-raised p-5 text-sm text-ink-muted">
                No checklist items generated.
              </p>
            ) : (
              <div className="space-y-3 rounded-xl border border-rule bg-surface-raised p-5">
                {draft.checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-start gap-3 text-sm text-ink"
                  >
                    <input
                      type="checkbox"
                      aria-label={`Mark "${item.text}" as complete`}
                      checked={item.done}
                      onChange={(event) =>
                        updateChecklist(item.id, { done: event.target.checked })
                      }
                      className="mt-2.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        aria-label="Checklist item text"
                        value={item.text}
                        onChange={(event) =>
                          updateChecklist(item.id, {
                            text: event.target.value,
                          })
                        }
                        className={`w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm outline-none hover:border-rule focus:border-ink focus:bg-surface ${
                          item.done ? "line-through text-ink-muted" : "text-ink"
                        }`}
                      />
                      {(item.affected || item.manuallyEdited) && (
                        <div className="mt-1 flex flex-wrap gap-2 px-2">
                          {item.affected && (
                            <span className="rounded-full border border-status-unclear/40 bg-status-unclear-surface px-2 py-0.5 text-[11px] font-medium text-status-unclear">
                              Affected
                            </span>
                          )}
                          {item.manuallyEdited && (
                            <span className="text-xs text-ink-muted">
                              Manually edited
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-5 border-t border-rule pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => saveMutation.mutate(draft)}
                disabled={saveMutation.isPending || !isDirty}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {saveMutation.isPending ? "Saving..." : "Save Changes"}
              </button>

              <Link
                to="/requests/$requestId/brief/preview"
                params={{ requestId }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface-raised px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-sunken"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Open Preview
              </Link>
            </div>

            <div className="rounded-xl border border-rule bg-surface-raised p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ShieldCheck className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                Regeneration
              </h3>

              {hasManualEdits ? (
                <p className="mt-2 text-sm text-ink-muted">
                  Regeneration is disabled because this brief contains manual
                  edits. Your edits are protected from being silently
                  overwritten.
                </p>
              ) : (
                <>
                  <p className="mt-2 text-sm text-ink-muted">
                    Regenerate this brief from the latest reviewed requirements
                    and missing decisions.
                  </p>
                  <button
                    type="button"
                    onClick={() => generateMutation.mutate()}
                    disabled={generateMutation.isPending}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    {generateMutation.isPending
                      ? "Regenerating..."
                      : "Regenerate brief"}
                  </button>
                </>
              )}

              {generateMutation.isError && (
                <p
                  role="alert"
                  className="mt-3 text-sm text-status-missing"
                >
                  {generateMutation.error instanceof Error
                    ? generateMutation.error.message
                    : "Could not regenerate the brief."}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
