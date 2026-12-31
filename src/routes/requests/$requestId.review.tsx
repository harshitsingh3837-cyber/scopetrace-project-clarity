import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { ChannelLabel } from "@/components/scope/channel-label";
import {
  ClassificationBadge,
  MissingDecisionBadge,
} from "@/components/scope/classification-badge";
import { RequestNav } from "@/components/scope/request-nav";
import {
  ErrorState,
  LoadingState,
} from "@/components/scope/state-feedback";
import {
  validateAllRequirementIntegrity,
  validateMissingDecisions,
} from "@/lib/domain/integrity";
import type {
  MissingDecision,
  Requirement,
  RequirementClassification,
  SourceMessage,
} from "@/lib/domain/types";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/requests/$requestId/review")({
  component: RequirementReviewPage,
});

function RequirementCard({
  item,
  requestId,
  sourceMessage,
  sourceIndex,
  onSave,
  onDelete,
  busy,
}: {
  item: Requirement;
  requestId: string;
  sourceMessage?: SourceMessage | undefined;
  sourceIndex: number;
  onSave: (patch: {
    description?: string;
    classification?: RequirementClassification;
    reviewed?: boolean;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
  busy: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draftDescription, setDraftDescription] = useState(item.description);
  const [draftClassification, setDraftClassification] =
    useState<RequirementClassification>(item.classification);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSave() {
    if (!draftDescription.trim()) {
      setLocalError("Description cannot be empty.");
      return;
    }
    setLocalError(null);
    await onSave({
      description: draftDescription.trim(),
      classification: draftClassification,
      reviewed: true,
    });
    setEditing(false);
  }

  return (
    <article className="rounded-xl border border-rule bg-surface-raised p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ClassificationBadge classification={item.classification} />
          <span className="rounded-full border border-rule bg-surface-sunken px-2 py-0.5 text-xs text-ink-muted">
            {item.createdBy === "reviewer" ? "Reviewer-added" : "Extracted"}
          </span>
          {item.reviewed ? (
            <span className="text-xs font-medium text-status-confirmed">
              Reviewed
            </span>
          ) : (
            <span className="text-xs text-ink-muted">Needs review</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!editing && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraftDescription(item.description);
                  setDraftClassification(item.classification);
                  setLocalError(null);
                  setEditing(true);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-status-missing hover:bg-status-missing-surface disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onDelete()}
                    className="rounded-md bg-status-missing px-2.5 py-1 text-xs font-medium text-surface-raised hover:opacity-90 disabled:opacity-50"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md border border-rule bg-surface px-2 py-1 text-xs text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-4 space-y-3 rounded-lg border border-rule-strong bg-surface p-4">
          <div>
            <label
              htmlFor={`desc-${item.id}`}
              className="mb-1 block text-xs font-medium text-ink"
            >
              Requirement description
            </label>
            <textarea
              id={`desc-${item.id}`}
              rows={2}
              value={draftDescription}
              onChange={(event) => setDraftDescription(event.target.value)}
              className="w-full rounded-lg border border-rule-strong bg-surface-raised p-2.5 text-sm text-ink outline-none focus:border-ink"
            />
          </div>

          <div>
            <label
              htmlFor={`cls-${item.id}`}
              className="mb-1 block text-xs font-medium text-ink"
            >
              Classification
            </label>
            <select
              id={`cls-${item.id}`}
              value={draftClassification}
              onChange={(event) =>
                setDraftClassification(
                  event.target.value as RequirementClassification,
                )
              }
              className="w-full rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink sm:w-56"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="out-of-scope">Out of scope</option>
            </select>
          </div>

          {localError && (
            <p role="alert" className="text-xs font-medium text-status-missing">
              {localError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setLocalError(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rule-strong bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-sunken"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Save changes
            </button>
          </div>
        </div>
      ) : (
        <h3 className="mt-3.5 text-base font-semibold text-ink">
          {item.description}
        </h3>
      )}

      <div className="mt-4 rounded-r-md border-l-2 border-quote-rule bg-quote px-4 py-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-medium uppercase tracking-wider">
            Original client quotation
          </span>
          <span className="font-mono text-[11px]">
            UTF-16 [{item.quoteStart}, {item.quoteEnd})
          </span>
        </div>
        <blockquote className="whitespace-pre-wrap break-words font-mono text-sm leading-6 text-quote-foreground">
          {item.quotation}
        </blockquote>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span>
            Source:{" "}
            <Link
              to="/requests/$requestId/source"
              params={{ requestId }}
              hash={item.sourceMessageId}
              className="font-medium text-link hover:underline"
            >
              {sourceMessage
                ? `Message ${sourceIndex + 1} (${sourceMessage.sender})`
                : item.sourceMessageId}
            </Link>
          </span>
          {sourceMessage && (
            <>
              <span>·</span>
              <ChannelLabel channel={sourceMessage.channel} />
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function MissingDecisionCard({
  item,
  onSave,
  onDelete,
  busy,
}: {
  item: MissingDecision;
  onSave: (patch: {
    description?: string;
    reason?: string;
    resolved?: boolean;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
  busy: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draftDescription, setDraftDescription] = useState(item.description);
  const [draftReason, setDraftReason] = useState(item.reason);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSave() {
    if (!draftDescription.trim() || !draftReason.trim()) {
      setLocalError("Both description and reason are required.");
      return;
    }
    setLocalError(null);
    await onSave({
      description: draftDescription.trim(),
      reason: draftReason.trim(),
    });
    setEditing(false);
  }

  return (
    <article className="rounded-xl border border-dashed border-status-missing/45 bg-surface-raised p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <MissingDecisionBadge resolved={item.resolved} />
          <span className="text-xs text-ink-muted">No client statement</span>
          <span className="rounded-full border border-rule bg-surface-sunken px-2 py-0.5 text-xs text-ink-muted">
            {item.origin === "system-flagged" ? "System-flagged" : "Reviewer-added"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!editing && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSave({ resolved: !item.resolved })}
                className="rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
              >
                {item.resolved ? "Reopen" : "Mark resolved"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraftDescription(item.description);
                  setDraftReason(item.reason);
                  setLocalError(null);
                  setEditing(true);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
              {!confirmDelete ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-rule bg-surface px-2.5 py-1 text-xs font-medium text-status-missing hover:bg-status-missing-surface disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onDelete()}
                    className="rounded-md bg-status-missing px-2.5 py-1 text-xs font-medium text-surface-raised hover:opacity-90 disabled:opacity-50"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-md border border-rule bg-surface px-2 py-1 text-xs text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-4 space-y-3 rounded-lg border border-rule-strong bg-surface p-4">
          <div>
            <label
              htmlFor={`md-desc-${item.id}`}
              className="mb-1 block text-xs font-medium text-ink"
            >
              Decision needed
            </label>
            <input
              id={`md-desc-${item.id}`}
              value={draftDescription}
              onChange={(event) => setDraftDescription(event.target.value)}
              className="w-full rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          <div>
            <label
              htmlFor={`md-reason-${item.id}`}
              className="mb-1 block text-xs font-medium text-ink"
            >
              Why it is missing
            </label>
            <textarea
              id={`md-reason-${item.id}`}
              rows={2}
              value={draftReason}
              onChange={(event) => setDraftReason(event.target.value)}
              className="w-full rounded-lg border border-rule-strong bg-surface-raised p-2.5 text-sm text-ink outline-none focus:border-ink"
            />
          </div>
          {localError && (
            <p role="alert" className="text-xs font-medium text-status-missing">
              {localError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setLocalError(null);
              }}
              className="rounded-lg border border-rule-strong bg-surface-raised px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
            >
              Save changes
            </button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="mt-3 text-base font-semibold text-ink">
            {item.description}
          </h3>
          <p className="mt-1.5 text-sm text-ink-muted">{item.reason}</p>
        </>
      )}
    </article>
  );
}

function RequirementReviewPage() {
  const { requestId } = Route.useParams();
  const service = useScopeTraceService();
  const queryClient = useQueryClient();

  const [showAddReq, setShowAddReq] = useState(false);
  const [selectedMessageId, setSelectedMessageId] = useState("");
  const [quoteStart, setQuoteStart] = useState<number>(0);
  const [quoteEnd, setQuoteEnd] = useState<number>(0);
  const [newReqDesc, setNewReqDesc] = useState("");
  const [newReqClass, setNewReqClass] =
    useState<RequirementClassification>("confirmed");
  const [reqFormError, setReqFormError] = useState<string | null>(null);

  const [showAddDecision, setShowAddDecision] = useState(false);
  const [newDecisionDesc, setNewDecisionDesc] = useState("");
  const [newDecisionReason, setNewDecisionReason] = useState("");
  const [decisionFormError, setDecisionFormError] = useState<string | null>(
    null,
  );

  const [actionError, setActionError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<
    "all" | RequirementClassification
  >("all");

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

  async function invalidateProject() {
    await queryClient.invalidateQueries({ queryKey: ["request", requestId] });
    await queryClient.invalidateQueries({ queryKey: ["brief", requestId] });
    await queryClient.invalidateQueries({ queryKey: ["requests"] });
  }

  const extractMutation = useMutation({
    mutationFn: () => service.runExtraction(requestId),
    onSuccess: async () => {
      setActionError(null);
      await invalidateProject();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Could not run extraction.",
      );
    },
  });

  const createReqMutation = useMutation({
    mutationFn: (input: {
      description: string;
      classification: RequirementClassification;
      sourceMessageId: string;
      quoteStart: number;
      quoteEnd: number;
    }) => service.createRequirement(requestId, input),
    onSuccess: async () => {
      setNewReqDesc("");
      setQuoteStart(0);
      setQuoteEnd(0);
      setReqFormError(null);
      setActionError(null);
      setShowAddReq(false);
      await invalidateProject();
    },
    onError: (err) => {
      setReqFormError(
        err instanceof Error ? err.message : "Could not create requirement.",
      );
    },
  });

  const updateReqMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: {
        description?: string;
        classification?: RequirementClassification;
        reviewed?: boolean;
      };
    }) => service.updateRequirement(requestId, id, patch),
    onSuccess: async () => {
      setActionError(null);
      await invalidateProject();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Could not update requirement.",
      );
    },
  });

  const deleteReqMutation = useMutation({
    mutationFn: (id: string) => service.deleteRequirement(requestId, id),
    onSuccess: async () => {
      setActionError(null);
      await invalidateProject();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error ? err.message : "Could not delete requirement.",
      );
    },
  });

  const createDecisionMutation = useMutation({
    mutationFn: (input: { description: string; reason: string }) =>
      service.createMissingDecision(requestId, input),
    onSuccess: async () => {
      setNewDecisionDesc("");
      setNewDecisionReason("");
      setDecisionFormError(null);
      setActionError(null);
      setShowAddDecision(false);
      await invalidateProject();
    },
    onError: (err) => {
      setDecisionFormError(
        err instanceof Error
          ? err.message
          : "Could not create missing decision.",
      );
    },
  });

  const updateDecisionMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: { description?: string; reason?: string; resolved?: boolean };
    }) => service.updateMissingDecision(requestId, id, patch),
    onSuccess: async () => {
      setActionError(null);
      await invalidateProject();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not update missing decision.",
      );
    },
  });

  const deleteDecisionMutation = useMutation({
    mutationFn: (id: string) => service.deleteMissingDecision(requestId, id),
    onSuccess: async () => {
      setActionError(null);
      await invalidateProject();
    },
    onError: (err) => {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not delete missing decision.",
      );
    },
  });

  if (isPending) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <LoadingState message="Loading requirements..." />
      </main>
    );
  }

  if (isError) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ErrorState
          title="Could not load requirements"
          error={error}
          onRetry={() => void refetch()}
          backTo="/"
        />
      </main>
    );
  }

  if (!data) return null;

  const { request, messages, requirements, missingDecisions } = data;

  const reqIntegrity = validateAllRequirementIntegrity(
    requirements,
    messages,
    requestId,
  );
  const decisionIntegrity = validateMissingDecisions(
    missingDecisions,
    requestId,
  );
  const integrityIssues = [
    ...reqIntegrity.issues,
    ...decisionIntegrity.issues,
  ];

  const activeMessage =
    messages.find((m) => m.id === selectedMessageId) ?? messages[0];

  const selectedQuotation =
    activeMessage && quoteEnd > quoteStart && quoteEnd <= activeMessage.text.length
      ? activeMessage.text.slice(quoteStart, quoteEnd)
      : "";

  const confirmed = requirements.filter(
    (item) => item.classification === "confirmed",
  );
  const unclear = requirements.filter(
    (item) => item.classification === "unclear",
  );
  const outOfScope = requirements.filter(
    (item) => item.classification === "out-of-scope",
  );

  const messageMap = new Map(messages.map((m, idx) => [m.id, { msg: m, idx }]));

  const isBusy =
    updateReqMutation.isPending ||
    deleteReqMutation.isPending ||
    updateDecisionMutation.isPending ||
    deleteDecisionMutation.isPending;

  function handleSelectionChange(
    event: React.SyntheticEvent<HTMLTextAreaElement>,
  ) {
    const target = event.currentTarget;
    const start = target.selectionStart ?? 0;
    const end = target.selectionEnd ?? 0;
    setQuoteStart(start);
    setQuoteEnd(end);
    if (reqFormError) setReqFormError(null);
  }

  function handleCreateRequirement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeMessage) {
      setReqFormError("Add a source message before creating a requirement.");
      return;
    }
    if (quoteEnd <= quoteStart || selectedQuotation.length === 0) {
      setReqFormError(
        "Highlight an exact quotation inside the source message above.",
      );
      return;
    }
    if (!newReqDesc.trim()) {
      setReqFormError("Enter a requirement description.");
      return;
    }
    setReqFormError(null);
    createReqMutation.mutate({
      description: newReqDesc.trim(),
      classification: newReqClass,
      sourceMessageId: activeMessage.id,
      quoteStart,
      quoteEnd,
    });
  }

  function handleCreateDecision(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newDecisionDesc.trim() || !newDecisionReason.trim()) {
      setDecisionFormError("Enter both a decision description and a reason.");
      return;
    }
    setDecisionFormError(null);
    createDecisionMutation.mutate({
      description: newDecisionDesc.trim(),
      reason: newDecisionReason.trim(),
    });
  }

  const sections: {
    key: RequirementClassification;
    title: string;
    subtitle: string;
    items: Requirement[];
    emptyText: string;
  }[] = [
    {
      key: "confirmed",
      title: "Confirmed requirements",
      subtitle: "Eligible to become deliverables in the project brief.",
      items: confirmed,
      emptyText: "No confirmed requirements available.",
    },
    {
      key: "unclear",
      title: "Unclear requirements",
      subtitle: "Turn into clarification questions in the project brief.",
      items: unclear,
      emptyText: "No unclear requirements identified.",
    },
    {
      key: "out-of-scope",
      title: "Out-of-scope requirements",
      subtitle: "Turn into explicit exclusions in the project brief.",
      items: outOfScope,
      emptyText: "No explicit exclusions identified.",
    },
  ];

  const visibleSections =
    activeFilter === "all"
      ? sections
      : sections.filter((section) => section.key === activeFilter);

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

      <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
            Evidence review
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Requirement review
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            {request.title} · {request.clientName}. Every requirement must trace
            to an exact UTF-16 quotation from a source message.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {messages.length > 0 && requirements.length === 0 && (
            <button
              type="button"
              onClick={() => extractMutation.mutate()}
              disabled={extractMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-sunken disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {extractMutation.isPending ? "Extracting..." : "Run extraction"}
            </button>
          )}
          <button
            type="button"
            disabled={messages.length === 0}
            onClick={() => {
              if (!selectedMessageId && messages[0]) {
                setSelectedMessageId(messages[0].id);
              }
              setShowAddReq((open) => !open);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showAddReq ? "Close form" : "Add requirement"}
          </button>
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

      {integrityIssues.length > 0 && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-status-missing/40 bg-status-missing-surface p-4 text-sm text-status-missing"
        >
          <p className="font-semibold">Integrity errors detected</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {integrityIssues.map((issue) => (
              <li key={`${issue.code}-${issue.recordId}`}>
                <span className="font-mono text-xs">[{issue.code}]</span>{" "}
                {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-status-missing/40 bg-status-missing-surface px-4 py-3 text-sm text-status-missing"
        >
          {actionError}
        </div>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Total requirements
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-ink">
            {requirements.length}
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-status-confirmed">
            Confirmed
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-confirmed">
            {confirmed.length}
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-status-unclear">
            Unclear
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-unclear">
            {unclear.length}
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface-raised p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-status-out-of-scope">
            Out of scope
          </p>
          <p className="mt-1.5 text-2xl font-semibold text-status-out-of-scope">
            {outOfScope.length}
          </p>
        </div>
      </div>

      {showAddReq && activeMessage && (
        <form
          noValidate
          onSubmit={handleCreateRequirement}
          className="mb-10 space-y-4 rounded-xl border border-rule-strong bg-surface-raised p-5 sm:p-6"
        >
          <div className="border-b border-rule pb-3">
            <h2 className="text-base font-semibold text-ink">
              Add requirement from source message
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Select text directly inside the read-only client message below.
              ScopeTrace records exact UTF-16 offsets and never fabricates
              quotations.
            </p>
          </div>

          <div>
            <label
              htmlFor="req-source-select"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Source message
            </label>
            <select
              id="req-source-select"
              value={activeMessage.id}
              onChange={(event) => {
                setSelectedMessageId(event.target.value);
                setQuoteStart(0);
                setQuoteEnd(0);
              }}
              className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink sm:max-w-md"
            >
              {messages.map((msg, idx) => (
                <option key={msg.id} value={msg.id}>
                  Message {idx + 1} · {msg.sender} ({msg.channel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="req-source-viewer"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Highlight the exact quotation
            </label>
            <textarea
              id="req-source-viewer"
              readOnly
              rows={5}
              value={activeMessage.text}
              onSelect={handleSelectionChange}
              onMouseUp={handleSelectionChange}
              onKeyUp={handleSelectionChange}
              className="w-full resize-y rounded-lg border border-rule-strong bg-quote p-3 font-mono text-sm leading-6 text-quote-foreground outline-none focus:border-ink"
            />
            <div className="mt-2 rounded-lg border border-rule bg-surface p-3">
              {selectedQuotation ? (
                <>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Selected quotation · UTF-16 [{quoteStart}, {quoteEnd})
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words font-mono text-sm text-ink">
                    {selectedQuotation}
                  </p>
                </>
              ) : (
                <p className="text-xs text-ink-muted">
                  No text selected yet. Click and drag across the exact client
                  wording above.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div>
              <label
                htmlFor="new-req-desc"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Requirement description
              </label>
              <input
                id="new-req-desc"
                value={newReqDesc}
                onChange={(event) => setNewReqDesc(event.target.value)}
                placeholder="Summarize what this client quotation requires..."
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </div>

            <div>
              <label
                htmlFor="new-req-class"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Classification
              </label>
              <select
                id="new-req-class"
                value={newReqClass}
                onChange={(event) =>
                  setNewReqClass(
                    event.target.value as RequirementClassification,
                  )
                }
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              >
                <option value="confirmed">Confirmed</option>
                <option value="unclear">Unclear</option>
                <option value="out-of-scope">Out of scope</option>
              </select>
            </div>
          </div>

          {reqFormError && (
            <p
              role="alert"
              className="rounded-lg border border-status-missing/35 bg-status-missing-surface px-3 py-2 text-sm text-status-missing"
            >
              {reqFormError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddReq(false);
                setReqFormError(null);
              }}
              className="rounded-lg border border-rule-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createReqMutation.isPending}
              className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
            >
              {createReqMutation.isPending
                ? "Adding..."
                : "Create requirement"}
            </button>
          </div>
        </form>
      )}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter requirements by classification"
          className="flex flex-wrap gap-2"
        >
          {(
            [
              { key: "all", label: `All (${requirements.length})` },
              { key: "confirmed", label: `Confirmed (${confirmed.length})` },
              { key: "unclear", label: `Unclear (${unclear.length})` },
              {
                key: "out-of-scope",
                label: `Out of scope (${outOfScope.length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeFilter === tab.key}
              onClick={() => setActiveFilter(tab.key)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                activeFilter === tab.key
                  ? "border-ink bg-ink text-surface-raised"
                  : "border-rule bg-surface-raised text-ink-muted hover:border-rule-strong hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          to="/requests/$requestId/brief"
          params={{ requestId }}
          className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
        >
          Continue to Project brief →
        </Link>
      </div>

      <div className="space-y-10">
        {visibleSections.map((section) => (
          <section key={section.key}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-xl font-semibold text-ink">
                  {section.title}
                </h2>
                <p className="mt-0.5 text-sm text-ink-muted">
                  {section.subtitle}
                </p>
              </div>
              <span className="text-sm text-ink-muted">
                {section.items.length}{" "}
                {section.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            {section.items.length === 0 ? (
              <p className="rounded-xl border border-rule bg-surface-raised p-5 text-sm text-ink-muted">
                {section.emptyText}
              </p>
            ) : (
              <div className="space-y-4">
                {section.items.map((item) => {
                  const ref = messageMap.get(item.sourceMessageId);
                  const visibleSections =
    activeFilter === "all"
      ? sections
      : sections.filter((section) => section.key === activeFilter);

  return (
                    <RequirementCard
                      key={item.id}
                      item={item}
                      requestId={requestId}
                      sourceMessage={ref?.msg}
                      sourceIndex={ref?.idx ?? -1}
                      busy={isBusy}
                      onSave={async (patch) => {
                        await updateReqMutation.mutateAsync({
                          id: item.id,
                          patch,
                        });
                      }}
                      onDelete={async () => {
                        await deleteReqMutation.mutateAsync(item.id);
                      }}
                    />
                  );
                })}
              </div>
            )}
          </section>
        ))}

        <section
          aria-labelledby="missing-decisions-heading"
          className="border-t border-rule pt-10"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="missing-decisions-heading"
                className="text-xl font-semibold text-ink"
              >
                Missing decisions ({missingDecisions.length})
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                Unresolved decisions that have no client quotation. Missing
                decisions are strictly separate from requirements and only yield
                clarification questions.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddDecision((open) => !open)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rule-strong bg-surface-raised px-3.5 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {showAddDecision ? "Close form" : "Add missing decision"}
            </button>
          </div>

          {showAddDecision && (
            <form
              noValidate
              onSubmit={handleCreateDecision}
              className="mb-6 space-y-4 rounded-xl border border-dashed border-status-missing/50 bg-surface-raised p-5"
            >
              <h3 className="text-sm font-semibold text-ink">
                Flag a missing decision
              </h3>
              <div>
                <label
                  htmlFor="new-md-desc"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Decision needed
                </label>
                <input
                  id="new-md-desc"
                  value={newDecisionDesc}
                  onChange={(event) => setNewDecisionDesc(event.target.value)}
                  placeholder="e.g. Hosting provider and domain ownership"
                  className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="new-md-reason"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Why it is missing
                </label>
                <textarea
                  id="new-md-reason"
                  rows={2}
                  value={newDecisionReason}
                  onChange={(event) => setNewDecisionReason(event.target.value)}
                  placeholder="Explain what the client has not clarified yet..."
                  className="w-full rounded-lg border border-rule-strong bg-surface p-2.5 text-sm text-ink outline-none focus:border-ink"
                />
              </div>
              {decisionFormError && (
                <p
                  role="alert"
                  className="text-sm font-medium text-status-missing"
                >
                  {decisionFormError}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddDecision(false);
                    setDecisionFormError(null);
                  }}
                  className="rounded-lg border border-rule-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createDecisionMutation.isPending}
                  className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
                >
                  {createDecisionMutation.isPending
                    ? "Adding..."
                    : "Add decision"}
                </button>
              </div>
            </form>
          )}

          {missingDecisions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-rule bg-surface-raised p-5 text-sm text-ink-muted">
              No missing decisions identified.
            </p>
          ) : (
            <div className="space-y-4">
              {missingDecisions.map((item) => (
                <MissingDecisionCard
                  key={item.id}
                  item={item}
                  busy={isBusy}
                  onSave={async (patch) => {
                    await updateDecisionMutation.mutateAsync({
                      id: item.id,
                      patch,
                    });
                  }}
                  onDelete={async () => {
                    await deleteDecisionMutation.mutateAsync(item.id);
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
