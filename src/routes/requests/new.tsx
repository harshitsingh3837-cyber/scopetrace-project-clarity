import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";

import type { MessageChannel, NewMessage } from "@/lib/domain/types";
import { useScopeTraceService } from "@/lib/services/scope-trace-service-context";

export const Route = createFileRoute("/requests/new")({
  component: NewRequestPage,
});

interface MessageDraft {
  id: string;
  sender: string;
  channel: MessageChannel;
  sentAt: string;
  text: string;
}

interface FormErrors {
  title?: string;
  clientName?: string;
  messages: Record<
    string,
    { sender?: string; sentAt?: string; text?: string }
  >;
}

function getTodayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

function createEmptyMessage(defaultSender = ""): MessageDraft {
  return {
    id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sender: defaultSender,
    channel: "email",
    sentAt: getTodayDateInput(),
    text: "",
  };
}

function toIsoDate(dateInput: string): string {
  if (!dateInput) return new Date().toISOString();
  const parsed = new Date(`${dateInput}T09:00:00.000Z`);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

function NewRequestPage() {
  const service = useScopeTraceService();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [messages, setMessages] = useState<MessageDraft[]>(() => [
    createEmptyMessage(),
  ]);
  const [errors, setErrors] = useState<FormErrors>({ messages: {} });

  const mutation = useMutation({
    mutationFn: (payload: {
      title: string;
      clientName: string;
      messages: NewMessage[];
    }) => service.createRequest(payload),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      await navigate({
        to: "/requests/$requestId",
        params: { requestId: created.id },
      });
    },
  });

  function validate(): FormErrors | null {
    const next: FormErrors = { messages: {} };
    let hasError = false;

    if (!title.trim()) {
      next.title = "Enter a project title.";
      hasError = true;
    }

    if (!clientName.trim()) {
      next.clientName = "Enter the client name.";
      hasError = true;
    }

    for (const message of messages) {
      const msgErrors: { sender?: string; sentAt?: string; text?: string } = {};

      if (!message.sender.trim()) {
        msgErrors.sender = "Enter the message sender.";
        hasError = true;
      }

      if (!message.sentAt || Number.isNaN(Date.parse(message.sentAt))) {
        msgErrors.sentAt = "Choose a valid message date.";
        hasError = true;
      }

      if (message.text.length === 0 || message.text.trim().length === 0) {
        msgErrors.text = "Paste the original client message.";
        hasError = true;
      }

      if (Object.keys(msgErrors).length > 0) {
        next.messages[message.id] = msgErrors;
      }
    }

    return hasError ? next : null;
  }

  function updateMessage(
    id: string,
    patch: Partial<Omit<MessageDraft, "id">>,
  ) {
    setMessages((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    setErrors((current) => {
      if (!current.messages[id]) return current;
      const nextMessages = { ...current.messages };
      delete nextMessages[id];
      return { ...current, messages: nextMessages };
    });
  }

  function addMessageDraft() {
    setMessages((current) => [
      ...current,
      createEmptyMessage(clientName.trim()),
    ]);
  }

  function removeMessageDraft(id: string) {
    setMessages((current) =>
      current.length <= 1 ? current : current.filter((item) => item.id !== id),
    );
    setErrors((current) => {
      const nextMessages = { ...current.messages };
      delete nextMessages[id];
      return { ...current, messages: nextMessages };
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationErrors = validate();
    if (validationErrors) {
      setErrors(validationErrors);
      return;
    }

    setErrors({ messages: {} });

    // Preserve message.text verbatim — never trim or normalize original client text.
    mutation.mutate({
      title: title.trim(),
      clientName: clientName.trim(),
      messages: messages.map((msg) => ({
        sender: msg.sender.trim(),
        channel: msg.channel,
        sentAt: toIsoDate(msg.sentAt),
        text: msg.text,
      })),
    });
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <Link
        to="/"
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to requests
      </Link>

      <header className="mb-8">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted">
          New project
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          Create a request
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
          Add the project details and paste one or more original client messages.
          ScopeTrace preserves the exact text as the source of evidence.
        </p>
      </header>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-8 rounded-xl border border-rule bg-surface-raised p-5 sm:p-7"
      >
        <section className="space-y-5" aria-labelledby="project-info-heading">
          <h2
            id="project-info-heading"
            className="border-b border-rule pb-2 text-sm font-semibold uppercase tracking-wider text-ink-muted"
          >
            Project details
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="title"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                Project title
              </label>
              <input
                id="title"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (errors.title) {
                    setErrors((current) => {
                      const next = { ...current };
                      delete next.title;
                      return next;
                    });
                  }
                }}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "title-error" : undefined}
                placeholder="e.g. Bakery Website"
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
              />
              {errors.title && (
                <p
                  id="title-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-status-missing"
                >
                  {errors.title}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="client"
                className="mb-1.5 block text-sm font-medium text-ink"
              >
                Client name
              </label>
              <input
                id="client"
                value={clientName}
                onChange={(event) => {
                  setClientName(event.target.value);
                  if (errors.clientName) {
                    setErrors((current) => {
                      const next = { ...current };
                      delete next.clientName;
                      return next;
                    });
                  }
                }}
                aria-invalid={Boolean(errors.clientName)}
                aria-describedby={
                  errors.clientName ? "client-error" : undefined
                }
                placeholder="e.g. Sunrise Bakery"
                className="w-full rounded-lg border border-rule-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
              />
              {errors.clientName && (
                <p
                  id="client-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-status-missing"
                >
                  {errors.clientName}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="space-y-5" aria-labelledby="messages-heading">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-2">
            <h2
              id="messages-heading"
              className="text-sm font-semibold uppercase tracking-wider text-ink-muted"
            >
              Source messages ({messages.length})
            </h2>

            <button
              type="button"
              onClick={addMessageDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-sunken"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add another message
            </button>
          </div>

          <div className="space-y-5">
            {messages.map((message, index) => {
              const msgError = errors.messages[message.id];

              return (
                <div
                  key={message.id}
                  className="space-y-4 rounded-xl border border-rule bg-surface p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-ink">
                      Message {index + 1}
                    </span>

                    {messages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMessageDraft(message.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-status-missing transition-colors hover:bg-status-missing-surface"
                        aria-label={`Remove message ${index + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`sender-${message.id}`}
                        className="mb-1.5 block text-xs font-medium text-ink"
                      >
                        Sender
                      </label>
                      <input
                        id={`sender-${message.id}`}
                        value={message.sender}
                        onChange={(event) =>
                          updateMessage(message.id, {
                            sender: event.target.value,
                          })
                        }
                        aria-invalid={Boolean(msgError?.sender)}
                        placeholder="e.g. Client name"
                        className="w-full rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
                      />
                      {msgError?.sender && (
                        <p
                          role="alert"
                          className="mt-1 text-xs font-medium text-status-missing"
                        >
                          {msgError.sender}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`channel-${message.id}`}
                        className="mb-1.5 block text-xs font-medium text-ink"
                      >
                        Channel
                      </label>
                      <select
                        id={`channel-${message.id}`}
                        value={message.channel}
                        onChange={(event) =>
                          updateMessage(message.id, {
                            channel: event.target.value as MessageChannel,
                          })
                        }
                        className="w-full rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
                      >
                        <option value="email">Email</option>
                        <option value="chat">Chat</option>
                        <option value="call-notes">Call notes</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`date-${message.id}`}
                        className="mb-1.5 block text-xs font-medium text-ink"
                      >
                        Message date
                      </label>
                      <input
                        id={`date-${message.id}`}
                        type="date"
                        value={message.sentAt}
                        onChange={(event) =>
                          updateMessage(message.id, {
                            sentAt: event.target.value,
                          })
                        }
                        aria-invalid={Boolean(msgError?.sentAt)}
                        className="w-full rounded-lg border border-rule-strong bg-surface-raised px-3 py-2 text-sm text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
                      />
                      {msgError?.sentAt && (
                        <p
                          role="alert"
                          className="mt-1 text-xs font-medium text-status-missing"
                        >
                          {msgError.sentAt}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`message-${message.id}`}
                      className="mb-1.5 block text-xs font-medium text-ink"
                    >
                      Original client message
                    </label>
                    <textarea
                      id={`message-${message.id}`}
                      rows={6}
                      value={message.text}
                      onChange={(event) =>
                        updateMessage(message.id, {
                          text: event.target.value,
                        })
                      }
                      aria-invalid={Boolean(msgError?.text)}
                      placeholder="Paste the client's original message verbatim..."
                      className="w-full resize-y rounded-lg border border-rule-strong bg-surface-raised px-3 py-2.5 font-mono text-sm leading-relaxed text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ring/20"
                    />
                    {msgError?.text && (
                      <p
                        role="alert"
                        className="mt-1 text-xs font-medium text-status-missing"
                      >
                        {msgError.text}
                      </p>
                    )}
                    <p className="mt-1.5 text-xs text-ink-muted">
                      Preserved verbatim without trimming or normalizing.
                      ScopeTrace uses UTF-16 offsets against this exact text.
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {mutation.isError && (
          <p
            role="alert"
            className="rounded-lg border border-status-missing/35 bg-status-missing-surface px-4 py-3 text-sm text-status-missing"
          >
            {mutation.error instanceof Error
              ? mutation.error.message
              : "Could not create the request. Please try again."}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-rule pt-5">
          <Link
            to="/"
            className="rounded-lg border border-rule-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-sunken"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-surface-raised transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending ? "Creating..." : "Create request"}
          </button>
        </div>
      </form>
    </main>
  );
}
