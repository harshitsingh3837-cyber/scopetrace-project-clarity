import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, MessageSquarePlus, Plus } from "lucide-react";

import { ChannelLabel } from "@/components/scope/channel-label";
import { ClassificationBadge } from "@/components/scope/classification-badge";
import { RequestNav } from "@/components/scope/request-nav";
import {
  EmptyState,
  ErrorState,
  formatDateTime,
  LoadingState,
} from "@/components/scope/state-feedback";
import type { MessageChannel, Requirement, SourceMessage } from "@/lib/domain/types";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/requests/$requestId/source")({
  component: SourceMessagesPage,
});

function renderVerbatimWithHighlights(
  message: SourceMessage,
  requirements: Requirement[],
) {
  const validRanges = requirements
    .filter(
      (req) =>
        req.sourceMessageId === message.id &&
        req.quoteStart >= 0 &&
        req.quoteStart < req.quoteEnd &&
        req.quoteEnd <= message.text.length &&
        message.text.slice(req.quoteStart, req.quoteEnd) === req.quotation,
    )
    .sort((a, b) => a.quoteStart - b.quoteStart || a.quoteEnd - b.quoteEnd);

  // If no quotes or any quotes overlap, render the full text untouched to avoid altering substrings.
  if (validRanges.length === 0) {
    return message.text;
  }

  for (let i = 1; i < validRanges.length; i++) {
    const currentRange = validRanges[i];
    const previousRange = validRanges[i - 1];
    if (
      currentRange &&
      previousRange &&
      currentRange.quoteStart < previousRange.quoteEnd
    ) {
      return message.text;
    }
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const req of validRanges) {
    if (req.quoteStart > cursor) {
      nodes.push(message.text.slice(cursor, req.quoteStart));
    }

    const highlightClass =
      req.classification === "confirmed"
        ? "bg-status-confirmed-surface text-ink underline decoration-status-confirmed decoration-2 underline-offset-2"
        : req.classification === "unclear"
          ? "bg-status-unclear-surface text-ink underline decoration-status-unclear decoration-2 underline-offset-2"
          : "bg-status-out-of-scope-surface text-ink underline decoration-status-out-of-scope decoration-2 underline-offset-2";

    nodes.push(
      <mark
        key={req.id}
        title={`${req.classification}: ${req.description}`}
        className={`rounded-xs px-0.5 ${highlightClass}`}
      >
        {message.text.slice(req.quoteStart, req.quoteEnd)}
      </mark>,
    );

    cursor = req.quoteEnd;
  }

  if (cursor < message.text.length) {
    nodes.push(message.text.slice(cursor));
  }

  return nodes;
}

function getTodayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function SourceMessagesPage() {
  const { requestId } = Route.useParams();
  const service = useScopeTraceService();
  const queryClient = useQueryClient();

  const [showAddForm, setShowAddForm] = useState(false);
  const [sender, setSender] = useState("");
  const [channel, setChannel] = useState<MessageChannel>("email");
  const [sentAt, setSentAt] = useState(getTodayDateInput);
  const [text, setText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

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

  const addMessageMutation = useMutation({
    mutationFn: () => {
      const parsedDate = new Date(`${sentAt}T09:00:00.000Z`);
      const isoDate = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();

      // Never trim or normalize original client message text.
      return service.addMessage(requestId, {
        sender: sender.trim(),
        channel,
        sentAt: isoDate,
        text,
      });
    },
    onSuccess: async () => {
      setSender("");
      setChannel("email");
      setSentAt(getTodayDateInput());
      setText("");
      setFormError(null);
      setShowAddForm(false);
      await queryClient.invalidateQueries({ queryKey: ["request", requestId] });
      await queryClient.invalidateQueries({ queryKey: ["brief", requestId] });
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
  });

  function handleAddSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sender.trim()) {
      setFormError("Enter the sender name.");
      return;
    }
    if (!sentAt || Number.isNaN(Date.parse(sentAt))) {
      setFormError("Choose a valid message date.");
      return;
    }
    if (text.length === 0 || text.trim().length === 0) {
      setFormError("Paste the original client message.");
      return;
    }
    setFormError(null);
    addMessageMutation.mutate();
  }

  if (isPending) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <LoadingState message="Loading source messages..." />
      </main>
    );
  }

  if (isError) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ErrorState
          title="Could not load source messages"
          error={error}
          onRetry={() => void refetch()}
          backTo="/"
        />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <EmptyState
          title="Request not found"
          description="We could not find the requested project."
          action={
            <Link
              to="/"
              className="inline-flex rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised"
            >
              Back to requests
            </Link>
          }
        />
      </main>
    );
  }

  const { request, messages, requirements, missingDecisions } = data;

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
            Evidence archive
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Source messages
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            {request.title} · {request.clientName}. Original wording is
            preserved verbatim as the evidence source.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((open) => !open)}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showAddForm ? "Close form" : "Add message"}
        </button>
      </header>

      <RequestNav
        requestId={requestId}
        counts={{
          messages: messages.length,
          requirements: requirements.length,
          missingDecisions: missingDecisions.length,
        }}
      />

      {showAddForm && (
        <form
          noValidate
          onSubmit={handleAddSubmit}
          className="mb-8 space-y-4 rounded-xl border border-rule-strong bg-surface-raised p-5"
        >
          <h2 className="text-base font-semibold text-ink">
            Add a client message
          </h2>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="source-sender"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Sender
              </label>
              <input
                id="source-sender"
                value={sender}
                onChange={(event) => setSender(event.target.value)}
                placeholder={request.clientName}
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </div>

            <div>
              <label
                htmlFor="source-channel"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Channel
              </label>
              <select
                id="source-channel"
                value={channel}
                onChange={(event) =>
                  setChannel(event.target.value as MessageChannel)
                }
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              >
                <option value="email">Email</option>
                <option value="chat">Chat</option>
                <option value="call-notes">Call notes</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="source-date"
                className="mb-1.5 block text-xs font-medium text-ink"
              >
                Date
              </label>
              <input
                id="source-date"
                type="date"
                value={sentAt}
                onChange={(event) => setSentAt(event.target.value)}
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="source-text"
              className="mb-1.5 block text-xs font-medium text-ink"
            >
              Original message text
            </label>
            <textarea
              id="source-text"
              rows={5}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste the client's exact message..."
              className="w-full resize-y rounded-lg border border-rule-strong bg-surface p-3 font-mono text-sm leading-relaxed text-ink outline-none focus:border-ink"
            />
            <p className="mt-1.5 text-xs text-ink-muted">
              Adding a message marks any existing brief as needing review until
              you regenerate or confirm it.
            </p>
          </div>

          {(formError || addMessageMutation.isError) && (
            <p
              role="alert"
              className="rounded-lg border border-status-missing/35 bg-status-missing-surface px-3 py-2 text-sm text-status-missing"
            >
              {formError ??
                (addMessageMutation.error instanceof Error
                  ? addMessageMutation.error.message
                  : "Could not add the message.")}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setFormError(null);
              }}
              className="rounded-lg border border-rule-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addMessageMutation.isPending}
              className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised hover:opacity-85 disabled:opacity-50"
            >
              {addMessageMutation.isPending ? "Saving..." : "Save message"}
            </button>
          </div>
        </form>
      )}

      {messages.length === 0 ? (
        <EmptyState
          icon={<MessageSquarePlus className="h-5 w-5" aria-hidden="true" />}
          title="No source messages"
          description="No client messages have been added to this request yet. Add a message to start building traceable evidence."
          action={
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-surface-raised"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add message
            </button>
          }
        />
      ) : (
        <section className="space-y-6" aria-label="Original client messages">
          {requirements.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-rule bg-surface-raised px-4 py-2.5 text-xs text-ink-muted">
              <span className="font-medium text-ink">Quotation highlights:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-xs bg-status-confirmed-surface ring-1 ring-status-confirmed/60" />
                Confirmed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-xs bg-status-unclear-surface ring-1 ring-status-unclear/60" />
                Unclear
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-xs bg-status-out-of-scope-surface ring-1 ring-status-out-of-scope/60" />
                Out of scope
              </span>
            </div>
          )}
          {messages.map((message, index) => {
            const linkedRequirements = requirements.filter(
              (req) => req.sourceMessageId === message.id,
            );

            return (
              <article
                key={message.id}
                id={message.id}
                className="overflow-hidden rounded-xl border border-rule bg-surface-raised"
              >
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-surface-sunken/50 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{message.sender}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span>Message {index + 1}</span>
                      <span>·</span>
                      <ChannelLabel channel={message.channel} />
                      <span>·</span>
                      <span className="font-mono">
                        {message.text.length} UTF-16 chars
                      </span>
                    </p>
                  </div>

                  <time
                    dateTime={message.sentAt}
                    className="text-xs text-ink-muted"
                  >
                    {formatDateTime(message.sentAt)}
                  </time>
                </header>

                <div className="p-5">
                  <p className="whitespace-pre-wrap break-words font-mono text-sm leading-7 text-ink">
                    {renderVerbatimWithHighlights(message, requirements)}
                  </p>
                </div>

                <footer className="border-t border-rule bg-surface/60 px-5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-muted">
                      {linkedRequirements.length === 0
                        ? "No requirements quote this message yet."
                        : `${linkedRequirements.length} requirement${linkedRequirements.length === 1 ? "" : "s"} quoted from this message`}
                    </p>
                    <Link
                      to="/requests/$requestId/review"
                      params={{ requestId }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
                    >
                      Open requirement review
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>

                  {linkedRequirements.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {linkedRequirements.map((req) => (
                        <li
                          key={req.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rule bg-surface-raised px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <ClassificationBadge
                              classification={req.classification}
                            />
                            <span className="truncate font-medium text-ink">
                              {req.description}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                            [{req.quoteStart}, {req.quoteEnd})
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </footer>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
